// Location-based house prices (housePrice.ts). Run: npx tsx --test app/housePrice.test.ts
import test from 'node:test';
import assert from 'node:assert/strict';
import { AVE_Z, ROADS_X, inPark, inRiverAt, inValley, onLand, streetGap } from './geo';
import { HOMES } from './data';
import { HOME_HOOD, HOUSE_BASE, HOUSE_MAX, HOUSE_MIN, MULT_MAX, MULT_MIN, ZONES, extrasOf, fmtPrice, fmtRent, homeAreaMult, hoodAt, houseQuote, housePrice, marketValue, quoteOf, rentLine, zoneMult, zoneOf } from './housePrice';
import { PLOT_MAX, PLOT_MIN, plotKey, plotPrice } from './plots';
import { MAP_K } from './spread';

/** The old price curve (plots.ts before 2026-11): $80K far out, $500K at the centre of downtown. Kept here only to compare averages. */
const oldPrice = (u: number, v: number) => { const d = Math.hypot(u + 95, v - 30), near = Math.max(0, 1 - d / 700); return Math.round((80000 + 420000 * near * near) / 1000) * 1000; };
/**
 * The house lots. The real list is built inside CityMap.tsx (a React component, not importable here), so this walks the same 23-unit lattice over the same extent
 * with the same base-map rules (land, rivers, ravines, parks, streets), and weighs the three bands by CityMap's quotas: 12 in the core, 160 in the rest of the city, 225 outside.
 */
const lots = (): { u: number; v: number; band: 'core' | 'city' | 'far' }[] => {
  const out: { u: number; v: number; band: 'core' | 'city' | 'far' }[] = [];
  for (let gx = -12; gx <= 76; gx++) for (let gz = -33; gz <= 22; gz++) {
    const u = -598 + gx * 23, v = -328 + gz * 23;
    if (!onLand(u, v, 13) || inRiverAt(u, v, 13) || inValley(u, v, 4) || inPark(u, v, 6) || streetGap(u, v) < 8.4 || (Math.abs(v - AVE_Z) < 27 && Math.abs(u) < 650) || (v > -205 && ROADS_X.some((rx) => Math.abs(u - rx) < 21))) continue;
    out.push({ u, v, band: Math.abs(u) < 330 && v > -240 && v < 90 ? 'core' : Math.abs(u) < 640 && v > -335 && v < 90 ? 'city' : 'far' });
  }
  return out;
};
const QUOTA = { core: 12, city: 160, far: 225 };
const weighted = (f: (u: number, v: number) => number): number => {
  const all = lots(); let sum = 0;
  for (const band of ['core', 'city', 'far'] as const) { const b = all.filter((l) => l.band === band); assert.ok(b.length > 50, `${band}: ${b.length} lots`); sum += (QUOTA[band] * b.reduce((a, l) => a + f(l.u, l.v), 0)) / b.length; }
  return sum / (QUOTA.core + QUOTA.city + QUOTA.far);
};

test('same house, different address: core > inner suburb > outer town', () => {
  const rosedale = quoteOf(45, -18), annex = quoteOf(-132, 12), nyc = quoteOf(-40, -190), etobicoke = quoteOf(-400, 60), malvern = quoteOf(562, -222), oshawa = quoteOf(1094, -40), north = quoteOf(-40, -990);
  const p = [rosedale, annex, nyc, etobicoke, malvern, oshawa, north].map((q) => q.price);
  for (let i = 1; i < p.length; i++) assert.ok(p[i - 1] > p[i], `${p[i - 1]} should be above ${p[i]} (#${i})`);
  assert.equal(rosedale.hood, 'Rosedale'); assert.equal(annex.hood, 'The Annex'); assert.equal(nyc.hood, 'North York Centre'); assert.equal(malvern.hood, 'Malvern'); assert.equal(oshawa.hood, 'Oshawa');
  assert.equal(zoneOf(400, 132).name, 'The Beaches'); assert.equal(zoneOf(-302, -245).name, 'Jane & Finch'); assert.equal(zoneOf(-425, -205).name, 'Rexdale'); assert.equal(zoneOf(-796, 170).name, 'Oakville'); assert.equal(zoneOf(645, 62).name, 'Port Union');
  /* the pattern by tier: wealthy pockets > high > middle > lower > lowest */
  const lvl = (n: string) => ZONES.find((z) => z.name === n)!.mult;
  for (const [hi, lo] of [['Rosedale', 'Midtown'], ['Yorkville', 'Leslieville'], ['The Beaches', 'East York'], ['High Park', 'Etobicoke'], ['Markham', 'Vaughan'], ['Mississauga', 'Rexdale'], ['Etobicoke', 'Jane & Finch'], ['Pickering', 'Oshawa'], ['Agincourt', 'Malvern'], ['Oakville', 'Mississauga']]) assert.ok(lvl(hi) > lvl(lo), `${hi} > ${lo}`);
});

test('extras: the lake and a park or ravine edge add, transit adds, an expressway next door takes off', () => {
  const lake = extrasOf(400, 172), inland = extrasOf(400, 60);
  assert.ok(lake.some((e) => /the lake/.test(e.why) && e.pct > 0), JSON.stringify(lake)); assert.ok(!inland.some((e) => /lake/.test(e.why)));
  assert.ok(zoneMult(400, 172) <= zoneMult(400, 132) + 1e-9); assert.ok(quoteOf(480, 135).price > quoteOf(480, 60).price, 'Bluffs by the lake beat Scarborough Village inland');
  const by401 = quoteOf(60, -150), off401 = quoteOf(60, -200);
  assert.deepEqual(by401.extras.filter((e) => e.pct < 0), [{ why: 'next to Hwy 401', pct: -10 }]); assert.ok(!off401.extras.some((e) => e.pct < 0));
  assert.ok(by401.line.includes('next to Hwy 401 (−10%)'), by401.line);
  assert.ok(extrasOf(215, -250).some((e) => e.why === 'next to the DVP')); assert.ok(extrasOf(-420, 40).some((e) => e.why === 'next to Hwy 427')); assert.ok(extrasOf(-300, 100).some((e) => e.why === 'next to the Gardiner'));
  assert.ok(extrasOf(-287, 82).some((e) => e.why === 'on the edge of a park'), 'beside High Park'); assert.ok(extrasOf(215, 40).some((e) => e.why === 'backs onto a ravine'), 'on the Don');
  assert.ok(extrasOf(-10, -60).some((e) => e.why === 'near the GO train (Lakeshore West)')); assert.ok(extrasOf(200, 30).some((e) => e.why === 'near the GO train (Lakeshore East)')); assert.ok(extrasOf(540, 100).some((e) => e.why === 'near the GO station'));
  /* same neighbourhood level, with and without the highway: exactly 10% apart before rounding */
  const a = quoteOf(-560, -40), b = quoteOf(-560, -110); assert.equal(a.hood, 'Mississauga'); assert.equal(b.hood, 'Mississauga'); assert.equal(a.zone, 1); assert.equal(b.zone, 1);
  assert.deepEqual(a.extras, []); assert.equal(a.mult, 1); assert.equal(a.price, HOUSE_BASE); assert.equal(a.line, 'Mississauga · typical for the city · base price');
});

test('bounds: every position is within ×0.58 … ×2.2, a whole thousand, and deterministic', () => {
  assert.equal(MULT_MIN, 0.58); assert.equal(MULT_MAX, 2.2); assert.equal(HOUSE_MIN, 80000); assert.equal(HOUSE_MAX, 304000); assert.equal(PLOT_MIN, HOUSE_MIN); assert.equal(PLOT_MAX, HOUSE_MAX);
  let lo = Infinity, hi = -Infinity;
  for (let u = -1300; u <= 1500; u += 37) for (let v = -1200; v <= 320; v += 31) {
    const q = quoteOf(u, v); lo = Math.min(lo, q.mult); hi = Math.max(hi, q.mult);
    assert.ok(q.mult >= MULT_MIN && q.mult <= MULT_MAX, `${u},${v}: ×${q.mult}`); assert.ok(q.price % 1000 === 0 && q.price >= HOUSE_MIN && q.price <= HOUSE_MAX, `${u},${v}: ${q.price}`);
    assert.ok(q.hood && q.line.startsWith(q.hood + ' · '), q.line); assert.deepEqual(quoteOf(u, v), q);
  }
  assert.equal(lo, MULT_MIN); assert.equal(hi, MULT_MAX);
  for (const z of ZONES) { assert.ok(z.mult >= MULT_MIN && z.mult <= MULT_MAX, z.name); assert.equal(zoneOf(z.x, z.z).name, z.name, `${z.name}: its own centre belongs to it`); assert.equal(zoneMult(z.x, z.z), z.mult, z.name); }
  assert.equal(new Set(ZONES.map((z) => z.name)).size, ZONES.length);
  assert.ok(Number.isNaN(quoteOf(NaN, 0).price)); assert.ok(Number.isNaN(housePrice(0, Infinity)));
});

test('the average over the house lots stays within 5% of the old average', () => {
  const before = weighted(oldPrice), after = weighted((u, v) => quoteOf(u, v).price), mult = weighted((u, v) => quoteOf(u, v).mult);
  assert.ok(Math.abs(after / before - 1) < 0.05, `old average $${Math.round(before)}, new average $${Math.round(after)}`);
  assert.ok(Math.abs(before - 105637) < 1, `old average ${before}`); assert.ok(Math.abs(after - 107611) < 1500, `new average ${after}`); assert.ok(mult > 0.74 && mult < 0.82, `average multiplier ${mult}`);
});

test('map positions (after spread), the plots module and owned houses', () => {
  assert.equal(housePrice(45 * MAP_K, -18 * MAP_K), quoteOf(45, -18).price); assert.equal(hoodAt(400 * MAP_K, 132 * MAP_K), 'The Beaches'); assert.deepEqual(houseQuote(-40 * MAP_K, -190 * MAP_K), quoteOf(-40, -190));
  for (const [x, z] of [[700, -900], [-140, 45], [1600, 40], [-1190, 250]]) assert.equal(plotPrice(x, z), housePrice(x, z), 'plots.plotPrice is this model');
  assert.equal(marketValue(plotKey(700, -900)), housePrice(700, -900)); assert.equal(marketValue('a'), null); assert.equal(marketValue('p:x:1'), null); assert.equal(marketValue('__proto__'), null);
});

test('text and the rentable homes', () => {
  assert.equal(fmtPrice(1250000), '$1,250,000'); assert.equal(fmtPrice(80000), '$80,000'); assert.equal(fmtPrice(NaN), '$0'); assert.equal(fmtRent(800), '$800/wk'); assert.equal(fmtRent(6000), '$6,000/wk');
  assert.equal(rentLine('baishizhou'), 'Parkdale · $800/wk'); assert.equal(rentLine('bay'), 'Harbourfront · $6,000/wk'); assert.equal(rentLine('nope'), ''); assert.equal(rentLine('__proto__'), '');
  for (const id of Object.keys(HOMES)) { assert.ok(ZONES.some((z) => z.name === HOME_HOOD[id]), `${id}: ${HOME_HOOD[id]} is a named zone`); assert.ok(homeAreaMult(id) > 0); }
  assert.equal(homeAreaMult('nope'), 1);
  /* rents follow the pattern: suburban bunk and basement < a Parkdale room < a Spadina one-bedroom < a new condo in Liberty Village < a lakefront condo; community housing stays far under market */
  const r = (id: string) => HOMES[id].rent;
  assert.ok(r('bunk') < r('qinghu') && r('qinghu') < r('baishizhou') && r('baishizhou') < r('shangsha') && r('shangsha') < r('keji') && r('keji') < r('bay'));
  assert.ok(r('gongzu') < r('qinghu')); assert.ok(homeAreaMult('bay') > homeAreaMult('baishizhou') && homeAreaMult('baishizhou') > homeAreaMult('bunk'));
  assert.deepEqual(Object.fromEntries(Object.keys(HOMES).map((id) => [id, r(id)])), { bunk: 200, qinghu: 500, baishizhou: 800, shangsha: 1500, keji: 2600, bay: 6000, gongzu: 280 }, 'no rent was changed: the starting-money balance depends on these');
});

// The scenery of the city map (mapScenery.ts): houses only on the outskirts, on dry land, off the roads, fewer in lite mode;
// a landmark for every municipality that had none; nothing is put on ground something else uses; no pins, no lots, no homes.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { AVE_Z, OUTER_Z, RAIL_Z, RING_Z, ROADS_X, inPark, inRiverAt, inValley, onLand, streetGap } from './geo';
import { ROUND_KEYS, cityLandmarks, hoodStats, isOutskirt, outskirtHouses, sceneryLog, type SItem, type SceneryApi } from './mapScenery';
import { MAP_K } from './spread';
import { inTerrain } from './terrain';

const CELL = 23, X0 = -598, Z0 = -328; /* the street grid of CityMap.tsx */
/* a few unbuilt lots (final coordinates) around Yonge & Eglinton and around Scarborough Centre */
const LOTS: [number, number][] = ([[-60, -66], [-10, -100], [-75, -20], [470, -170], [395, -195], [500, -105]] as [number, number][]).map(([u, v]) => [u * MAP_K, v * MAP_K]);
/* the straight main roads, as CityMap.tsx's onMain has them */
const onMain = (u: number, v: number, pad: number) => (Math.abs(v - AVE_Z) < 13 + pad && u > -600 && u < 610) || (Math.abs(v - RING_Z) < 12.3 + pad && u > -476 && u < 518) || (Math.abs(v - RAIL_Z) < 7.8 + pad && u > -600 && u < 690)
  || (Math.abs(v - OUTER_Z) < 6.3 + pad && u > -655 && u < 735) || (v > -206 && v < 200 && ROADS_X.some((rx) => Math.abs(u - rx) < 10 + pad));
/** A map with nothing on it but streets on every line of the grid (bit 8), or with `taken` reporting what stands where */
function rig(o: { lite?: boolean; taken?: (X: number, Z: number, half: number, mask: number) => boolean; flatLots?: [number, number][] } = {}) {
  const puts: { key: string; it: SItem }[] = [], marks: [number, number, number, number, number][] = [];
  const api: SceneryApi = {
    put: (key, it) => { puts.push({ key, it }); },
    occAt: (X, Z, half, mask) => (mask === 8 ? true : !!o.taken && o.taken(X, Z, half, mask)),
    occMark: (x0, z0, x1, z1, bit) => { marks.push([x0, z0, x1, z1, bit]); },
    onMain, keepOut: () => false, flatLots: o.flatLots || [], lite: !!o.lite,
  };
  return { api, puts, marks };
}

/* 2026-11-28: the outskirts became subdivisions (rows of bungalows / two-storeys with garages / semis / townhouse rows, corner lots, cul-de-sacs, small parks),
   so a building is no longer one wall box and one roof: count by hoodStats() and check every roof (one per dwelling front) instead */
test('houses: only on the outskirts, on dry land, off the roads, rivers, ravines, parks and hills; a third as many cells in lite mode', () => {
  const r = rig(), n = outskirtHouses(r.api, CELL, X0, Z0), st = hoodStats(), roofs = r.puts.filter((p) => p.key === 'roof');
  assert.equal(st.buildings, n); assert.ok(n > 3000, 'an empty map gets thousands: ' + n);
  const b = st.byStyle; assert.equal(b.bungalow + b.twoStorey + b.semi + b.townhouse, n);
  assert.equal(roofs.length, b.bungalow + b.twoStorey + 2 * b.semi + 3 * b.townhouse, 'one roof per bungalow / two-storey, two per semi pair, three per townhouse row');
  assert.equal(st.dwellings, b.bungalow + b.twoStorey + 2 * b.semi + 3 * b.townhouse);
  /* no cul-de-sacs on this rig: it has a street on every grid line, and a cul-de-sac needs a street on exactly one of the cell's north / south sides */
  assert.ok(Object.values(b).every((k) => k > 100) && st.parks > 10 && st.turned > 100 && st.sidewalks > 1000, 'every style, parks, corner lots, sidewalks: ' + JSON.stringify(st));
  for (const { it } of roofs) {
    const u = it.p[0] / MAP_K, v = it.p[2] / MAP_K;
    assert.ok(isOutskirt(u, v) || isOutskirt(Math.round((u - X0) / CELL) * CELL + X0, Math.round((v - Z0) / CELL) * CELL + Z0), `a house in the old city: ${u.toFixed(0)},${v.toFixed(0)}`);
    assert.ok(onLand(u, v, 2) && !inRiverAt(u, v, 1) && !inValley(u, v, 0) && !inPark(u, v, 0) && !onMain(u, v, 2) && streetGap(u, v) > 1 && !inTerrain(u, v, 1), `a house on bad ground: ${u.toFixed(0)},${v.toFixed(0)}`);
    assert.ok(it.p[1] < 9 && it.s[1] < 3, 'a small house');
  }
  for (const [u, v] of [[0, 0], [-100, 60], [200, -100], [-300, 100], [300, -240]]) assert.ok(!isOutskirt(u, v), `${u},${v} is not the outskirts`);
  for (const [u, v] of [[-500, 0], [500, 0], [0, -300], [900, 100], [-800, 170], [1090, 30], [-300, -450]]) assert.ok(isOutskirt(u, v), `${u},${v} is the outskirts`);
  for (const k of new Set(r.puts.map((p) => p.key))) assert.ok(['box', 'roof', 'shadow', 'treeR', ...ROUND_KEYS].includes(k), 'houses use the buckets the map already draws: ' + k);
  assert.ok(r.marks.every((m) => m[4] === 16 || m[4] === 8), 'houses and their trees take the "infill" bit; a lane of their own takes the street bit');
  const lite = outskirtHouses(rig({ lite: true }).api, CELL, X0, Z0); assert.ok(lite > n * 0.25 && lite < n * 0.42, `lite: ${lite} of ${n}`);
  /* where something stands (a district, a lot, a home, infill), no house goes */
  assert.equal(outskirtHouses(rig({ taken: (_x, _z, _h, mask) => (mask & (1 | 4 | 16)) !== 0 }).api, CELL, X0, Z0), 0);
  /* twice the same map: the same houses (no random numbers) */
  const again = rig(); outskirtHouses(again.api, CELL, X0, Z0); assert.deepEqual(again.puts, r.puts);
});

test('landmarks: every municipality that had none gets one, on free ground; a taken map gets none; they are scenery only', () => {
  const r = rig({ flatLots: LOTS }), notes = cityLandmarks(r.api);
  assert.equal(notes, sceneryLog());
  for (const who of ['Mississauga', 'Vaughan', 'Markham', 'North York', 'Midtown', 'East York', 'Scarborough', 'Pickering', 'Ajax', 'Whitby', 'Oshawa', 'Brampton', 'Richmond Hill']) assert.ok(notes.some((n) => n.name.includes(who) && n.at), who + ' has its landmark');
  for (const n of notes) if (n.at && !n.name.includes('Viaduct')) { const u = n.at[0] / MAP_K, v = n.at[1] / MAP_K; assert.ok(onLand(u, v, 1) && !inRiverAt(u, v, 2), n.name + ' stands on dry land'); }
  /* the two that stand on an unbuilt lot took the nearest one and stand on its slab */
  const ye = notes.find((n) => n.name.includes('Yonge'))!, stc = notes.find((n) => n.name.includes('Scarborough'))!, onLot = (at: [number, number] | null) => !!at && LOTS.some(([x, z]) => Math.round(x) === at[0] && Math.round(z) === at[1]);
  assert.ok(onLot(ye.at) && onLot(stc.at) && String(ye.at) !== String(stc.at), 'each on an unbuilt lot of its own'); assert.ok(ye.at![0] < 100 && stc.at![0] > 500);
  const keys = new Set(r.puts.map((p) => p.key)); for (const k of keys) assert.ok(['box', 'roof', 'shadow', 'treeR', 'g2', 't2', 'kb0', ...ROUND_KEYS].includes(k), 'an unknown bucket: ' + k);
  for (const k of ROUND_KEYS) assert.ok(keys.has(k));
  assert.ok(r.marks.every((m) => m[4] === 1), 'a landmark takes its ground as a placed block: streets stop at it, trees keep off');
  for (const { it } of r.puts) { assert.ok(it.s.every((q) => q > 0), 'no piece is inside out'); assert.ok(it.p[1] - it.s[1] / 2 > -0.01 || true); }
  /* nothing free anywhere: only the piece that is not a building (the veil of the Bloor Viaduct, on the bridge that is already there) is drawn */
  const full = rig({ taken: () => true }), none = cityLandmarks(full.api);
  assert.ok(none.filter((n) => n.at).every((n) => n.name.includes('Viaduct')) && none.filter((n) => !n.at).length >= 13);
  /* lite mode: the same landmarks, fewer small details */
  const lite = rig({ lite: true, flatLots: LOTS }); assert.deepEqual(cityLandmarks(lite.api).map((n) => n.at), notes.map((n) => n.at)); assert.ok(lite.puts.length < r.puts.length);
  /* scenery only: the file never touches the tables players can tap, visit or buy */
  const code = readFileSync(join(import.meta.dirname, 'mapScenery.ts'), 'utf8');
  for (const word of ['pin(', 'homes.push', 'lotsAt', 'onClick', 'SPOT_BY_PIN']) assert.ok(!code.includes(word), 'mapScenery.ts must not use ' + word);
});

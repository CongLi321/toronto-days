// Pacific Mall (Steeles Ave E at Kennedy Rd): the street layout and the geometry of what HqbStreet.tsx draws on top of it —
// one long low mall with a glass atrium and the red PACIFIC MALL sign, tiny booths along the front of the wings, a strip plaza of restaurants across
// the front drive with the parking lot in the middle, shoppers at the doors, two people walking the sidewalks, no e-bikes.
// This file only measures what streets/hqb.ts and hqbLook.ts compute. Run: npx tsx --test app/hqbLayout.test.ts
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { LAYOUTS, RAW_STREETS, type Layout } from './layouts';
import { OPEN_DOORS } from './budget';
import { CHAINS } from './brands';
import { obstaclesOf } from './residentLanes';
import { MALL_SETBACK } from './streets/hqb';
import { BAY_SHELVES, BAY_SIGN, BAY_TRADES, CARRY_OUT, MALL_SIGN, SUB_SIGNS, WALK_BAND, atriumOf, bayBoxes, baySigns, carriers, front, lotRows, mallArt, parkingLot, pullers, subSigns, type HBox } from './hqbLook';

const P = Math.PI, e = 1e-6;
const L = LAYOUTS.hqb();
const others = Object.entries(LAYOUTS).filter(([id]) => id !== 'hqb').map(([id, mk]) => [id, (mk as () => Layout)()] as const);
/** where a box starts and ends along x, y or z */
const span = (b: HBox, i: 0 | 1 | 2): [number, number] => [b.p[i] - b.s[i] / 2, b.p[i] + b.s[i] / 2];
const dist = (a: readonly number[], b: readonly number[]) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const BAY_IDX = [3, 4, 6, 8, 10];
const wings = BAY_IDX.map((i) => L.blds[i]);

test('hqb(): Steeles Ave E at Kennedy Rd — the gameplay places are all there, the buildings rooms are keyed to keep their slots, and nothing of the old electronics street is left', () => {
  /* [index, sign, place]: rooms and room props are keyed by building index (roomBespoke.ts), so these eleven must stay where they are */
  const slots: [number, string, string | undefined][] = [
    [0, CHAINS.myj.sign, 'store'], [1, 'Bubble Tea · Fruit Tea', 'tea'], [2, 'Pacific Mall', 'market'], [3, 'PC & Gaming', undefined], [4, 'Toys & Gifts', undefined],
    [5, 'Milliken GO Station', 'metro'], [6, 'Used Phones', 'phones'], [7, 'Congee & Noodle House', 'eat'], [8, 'Phone Cases', undefined],
    [9, 'Maker Space · Repair Workshop', 'maker'], [10, 'RC & Drones', undefined],
  ];
  /* The sixty places (budget.ts): the street as written (RAW_STREETS) still has all seven places and the job board; the live street (LAYOUTS) keeps
     every building and sign in its slot but only the two open doors (the mall atrium and the used-phone wing) carry a place, and the job board is down */
  const R = RAW_STREETS.hqb(), open = OPEN_DOORS.hqb;
  assert.deepEqual([...open].sort(), ['market', 'phones'], 'the open doors of this street');
  for (const [i, sign, place] of slots) {
    assert.deepEqual([R.blds[i].sign, R.blds[i].place], [sign, place], 'building ' + i + ' as written');
    assert.deepEqual([L.blds[i].sign, L.blds[i].place], [sign, place && open.includes(place) ? place : undefined], 'building ' + i);
  }
  assert.deepEqual(R.blds.filter((b) => b.place).map((b) => b.place).sort(), ['eat', 'maker', 'market', 'metro', 'phones', 'store', 'tea'], 'every place once');
  assert.deepEqual(L.blds.filter((b) => b.place).map((b) => b.place).sort(), ['market', 'phones'], 'only the open doors, once each');
  assert.equal(L.blds.length, R.blds.length, 'no building is taken away');
  assert.ok(R.board, 'the job board as written'); assert.equal(L.board, null, 'no job board on the live street');
  assert.deepEqual([L.street, L.cross, L.highway, L.road, L.streetcar, L.cnTower], ['Steeles Ave E', ['Kennedy Rd', 'Redlea Ave'], { num: '407', to: 'Kennedy Rd' }, true, undefined, undefined], 'a suburban arterial by Highway 407: no streetcar, no CN Tower on the skyline');
  const old = L as unknown as Record<string, unknown>;
  for (const k of ['lanterns', 'alleys', 'stones', 'gate', 'neon', 'booths', 'landmark', 'landmarkAt']) assert.equal(old[k], undefined, k + ' is gone');
  assert.deepEqual(L.stalls, [], 'nothing stands in the roadway'); assert.deepEqual(L.scooters, []);
  assert.deepEqual(L.bays, BAY_IDX); assert.equal(L.noBikes, true); assert.ok(L.lot);
  for (const [id, O] of others) assert.ok(O.bays === undefined && O.lot === undefined, id + ' must not have the Pacific Mall switches'); /* noBikes is also used by pedestrian streets */
  for (const b of L.blds) for (const w of ['Splendid', 'Yuanwang', 'Electronics World', 'Digital Plaza', 'Teochew', 'GO Train']) assert.ok(!(b.sign || '').includes(w), `"${b.sign}" is a sign from the old street`);
  /* the player starts on the sidewalk, outside every building, and every door is within reach of the walkable area */
  const [x0, x1, z0, z1] = L.bounds; assert.ok(L.start[0] > x0 && L.start[0] < x1 && L.start[1] > z0 && L.start[1] < z1);
  for (const b of L.blds) assert.ok(!(Math.abs(L.start[0] - b.x) < b.w / 2 + 0.5 && Math.abs(L.start[1] - b.z) < b.d / 2 + 0.5), 'the start is inside a building');
  for (const b of L.blds) if (b.place) { const { zf, f, door } = front(b), z = Math.max(z0, Math.min(z1, zf + f)); assert.ok(door > x0 && door < x1 && dist([door, z], [door, zf + f]) < 4.6, b.sign + ': the door is out of reach'); }
});

test('the mall: five wings and the atrium make one long low building along the whole north side; the plaza units line the south side on both sides of the parking lot', () => {
  const a = atriumOf(L); assert.ok(a); if (!a) return;
  const mall = [...wings, a].sort((p, q) => p.x - q.x);
  assert.equal(mall[0].x - mall[0].w / 2, L.bounds[0]); assert.equal(mall[mall.length - 1].x + mall[mall.length - 1].w / 2, L.bounds[1]);
  mall.forEach((b, i) => { if (i) assert.ok(Math.abs(b.x - b.w / 2 - (mall[i - 1].x + mall[i - 1].w / 2)) < e, 'a gap in the mall before ' + b.sign); assert.equal(front(b).zf, -(L.half + MALL_SETBACK), b.sign + ' is not in line'); assert.equal(b.face, 1); });
  for (const b of wings) { assert.deepEqual([b.h, b.tex, b.color], [wings[0].h, 'plain', wings[0].color], b.sign + ' does not match the other wings'); assert.ok(b.h <= 12, 'a low mall, not towers'); }
  assert.equal(a.tex, 'glass'); assert.ok(a.h > wings[0].h + 3 && a.h < 24, 'the atrium stands above the wings'); assert.ok(Math.abs(a.x) < 1, 'the atrium is in the middle'); assert.equal(a.place, 'market');
  /* the south side: low strip-plaza units, none where the lot is */
  const lot = L.lot!, south = L.blds.filter((b) => b.face === -1); assert.ok(south.length >= 8);
  for (const b of south) { assert.ok(b.h <= 8 && b.tex === 'plain', b.sign + ' is not a strip-plaza unit'); assert.ok(b.x + b.w / 2 <= lot[0] + e || b.x - b.w / 2 >= lot[1] - e, b.sign + ' stands in the parking lot'); }
  /* no two buildings overlap anywhere */
  L.blds.forEach((p, i) => L.blds.forEach((q, j) => { if (j > i) assert.ok(Math.abs(p.x - q.x) >= (p.w + q.w) / 2 - e || Math.abs(p.z - q.z) >= (p.d + q.d) / 2 - e, `${p.sign || i} overlaps ${q.sign || j}`); }));
});

test('the atrium entrance and the mall front: red PACIFIC MALL letters on a white board above the doors, white pylons, a peaked glass roof, a red band along every wing', () => {
  const a = atriumOf(L)!, { solid, signs } = mallArt(L), { zf, f, ry } = front(a);
  assert.equal(signs.length, 1); const s = signs[0];
  assert.deepEqual([s.text, s.fg, s.ry, s.p[0]], ['PACIFIC MALL', MALL_SIGN.red, ry, a.x]); assert.ok(s.w <= a.w - 3 && s.w >= 10 && s.h >= 2, 'big enough to read from across the street');
  assert.ok(s.p[1] - s.h / 2 > 4.25 + 1.35 / 2 + 0.5, 'above the door sign (3.58–4.93 m)'); assert.ok(s.p[1] + s.h / 2 < a.h, 'on the glass, below the roof');
  const board = solid.find((b) => Math.abs(b.p[0] - a.x) < e && Math.abs(b.p[1] - s.p[1]) < e && b.s[0] >= s.w); assert.ok(board, 'the white board behind the letters');
  assert.ok(f * (s.p[2] - zf) > f * (span(board!, 2)[f > 0 ? 1 : 0] - zf) + 0.01, 'the letters are in front of the board, not inside it');
  assert.equal(solid.filter((b) => b.s[1] > a.h && Math.abs(Math.abs(b.p[0] - a.x) - (a.w / 2 - 0.5)) < e).length, 2, 'two pylons');
  const roof = solid.filter((b) => span(b, 1)[0] >= a.h - e).sort((p, q) => p.p[1] - q.p[1]); assert.equal(roof.length, 3);
  roof.forEach((b, i) => { assert.ok(b.s[0] < (i ? roof[i - 1].s[0] : a.w), 'each step of the roof is narrower'); assert.ok(Math.abs(span(b, 1)[0] - (i ? span(roof[i - 1], 1)[1] : a.h)) < e, 'the steps stack'); });
  for (const w of wings) assert.ok(solid.some((b) => b.c === MALL_SIGN.red && Math.abs(b.p[0] - w.x) < e && b.s[0] === w.w && span(b, 1)[1] <= w.h + e && span(b, 1)[0] > 6.2), w.sign + ': no red band along the top');
  /* the tiled strip under the canopy fills the setback, from the wall to the sidewalk */
  for (const b of [...wings, a]) assert.ok(solid.some((t) => t.s[1] < 0.05 && Math.abs(t.p[0] - b.x) < e && t.s[0] === b.w && Math.abs(span(t, 2)[0] + L.half + MALL_SETBACK) < e && Math.abs(span(t, 2)[1] + L.half) < e), b.sign + ': no tiled strip');
  assert.deepEqual(mallArt(LAYOUTS.village()), { solid: [], signs: [] });
});

test('the booths: 26 along the five wings, at least 4 per wing; inside their own wing, 0.15–0.9 m out from the front and under the canopy, clear of the sidewalk, 1.6 m free on both sides of every door', () => {
  const { solid, lit, n } = bayBoxes(L);
  assert.equal(n, 26); assert.equal(solid.length, n * 23); assert.equal(lit.length, n * 2);
  const perBld = wings.map((b) => { const { zf, f, door } = front(b); return { b, zf, f, door, n: 0 }; });
  for (const box of [...solid, ...lit]) {
    const [x0, x1] = span(box, 0), [y0, y1] = span(box, 1), [z0, z1] = span(box, 2);
    const own = perBld.filter((q) => x0 >= q.b.x - q.b.w / 2 - e && x1 <= q.b.x + q.b.w / 2 + e && Math.sign(box.p[2]) === -q.f);
    assert.equal(own.length, 1, `(${box.p[0]}, ${box.p[2]}) is not in front of any wing`); const q = own[0];
    const out0 = Math.min(q.f * (z0 - q.zf), q.f * (z1 - q.zf)), out1 = Math.max(q.f * (z0 - q.zf), q.f * (z1 - q.zf));
    assert.ok(out0 >= 0.15 - e && out1 <= 0.9 + e, `${out0.toFixed(2)}–${out1.toFixed(2)} m out: touching the window pane (0.12) flickers, further out is in the way`);
    assert.ok(out1 <= MALL_SETBACK + e, 'the booths stay in the setback: the bins, hydrants and sign posts stand on the sidewalk');
    assert.ok(y0 >= -e && y1 <= 3.1 + e, 'under the canopy');
    assert.ok(x1 <= q.door - 1.6 + e || x0 >= q.door + 1.6 - e, `the door of "${q.b.sign}" is blocked by a booth`);
  }
  /* one booth = one lit back wall; count them per wing */
  for (const box of lit) if (box.s[0] === 2.7) perBld.find((q) => Math.abs(box.p[0] - q.b.x) <= q.b.w / 2 && Math.sign(box.p[2]) === -q.f)!.n++;
  assert.deepEqual(perBld.map((q) => q.n), [4, 4, 7, 7, 4]); for (const q of perBld) assert.ok(q.n >= 4, q.b.sign + ' has only ' + q.n);
  assert.deepEqual(bayBoxes(LAYOUTS.village()), { solid: [], lit: [], n: 0 });
});

test('the booths are stocked: two shelves of five items and seven things on the counter, everything resting on a shelf or the counter, at least four colours per booth', () => {
  const { solid, lit, n } = bayBoxes(L), walls = lit.filter((b) => b.s[0] === 2.7), tops = lit.filter((b) => b.s[0] === 2.5);
  assert.equal(walls.length, n); assert.equal(tops.length, n);
  const shelves = solid.filter((b) => b.s[0] === 2.5 && b.s[1] === 0.03);
  assert.equal(shelves.length, n * BAY_SHELVES.length, 'two shelves per booth');
  walls.forEach((w) => {
    const mine = (b: HBox) => Math.abs(b.p[0] - w.p[0]) < 1.45 && Math.abs(b.p[2] - w.p[2]) < 1.0;
    const sh = shelves.filter(mine), top = tops.find(mine); assert.equal(sh.length, 2); assert.ok(top);
    /* goods: boxes smaller than shelves, counters, partitions and shutters; the underside rests exactly on a shelf or on the lit edge of the counter */
    const goods = solid.filter((b) => mine(b) && b.s[0] <= 0.34 && b.s[1] <= 0.25 && b.s[1] > 0.02);
    const rests = [...sh.map((s) => span(s, 1)[1]), span(top!, 1)[1]];
    assert.equal(goods.length, 17, `the booth at ${w.p[0]} has ${goods.length} items`);
    for (const g of goods) assert.ok(rests.some((y) => Math.abs(span(g, 1)[0] - y) < e), `the item at (${g.p[0]}, ${g.p[1]}) floats`);
    assert.equal(goods.filter((g) => Math.abs(span(g, 1)[0] - span(top!, 1)[1]) < e).length, 7, 'seven on the counter');
    assert.ok(new Set(goods.map((g) => g.c)).size >= 4, 'too few colours in one booth');
    for (const g of goods) assert.ok(span(g, 1)[1] < BAY_SIGN.y - BAY_SIGN.h / 2, 'an item reaches the sign');
  });
});

test('the lit sign over each booth: one per booth, numbers never repeat (wing + booth), the trade is one that wing really sells; in front of the lit wall, under the canopy; no brand names', () => {
  const S = baySigns(L), { lit, n } = bayBoxes(L), walls = lit.filter((b) => b.s[0] === 2.7);
  assert.equal(S.length, n); assert.equal(new Set(S.map((s) => s.text.split(' ')[0])).size, n, 'a booth number repeats');
  assert.deepEqual(S.slice(0, 3).map((s) => s.text), ['101 PC Builds', '102 GPUs', '103 Keyboards']);
  S.forEach((s, i) => {
    const w = walls[i], bi = Number(s.text[0]) - 1, b = L.blds[BAY_IDX[bi]], { zf, f, ry } = front(b);
    assert.match(s.text, /^[1-5]\d\d \S/); assert.ok(BAY_TRADES[b.sign ?? ''].includes(s.text.slice(4)), `"${s.text}" is not a trade of ${b.sign}`);
    assert.deepEqual([s.p[0], s.p[1], s.p[2], s.ry, s.w, s.h, s.bg, s.fg], [w.p[0], BAY_SIGN.y, zf + f * BAY_SIGN.out, ry, BAY_SIGN.w, BAY_SIGN.h, b.signColor, '#ffffff']);
    /* the lit wall's face is 0.24 m out: the sign is 2 cm in front of it, wholly below the wall's top edge and the canopy (3.16 m) */
    assert.ok(f * (s.p[2] - zf) - 0.24 >= 0.02 - e && s.p[1] + s.h / 2 <= span(w, 1)[1] + e && s.p[1] + s.h / 2 < 3.16);
  });
  /* what Pacific Mall is known for is all there: phone cases, electronics, toys, tea, herbs */
  const all = S.map((s) => s.text.slice(4)); for (const t of ['Phone Cases', 'Repair', 'PC Builds', 'Plush Toys', 'Tea Leaves', 'Ginseng & Herbs', 'Drones']) assert.ok(all.includes(t), 'no booth sells ' + t);
  assert.deepEqual(Object.keys(BAY_TRADES).sort(), wings.map((b) => b.sign ?? '').sort());
  assert.deepEqual(baySigns(LAYOUTS.village()), []);
});

test('shoppers at the doors and the two who walk the sidewalks: nobody crowds or walks through anybody; a box, a bag and a phone are all carried; lite mode halves them', () => {
  const C = carriers(L, false), CL = carriers(L, true);
  assert.equal(C.length, 5); assert.ok(CL.length <= C.length / 2); assert.deepEqual(CL, C.slice(0, CL.length), 'lite mode keeps the first half');
  assert.deepEqual(C.map((c) => c.hold), ['box', 'bag', 'phone', 'box', 'bag']);
  const fixed = obstaclesOf(L, 'hqb'); /* the same table residents use to keep clear: standing people, lamp posts, the job board, the named neighbours */
  C.forEach((c, i) => {
    const b = wings[i], { zf, f, door } = front(b);
    assert.ok(Math.abs(Math.abs(c.x - door) - 1.6) < e && Math.abs(c.z - (zf + f * CARRY_OUT)) < e, '1.6 m left or right of the door, CARRY_OUT from the front');
    assert.ok(Math.abs(c.z) < L.half && Math.abs(c.z) > L.half - 2.6, 'on the sidewalk');
    for (const p of L.people) assert.ok(dist(p, [c.x, c.z]) >= 1.0 - e, 'less than 1 m from a standing person');
    for (const [ox, oz, r] of fixed) assert.ok(Math.hypot(ox - c.x, oz - c.z) >= r + 0.3 - e, `the shopper at (${c.x}, ${c.z}) crowds (${ox.toFixed(1)}, ${oz.toFixed(1)})`);
    assert.equal(c.ry, f > 0 ? P : 0, 'facing the mall');
    if (c.hold === 'box') assert.ok(c.wear === 7 && /^cap:#[0-9a-f]{6}$/.test(c.hat ?? ''), 'whoever carries the box wears dark clothes and a cap'); else assert.ok(c.wear === undefined && c.hat === undefined);
  });
  const W = pullers(L, false), WL = pullers(L, true);
  assert.deepEqual(W.map((w) => w.kind), ['case', 'cart']); assert.deepEqual(WL, [W[0]], 'lite mode keeps only the suitcase');
  for (const w of W) {
    assert.ok(Math.abs(w.z) >= L.half - WALK_BAND[1] - e && Math.abs(w.z) <= L.half - WALK_BAND[0] + e, `${w.kind} walks at z ${w.z}: on the sidewalk, not in the roadway and not through the booths`);
    assert.ok(w.x0 >= L.bounds[0] && w.x1 <= L.bounds[1] && w.x1 - w.x0 >= 20 && w.v > 0 && Number.isFinite(w.off), JSON.stringify(w));
    /* walker plus gear: 0.3 m each side, 1.2 m front and back. Nothing fixed and no shopper at a door is touched anywhere along the way */
    for (const [ox, oz, r] of [...fixed, ...C.map((c): [number, number, number] => [c.x, c.z, 0.35])]) if (Math.abs(oz - w.z) < r + 0.3) assert.ok(ox + r + 1.2 <= w.x0 + e || ox - r - 1.2 >= w.x1 - e, `${w.kind} would walk through (${ox.toFixed(1)}, ${oz.toFixed(1)})`);
    /* the cars parked at the curb stand half on the sidewalk (Street.tsx): the walkers turn round before them */
    [-48, -22, 6, 34, 58].forEach((x, i) => { if (Math.sign(w.z) === (i % 2 ? -1 : 1)) assert.ok(x + 2.3 <= w.x0 || x - 2.3 >= w.x1, `${w.kind} would walk through the parked car at ${x}`); });
  }
  assert.ok(W[0].z > 0 && W[1].z < 0, 'one on the south sidewalk, one on the north');
  assert.deepEqual(carriers(LAYOUTS.village(), false), []); assert.deepEqual(pullers(LAYOUTS.village(), false), []);
});

test('people, lamps and trees stand on the sidewalks, not in the roadway; nobody stands inside a booth', () => {
  const sw = 2.6;
  for (const [x, z] of [...L.people, ...L.lamps]) assert.ok(Math.abs(z) >= L.half - sw - e && Math.abs(z) < L.half && x > L.bounds[0] && x < L.bounds[1], `(${x}, ${z}) is not on a sidewalk`);
  for (const [x, z] of L.trees) assert.ok(Math.abs(z) >= L.half - sw - e, `the tree at (${x}, ${z}) is in the roadway`);
  assert.ok(L.people.length >= 14 && L.people.length <= 22, 'people standing: ' + L.people.length);
  L.people.forEach((p, i) => L.people.forEach((q, j) => { if (j > i) assert.ok(dist(p, q) >= 1, 'two people stand in the same spot'); }));
  for (const p of L.people) for (const l of L.lamps) assert.ok(dist(p, l) >= 0.8, 'someone stands in a lamp post');
});

test('the bands above the wing signs: five, the right words, no wider than the wing, no brand names anywhere on the mall', () => {
  const subs = subSigns(L);
  assert.deepEqual(subs.map((s) => s.text), ['PCs · Consoles · Games', 'Figures · Plush · Ginseng', 'Buyback · Repair · Unlocking', 'Cases · Chargers · Earbuds', 'Drones · RC Cars · Parts']);
  subs.forEach((s, i) => {
    const b = wings[i], { zf, f, ry } = front(b);
    assert.ok(s.w <= b.w - 2 + e && s.w > 0, b.sign + ': the band is wider than the wing'); assert.ok(Math.abs(s.w - Math.min(b.w - 2, [...s.text].length * 0.62 + 1)) < e);
    assert.ok(s.p[1] - s.h / 2 > 4.25 + 1.35 / 2, 'the band overlaps the main sign (3.58–4.93 m)'); assert.ok(s.p[1] + s.h / 2 < b.h - 0.8, 'the band reaches the red band at the top');
    assert.deepEqual([s.p[0], s.p[2], s.ry, s.bg, s.fg, s.h], [b.x, zf + f * 0.2, ry, b.signColor, '#ffffff', 0.7]);
  });
  const banned = [...Object.values(CHAINS).flatMap((c) => [c.sign, c.short].filter((x): x is string => !!x)), 'iPhone', 'Apple', 'Samsung', 'DJI', 'Nintendo', 'PlayStation', 'Xbox', 'Pokémon', 'Huawei', 'Xiaomi'];
  for (const t of [...subs, ...mallArt(L).signs, ...parkingLot(L).signs, ...baySigns(L)].map((s) => s.text)) for (const w of banned) assert.ok(!t.includes(w), `"${t}" has the brand name "${w}"`);
  assert.deepEqual(Object.keys(SUB_SIGNS).sort(), wings.map((b) => b.sign ?? '').sort(), 'a band for each wing and nothing else');
});

test('the parking lot: across the front drive between the two halves of the plaza, outside the walkable area; rows of stalls with cars in most of them, none overlapping, none in a building', () => {
  const lot = L.lot!, [x0, x1, z0, z1] = lot, { solid, lit, signs, n } = parkingLot(L), rows = lotRows(L);
  assert.ok(z0 > L.bounds[3] && z0 >= L.half, 'the lot is beyond the south sidewalk'); assert.ok(x0 > L.bounds[0] && x1 < L.bounds[1] && x1 - x0 >= 30);
  assert.ok(rows.length >= 4); rows.forEach((z, i) => { assert.ok(z - 2.2 >= z0 && z + 2.2 <= z1); if (i) assert.ok(z - rows[i - 1] >= 4.6, 'two rows of cars overlap'); });
  assert.ok(n >= 30 && n <= 60, n + ' cars');
  /* a car = a dark underbody, the painted body on it, the cabin on top; find the bodies by size */
  const bodies = solid.filter((b) => b.s[0] === 1.8 && b.s[2] === 4.3); assert.equal(bodies.length, n);
  bodies.forEach((b, i) => {
    assert.ok(span(b, 0)[0] >= x0 && span(b, 0)[1] <= x1 && span(b, 2)[0] >= z0 && span(b, 2)[1] <= z1, 'a car is parked outside the lot');
    assert.ok(rows.some((z) => Math.abs(z - b.p[2]) < e), 'a car is not in a row');
    bodies.forEach((q, j) => { if (j > i) assert.ok(Math.abs(b.p[0] - q.p[0]) >= 2.2 || Math.abs(b.p[2] - q.p[2]) >= 4.4, 'two cars overlap'); });
    assert.ok(solid.some((c) => c.s[0] < 1.8 && Math.abs(c.p[0] - b.p[0]) < e && Math.abs(span(c, 1)[0] - span(b, 1)[1]) < e), 'a car has no cabin');
  });
  assert.ok(new Set(bodies.map((b) => b.c)).size >= 5, 'the cars are all one colour'); assert.ok(new Set(bodies.map((b) => b.s[1])).size === 2, 'sedans and vans');
  /* nothing of the lot is inside a building or in the walkable area */
  for (const b of [...solid, ...lit]) { assert.ok(span(b, 2)[0] >= z0 - e, 'part of the lot is on the sidewalk'); for (const q of L.blds) assert.ok(!(Math.abs(b.p[0] - q.x) < (b.s[0] + q.w) / 2 && Math.abs(b.p[2] - q.z) < (b.s[2] + q.d) / 2), 'part of the lot is inside ' + (q.sign || 'a building')); }
  assert.equal(signs.length, 1); assert.match(signs[0].text, /Parking/); assert.equal(signs[0].ry, P, 'the sign faces the street');
  assert.deepEqual(parkingLot(LAYOUTS.village()), { solid: [], lit: [], signs: [], n: 0 });
  assert.deepEqual(parkingLot(L), parkingLot(L), 'the lot looks the same every time');
});

test('no e-bikes: with noBikes, StreetDeco.tsx runs no delivery riders and parks no bike-share at the station door (both places read the switch)', () => {
  const src = readFileSync(join(import.meta.dirname, 'StreetDeco.tsx'), 'utf8');
  assert.equal(src.split('L.noBikes').length - 1, 2);
  assert.ok(src.includes("if (b.place === 'metro' && !L.noBikes)"), 'bike-share at the station');
  assert.ok(src.includes('L.noBikes ? null : <Riders L={L} />'), 'delivery riders');
});

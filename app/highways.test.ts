// Highway 401 and Highway 407 on the city map (highways.ts): the overlay sits exactly on the roads CityMap.tsx lays, the lanes are on asphalt and fit the tunnel mouths,
// traffic stays on the road, every interchange has its deck, the expressways carry shields instead of plain-text names.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { OUTER_Z, RING_Z, ROADS_X, STREETS, distToPath } from './geo';
import { CAR, DECKS, DECK_SLOPE, DECK_Y, EDGE_401, EDGE_407, GANTRIES, H401, H401_EAST, H401_RUN, H407, HWY_LANES, INTERCHANGES, LANES_401, LANES_407, LANES_EAST, SHIELDS, SLIP_W, TRUCK, X401, X407,
  lampMasts, laneCount, overpassLift, pathAt, pathLength, slips, solveRamps, vehicleAt } from './highways';
import { runOf } from './portals';
import { MAP_K } from './spread';

const src = (f: string) => readFileSync(join(import.meta.dirname, f), 'utf8');

test('the overlay lies on the roads CityMap.tsx lays: same centre lines, same ends, same widths', () => {
  const map = src('CityMap.tsx');
  assert.ok(map.includes('road(21, RING_Z, 986, 22, true)'), 'the 401 is laid as road(21, RING_Z, 986, 22, true): highways.ts H401 copies these numbers');
  assert.ok(map.includes('road(40, OUTER_Z, 1380, 10, true)'), 'the 407 is laid as road(40, OUTER_Z, 1380, 10, true): highways.ts H407 copies these numbers');
  assert.deepEqual([H401.z, H401.x0, H401.x1, H401.half], [RING_Z, -472, 514, 11]); assert.deepEqual([H407.z, H407.x0, H407.x1, H407.half], [OUTER_Z, -650, 730, 5]);
  assert.deepEqual(H401_RUN, [runOf('ring').a, runOf('ring').b]);
  assert.ok(EDGE_401 <= 12.3 + 1e-9, 'the lots beside the 401 start 13.5 from its centre line: the 401 cannot be drawn wider than the shoulder CityMap.tsx lays');
  assert.ok(EDGE_407 > H407.half && EDGE_407 <= 8, 'nothing stands within 8 of the 407 centre line (homes, trees): it may be drawn that wide, no wider');
  assert.ok(EDGE_401 * 2 > EDGE_407 * 2 + 6, 'the 401 is clearly the wider of the two');
  for (const s of STREETS) if (s.kind === 'art') assert.ok(s.w < EDGE_407, s.name + ': every arterial is thinner than the 407');
  const east = STREETS.find((s) => s.name === 'Highway 401')!; for (const [x, z] of H401_EAST) assert.ok(distToPath(x, z, east.path) < 1e-6, 'the 401 east runs along the ribbon in geo.ts');
});

test('lanes: on the asphalt, not on a barrier, inside the tunnel mouths; four bands on the 401, two carriageways on the 407', () => {
  const carHalf = CAR.w / 2 / MAP_K, truckHalf = TRUCK.w / 2 / MAP_K, ring = runOf('ring');
  assert.equal(LANES_401.length, 4);
  for (const [i, lat] of LANES_401.entries()) {
    const band = i < 2 ? X401.express : X401.collector;
    assert.ok(lat - truckHalf >= band[0] && lat + truckHalf <= band[1], `401 lane ${lat} is inside its band`);
    assert.ok(lat + truckHalf <= ring.w / 2, `401 lane ${lat} fits the tunnel mouth`);
  }
  assert.ok(Math.abs(LANES_401[1] - LANES_401[0]) >= 2 * truckHalf && Math.abs(LANES_401[3] - LANES_401[2]) >= 2 * truckHalf, 'two lanes of a band do not overlap');
  assert.ok((TRUCK.h + 1.3) / MAP_K <= ring.h - 0.3, 'a truck is lower than the tunnel');
  for (const lat of LANES_407) assert.ok(lat - truckHalf >= X407.road[0] && lat + truckHalf <= X407.road[1], `407 lane ${lat} is on its carriageway`);
  for (const lat of LANES_EAST) assert.ok(lat - carHalf > 0.35 && lat + truckHalf <= 5, `401 east lane ${lat} is on the ribbon (10 wide, a median barrier in the middle)`);
  assert.ok(X401.median < X401.express[0] + 1e-9 && X401.express[1] <= X401.divider[0] && X401.divider[1] <= X401.collector[0] && X401.collector[1] <= X401.edge[0] && X401.edge[1] <= H401.half);
  assert.ok(TRUCK.h + 1.3 < DECK_Y, 'a truck passes under the top of an overpass deck: nothing pokes through');
});

test('traffic: denser on the 401, both directions on every road, every vehicle stays on its road', () => {
  const count = (road: string, lite = false) => HWY_LANES.filter((l) => l.road === road).reduce((n, l) => n + laneCount(l, lite), 0);
  assert.equal(HWY_LANES.filter((l) => l.road === '401').length, 8); assert.equal(HWY_LANES.filter((l) => l.road === '407').length, 4);
  for (const road of ['401', '407', '401e']) for (const dir of [1, -1]) assert.ok(HWY_LANES.some((l) => l.road === road && l.dir === dir), `${road} has traffic going ${dir}`);
  const per = (road: string) => count(road) / HWY_LANES.filter((l) => l.road === road).reduce((n, l) => n + pathLength(l.path), 0) * HWY_LANES.filter((l) => l.road === road).length;
  assert.ok(count('401') > 150 && count('401') > count('407') * 1.8 && per('401') > per('407') * 1.3, 'the 401 carries the most traffic');
  assert.ok(count('401', true) < count('401') * 0.6 && count('401', true) > 40, 'lite mode: about half');
  for (const l of HWY_LANES) {
    const n = laneCount(l, false), L = pathLength(l.path);
    for (const t of [0, 3.7, 61, 1234.5]) {
      const at = Array.from({ length: n }, (_, i) => vehicleAt(l, i, n, t));
      for (const p of at) {
        assert.ok(Math.abs(distToPath(p.x, p.z, l.path) - l.lat) < 0.35, 'a vehicle is in its lane'); assert.ok(p.show >= 0 && p.show <= 1);
        /* eastbound traffic is on the south side, westbound on the north (everybody keeps right) */
        if (l.road !== '401e') { assert.equal(Math.sign(p.z - l.path[0][1]), l.dir); assert.ok(Math.abs(Math.sin(p.yaw) - l.dir) < 1e-9, 'it points the way it drives'); }
      }
      /* two vehicles of a lane never overlap (the jitter is at most a quarter of the spacing) */
      const s = at.map((p) => p.x).sort((a, b) => a - b); if (l.road !== '401e') for (let i = 1; i < s.length; i++) assert.ok(s[i] - s[i - 1] > TRUCK.l / MAP_K + 1, `${l.road} lane ${l.lat}: two vehicles ${(s[i] - s[i - 1]).toFixed(1)} apart`);
    }
    const a = pathAt(l.path, 0), b = pathAt(l.path, L); assert.deepEqual([a.x, a.z], l.path[0]); assert.ok(Math.hypot(b.x - l.path[l.path.length - 1][0], b.z - l.path[l.path.length - 1][1]) < 1e-6);
  }
});

test('overpasses: every north–south road and arterial crosses on a deck, the cars climb it, the interchanges and their ramps are where the roads meet', () => {
  for (const rx of ROADS_X) assert.ok(DECKS.some((d) => d.over === '401' && d.kind === 'road' && d.a[0] === rx), `the road at ${rx} crosses the 401 on a deck`);
  for (const name of ['Bathurst St', 'University Ave', 'Keele St', 'Jane St', 'Islington Ave', 'Pape Ave', 'Victoria Park Ave', 'McCowan Rd']) { const s = STREETS.find((q) => q.name === name)!; assert.ok(DECKS.some((d) => d.over === '401' && d.kind === 'art' && d.a[0] === s.path[0][0]), name + ' crosses the 401 on a deck'); }
  assert.equal(DECKS.filter((d) => d.kind === 'hwy').length, 3, 'the DVP / 404 over the 401 and the 407, the 400 over the 407');
  for (const d of DECKS) {
    const h = d.over === '401' ? H401 : H407, edge = d.over === '401' ? EDGE_401 : EDGE_407;
    assert.ok(Math.min(d.a[1], d.b[1]) < h.z - edge - 1 && Math.max(d.a[1], d.b[1]) > h.z + edge + 1, 'a deck spans the whole highway');
    const x = (d.a[0] + d.b[0]) / 2; assert.ok(x > h.x0 + 10 && x < h.x1 - 10, 'a deck is over the highway, not beyond its end');
    if (d.over === '401') assert.ok(x > H401_RUN[0] + 10 && x < H401_RUN[1] - 10, 'and clear of the tunnel mouths');
  }
  /* the cars on the five roads: on the ground away from the 401, on the deck over it, a steady slope between */
  const top = (DECK_Y + 0.02) / MAP_K - 1.05;
  assert.equal(overpassLift(0), 0); assert.equal(overpassLift(RING_Z - 60), 0); assert.ok(Math.abs(overpassLift(RING_Z) - top) < 1e-9 && Math.abs(overpassLift(RING_Z + EDGE_401) - top) < 1e-9);
  for (let z = RING_Z - 40; z < RING_Z + 40; z += 0.5) { const a = overpassLift(z), b = overpassLift(z + 0.5); assert.ok(a >= 0 && a <= top + 1e-9); assert.ok(Math.abs(b - a) <= (top / DECK_SLOPE) * 0.5 + 1e-9, 'no step in the road'); }
  for (let i = 0; i < 5; i++) { const r = runOf('v' + i); assert.equal(overpassLift(r.a), 0, 'back on the ground before the north tunnel mouth'); }
  for (const n of ['401 / 427', '401 / 400', '401 / Allen Rd', '401 / Yonge St', '401 / DVP · 404', '407 / 400', '407 / 404']) assert.ok(INTERCHANGES.some((i) => i.name === n), n);
  for (const r of slips()) {
    const over401 = Math.abs(r.z - RING_Z) < 30, edge = over401 ? EDGE_401 : EDGE_407, off = Math.abs(r.z - (over401 ? RING_Z : OUTER_Z));
    assert.ok(off + r.w / 2 <= edge + 1.05 && r.w === SLIP_W, 'a slip ramp hugs the highway: at most 1 past the shoulder (the lots start 1.2 out)'); assert.ok(Math.abs(r.x1 - r.x0) >= 12);
    if (over401) assert.ok(Math.min(r.x0, r.x1) > H401_RUN[0] && Math.max(r.x0, r.x1) < H401_RUN[1], 'not into a tunnel mouth');
  }
  /* the curved ramps: on an empty map every corner gets its biggest loop; on a full one none */
  const free = { occAt: () => false, occMark: () => {}, keepOut: () => false }, full = { ...free, occAt: () => true };
  const arcs = solveRamps(free); assert.ok(arcs.length >= 28 && arcs.filter((a) => a.r === 9).length >= 20, 'only a river can stop a loop on an empty map');
  for (const a of arcs) { assert.equal(a.loop, a.r >= 5.5); assert.ok(Math.abs(Math.abs(a.a1 - a.a0) - (a.loop ? 1.5 : 0.5) * Math.PI) < 1e-9, 'a loop turns 270°, a tight ramp 90°'); }
  for (const a of arcs) { const it = INTERCHANGES.find((i) => i.name === a.name)!; assert.ok(Math.abs(Math.abs(a.cx - it.x) - (it.b + 0.8 + a.r)) < 1e-9 && Math.abs(Math.abs(a.cz - it.z) - (it.a + 0.8 + a.r)) < 1e-9, 'the circle touches both roads'); }
  assert.equal(solveRamps(full).length, 0);
});

test('shields and signs: every expressway carries its shield, the plain-text names for them are gone, the guide signs name the interchanges', () => {
  const kinds = new Set(SHIELDS.map(([k]) => k)); for (const k of ['401', '400', '427', '404', '407', 'DVP', 'QEW', 'GARDINER']) assert.ok(kinds.has(k as never), k);
  assert.ok(SHIELDS.filter(([k]) => k === '401').length >= 5 && SHIELDS.filter(([k]) => k === '407').length >= 4);
  for (const [k, x, z] of SHIELDS) { if (k === '401' && x < H401.x1) assert.equal(z, RING_Z); if (k === '407') assert.equal(z, OUTER_Z); }
  const map = src('CityMap.tsx'), labels = map.slice(map.indexOf('const ROAD_LABELS'), map.indexOf('export default function CityScene'));
  for (const gone of ['Hwy 401', 'Hwy 407', 'Hwy 427', 'Hwy 400', 'Don Valley Pkwy', 'Gardiner Expy', 'QEW']) assert.ok(!labels.includes(`['${gone}',`), gone + ' is a shield now, not a text label');
  assert.ok(labels.includes('\'Yonge St\'') && labels.includes('\'Don River\''), 'the other road and river names stay');
  assert.ok(map.includes('<MapHighways labels={names} />'));
  const tops = GANTRIES.map((g) => g.top + ' ' + g.sub).join(' | ');
  for (const t of ['401 EAST', 'Kingston / Oshawa', '401 WEST', 'London', 'Yonge St', 'Allen Rd', 'Don Valley Pkwy / 404', '427', '400', '407 ETR', 'Express Toll Route']) assert.ok(tops.includes(t), t);
  for (const g of GANTRIES) { const h = g.over === '401' ? H401_RUN : [H407.x0, H407.x1]; assert.ok(g.x > h[0] + 20 && g.x < h[1] - 20); assert.ok(!DECKS.some((d) => d.over === g.over && Math.abs((d.a[0] + d.b[0]) / 2 - g.x) < d.half + 4), `${g.top}: the posts of a sign do not stand on an overpass`); }
  assert.ok(GANTRIES.filter((g) => g.core).length >= 4 && GANTRIES.filter((g) => g.core).length < GANTRIES.length, 'lite mode keeps some of the signs');
  const masts = lampMasts(false); assert.ok(masts.length > 20 && lampMasts(true).length < masts.length);
  for (const [x, z] of masts) { const over = Math.abs(z - RING_Z) < 40 ? '401' : '407'; assert.ok(!DECKS.some((d) => d.over === over && Math.abs((d.a[0] + d.b[0]) / 2 - x) < d.half + 5), 'no mast under a deck'); }
});

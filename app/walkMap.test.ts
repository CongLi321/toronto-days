// Walking across the city map yourself (walkMap.ts): picking "Walk" starts a walk on the map instead of the canned ride scene;
// arriving runs the very same completion the ride runs (travelBy + afterTrip), so the walk costs what transit.ts says;
// Skip arrives, Cancel charges nothing and leaves the player where they were; the walker stays on land and crosses rivers on bridges.
import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { DISTRICTS, type DistrictId } from './data';
import { AVE_Z, DON, STREETS, inRiverAt } from './geo';
import { homeInside } from './households';
import { enterInside, insideNow, leaveInside } from './inside';
import { afterTrip, goStreet, stayPut, tapMap, whereNow } from './moveDo';
import { LINES } from './moveRule';
import { insideOfPlace } from './placeInside';
import { PLACE_XZ } from './placeXZ';
import { todOf } from './realClock';
import { MAP_K } from './spread';
import * as S from './store';
import { kmBetween, tripOf } from './transit';
import { rideNow, startRide, arriveRide, tripTo } from './trip';
import { mapWalkRoute } from './mapWalkRoute';
import { HOME_MARK, WALK, mapWalkSeconds, arriveMapWalk, arrivedAt, blockedAt, cancelMapWalk, dropMapWalk, gridMax, homeStart, inLakeWater, inRiverWater, onRoad, makeGrid, mapWalkNow, roadY, rulesFor, slide, walkLive, walkMetres, walkOnMap } from './walkMap';

after(() => { dropMapWalk(); leaveInside(); });
const fresh = (over: Partial<ReturnType<typeof S.get>> = {}) => { dropMapWalk(); leaveInside(); if (rideNow()) arriveRide(); S.resetGame(); S.set({ created: true, mode: 'map', district: 'tech' as DistrictId, money: 500, energy: 80, ...over } as never); };
const K = MAP_K, at = (id: string): [number, number] => [PLACE_XZ[id][0] * K, PLACE_XZ[id][1] * K];

test('picking Walk starts a walk on the map; arriving goes through travelBy exactly like the ride: same minutes, same energy, no fare', () => {
  fresh(); const s0 = S.get(), t = tripOf('walk', kmBetween('tech', 'cbd'), todOf(s0.mins) / 60, { money: s0.money, ebike: s0.ebike, car: s0.car });
  let calls = 0; const arrive = () => { calls++; afterTrip(null, S.travelBy('walk', 'cbd' as DistrictId)); };
  assert.equal(walkOnMap('cbd' as DistrictId, DISTRICTS.cbd.name, arrive), true);
  assert.deepEqual(mapWalkNow(), { to: 'cbd', toName: DISTRICTS.cbd.name, from: 'tech', back: 'map' }); assert.equal(rideNow(), null, 'no ride scene');
  assert.equal(S.get().district, 'tech'); assert.equal(S.get().mins, s0.mins, 'nothing happens until arrival'); assert.equal(S.get().energy, s0.energy);
  arriveMapWalk(); arriveMapWalk();
  assert.equal(calls, 1, 'the arrival runs once'); assert.equal(mapWalkNow(), null);
  const s1 = S.get(); assert.equal(s1.mode, 'street'); assert.equal(s1.district, 'cbd'); assert.equal(s1.mins - s0.mins, t.mins); assert.ok(!s1.ledger.some((l) => l.amt < 0), 'walking is free: nothing was paid');
  assert.ok(s1.energy <= s0.energy + (t.fx.energy || 0), 'the walk tires you (the minutes on the road take a little more)'); assert.ok(s1.skills.fit >= s0.skills.fit);
  /* the same trip by the old ride scene ends in the same state */
  fresh(); startRide({ way: 'walk', to: 'cbd' as DistrictId, fromName: '', toName: '', mins: t.mins, fare: 0, crowded: false, car: null, ms: 5000, waitMs: 0 }, () => { afterTrip(null, S.travelBy('walk', 'cbd' as DistrictId)); }); arriveRide();
  const s2 = S.get(); assert.deepEqual([s2.mode, s2.district, s2.mins, s2.money, s2.energy], [s1.mode, s1.district, s1.mins, s1.money, s1.energy]);
});

test('Cancel: nothing is charged, no time passes, the player is still where they were (back on the street if that is where they picked Walk)', () => {
  fresh(); const s0 = S.get(); let calls = 0;
  walkOnMap('cbd' as DistrictId, 'x', () => { calls++; }); cancelMapWalk(); arriveMapWalk();
  assert.equal(calls, 0); assert.equal(mapWalkNow(), null); const s1 = S.get(); assert.deepEqual([s1.mode, s1.district, s1.mins, s1.money, s1.energy], ['map', 'tech', s0.mins, s0.money, s0.energy]);
  fresh({ mode: 'street' } as never); assert.equal(walkOnMap('cbd' as DistrictId, 'x', () => { calls++; }), true); assert.equal(S.get().mode, 'map', 'the map opens for the walk'); assert.equal(mapWalkNow()?.back, 'street');
  cancelMapWalk(); assert.equal(S.get().mode, 'street'); assert.equal(S.get().district, 'tech'); assert.equal(calls, 0);
});

test('while walking the player is on the way: no second trip, no place name opens anything, the map button says so', () => {
  fresh(); walkOnMap('cbd' as DistrictId, 'x', () => {});
  assert.equal(whereNow().riding, true); assert.equal(stayPut(), true); assert.equal(S.get().toast, LINES.riding);
  goStreet('dongmen' as DistrictId); assert.equal(tripTo(), null, 'tapping another district on the way opens nothing'); assert.equal(S.get().district, 'tech');
  goStreet('tech' as DistrictId); assert.equal(S.get().mode, 'map'); tapMap(); assert.equal(S.get().mode, 'map');
  assert.equal(walkOnMap('dongmen' as DistrictId, 'y', () => {}), false, 'one walk at a time'); assert.equal(mapWalkNow()?.to, 'cbd');
  dropMapWalk(); assert.equal(whereNow().riding, false);
});

test('unmapped destinations are rejected; cancelling a walk from an interior returns there', () => {
  fresh(); assert.equal(walkOnMap('tech' as DistrictId, 'x', () => {}), false); assert.equal(walkOnMap('nowhere' as DistrictId, 'x', () => {}), false); assert.equal(walkOnMap('__proto__' as DistrictId, 'x', () => {}), false);
  fresh({ mode: 'street', district: 'longhua' } as never); enterInside(insideOfPlace('longhua', 'factory')!); assert.equal(walkOnMap('cbd' as DistrictId, 'x', () => {}), true); assert.equal(insideNow(), null); cancelMapWalk(); assert.equal(S.get().mode, 'street'); assert.equal(insideNow()?.place, 'factory'); leaveInside();
  assert.equal(mapWalkNow(), null);
});

test('walking from home starts at your own front door: the green home marker (in your room) or the house you bought, not the district pin', () => {
  /* in your own room: the walk is flagged as from home, the map opens, and Cancel puts you back in the room */
  fresh({ mode: 'room', district: 'tech', home: 'keji' } as never);
  assert.equal(walkOnMap('cbd' as DistrictId, 'x', () => {}), true);
  assert.deepEqual(mapWalkNow(), { to: 'cbd', toName: 'x', from: 'tech', back: 'room', home: 'rent' }); assert.equal(S.get().mode, 'map');
  cancelMapWalk(); assert.equal(S.get().mode, 'room', 'Cancel: back in your room'); assert.equal(S.get().district, 'tech');
  /* in the house you bought (entered from the map): out of its door, the house is left behind */
  fresh(); enterInside(homeInside(9999, true)); assert.equal(walkOnMap('cbd' as DistrictId, 'x', () => {}), true);
  assert.equal(mapWalkNow()?.home, 9999); assert.equal(insideNow(), null); dropMapWalk();
  /* A walk from a neighbour's home starts at their address. */
  fresh(); enterInside(homeInside(9999, false)); assert.equal(walkOnMap('cbd' as DistrictId, 'x', () => {}), true); assert.equal(mapWalkNow()?.home,9999); cancelMapWalk(); assert.equal(insideNow()?.id,'h:9999'); leaveInside();
  /* from the map or the street: the district's pin, as before */
  fresh(); walkOnMap('cbd' as DistrictId, 'x', () => {}); assert.equal(mapWalkNow()?.home, undefined); dropMapWalk();
  /* where it starts: beside the home marker MyPlaces.tsx hangs at the pin + 12, or the bought house itself */
  const pin = { x: 100, z: -50 }, homes: [number, number][] = [[1, 2], [300, 400]];
  assert.deepEqual(homeStart('rent', pin, homes), [100 + HOME_MARK, -50 + HOME_MARK]); assert.equal(HOME_MARK, 12);
  assert.deepEqual(homeStart(1, pin, homes), [300, 400]); assert.equal(homeStart(5, pin, homes), null); assert.equal(homeStart(undefined, pin, homes), null); assert.equal(homeStart('rent', undefined, homes), null);
  const places = readFileSync(join(import.meta.dirname, 'MyPlaces.tsx'), 'utf8'); assert.ok(places.includes('mark(at.x + 12, at.y + 30, at.z + 12)') || places.includes('mark(at.x + 12, at.z + 12'), 'the marker offset is the one homeStart uses');
  const walker = readFileSync(join(import.meta.dirname, 'MapWalk.tsx'), 'utf8'); assert.ok(walker.includes('homeStart(walk.home, address, homes) ?? at(walk.from)'));
});

test('automatic map walks take two to six seconds; distance agrees with the travel sheet', () => {
  assert.equal(mapWalkSeconds(0), 2); assert.equal(mapWalkSeconds(10000), 6);
  for (const [a, b] of [['tech', 'cbd'], ['cbd', 'dongmen'], ['village', 'tech'], ['dongmen', 'nantou'], ['tech', 'bay']]) {
    const secs = Math.hypot(at(a)[0] - at(b)[0], at(a)[1] - at(b)[1]) / WALK.speed; assert.ok(mapWalkSeconds(secs * WALK.speed) >= 2 && mapWalkSeconds(secs * WALK.speed) <= 6, `${a} → ${b}: ${secs.toFixed(1)} s`);
  }
  const d = Math.hypot(at('tech')[0] - at('cbd')[0], at('tech')[1] - at('cbd')[1]);
  assert.ok(Math.abs(walkMetres(d) / 1000 - kmBetween('tech', 'cbd')) < 0.06, 'the pill and the travel sheet agree on the distance'); assert.equal(walkMetres(0), 0); assert.equal(walkMetres(15), 300);
  assert.equal(walkLive.dist >= 0, true);
});

test('automatic route goes around a wall and does not cross a sealed barrier', () => {
  const wall = (x: number, z: number) => x >= 18 && x <= 42 && Math.abs(z) <= 14;
  const route = mapWalkRoute([0, 0], [80, 0], 8, (x, z) => !wall(x, z));
  assert.ok(route && route.length > 2);
  for (let i = 1; i < route.length; i++) for (let n = 0; n <= 100; n++) {
    const [x, z] = route[i - 1], [xx, zz] = route[i];
    assert.ok(!wall(x + (xx - x) * n / 100, z + (zz - z) * n / 100));
  }
  assert.ok(Math.hypot(route.at(-1)![0] - 80, route.at(-1)![1]) <= 8);
  assert.equal(mapWalkRoute([0, 0], [80, 0], 8, (x, z) => Math.abs(x) < 10 && Math.abs(z) < 10), null);
});

test('arrival is the destination pin only: inside its circle, not at another district on the way', () => {
  const dest = at('dongmen'); assert.equal(arrivedAt(dest[0] + WALK.arrive - 0.1, dest[1], dest), true); assert.equal(arrivedAt(dest[0] + WALK.arrive + 0.1, dest[1], dest), false);
  /* tech → dongmen passes right over cbd: standing on cbd's pin is not arriving */
  assert.equal(arrivedAt(at('cbd')[0], at('cbd')[1], dest), false);
});

test('the walker stays on land: not into Lake Ontario, across the rivers only where a road crosses, not over the hills; every place can be walked to', () => {
  assert.equal(inLakeWater(0, 60), false); assert.equal(inLakeWater(0, 450), true, 'south of the islands'); assert.equal(inLakeWater(-2000, 0), false, 'land carries on to the west'); assert.equal(inLakeWater(0, -900), false);
  assert.equal(inLakeWater(1500, 300), true, 'east of Pickering the lake comes further north');
  /* the Don, taken from geo.ts itself: where Bloor St crosses it is a bridge; some stretch away from every road is water */
  const bloor = DON.path.reduce((p, q) => (Math.abs(q[1] - AVE_Z) < Math.abs(p[1] - AVE_Z) ? q : p));
  assert.equal(inRiverAt(bloor[0], bloor[1]), true); assert.equal(onRoad(bloor[0], bloor[1]), true); assert.equal(inRiverWater(bloor[0], bloor[1]), false, 'Bloor St crosses the Don');
  const wet = DON.path.filter(([x, z]) => z < 120 && !onRoad(x, z, 1.5)); assert.ok(wet.length > DON.path.length / 3, 'most of the river above its mouth is not under a road');
  for (const [x, z] of wet) { assert.equal(inRiverWater(x, z), true); assert.equal(blockedAt(x * K, z * K), 'river'); assert.equal(blockedAt(x * K, z * K, { water: false, hills: true }), ''); }
  assert.equal(inRiverWater(bloor[0] - DON.w / 2 - 40, 60), false, 'well clear of the river');
  assert.equal(blockedAt(0, 450 * K), 'lake'); assert.equal(blockedAt(0, 0), ''); assert.equal(blockedAt(-5000, 0), 'edge'); assert.equal(blockedAt(0, 450 * K, { water: false, hills: true }), '');
  /* every place with a position can be reached: its own spot is walkable under the rules of a walk that ends there */
  for (const id of Object.keys(PLACE_XZ)) { const p = at(id), r = rulesFor(at('cbd'), p); assert.equal(blockedAt(p[0], p[1], r), '', id + ' cannot be stood on'); }
  assert.deepEqual(rulesFor(at('tech'), at('cbd')), { water: true, hills: true }, 'an ordinary walk downtown keeps every rule');
  assert.deepEqual(rulesFor([0, 0], [0, 450 * K]), { water: false, hills: true }, 'a walk that ends in the water (an island) may cross water');
});
test('sliding along a shore, the grids, the height of the road', () => {
  const north = (x: number, z: number) => z <= 10;
  assert.deepEqual(slide(0, 9, 1, 2, north), [1, 9], 'blocked to the south: slides east'); assert.deepEqual(slide(0, 0, 1, 2, north), [1, 2]); assert.deepEqual(slide(0, 9, 0, 2, north), [0, 9]);
  const g = makeGrid([[0, 10, 0, 10, 5, 0], [100, 120, 100, 120, 7, 10], [-60, 200, -3, -1, 2, 0]]);
  assert.equal(gridMax(g, 5, 5), 5); assert.equal(gridMax(g, 11, 5), -Infinity); assert.equal(gridMax(g, 11, 5, 1.5), 5); assert.equal(gridMax(g, 110, 110), 7); assert.equal(gridMax(g, 101, 101), -Infinity, 'round: the corner of its box is outside');
  assert.equal(gridMax(g, 150, -2), 2, 'a long box is found in every cell it crosses'); assert.equal(gridMax(g, 5, -1, 2), 5);
  assert.equal(roadY(0, AVE_Z * K), 1); const st = STREETS.find((s) => s.name === 'Queen St')!; assert.equal(roadY(100 * K, st.path[0][1] * K), 0.9, 'an arterial'); assert.equal(onRoad(100, st.path[0][1]), true); assert.equal(roadY(100 * K, (st.path[0][1] - 8) * K), 0, 'grass beside it');
});

test('the wiring: the walker is mounted on the city map; Walk in the travel sheet tries the map walk first and arrives through the same completion as the ride', () => {
  const map = readFileSync(join(import.meta.dirname, 'CityMap.tsx'), 'utf8');
  assert.ok(map.includes('<MapWalk pins={pins} homes={homes} lots={lots} />'));
  const walker = readFileSync(join(import.meta.dirname, 'MapWalk.tsx'), 'utf8');
  assert.doesNotMatch(walker, /camera\.position|camera\.lookAt|controls\.target|controls\.enabled|lens\.far/);
  assert.ok(walker.includes('alongWay(path, progress)'));
  const sheet = readFileSync(join(import.meta.dirname, 'TravelSheet.tsx'), 'utf8'), i = sheet.indexOf("if (way === 'walk')"), j = sheet.indexOf('startRide({');
  assert.ok(i > 0 && j > i && sheet.includes('walkOnMap(dest, toName, arrive, homeTrip)'));
  assert.ok(sheet.includes('afterTrip(why, travelBy(way, dest, homeTrip))'));
  assert.equal(sheet.split('walkOnMap(').length, 2, 'only the walk goes to the map; the other four ways are untouched');
});

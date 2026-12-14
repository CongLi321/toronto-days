// The two-way road of the ride scene (twoWay.ts): one lane each way, Canada drives on the right, the yellow centre line in the middle,
// slower traffic ahead in your lane, oncoming traffic coming at you at the combined speed, bumps only over the centre line.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { BEHIND, CENTRE_GAP, CENTRE_X, CURB_X, EDGE_X, FAR, LANE_W, LANE_XS, MY_LANE_X, ONCOMING_X, SIZE, besideMe, carAhead, hitOncoming, laneOf, laneX, makeTraffic, oncomingClear, rideTip, stepTraffic, uberDriver, type RoadCar } from './twoWay';

const car = (lane: RoadCar['lane'], d: number, v = 10, kind: RoadCar['kind'] = 'car'): RoadCar => ({ lane, kind, color: '#fff', d, v, len: SIZE[kind][0], half: SIZE[kind][1] });

test('the road: your lane on the right, the oncoming lane on the left, the centre line between them, white edge lines inside the curbs', () => {
  assert.equal(CENTRE_X, 0); assert.ok(MY_LANE_X > 0 && ONCOMING_X < 0, 'Canada drives on the right');
  assert.equal(MY_LANE_X - ONCOMING_X, LANE_W, 'one lane each way'); assert.equal(MY_LANE_X, -ONCOMING_X, 'the centre line is halfway');
  assert.deepEqual([...LANE_XS], [ONCOMING_X, MY_LANE_X], 'lane 0 = oncoming (left), lane 1 = yours (right)');
  assert.ok(CENTRE_GAP > 0 && CENTRE_GAP < 0.3, 'a double line: two lines close either side of the centre');
  assert.ok(EDGE_X > MY_LANE_X + 1 && EDGE_X < CURB_X && CURB_X - EDGE_X < 1, 'edge line just inside the curb');
  assert.equal(laneX('mine'), MY_LANE_X); assert.equal(laneX('oncoming'), ONCOMING_X);
  assert.equal(laneOf(MY_LANE_X), 'mine'); assert.equal(laneOf(ONCOMING_X), 'oncoming'); assert.equal(laneOf(0), 'oncoming', 'on the centre line is already over it'); assert.equal(laneOf(0.5), 'mine');
});

test('the traffic: slower cars ahead in your lane, more oncoming in the other (a TTC bus and trucks among them); fewer in lite mode; the same street every trip', () => {
  const full = makeTraffic(false), lite = makeTraffic(true);
  const n = (l: RoadCar[], lane: RoadCar['lane']) => l.filter((c) => c.lane === lane).length;
  assert.ok(n(full, 'mine') >= 4 && n(full, 'oncoming') >= 6); assert.ok(lite.length < full.length && n(lite, 'mine') >= 2 && n(lite, 'oncoming') >= 3);
  assert.ok(full.some((c) => c.lane === 'oncoming' && c.kind === 'bus') && full.some((c) => c.kind === 'truck'), 'a TTC bus and a truck');
  assert.ok(full.find((c) => c.kind === 'bus')!.color === '#d3222a', 'TTC red');
  for (const c of full) { assert.ok(c.d > 0 && c.d < FAR + 20, 'spread over the visible road ahead'); assert.deepEqual([c.len, c.half], SIZE[c.kind]); }
  for (const c of full.filter((x) => x.lane === 'mine')) assert.ok(c.v >= 9 && c.v <= 15, 'slower than you (21–25 m/s)');
  assert.deepEqual(makeTraffic(false), full, 'fixed seed');
  /* no two cars of a lane overlap at the start */
  for (const lane of ['mine', 'oncoming'] as const) { const l = full.filter((c) => c.lane === lane).sort((a, b) => a.d - b.d); for (let i = 1; i < l.length; i++) assert.ok(l[i].d - l[i - 1].d > (l[i].len + l[i - 1].len) / 2, lane); }
});

test('the oncoming lane comes towards you at the combined speed; a car ahead in your lane closes at the difference', () => {
  const on = car('oncoming', 100, 15), ah = car('mine', 100, 10), cars = [on, ah];
  stepTraffic(cars, 1, 25);
  assert.equal(on.d, 100 - (25 + 15), 'oncoming: 40 m closer in a second'); assert.equal(ah.d, 100 - (25 - 10), 'ahead: 15 m closer');
  stepTraffic(cars, 1, 0); assert.equal(on.d, 60 - 15, 'standing still, oncoming cars still come'); assert.equal(ah.d, 85 + 10, 'and the car ahead drives away');
});

test('traffic that falls behind comes back far ahead (behind the last car of its lane); a car that out-runs a walker comes up again from behind', () => {
  const a = car('oncoming', BEHIND + 1, 15), b = car('oncoming', 200, 15), c = car('mine', FAR + 59, 14), cars = [a, b, c];
  a.hit = true; stepTraffic(cars, 0.2, 3.4);
  assert.ok(a.d >= FAR && a.d > b.d + (a.len + b.len) / 2, 'respawned ahead, not on top of the other'); assert.equal(a.hit, false, 'a new pass can bump again');
  assert.ok(c.d < 0, 'the car in your lane that drove off ahead comes again from behind');
});

test('cars of your lane queue: a faster one behind a slower one takes its speed instead of driving through it', () => {
  const slow = car('mine', 40, 9), fast = car('mine', 34, 15), cars = [slow, fast]; stepTraffic(cars, 0.016, 20);
  assert.equal(fast.v, 9);
});

test('what is ahead and what is coming: the car to pass, whether the oncoming lane is clear, whether a car is alongside', () => {
  const ah = car('mine', 12), on = car('oncoming', 90), cars = [ah, on];
  assert.equal(carAhead(cars, MY_LANE_X, 20), ah); assert.equal(carAhead(cars, MY_LANE_X, 5), null, 'too far to matter'); assert.equal(carAhead(cars, ONCOMING_X, 20), null, 'out in the other lane nothing is ahead of you');
  assert.equal(oncomingClear(cars, 80), true); assert.equal(oncomingClear(cars, 140), false);
  assert.equal(besideMe([car('mine', 1)]), true); assert.equal(besideMe([car('mine', 20)]), false);
});

test('bumps: only an oncoming car, only when you are over the centre line in its path, once per car per pass', () => {
  const on = car('oncoming', 1, 15), cars = [on, car('mine', 0.5)];
  assert.equal(hitOncoming(cars, MY_LANE_X, 0.92, 2.1), null, 'in your own lane nothing hits you');
  assert.equal(hitOncoming(cars, ONCOMING_X, 0.45, 1.0), on, 'on the motorcycle in the oncoming lane'); assert.equal(hitOncoming(cars, ONCOMING_X, 0.45, 1.0), null, 'once');
  const far = car('oncoming', 30, 15); assert.equal(hitOncoming([far], ONCOMING_X, 0.92, 2.1), null, 'still 30 m off');
  const bus = car('oncoming', 7, 15, 'bus'); assert.equal(hitOncoming([bus], ONCOMING_X + 0.3, 0.92, 2.1), bus, 'a 12 m bus reaches 6 m each way');
});

test('the tip on the road: pass when the oncoming lane is clear; the Uber driver does it himself', () => {
  const L = { blocked: true, clear: false, danger: false, crashAt: -99, t: 10 };
  assert.equal(rideTip('car', true, L), 'Slow car ahead. Pass when the oncoming lane is clear');
  assert.match(rideTip('ebike', true, { ...L, clear: true }), /oncoming lane is clear: pass now/);
  assert.equal(rideTip('ebike', true, { ...L, blocked: false, danger: true }), 'Oncoming car! Get back in your lane');
  assert.match(rideTip('car', true, { ...L, crashAt: 9 }), /Bump!.*Mood/); assert.equal(rideTip('taxi', false, L), ''); assert.equal(rideTip('walk', true, L), '', 'on foot the character weaves round people by itself (2026-11-29): no tip'); assert.equal(rideTip('walk', false, { ...L, blocked: false }), '');
  assert.equal(rideTip('car', true, { ...L, blocked: false }), '');
});

test('the Uber driver: a name and ★4.9, the same for the same trip', () => {
  const a = uberDriver('cbd'); assert.ok(a.name.length > 2); assert.equal(a.stars, '4.9'); assert.deepEqual(uberDriver('cbd'), a);
  const hud = readFileSync(join(import.meta.dirname, 'RideHud.tsx'), 'utf8'); assert.ok(hud.includes('Your driver: {drv.name}') && hud.includes('★{drv.stars}'));
});

test('the wiring: the ride scene draws the two-way road for every road ride and keeps a cheap lite mode; steering has two lanes on the road', () => {
  const scene = readFileSync(join(import.meta.dirname, 'RideScene.tsx'), 'utf8'), trip = readFileSync(join(import.meta.dirname, 'trip.ts'), 'utf8');
  assert.ok(scene.includes('makeTraffic(lite)') && scene.includes('stepTraffic(road') && scene.includes('hitOncoming(road'));
  assert.ok(scene.includes("bump('fun', -5)"), 'a bump costs a little mood, nothing else'); assert.ok(!/pay\(|money/.test(scene), 'no money is lost in a bump');
  assert.ok(trip.includes("(w === 'walk' ? 3 : 2)"));
});

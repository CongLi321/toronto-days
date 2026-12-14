// The shared orbit camera's maths (camRig.ts), the room looks (roomLook.ts, the pure parts) and where you stand on entering a room (roomWay.ts startOf).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { DEG, ROOM_LIMITS, ROOM_START, STREET_LIMITS, camOffset, clampOrbit, dragOrbit, followK, moveDir, pinchOrbit, roomDist, segHitsBox, startOrbit, turnOrbit, wrapAngle, zoomOrbit, type Orbit } from './camRig';
import { LOOK_BY_KIND, LIGHTING, ROOM_LOOKS, castsShadow, lampsOf, lookOf } from './roomLook';
import { ROOM_KINDS } from './venues';
import { freeOf, startOf } from './roomWay';
import { roomPlan } from './venueRooms';

const near = (a: number, b: number, e = 1e-9) => Math.abs(a - b) < e;
const base: Orbit = { yaw: Math.PI, pitch: ROOM_START.pitch, dist: ROOM_START.dist, overview: false };

test('the start: behind, 3-5 m back, 20-30 degrees down; streets a little further back', () => {
  assert.ok(ROOM_START.dist >= 3 && ROOM_START.dist <= 5 && ROOM_START.pitch >= 20 * DEG && ROOM_START.pitch <= 30 * DEG);
  const o = startOrbit(Math.PI, ROOM_START, ROOM_LIMITS, null); assert.equal(o.dist, ROOM_START.dist); assert.equal(o.overview, false);
  assert.equal(startOrbit(0, ROOM_START, ROOM_LIMITS, 50).dist, ROOM_LIMITS.distMax, 'a remembered zoom is clamped too');
  assert.equal(startOrbit(0, ROOM_START, ROOM_LIMITS, 2.5).dist, 2.5, 'the remembered zoom is used');
});

test('clamps: pitch 5-70 degrees, distance 1.8-9 in rooms (12 on streets), yaw wrapped, NaN distance safe', () => {
  const lo = clampOrbit({ ...base, pitch: -1, dist: 0.2 }, ROOM_LIMITS), hi = clampOrbit({ ...base, pitch: 2, dist: 99 }, ROOM_LIMITS);
  assert.ok(near(lo.pitch, 5 * DEG) && near(hi.pitch, 70 * DEG)); assert.equal(lo.dist, 1.8); assert.equal(hi.dist, 9);
  assert.equal(clampOrbit({ ...base, dist: 99 }, STREET_LIMITS).dist, 12);
  assert.equal(clampOrbit({ ...base, dist: NaN }, ROOM_LIMITS).dist, 1.8);
  assert.ok(near(clampOrbit({ ...base, yaw: 7 * Math.PI }, ROOM_LIMITS).yaw, Math.PI) || near(clampOrbit({ ...base, yaw: 7 * Math.PI }, ROOM_LIMITS).yaw, -Math.PI));
  assert.equal(clampOrbit({ ...base, overview: true }, STREET_LIMITS).overview, false, 'streets have no overview step');
});

test('drag: horizontal orbits all the way round, vertical tilts within the clamp; Q / E turn', () => {
  let o = base; for (let i = 0; i < 100; i++) o = dragOrbit(o, 10, 0, ROOM_LIMITS); /* 1000 px */
  assert.ok(Math.abs(wrapAngle(o.yaw - base.yaw)) > 0.1, 'it turned'); assert.equal(o.pitch, base.pitch, 'a level drag does not tilt');
  let full = 0; o = base; for (let i = 0; i < 400; i++) { const n = dragOrbit(o, 5, 0, ROOM_LIMITS); full += Math.abs(wrapAngle(n.yaw - o.yaw)); o = n; }
  assert.ok(full > 2 * Math.PI, '360 degrees and more: no azimuth limit');
  assert.ok(dragOrbit(base, 20, 0, ROOM_LIMITS).yaw < base.yaw || dragOrbit(base, 20, 0, ROOM_LIMITS).yaw > 0, 'dragging right turns the same way as the street always did (yaw down)');
  assert.ok(dragOrbit(base, 0, 40, ROOM_LIMITS).pitch > base.pitch, 'dragging down looks more from above');
  assert.ok(near(dragOrbit(base, 0, 10000, ROOM_LIMITS).pitch, 70 * DEG) && near(dragOrbit(base, 0, -10000, ROOM_LIMITS).pitch, 5 * DEG));
  assert.ok(near(wrapAngle(turnOrbit(base, 0.5, ROOM_LIMITS).yaw - base.yaw), 0.5));
});

test('zoom: wheel and pinch stay in range; one step past the far end is the overview, a step in leaves it', () => {
  let o = base; for (let i = 0; i < 40; i++) o = zoomOrbit(o, -1, ROOM_LIMITS); assert.equal(o.dist, 1.8);
  o = base; for (let i = 0; i < 40; i++) o = zoomOrbit(o, 1, ROOM_LIMITS); assert.equal(o.dist, 9); assert.equal(o.overview, true, 'kept zooming out: overview');
  o = zoomOrbit(o, -1, ROOM_LIMITS); assert.equal(o.overview, false); assert.equal(o.dist, 9);
  o = base; for (let i = 0; i < 40; i++) o = zoomOrbit(o, 1, STREET_LIMITS); assert.equal(o.dist, 12); assert.equal(o.overview, false);
  assert.ok(pinchOrbit(base, 100, 200, ROOM_LIMITS).dist < base.dist, 'fingers apart: closer');
  assert.ok(near(pinchOrbit(base, 200, 100, ROOM_LIMITS).dist, Math.min(9, base.dist * 2)), 'fingers together: further, by the same ratio');
  assert.equal(pinchOrbit(base, 0, 100, ROOM_LIMITS), base, 'a zero distance changes nothing');
  assert.equal(zoomOrbit(base, 0, ROOM_LIMITS), base);
});

test('the offset: behind the target along the view, raised by the pitch, at the given distance', () => {
  const [x, y, z] = camOffset({ ...base, yaw: Math.PI }); /* looking towards -z: the camera is on +z */
  assert.ok(near(x, 0, 1e-9) && z > 0 && y > 0); assert.ok(near(Math.hypot(x, y, z), base.dist));
  assert.ok(near(Math.atan2(y, Math.hypot(x, z)), base.pitch), 'looks down by the pitch');
  const [x2, , z2] = camOffset({ ...base, yaw: Math.PI / 2 }); assert.ok(x2 < 0 && near(z2, 0, 1e-9), 'looking towards +x: the camera is on -x');
  assert.ok(near(Math.hypot(...camOffset(base, 2)), 2));
});

test('indoor camera stays inside the two permanent walls and can cross either open edge', () => {
  const room = { w: 10, d: 8, walls: 'all' as const };
  for (let angle = 0; angle < 360; angle += 5) {
    const o = { yaw: angle * DEG, pitch: 25 * DEG, dist: 9, overview: false };
    for (const [tx, tz] of [[0, 0], [-4.7, -3.7], [4.7, 3.7]]) {
      const d = roomDist(o, tx, tz, room), [x, , z] = camOffset(o, d);
      assert.ok(tx + x >= -4.79 && tz + z >= -3.79);
      if (Math.sin(o.yaw) < -1e-6 && Math.cos(o.yaw) < -1e-6) assert.equal(d, o.dist);
      assert.equal(roomDist(o, tx, tz, { ...room, walls: 'none' }), o.dist);
    }
  }
  const west = { yaw: Math.PI / 2, pitch: 0, dist: 9, overview: false };
  assert.equal(roomDist(west, 0, 0, { ...room, walls: 'back' }), 9);
});

test('the line from the camera to you: boxes it passes through (tall furniture to hide), and ones it misses', () => {
  const box = [-0.5, 0, -0.5, 0.5, 2, 0.5] as const;
  assert.equal(segHitsBox([0, 1, -3], [0, 1, 3], box), true);
  assert.equal(segHitsBox([2, 1, -3], [2, 1, 3], box), false);
  assert.equal(segHitsBox([0, 3, -3], [0, 3, 3], box), false, 'passes over it');
  assert.equal(segHitsBox([0, 1, -3], [0, 1, -1], box), false, 'stops before it');
  assert.equal(segHitsBox([0, 1, 0], [0, 1, 0], box), true, 'a point inside');
});

test('smoothing and walking relative to the camera', () => {
  assert.equal(followK(0, 9), 0); assert.ok(followK(1 / 60, 9) > 0.1 && followK(1 / 60, 9) < 0.2); assert.ok(followK(5, 9) <= 1); assert.ok(near(followK(1, 9), followK(0.1, 9)), 'long frames are capped');
  const [fx, fz] = moveDir(Math.PI, 0, -1); assert.ok(near(fx, 0, 1e-9) && near(fz, -1), 'forward on the stick walks where the camera looks');
  const [rx, rz] = moveDir(0, 1, 0); assert.ok(near(rx, -1) && near(rz, 0, 1e-9), 'right on the stick: screen right (camera looking +z, right is -x)');
});

test('room looks: every kind has one, overrides win in order, presets exist', () => {
  for (const k of ROOM_KINDS) { const l = LOOK_BY_KIND[k]; assert.ok(l && LIGHTING[l.lighting], k); }
  assert.equal(lookOf({ kind: 'gym', v: '' }).lighting, 'bright');
  ROOM_LOOKS['cafe:testv'] = { lighting: 'dim' }; ROOM_LOOKS.cafe = { floor: 'tile' };
  try {
    assert.equal(lookOf({ kind: 'cafe', v: 'testv' }).lighting, 'dim'); assert.equal(lookOf({ kind: 'cafe', v: 'testv' }).floor, 'tile');
    assert.equal(lookOf({ kind: 'cafe', v: 'testv', look: { lighting: 'neon' } }).lighting, 'neon', 'the plan itself wins');
  } finally { delete ROOM_LOOKS['cafe:testv']; delete ROOM_LOOKS.cafe; }
  const it = { n: 'big sofa', layer: 'std' as const, parts: [] };
  assert.equal(castsShadow(it), true); assert.equal(castsShadow({ ...it, layer: 'wall' }), false); assert.equal(castsShadow(it, ['counter']), false); assert.equal(castsShadow(it, ['sofa']), true);
});

test('lamps: glowing things hung high, at most two, apart', () => {
  const lamp = (x: number, z: number) => ({ n: 'lamp', layer: 'ceil' as const, parts: [{ g: 'box' as const, p: [x, 3.6, z] as [number, number, number], s: [1, 0.1, 1] as [number, number, number], c: '#fff', glow: true }] });
  const low = { n: 'screen', layer: 'std' as const, parts: [{ g: 'box' as const, p: [0, 1, 0] as [number, number, number], s: [1, 1, 0.1] as [number, number, number], c: '#fff', glow: true }] };
  const got = lampsOf({ h: 4, items: [lamp(0, 0), lamp(0.5, 0), lamp(5, 0), low] });
  assert.equal(got.length, 2); assert.deepEqual(got.map((l) => l.p[0]), [0, 5]); assert.ok(got.every((l) => l.p[1] <= 3.6));
  assert.deepEqual(lampsOf({ h: 4, items: [low] }), [], 'a screen on a desk is not a lamp');
});

test('entering a room: you start on a free spot in from the door, nearer the middle', () => {
  for (const ref of [{ kind: 'eatery' as const, v: 'steam' }, { kind: 'market' as const, v: 'seg' }, { kind: 'gym' as const }, { kind: 'cafe' as const }]) {
    const plan = roomPlan(ref), free = freeOf(plan), home: [number, number] = [plan.w / 2 - 1.6, plan.d / 2 - 0.8], s = startOf(plan, home, free);
    assert.ok(free(s[0], s[1]), `${ref.kind}: free`); assert.ok(s[1] <= plan.d / 2 - 0.8, `${ref.kind}: not out by the front wall`);
    assert.ok(Math.abs(s[0]) <= Math.abs(home[0]) + 1e-9, `${ref.kind}: no further to the side than the door spot`);
  }
});

test('wiring: rooms use RoomCam + RoomShell, streets the same orbit; the place card starts collapsed', () => {
  const src = (f: string) => readFileSync(join(import.meta.dirname, f), 'utf8');
  const room = src('Interior.tsx'); assert.ok(room.includes('<RoomCam plan={plan} room={room}') && room.includes('<RoomShell plan={plan}'));
  assert.ok(!room.includes('function frame('), 'the old fixed camera is gone (its framing lives on as the overview in RoomCam.tsx)');
  const shell = src('RoomShell.tsx');
  assert.deepEqual([...shell.matchAll(/<Wall side="(\w+)"/g)].map((m) => m[1]), ['back', 'left']);
  assert.doesNotMatch(shell, /camNow|useFrame/);
  const st = src('Street.tsx'); assert.ok(st.includes("useOrbitInput(orbit, STREET_LIMITS, 'street', camKeys)"));
  const bar = src('InsideBar.tsx'); assert.ok(bar.includes('collapseVenue(); }, [vid]') && bar.includes("classList.toggle('venue-min', docked && !open)"));
  assert.ok(src('insidecam.css').includes('body.venue-min .scrim.place-scrim{display:none!important}'));
  assert.ok(src('Hud.tsx').includes('className="scrim place-scrim"'), 'the place card can be hidden by itself');
});

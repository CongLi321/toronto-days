import test from 'node:test';
import assert from 'node:assert/strict';
import { ROOM_REFS } from './venues';
import { dressOf } from './roomDress';
import { aisleWalk, visitorSpots } from './roomUse';
import { clearOfPeople, freeOf } from './roomWay';

test('every room layout has a continuous furniture-free aisle in its dressed scene', () => {
  for (const [seed, ref] of ROOM_REFS.entries()) {
    const title = [ref.kind, ref.v].filter(Boolean).join('/');
    const plan = dressOf({ ...ref, id: 't:' + seed + ':17', from: 'map', title, sub: '' });
    const s = aisleWalk(plan, seed);
    assert.ok(s?.walk, title);
    const dx = s.walk[0] - s.x, dz = s.walk[1] - s.z;
    assert.ok(Math.hypot(dx, dz) >= 1.49, title);
    const free = freeOf(plan, [...plan.stand, ...plan.extras]);
    const arrivals = visitorSpots(plan);
    for (let i = 0; i <= 100; i++) {
      const x = s.x + dx * i / 100, z = s.z + dz * i / 100;
      assert.ok(free(x, z), title);
      assert.ok(arrivals.every(([a, b]) => Math.hypot(a - x, b - z) > 0.5), title);
    }
  }
});

test('walkers yield to a person ahead and can step back out of a crowd', () => {
  const walker = { name: 'in:123', position: { x: 0, z: 0 } };
  const me = { name: 'me', position: { x: 0, z: 0.55 } };
  const objects = [walker, me, { name: 'room:floor', position: walker.position }];
  assert.equal(clearOfPeople(objects, walker, 0, 0.1), false);
  assert.equal(clearOfPeople(objects, walker, 0, -0.1), true);
  me.position.x = 2;
  assert.equal(clearOfPeople(objects, walker, 0, 0.1), true);
});

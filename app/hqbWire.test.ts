// 太古广场六栋档口楼接进游戏以后（总装改 venueRooms.ts、venues.ts 那几行）：走进哪栋楼是哪一间，别的街上的店不受影响。
// 接线以前这里有几条是红的，这是故意的（照 moveWire.test.ts 的先例）：第 1 条、第 2 条的前半、第 4 条要等总装接完才绿；
// 第 2 条的后半（别的招牌不串门）和第 3 条（太古广场以外没有一栋进这六间）现在就该是绿的。
import test from 'node:test';
import assert from 'node:assert/strict';
import { allBuildings, bldInside, refKey } from './buildings';
import { HQB_HALLS } from './rooms/hqbHalls';
import { LAYOUTS } from './layouts';
import { bx, type Rm } from './roomKit';
import { faults } from './roomChecks';
import { ROOM_REFS, roomOfPlace, roomOfSign } from './venues';
import { roomPlan, type RoomPlan } from './venueRooms';

const VARIANTS = ['seg', 'hqew', 'used', 'acc', 'yuanwang', 'drone'], HQB = VARIANTS.map((v) => 'market/' + v);
/** 照 roomPlan 的最后两步拼一份图纸（和 hqbRooms.test.ts 里的同一个小帮手） */
function planFrom(r: Rm, v: string): RoomPlan {
  if (r.walls === 'all') r.right('door', r.door, 1.1, 1.1, 2.2, '#8a6442', {}, 0.1); if (r.lamp) r.ceil('overhead light', [bx(0, r.h - 0.08, 0.6, 1.6, 0.06, 0.5, '#ffe9b8', { glow: true })]);
  return { kind: 'market', v, w: r.w, d: r.d, h: r.h, wall: r.wall, floor: r.floor, door: r.door, items: r.items, stand: r.stand, extras: r.extras, light: r.light, movers: r.movers, walls: r.walls };
}

test('1（接线以后才绿）太古广场街上 13 栋楼，走进去各是哪一间：六栋电子楼各进各的档口楼，别的不变', () => {
  /* Pacific Mall today: 0 Circle K, 1 bubble tea, 2 the atrium (the mall's electronics booths), 3 PC & gaming wing, 4 toys wing, 5 Milliken GO, 6 used-phone wing, 7 congee house, 8 phone-case wing, 9 maker space, 10 drone wing,
     11 Hong Kong diner, 12 herbs, 13 bakery, 14 dim sum, 15–16 the office blocks at the two ends. The first eleven keep the slots they always had (rooms are keyed by them) */
  /* The sixty places (budget.ts): only two doors are open on this street now — the atrium (2) and the used-phone wing (6). Walking in still gives each its own booth hall.
     The other four wings (3, 4, 8, 10) are scenery; their booth halls stay in code, and their signs still lead to them (pure data, roomOfSign), each to its own.
     The other buildings of the street (convenience store, bubble tea, GO station, congee house, maker space, the plaza units, the office blocks) can no longer be entered, so the old 17-building list is not pinned any more. */
  const doors = allBuildings().filter((b) => b.district === 'hqb').map((b) => [b.bld, b.cat, b.ref]);
  assert.deepEqual(doors, [[2, 'door', 'market/seg'], [6, 'door', 'market/used']]);
  for (const i of [2, 6]) { const v = bldInside('hqb', i); assert.ok(v, `太古广场第 ${i} 栋进不去`); assert.equal(refKey(v), i === 2 ? 'market/seg' : 'market/used'); assert.ok(v.id.startsWith('p:hqb:')); }
  const L = LAYOUTS.hqb(), wings: [number, string][] = [[3, 'market/hqew'], [4, 'market/yuanwang'], [8, 'market/acc'], [10, 'market/drone']];
  for (const [i, ref] of wings) { const b = L.blds[i]; assert.equal(b.place, undefined, `wing ${i} is scenery`); assert.equal(refKey(roomOfSign(b.sign, b.h)), ref, `the sign "${b.sign}"`); }
});

test('2a（接线以后才绿）场所：锦绣电子市场进 market/seg，二手手机档口进 market/used', () => {
  const a = roomOfPlace('market'), b = roomOfPlace('phones'); assert.ok(a && b);
  assert.equal(refKey(a), 'market/seg'); assert.equal(refKey(b), 'market/used');
});

test('2b 别的街上的招牌不串门：手机城还是手机城，云帆无人机还是实验室，数码城、钟表店不进太古广场的档口楼', () => {
  assert.equal(refKey(roomOfSign('Phone City', 12)), 'market/phones'); assert.equal(refKey(roomOfSign('Cloudsail Drones', 54)), 'workshop/drone');
  assert.equal(refKey(roomOfSign('Digital City', 12)), 'market', 'only the exact signs of the Pacific Mall wings lead into the booth halls');
  for (const sign of ['Electronics World', 'Yuanwang Digital City', 'Digital Plaza', 'Drones · Parts', 'PC & Gaming Lounge', 'Toys & Gifts Shop', 'Phone Cases · Accessories', 'Used Phones', 'Drones']) assert.ok(!HQB.includes(refKey(roomOfSign(sign, 12))), sign + ' must not lead into a Pacific Mall booth hall');
  /* 钟表店今晚还是默认的电子市场；M 组以后可能给它换自己的屋子，这里只钉它不进太古广场的六间 */
  assert.ok(!HQB.includes(refKey(roomOfSign('Watches & Optical', 12))), '钟表眼镜进了太古广场的档口楼');
  for (const sign of ['Electronics City', 'Digital Accessories', 'Drone Lab', 'Phone Screen Protectors', 'Electronics World Outlet']) assert.ok(!HQB.includes(refKey(roomOfSign(sign, 12))), sign + ' 进了太古广场的档口楼');
});

test('3 太古广场以外，全城没有一栋楼走进去是这六间档口楼', () => {
  const leak = allBuildings().filter((b) => b.district !== 'hqb' && HQB.includes(b.ref)).map((b) => `${b.at}(${b.ref})`);
  assert.deepEqual(leak, []);
});

test('4（接线以后才绿）六间都在屋子名单里；游戏里搭出来的就是 rooms/hqbHalls.ts 那一间；配色只有一种、守规矩', () => {
  const names = new Set(ROOM_REFS.map(refKey));
  for (const k of HQB) assert.ok(names.has(k), k + ' 不在 ROOM_REFS 里');
  for (const v of VARIANTS) {
    const r = { kind: 'market' as const, v }, p = roomPlan(r, 0);
    assert.deepEqual(p.items.map((it) => it.n), planFrom(HQB_HALLS[v](), v).items.map((it) => it.n), `market/${v} 搭出来的不是档口楼那一间`);
    assert.equal(roomPlan(r, 12), p, `market/${v} 换配色拿到的是同一份`); assert.deepEqual(faults(p), [], 'market/' + v);
  }
});

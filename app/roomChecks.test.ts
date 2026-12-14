// roomChecks.ts 的 faults() 是照着 venues.test.ts 里四个严格的测试抄出来的函数，“装扮”要靠它证明加了摆设、左右对调以后的屋子仍然规矩。
// 抄的东西最怕走样，所以这里从几头盯着：原装图纸查出来是空的；一间手搭的小屋一样一样做坏，27 种毛病都要查得出来、句子一字不差，
// 差一点点没越线的不许误报；每间真屋子里放进六种毛病都查得出来；“只查这一件”和整间重查的结果一样；门翻到左墙以后对着左墙查；
// 那四个测试的原文一改，这里就报警，提醒把同样的改动搬过来。
// 2026-11-27 搬的时候另外做过一次对照（脚本没有留在项目里）：把那四个测试的原文原样抄成一个函数，和 faults() 一起查 6000 份随手弄坏的真图纸，
// 4690 份有毛病，两边报的句子一条不差；又把 roomChecks.ts 里的数和条件逐个改掉一处（52 种改法），这个文件每次都有测试变红。
import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { ROOM_REFS, type RoomRef } from './venues';
import { boxOf, footOf, roomPlan, type Item, type Mover, type Part, type RoomPlan, type Stand, type V3 } from './venueRooms';
import { bx } from './roomKit';
import { faults, fingerprint, gapTo, itemFoot, partBox, planLines, planName } from './roomChecks';

const refName = (r: RoomRef) => r.kind + (r.v ? '/' + r.v : '');
const item = (n: string, parts: Part[], layer: Item['layer'] = 'std'): Item => ({ n, layer, parts });
/** 一个方块，位置写的是中心（bx 写的是底面的高度） */
const mid = (x: number, y: number, z: number, w: number, h: number, d: number, c: string, o: Partial<Part> = {}): Part => ({ g: 'box', p: [x, y, z], s: [w, h, d], c, ...o });
const sorted = (list: string[]) => [...list].sort();
/** 和 venues.test.ts 一样的那 234 份：每间屋子取三种配色 */
const plans = (): RoomPlan[] => ROOM_REFS.flatMap((r) => [0, 1, 5].map((s) => roomPlan(r, s)));

/**
 * 一间手搭的小店：10 × 8 米、高 3.3 米，门在右墙 z = 2 的地方。柜台占 x −1…1、z −2.4…−1.6，货架占 x −4…−2、z −3.8…−3.2。
 * 两个上班的位置、四个客人的位置、一个来回走的背景人、一样会动的东西。每次都是全新的一份，改坏了不会带到下一个例子里。
 */
function tiny(): RoomPlan {
  return { kind: 'shop', v: '', w: 10, d: 8, h: 3.3, wall: '#f3ead9', floor: '#c9a678', door: 2, walls: 'all', light: { amb: 1.15, point: 7, tint: '#fff1d6' },
    items: [item('counter', [bx(0, 0, -2, 2, 1, 0.8, '#8a6442')]), item('store shelf', [bx(-3, 0, -3.5, 2, 1.8, 0.6, '#cfc9bd')]), item('door', [mid(4.95, 1.1, 2, 0.1, 2.2, 1.1, '#8a6442')], 'wall'),
      item('overhead light', [bx(0, 3.22, 0.6, 1.6, 0.06, 0.5, '#ffe9b8', { glow: true })], 'ceil'), item('Rug', [mid(0, 0.012, 1, 2, 0.02, 1.5, '#b33939')], 'flat')],
    stand: [{ x: 0, z: -3, staff: true }, { x: 1.5, z: -3, staff: true }, { x: -2, z: 0 }, { x: 2, z: 0 }, { x: -3, z: 2 }, { x: 0, z: 2.5 }],
    extras: [{ x: 3, z: -1, walk: [3, 1.2] }], movers: [{ parts: [bx(0, 0.5, 0, 0.4, 0.3, 0.4, '#e53935')], a: [-2, 0, 3], b: [2, 0, 3], t: 6 }] };
}

interface Case { what: string; plan: RoomPlan; want: string[]; /** 这个毛病出在哪件家具上（单查它也要查得出来）。不写：和家具无关的毛病 */ item?: Item }
const addItem = (what: string, it: Item, want: string[]): Case => { const p = tiny(); return { what, plan: { ...p, items: [...p.items, it] }, want, item: it }; };
/** 给柜台多拼一块：同一件家具里的两个零件可以叠着，所以只会惹出“面贴在一起” */
const onCounter = (what: string, extra: Part, want: string[]): Case => { const p = tiny(), it = item('counter', [...p.items[0].parts, extra]); return { what, plan: { ...p, items: [it, ...p.items.slice(1)] }, want, item: it }; };
/** 多一个有名有姓的位置：排在第 6 个（前面 0–5 是原来的六个，背景人排到第 7） */
const addWho = (what: string, s: Stand, want: string[], counter = false): Case => { const p = tiny(); return { what, plan: { ...p, stand: [...p.stand, s] }, want, ...(counter ? { item: p.items[0] } : {}) }; };
const walker = (what: string, s: Stand, want: string[], counter = false): Case => { const p = tiny(); return { what, plan: { ...p, extras: [s] }, want, ...(counter ? { item: p.items[0] } : {}) }; };
const movers = (what: string, f: (m: Mover) => Mover[], want: string[]): Case => { const p = tiny(); return { what, plan: { ...p, movers: f(p.movers[0]) }, want }; };
const change = (what: string, f: (p: RoomPlan) => RoomPlan, want: string[]): Case => ({ what, plan: f(tiny()), want });

/**
 * 一样一样做坏：每个例子只有一种毛病，查出来的句子要一字不差。
 * 凡是有一条线的（2 毫米、0.9 米、0.24 米……），这里的例子刚刚越线，下面 FINE 里有一个刚刚没越线的：线挪了，总有一边会报。
 */
const BROKEN = (): Case[] => [
  // 一、不穿模
  addItem('家具伸出右墙 4 毫米', item('planter', [bx(4.704, 0, -3, 0.6, 0.5, 0.6, '#b5714a')]), ['shop: planter is outside the room [4.40,-3.30,5.00,-2.70]', 'shop: planter (std) is outside the room']),
  addItem('家具贴着右墙，正对着门', item('cardboard box', [bx(4.5, 0, 2, 0.6, 0.5, 0.6, '#b98f62')]), ['shop: cardboard box blocks the door']),
  addItem('家具离右墙 85 厘米，对着门', item('cardboard box', [bx(3.85, 0, 2, 0.6, 0.5, 0.6, '#b98f62')]), ['shop: cardboard box blocks the door']),
  addItem('家具贴着右墙，伸进门边 5 厘米', item('cardboard box', [bx(4.5, 0, 2.85, 0.6, 0.5, 0.6, '#b98f62')]), ['shop: cardboard box blocks the door']),
  addItem('家具陷进地板 4 毫米', item('floor drain', [bx(-1, -0.004, 2, 0.4, 0.3, 0.4, '#555b63')]), ['shop: floor drain sinks into the floor']),
  addItem('家具比天花高 4 毫米', item('pillar', [bx(-4, 0, 2.5, 0.4, 3.304, 0.4, '#9aa0a8')]), ['shop: pillar pokes through the ceiling']),
  addItem('两件家具相插 10 厘米', item('Chair', [bx(0.9, 0, -2, 0.4, 0.5, 0.4, '#3b3f4a')]), ['shop: counter and Chair overlap']),
  addItem('两件家具相插 4 毫米', item('Chair', [bx(1.196, 0, -2, 0.4, 0.5, 0.4, '#3b3f4a')]), ['shop: counter and Chair overlap']),
  addItem('墙上的东西伸出屋子', item('signboard', [mid(5.2, 2, -3.97, 1, 0.5, 0.06, '#c62828')], 'wall'), ['shop: signboard (wall) is outside the room']),
  addItem('贴地的东西伸出正面 35 厘米', item('doormat', [mid(0, 0.012, 4.0, 1, 0.02, 0.7, '#444444')], 'flat'), ['shop: doormat (flat) is outside the room']),
  addItem('说是贴墙的却在屋子中间', item('wall clock', [mid(0, 2, 0, 1, 0.5, 0.06, '#222222')], 'wall'), ['shop: wall clock is marked as a wall item but is not against a wall']),
  addItem('说是贴墙的，离后墙 26 厘米', item('wall clock', [mid(0, 2, -3.71, 1, 0.5, 0.06, '#222222')], 'wall'), ['shop: wall clock is marked as a wall item but is not against a wall']),
  addItem('贴墙的东西 24 厘米厚', item('lightbox', [mid(2, 2, -3.88, 0.5, 0.5, 0.24, '#eeeeee')], 'wall'), ['shop: lightbox is too thick for a wall item']),
  addItem('贴地的东西 8 厘米高', item('platform', [mid(-3, 0.04, -1.5, 1, 0.08, 1, '#777777')], 'flat'), ['shop: platform is too tall for a floor item']),
  addItem('挂在 1.85 米的东西', item('hanging sign', [bx(2, 1.85, 1, 0.8, 0.3, 0.05, '#00aa00')], 'ceil'), ['shop: hanging sign hangs too low and would hit people']),
  // 二、不闪
  onCounter('两种颜色的顶面齐平', bx(0, 0.9, -2, 1, 0.1, 0.5, '#ffffff'), ['shop: counter and counter share a touching face (y=1.000)']),
  onCounter('顶面只差 2 毫米', bx(0, 0.898, -2, 1, 0.1, 0.5, '#ffffff'), ['shop: counter and counter share a touching face (y=1.000)']),
  onCounter('齐平的那一条 2.5 厘米宽', bx(0, 0.9, -2, 0.025, 0.1, 0.5, '#ffffff'), ['shop: counter and counter share a touching face (y=1.000)']),
  onCounter('同一种颜色、一个发亮一个不发亮', bx(0, 0.9, -2, 1, 0.1, 0.5, '#8a6442', { glow: true }), ['shop: counter and counter share a touching face (y=1.000)']),
  onCounter('两种颜色的侧面齐平', bx(0.9, 0.2, -2, 0.2, 0.5, 0.9, '#ffffff'), ['shop: counter and counter share a touching face (x=1.000)']),
  onCounter('两种颜色的正面齐平', bx(0, 0.2, -1.7, 1, 0.5, 0.2, '#ffffff'), ['shop: counter and counter share a touching face (z=-1.600)']),
  addItem('贴纸的面和地板齐平', item('sticker', [mid(2.5, -0.009, 2.5, 0.5, 0.02, 0.5, '#0000ff')], 'flat'), ['shop: sticker and floor share a touching face (y=0.001)']),
  // 三、人站的位置
  change('上班的位置只剩一个', (p) => ({ ...p, stand: p.stand.map((s, i) => (i === 1 ? { x: s.x, z: s.z } : s)) }), ['shop: staff need two spots']),
  change('客人的位置只剩三个', (p) => ({ ...p, stand: p.stand.slice(0, 5) }), ['shop: fewer than four customer spots']),
  addWho('人离右墙 20 厘米', { x: 4.8, z: -1 }, ['shop: spot 6 is against a wall or outside the room (4.8, -1)']),
  addWho('人离柜台 23 厘米', { x: 0, z: -1.37 }, ['shop: spot 6 (0, -1.37) stands inside counter'], true),
  addWho('人站在柜台正中', { x: 0, z: -2 }, ['shop: spot 6 (0, -2) stands inside counter'], true),
  addWho('说是坐在家具上，旁边却是空地', { x: 2, z: 2, on: true }, ['shop: spot 6 is marked as on furniture, but there is no furniture next to it']),
  addWho('说是坐在家具上，离柜台 35 厘米', { x: 0, z: -1.25, on: true }, ['shop: spot 6 is marked as on furniture, but there is no furniture next to it']),
  addWho('一米五高的台子上，旁边没有家具', { x: 2, z: 2, on: true, y: 1.5 }, ['shop: spot 6 is marked as on furniture, but there is no furniture next to it']),
  addWho('人正堵在门口', { x: 4.3, z: 2 }, ['shop: spot 6 blocks the door']),
  addWho('人离右墙 95 厘米，偏出门 55 厘米', { x: 4.05, z: 2.55 }, ['shop: spot 6 blocks the door']),
  addWho('两个人只隔 45 厘米', { x: -2.45, z: 0 }, ['shop: spots 2 and 6 are crowded together (-2, 0) (-2.45, 0)']),
  addWho('一个站在 80 厘米高的台子上，隔 30 厘米还是挤', { x: -2.3, z: 0, y: 0.8 }, ['shop: spots 2 and 6 are crowded together (-2, 0) (-2.3, 0)']),
  // 四、走动的人和会动的东西
  walker('路线只有 1.4 米', { x: 3, z: -1, walk: [3, 0.4] }, ['shop: the route from (3, -1) is too short']),
  walker('坐着的人有路线', { x: 3, z: -1, a: 'Sitting', walk: [3, 1.2] }, ['shop: people who sit or are on furniture cannot have a route']),
  walker('扛杠铃的人有路线', { x: 3, z: -1, a: 'Squat', walk: [3, 1.2] }, ['shop: people who sit or are on furniture cannot have a route']),
  walker('路线走到离正面 10 厘米', { x: 3, z: -1, walk: [3, 3.9] }, ['shop: the route from (3, -1) leaves the room']),
  walker('路线穿过柜台', { x: 3, z: -2, walk: [-1.6, -2] }, ['shop: the route from (3, -2) runs into counter'], true),
  walker('路线擦着柜台 23 厘米走过', { x: 3, z: -1.37, walk: [-3, -1.37] }, ['shop: the route from (3, -1.37) runs into counter'], true),
  walker('路线走到门口', { x: 3, z: 0.5, walk: [4.5, 2] }, ['shop: the route from (3, 0.5) blocks the door']),
  movers('会动的东西 15 样', (m) => Array.from({ length: 15 }, () => m), ['shop: too many movers (15)']),
  movers('会动的东西 91 个几何体', (m) => [{ ...m, parts: Array.from({ length: 13 }, () => m.parts[0]), n: 7 }], ['shop: the movers have too many meshes']),
  movers('会动的东西没写多久走一趟', (m) => [{ ...m, t: 0 }], ['shop: a mover has no trip time set']),
  movers('会动的东西伸出左墙 2 厘米', (m) => [{ ...m, a: [-4.82, 0, 3] }], ['shop: a mover leaves the room']),
  movers('会动的东西沉到地板下 2 厘米', (m) => [{ ...m, b: [2, -0.52, 3] }], ['shop: a mover leaves the room']),
  movers('会动的东西伸出正面 35 厘米', (m) => [{ ...m, b: [2, 0, 4.15] }], ['shop: a mover leaves the room']),
];

/** 差一点点没越线的：一条都不许报 */
const FINE = (): Case[] => [
  addItem('家具只伸出右墙 1 毫米', item('planter', [bx(4.701, 0, -3, 0.6, 0.5, 0.6, '#b5714a')]), []),
  addItem('家具离右墙 95 厘米，对着门', item('cardboard box', [bx(3.75, 0, 2, 0.6, 0.5, 0.6, '#b98f62')]), []),
  addItem('家具贴着右墙，在门边上 5 厘米', item('cardboard box', [bx(4.5, 0, 2.95, 0.6, 0.5, 0.6, '#b98f62')]), []),
  addItem('家具陷进地板 1 毫米', item('floor drain', [bx(-1, -0.001, 2, 0.4, 0.3, 0.4, '#555b63')]), []),
  addItem('家具比天花高 1 毫米', item('pillar', [bx(-4, 0, 2.5, 0.4, 3.301, 0.4, '#9aa0a8')]), []),
  addItem('两件家具挨着', item('Chair', [bx(1.2, 0, -2, 0.4, 0.5, 0.4, '#3b3f4a')]), []),
  addItem('两件家具只叠了 1 毫米', item('Chair', [bx(1.199, 0, -2, 0.4, 0.5, 0.4, '#3b3f4a')]), []),
  addItem('贴地的东西伸出正面 25 厘米', item('doormat', [mid(0, 0.012, 4.0, 1, 0.02, 0.5, '#444444')], 'flat'), []),
  addItem('离后墙 14 厘米也算贴墙', item('wall clock', [mid(0, 2, -3.83, 1, 0.5, 0.06, '#222222')], 'wall'), []),
  addItem('贴墙的东西 18 厘米厚', item('lightbox', [mid(2, 2, -3.91, 0.5, 0.5, 0.18, '#eeeeee')], 'wall'), []),
  addItem('贴地的东西 6 厘米高', item('platform', [mid(-3, 0.03, -1.5, 1, 0.06, 1, '#777777')], 'flat'), []),
  addItem('挂在 1.95 米的东西', item('hanging sign', [bx(2, 1.95, 1, 0.8, 0.3, 0.05, '#00aa00')], 'ceil'), []),
  onCounter('同一种颜色的顶面齐平', bx(0, 0.9, -2, 1, 0.1, 0.5, '#8a6442'), []),
  onCounter('顶面差 4 毫米', bx(0, 0.896, -2, 1, 0.1, 0.5, '#ffffff'), []),
  onCounter('齐平的那一条只有 1.5 厘米宽', bx(0, 0.9, -2, 0.015, 0.1, 0.5, '#ffffff'), []),
  onCounter('斜着放的不查', bx(0, 0.9, -2, 0.5, 0.1, 0.3, '#ffffff', { ry: 0.3 }), []),
  addItem('贴在右墙上的那一面看不到', item('poster', [mid(4.97, 2.0, 2, 0.06, 0.6, 0.5, '#1e88e5')], 'wall'), []),
  change('人家不用留上班的位置', (p) => ({ ...p, kind: 'home', stand: p.stand.map((s) => ({ x: s.x, z: s.z })) }), []),
  addWho('人离右墙 30 厘米', { x: 4.7, z: -1 }, []),
  addWho('人离柜台 25 厘米', { x: 0, z: -1.35 }, []),
  addWho('人就在柜台里（坐在上面、站在里面）', { x: 0, z: -2, on: true }, []),
  addWho('坐着的人离柜台 25 厘米，算挨着家具', { x: 0, z: -1.35, on: true }, []),
  addWho('二楼的位置旁边不用有家具', { x: 2, z: 2, on: true, y: 2.5 }, []),
  addWho('人在门边上 65 厘米', { x: 4.3, z: 2.65 }, []),
  addWho('人对着门，离右墙 1.05 米', { x: 3.95, z: 2 }, []),
  addWho('两个人隔 55 厘米', { x: -2.55, z: 0 }, []),
  addWho('一个在楼下一个在楼上', { x: -2.3, z: 0, y: 1.2 }, []),
  walker('路线 1.6 米', { x: 3, z: -1, walk: [3, 0.6] }, []),
  walker('路线走到离正面 30 厘米', { x: 3, z: -1, walk: [3, 3.7] }, []),
  walker('路线擦着柜台 25 厘米走过', { x: 3, z: -1.35, walk: [-3, -1.35] }, []),
  movers('会动的东西 14 样', (m) => Array.from({ length: 14 }, () => m), []),
  movers('会动的东西 90 个几何体', (m) => [{ ...m, parts: Array.from({ length: 9 }, () => m.parts[0]), n: 10 }], []),
  movers('会动的东西只伸出左墙 5 毫米', (m) => [{ ...m, a: [-4.805, 0, 3] }], []),
  movers('会动的东西只沉下去 5 毫米', (m) => [{ ...m, b: [2, -0.505, 3] }], []),
  movers('会动的东西伸出正面 25 厘米', (m) => [{ ...m, b: [2, 0, 4.05] }], []),
];

// 左右对调（规格里镜像的规矩）：零件 x 取反、ry 和 rz 取反；人 x 取反、朝向取反、路线的 x 和朝向取反；会动的东西两头的 x 取反、自转取反
const mPart = (x: Part): Part => { const o: Part = { ...x, p: [-x.p[0], x.p[1], x.p[2]] }; if (x.ry) o.ry = -x.ry; if (x.rz) o.rz = -x.rz; return o; };
const mStand = (s: Stand): Stand => { const o: Stand = { ...s, x: -s.x }; if (s.ry !== undefined) o.ry = -s.ry; if (s.walk) o.walk = s.walk[2] === undefined ? [-s.walk[0], s.walk[1]] : [-s.walk[0], s.walk[1], -s.walk[2]]; return o; };
const mMover = (m: Mover): Mover => { const o: Mover = { ...m, parts: m.parts.map(mPart), a: [-m.a[0], m.a[1], m.a[2]], b: [-m.b[0], m.b[1], m.b[2]] }; if (m.spin) o.spin = -m.spin; return o; };
const mirror = (p: RoomPlan): RoomPlan => ({ ...p, items: p.items.map((it): Item => ({ ...it, parts: it.parts.map(mPart) })), stand: p.stand.map(mStand), extras: p.extras.map(mStand), movers: p.movers.map(mMover) });
/** 句子里的坐标对调以后正负号会变，比的时候抹掉 */
const blur = (m: string) => m.replace(/\[[^\]]*\]/g, '[…]').replace(/\(-?[\d.]+, -?[\d.]+\)/g, '(…)').replace(/\([xyz]=[^)]*\)/g, '(…)');

test('原装的图纸一份毛病都没有：和 venues.test.ts 查的是同样的 234 份', () => {
  const ps = plans(); assert.ok(ps.length >= 234, '屋子不能少：' + ps.length);
  assert.deepEqual(ps.flatMap((p) => faults(p)), []);
});

test('一样一样做坏：27 种毛病都查得出来，句子一字不差；差一点点没越线的不误报', () => {
  assert.deepEqual(faults(tiny()), [], '手搭的小店本身是规矩的');
  const got: string[] = [];
  for (const c of BROKEN()) { const list = faults(c.plan); assert.deepEqual(sorted(list), sorted(c.want), c.what); got.push(...list); }
  for (const c of FINE()) assert.deepEqual(faults(c.plan), [], c.what);
  /* venues.test.ts 那四个测试一共 27 种毛病（最后一个测试钉着这个数），上面的例子一种都不能漏 */
  const KINDS = [' is outside the room [', 'cardboard box blocks the door', ' sinks into the floor', ' pokes through the ceiling', ' overlap', ') is outside the room', 'is not against a wall', 'too thick for a wall item', 'too tall for a floor item', 'hangs too low', 'share a touching face', 'staff need two spots', 'fewer than four customer spots', 'is against a wall or outside the room',
    ' stands inside ', 'there is no furniture next to it', 'spot 6 blocks the door', 'are crowded together', ') is too short', 'cannot have a route', ') leaves the room', ') runs into ', ') blocks the door', 'too many movers', 'too many meshes', 'no trip time set', 'a mover leaves the room'];
  assert.equal(KINDS.length, 27); for (const k of KINDS) assert.ok(got.some((m) => m.includes(k)), '没有例子查出这一种：' + k);
});

test('只查几件东西：出在它们身上的毛病一条不少，和它们无关的一条不报', () => {
  for (const c of BROKEN()) {
    if (c.item) assert.deepEqual(sorted(faults(c.plan, { only: [c.item] })), sorted(c.want), c.what + '（单查这一件）');
    else assert.deepEqual(faults(c.plan, { only: c.plan.items }), [], c.what + '（和家具无关，单查家具不该报）');
  }
  for (const c of FINE()) if (c.item) assert.deepEqual(faults(c.plan, { only: [c.item] }), [], c.what);
  /* 一份图纸里三处毛病：单查哪件就只报哪件的 */
  const chair = item('Chair', [bx(0.9, 0, -2, 0.4, 0.5, 0.4, '#3b3f4a')]), crate = item('cardboard box', [bx(4.5, 0, 2, 0.6, 0.5, 0.6, '#b98f62')]), base = tiny();
  const p: RoomPlan = { ...base, items: [...base.items, chair, crate], stand: [...base.stand, { x: 4.8, z: -1 }] };
  assert.deepEqual(faults(p, { only: [chair] }), ['shop: counter and Chair overlap']); assert.deepEqual(faults(p, { only: [crate] }), ['shop: cardboard box blocks the door']);
  assert.deepEqual(sorted(faults(p, { only: [chair, crate] })), sorted(['shop: counter and Chair overlap', 'shop: cardboard box blocks the door']));
  assert.deepEqual(sorted(faults(p)), sorted(['shop: counter and Chair overlap', 'shop: cardboard box blocks the door', 'shop: spot 6 is against a wall or outside the room (4.8, -1)']));
  assert.deepEqual(faults(p, { only: [] }), [], '一件都不查就什么都不报');
  /* 传进来的不是图纸里的那个对象：不能悄悄地什么都不查 */
  assert.deepEqual(faults(tiny(), { only: [item('外人', [bx(0, 0, 0, 1, 1, 1, '#ffffff')])] }), ['shop: 外人, listed for its own check, is not in this plan']);
});

test('往规矩的屋子里添一件东西：只查这一件，和整间重查的结果一样', () => {
  /* 穷举装扮的时候靠的就是这一条：底子查过了，以后每份只查新添的那一件 */
  let seed = 20261127; const rnd = () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296; }, span = (a: number, b: number) => a + (b - a) * rnd(), pick = <T>(list: T[]): T => list[Math.floor(rnd() * list.length)];
  const LAYERS: Item['layer'][] = ['std', 'std', 'flat', 'wall', 'ceil'], SHAPES: Part['g'][] = ['box', 'box', 'cyl', 'sph'];
  let tried = 0, caught = 0;
  for (const r of ROOM_REFS) for (let k = 0; k < 4; k++) {
    const p = roomPlan(r, 0), X = p.w / 2, Z = p.d / 2, boxes = p.items.flatMap((it) => it.parts).filter((x) => x.g === 'box' && !x.rx && !x.ry && !x.rz);
    let it: Item;
    if (k % 2 && boxes.length) { const t = pick(boxes), b = partBox(t); /* 顶面和一件现成的东西齐平，或者只差两四毫米 */
      it = item('添的东西', [mid((b[0] + b[3]) / 2 + span(-0.1, 0.1), b[4] - 0.04 + pick([0, 0.002, 0.004]), (b[2] + b[5]) / 2 + span(-0.1, 0.1), Math.max(0.05, (b[3] - b[0]) * span(0.3, 1.1)), 0.08, Math.max(0.05, (b[5] - b[2]) * span(0.3, 1.1)), rnd() < 0.3 ? t.c : '#010203')], pick(LAYERS));
    } else it = item('添的东西', [{ g: pick(SHAPES), p: [span(-X - 0.2, X + 0.2), span(-0.05, 2.4), span(-Z - 0.2, Z + 0.5)], s: [span(0.1, 0.9), span(0.02, 1.2), span(0.1, 0.9)], c: '#445566', ...(rnd() < 0.25 ? { ry: span(-3, 3) } : {}) }], pick(LAYERS));
    const q: RoomPlan = { ...p, items: [...p.items, it] }, whole = sorted(faults(q)), alone = sorted(faults(q, { only: [it] }));
    assert.deepEqual(alone, whole, `${refName(r)} 第 ${k} 件`); tried++; if (whole.length) caught++;
  }
  assert.ok(tried >= 312 && caught >= tried * 0.4 && caught < tried, `随手添的东西要有添坏了的、也要有没添坏的，这个比较才有意思：${caught} / ${tried}`);
});

test('门翻到左墙：整间对调以后查出来的毛病和原来一样，和门有关的三条对着左墙查', () => {
  for (const c of BROKEN()) assert.deepEqual(sorted(faults(mirror(c.plan), { doorLeft: true }).map(blur)), sorted(c.want.map(blur)), c.what + '（对调以后）');
  for (const c of FINE()) assert.deepEqual(faults(mirror(c.plan), { doorLeft: true }), [], c.what + '（对调以后）');
  const add = (it: Item): RoomPlan => { const p = tiny(); return { ...p, items: [...p.items, it] }; }, who = (s: Stand): RoomPlan => { const p = tiny(); return { ...p, stand: [...p.stand, s] }; }, walk = (s: Stand): RoomPlan => ({ ...tiny(), extras: [s] });
  const left = () => item('cardboard box', [bx(-4.5, 0, 2, 0.6, 0.5, 0.6, '#b98f62')]), right = () => item('cardboard box', [bx(4.5, 0, 2, 0.6, 0.5, 0.6, '#b98f62')]);
  assert.deepEqual(faults(tiny(), { doorLeft: true }), []);
  assert.deepEqual(faults(add(left())), [], '门在右墙的时候，左墙边上可以摆东西'); assert.deepEqual(faults(add(left()), { doorLeft: true }), ['shop: cardboard box blocks the door']);
  assert.deepEqual(faults(add(right()), { doorLeft: true }), [], '门翻到左墙以后，右墙边上就空出来了'); assert.deepEqual(faults(add(right())), ['shop: cardboard box blocks the door']);
  assert.deepEqual(faults(who({ x: -4.3, z: 2 })), []); assert.deepEqual(faults(who({ x: -4.3, z: 2 }), { doorLeft: true }), ['shop: spot 6 blocks the door']); assert.deepEqual(faults(who({ x: 4.3, z: 2 }), { doorLeft: true }), []);
  assert.deepEqual(faults(walk({ x: -3, z: 0.5, walk: [-4.5, 2] })), []); assert.deepEqual(faults(walk({ x: -3, z: 0.5, walk: [-4.5, 2] }), { doorLeft: true }), ['shop: the route from (-3, 0.5) blocks the door']);
  assert.deepEqual(faults(walk({ x: 3, z: 0.5, walk: [4.5, 2] }), { doorLeft: true }), []);
  /* 真的屋子：每一份对调以后按门在左墙查，仍然是空的 */
  assert.deepEqual(plans().flatMap((p) => faults(mirror(p), { doorLeft: true })), []);
});

test('每间真的屋子里放进六种毛病：家具相插、挡门、人站进家具、两种颜色同一个面、路线撞家具、出屋，都查得出来', () => {
  for (const r of ROOM_REFS) {
    const p = roomPlan(r, 0), nm = planName(p), X = p.w / 2, Z = p.d / 2, std = p.items.filter((it) => it.layer === 'std'), first = std[0], f = footOf(first), cx = (f[0] + f[2]) / 2, cz = (f[1] + f[3]) / 2;
    const crate = (x: number, z: number) => item('多出来的箱子', [bx(x, 0, z, 0.3, 0.3, 0.3, '#123456')]), plus = (it: Item): RoomPlan => ({ ...p, items: [...p.items, it] });
    { const it = crate(cx, cz), q = plus(it), want = `${nm}: ${first.n} and 多出来的箱子 overlap`; assert.ok(faults(q).includes(want), want); assert.ok(faults(q, { only: [it] }).includes(want), want + '（单查）'); }
    { const it = crate(X - 0.4, p.door), q = plus(it), want = `${nm}: 多出来的箱子 blocks the door`; assert.ok(faults(q).includes(want), want); assert.ok(faults(q, { only: [it] }).includes(want), want + '（单查）'); }
    { const q: RoomPlan = { ...p, stand: [...p.stand, { x: cx, z: cz }] }, want = `${nm}: spot ${p.stand.length} (${cx}, ${cz}) stands inside ${first.n}`; assert.ok(faults(q).includes(want), want); assert.ok(faults(q, { only: [first] }).includes(want), want + '（单查）'); }
    { /* 挑顶面最大的一个正放的方块，在它顶上盖一块一样大、颜色不同、顶面齐平的 */
      let best: { n: string; b: number[] } | null = null;
      for (const it of p.items) for (const x of it.parts) { if (x.g !== 'box' || x.rx || x.rz || Math.abs(Math.sin((x.ry || 0) * 2)) > 1e-6) continue; const b = boxOf(x); if (!best || (b[3] - b[0]) * (b[5] - b[2]) > (best.b[3] - best.b[0]) * (best.b[5] - best.b[2])) best = { n: it.n, b }; }
      if (!best) throw new Error(nm + ' 里一个正放的方块都没有'); const b = best.b; assert.ok(b[3] - b[0] > 0.1 && b[5] - b[2] > 0.1, nm + ' 里最大的方块也太小了');
      const it = item('多出来的色块', [mid((b[0] + b[3]) / 2, b[4] - 0.03, (b[2] + b[5]) / 2, b[3] - b[0], 0.06, b[5] - b[2], '#010203')]), q = plus(it), want = `${nm}: ${best.n} and 多出来的色块 share a touching face (y=${b[4].toFixed(3)})`;
      assert.ok(faults(q).includes(want), want); assert.ok(faults(q, { only: [it] }).includes(want), want + '（单查）'); }
    { /* 从 1.6 米外朝一件离墙和门都不近的家具正中走过去：路上既不会出屋也不会经过门口，最晚在最后一步撞上它 */
      const t = std.find((it) => { const g = footOf(it); return Math.abs((g[0] + g[2]) / 2) <= X - 1.3 && Math.abs((g[1] + g[3]) / 2) <= Z - 0.3; }); if (!t) throw new Error(nm + ' 里要有一件不靠墙的家具');
      const g = footOf(t), tx = (g[0] + g[2]) / 2, tz = (g[1] + g[3]) / 2, far = Math.hypot(tx, tz), sx = far >= 1.6 ? tx * (1 - 1.6 / far) : tx - 1.6, sz = far >= 1.6 ? tz * (1 - 1.6 / far) : tz;
      const q: RoomPlan = { ...p, extras: [...p.extras, { x: sx, z: sz, walk: [tx, tz] }] }, head = `${nm}: the route from (${sx}, ${sz}) runs into `;
      assert.ok(faults(q).some((m) => m.startsWith(head)), head); assert.ok(faults(q, { only: [t] }).includes(head + t.n), head + t.n + '（单查）'); }
    { const it = crate(X + 1, 0), q = plus(it), got = faults(q), alone = faults(q, { only: [it] });
      for (const list of [got, alone]) { assert.ok(list.includes(`${nm}: 多出来的箱子 (std) is outside the room`), nm + ' 出屋'); assert.ok(list.some((m) => m.startsWith(`${nm}: 多出来的箱子 is outside the room [`)), nm + ' 出屋（占地）'); } }
  }
});

test('不是数的坐标：大小比较碰到 NaN 一律算“没问题”，所以要先拦下来', () => {
  const broken = item('坏零件', [mid(0.5, NaN, 2.5, 0.4, 0.4, 0.4, '#ffffff')]), a = addItem('零件的位置是 NaN', broken, []);
  assert.ok(faults(a.plan).includes('shop: the position or size of 坏零件 is not a number')); assert.ok(faults(a.plan, { only: [broken] }).includes('shop: the position or size of 坏零件 is not a number'));
  assert.ok(faults(addWho('', { x: NaN, z: 0 }, []).plan).includes('shop: spot 6 is not a number')); assert.ok(faults(walker('', { x: 3, z: -1, walk: [3, NaN] }, []).plan).includes('shop: spot 6 is not a number'));
  assert.ok(faults(movers('', (m) => [{ ...m, a: [NaN, 0, 3] }], []).plan).includes("shop: a mover's position or size is not a number"));
  assert.ok(faults({ ...tiny(), h: NaN }).includes('shop: the room size is not a number'));
});

test('量出来的数和 venueRooms 的 boxOf、footOf 是同一组；零件被人原地改了也不会拿到旧数', () => {
  let n = 0;
  for (const r of ROOM_REFS) for (const it of roomPlan(r, 0).items) {
    assert.deepEqual(itemFoot(it), footOf(it), refName(r) + ' ' + it.n);
    for (const x of it.parts) { const a = partBox(x), b = boxOf(x); n++; assert.ok(a.every((v, i) => v === b[i]), refName(r) + ' ' + it.n); assert.equal(partBox(x), a, '第二次拿到的是记着的那一份'); }
  }
  assert.ok(n > 10000, '量过的零件 ' + n);
  const part = bx(0, 0, 0, 1, 1, 1, '#ffffff'); assert.deepEqual(partBox(part), [-0.5, 0, -0.5, 0.5, 1, 0.5]);
  part.p[0] = 3; assert.deepEqual(partBox(part), [2.5, 0, -0.5, 3.5, 1, 0.5]); part.ry = Math.PI / 4; assert.ok(Math.abs(partBox(part)[3] - (3 + Math.SQRT1_2)) < 1e-9);
  assert.equal(gapTo(0, 0, [-1, -1, 1, 1]), 0); assert.equal(gapTo(3, 0, [-1, -1, 1, 1]), 2); assert.equal(gapTo(4, 5, [-1, -1, 1, 1]), 5);
});

test('指纹：画出来一样就一样，差一厘米就不一样；可以选去掉颜色', () => {
  const p = tiny(), f = fingerprint(p), g = fingerprint(p, { colours: false });
  assert.match(f, /^\d+\.[0-9a-f]{16}$/); assert.equal(fingerprint(tiny()), f, '同样的图纸，指纹一样'); assert.equal(fingerprint(p, { colours: true }), f); assert.notEqual(g, f);
  assert.equal(planLines(p).length, 1 + 5 + 6 + 1 + 1, '一行屋子、五个零件、六个位置、一个背景人、一样会动的东西');
  /* 家具叫什么、算哪一层、写在前面还是后面，都画不出来，不算 */
  const shuffled: RoomPlan = { ...p, items: [...p.items].reverse().map((it): Item => ({ n: it.n + '甲', layer: 'std', parts: [...it.parts].reverse() })), stand: [...p.stand].reverse() };
  assert.equal(fingerprint(shuffled), f); assert.deepEqual(planLines(shuffled), planLines(p));
  const edit = (fn: (x: Part) => Part): RoomPlan => ({ ...p, items: p.items.map((it, i): Item => (i ? it : { ...it, parts: it.parts.map(fn) })) });
  const both = (q: RoomPlan, what: string) => { assert.notEqual(fingerprint(q), f, what); assert.notEqual(fingerprint(q, { colours: false }), g, what + '（不带颜色）'); };
  const colourOnly = (q: RoomPlan, what: string) => { assert.notEqual(fingerprint(q), f, what); assert.equal(fingerprint(q, { colours: false }), g, what + '（不带颜色时算同一间）'); };
  const shift = (dx: number) => edit((x) => { const at: V3 = [x.p[0] + dx, x.p[1], x.p[2]]; return { ...x, p: at }; });
  both(shift(0.01), '柜台挪了一厘米'); assert.equal(fingerprint(shift(1e-9)), f, '浮点的零头不算');
  both(edit((x) => ({ ...x, s: [x.s[0], x.s[1] + 0.01, x.s[2]] })), '柜台高了一厘米'); both(edit((x) => ({ ...x, ry: 0.1 })), '柜台转了一点'); both(edit((x) => ({ ...x, g: 'cyl' })), '方的换成圆的');
  both({ ...p, items: p.items.slice(1) }, '少了一件'); both({ ...p, items: [...p.items, p.items[0]] }, '同一个地方多叠了一件'); both({ ...p, w: 10.5 }, '屋子宽了'); both({ ...p, door: 1 }, '门挪了'); both({ ...p, walls: 'back' }, '少了两面墙');
  both({ ...p, stand: p.stand.map((s, i) => (i ? s : { ...s, a: 'Sitting' as const })) }, '一个人坐下了'); both({ ...p, stand: p.stand.map((s, i) => (i ? s : { ...s, hat: 'chef' })) }, '一个人戴了厨师帽');
  both({ ...p, extras: [] }, '少了背景人'); both({ ...p, movers: [{ ...p.movers[0], t: 7 }] }, '会动的东西慢了'); both(mirror(p), '左右对调'); assert.equal(fingerprint(mirror(mirror(p))), f, '对调两次回到原样');
  colourOnly(edit((x) => ({ ...x, c: '#123456' })), '柜台换了颜色'); colourOnly(edit((x) => ({ ...x, glow: true })), '柜台发亮了'); colourOnly({ ...p, wall: '#e9eef2' }, '墙换了颜色'); colourOnly({ ...p, floor: '#888888' }, '地板换了颜色');
  colourOnly({ ...p, light: { ...p.light, tint: '#ffffff' } }, '灯换了颜色'); colourOnly({ ...p, stand: p.stand.map((s, i) => (i ? s : { ...s, wear: 4 })) }, '一个人换了工服');
  const cap = (c: string): RoomPlan => ({ ...p, stand: p.stand.map((s, i) => (i ? s : { ...s, hat: 'cap:' + c })) });
  assert.notEqual(fingerprint(cap('#1e88e5')), fingerprint(cap('#e53935')), '帽子换了颜色'); assert.equal(fingerprint(cap('#1e88e5'), { colours: false }), fingerprint(cap('#e53935'), { colours: false }));
});

test('真的屋子的指纹：换配色不换摆法；只差颜色的那三对屋子，去掉颜色是同一间、带颜色不是；指纹和图纸一一对上', () => {
  /* 这里不钉“全城一共几种摆法”：名单还在添屋子，没搭好的先长成默认大厅的样子，和大厅一模一样。那个数归 buildings.test.ts 管 */
  const full = new Map<string, string>(), bare = new Map<string, string>(); let count = 0;
  for (const r of ROOM_REFS) {
    const b0 = fingerprint(roomPlan(r, 0), { colours: false });
    for (let s = 0; s < 12; s++) { const p = roomPlan(r, s), b = fingerprint(p, { colours: false }); count++;
      assert.equal(b, b0, `${refName(r)} 的第 ${s} 种配色不该换摆法`);
      full.set(planLines(p).join('\n'), fingerprint(p)); bare.set(planLines(p, { colours: false }).join('\n'), b); }
  }
  /* 指纹是散列过的短字：这一千来份里，图纸写出来不同的，指纹也都不同（没有撞上的） */
  assert.equal(new Set(full.values()).size, full.size); assert.equal(new Set(bare.values()).size, bare.size);
  assert.ok(bare.size >= 75 && full.size > bare.size && full.size < count, `摆法有几十种，只有少数几间屋子会换配色：${bare.size} 种摆法、${full.size} 份不同的图纸 / ${count}`);
  const at = (name: string): RoomPlan => { const r = ROOM_REFS.find((x) => refName(x) === name); if (!r) throw new Error('名单里没有 ' + name); return roomPlan(r, 0); };
  for (const [a, b] of [] as [string, string][]) {
    assert.equal(fingerprint(at(a), { colours: false }), fingerprint(at(b), { colours: false }), `${a} 和 ${b} 只差颜色`); assert.notEqual(fingerprint(at(a)), fingerprint(at(b)), `${a} 和 ${b} 带颜色时不是同一间`); }
  /* 摆法不同的屋子，去掉颜色也不同 */
  for (const [a, b] of [['shop', 'shop/fruit'], ['eatery', 'eatery/noodle'], ['hall', 'hall/jobs'], ['office', 'office/tech'], ['market', 'market/gold']])
    assert.notEqual(fingerprint(at(a), { colours: false }), fingerprint(at(b), { colours: false }), `${a} 和 ${b} 摆的不一样`);
});

test('venues.test.ts 里那四个严格的测试没有改过；改过就要把同样的改动搬进 roomChecks.ts', () => {
  const src = readFileSync(join(import.meta.dirname, 'venues.test.ts'), 'utf8'), from = src.indexOf("test('不穿模："), END = 'assert.deepEqual([...new Set(bad)], []);';
  assert.ok(from > 0, '找不到「不穿模」那个测试');
  let to = from; for (let i = 0; i < 4; i++) { to = src.indexOf(END, to + 1); assert.ok(to > 0, '四个测试应该各以同一句收尾'); }
  const block = src.slice(from, to + END.length), titles = [...block.matchAll(/^test\('([^：']+)/gm)].map((m) => m[1]);
  assert.deepEqual(titles, ['不穿模', '不闪', '人站的位置', '走动的人和会动的东西']);
  assert.equal((block.match(/bad\.push\(/g) || []).length, 27, '四个测试一共 27 种毛病');
  /* 去掉注释和空白再算：换行、缩进、改注释都不算改 */
  const now = createHash('sha256').update(block.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\s+/g, '')).digest('hex').slice(0, 16);
  assert.equal(now, '34ba09bfb3cb0ce4', `venues.test.ts 里那四个严格的测试原文变了（现在的指纹是 ${now}）。roomChecks.ts 的 faults() 是照着它抄的：把同样的改动搬过去，再把这里钉的指纹换成新的。`);
});

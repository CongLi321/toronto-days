// 三处车站的屋子（rooms/stationHalls.ts，spec-match.md 3.2 的最后三行和 4.2 的 M7）：接线以前就能查。
// 查的和接线以后 venues.test.ts、roomDress.test.ts、roomUse.test.ts 对每间屋子查的是同一套（不穿模、不闪、人站的位置、装扮的空位、玩家的站位），
// 再加这三间自己的：规格里钉的家具和件数、窗外的车在窗里进站停站、人工检票口不是闸机、露天的小火车站和铁轨、上班的人站在该站的地方。
// 最后几组等总装的人接上以后才跑（现在跳过）：屋子、地标、招牌、门真的指到这三间，背景声跟着变体走。
import test from 'node:test';
import assert from 'node:assert/strict';
import { bldInside, refKey, shapeOf } from './buildings';
import { PLACE_DEFS } from './data';
import { LAYOUTS, RAW_STREETS } from './layouts';
import { insideOfPlace, otherPlaces } from './placeInside';
import { P, bx, type Mover, type Rm, type Stand } from './roomKit';
import { faults, fingerprint, gapTo, itemFoot, partBox, type Foot4 } from './roomChecks';
import { FLOOR_MIX, FLOOR_TINTS, WALL_MIX, WALL_TINTS, floorSpots, mirrorPlan, tint, wallSpots } from './roomDress';
import { PROP_LIMIT, SIGN_PROPS, bigPropsFor, propItem, smallPropsFor } from './roomProps';
import { spotsOf, visitorSpots } from './roomUse';
import { BUS_GATE, BUS_PARKED, BUS_ROWS, BUS_RUN, BUS_WINDOW, CANOPY, HUT, LUOHU_GATES, LUOHU_GATE_Z, LUOHU_ROWS, LUOHU_TRAIN, LUOHU_WINDOW, MINI_RUN, RAILS_Z, TRACK_Z, busStation, luohuStation, miniTrain } from './rooms/stationHalls';
import type { Amb } from './sfx';
import { SPOTS } from './spots';
import * as venues from './venues';
import { roomPlan, type Item, type RoomPlan } from './venueRooms';

const { ROOM_REFS, ROOM_SOUND, roomOfSign } = venues;
/* soundOf 是总装的人接 M8 时加进 venues.ts 的：还没加的时候是 undefined，背景声那一组、门上招牌那一组跳过 */
const sound = venues as unknown as { soundOf?: (kind: venues.RoomKind, v?: string) => Amb };

const MINE = { luohu: luohuStation, bus: busStation, minitrain: miniTrain };
type V = keyof typeof MINE;
const VARIANTS: V[] = ['luohu', 'bus', 'minitrain'];
/** 照 roomPlan 的最后两步：三面墙的屋子右墙上加门、要的话一盏顶灯，拼成一份图纸 */
function planFrom(r: Rm, v: string): RoomPlan {
  if (r.walls === 'all') r.right('door', r.door, 1.1, 1.1, 2.2, '#8a6442', {}, 0.1); if (r.lamp) r.ceil('overhead light', [bx(0, r.h - 0.08, 0.6, 1.6, 0.06, 0.5, '#ffe9b8', { glow: true })]);
  return { kind: 'hall', v, w: r.w, d: r.d, h: r.h, wall: r.wall, floor: r.floor, door: r.door, items: r.items, stand: r.stand, extras: r.extras, light: r.light, movers: r.movers, walls: r.walls };
}
/* 每间只搭一次：玩家站位、能用的点都按图纸对象记着，同一份才不重算 */
const BUILT = new Map<V, RoomPlan>();
const planOf = (v: V): RoomPlan => { let p = BUILT.get(v); if (!p) { p = planFrom(MINE[v](), v); BUILT.set(v, p); } return p; };
const named = (p: RoomPlan, n: string, layer?: Item['layer']) => p.items.filter((it) => it.n === n && (!layer || it.layer === layer));
const count = (p: RoomPlan, n: string, layer?: Item['layer']) => named(p, n, layer).length;
const one = (p: RoomPlan, n: string, layer?: Item['layer']): Item => { const l = named(p, n, layer); assert.equal(l.length, 1, `hall/${p.v} 里的${n}该正好一件`); return l[0]; };
const stdSig = (p: RoomPlan) => [...new Set(p.items.filter((it) => it.layer === 'std').map((it) => it.n))].sort().join('|');
const partsOf = (p: RoomPlan) => p.items.reduce((n, it) => n + it.parts.length, 0);
const everyone = (p: RoomPlan): Stand[] => [...p.stand, ...p.extras];
/** 一样东西所有零件合起来的外包盒 [x0, y0, z0, x1, y1, z1] */
const hull = (it: Item) => { const bs = it.parts.map(partBox); return [Math.min(...bs.map((b) => b[0])), Math.min(...bs.map((b) => b[1])), Math.min(...bs.map((b) => b[2])), Math.max(...bs.map((b) => b[3])), Math.max(...bs.map((b) => b[4])), Math.max(...bs.map((b) => b[5]))]; };
/** 会动的东西在 a、b 两头时，所有零件合起来的外包盒 */
const moverBox = (m: Mover, end: 'a' | 'b') => { const o = m[end], bs = m.parts.map(partBox); return [Math.min(...bs.map((b) => b[0])) + o[0], Math.min(...bs.map((b) => b[1])) + o[1], Math.min(...bs.map((b) => b[2])) + o[2], Math.max(...bs.map((b) => b[3])) + o[0], Math.max(...bs.map((b) => b[4])) + o[1], Math.max(...bs.map((b) => b[5])) + o[2]]; };
/** 站在 (x, z)、朝 ry 的人，是不是面朝 (tx, tz)：朝向和连线的夹角不到 25 度 */
const facing = (s: { x: number; z: number; ry?: number }, tx: number, tz: number) => { const dx = tx - s.x, dz = tz - s.z, L = Math.hypot(dx, dz), ry = s.ry || 0; return (Math.sin(ry) * dx + Math.cos(ry) * dz) / L > Math.cos((25 * P) / 180); };
const near = (s: Stand, f: Foot4, d: number) => gapTo(s.x, s.z, f) <= d;

test('三间都搭得出来，每次搭出来一模一样；大小、门、墙、墙色、地色、灯照规格', () => {
  for (const v of VARIANTS) { assert.equal(fingerprint(planFrom(MINE[v](), v)), fingerprint(planOf(v)), v + ' 两次搭出来不一样'); assert.equal(MINE[v]().own, true, v + '：自己把背景人排好了（own），不走 EXTRA'); }
  const l = planOf('luohu'), b = planOf('bus'), m = planOf('minitrain');
  assert.deepEqual([l.w, l.d, l.h, l.door, l.walls], [17, 10, 9.2, 3, 'all']); assert.deepEqual([b.w, b.d, b.h, b.door, b.walls], [15, 9, 4.5, 2.5, 'all']);
  assert.deepEqual([m.w, m.d, m.h, m.walls], [15, 8, 4.5, 'back'], '小火车站是露天的，只有后面一堵村墙'); assert.equal(count(m, 'door'), 0, '露天的没有门');
  assert.deepEqual([l.wall, l.floor], ['#ece3cf', '#b9b4aa'], '米色墙、水磨石地'); assert.equal(b.wall, '#dcebdc', '浅绿墙');
  assert.equal(count(l, 'overhead light'), 0, '候车大厅用自己的三盏大吊灯'); assert.equal(count(l, 'pendant light', 'ceil'), 1); assert.equal(count(m, 'overhead light'), 0, '露天的没有天花上的灯'); assert.equal(count(b, 'overhead light'), 1);
});

test('守规矩：原样和左右对调都不穿模、不闪、人站得对；大小、件数、零件、会动的东西在限度里', () => {
  for (const v of VARIANTS) {
    const p = planOf(v), nm = 'hall/' + v;
    assert.deepEqual(faults(p), [], nm); assert.deepEqual(faults(mirrorPlan(p), { doorLeft: true }), [], nm + '（左右对调）');
    assert.ok(p.w >= 8 && p.w <= 17 && p.d >= 6.5 && p.d <= 10.5 && p.h >= 3 && p.h <= (v === 'luohu' ? 9.2 : 7), nm + ' 的大小');
    assert.ok(p.items.length >= 8, nm + ' 摆设太少'); assert.ok(partsOf(p) <= 900 - 26, `${nm} 零件 ${partsOf(p)}，装扮还要再加 26 个`);
    assert.ok(p.movers.length >= 1 && p.movers.length <= 14, nm + ' 会动的东西'); assert.ok(p.movers.reduce((n, m) => n + m.parts.length * (m.n || 1), 0) <= 90, nm + ' 会动的东西零件太多');
    /* 装扮要混墙色和地板色：颜色得是 #rrggbb，混出来六个墙色、五个地板色各不相同 */
    assert.match(p.wall, /^#[0-9a-f]{6}$/i); assert.match(p.floor, /^#[0-9a-f]{6}$/i);
    assert.equal(new Set(WALL_TINTS.map((t) => tint(p.wall, t, WALL_MIX))).size, 6, nm); assert.equal(new Set(FLOOR_TINTS.map((t) => tint(p.floor, t, FLOOR_MIX))).size, 5, nm);
    /* 不是左右对称的：对调出来是另一个样子，装扮的“对调”才算数 */
    assert.notEqual(fingerprint(mirrorPlan(p), { colours: false }), fingerprint(p, { colours: false }), nm + ' 对调以后和原来一样');
  }
});

test('检查是真的在查：往三间里各塞一个站进家具的人、一件挡门的箱子、一块贴着窗的异色板，都报得出来', () => {
  for (const v of VARIANTS) {
    const p = planOf(v), f = itemFoot(named(p, v === 'minitrain' ? 'station house' : 'waiting room seat')[0]);
    assert.ok(faults({ ...p, extras: [...p.extras, { x: (f[0] + f[2]) / 2, z: (f[1] + f[3]) / 2 }] }).some((s) => s.includes(' stands inside ')), v + '：站进家具的人没查出来');
    const crate: Item = { n: '挡门的箱子', layer: 'std', parts: [bx(p.w / 2 - 0.4, 0, p.door, 0.4, 0.4, 0.4, '#123456')] };
    assert.ok(faults({ ...p, items: [...p.items, crate] }).includes(`hall/${v}: 挡门的箱子 blocks the door`), v + '：挡门没查出来');
    const sky = named(p, v === 'minitrain' ? 'station name sign' : 'window')[0].parts[0], b = partBox(sky);
    const flat: Item = { n: '异色板', layer: 'wall', parts: [{ g: 'box', p: [(b[0] + b[3]) / 2, (b[1] + b[4]) / 2, (b[2] + b[5]) / 2], s: [0.5, 0.5, b[5] - b[2]], c: '#ff00ff' }] };
    assert.ok(faults({ ...p, items: [...p.items, flat] }).some((s) => s.includes('share a touching face')), v + '：贴在一起的面没查出来');
  }
});

test('人：上班的正好两个、排在最前面；客人至少四个，背景人有，有人拿手机拍照，有人走动', () => {
  for (const v of VARIANTS) {
    const p = planOf(v), nm = 'hall/' + v, all = everyone(p);
    assert.equal(p.stand.filter((s) => s.staff).length, 2, nm + ' 上班的'); assert.ok(p.stand[0].staff && p.stand[1].staff, nm + '：上班的两个位置排在最前面（行当表是窗口工作人员、引导员）');
    assert.ok(p.stand.length - 2 >= 4, nm + ' 客人的位置'); assert.ok(p.extras.length >= 1, nm + ' 背景人');
    assert.ok(all.some((s) => s.hold === 'phone'), nm + ' 要有拿手机拍照的'); assert.ok(all.some((s) => s.walk), nm + ' 要有走动的'); assert.ok(all.filter((s) => s.a === 'Sitting' && s.on).length >= 4, nm + ' 坐着等车的');
  }
});

test('联合车站 · 候车大厅：车次牌、大钟、五排候车椅、三个人工检票口、问询处、小卖部、行李寄存都在；摆在规格说的地方', () => {
  const p = planOf('luohu'), X = p.w / 2, B = -p.d / 2;
  for (const [n, layer, min] of [['departure board', 'wall', 1], ['departure lettering', 'wall', 1], ['big clock', 'wall', 1], ['waiting room seat', 'std', 5], ['ticket gate', 'std', 3], ['info counter', 'std', 1], ['Kiosk', 'std', 1], ['luggage storage', 'std', 1],
    ['platform passage', 'wall', 3], ['window', 'wall', 1], ['window frame', 'wall', 1], ['suitcase', 'std', 2], ['timetable', 'wall', 1]] as [string, Item['layer'], number][]) assert.ok(count(p, n, layer) >= min, `候车大厅的${n}(${layer}）不到 ${min} 件`);
  assert.equal(count(p, 'waiting room seat'), 5, '五排候车椅'); assert.ok(named(p, 'waiting room seat').every((it) => it.parts.some((x) => x.c === '#8d7352')), 'the Great Hall benches are timber');
  /* 不是芬治总站那间：没有闸机、自助通道、GO 火车 */
  for (const n of ['turnstile', 'self-serve lane', 'GO train', 'GO train stripe', 'GO train window', 'fare machine']) assert.equal(count(p, n), 0, `候车大厅里不该有${n}`);
  /* 检票口是人工的：一张小检票台加一道铁栏杆，不是闸机（闸机两边是两根亮着绿灯的矮柱） */
  for (const it of named(p, 'ticket gate')) { assert.ok(!it.parts.some((x) => x.glow && x.c === '#39e58c'), '检票口不是闸机'); assert.ok(it.parts.filter((x) => x.c === '#8a9099').length >= 5, '检票口有铁栏杆'); }
  /* 车次牌在后墙正中（跨过屋子中线），左边一口大钟，右半是站台的窗；车次牌在窗的上面，不挡窗 */
  const board = partBox(one(p, 'departure board').parts[0]), clock = hull(one(p, 'big clock')), win = partBox(one(p, 'window').parts[0]);
  assert.ok(board[0] < 0 && board[3] > 0 && board[3] - board[0] >= 9, '车次牌长长的一块、在后墙正中'); assert.ok(clock[3] < board[0], '大钟在车次牌左边');
  assert.ok((win[0] + win[3]) / 2 > 0 && win[3] > X - 0.5, '站台的窗在后墙右半'); assert.ok(board[1] > win[4] + 0.3, '车次牌在窗的上面');
  assert.deepEqual([win[0], win[3], win[1], win[4]].map((n) => +n.toFixed(3)), [LUOHU_WINDOW.x0, LUOHU_WINDOW.x1, LUOHU_WINDOW.y0, LUOHU_WINDOW.y1]);
  /* 车次牌上一行行红、黄、绿的亮条，都在牌子里面 */
  const rows = one(p, 'departure lettering').parts; assert.ok(rows.length >= 16 && rows.every((x) => x.glow), '车次字都发亮');
  assert.deepEqual([...new Set(rows.map((x) => x.c))].sort(), ['#39e58c', '#ff5a36', '#ffb300']);
  for (const x of rows) { const b = partBox(x); assert.ok(b[0] > board[0] && b[3] < board[3] && b[1] > board[1] && b[4] < board[4], '车次字出了车次牌'); }
  /* 窗外的车：绿皮带黄条，停一会儿再开走；两头都整列在窗里、在天光和窗框之间（离墙 0.04–0.09），车底在窗外的站台上面 */
  assert.equal(p.movers.length, 1); const train = p.movers[0];
  assert.equal(train.mode, 'stop'); assert.ok(train.parts.length >= 10, '火车的零件'); assert.deepEqual([train.a[0], train.b[0]], [LUOHU_TRAIN.a, LUOHU_TRAIN.b]);
  assert.ok(train.parts.some((x) => x.c === '#2f6b3f') && train.parts.some((x) => x.c === '#f2c200'), '绿皮带黄条'); assert.ok(!train.parts.some((x) => x.c === '#f4f7fa'), '不是芬治总站那列白色GO 火车');
  const ground = partBox(one(p, 'ground outside window').parts[0]);
  for (const end of ['a', 'b'] as const) { const t = moverBox(train, end);
    assert.ok(t[0] >= win[0] && t[3] <= win[3] && t[1] >= ground[4] && t[4] <= win[4], `火车在 ${end} 头出了窗 ${t.map((n) => n.toFixed(2))}`);
    assert.ok(t[2] > B + 0.04 && t[5] < B + 0.09, '火车在天光和窗框之间'); }
  assert.ok(Math.abs(moverBox(train, 'b')[3] - moverBox(train, 'a')[3] - (LUOHU_TRAIN.b - LUOHU_TRAIN.a)) < 1e-9 && LUOHU_TRAIN.b - LUOHU_TRAIN.a >= 3.5, '火车开进来走 3.5 米以上');
  /* 三个检票口在后面一字排开，各对着后墙上一个通往站台的通道口；问询处、行李寄存、小卖部在左边，小卖部在左前 */
  const gates = named(p, 'ticket gate').map(itemFoot).sort((a, b) => a[0] - b[0]), doors = named(p, 'platform passage').map((it) => partBox(it.parts[0])).sort((a, b) => a[0] - b[0]);
  gates.forEach((g, i) => { assert.ok(g[1] > B + 0.5 && g[3] < -2.5, '检票口靠后'); assert.ok(doors[i][0] < (g[0] + g[2]) / 2 && doors[i][3] > (g[0] + g[2]) / 2, '检票口对着一个通道口'); assert.ok(Math.abs((g[0] + g[2]) / 2 - LUOHU_GATES[i]) < 0.5); });
  const info = itemFoot(one(p, 'info counter')), left = itemFoot(one(p, 'luggage storage')), shop = itemFoot(one(p, 'Kiosk'));
  assert.ok(info[2] < -4 && left[0] <= -X + 0.01 && shop[0] < -X + 0.5 && shop[3] > p.d / 2 - 0.5, '问询处在左边，行李寄存靠左墙，小卖部在左前');
  /* 上班的：第一个在问询处后面面朝客人，第二个是检票员（工服、工帽）站在第一个检票口边上；另一个检票口还有一位检票员（背景人） */
  const desk = p.stand[0], checker = p.stand[1];
  assert.ok(desk.z < info[1] && near(desk, info, 0.6) && desk.x > info[0] && desk.x < info[2] && (desk.ry || 0) === 0, '问询处后面有人');
  assert.ok(near(checker, gates[0], 0.4) && checker.wear === 4 && checker.hat?.startsWith('cap:'), '检票员站在第一个检票口边上');
  assert.ok(p.extras.some((s) => s.hat === checker.hat && near(s, gates[1], 0.4)), '第二个检票口也有检票员');
  /* 三四个拎包的在检票口排队：站在检票口前面、面朝检票口 */
  const queue = everyone(p).filter((s) => !s.staff && !s.on && gates.some((g) => s.x > g[0] && s.x < g[2] && s.z > g[3] && s.z < g[3] + 1.4 && facing(s, s.x, g[1])));
  assert.ok(queue.length >= 3 && queue.filter((s) => s.hold === 'bag').length >= 3, '检票口排队的 ' + queue.length);
  /* 坐着等车的人都在候车椅上，脚边有行李；小卖部前面有一个买水的；有人隔着窗拿手机拍火车 */
  const seats = named(p, 'waiting room seat').map(itemFoot), sitting = everyone(p).filter((s) => s.a === 'Sitting');
  assert.ok(sitting.length >= 12 && sitting.every((s) => seats.some((f) => near(s, f, 0.05))), '坐着的人都在候车椅上');
  for (const bag of named(p, 'suitcase').map(itemFoot)) assert.ok(seats.some((f) => gapTo((bag[0] + bag[2]) / 2, (bag[1] + bag[3]) / 2, f) < 0.8), '行李就在候车椅边上');
  assert.ok(everyone(p).some((s) => s.hold === 'cup' && near(s, shop, 0.6)), '小卖部前面有买水的');
  assert.ok(everyone(p).some((s) => s.hold === 'phone' && s.z < -3 && s.x > win[0] && s.x < win[3] && facing(s, s.x, B)), '有人隔着窗拍火车');
  assert.ok(LUOHU_ROWS.length === 5 && LUOHU_GATE_Z < -3);
});

test('接驳大巴站：售票窗、发车牌、候车椅、检票栏、大巴都在；窗外一辆停着，一辆开进来停一会儿', () => {
  const p = planOf('bus'), X = p.w / 2, B = -p.d / 2;
  for (const [n, layer, min] of [['ticket window', 'std', 2], ['bus departure board', 'wall', 1], ['bus departure lettering', 'wall', 1], ['waiting room seat', 'std', 3], ['ticket barrier', 'std', 1], ['coach bus', 'wall', 1], ['window', 'wall', 1], ['bay door', 'wall', 1],
    ['luggage rack', 'std', 1], ['cold drink cooler', 'std', 1], ['swim ring', 'std', 2]] as [string, Item['layer'], number][]) assert.ok(count(p, n, layer) >= min, `大巴站的${n}(${layer}）不到 ${min} 件`);
  assert.equal(count(p, 'waiting room seat'), 3, '三排候车椅'); assert.equal(count(p, 'ticket window'), 2);
  /* 后墙：发车牌在左边，检票栏后面一扇车位门，门右边一长条发车窗 */
  const board = partBox(one(p, 'bus departure board').parts[0]), win = partBox(one(p, 'window').parts[0]), door = partBox(one(p, 'bay door').parts[0]), gate = itemFoot(one(p, 'ticket barrier'));
  assert.ok(board[3] < 0 && board[3] < door[0], '发车牌在后墙左边'); assert.ok(door[3] < win[0], '车位门在窗的左边');
  assert.ok(gate[0] < (door[0] + door[3]) / 2 && gate[2] > (door[0] + door[3]) / 2 && gate[1] < B + 0.3, '检票栏通向车位门');
  assert.deepEqual([win[0], win[3], win[1], win[4]].map((n) => +n.toFixed(3)), [BUS_WINDOW.x0, BUS_WINDOW.x1, BUS_WINDOW.y0, BUS_WINDOW.y1]);
  /* 停着的大巴：白车身、蓝裙边，整辆在窗里；开进来的那辆：白蓝两色，停一会儿再倒出去，两头都在窗里，停下的时候不压着停着的那辆 */
  const parked = hull(one(p, 'coach bus', 'wall')), ground = partBox(one(p, 'ground outside window').parts[0]);
  assert.ok(one(p, 'coach bus').parts.some((x) => x.c === '#f4f7fa') && one(p, 'coach bus').parts.some((x) => x.c === '#1565c0'), '白蓝两色');
  assert.ok(parked[0] >= win[0] && parked[3] <= win[3] && parked[4] <= win[4] && parked[1] > win[1], '停着的大巴在窗里'); assert.ok(Math.abs((parked[0] + parked[3]) / 2 - BUS_PARKED.x) < 0.05);
  assert.equal(p.movers.length, 1); const bus = p.movers[0]; assert.equal(bus.mode, 'stop'); assert.deepEqual([bus.a[0], bus.b[0]], [BUS_RUN.a, BUS_RUN.b]);
  assert.ok(bus.parts.some((x) => x.c === '#f4f7fa') && bus.parts.some((x) => x.c === '#1565c0'), '开进来的也是白蓝两色');
  for (const end of ['a', 'b'] as const) { const t = moverBox(bus, end); assert.ok(t[0] >= win[0] && t[3] <= win[3] && t[4] <= win[4] && t[1] >= ground[1], `开进来的大巴在 ${end} 头出了窗`); assert.ok(t[0] > parked[3], '开进来的大巴压着停着的那辆'); assert.ok(t[2] > B + 0.04 && t[5] < B + 0.09, '在天光和窗框之间'); }
  assert.ok(BUS_RUN.a - BUS_RUN.b >= 1.5, '开进来走一米半以上');
  /* 两个售票窗在左边、正面朝屋里；两位售票员（上班的）各站在一个售票窗后面，窗前有买票的 */
  const wins = named(p, 'ticket window').map(itemFoot).sort((a, b) => a[1] - b[1]);
  for (const f of wins) { assert.ok(f[0] < -X + 0.7, '售票窗在左边'); assert.ok(p.stand.some((s) => s.staff && s.x < f[0] && near(s, f, 0.4) && s.z > f[1] && s.z < f[3] && s.ry === P / 2), '售票窗后面有售票员'); }
  assert.ok(everyone(p).filter((s) => !s.staff && wins.some((f) => s.x > f[2] && near(s, f, 0.6) && s.ry === -P / 2)).length >= 2, '两个窗口前都有买票的');
  /* 三个人在检票栏前排队，面朝检票栏；坐着等车的都在候车椅上，脚边有泳圈；两个司机（白衣服、工帽）站在一边对着聊天 */
  const queue = everyone(p).filter((s) => !s.on && Math.abs(s.x - BUS_GATE.x) < 0.1 && s.z > gate[3] && facing(s, s.x, gate[1])); assert.equal(queue.length, 3, '检票栏排队的');
  const seats = named(p, 'waiting room seat').map(itemFoot); assert.ok(everyone(p).filter((s) => s.a === 'Sitting').every((s) => seats.some((f) => near(s, f, 0.05))), '坐着的人都在候车椅上');
  for (const r of named(p, 'swim ring').map(itemFoot)) assert.ok(seats.some((f) => gapTo((r[0] + r[2]) / 2, (r[1] + r[3]) / 2, f) < 0.8), '泳圈就在候车椅边上');
  const drivers = everyone(p).filter((s) => s.wear === 6 && s.hat?.startsWith('cap:')); assert.equal(drivers.length, 2, '两个司机');
  assert.ok(facing(drivers[0], drivers[1].x, drivers[1].z) && facing(drivers[1], drivers[0].x, drivers[0].z) && Math.hypot(drivers[0].x - drivers[1].x, drivers[0].z - drivers[1].z) < 1.2, '两个司机对着聊天');
  assert.ok(BUS_ROWS.length === 3);
});

test('于人村 · 小火车站：露天的村墙、横穿全宽的铁轨、一列红车头的观光小火车、木头站房、月台雨棚、三条长椅、两个花箱、一排灯笼', () => {
  const p = planOf('minitrain'), X = p.w / 2, B = -p.d / 2;
  for (const [n, layer, min] of [['railway track', 'flat', 1], ['station house', 'std', 1], ['platform canopy', 'ceil', 1], ['seating bench', 'std', 3], ['canopy post', 'std', 3], ['planter box', 'std', 2], ['lantern', 'ceil', 1], ['station name sign', 'wall', 1], ['bamboo', 'wall', 4], ['tiled eave', 'wall', 1]] as [string, Item['layer'], number][])
    assert.ok(count(p, n, layer) >= min, `小火车站的${n}(${layer}）不到 ${min} 件`);
  /* 铁轨：道砟、一根根枕木、两根钢轨，钢轨从左边一直通到右边，都贴着地 */
  const track = one(p, 'railway track', 'flat'), rails = track.parts.filter((x) => x.c === '#9aa0a8'), ties = track.parts.filter((x) => x.c === '#6d5a44');
  assert.equal(rails.length, 2); assert.ok(ties.length >= 20, '枕木 ' + ties.length);
  for (const x of rails) { const b = partBox(x); assert.ok(b[0] <= -X + 1e-9 && b[3] >= X - 1e-9, '钢轨横穿全宽'); }
  assert.deepEqual(rails.map((x) => x.p[2]).sort((a, b) => a - b), RAILS_Z); assert.ok(Math.max(...track.parts.map((x) => partBox(x)[4])) <= 0.07, '铁轨贴着地');
  assert.ok(TRACK_Z < -2 && TRACK_Z > B + 0.6, '铁轨靠后');
  /* 小火车：红车头（带一根黑烟囱）、两节敞篷车厢（各一条长椅、没有车顶），进站停下再开走；两头都整列在铁轨上、轮子落在钢轨上 */
  assert.equal(p.movers.length, 1); const train = p.movers[0]; assert.equal(train.mode, 'stop'); assert.ok(train.parts.length >= 10, '小火车的零件 ' + train.parts.length);
  assert.ok(train.parts.some((x) => x.c === '#c62828'), '红车头'); assert.ok(train.parts.some((x) => x.g === 'cyl' && x.c === '#22252b' && !x.rx && !x.rz && partBox(x)[4] > 1.5), '车头上有烟囱');
  assert.equal(train.parts.filter((x) => x.c === '#ffb300').length, 4, '两节车厢、各两块黄栏板'); assert.equal(train.parts.filter((x) => x.c === '#8d6e63').length, 4, '两节车厢各一条长椅（座和靠背）');
  const ballast = partBox(track.parts[0]);
  for (const end of ['a', 'b'] as const) { const t = moverBox(train, end);
    assert.ok(t[0] >= -X && t[3] <= X && t[2] >= ballast[2] && t[5] <= ballast[5], `小火车在 ${end} 头出了铁轨 ${t.map((n) => n.toFixed(2))}`); assert.ok(Math.abs(t[1] - 0.062) < 0.005, '轮子落在钢轨上（钢轨顶 0.062）'); }
  assert.ok(MINI_RUN.b - MINI_RUN.a >= 4, '开进站走四米以上');
  /* 雨棚：三根柱子正好撑到棚底，棚挂在高处；灯笼挂在雨棚前沿下面 */
  const canopy = one(p, 'platform canopy', 'ceil'), slab = partBox(canopy.parts[0]);
  assert.ok(Math.abs(slab[1] - CANOPY.y) < 1e-9 && slab[1] >= 1.9);
  for (const post of named(p, 'canopy post').map(hull)) assert.ok(Math.abs(post[4] - slab[1]) < 1e-9 && post[0] > slab[0] && post[3] < slab[3] && post[2] > slab[2] && post[5] < slab[5], '柱子正好撑到棚底、在棚子下面');
  const lamps = one(p, 'lantern', 'ceil').parts.filter((x) => x.glow); assert.ok(lamps.length >= 5 && lamps.every((x) => x.c === '#e53935' && Math.abs(x.p[2] - 0.575) < 1e-9), '一排红灯笼挂在雨棚前沿');
  /* 站房在左前：正面开一个售票窗（窗洞里看得见站在屋里的售票员，上班的第一个），窗前有买票的 */
  const hut = itemFoot(one(p, 'station house')), seller = p.stand[0];
  assert.ok((hut[0] + hut[2]) / 2 < -4 && (hut[1] + hut[3]) / 2 > 0, '站房在左前'); assert.ok(Math.abs((hut[0] + hut[2]) / 2 - HUT.x) < 0.05);
  assert.ok(seller.staff && seller.on && seller.x > hut[0] && seller.x < hut[2] && seller.z > hut[1] && seller.z < hut[3] && (seller.ry || 0) === 0, '售票员站在站房里，面朝售票窗');
  const walls = one(p, 'station house').parts.filter((x) => x.c === '#8d5a34').map(partBox), front = walls.filter((b) => b[5] > HUT.z + 0.85);
  assert.ok(front.length >= 4 && !front.some((b) => b[0] < seller.x && b[3] > seller.x && b[1] < 1.6 && b[4] > 1.6), '正面在售票员的位置开着窗洞（1.6 米高的地方没有墙板）');
  assert.ok(everyone(p).some((s) => !s.staff && Math.abs(s.x - seller.x) < 0.3 && s.z > hut[3] && facing(s, seller.x, seller.z)), '窗前有买票的');
  /* 列车员（上班的第二个）站在铁轨边；两个人拿手机对着铁轨拍；坐着的都在长椅上、面朝铁轨 */
  const guard = p.stand[1]; assert.ok(guard.staff && !guard.on && guard.z < 0 && guard.z > ballast[5] && guard.hat?.startsWith('cap:'), '列车员站在铁轨边');
  assert.ok(everyone(p).filter((s) => s.hold === 'phone' && s.z < 0 && s.z > ballast[5] && facing(s, s.x, TRACK_Z)).length >= 2, '两个拍小火车的');
  const benches = named(p, 'seating bench').map(itemFoot), sitting = everyone(p).filter((s) => s.a === 'Sitting');
  assert.ok(sitting.length >= 4 && sitting.every((s) => benches.some((f) => near(s, f, 0.05)) && s.ry === P), '坐着的都在长椅上、面朝铁轨');
  /* 后墙：站名牌是深底金边，在两丛竹子中间 */
  const sign = partBox(one(p, 'station name sign').parts[0]), bamboo = named(p, 'bamboo').map(hull);
  assert.equal(one(p, 'station name sign').parts[0].c, '#c9a04a'); assert.equal(one(p, 'station name sign backing').parts[0].c, '#3b2418');
  assert.ok(bamboo.some((b) => b[3] < sign[0]) && bamboo.some((b) => b[0] > sign[3]), '站名牌在两丛竹子中间');
});

test('一间一个样子：占地家具的名字和全城别的每一间都不一样，三间之间也不一样；摆法也不同于原来那间GO 火车候车厅', () => {
  const mine = new Set(VARIANTS.map((v) => 'hall/' + v)), sigs = VARIANTS.map((v) => stdSig(planOf(v))), shapes = VARIANTS.map((v) => shapeOf(planOf(v)));
  assert.equal(new Set(sigs).size, 3); assert.equal(new Set(shapes).size, 3);
  for (const r of ROOM_REFS) { if (mine.has(refKey(r))) continue; const p = roomPlan(r, 0), s = stdSig(p);
    assert.ok(!sigs.includes(s), `${refKey(r)} 摆的家具名字和车站的一间一模一样：${s}`); assert.ok(!shapes.includes(shapeOf(p)), `${refKey(r)} 的摆法和车站的一间一样`); }
  const north = roomPlan({ kind: 'hall', v: 'station' }, 0); for (const v of VARIANTS) assert.notEqual(stdSig(planOf(v)), stdSig(north), v + ' 还是芬治总站那间');
});

test('装扮的空位和玩家的站位：贴墙、地面都找得到；合适的每件摆设放上去都守规矩；玩家有六个站位；候车椅、长椅排得上“坐一会儿”；门里面留着铺地垫的地方', () => {
  const bigs = [...bigPropsFor('hall'), ...SIGN_PROPS], smalls = smallPropsFor('hall');
  for (const v of VARIANTS) {
    const p = planOf(v), nm = 'hall/' + v, ws = wallSpots(p), fs = floorSpots(p);
    assert.ok(ws.length >= 1, nm + ' 找不到贴墙的空位'); assert.ok(fs.length >= 4, `${nm} 的地面空位只有 ${fs.length} 个`);
    for (const s of ws.slice(0, 4)) for (const prop of bigs) { const it = propItem(prop, s.x, s.z, s.ry); assert.deepEqual(faults({ ...p, items: [...p.items, it] }, { only: [it] }), [], `${nm}:${prop.name} 摆在 (${s.x}, ${s.z})`); }
    for (const s of fs.slice(0, 4)) for (const prop of smalls) { const it = propItem(prop, s.x, s.z, s.ry); assert.deepEqual(faults({ ...p, items: [...p.items, it] }, { only: [it] }), [], `${nm}:${prop.name} 摆在 (${s.x}, ${s.z})`); }
    const vs = visitorSpots(p), m = mirrorPlan(p), vm = visitorSpots(m);
    assert.equal(vs.length, 6, nm + ' 的玩家站位'); assert.equal(vm.length, 6, nm + ' 对调以后的玩家站位');
    if (p.walls === 'all') { assert.ok(vs[0][0] > 0 && vs[0][1] > 0, `${nm} 的第 0 个站位 (${vs[0]}) 不在门这一侧的前排`); assert.ok(vm[0][0] < 0 && vm[0][1] > 0, `${nm} 对调以后第 0 个站位 (${vm[0]}) 不在左边的前排`); }
    const sp = spotsOf(p); assert.ok(sp.length >= 1 && sp.length <= 6 && spotsOf(m).length <= 6, nm + ' 能用的点 ' + sp.length);
    assert.ok(sp.some((s) => (s.thing.n === 'waiting room seat' || s.thing.n === 'seating bench') && s.thing.label === 'Sit a while'), nm + ' 排不上“坐一会儿”');
    /* 有门的屋子：门里面那块（地垫铺的地方）贴地的东西一件都没有，家具离它不止 4 厘米（roomDress.test 查着“有门就得铺得上地垫”） */
    if (p.walls === 'all') { const M = PROP_LIMIT.mat, x = Math.round((p.w / 2 - 0.3 - M.d / 2) * 100) / 100, mat: Foot4 = [x - M.d / 2, p.door - M.w / 2, x + M.d / 2, p.door + M.w / 2];
      const gap = (a: Foot4, b: Foot4) => Math.hypot(Math.max(b[0] - a[2], 0, a[0] - b[2]), Math.max(b[1] - a[3], 0, a[1] - b[3]));
      assert.ok(p.items.filter((it) => it.layer === 'flat').every((it) => gap(mat, itemFoot(it)) >= 0.05), nm + ' 门里面有贴地的东西'); assert.ok(p.items.filter((it) => it.layer === 'std').every((it) => gap(mat, itemFoot(it)) > 0.04), nm + ' 门里面挨着家具'); }
  }
});

/* 接上以后才跑：ROOM_REFS 里有了这三间（总装的人改完 venueRooms.ts、venues.ts、data.ts） */
const wired = VARIANTS.every((v) => ROOM_REFS.some((r) => r.kind === 'hall' && r.v === v));
test('接上以后：roomPlan 搭出来的就是这三间；联合车站一到是联合车站候车大厅，“这栋楼里还有”还是口岸；于人村的小火车站、写着汽车站的招牌进去是新屋子', { skip: !wired }, () => {
  for (const v of VARIANTS) for (const seed of [0, 7]) assert.equal(fingerprint(roomPlan({ kind: 'hall', v }, seed)), fingerprint(planOf(v)), `roomPlan(hall/${v}, ${seed}) 不是这一间`);
  /* Sixty places (2026-11-27): the Union Station landmark (luohuport) is retired, and with it "this building also has: the border hall".
     The station concourse is now behind the "Union Station" door on St. Lawrence Market (place `port`, DOOR_RULES); the plain `port` place is still the border hall. */
  assert.equal(SPOTS.luohuport, undefined, 'the Union Station landmark is retired'); assert.deepEqual(otherPlaces('luohuport', 'sp_luohuport'), []);
  const us = LAYOUTS.dongmen().blds.findIndex((b) => b.place === 'port'); assert.ok(us >= 0, 'St. Lawrence Market has the Union Station door'); assert.match(LAYOUTS.dongmen().blds[us].sign || '', /Union Station/);
  const hall = insideOfPlace('dongmen', 'port'); assert.ok(hall); assert.deepEqual([hall.kind, hall.v, hall.title], ['hall', 'luohu', PLACE_DEFS.port.name]);
  const door = bldInside('dongmen', us); assert.ok(door); assert.deepEqual([door.kind, door.v], ['hall', 'luohu'], 'walking in from the street is the same room');
  assert.deepEqual(venues.roomOfPlace('port'), { kind: 'hall', v: 'border' }, '口岸还是查验大厅');
  assert.deepEqual(roomOfSign('Mini Train Station', 12), { kind: 'hall', v: 'minitrain' }); assert.deepEqual(roomOfSign('Long-Distance Bus Station', 8), { kind: 'hall', v: 'bus' }); assert.deepEqual(roomOfSign('Train Station', 12), { kind: 'hall', v: 'station' }, '别的车站招牌照旧');
  /* The Unionville mini train station is scenery now (it keeps its sign, it has no door): the sign rule above is what is left to pin. */
  const gk = LAYOUTS.gankeng().blds.findIndex((b) => b.sign === 'Mini Train Station'); assert.ok(gk >= 0); assert.equal(LAYOUTS.gankeng().blds[gk].place, undefined);
  /* Finch Station is not an open door any more: it is still on the untrimmed street, and its room is unchanged. */
  const nd = Object.entries(RAW_STREETS).find(([, f]) => f().blds.some((b) => b.place === 'station')); assert.ok(nd, '街上有芬治总站');
  const north = insideOfPlace(nd[0], 'station'); assert.ok(north); assert.deepEqual([north.kind, north.v], ['hall', 'station'], '芬治总站没变');
});

/* 皮克灵那扇“接驳大巴 · 法国人湾”的门进去是汽车站，顶上写“接驳大巴站”；别处的地铁站门没变。
   那栋楼原来挂的是地铁站（靠门上的招牌换屋子，按钮和卡还是地铁的），2026-11-27 起挂的是自己的场所 shuttle（接驳大巴站） */
test('接上以后 · 皮克灵的接驳大巴门进去是汽车站，别的地铁门照旧', { skip: !wired || !sound.soundOf }, () => {
  /* Sixty places (2026-11-27): the shuttle stop and the GO train doors are not open doors any more (LAYOUTS has no `shuttle` / `metro` place), so the buildings are read from the untrimmed streets;
     what is pinned is the data that is left: the place still opens the bus station, the GO train place still opens a GO station.
     Deleted: "walking in from the street (bldInside) gives the same room and title" — that building has no door on the street now. */
  const i = RAW_STREETS.dapeng().blds.findIndex((b) => b.sign === 'Shuttle Bus · Pickering GO Station'); assert.ok(i >= 0); assert.equal(RAW_STREETS.dapeng().blds[i].place, 'shuttle');
  assert.equal(LAYOUTS.dapeng().blds[i].place, undefined, 'the shuttle stop is scenery on the trimmed street');
  const v = insideOfPlace('dapeng', 'shuttle', undefined, i); assert.ok(v); assert.deepEqual([v.kind, v.v, v.title], ['hall', 'bus', 'Shuttle Bus Stop']);
  let others = 0;
  for (const [d, f] of Object.entries(RAW_STREETS)) f().blds.forEach((x, k) => { if (x.place !== 'metro') return; const o = insideOfPlace(d, 'metro', undefined, k); assert.ok(o); assert.equal(o.kind, 'metro', `${d} 第 ${k} 栋的地铁站门`); others++; });
  assert.ok(others >= 3, '别的地铁站门 ' + others);
  for (const [d, f] of Object.entries(LAYOUTS)) assert.ok(!f().blds.some((x) => x.place === 'metro'), d + ': no GO train door can be entered');
});

test('接上以后 · 背景声：联合车站和小火车站是火车声，接驳大巴站跟着办事大厅走，芬治总站没变', { skip: !wired || !sound.soundOf }, () => {
  const soundOf = sound.soundOf!;
  assert.equal(soundOf('hall', 'luohu'), 'train'); assert.equal(soundOf('hall', 'minitrain'), 'train'); assert.equal(soundOf('hall', 'bus'), ROOM_SOUND.hall); assert.equal(soundOf('hall', 'station'), ROOM_SOUND.hall); assert.equal(ROOM_SOUND.hall, 'crowd');
});

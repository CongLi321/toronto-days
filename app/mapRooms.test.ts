// 大地图上的楼（rooms/mapRooms.ts，spec-match.md 3.5 和 4.2 的 M15）：居民楼大堂、汽配厂冲压车间、生物实验室。接线以前就能查。
// 查的和接线以后 venues.test.ts、roomDress.test.ts、roomUse.test.ts 对每间屋子查的是同一套（不穿模、不闪、人站的位置、装扮的空位、玩家的站位），
// 再加这三间自己的：规格里钉的家具和件数，保安坐在亭里、两道人行闸有人刷卡进出、住户等电梯；冲头在机架里一上一下错开着砸、工人守着机器、品检员坐在质检台；
// 白大褂在实验台和通风橱前、超净台前坐着一个。还有地图要用的：每间的拨盘撑得起地图上的每一格（CAP ≥ 12,288），新加的招牌规则在街上一栋楼都不抓。
// 最后一组等总装的人接上以后才跑（现在跳过）：屋子、招牌、地图上的楼真的指到这三间。
import test from 'node:test';
import assert from 'node:assert/strict';
import { refKey, shapeOf } from './buildings';
import { LAYOUTS } from './layouts';
import { P, bx, type Rm, type Stand } from './roomKit';
import { faults, fingerprint, itemFoot, partBox, type Box6, type Foot4 } from './roomChecks';
import { FLOOR_MIX, FLOOR_TINTS, WALL_MIX, WALL_TINTS, dialSizes, floorSpots, mirrorPlan, tint, wallSpots } from './roomDress';
import { PROP_LIMIT, SIGN_PROPS, bigPropsFor, propItem, smallPropsFor } from './roomProps';
import { spotsOf, visitorSpots } from './roomUse';
import { HOME_GATES, HOME_GATE_Z, HOME_LIFTS, LAB_BENCHES, PRESS_X, PRESS_Z, RAM_Y, bioLab, homeLobby, partsFactory } from './rooms/mapRooms';
import { TOWER_WORKS, officeOf, towerRoom } from './towers';
import { ROOM_REFS, ROOM_SOUND, companyAt, roomOfSign, soundOf, type RoomKind } from './venues';
import { roomPlan, type Item, type RoomPlan } from './venueRooms';

type Key = 'lobby/home' | 'factory/parts' | 'workshop/lab';
const MINE: Record<Key, [RoomKind, string, () => Rm]> = { 'lobby/home': ['lobby', 'home', homeLobby], 'factory/parts': ['factory', 'parts', partsFactory], 'workshop/lab': ['workshop', 'lab', bioLab] };
const KEYS = Object.keys(MINE) as Key[];
/** 照 roomPlan 的最后两步：右墙上的门、要的话一盏顶灯，拼成一份图纸 */
function planFrom(r: Rm, kind: RoomKind, v: string): RoomPlan {
  if (r.walls === 'all') r.right('door', r.door, 1.1, 1.1, 2.2, '#8a6442', {}, 0.1); if (r.lamp) r.ceil('overhead light', [bx(0, r.h - 0.08, 0.6, 1.6, 0.06, 0.5, '#ffe9b8', { glow: true })]);
  return { kind, v, w: r.w, d: r.d, h: r.h, wall: r.wall, floor: r.floor, door: r.door, items: r.items, stand: r.stand, extras: r.extras, light: r.light, movers: r.movers, walls: r.walls };
}
const build = (k: Key): RoomPlan => { const [kind, v, f] = MINE[k]; return planFrom(f(), kind, v); };
/* 每间只搭一次：玩家站位、能用的点都按图纸对象记着，同一份才不重算 */
const BUILT = new Map<Key, RoomPlan>();
const planOf = (k: Key): RoomPlan => { let p = BUILT.get(k); if (!p) { p = build(k); BUILT.set(k, p); } return p; };
const count = (p: RoomPlan, n: string, layer?: Item['layer']) => p.items.filter((it) => it.n === n && (!layer || it.layer === layer)).length;
const stdSig = (p: RoomPlan) => [...new Set(p.items.filter((it) => it.layer === 'std').map((it) => it.n))].sort().join('|');
const partsOf = (p: RoomPlan) => p.items.reduce((n, it) => n + it.parts.length, 0);
const feet = (p: RoomPlan, n: string): Foot4[] => p.items.filter((it) => it.n === n && it.layer === 'std').map(itemFoot);
const footOfName = (p: RoomPlan, n: string): Foot4 => { const f = feet(p, n); assert.ok(f.length, `${p.kind}/${p.v} 里没有${n}`); return f[0]; };
const boxesOf = (it: Item): Box6[] => it.parts.map(partBox);
const mid = (f: Foot4): [number, number] => [(f[0] + f[2]) / 2, (f[1] + f[3]) / 2];
const gap = (x: number, z: number, f: Foot4) => Math.hypot(Math.max(f[0] - x, 0, x - f[2]), Math.max(f[1] - z, 0, z - f[3]));
const near = (s: { x: number; z: number }, fs: Foot4[], d: number) => fs.some((f) => gap(s.x, s.z, f) <= d);
const people = (p: RoomPlan): Stand[] => [...p.stand, ...p.extras];
/** 站在 (x, z)、朝 ry 的人，是不是面朝 (tx, tz)：朝向和连线的夹角不到 25 度 */
const facing = (s: { x: number; z: number; ry?: number }, tx: number, tz: number) => { const dx = tx - s.x, dz = tz - s.z, L = Math.hypot(dx, dz), ry = s.ry || 0; return (Math.sin(ry) * dx + Math.cos(ry) * dz) / L > Math.cos((25 * P) / 180); };
const sitting = (s: Stand) => s.a === 'Sitting' && s.on === true;
/** 地垫铺不铺得下（和 roomDress.ts 的 matSpot 同一个算法）：带门的屋子、门里面那块地上没有贴地的东西 */
const matFits = (p: RoomPlan): boolean => {
  if (p.walls !== 'all') return false; const x = Math.round((p.w / 2 - 0.3 - PROP_LIMIT.mat.d / 2) * 100) / 100, z = p.door, f: Foot4 = [x - 0.3, z - 0.45, x + 0.3, z + 0.45];
  return !p.items.some((it) => { if (it.layer !== 'flat') return false; const o = itemFoot(it); return Math.hypot(Math.max(o[0] - f[2], 0, f[0] - o[2]), Math.max(o[1] - f[3], 0, f[1] - o[3])) < 0.05; });
};

test('三间都搭得出来，每次搭出来一模一样；大小、门、墙色、地色照规格；自己排好了背景人、用自己的灯；背景声：大堂安静，车间、实验室是机器声', () => {
  for (const k of KEYS) { assert.equal(fingerprint(build(k)), fingerprint(planOf(k)), k + ' 两次搭出来不一样'); assert.equal(MINE[k][2]().own, true, k + '：自己把背景人排好了（own），不走 EXTRA'); }
  const h = planOf('lobby/home'), f = planOf('factory/parts'), l = planOf('workshop/lab');
  assert.deepEqual([h.w, h.d, h.h, h.walls], [12, 8.4, 3.4, 'all']); assert.ok(Math.abs(h.door - 2.2) < 1e-9, '大堂的门在 z = 2.2');
  assert.deepEqual([f.w, f.d, f.h, f.door, f.walls], [15, 9, 4.6, 2.5, 'all']);
  assert.deepEqual([l.w, l.d, l.h, l.walls], [13, 8.4, 3.6, 'all']); assert.ok(Math.abs(l.door - 2.2) < 1e-9, '实验室的门在 z = 2.2');
  assert.equal(new Set(KEYS.map((k) => planOf(k).wall + planOf(k).floor)).size, 3, '三间的墙色、地色各不一样');
  for (const k of KEYS) { assert.equal(count(planOf(k), 'overhead light'), 0, k + ' 用自己的灯'); assert.ok(planOf(k).items.some((it) => it.layer === 'ceil' && it.parts.some((x) => x.glow)), k + ' 天花上要有亮着的灯'); }
  /* 规格：大堂 quiet、冲压车间 machine、实验室 machine——都是种类本来的声音，SOUND_V 不用为这三间加一行 */
  assert.deepEqual([ROOM_SOUND.lobby, ROOM_SOUND.factory, ROOM_SOUND.workshop], ['quiet', 'machine', 'machine']);
  assert.deepEqual([soundOf('lobby', 'home'), soundOf('factory', 'parts'), soundOf('workshop', 'lab')], ['quiet', 'machine', 'machine']);
});

test('守规矩：原样和左右对调都不穿模、不闪、人站得对；大小、件数、零件、会动的东西在限度里；墙色地色混得开；不是左右对称的', () => {
  for (const k of KEYS) {
    const p = planOf(k);
    assert.deepEqual(faults(p), [], k); assert.deepEqual(faults(mirrorPlan(p), { doorLeft: true }), [], k + '（左右对调）');
    assert.ok(p.w >= 8 && p.w <= 17 && p.d >= 6.5 && p.d <= 10.5 && p.h >= 3 && p.h <= 7, k + ' 的大小');
    assert.ok(p.items.length >= 8, k + ' 摆设太少'); assert.ok(partsOf(p) <= 900 - 26, `${k} 零件 ${partsOf(p)}，装扮还要再加 26 个`);
    assert.ok(p.movers.length <= 14, k + ' 会动的东西'); assert.ok(p.movers.reduce((n, m) => n + m.parts.length * (m.n || 1), 0) <= 90, k + ' 会动的东西零件太多');
    assert.match(p.wall, /^#[0-9a-f]{6}$/i); assert.match(p.floor, /^#[0-9a-f]{6}$/i);
    assert.equal(new Set(WALL_TINTS.map((t) => tint(p.wall, t, WALL_MIX))).size, 6, k); assert.equal(new Set(FLOOR_TINTS.map((t) => tint(p.floor, t, FLOOR_MIX))).size, 5, k);
    assert.notEqual(fingerprint(mirrorPlan(p), { colours: false }), fingerprint(p, { colours: false }), k + ' 对调以后和原来一样');
  }
  /* 规格写的会动的东西：大堂、实验室没有；车间三块冲头加传送带上的零件 */
  assert.deepEqual(KEYS.map((k) => planOf(k).movers.length), [0, 4, 0]);
});

test('人：上班的正好两个、排在最前面；客人至少四个，背景人有，每间都有走动的、坐着的', () => {
  for (const k of KEYS) {
    const p = planOf(k), all = people(p);
    assert.equal(p.stand.filter((s) => s.staff).length, 2, k + ' 上班的'); assert.ok(p.stand[0].staff && p.stand[1].staff, k + '：上班的两个位置排在最前面');
    assert.ok(p.stand.length - 2 >= 4, k + ' 客人的位置'); assert.ok(p.extras.length >= 1, k + ' 背景人');
    assert.ok(all.some((s) => s.walk), k + ' 要有走动的'); assert.ok(all.some(sitting), k + ' 要有坐着的');
  }
});

test('居民楼大堂：左墙一面信报箱、玻璃保安亭里坐着保安、三根闸柱两道人行闸、后墙两部电梯、快递柜、公告栏、两盆绿植；有人刷卡进出、拎菜等电梯、看公告、骑手在亭前', () => {
  const p = planOf('lobby/home'), X = p.w / 2, Z = p.d / 2, all = people(p);
  for (const [n, layer, want] of [['lobby mailboxes', 'std', 1], ['security booth', 'std', 1], ['pedestrian gate', 'std', 3], ['parcel locker', 'std', 1], ['Potted plant', 'std', 2], ['elevator', 'wall', 2], ['bulletin board', 'wall', 1]] as [string, Item['layer'], number][])
    assert.equal(count(p, n, layer), want, `大堂的${n}(${layer}）该是 ${want} 件`);
  /* 信报箱：顺着左墙一整面（3 米长、不到 0.4 米深），一格格小门不少于 24 格 */
  const box = footOfName(p, 'lobby mailboxes'), boxIt = p.items.find((it) => it.n === 'lobby mailboxes')!;
  assert.ok(box[0] >= -X - 1e-9 && box[0] < -X + 0.02 && box[2] - box[0] < 0.4 && box[3] - box[1] >= 2.8, '信报箱顺着左墙 ' + box);
  assert.ok(boxIt.parts.filter((x) => x.s[0] === 0.44 && x.s[2] === 0.006).length >= 24, '信报箱的小门不到 24 格');
  /* 三根闸柱一排，中心照 HOME_GATES；相邻两根之间的通道不窄于 0.7 米：两道人行闸 */
  const posts = feet(p, 'pedestrian gate').sort((a, b) => a[0] - b[0]);
  assert.deepEqual(posts.map((f) => +mid(f)[0].toFixed(3)), HOME_GATES); for (const f of posts) assert.ok(Math.abs(mid(f)[1] - HOME_GATE_Z) < 1e-9, '闸柱在一排');
  const lanes = posts.slice(1).map((f, i): [number, number] => [posts[i][2], f[0]]); assert.equal(lanes.length, 2); for (const [a, b] of lanes) assert.ok(b - a >= 0.7, '通道宽 ' + (b - a));
  /* 刷卡过闸的：路线从闸的这一边走到那一边，整条都在一道通道里、离两边的闸柱都够 0.24 米；进去的一个、出来的一个 */
  const back = posts[0][1], front = posts[0][3];
  const through = all.filter((s) => s.walk && Math.min(s.z, s.walk[1]) < back && Math.max(s.z, s.walk[1]) > front && lanes.some(([a, b]) => Math.min(s.x, s.walk![0]) > a + 0.24 && Math.max(s.x, s.walk![0]) < b - 0.24));
  assert.ok(through.some((s) => s.walk![1] < s.z) && through.some((s) => s.walk![1] > s.z), '有人刷卡进去、有人出来 ' + through.length);
  /* 保安亭紧挨着闸口；保安（戴帽子、上班的）坐在亭里朝外；亭子三面有玻璃、桌上一块亮着的监控屏 */
  const booth = footOfName(p, 'security booth'), boothIt = p.items.find((it) => it.n === 'security booth')!; assert.ok(booth[0] - posts[2][2] < 0.8 && Math.abs(mid(booth)[1] - HOME_GATE_Z) < 1e-9, '保安亭紧挨着闸口');
  const guard = p.stand.find((s) => s.staff && sitting(s)); assert.ok(guard && guard.hat?.startsWith('cap') && gap(guard.x, guard.z, booth) === 0 && (guard.ry || 0) === 0, '保安坐在亭里、朝外');
  assert.ok(boothIt.parts.filter((x) => x.c === '#cfe8f5').length >= 3 && boothIt.parts.some((x) => x.glow), '亭子三面玻璃、一块亮着的监控屏');
  assert.ok(p.stand.some((s) => s.staff && !sitting(s) && s.hat?.startsWith('cap') && s.z > HOME_GATE_Z && gap(s.x, s.z, posts[0]) < 1.0), '另一位保安站在闸口外面');
  /* 两部电梯在后墙上，门顶亮着楼层灯；闸里面至少两个住户面朝电梯等着，有一个拎着菜篮 */
  const lifts = p.items.filter((it) => it.n === 'elevator');
  for (const it of lifts) { const bs = boxesOf(it); assert.ok(bs.every((b) => b[2] <= -Z + 1e-9 && b[5] <= -Z + 0.1), '电梯贴在后墙上'); assert.ok(it.parts.some((x) => x.glow), '电梯门顶的楼层灯'); }
  assert.deepEqual(lifts.map((it) => +((boxesOf(it)[0][0] + boxesOf(it)[0][3]) / 2).toFixed(3)), HOME_LIFTS);
  const waiting = all.filter((s) => !s.walk && s.z < HOME_GATE_Z - 1 && (s.ry || 0) === P && HOME_LIFTS.some((x) => Math.abs(s.x - x) < 1.2));
  assert.ok(waiting.length >= 2 && waiting.some((s) => s.hold === 'basket'), '等电梯的住户 ' + waiting.length);
  /* 外卖骑手（黄衣服、黄头盔、抱着餐）站在保安亭窗口前；老人面朝公告栏；有人在信报箱前；快递员抱着箱子在快递柜前 */
  const rider = all.find((s) => s.wear === 2 && s.hold === 'box'); assert.ok(rider && rider.hat?.startsWith('helmet') && near(rider, [booth], 0.6) && rider.z > booth[3] && rider.ry === P, '骑手在亭子窗口前');
  const board = boxesOf(p.items.find((it) => it.n === 'bulletin board')!)[0]; assert.ok(board[0] <= -X + 1e-9, '公告栏在左墙上');
  assert.ok(all.some((s) => s.ry === -P / 2 && s.z > board[2] && s.z < board[5] && s.x < -X + 1.0), '老人面朝公告栏看通知');
  assert.ok(all.some((s) => s.ry === -P / 2 && s.z > box[1] && s.z < box[3] && gap(s.x, s.z, box) < 0.8), '有人在信报箱前取信');
  const locker = footOfName(p, 'parcel locker'), lockerIt = p.items.find((it) => it.n === 'parcel locker')!; assert.ok(locker[1] <= -Z + 1e-9 && lockerIt.parts.some((x) => x.glow), '快递柜贴着后墙、有一块取件屏');
  assert.ok(all.some((s) => s.hold === 'box' && !s.walk && near(s, [locker], 0.8)), '快递员在快递柜前');
});

test('汽配厂冲压车间：三台冲压机一排、两台数控机床、传送带、质检台、四摞零件筐、地牛；冲头在机架里一上一下错开着砸，工人守着机器，线长巡线，品检员坐着', () => {
  const p = planOf('factory/parts'), all = people(p);
  for (const [n, want] of [['stamping press', 3], ['CNC machine', 2], ['QC station', 1], ['conveyor belt', 1], ['pallet jack', 1], ['bench', 1]] as [string, number][]) assert.equal(count(p, n, 'std'), want, `车间的${n}该是 ${want} 件`);
  assert.ok(count(p, 'parts bin', 'std') >= 3, '一排排零件筐'); assert.ok(p.items.some((it) => it.n === 'aisle marking' && it.layer === 'flat'), '地上一条通道线');
  /* 冲压机靠后一排，比人高得多 */
  const presses = p.items.filter((it) => it.n === 'stamping press').sort((a, b) => itemFoot(a)[0] - itemFoot(b)[0]);
  assert.deepEqual(presses.map((it) => +mid(itemFoot(it))[0].toFixed(3)), PRESS_X); for (const it of presses) { assert.ok(Math.abs(mid(itemFoot(it))[1] - PRESS_Z) < 1e-9); assert.ok(Math.max(...boxesOf(it).map((b) => b[4])) >= 3.5, '冲压机 3.5 米以上'); }
  /* 三块冲头：上下动（只动 y、动 0.8 米以上），在各自那台冲压机的占地里；最低时不碰下模，最高时不碰横梁；三块错开（off 各不一样） */
  const rams = p.movers.filter((m) => m.mode === 'swing'); assert.equal(rams.length, 3, '三块冲头');
  for (const m of rams) {
    assert.ok(m.a[0] === m.b[0] && m.a[2] === m.b[2] && Math.abs(m.b[1] - m.a[1]) >= 0.8, '冲头是上下动的'); assert.deepEqual([m.a[1], m.b[1]], RAM_Y);
    const press = presses.find((it) => gap(m.a[0], m.a[2], itemFoot(it)) === 0); assert.ok(press, '冲头在一台冲压机里'); const pf = itemFoot(press), pb = boxesOf(press);
    const rb = m.parts.map(partBox), lo = Math.min(...rb.map((b) => b[1])), hi = Math.max(...rb.map((b) => b[4]));
    for (const b of rb) assert.ok(b[0] + m.a[0] > pf[0] && b[3] + m.a[0] < pf[2] && b[2] + m.a[2] > pf[1] && b[5] + m.a[2] < pf[3], '冲头在机架里');
    const dieTop = Math.max(...pb.filter((b) => b[4] < 1.0).map((b) => b[4])), crown = Math.min(...pb.filter((b) => b[1] > 2.5).map((b) => b[1]));
    assert.ok(lo + m.a[1] > dieTop, `最低时上模 ${lo + m.a[1]} 碰到了下模 ${dieTop}`); assert.ok(hi + m.b[1] < crown, `最高时 ${hi + m.b[1]} 碰到了横梁 ${crown}`);
  }
  assert.equal(new Set(rams.map((m) => m.off || 0)).size, 3, '三块冲头错开着砸');
  /* 传送带在冲压机前面、往质检台那头送；皮带上的零件一块接一块在皮带面上走 */
  const belt = footOfName(p, 'conveyor belt'), qc = footOfName(p, 'QC station'), pressFront = Math.max(...presses.map((it) => itemFoot(it)[3]));
  assert.ok(belt[1] > pressFront && belt[2] < qc[0], '传送带在冲压机前面、质检台左边');
  const parts = p.movers.find((m) => m.mode === 'loop'); assert.ok(parts && (parts.n || 1) >= 3, '皮带上的零件');
  for (const e of [parts.a, parts.b]) assert.ok(gap(e[0], e[2], belt) === 0 && e[1] >= 0.79, '零件走在皮带上');
  /* 两台数控机床：每台一扇亮着的观察窗 */
  for (const it of p.items.filter((x) => x.n === 'CNC machine')) assert.ok(it.parts.some((x) => x.glow && x.c === '#9fe3ff'), '机床的观察窗');
  /* 工人蓝衣蓝帽，每台冲压机前一个，面朝机器 */
  for (const it of presses) { const f = itemFoot(it); assert.ok(all.some((s) => s.wear === 4 && s.hat?.startsWith('cap') && near(s, [f], 0.8) && facing(s, mid(f)[0], mid(f)[1])), '冲压机前守着一个工人'); }
  assert.ok(all.some((s) => s.wear === 4 && s.hat?.startsWith('cap') && near(s, feet(p, 'CNC machine'), 0.8)), '开机床的');
  /* 线长：上班的、戴安全帽、巡线走 4 米以上；品检员：上班的、坐在质检台后面；长凳上有人歇着 */
  assert.ok(p.stand.some((s) => s.staff && s.walk && s.hat?.startsWith('helmet') && Math.hypot(s.walk[0] - s.x, s.walk[1] - s.z) >= 4), '线长在巡线');
  assert.ok(p.stand.some((s) => s.staff && sitting(s) && near(s, [qc], 0.3)), '品检员坐在质检台');
  assert.ok(all.some((s) => !s.staff && sitting(s) && near(s, feet(p, 'bench'), 0.3)), '长凳上有人歇着');
});

test('生物实验室：两张长实验台（试剂架、显微镜、移液器）、靠后墙的通风橱、超净台、样品冰箱、培养箱；白大褂在实验台和通风橱前，超净台前坐着一个，管理员在登记台', () => {
  const p = planOf('workshop/lab'), Z = p.d / 2, all = people(p);
  for (const [n, want] of [['lab bench', 2], ['fume hood', 1], ['clean bench', 1], ['sample fridge', 1], ['incubator', 1], ['sink', 1], ['sign-in desk', 1]] as [string, number][]) assert.equal(count(p, n, 'std'), want, `实验室的${n}该是 ${want} 件`);
  /* 四样设备靠着后墙 */
  for (const n of ['fume hood', 'clean bench', 'sample fridge', 'incubator']) assert.ok(footOfName(p, n)[1] <= -Z + 0.05, n + ' 靠着后墙');
  /* 通风橱：一扇玻璃拉门、一条亮着的风量灯，排风管一直通到天花 */
  const hood = p.items.find((it) => it.n === 'fume hood')!; assert.ok(hood.parts.some((x) => x.c === '#cfe8f5') && hood.parts.some((x) => x.glow), '通风橱的玻璃门和风量灯');
  assert.ok(Math.max(...boxesOf(hood).map((b) => b[4])) >= p.h - 0.1 && Math.max(...boxesOf(hood).map((b) => b[4])) <= p.h, '排风管通到天花');
  /* 两张实验台平行摆着，中间的过道不窄于 1.2 米；台上的试剂架各有十几个瓶子；第一张有一台显微镜（斜着的目镜） */
  const benches = p.items.filter((it) => it.n === 'lab bench').sort((a, b) => itemFoot(a)[1] - itemFoot(b)[1]), [A, B] = benches.map(itemFoot);
  assert.deepEqual(benches.map((it) => mid(itemFoot(it)).map((n) => +n.toFixed(3))), LAB_BENCHES); assert.ok(B[1] - A[3] >= 1.2, '两张台子中间的过道');
  for (const it of benches) assert.ok(it.parts.filter((x) => x.g === 'cyl' && partBox(x)[1] >= 1.25).length >= 12, '试剂架上的瓶子');
  assert.ok(benches[0].parts.some((x) => x.g === 'cyl' && x.rx), '第一张实验台上的显微镜');
  /* 白大褂（wear 6）至少四个：两个站在实验台前、面朝台子；一个站在通风橱前、面朝通风橱；超净台前坐着一个 */
  const coats = all.filter((s) => s.wear === 6); assert.ok(coats.length >= 4, '白大褂 ' + coats.length);
  const atBench = coats.filter((s) => !s.walk && !s.on && [A, B].some((f) => gap(s.x, s.z, f) <= 0.7 && facing(s, s.x, mid(f)[1])));
  assert.ok(atBench.length >= 2 && atBench.some((s) => gap(s.x, s.z, A) <= 0.7) && atBench.some((s) => gap(s.x, s.z, B) <= 0.7), '两张实验台前各有一个白大褂');
  const hf = footOfName(p, 'fume hood'); assert.ok(coats.some((s) => !s.on && gap(s.x, s.z, hf) <= 0.7 && facing(s, mid(hf)[0], mid(hf)[1])), '通风橱前站着一个白大褂');
  assert.ok(coats.some((s) => sitting(s) && near(s, feet(p, 'clean bench'), 0.3)), '超净台前坐着一个白大褂');
  /* 上班的两位：第一个是白大褂、在实验台前；第二个是管理员、在登记台旁边 */
  const [s0, s1] = p.stand; assert.ok(s0.wear === 6 && near(s0, [A, B], 0.7), '研究员在实验台前'); assert.ok(near(s1, feet(p, 'sign-in desk'), 0.8), '实验室管理员在登记台旁边');
  /* 有人端着样品盒往冰箱那头走；有人在样品冰箱前拿样品 */
  const fridge = footOfName(p, 'sample fridge'); assert.ok(all.some((s) => s.walk && s.hold === 'box' && s.walk[1] < s.z), '端着样品盒往里走的'); assert.ok(all.some((s) => s.hold === 'box' && !s.walk && near(s, [fridge], 0.8)), '在冰箱前拿样品的');
});

test('一间一个样子：占地家具的名字和全城别的每一间都不一样，三间之间也不一样；也不同于原来的大堂、电子厂、整车线、创客工坊', () => {
  const mine = new Set<string>(KEYS), sigs = KEYS.map((k) => stdSig(planOf(k))), shapes = KEYS.map((k) => shapeOf(planOf(k)));
  assert.equal(new Set(sigs).size, 3); assert.equal(new Set(shapes).size, 3);
  for (const r of ROOM_REFS) { if (mine.has(refKey(r))) continue; const p = roomPlan(r, 0), s = stdSig(p);
    assert.ok(!sigs.includes(s), `${refKey(r)} 摆的家具名字和这三间的一间一模一样：${s}`); assert.ok(!shapes.includes(shapeOf(p)), `${refKey(r)} 的摆法和这三间的一间一样`); }
  for (const [k, old] of [['lobby/home', { kind: 'lobby' }], ['factory/parts', { kind: 'factory' }], ['factory/parts', { kind: 'factory', v: 'car' }], ['workshop/lab', { kind: 'workshop' }]] as [Key, { kind: RoomKind; v?: string }][])
    assert.notEqual(stdSig(planOf(k)), stdSig(roomPlan(old, 0)), `${k} 还是原来那间 ${refKey(old)}`);
  /* 实验室里没有“工作台”（不然排得上创客工坊那件“看人焊板子”），车间里没有“流水线”“机械臂”（电子厂、整车线的事） */
  assert.ok(!planOf('workshop/lab').items.some((it) => it.n === 'workbench')); assert.ok(!planOf('factory/parts').items.some((it) => it.n === 'assembly line' || it.n === 'robot arm'));
});

test('装扮的空位、玩家的站位、能用的点；地图上每一格都撑得起：三间加设计工作室的 CAP 都 ≥ 12,288', () => {
  for (const k of KEYS) {
    const p = planOf(k), kind = p.kind, ws = wallSpots(p), fs = floorSpots(p), bigs = [...bigPropsFor(kind), ...SIGN_PROPS], smalls = smallPropsFor(kind);
    assert.ok(ws.length >= 1, k + ' 找不到贴墙的空位'); assert.ok(ws.some((s) => s.open), k + ' 没有身后空着的贴墙空位'); assert.ok(fs.length >= 4, `${k} 的地面空位只有 ${fs.length} 个`);
    for (const s of ws.slice(0, 4)) for (const prop of bigs) { const it = propItem(prop, s.x, s.z, s.ry); assert.deepEqual(faults({ ...p, items: [...p.items, it] }, { only: [it] }), [], `${k}:${prop.name} 摆在 (${s.x}, ${s.z})`); }
    for (const s of fs.slice(0, 4)) for (const prop of smalls) { const it = propItem(prop, s.x, s.z, s.ry); assert.deepEqual(faults({ ...p, items: [...p.items, it] }, { only: [it] }), [], `${k}:${prop.name} 摆在 (${s.x}, ${s.z})`); }
    const vs = visitorSpots(p), m = mirrorPlan(p), vm = visitorSpots(m);
    assert.equal(vs.length, 6, k + ' 的玩家站位'); assert.ok(vs[0][0] > 0 && vs[0][1] > 0, `${k} 的第 0 个站位 (${vs[0]}) 不在门这一侧的前排`);
    assert.equal(vm.length, 6, k + ' 对调以后的玩家站位'); assert.ok(vm[0][0] < 0 && vm[0][1] > 0, `${k} 对调以后第 0 个站位 (${vm[0]}) 不在左边的前排`);
    const sp = spotsOf(p); assert.ok(sp.length >= 1 && sp.length <= 6 && spotsOf(m).length >= 1, k + ' 能用的点 ' + sp.length);
    /* 拨盘：对调 2 × 大件 × 位置 × 小件 × 位置 × 地垫 × 30 种墙地色；地图上的楼编号到 256 + 12,032，所以要 ≥ 12,288，还要和 7919 互质 */
    assert.ok(matFits(p), k + ' 门里面铺得下地垫');
    const cap = 2 * bigPropsFor(kind).length * Math.min(4, ws.length) * smallPropsFor(kind).length * Math.min(4, fs.length) * 6 * 30;
    assert.ok(cap >= 12288, `${k} 的 CAP 只有 ${cap}`); assert.notEqual(cap % 7919, 0);
  }
  /* 各间排得上的事：大堂、实验室的绿植浇点水；车间的长凳坐一会儿，坐得上那个现成的座 */
  for (const k of ['lobby/home', 'workshop/lab'] as Key[]) assert.ok(spotsOf(planOf(k)).some((s) => s.thing.n === 'Potted plant' && s.thing.label === 'Water it'), k + ' 的绿植排不上“浇点水”');
  const seat = spotsOf(planOf('factory/parts')).find((x) => x.thing.n === 'bench'); assert.ok(seat && seat.thing.label === 'Sit a while' && seat.seat && seat.seat.a === 'Sitting', '车间的长凳排不上“坐一会儿”');
  /* 设计工作室（沙河建筑设计）已经在名单里：它也要撑起地图上的每一格 */
  assert.ok(dialSizes({ kind: 'studio', v: 'design' }).cap >= 12288, '设计工作室的 CAP ' + dialSizes({ kind: 'studio', v: 'design' }).cap);
});

test('新加的招牌规则（汽配、生物 / 实验室、居民楼 / 住宅）在街上一栋楼都不抓：它只是让这三间进屋子名单、被严格测试逐间查到', () => {
  const RULES = [/Auto Parts/, /Bio|Lab/, /Apartment [Bb]lock|Residential|Residence/], hit: string[] = []; let signs = 0;
  for (const f of Object.values(LAYOUTS)) for (const b of f().blds) if (b.sign && !b.place) { signs++; if (RULES.some((re) => re.test(b.sign!))) hit.push(b.sign); }
  assert.ok(signs >= 100, '街上只挂招牌的楼 ' + signs); assert.deepEqual(hit, [], '这些招牌会被新规则抓走');
});

/* 接上以后才跑：ROOM_REFS 里有了这三间（总装的人改完 venues.ts、venueRooms.ts、towers.ts） */
const wired = KEYS.every((k) => ROOM_REFS.some((r) => refKey(r) === k));
test('接上以后：roomPlan 搭出来的就是这三间；招牌、地图上的居民楼、汽配厂、生物公司、设计院都指到新屋子；街上的大堂、电子厂、写字楼照旧', { skip: !wired }, () => {
  for (const k of KEYS) { const [kind, v] = MINE[k]; for (const seed of [0, 7]) assert.equal(fingerprint(roomPlan({ kind, v }, seed)), fingerprint(planOf(k)), `roomPlan(${k}, ${seed}) 不是这一间`); }
  assert.deepEqual(roomOfSign('Auto Parts Mall', 12), { kind: 'factory', v: 'parts' }); assert.deepEqual(roomOfSign('Bio Lab', 12), { kind: 'workshop', v: 'lab' }); assert.deepEqual(roomOfSign('Apartment block', 40), { kind: 'lobby', v: 'home' });
  /* 地图上的楼：居民楼进大堂（信报箱、保安亭），汽配厂进冲压车间，粤海生物进实验室，沙河建筑设计进设计工作室 */
  assert.deepEqual(towerRoom('Apartment block', -330, -1230), { room: { kind: 'lobby', v: 'home' }, title: 'Apartment block', sub: 'Come in, rest your feet and chat with the people inside' });
  assert.deepEqual(towerRoom('别的', 0, 0).room, { kind: 'lobby' }, '不是居民楼的还是原来那间大堂');
  assert.deepEqual(TOWER_WORKS.map(([t, r, s]) => [t, refKey(r), s]), [['Electronics Factory', 'factory', 'Machines are humming on the shop floor'], ['Auto Parts Plant', 'factory/parts', 'The stamping press comes down again and again, and parts come out by the bin']]);
  assert.deepEqual(officeOf('Bayview Biotech'), { kind: 'workshop', v: 'lab' }); assert.deepEqual(officeOf('Don Valley Architecture'), { kind: 'studio', v: 'design' }); assert.deepEqual(officeOf('Gulfstream Tech'), { kind: 'office', v: 'tech' });
  const found = new Map<string, [number, number]>();
  for (let x = -1290; x < 1720 && found.size < 2; x += 13) for (let z = -1610; z < 590; z += 17) { const c = companyAt(x, z); if ((c === 'Bayview Biotech' || c === 'Don Valley Architecture') && !found.has(c)) found.set(c, [x, z]); }
  assert.equal(found.size, 2, '地图上找得到这两家公司');
  assert.deepEqual(towerRoom('Office Tower', ...found.get('Bayview Biotech')!).room, { kind: 'workshop', v: 'lab' }); assert.deepEqual(towerRoom('Office Tower', ...found.get('Don Valley Architecture')!).room, { kind: 'studio', v: 'design' });
  assert.equal(towerRoom('Office Tower', ...found.get('Bayview Biotech')!).title, 'Bayview Biotech', '名字还是那家公司');
});

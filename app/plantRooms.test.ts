// 自来水厂和大多地区云计算中心的两间屋子（rooms/plantRooms.ts，spec-match.md 3.2 最后两行和 4.2 的 M5）：接线以前就能查。
// 查的和接线以后 venues.test.ts、roomDress.test.ts、roomUse.test.ts 对每间屋子查的是同一套（不穿模、不闪、人站的位置、装扮的空位、地垫、玩家的站位），
// 再加这两间自己的：规格钉的家具和件数；水厂的圆池子、绕着中心转又碰不到池壁和栏杆的刮泥桥、滤池里看得见水和砂、3.2 米高的两根管子、讲解员带着人看池子；
// 机房三排各 6 个机柜、面对面的两排夹着冷通道、指示灯朝着过道、值班台对着大屏、热通道里不碰机柜的巡检机器人、打开的那个机柜前的技术员。
// 最后两组等总装的人接上以后才跑（现在跳过）：屋子、场所、背景声真的指到这两间，电厂那间没变。
import test from 'node:test';
import assert from 'node:assert/strict';
import { refKey, shapeOf } from './buildings';
import { PLACE_DEFS } from './data';
import { indoorSpotPlace, insideOfPlace } from './placeInside';
import { P, bx, type Part, type Rm, type Stand } from './roomKit';
import { faults, fingerprint, gapTo, itemFoot, partBox, type Foot4 } from './roomChecks';
import { FLOOR_MIX, FLOOR_TINTS, WALL_MIX, WALL_TINTS, floorSpots, mirrorPlan, tint, wallSpots } from './roomDress';
import { DOOR_MATS, PROP_LIMIT, SIGN_PROPS, bigPropsFor, propItem, smallPropsFor } from './roomProps';
import { spotsOf, visitorSpots } from './roomUse';
import { BRIDGE_SPIN, OPEN_RACK, POOL, ROWS, SAND, WATER, dataCenter, rackZ, waterPlant } from './rooms/plantRooms';
import type { Amb } from './sfx';
import * as venues from './venues';
import { roomPlan, type Item, type RoomPlan } from './venueRooms';

const { ROOM_REFS, ROOM_SOUND } = venues;
/* soundOf 是总装的人接 M8 时加进 venues.ts 的：还没加的时候是 undefined，背景声那一组跳过 */
const sound = venues as unknown as { soundOf?: (kind: venues.RoomKind, v?: string) => Amb };

const MINE = { water: waterPlant, datacenter: dataCenter };
type V = keyof typeof MINE;
const VARIANTS: V[] = ['water', 'datacenter'];
/** 照 roomPlan 的最后两步：右墙上的门、要的话一盏顶灯，拼成一份图纸 */
function planFrom(r: Rm, v: string): RoomPlan {
  if (r.walls === 'all') r.right('door', r.door, 1.1, 1.1, 2.2, '#8a6442', {}, 0.1); if (r.lamp) r.ceil('overhead light', [bx(0, r.h - 0.08, 0.6, 1.6, 0.06, 0.5, '#ffe9b8', { glow: true })]);
  return { kind: 'control', v, w: r.w, d: r.d, h: r.h, wall: r.wall, floor: r.floor, door: r.door, items: r.items, stand: r.stand, extras: r.extras, light: r.light, movers: r.movers, walls: r.walls };
}
/* 每间只搭一次：玩家站位、能用的点都按图纸对象记着，同一份才不重算 */
const BUILT = new Map<V, RoomPlan>();
const planOf = (v: V): RoomPlan => { let p = BUILT.get(v); if (!p) { p = planFrom(MINE[v](), v); BUILT.set(v, p); } return p; };
const count = (p: RoomPlan, n: string, layer?: Item['layer']) => p.items.filter((it) => it.n === n && (!layer || it.layer === layer)).length;
const named = (p: RoomPlan, n: string) => p.items.filter((it) => it.n === n);
const one = (p: RoomPlan, n: string): Item => { const it = p.items.find((x) => x.n === n); assert.ok(it, `control/${p.v} 里没有${n}`); return it; };
const stdSig = (p: RoomPlan) => [...new Set(p.items.filter((it) => it.layer === 'std').map((it) => it.n))].sort().join('|');
const partsOf = (p: RoomPlan) => p.items.reduce((n, it) => n + it.parts.length, 0);
const mid = (f: Foot4): [number, number] => [(f[0] + f[2]) / 2, (f[1] + f[3]) / 2];
const overlaps = (a: Foot4, b: Foot4) => a[0] < b[2] && b[0] < a[2] && a[1] < b[3] && b[1] < a[3];
const rectGap = (a: Foot4, b: Foot4) => Math.hypot(Math.max(b[0] - a[2], 0, a[0] - b[2]), Math.max(b[1] - a[3], 0, a[1] - b[3]));
const topOf = (x: Part) => partBox(x)[4];
const isScreen = (x: Part) => x.g === 'box' && !!x.glow && Math.abs(x.s[0] - 0.54) < 1e-9 && Math.abs(x.s[1] - 0.33) < 1e-9; /* roomKit 的 monitor 里那块亮屏 */
/** 站在 s 的人是不是面朝 (tx, tz)：朝向和连线的夹角不到 25 度 */
const facing = (s: { x: number; z: number; ry?: number }, tx: number, tz: number) => { const dx = tx - s.x, dz = tz - s.z, L = Math.hypot(dx, dz), ry = s.ry || 0; return (Math.sin(ry) * dx + Math.cos(ry) * dz) / L > Math.cos((25 * P) / 180); };
/** 一个零件转一圈最远够到哪（离转轴的水平距离） */
const reach = (x: Part) => { const b = partBox(x); return Math.max(Math.hypot(b[0], b[2]), Math.hypot(b[0], b[5]), Math.hypot(b[3], b[2]), Math.hypot(b[3], b[5])); };
const lum = (c: string) => { const n = parseInt(c.slice(1), 16); return 0.3 * ((n >> 16) & 255) + 0.59 * ((n >> 8) & 255) + 0.11 * (n & 255); };
const nearFoot = (s: Stand, f: Foot4) => gapTo(s.x, s.z, f);

test('两间都搭得出来，每次搭出来一模一样；大小、门、墙色、地色、灯照规格；都自己排好背景人、不要普通顶灯', () => {
  for (const v of VARIANTS) { assert.equal(fingerprint(planFrom(MINE[v](), v)), fingerprint(planOf(v)), v + ' 两次搭出来不一样'); const r = MINE[v](); assert.equal(r.own, true, v + '：自己把背景人排好了（own），不走 EXTRA'); assert.equal(r.lamp, false, v); }
  const w = planOf('water'), d = planOf('datacenter');
  assert.deepEqual([w.w, w.d, w.h, w.door, w.walls], [17, 10, 6, 3, 'all']); assert.deepEqual([d.w, d.d, d.h, d.door, d.walls], [16, 9.5, 4.2, 2.75, 'all']);
  assert.deepEqual([w.wall, w.floor, w.light], ['#d6dadd', '#9a9c98', { amb: 1.05, point: 7, tint: '#eaf4ff' }]); assert.deepEqual([d.wall, d.floor, d.light], ['#2b3038', '#c9ccd0', { amb: 0.85, point: 5, tint: '#cfe0ff' }]);
  for (const p of [w, d]) assert.equal(count(p, 'overhead light'), 0, `control/${p.v} 用自己的灯`);
  assert.ok(lum(w.wall) > 190 && lum(w.floor) < 170, '水厂：浅灰的墙、水泥地'); assert.ok(lum(d.wall) < 60 && lum(d.floor) > 190, '机房：深色的墙、浅色的架空地板');
});

test('守规矩：原样和左右对调都不穿模、不闪、人站得对；大小、件数、零件、会动的东西在限度里', () => {
  for (const v of VARIANTS) {
    const p = planOf(v), nm = 'control/' + v;
    assert.deepEqual(faults(p), [], nm); assert.deepEqual(faults(mirrorPlan(p), { doorLeft: true }), [], nm + '（左右对调）');
    assert.ok(p.w >= 8 && p.w <= 17 && p.d >= 6.5 && p.d <= 10.5 && p.h >= 3 && p.h <= 7, nm + ' 的大小');
    assert.ok(p.items.length >= 8, nm + ' 摆设太少'); assert.ok(partsOf(p) <= 900 - 26, `${nm} 零件 ${partsOf(p)}，装扮还要再加 26 个`);
    assert.ok(p.movers.length >= 1 && p.movers.length <= 14, nm + ' 会动的东西'); assert.ok(p.movers.reduce((n, m) => n + m.parts.length * (m.n || 1), 0) <= 90, nm + ' 会动的东西零件太多');
    /* 装扮要混墙色和地板色：颜色得是 #rrggbb，混出来六个墙色、五个地板色各不相同 */
    assert.match(p.wall, /^#[0-9a-f]{6}$/i); assert.match(p.floor, /^#[0-9a-f]{6}$/i);
    assert.equal(new Set(WALL_TINTS.map((t) => tint(p.wall, t, WALL_MIX))).size, 6, nm); assert.equal(new Set(FLOOR_TINTS.map((t) => tint(p.floor, t, FLOOR_MIX))).size, 5, nm);
    /* 不是左右对称的：对调出来是另一个样子，装扮的“对调”才算数 */
    assert.notEqual(fingerprint(mirrorPlan(p), { colours: false }), fingerprint(p, { colours: false }), nm + ' 对调以后和原来一样');
    /* 门口 1 米里没有占地的东西 */
    for (const it of p.items.filter((x) => x.layer === 'std')) assert.ok(!overlaps(itemFoot(it), [p.w / 2 - 1, p.door - 1, p.w / 2, p.door + 1]), `${nm}:${it.n} 在门口 1 米里`);
  }
});

test('人：上班的正好两个、排在最前面；客人至少四个，背景人有；水厂的值班员坐在控制台前、化验员拿着水样，机房的两位值班员并排坐在值班台前', () => {
  for (const v of VARIANTS) {
    const p = planOf(v), nm = 'control/' + v;
    assert.equal(p.stand.filter((s) => s.staff).length, 2, nm + ' 上班的'); assert.ok(p.stand[0].staff && p.stand[1].staff, nm + '：上班的两个位置排在最前面（夜里只留第一个值班）');
    assert.ok(p.stand.length - 2 >= 4, nm + ' 客人的位置'); assert.ok(p.extras.length >= 1, nm + ' 背景人');
    assert.ok([...p.stand, ...p.extras].some((s) => s.walk), nm + ' 要有走动的'); assert.ok([...p.stand, ...p.extras].some((s) => s.hold === 'phone'), nm + ' 要有拿手机拍的');
  }
  /* 水厂：头一个上班的坐在控制台的椅子上（夜里留下值班的就是他），第二个站在化验台后面、面朝镜头、拿着一杯水样 */
  const w = planOf('water'), con = itemFoot(one(w, 'control console')), lab = itemFoot(one(w, 'testing bench')), [a, b] = w.stand;
  assert.ok(a.a === 'Sitting' && a.on && nearFoot(a, con) < 0.3 && a.ry === P, '值班员坐在控制台前、朝着屏幕');
  assert.ok(b.hold === 'cup' && (b.ry || 0) === 0 && b.z < lab[1] && nearFoot(b, lab) < 0.6 && b.x > lab[0] && b.x < lab[2], '化验员站在化验台后面、拿着水样');
  /* 机房：两位值班员并排坐在值班台的两把椅子上，朝着后墙的大屏 */
  const d = planOf('datacenter'), desk = itemFoot(one(d, 'duty desk'));
  for (const s of d.stand.slice(0, 2)) assert.ok(s.a === 'Sitting' && s.on && s.ry === P && nearFoot(s, desk) < 0.3, '值班员坐在值班台前');
  assert.ok(Math.abs(d.stand[0].z - d.stand[1].z) < 1e-9 && Math.abs(d.stand[0].x - d.stand[1].x) >= 0.8, '两位并排坐');
});

test('水厂：沉淀池、三格滤池、管廊、两台阀门、化验台、控制台、流程图都在；池子是圆的，刮泥桥绕着中心转、碰不到池壁和栏杆；滤池里看得见水和砂；讲解员带着人看池子', () => {
  const p = planOf('water'), X = p.w / 2, Z = p.d / 2;
  for (const [n, layer, min] of [['settling tank', 'std', 1], ['filter bed', 'std', 3], ['testing bench', 'std', 1], ['sample bottle rack', 'std', 1], ['valve', 'std', 2], ['control console', 'std', 1], ['bench', 'std', 1],
    ['pipe rack', 'ceil', 1], ['high bay light', 'ceil', 1], ['process diagram', 'wall', 1], ['water quality screen', 'wall', 1]] as [string, Item['layer'], number][]) assert.ok(count(p, n, layer) >= min, `水厂的${n}(${layer}）不到 ${min} 件`);
  /* 沉淀池在左半：池壁是十二段，外圈半径 2.6（直径 5.2）、高 1.0；里面的水面在池壁顶下面、盖满整个池子；正中一根柱子露出水面；外面一圈八根栏杆柱，一样远、一样隔开 */
  const pool = one(p, 'settling tank'), pf = itemFoot(pool), [cx, cz] = mid(pf);
  assert.ok(Math.abs(cx - POOL.x) < 1e-6 && Math.abs(cz - POOL.z) < 1e-6 && cx + POOL.fence < 0, '池子在左半，圆心 ' + [cx, cz]);
  const rim = pool.parts.filter((x) => x.g === 'box' && Math.abs(x.s[1] - POOL.h) < 1e-9);
  assert.equal(rim.length, 12, '池壁十二段');
  for (const x of rim) { assert.ok(Math.abs(Math.hypot(x.p[0] - cx, x.p[2] - cz) + x.s[2] / 2 - POOL.r) < 1e-6, '池壁外圈半径 2.6'); assert.ok(Math.abs(topOf(x) - 1.0) < 1e-9, '池壁高 1.0'); }
  assert.equal(POOL.r * 2, 5.2);
  const water = pool.parts.filter((x) => x.g === 'cyl' && x.c === WATER); assert.equal(water.length, 1, '池子里一层水');
  assert.ok(Math.abs(topOf(water[0]) - POOL.water) < 1e-9 && POOL.water < POOL.h && water[0].s[0] >= POOL.r - 0.16, '水面在池壁顶下面、盖满池子');
  const column = pool.parts.find((x) => x.g === 'cyl' && Math.hypot(x.p[0] - cx, x.p[2] - cz) < 1e-6 && x.c !== WATER && topOf(x) > POOL.water + 0.1); assert.ok(column, '池子中间一根露出水面的柱子');
  const posts = pool.parts.filter((x) => x.g === 'cyl' && Math.abs(x.s[0] - 0.04) < 1e-9);
  assert.equal(posts.length, 8, '八根栏杆柱');
  const ang = posts.map((x) => { assert.ok(Math.abs(Math.hypot(x.p[0] - cx, x.p[2] - cz) - POOL.fence) < 1e-6, '栏杆柱一样远'); return Math.atan2(x.p[0] - cx, x.p[2] - cz); }).sort((m, n) => m - n);
  ang.forEach((t, i) => { if (i) assert.ok(Math.abs(t - ang[i - 1] - P / 4) < 1e-6, '栏杆柱一样隔开'); });
  /* 刮泥桥：绕着池子中心转（0.12 弧度一秒）；转一圈够不着栏杆；伸到池壁上方的部分都比池壁顶高；有刮板伸进水里，刮板在池壁里面 */
  const bridge = p.movers.find((m) => m.spin); assert.ok(bridge, '没有刮泥桥');
  assert.equal(bridge.spin, BRIDGE_SPIN); assert.equal(BRIDGE_SPIN, 0.12); assert.deepEqual([bridge.a, bridge.b], [[POOL.x, 0, POOL.z], [POOL.x, 0, POOL.z]]);
  assert.ok(Math.max(...bridge.parts.map(reach)) >= 2.4, '桥从中心伸到池边');
  for (const x of bridge.parts) { const r = reach(x), b = partBox(x); assert.ok(r < POOL.fence - 0.04 - 0.3, '刮泥桥转起来会碰到栏杆'); if (r > POOL.r - 0.16) assert.ok(b[1] > POOL.h, '刮泥桥转起来会碰到池壁'); }
  const blades = bridge.parts.filter((x) => partBox(x)[1] < POOL.water); assert.ok(blades.length >= 1 && blades.every((x) => reach(x) < POOL.r - 0.16), '刮板伸进水里、在池壁里面');
  /* 滤池：三格都在右半、靠着后墙；池壁比里面的东西高；三格里看得见水，也看得见砂（放空的那一格） */
  const beds = named(p, 'filter bed'); assert.equal(beds.length, 3);
  const tops = new Set<string>();
  for (const it of beds) {
    const f = itemFoot(it); assert.ok(f[0] > 0 && f[1] < -Z + 0.3, '滤池在右半、靠后墙 ' + f);
    const fill = it.parts.filter((x) => x.c === WATER || x.c === SAND), wall = Math.max(...it.parts.filter((x) => x.c !== WATER && x.c !== SAND).map(topOf)), high = Math.max(...fill.map(topOf));
    assert.ok(fill.length >= 1 && wall > high, '滤池的池壁比水和砂高'); tops.add(fill.find((x) => topOf(x) === high)!.c);
  }
  assert.deepEqual([...tops].sort(), [SAND, WATER].sort(), '滤池里要看得见水面和砂层两种颜色');
  /* 管廊：一蓝一绿两根粗管，横着顺后墙挂在 3.2 米高，差不多和屋子一样长 */
  const pipes = one(p, 'pipe rack').parts.filter((x) => x.g === 'cyl' && Math.abs((x.rz || 0) - P / 2) < 1e-9);
  assert.equal(pipes.length, 2); assert.deepEqual(pipes.map((x) => x.c).sort(), ['#1e88e5', '#43a047']);
  for (const x of pipes) { assert.equal(x.p[1], 3.2); assert.ok(x.s[1] >= p.w - 2 && x.s[0] >= 0.15 && x.p[2] - x.s[0] < -Z + 1, '粗管顺着后墙'); }
  /* 阀门：立着的红手轮（一圈斜着的轮缘）；拿扳手的工人守在一台阀门边、面朝它、戴着安全帽 */
  const valves = named(p, 'valve');
  for (const it of valves) assert.ok(it.parts.filter((x) => x.c === '#c62828' && x.rz).length >= 8, '阀门上的手轮');
  const worker = p.stand.find((s) => s.hold === 'wrench'); assert.ok(worker && worker.hat?.startsWith('helmet'), '拿扳手、戴安全帽的工人');
  assert.ok(valves.some((it) => { const f = itemFoot(it), [x, z] = mid(f); return nearFoot(worker, f) < 1.0 && facing(worker, x, z); }), '工人守在阀门边');
  /* 化验台在右前：一块亮屏、一台显微镜、一排站在台面上的样品瓶；控制台上两块亮屏；流程图贴在右墙上、亮着 */
  const lab = one(p, 'testing bench'), lf = itemFoot(lab), labTop = Math.max(...lab.parts.filter((x) => x.g === 'box' && x.s[0] > 2.6).map(topOf));
  assert.ok(mid(lf)[0] > 0 && mid(lf)[1] > 0, '化验台在右前'); assert.ok(lab.parts.some(isScreen), '化验台上的屏');
  assert.ok(lab.parts.filter((x) => x.g === 'cyl' && Math.abs(partBox(x)[1] - labTop) < 1e-9).length >= 6, '台面上一排样品瓶');
  assert.equal(one(p, 'control console').parts.filter(isScreen).length, 2, '小控制台上两台显示器');
  const chart = named(p, 'process diagram'); assert.ok(chart.length >= 4 && chart.filter((it) => it.parts.some((x) => x.glow)).length >= 4, '流程图上亮着的几格');
  for (const it of chart) for (const x of it.parts) assert.ok(partBox(x)[0] > X - 0.2, '流程图贴在右墙上');
  /* 巡检员：戴安全帽，沿着池子前面走（路线在池子前沿外面、和池子一样宽的那一段里） */
  const walker = p.stand.find((s) => s.walk && s.hat?.startsWith('helmet')); assert.ok(walker && walker.walk, '戴安全帽沿着池子走的巡检员');
  const [wx, wz] = walker.walk;
  assert.ok(Math.min(walker.z, wz) > pf[3] && Math.hypot(wx - walker.x, wz - walker.z) >= 3, '巡检员在池子前面走 ' + [walker.x, walker.z, wx, wz]);
  for (const x of [walker.x, wx]) assert.ok(x > pf[0] && x < pf[2], '巡检员走的是池子前面那一段');
  /* 讲解员拿着话筒，旁边 2.5 米以内三个人都朝着池子看 */
  const guide = p.stand.find((s) => s.hold === 'mic'); assert.ok(guide, '没有讲解员');
  const group = [...p.stand, ...p.extras].filter((s) => s !== guide && Math.hypot(s.x - guide.x, s.z - guide.z) <= 2.5 && facing(s, cx, cz));
  assert.ok(group.length >= 3, '跟着讲解员看池子的 ' + group.length); assert.ok(group.some((s) => s.hold === 'phone'), '有人拿手机拍池子');
});

test('机房：三排机柜各 6 个、顺着进深摆；面对面的两排夹着蓝色冷通道，指示灯朝着过道、颜色错开；左墙精密空调、后左角消防气瓶、机柜上方走线架；值班台对着后墙的大屏；机器人在热通道里走、不碰机柜', () => {
  const p = planOf('datacenter'), X = p.w / 2, Z = p.d / 2;
  for (const [n, layer, min] of [['server rack', 'std', 12], ['precision cooling unit', 'std', 2], ['duty desk', 'std', 1], ['fire suppression cylinder', 'std', 1], ['Potted plant', 'std', 1], ['monitoring wall', 'wall', 1], ['cable tray', 'ceil', 1], ['LED strip', 'ceil', 1],
    ['cold aisle', 'flat', 1], ['floor grid lines', 'flat', 1]] as [string, Item['layer'], number][]) assert.ok(count(p, n, layer) >= min, `机房的${n}(${layer}）不到 ${min} 件`);
  /* 机柜：三排，每排 6 个，排的中心就是 ROWS 的 x；每个占地 1.0（进深）× 0.6，高 2.0；一排里一个挨一个，z 就是 rackZ(0..5) */
  const racks = named(p, 'server rack'); assert.equal(racks.length, 18);
  const rowOf = (it: Item) => ROWS.findIndex(([x]) => Math.abs(mid(itemFoot(it))[0] - x) < 0.2);
  const rows = ROWS.map((_, i) => racks.filter((it) => rowOf(it) === i)); assert.deepEqual(rows.map((r) => r.length), [6, 6, 6]);
  rows.forEach((row, i) => {
    const zs = row.map((it) => mid(itemFoot(it))[1]).sort((m, n) => m - n); zs.forEach((z, k) => assert.ok(Math.abs(z - rackZ(k)) < 1e-6, `第 ${i} 排第 ${k} 个在 z ${z}`));
    for (const it of row) { const f = itemFoot(it); assert.ok(Math.abs(f[3] - f[1] - 0.6) < 1e-6 && f[2] - f[0] >= 1.0 - 1e-6 && f[2] - f[0] < 1.2, '机柜占地 ' + f); assert.ok(Math.abs(Math.max(...it.parts.map(topOf)) - 2.0) < 1e-9, '机柜高 2.0'); }
    /* 指示灯在朝着过道的那一面；一排里的灯不止一种颜色 */
    const [rx, dir] = ROWS[i], lit = row.flatMap((it) => it.parts.filter((x) => x.glow));
    assert.ok(lit.length >= 6 * 8, `第 ${i} 排的指示灯`); for (const x of lit) assert.ok((x.p[0] - rx) * dir > 0.45, `第 ${i} 排的灯不在正面`);
    assert.ok(new Set(lit.map((x) => x.c)).size >= 3, `第 ${i} 排的灯颜色要错开`);
  });
  /* 冷通道：A 排（朝 +x）和 B 排（朝 -x）面对面，蓝色的冷通道贴在两排正面中间，和机柜一样长 */
  assert.deepEqual(ROWS.map(([, d]) => d), [1, -1, 1]);
  const aFront = Math.max(...rows[0].map((it) => itemFoot(it)[2])), bFront = Math.min(...rows[1].map((it) => itemFoot(it)[0])), cold = one(p, 'cold aisle'), cf = itemFoot(cold);
  assert.ok(cf[0] >= aFront - 1e-9 && cf[2] <= bFront + 1e-9 && cf[3] - cf[1] >= 3.5, '冷通道在 A、B 两排中间 ' + cf);
  const blue = parseInt(cold.parts[0].c.slice(1), 16); assert.ok((blue & 255) > ((blue >> 16) & 255) + 80, '冷通道是蓝色的');
  /* 工程师在冷通道里来回走 */
  const eng = p.stand.find((s) => s.walk && s.x > aFront && s.x < bFront); assert.ok(eng && eng.walk, '在两排机柜之间走的工程师');
  assert.ok(eng.walk[0] > aFront + 0.24 && eng.walk[0] < bFront - 0.24 && Math.abs(eng.walk[1] - eng.z) >= 1.5, '工程师的路线顺着冷通道');
  /* 打开的那个机柜：硬盘托架拉出来，比左右两个都伸得远；技术员抱着硬盘盒站在它跟前、面朝它 */
  const open = rows[OPEN_RACK.row].find((it) => Math.abs(mid(itemFoot(it))[1] - rackZ(OPEN_RACK.k)) < 1e-6)!, of = itemFoot(open), front = (it: Item) => itemFoot(it)[2];
  assert.ok(rows[OPEN_RACK.row].every((it) => it === open || front(it) < front(open) - 0.1), '打开的机柜伸出来一截托架');
  const tech = p.stand.find((s) => s.hold === 'box'); assert.ok(tech, '抱着硬盘盒的技术员');
  assert.ok(nearFoot(tech, of) < 0.6 && facing(tech, mid(of)[0], mid(of)[1]), '技术员站在打开的机柜跟前、面朝它');
  /* 巡检机器人：走到头停一会儿（stop），走的那一段在 B、C 两排背后的热通道里，整趟不碰任何占地的家具 */
  const bot = p.movers.find((m) => m.mode === 'stop'); assert.ok(bot, '没有巡检机器人');
  const bb = bot.parts.map(partBox), sweep: Foot4 = [Math.min(...bb.map((b) => b[0])) + Math.min(bot.a[0], bot.b[0]), Math.min(...bb.map((b) => b[2])) + Math.min(bot.a[2], bot.b[2]), Math.max(...bb.map((b) => b[3])) + Math.max(bot.a[0], bot.b[0]), Math.max(...bb.map((b) => b[5])) + Math.max(bot.a[2], bot.b[2])];
  for (const it of p.items.filter((x) => x.layer === 'std')) assert.ok(rectGap(sweep, itemFoot(it)) > 0.1, `机器人会撞上${it.n}`);
  assert.ok(sweep[0] > Math.max(...rows[1].map((it) => itemFoot(it)[2])) && sweep[2] < Math.min(...rows[2].map((it) => itemFoot(it)[0])) && bot.b[2] - bot.a[2] >= 2, '机器人在热通道里走');
  /* 精密空调靠着左墙，白色；消防气瓶在后左角，红色的瓶子四只以上；走线架在每一排机柜的正上方、比机柜高 */
  const cracs = named(p, 'precision cooling unit'); assert.equal(cracs.length, 3);
  for (const it of cracs) { assert.ok(itemFoot(it)[0] < -X + 0.1, '精密空调靠左墙'); assert.ok(lum(it.parts[0].c) > 220, '精密空调是白色的高柜'); }
  const gas = one(p, 'fire suppression cylinder'), gf = itemFoot(gas); assert.ok(gf[2] < 0 && gf[0] < -X + 1.5 && gf[1] < -Z + 0.6, '消防气瓶在后左角 ' + gf);
  assert.ok(gas.parts.filter((x) => x.g === 'cyl' && x.c === '#d32f2f').length >= 4, '一排红色气瓶');
  const tray = one(p, 'cable tray').parts;
  for (const [rx] of ROWS) assert.ok(tray.some((x) => x.g === 'box' && x.c === '#f2c200' && Math.abs(x.p[0] - rx) < 1e-9 && partBox(x)[1] > 2.0 && x.s[2] >= 3.6), `第 ${rx} 排上方没有走线架`);
  /* 值班台上三台显示器；监控大屏贴在后墙上、正对着值班台（左右重叠两米以上），亮着的画面至少六块 */
  const desk = one(p, 'duty desk'), df = itemFoot(desk); assert.equal(desk.parts.filter(isScreen).length, 3, '值班台上三台显示器');
  const screen = named(p, 'monitoring wall'), sb = screen.flatMap((it) => it.parts.map(partBox)), sx0 = Math.min(...sb.map((b) => b[0])), sx1 = Math.max(...sb.map((b) => b[3]));
  assert.ok(sb.every((b) => b[2] <= -Z + 0.2), '大屏贴在后墙上'); assert.ok(Math.min(sx1, df[2]) - Math.max(sx0, df[0]) >= 2, '大屏正对着值班台');
  assert.ok(screen.filter((it) => it.parts.some((x) => x.glow)).length >= 6, '大屏上亮着的画面');
  /* 有一个来参观的拿手机拍 */
  assert.ok(p.stand.some((s) => !s.staff && s.hold === 'phone'), '来参观的');
});

test('一间一个样子：占地家具的名字和全城别的每一间都不一样，两间之间也不一样；摆法也和全城每一间不同，和电厂那间控制室更不一样', () => {
  const mine = new Set(VARIANTS.map((v) => 'control/' + v)), sigs = VARIANTS.map((v) => stdSig(planOf(v))), shapes = VARIANTS.map((v) => shapeOf(planOf(v)));
  assert.notEqual(sigs[0], sigs[1]); assert.notEqual(shapes[0], shapes[1]);
  for (const r of ROOM_REFS) { if (mine.has(refKey(r))) continue; const p = roomPlan(r, 0), s = stdSig(p);
    assert.ok(!sigs.includes(s), `${refKey(r)} 摆的家具名字和这里的一间一模一样：${s}`); assert.ok(!shapes.includes(shapeOf(p)), `${refKey(r)} 的摆法和这里的一间一样`); }
  for (const v of VARIANTS) assert.ok(!stdSig(planOf(v)).split('|').includes('operator console'), `control/${v} 不再是电厂的控制室`);
});

test('装扮的空位和玩家的站位：贴墙、地面都找得到；合适的每件摆设、每种地垫放上去都守规矩；玩家有六个站位，第 0 个在门这一侧的前排；能用的点排得上', () => {
  const bigs = [...bigPropsFor('control'), ...SIGN_PROPS], smalls = smallPropsFor('control'), M = PROP_LIMIT.mat, want: Record<V, [string, string]> = { water: ['bench', 'Sit a while'], datacenter: ['Potted plant', 'Water it'] };
  for (const v of VARIANTS) {
    const p = planOf(v), nm = 'control/' + v, ws = wallSpots(p), fs = floorSpots(p);
    assert.ok(ws.length >= 1 && ws.some((s) => s.open), nm + ' 找不到贴墙的空位'); assert.ok(fs.length >= 4, `${nm} 的地面空位只有 ${fs.length} 个`);
    for (const s of ws.slice(0, 4)) for (const prop of bigs) { const it = propItem(prop, s.x, s.z, s.ry); assert.deepEqual(faults({ ...p, items: [...p.items, it] }, { only: [it] }), [], `${nm}:${prop.name} 摆在 (${s.x}, ${s.z})`); }
    for (const s of fs.slice(0, 4)) for (const prop of smalls) { const it = propItem(prop, s.x, s.z, s.ry); assert.deepEqual(faults({ ...p, items: [...p.items, it] }, { only: [it] }), [], `${nm}:${prop.name} 摆在 (${s.x}, ${s.z})`); }
    /* 地垫：照 roomDress 的放法，贴着右墙里面、长边顺着墙；那块地上没有贴地的东西，所以铺得上，六种都守规矩 */
    const mx = Math.round((p.w / 2 - 0.3 - M.d / 2) * 100) / 100, mf: Foot4 = [mx - M.d / 2, p.door - M.w / 2, mx + M.d / 2, p.door + M.w / 2];
    assert.ok(!p.items.some((it) => it.layer === 'flat' && rectGap(mf, itemFoot(it)) < 0.05), nm + ' 门里面铺不了地垫');
    for (const mat of DOOR_MATS) { const it = propItem(mat, mx, p.door, P / 2); assert.deepEqual(faults({ ...p, items: [...p.items, it] }, { only: [it] }), [], `${nm}:${mat.name}`); }
    const vs = visitorSpots(p), m = mirrorPlan(p), vm = visitorSpots(m);
    assert.equal(vs.length, 6, nm + ' 的玩家站位'); assert.ok(vs[0][0] > 0 && vs[0][1] > 0, `${nm} 的第 0 个站位 (${vs[0]}) 不在门这一侧的前排`);
    assert.equal(vm.length, 6, nm + ' 对调以后的玩家站位'); assert.ok(vm[0][0] < 0 && vm[0][1] > 0, `${nm} 对调以后第 0 个站位 (${vm[0]}) 不在左边的前排`);
    const sp = spotsOf(p); assert.ok(sp.length >= 1 && sp.length <= 6 && spotsOf(m).length <= 6, nm + ' 能用的点 ' + sp.length);
    assert.ok(sp.some((s) => s.thing.n === want[v][0] && s.thing.label === want[v][1]), `${nm} 的${want[v][0]}排不上“${want[v][1]}"`);
  }
});

/* 接上以后才跑：ROOM_REFS 里有了 control/datacenter（总装的人改完 venues.ts、venueRooms.ts） */
const wired = ROOM_REFS.some((r) => r.kind === 'control' && r.v === 'datacenter');
test('接上以后：roomPlan 搭出来的就是这两间；自来水厂一到就在净水车间，云计算中心的门进去是机房；电厂那间控制室没变', { skip: !wired }, () => {
  for (const v of VARIANTS) for (const seed of [0, 7]) assert.equal(fingerprint(roomPlan({ kind: 'control', v }, seed)), fingerprint(planOf(v)), `roomPlan(control/${v}, ${seed}) 不是这一间`);
  /* The sixty places (budget.ts): the water plant and the power plant landmarks are retired — no scene, no card, nobody arrives there
     (the rooms stay in code: the place ids still point at the filter hall and the plain control room). The data centre keeps its card and its room. */
  assert.equal(indoorSpotPlace('waterworks'), null); assert.equal(insideOfPlace('waterworks', 'sp_waterworks'), null); assert.equal(insideOfPlace('powerplant', 'sp_powerplant'), null);
  const w = venues.roomOfPlace('sp_waterworks'); assert.ok(w); assert.deepEqual([w.kind, w.v], ['control', 'water']);
  const c = insideOfPlace('tech', 'cloudhub'); assert.ok(c); assert.deepEqual([c.kind, c.v, c.title], ['control', 'datacenter', PLACE_DEFS.cloudhub.name]);
  const plant = venues.roomOfPlace('sp_powerplant'); assert.ok(plant); assert.deepEqual([plant.kind, plant.v || ''], ['control', '']);
  const old = roomPlan({ kind: 'control' }, 0); assert.ok(count(old, 'operator console') >= 7 && count(old, 'server rack') >= 1 && count(old, 'hard hat rack') >= 1, '电厂的控制室还是原来那间');
  for (const v of VARIANTS) assert.notEqual(shapeOf(old), shapeOf(planOf(v)));
});

test('接上以后 · 背景声：水厂是水声，机房是机器声，电厂还是敲键盘', { skip: !wired || !sound.soundOf }, () => {
  const soundOf = sound.soundOf!;
  assert.equal(soundOf('control', 'water'), 'water'); assert.equal(soundOf('control', 'datacenter'), 'machine'); assert.equal(soundOf('control'), ROOM_SOUND.control); assert.equal(ROOM_SOUND.control, 'keys');
});

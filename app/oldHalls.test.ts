// 创意园 · 旧厂房、新安县衙 · 公堂两间屋子（rooms/oldHalls.ts，spec-match.md 3.5 和 4.2 的 M12）：接线以前就能查。
// 查的和接线以后 venues.test.ts、roomDress.test.ts、roomUse.test.ts 对每间屋子查的是同一套（不穿模、不闪、人站的位置、装扮的空位、玩家的站位），
// 再加这两间自己的：规格钉的家具和件数；老厂房的红砖墙、钢桁架、老行车和拍吊钩的人、展墙前看画的人、坐着的设计师、咖啡角；
// 公堂的公案、匾、湖水朝日图、上红下黑的水火棍、堂鼓，讲解员和围着他听的三个人。
// 最后一组等总装的人接上以后才跑（现在跳过）：两个场所真的指到这两间，会展中心和客家老围屋那几间没跟着变。
import test from 'node:test';
import assert from 'node:assert/strict';
import { refKey, shapeOf } from './buildings';
import { PLACE_DEFS } from './data';
import { insideOfPlace } from './placeInside';
import { P, bx, type Rm } from './roomKit';
import { faults, fingerprint, gapTo, itemFoot, partBox, type Foot4 } from './roomChecks';
import { FLOOR_MIX, FLOOR_TINTS, WALL_MIX, WALL_TINTS, floorSpots, mirrorPlan, tint, wallSpots } from './roomDress';
import { SIGN_PROPS, bigPropsFor, propItem, smallPropsFor } from './roomProps';
import { spotsOf, visitorSpots } from './roomUse';
import { octFactory, yamenHall } from './rooms/oldHalls';
import * as V from './venues';
import { roomPlan, type Item, type Part, type RoomPlan, type Stand } from './venueRooms';

const MINE = { 'studio/oct': { kind: 'studio', v: 'oct', make: octFactory }, 'museum/yamen': { kind: 'museum', v: 'yamen', make: yamenHall } } as const;
type Key = keyof typeof MINE;
const KEYS: Key[] = ['studio/oct', 'museum/yamen'];
/** 照 roomPlan 的最后两步：右墙上的门、要的话一盏顶灯，拼成一份图纸 */
function planFrom(r: Rm, k: Key): RoomPlan {
  if (r.walls === 'all') r.right('door', r.door, 1.1, 1.1, 2.2, '#8a6442', {}, 0.1); if (r.lamp) r.ceil('overhead light', [bx(0, r.h - 0.08, 0.6, 1.6, 0.06, 0.5, '#ffe9b8', { glow: true })]);
  return { kind: MINE[k].kind, v: MINE[k].v, w: r.w, d: r.d, h: r.h, wall: r.wall, floor: r.floor, door: r.door, items: r.items, stand: r.stand, extras: r.extras, light: r.light, movers: r.movers, walls: r.walls };
}
/* 每间只搭一次：玩家站位、能用的点都按图纸对象记着，同一份才不重算 */
const BUILT = new Map<Key, RoomPlan>();
const planOf = (k: Key): RoomPlan => { let p = BUILT.get(k); if (!p) { p = planFrom(MINE[k].make(), k); BUILT.set(k, p); } return p; };
const count = (p: RoomPlan, n: string, layer?: Item['layer']) => p.items.filter((it) => it.n === n && (!layer || it.layer === layer)).length;
const itemsOf = (p: RoomPlan, n: string, layer: Item['layer'] = 'std'): Item[] => p.items.filter((x) => x.n === n && x.layer === layer);
const itemOf = (p: RoomPlan, n: string, layer: Item['layer'] = 'std'): Item => { const it = itemsOf(p, n, layer)[0]; assert.ok(it, `${p.kind}/${p.v} 里没有${n}(${layer})`); return it; };
const stdSig = (p: RoomPlan) => [...new Set(p.items.filter((it) => it.layer === 'std').map((it) => it.n))].sort().join('|');
const partsOf = (p: RoomPlan) => p.items.reduce((n, it) => n + it.parts.length, 0);
const low = (it: Item | Part[]) => Math.min(...(Array.isArray(it) ? it : it.parts).map((x) => partBox(x)[1]));
const high = (it: Item | Part[]) => Math.max(...(Array.isArray(it) ? it : it.parts).map((x) => partBox(x)[4]));
const people = (p: RoomPlan): Stand[] => [...p.stand, ...p.extras];
const mid = (f: Foot4): [number, number] => [(f[0] + f[2]) / 2, (f[1] + f[3]) / 2];
/** 站在 (x, z)、朝 ry 的人，是不是面朝 (tx, tz)：朝向和连线的夹角不到 25 度 */
const facing = (s: { x: number; z: number; ry?: number }, tx: number, tz: number) => { const dx = tx - s.x, dz = tz - s.z, L = Math.hypot(dx, dz), ry = s.ry || 0; return (Math.sin(ry) * dx + Math.cos(ry) * dz) / L > Math.cos((25 * P) / 180); };
/** 这个人站在这件家具的正前方（镜头那一侧，x 在它的范围里，离它不到 d 米），而且面朝着它 */
const inFront = (s: Stand, f: Foot4, d: number) => !s.on && s.x > f[0] && s.x < f[2] && s.z > f[3] && s.z - f[3] < d && facing(s, s.x, f[3]);
const rgb = (c: string) => { const n = parseInt(c.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };

test('两间都搭得出来，每次搭出来一模一样；大小、门照规格；自己把背景人排好了，用自己的灯', () => {
  for (const k of KEYS) {
    assert.equal(fingerprint(planFrom(MINE[k].make(), k)), fingerprint(planOf(k)), k + ' 两次搭出来不一样'); assert.equal(MINE[k].make().own, true, k + '：自己把背景人排好了（own），不走 EXTRA');
    assert.equal(count(planOf(k), 'overhead light'), 0, k + '：用自己的吊灯、宫灯，不要普通的长条顶灯');
  }
  const o = planOf('studio/oct'), y = planOf('museum/yamen');
  assert.deepEqual([o.w, o.d, o.h, o.door, o.walls], [17, 10, 6.5, 3, 'all'], '创意园 17 × 10 × 6.5');
  assert.deepEqual([y.w, y.d, y.h, y.door, y.walls], [14, 9, 5, 2.5, 'all'], '县衙 14 × 9 × 5');
  assert.notEqual(o.wall, y.wall); assert.notEqual(o.floor, y.floor);
});

test('守规矩：原样和左右对调都不穿模、不闪、人站得对；大小、件数、零件在限度里，没有会动的东西；门口 1 米里是空的', () => {
  for (const k of KEYS) {
    const p = planOf(k);
    assert.deepEqual(faults(p), [], k); assert.deepEqual(faults(mirrorPlan(p), { doorLeft: true }), [], k + '（左右对调）');
    assert.ok(p.w >= 8 && p.w <= 17 && p.d >= 6.5 && p.d <= 10.5 && p.h >= 3 && p.h <= 7, k + ' 的大小');
    assert.ok(p.items.length >= 8, k + ' 摆设太少'); assert.ok(partsOf(p) <= 900 - 26, `${k} 零件 ${partsOf(p)}，装扮还要再加 26 个`);
    assert.equal(p.movers.length, 0, k + '：规格写的会动的是“无”');
    /* 装扮要混墙色和地板色：颜色得是 #rrggbb，混出来六个墙色、五个地板色各不相同 */
    assert.match(p.wall, /^#[0-9a-f]{6}$/i); assert.match(p.floor, /^#[0-9a-f]{6}$/i);
    assert.equal(new Set(WALL_TINTS.map((t) => tint(p.wall, t, WALL_MIX))).size, 6, k); assert.equal(new Set(FLOOR_TINTS.map((t) => tint(p.floor, t, FLOOR_MIX))).size, 5, k);
    /* 不是左右对称的：对调出来是另一个样子，装扮的“对调”才算数 */
    assert.notEqual(fingerprint(mirrorPlan(p), { colours: false }), fingerprint(p, { colours: false }), k + ' 对调以后和原来一样');
    for (const it of p.items.filter((x) => x.layer === 'std')) { const f = itemFoot(it); assert.ok(!(f[2] > p.w / 2 - 1 && f[1] < p.door + 1 && f[3] > p.door - 1), `${k}:${it.n} 在门口 1 米里`); }
  }
});

test('人：上班的正好两个、排在最前面，行当对得上；客人至少四个，背景人有', () => {
  assert.deepEqual(V.ROOM_INFO.studio.roles, ['Painter', 'Studio owner']); assert.deepEqual(V.ROOM_INFO.museum.roles, ['Tour guide', 'Museum staff']);
  for (const k of KEYS) {
    const p = planOf(k);
    assert.equal(p.stand.filter((s) => s.staff).length, 2, k + ' 上班的'); assert.ok(p.stand[0].staff && p.stand[1].staff, k + '：上班的两个位置排在最前面');
    assert.ok(p.stand.length - 2 >= 4, k + ' 客人的位置'); assert.ok(p.extras.length >= 1, k + ' 背景人'); assert.ok(p.extras.every((s) => !s.staff), k + '：上班的都是有名有姓的位置');
  }
});

test('创意园：左墙一整面红砖带灰缝，后墙高处钢窗，天花三榀钢桁架和一台黄色老行车，吊钩垂在空地上方，有人拿手机拍它', () => {
  const p = planOf('studio/oct'), X = p.w / 2;
  for (const [n, layer, want] of [['red brick wall', 'wall', 1], ['chalkboard', 'wall', 1], ['steel truss', 'ceil', 3], ['old overhead crane', 'ceil', 1], ['exhibit wall', 'std', 2], ['large sculpture', 'std', 1], ['design desk', 'std', 3], ['coffee corner', 'std', 1], ['high table', 'std', 2],
    ['old lathe', 'std', 1], ['bench', 'std', 1]] as [string, Item['layer'], number][]) assert.equal(count(p, n, layer), want, `创意园的${n}(${layer}）该是 ${want} 件`);
  assert.ok(count(p, 'steel window', 'wall') >= 3 && count(p, 'industrial pendant light', 'ceil') >= 4, '钢窗、工业吊灯');
  /* 红砖墙：贴着左墙，顺着墙铺满八成以上、高过 5 米；一道道灰缝（扁长条，颜色和砖不一样）至少十道 */
  const brick = itemOf(p, 'red brick wall', 'wall'), bf = itemFoot(brick), panel = brick.parts[0];
  for (const x of brick.parts) { const b = partBox(x); assert.ok(b[0] <= -X + 0.001 && b[3] <= -X + 0.1, '红砖墙贴着左墙'); }
  assert.ok(bf[3] - bf[1] >= 0.8 * p.d && high(brick) > 5, '红砖墙铺满了左墙');
  const [r0, g0, b0] = rgb(panel.c); assert.ok(r0 > g0 + 40 && r0 > b0 + 50, '砖是红的 ' + panel.c);
  assert.ok(brick.parts.filter((x) => x.s[1] <= 0.05 && x.s[2] >= 0.9 * p.d && x.c !== panel.c).length >= 10, '灰缝至少十道');
  /* 钢窗在后墙高处，玻璃外面是天 */
  for (const it of itemsOf(p, 'steel window', 'wall')) { assert.ok(low(it) >= 3, '钢窗在高处'); assert.ok(it.parts.some((x) => x.c === '@sky' && x.glow), '钢窗的玻璃外面是天'); }
  /* 钢桁架：横跨整间屋子，都在 5 米以上 */
  for (const it of itemsOf(p, 'steel truss', 'ceil')) { const f = itemFoot(it); assert.ok(f[2] - f[0] >= 0.95 * p.w && low(it) >= 5, '钢桁架横跨屋子、挂在高处'); }
  /* 老行车：一根横跨屋子的黄色大梁，吊钩比梁低一米多、最低也在 1.9 米以上，正下方是空地（离占地的家具半米以上） */
  const crane = itemOf(p, 'old overhead crane', 'ceil'), beam = crane.parts.find((x) => x.g === 'box' && x.s[0] >= 0.85 * p.w);
  assert.ok(beam, '老行车的大梁'); const [r, g, b] = rgb(beam.c); assert.ok(r >= 0xd0 && g >= 0x90 && b <= 0x40, '大梁是黄的 ' + beam.c);
  const hook = crane.parts.reduce((a, x) => (partBox(x)[1] < partBox(a)[1] ? x : a)), hb = partBox(hook), hx = (hb[0] + hb[3]) / 2, hz = (hb[2] + hb[5]) / 2;
  assert.ok(hb[1] >= 1.9 && hb[1] < partBox(beam)[1] - 1, `吊钩垂下来了，又碰不到人（最低 ${hb[1]})`);
  for (const it of p.items.filter((x) => x.layer === 'std')) assert.ok(gapTo(hx, hz, itemFoot(it)) >= 0.5, `吊钩正下方是${it.n}，不是空地`);
  assert.ok(people(p).some((s) => s.hold === 'phone' && !s.on && Math.hypot(s.x - hx, s.z - hz) < 2 && facing(s, hx, hz)), '有人拿手机拍老行车的吊钩');
  /* 工业吊灯：亮着，最低也在 3.5 米以上 */
  for (const it of itemsOf(p, 'industrial pendant light', 'ceil')) { assert.ok(it.parts.some((x) => x.glow) && low(it) >= 3.5, 'industrial pendant light'); }
});

test('创意园：两面展墙正反各挂两幅画、前面有人看画，大雕塑、三张有人坐着的设计工位、咖啡角和高脚桌、靠后墙的旧机床；两位上班的在展墙边和吧台后面', () => {
  const p = planOf('studio/oct'), B = -p.d / 2, all = people(p);
  /* 展墙：独立的一面（长 3 米以上、很薄），正面两幅画、背面两幅画（深色画框数得出来），正面前面有人面朝它看 */
  const walls = itemsOf(p, 'exhibit wall');
  for (const it of walls) {
    const f = itemFoot(it), [, cz] = mid(f), frames = it.parts.filter((x) => x.g === 'box' && x.c === '#2b2724');
    assert.ok(f[2] - f[0] >= 3 && f[3] - f[1] <= 0.7 && f[1] > B + 1, '展墙是立在屋里的一面薄墙 ' + f);
    assert.equal(frames.filter((x) => x.p[2] > cz).length, 2, '展墙正面两幅画'); assert.equal(frames.filter((x) => x.p[2] < cz).length, 2, '展墙背面两幅画');
    assert.ok(high(it) >= 2.5, '展墙比人高'); assert.ok(all.some((s) => inFront(s, f, 1.5)), `展墙 ${f} 前面没有看画的人`);
  }
  /* 大雕塑：两米半以上，立在底座上 */
  const sculpt = itemOf(p, 'large sculpture'); assert.ok(high(sculpt) >= 2.5, '雕塑要大');
  /* 设计工位：三张，每张一台亮着的显示器，椅子上坐着一个面朝显示器的设计师；至少一个是有名有姓能聊的 */
  const desks = itemsOf(p, 'design desk'); let named = 0;
  for (const it of desks) {
    const f = itemFoot(it); assert.ok(it.parts.some((x) => x.glow), '设计工位的显示器亮着');
    const seat = all.filter((s) => s.a === 'Sitting' && s.on && gapTo(s.x, s.z, f) < 0.3 && facing(s, s.x, f[1])); assert.equal(seat.length, 1, `设计工位 ${f} 上坐着的设计师`);
    if (p.stand.includes(seat[0])) named++;
  }
  assert.ok(named >= 1, '有名有姓的设计师'); assert.ok(desks.every((it) => itemFoot(it)[1] < B + 0.6), '设计工位靠后墙');
  /* 咖啡角：吧台上一台亮着小屏的咖啡机；一位上班的站在吧台后面面朝镜头，一个客人站在吧台前面朝吧台 */
  const bar = itemOf(p, 'coffee corner'), bf = itemFoot(bar); assert.ok(bar.parts.some((x) => x.glow) && high(bar) > 1.4, '吧台上的咖啡机');
  assert.ok(p.stand.some((s) => s.staff && s.z < bf[1] && s.x > bf[0] && s.x < bf[2] && (s.ry || 0) === 0), '咖啡角的店主在吧台后面');
  assert.ok(p.stand.some((s) => !s.staff && inFront(s, bf, 0.7)), '吧台前有人在点咖啡');
  /* 两张高脚桌边都坐着人 */
  for (const it of itemsOf(p, 'high table')) assert.ok(all.some((s) => s.a === 'Sitting' && s.on && gapTo(s.x, s.z, itemFoot(it)) < 0.3), '高脚桌边坐着人');
  /* 旧机床：靠着后墙，前面有人在看 */
  const lathe = itemFoot(itemOf(p, 'old lathe')); assert.ok(lathe[1] < B + 0.6, '旧机床靠后墙'); assert.ok(all.some((s) => inFront(s, lathe, 1.2)), '有人在看旧机床');
  /* 另一位上班的（画廊的人）在展墙边上，面朝镜头招呼人 */
  const host = p.stand.find((s) => s.staff && !(s.z < bf[1] && s.x > bf[0] && s.x < bf[2])); assert.ok(host, '画廊的人');
  assert.ok(walls.some((it) => gapTo(host.x, host.z, itemFoot(it)) < 2) && (host.ry || 0) === 0, '画廊的人在展墙边、面朝镜头');
  /* 长凳上坐着人，面朝展墙 */
  const bench = itemFoot(itemOf(p, 'bench')); assert.ok(all.some((s) => s.a === 'Sitting' && s.on && gapTo(s.x, s.z, bench) < 0.3 && Math.abs((s.ry || 0) - P) < 1e-9), '长凳上坐着看画的人');
});

test('县衙：后墙一块只有金边的深色大匾、下面一幅湖水朝日图，前面抬高的公案（台基、红桌围、官帽椅、签筒、惊堂木）', () => {
  const p = planOf('museum/yamen'), B = -p.d / 2;
  for (const [n, layer, want] of [['judge\'s bench', 'std', 1], ['justice plaque', 'wall', 1], ['lake sunrise painting', 'wall', 1], ['bailiff staff rack', 'std', 2], ['court drum', 'std', 1], ['display panel', 'wall', 4], ['display case', 'std', 2], ['wooden post', 'std', 2], ['bench', 'std', 1],
    ['crossbeam', 'ceil', 2], ['palace lantern', 'ceil', 2], ['centre walkway', 'flat', 1]] as [string, Item['layer'], number][]) assert.equal(count(p, n, layer), want, `县衙的${n}(${layer}）该是 ${want} 件`);
  /* 公案：在后墙正中；最大的一块是 4 米多宽、0.25 米高的台基；台上桌面一米多高，桌子正面一块红桌围；官帽椅的靠背高过桌面；签筒里插着几根签 */
  const bench = itemOf(p, 'judge\'s bench'), f = itemFoot(bench), [cx] = mid(f);
  assert.ok(Math.abs(cx) < 0.05 && f[1] < B + 0.2, '公案在后墙正中');
  const base = bench.parts.find((x) => x.g === 'box' && x.s[0] >= 4); assert.ok(base, '台基'); assert.ok(Math.abs(partBox(base)[4] - 0.25) < 1e-9 && low([base]) === 0, '台基 0.25 米高');
  const desk = bench.parts.filter((x) => x.g === 'box' && x.s[0] >= 2 && x.s[0] < 4 && partBox(x)[1] >= 0.25 - 1e-9); assert.ok(desk.some((x) => partBox(x)[4] >= 1.1), '公案桌在台基上，桌面一米多高');
  assert.ok(desk.some((x) => x.c === '#b71c1c' && x.s[2] <= 0.03), '公案桌正面的红桌围'); assert.ok(high(bench) >= 1.7, '官帽椅的靠背高过桌面');
  assert.ok(bench.parts.filter((x) => x.g === 'box' && x.rz && x.s[0] <= 0.03 && partBox(x)[1] > 1.15).length >= 4, '签筒里插着签');
  /* 匾：深色底板，里面四道金边，别的什么都没有（不写字）；在湖水朝日图上面 */
  const plaque = itemOf(p, 'justice plaque', 'wall'), pb = partBox(plaque.parts[0]), gold = plaque.parts.slice(1);
  assert.equal(plaque.parts.length, 5, '匾只有底板和四道金边'); assert.ok(gold.every((x) => x.c === '#d4af37'), '金边'); assert.ok(Math.max(...rgb(plaque.parts[0].c)) < 0x60, '匾是深色的');
  for (const x of gold) { const b = partBox(x); assert.ok(b[0] >= pb[0] && b[3] <= pb[3] && b[1] >= pb[1] && b[4] <= pb[4], '金边在匾里面'); }
  const sea = itemOf(p, 'lake sunrise painting', 'wall'); assert.ok(pb[3] - pb[0] >= 3 && pb[1] >= high(sea) - 1e-9 && pb[1] >= 3.5, '匾挂在湖水朝日图上面');
  /* 湖水朝日图：在公案正后面，三道以上蓝色的浪，一轮红日在浪的上面 */
  const sf = itemFoot(sea); assert.ok(Math.abs(mid(sf)[0] - cx) < 0.1, '湖水朝日图在公案正后面');
  const waves = sea.parts.filter((x) => x.g === 'box' && !x.rz && (() => { const [r, g, b] = rgb(x.c); return b > r + 40 && b > g; })());
  const sun = sea.parts.find((x) => x.g === 'cyl' && x.c === '#c62828'); assert.ok(waves.length >= 3 && sun, '浪和红日');
  assert.ok(partBox(sun)[1] > Math.max(...waves.map((x) => partBox(x)[4])), '红日在浪上面');
  for (const it of [plaque, sea]) for (const x of it.parts) assert.ok(partBox(x)[2] <= B + 0.2, it.n + ' 贴着后墙');
});

test('县衙：两个水火棍架（上红下黑）、门这一侧的堂鼓、左墙四块展板、官印和官帽两个展柜；讲解员在公案前对三个人讲，馆员在旁边，有人在水火棍架前拍照', () => {
  const p = planOf('museum/yamen'), X = p.w / 2, all = people(p);
  /* 水火棍架：每个五根上红下黑的棍；一左一右 */
  const racks = itemsOf(p, 'bailiff staff rack'); assert.deepEqual(racks.map((it) => Math.sign(mid(itemFoot(it))[0])).sort(), [-1, 1], '水火棍架一左一右');
  for (const it of racks) {
    const red = it.parts.filter((x) => x.g === 'cyl' && x.c === '#b71c1c'), black = it.parts.filter((x) => x.g === 'cyl' && x.c === '#1b1b1b');
    assert.ok(red.length >= 5 && black.length === red.length, '五根水火棍'); assert.ok(Math.min(...red.map((x) => partBox(x)[1])) >= Math.max(...black.map((x) => partBox(x)[4])) - 1e-9, '上红下黑');
    assert.ok(high(it) > 1.8, '水火棍比人高');
  }
  /* 堂鼓：一面红鼓，在门这一侧 */
  const drum = itemOf(p, 'court drum'); assert.ok(drum.parts.some((x) => x.g === 'cyl' && x.c === '#b71c1c' && x.s[0] >= 0.4), '红鼓'); assert.ok(mid(itemFoot(drum))[0] > 0, '堂鼓在门这一侧');
  /* 展板：四块都在左墙上 */
  for (const it of itemsOf(p, 'display panel', 'wall')) for (const x of it.parts) assert.ok(partBox(x)[0] <= -X + 0.001, '展板在左墙上');
  /* 展柜：一个放官印（金色），一个放官帽（黑色） */
  const cases = itemsOf(p, 'display case'); assert.ok(cases.some((it) => it.parts.some((x) => x.c === '#c9a04a')) && cases.some((it) => it.parts.some((x) => x.c === '#1b1b1b')), '官印和官帽');
  /* 讲解员：头一个上班的，拿着话筒，站在公案正前面面朝镜头；三个人在他前面（镜头那一侧）两米半以内，都面朝他 */
  const bench = itemFoot(itemOf(p, 'judge\'s bench')), guide = p.stand[0];
  assert.ok(guide.staff && guide.hold === 'mic' && (guide.ry || 0) === 0, '讲解员拿着话筒、面朝镜头');
  assert.ok(guide.z > bench[3] && guide.z - bench[3] < 0.8 && guide.x > bench[0] && guide.x < bench[2], '讲解员站在公案前');
  const ring = all.filter((s) => s !== guide && s.z > guide.z && Math.hypot(s.x - guide.x, s.z - guide.z) <= 2.5 && facing(s, guide.x, guide.z)); assert.equal(ring.length, 3, '围着讲解员听的');
  const keeper = p.stand[1]; assert.ok(keeper.staff && !keeper.hold && Math.hypot(keeper.x - guide.x, keeper.z - guide.z) <= 2.5, '馆员在讲解员旁边');
  /* 有人站在水火棍架前、拿着手机、面朝它拍照；长凳上坐着人 */
  assert.ok(racks.some((it) => p.stand.some((s) => !s.staff && s.hold === 'phone' && inFront(s, itemFoot(it), 1.0))), '有客人在水火棍架前拍照');
  const seat = itemFoot(itemOf(p, 'bench')); assert.ok(all.some((s) => s.a === 'Sitting' && s.on && gapTo(s.x, s.z, seat) < 0.3), '长凳上坐着人');
});

test('一间一个样子：占地家具的名字和全城别的每一间都不一样，两间之间也不一样；摆法也不同；不再是会展的展位、不再是通用的老屋', () => {
  const mine = new Set<string>(KEYS), sigs = KEYS.map((k) => stdSig(planOf(k))), shapes = KEYS.map((k) => shapeOf(planOf(k)));
  assert.notEqual(sigs[0], sigs[1]); assert.notEqual(shapes[0], shapes[1]);
  for (const r of V.ROOM_REFS) { if (mine.has(refKey(r))) continue; const p = roomPlan(r, 0), s = stdSig(p);
    assert.ok(!sigs.includes(s), `${refKey(r)} 摆的家具名字和这两间的一间一模一样：${s}`); assert.ok(!shapes.includes(shapeOf(p)), `${refKey(r)} 的摆法和这两间的一间一样`); }
  const expo = new Set(stdSig(roomPlan({ kind: 'museum', v: 'expo' }, 0)).split('|')), old = new Set(stdSig(roomPlan({ kind: 'museum', v: 'old' }, 0)).split('|'));
  for (const n of stdSig(planOf('studio/oct')).split('|')) assert.ok(!expo.has(n), `创意园里还有会展屋子的「${n}"`);
  for (const n of ['square dining table', 'armchair', 'millstone', 'long altar table', 'clay jar']) { assert.ok(old.has(n), '老屋里本来有' + n); assert.ok(!stdSig(planOf('museum/yamen')).split('|').includes(n), `县衙里还有老屋的「${n}"`); }
});

test('装扮的空位和玩家的站位：贴墙、地面都找得到；合适的每件摆设放上去都守规矩；玩家有六个站位，第 0 个在门这一侧的前排；长凳排得上“坐一会儿”', () => {
  for (const k of KEYS) {
    const p = planOf(k), ws = wallSpots(p), fs = floorSpots(p), bigs = [...bigPropsFor(p.kind), ...SIGN_PROPS], smalls = smallPropsFor(p.kind);
    assert.ok(ws.length >= 1 && ws.some((s) => s.open), k + ' 找不到身后空着的贴墙空位'); assert.ok(fs.length >= 4, `${k} 的地面空位只有 ${fs.length} 个`);
    for (const s of ws.slice(0, 4)) for (const prop of bigs) { const it = propItem(prop, s.x, s.z, s.ry); assert.deepEqual(faults({ ...p, items: [...p.items, it] }, { only: [it] }), [], `${k}:${prop.name} 摆在 (${s.x}, ${s.z})`); }
    for (const s of fs.slice(0, 4)) for (const prop of smalls) { const it = propItem(prop, s.x, s.z, s.ry); assert.deepEqual(faults({ ...p, items: [...p.items, it] }, { only: [it] }), [], `${k}:${prop.name} 摆在 (${s.x}, ${s.z})`); }
    const vs = visitorSpots(p), m = mirrorPlan(p), vm = visitorSpots(m);
    assert.equal(vs.length, 6, k + ' 的玩家站位'); assert.ok(vs[0][0] > 0 && vs[0][1] > 0, `${k} 的第 0 个站位 (${vs[0]}) 不在门这一侧的前排`);
    assert.equal(vm.length, 6, k + ' 对调以后的玩家站位'); assert.ok(vm[0][0] < 0 && vm[0][1] > 0, `${k} 对调以后第 0 个站位 (${vm[0]}) 不在左边的前排`);
    const sp = spotsOf(p); assert.ok(sp.length >= 1 && sp.length <= 6 && spotsOf(m).length <= 6, k + ' 能用的点 ' + sp.length);
    assert.ok(sp.some((s) => s.thing.n === 'bench' && s.thing.label === 'Sit a while'), k + ' 的长凳排不上“坐一会儿”');
  }
});

/* 接上以后才跑：ROOM_REFS 里有了这两间（总装的人改完 venueRooms.ts 的分派、venues.ts 里 gallery 和 yamen 那两行） */
const wired = KEYS.every((k) => V.ROOM_REFS.some((r) => refKey(r) === k));
/* 背景声按变体走要等门上的招牌那份（M8）接上：venues.ts 里有了 soundOf 才查 */
const OPT: Record<string, unknown> = { ...V };
const soundOf = typeof OPT.soundOf === 'function' ? (OPT.soundOf as (kind: string, v?: string) => string) : null;
test('接上以后：roomPlan 搭出来的就是这两间；创意园、县衙那两扇门进去是新屋子，卡上的事照样能做；会展中心、客家老围屋没跟着变；两间都是安静的', { skip: !wired }, () => {
  for (const k of KEYS) for (const seed of [0, 7]) assert.equal(fingerprint(roomPlan({ kind: MINE[k].kind, v: MINE[k].v }, seed)), fingerprint(planOf(k)), `roomPlan(${k}, ${seed}) 不是这一间`);
  const oct = insideOfPlace('oct', 'gallery'); assert.ok(oct); assert.deepEqual([oct.kind, oct.v, oct.title], ['studio', 'oct', 'Stables Gallery']);
  const yam = insideOfPlace('nantou', 'yamen'); assert.ok(yam); assert.deepEqual([yam.kind, yam.v, yam.title], ['museum', 'yamen', 'Stone Distillery · Heritage Museum']);
  assert.ok(PLACE_DEFS.gallery.acts?.includes('expo') && PLACE_DEFS.yamen.acts?.includes('yamen'), '卡上的事没变');
  for (const id of ['sp_expocbd', 'trip_expo']) assert.equal(refKey(V.roomOfPlace(id)!), 'museum/expo', id + ' 还是会展那间');
  assert.equal(refKey(V.roomOfPlace('hakkahouse')!), 'museum/old', '客家老围屋还是老屋展馆');
  assert.equal(V.ROOM_SOUND.studio, 'quiet'); assert.equal(V.ROOM_SOUND.museum, 'quiet');
  if (soundOf) { assert.equal(soundOf('studio', 'oct'), 'quiet'); assert.equal(soundOf('museum', 'yamen'), 'quiet'); }
});

// 钟表眼镜、唱片 · 旧书、电器 · 相机、大押四间屋子（rooms/counterShops.ts，spec-match.md 3.5 和 4.2 的 M17）：接线以前就能查。
// 查的和接线以后 venues.test.ts、roomDress.test.ts、roomUse.test.ts 对每间屋子查的是同一套（不穿模、不闪、人站的位置、装扮的空位、玩家的站位），
// 再加这四间自己的：规格里钉的家具和件数、挂钟墙上十个钟、落地钟的钟摆在钟身的小窗前面摆、坐在验光仪上的人看得见四米多外的视力表、修表师傅坐在台子后面面朝客人，
// CD 墙、四个唱片箱里一张张唱片、试听台上的唱盘在转、三个翻唱片的，电视墙六块亮着的屏、两暴风雪扇在展台的转台上转、沙发上的人看着电视，
// 大押的高柜台和铁栏、窗口、站在垫台上的朝奉、挡住门口那一眼的遮羞板；原来那几间屋子（电子市场、阅览室、银行）的家具最多留一样。
// 最后一组等总装的人接上以后才跑（现在跳过）：屋子、街上的招牌、背景声真的指到这四间。
import test from 'node:test';
import assert from 'node:assert/strict';
import { bldInside, refKey, shapeOf } from './buildings';
import { LAYOUTS } from './layouts';
import { P, bx, type Rm } from './roomKit';
import { faults, fingerprint, itemFoot, partBox, type Foot4 } from './roomChecks';
import { FLOOR_MIX, FLOOR_TINTS, WALL_MIX, WALL_TINTS, floorSpots, mirrorPlan, tint, wallSpots } from './roomDress';
import { DOOR_MATS, SIGN_PROPS, bigPropsFor, propItem, smallPropsFor } from './roomProps';
import { spotsOf, visitorSpots } from './roomUse';
import { BINS, CD_COLS, CD_ROWS, CLOCKS, FAN_DX, PAWN_AT, SCREENS, SLEEVES, STRAPS, WATCH_AT, applianceShop, pawnShop, recordShop, watchShop } from './rooms/counterShops';
import { ROOM_REFS, roomOfSign, soundOf, type RoomKind, type RoomRef } from './venues';
import { roomPlan, type Item, type Mover, type Part, type RoomPlan, type Stand } from './venueRooms';

type Key = 'shop/watch' | 'shop/records' | 'shop/appliance' | 'shop/pawn';
const MINE: Record<Key, { kind: RoomKind; v: string; make: () => Rm }> = {
  'shop/watch': { kind: 'shop', v: 'watch', make: watchShop }, 'shop/records': { kind: 'shop', v: 'records', make: recordShop },
  'shop/appliance': { kind: 'shop', v: 'appliance', make: applianceShop }, 'shop/pawn': { kind: 'shop', v: 'pawn', make: pawnShop },
};
const KEYS = Object.keys(MINE) as Key[];
/** 照 roomPlan 的最后两步：右墙上的门、要的话一盏顶灯，拼成一份图纸 */
function planFrom(r: Rm, kind: RoomKind, v: string): RoomPlan {
  if (r.walls === 'all') r.right('door', r.door, 1.1, 1.1, 2.2, '#8a6442', {}, 0.1); if (r.lamp) r.ceil('overhead light', [bx(0, r.h - 0.08, 0.6, 1.6, 0.06, 0.5, '#ffe9b8', { glow: true })]);
  return { kind, v, w: r.w, d: r.d, h: r.h, wall: r.wall, floor: r.floor, door: r.door, items: r.items, stand: r.stand, extras: r.extras, light: r.light, movers: r.movers, walls: r.walls };
}
/* 每间只搭一次：玩家站位、能用的点都按图纸对象记着，同一份才不重算 */
const BUILT = new Map<Key, RoomPlan>();
const planOf = (k: Key): RoomPlan => { let p = BUILT.get(k); if (!p) { const m = MINE[k]; p = planFrom(m.make(), m.kind, m.v); BUILT.set(k, p); } return p; };
const named = (p: RoomPlan, n: string, layer?: Item['layer']) => p.items.filter((it) => it.n === n && (!layer || it.layer === layer));
const count = (p: RoomPlan, n: string, layer?: Item['layer']) => named(p, n, layer).length;
const stdSig = (p: RoomPlan) => [...new Set(p.items.filter((it) => it.layer === 'std').map((it) => it.n))].sort().join('|');
const partsOf = (p: RoomPlan) => p.items.reduce((n, it) => n + it.parts.length, 0);
const footOfName = (p: RoomPlan, n: string): Foot4 => { const it = named(p, n, 'std')[0]; assert.ok(it, `${p.kind}/${p.v} 里没有${n}`); return itemFoot(it); };
const mid = (f: Foot4): [number, number] => [(f[0] + f[2]) / 2, (f[1] + f[3]) / 2];
const gap = (x: number, z: number, f: Foot4) => Math.hypot(Math.max(f[0] - x, 0, x - f[2]), Math.max(f[1] - z, 0, z - f[3]));
/** 站在 (x, z)、朝 ry 的人，是不是面朝 (tx, tz)：朝向和连线的夹角不到 deg 度 */
const facing = (s: Stand, tx: number, tz: number, deg = 25) => { const dx = tx - s.x, dz = tz - s.z, L = Math.hypot(dx, dz), ry = s.ry || 0; return (Math.sin(ry) * dx + Math.cos(ry) * dz) / L > Math.cos((deg * P) / 180); };
const guests = (p: RoomPlan) => [...p.stand, ...p.extras].filter((s) => !s.staff);
const top = (parts: Part[]) => Math.max(...parts.map((x) => partBox(x)[4]));
/** 从 a 到 b 的一条线（每 5 厘米一个点）有没有穿过这块占地 */
const crosses = (a: [number, number], b: [number, number], f: Foot4) => { const n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 0.05); for (let i = 0; i <= n; i++) if (gap(a[0] + ((b[0] - a[0]) * i) / n, a[1] + ((b[1] - a[1]) * i) / n, f) === 0) return true; return false; };
/** 一样会动的东西在原地转的时候，零件离转轴最远多远（在地上量） */
const reach = (m: Mover) => Math.max(...m.parts.map((x) => { const b = partBox(x); return Math.max(Math.hypot(b[0], b[2]), Math.hypot(b[0], b[5]), Math.hypot(b[3], b[2]), Math.hypot(b[3], b[5])); }));

test('四间都搭得出来，每次搭出来一模一样；大小、门、墙色、地色照规格', () => {
  for (const k of KEYS) { const m = MINE[k]; assert.equal(fingerprint(planFrom(m.make(), m.kind, m.v)), fingerprint(planOf(k)), k + ' 两次搭出来不一样'); assert.equal(m.make().own, true, k + '：自己把背景人排好了（own），不走 EXTRA'); }
  const size = (k: Key) => { const p = planOf(k); return [p.w, p.d, p.h, p.door, p.walls]; };
  assert.deepEqual(size('shop/watch'), [11, 8, 3.4, 2, 'all']); assert.deepEqual(size('shop/records'), [11, 8, 3.6, 2, 'all']); assert.deepEqual(size('shop/appliance'), [12, 8, 3.6, 2, 'all']); assert.deepEqual(size('shop/pawn'), [10, 8, 3.8, 2, 'all']);
  assert.deepEqual([planOf('shop/watch').wall, planOf('shop/watch').floor], ['#ece6da', '#7d6b5a'], '钟表眼镜：米色墙、深木地板');
  assert.deepEqual([planOf('shop/records').wall, planOf('shop/records').floor], ['#3f3a4d', '#7a5c44'], '唱片店：深灰紫的墙、木地板');
  assert.deepEqual([planOf('shop/appliance').wall, planOf('shop/appliance').floor], ['#eef1f4', '#cfd4d8'], '电器行：浅灰白的墙、磨光的地砖');
  assert.deepEqual([planOf('shop/pawn').wall, planOf('shop/pawn').floor], ['#e6d8bf', '#5d4a3a'], '大押：旧米色的墙、深色的旧木地板');
  for (const k of KEYS) assert.equal(count(planOf(k), 'overhead light'), 1, k + ' 一盏普通顶灯');
});

test('守规矩：原样和左右对调都不穿模、不闪、人站得对；大小、件数、零件在限度里；会动的东西照规格；门口 1 米里没有占地的东西', () => {
  const movers: Record<Key, number> = { 'shop/watch': 1, 'shop/records': 1, 'shop/appliance': 2, 'shop/pawn': 0 };
  for (const k of KEYS) {
    const p = planOf(k);
    assert.deepEqual(faults(p), [], k); assert.deepEqual(faults(mirrorPlan(p), { doorLeft: true }), [], k + '（左右对调）');
    assert.ok(p.w >= 8 && p.w <= 17 && p.d >= 6.5 && p.d <= 10.5 && p.h >= 3 && p.h <= 7, k + ' 的大小');
    assert.ok(p.items.length >= 8, k + ' 摆设太少'); assert.ok(partsOf(p) <= 900 - 26, `${k} 零件 ${partsOf(p)}，装扮还要再加 26 个`);
    assert.equal(p.movers.length, movers[k], k + ' 会动的东西'); assert.ok(p.movers.reduce((n, m) => n + m.parts.length * (m.n || 1), 0) <= 90, k);
    /* 装扮要混墙色和地板色：颜色得是 #rrggbb，混出来六个墙色、五个地板色各不相同 */
    assert.match(p.wall, /^#[0-9a-f]{6}$/i); assert.match(p.floor, /^#[0-9a-f]{6}$/i);
    assert.equal(new Set(WALL_TINTS.map((t) => tint(p.wall, t, WALL_MIX))).size, 6, k); assert.equal(new Set(FLOOR_TINTS.map((t) => tint(p.floor, t, FLOOR_MIX))).size, 5, k);
    /* 不是左右对称的：对调出来是另一个样子，装扮的“对调”才算数 */
    assert.notEqual(fingerprint(mirrorPlan(p), { colours: false }), fingerprint(p, { colours: false }), k + ' 对调以后和原来一样');
    for (const it of p.items.filter((x) => x.layer === 'std')) { const f = itemFoot(it); assert.ok(!(f[2] > p.w / 2 - 1 && f[1] < p.door + 1 && f[3] > p.door - 1), `${k}:${it.n} 在门口 1 米里`); }
  }
});

test('人：上班的正好两个、排在最前面；客人至少四个，背景人有', () => {
  for (const k of KEYS) {
    const p = planOf(k);
    assert.equal(p.stand.filter((s) => s.staff).length, 2, k + ' 上班的'); assert.ok(p.stand[0].staff && p.stand[1].staff, k + '：上班的两个位置排在最前面（行当表的顺序：店员、店老板）');
    assert.ok(p.stand.length - 2 >= 4, k + ' 客人的位置'); assert.ok(p.extras.length >= 1, k + ' 背景人');
  }
});

test('钟表眼镜：挂钟墙上十个大小不一的钟；两个钟表柜台各六块表；修表师傅坐在修表台后面面朝客人；落地钟的钟摆在小窗前摆；坐在验光仪上的人正对着四米多外的视力表，中间没有东西挡着', () => {
  const p = planOf('shop/watch'), X = p.w / 2, Z = p.d / 2;
  for (const [n, layer, min] of [['watch counter', 'std', 2], ['wall clock display', 'wall', 1], ['eyeglass rack', 'std', 1], ['eye exam machine', 'std', 1], ['eye chart lightbox', 'wall', 1], ['watch repair bench', 'std', 1], ['floor clock', 'std', 1], ['try-on mirror', 'wall', 1], ['waiting chair', 'std', 1]] as [string, Item['layer'], number][])
    assert.ok(count(p, n, layer) >= min, `钟表眼镜的${n}(${layer}）不到 ${min} 件`);
  assert.equal(count(p, 'watch counter'), 2);
  /* 原来进去是五个档口的电子市场：那几样家具一件都不许留 */
  for (const n of ['counter', 'island case', 'repair bench', 'cardboard box', 'small cart', 'store shelf', 'checkout counter', 'freezer case']) assert.equal(count(p, n), 0, '钟表眼镜里不该有' + n);
  /* 挂钟墙：贴后墙，十个钟（钟面是圆盘），至少三种大小，最低的也在柜台上面看得见的地方 */
  const wall = named(p, 'wall clock display')[0], faces = wall.parts.filter((x) => x.g === 'cyl' && x.c === '#fdf8ec');
  assert.equal(CLOCKS.length, 10); assert.equal(faces.length, 10, '十个钟面'); assert.ok(new Set(CLOCKS.map((c) => c[2])).size >= 3, '钟有大有小');
  for (const x of wall.parts) { const b = partBox(x); assert.ok(b[2] < -Z + 0.2, '挂钟墙贴着后墙'); assert.ok(b[1] >= 1.7, '挂钟墙挂得太低，会被柜台挡住'); }
  /* 钟表柜台：上半截是亮着灯的玻璃柜，正面一排六块表（表带的三种颜色都有），台面上还有三块 */
  for (const it of named(p, 'watch counter')) {
    assert.ok(it.parts.some((x) => x.glow), '柜台的玻璃柜要亮着'); const straps = it.parts.filter((x) => x.g === 'box' && STRAPS.includes(x.c));
    assert.equal(straps.length, 9, '柜台里的表：正面六块、台面上三块'); assert.deepEqual([...new Set(straps.map((x) => x.c))].sort(), [...STRAPS].sort());
  }
  /* 修表台：亮着的台灯、立着的放大镜；修表师傅（上班的第一位）坐在台子后面的圆凳上、面朝客人，一个拎着袋子的客人在台子前面等 */
  const bench = named(p, 'watch repair bench')[0], bf = itemFoot(bench), [fixer, optician] = p.stand;
  assert.ok(bench.parts.some((x) => x.glow && x.c === '#fff3c4'), '修表台的台灯要亮着'); assert.ok(bench.parts.some((x) => x.c === '#d6ecef'), '修表台上要有放大镜');
  assert.ok(fixer.staff && fixer.a === 'Sitting' && fixer.on && (fixer.ry || 0) === 0 && gap(fixer.x, fixer.z, bf) < 0.3 && fixer.z < mid(bf)[1], '修表师傅坐在修表台后面、面朝客人');
  assert.ok(guests(p).some((s) => s.hold === 'bag' && s.z > bf[3] && gap(s.x, s.z, bf) < 0.7 && facing(s, ...mid(bf), 10)), '要有一个客人在修表台前等');
  /* 落地钟：靠后墙；钟摆是来回摆的会动的东西，只左右动、幅度很小，挂在钟身那扇深色小窗的前面，摆锤落在小窗的高度里 */
  const clock = named(p, 'floor clock')[0], cf = itemFoot(clock), win = clock.parts.find((x) => x.c === '#2a1a10'); assert.ok(win, '落地钟没有小窗'); const wb = partBox(win);
  assert.ok(cf[1] < -Z + 0.05, '落地钟靠后墙'); assert.ok(top(clock.parts) >= 2, '落地钟要一人多高');
  const pend = p.movers[0]; assert.equal(pend.mode, 'swing'); assert.ok(pend.a[1] === pend.b[1] && pend.a[2] === pend.b[2] && pend.a[0] !== pend.b[0] && Math.abs(pend.a[0] - pend.b[0]) <= 0.2, '钟摆只左右摆、幅度小');
  for (const x of [pend.a[0], pend.b[0]]) assert.ok(x > cf[0] && x < cf[2], '钟摆在钟身里'); assert.ok(pend.a[2] - 0.02 >= wb[5] - 1e-9, '钟摆在小窗前面');
  const bob = pend.a[1] - 0.66; assert.ok(bob > wb[1] && bob < wb[4], '摆锤在小窗的高度里');
  /* 验光仪和视力表：坐在验光仪上的客人面朝亮着的视力表，隔着四到五米半；视线上没有别的占地家具；验光师（上班的第二位）站在旁边面朝他 */
  const ph = named(p, 'eye exam machine')[0], pf = itemFoot(ph), chart = named(p, 'eye chart lightbox')[0], cx = WATCH_AT.chartX;
  assert.ok(chart.parts.some((x) => x.glow), '视力表灯箱要亮着'); const marks = chart.parts.filter((x) => x.g === 'box' && x.s[2] === 0.02);
  assert.equal(marks.length, 21, '视力表六行，一行比一行多一个'); assert.equal(new Set(marks.map((x) => x.s[0])).size, 6, '视力表一行比一行小');
  const patient = p.stand.find((s) => !s.staff && s.a === 'Sitting' && gap(s.x, s.z, pf) === 0); assert.ok(patient, '要有一个客人坐在验光仪上');
  assert.ok(facing(patient, cx, -Z, 10), '坐在验光仪上的人面朝视力表'); const far = Math.hypot(cx - patient.x, -Z - patient.z); assert.ok(far >= 4 && far <= 5.5, '离视力表 ' + far.toFixed(2) + ' 米');
  for (const it of p.items.filter((x) => x.layer === 'std' && x !== ph)) assert.ok(!crosses([patient.x, patient.z], [cx, -Z + 0.1], itemFoot(it)), it.n + ' 挡在验光仪和视力表中间');
  assert.ok(optician.staff && !optician.on && gap(optician.x, optician.z, pf) < 0.6 && facing(optician, patient.x, patient.z, 40), '验光师站在验光仪旁边面朝客人');
  /* 眼镜架：背靠右墙，五层二十副眼镜（每副两片镜框）；两个客人在柜台前看表 */
  const rack = named(p, 'eyeglass rack')[0]; assert.ok(itemFoot(rack)[2] > X - 0.01, '眼镜架背靠右墙'); assert.equal(rack.parts.filter((x) => x.g === 'sph').length, 40, '二十副眼镜');
  const cases = named(p, 'watch counter').map(itemFoot); assert.ok(guests(p).filter((s) => cases.some((f) => s.z > f[3] && gap(s.x, s.z, f) < 0.7 && facing(s, mid(f)[0], mid(f)[1], 40))).length >= 2, '两个客人在柜台前看表');
});

test('唱片 · 旧书：CD 墙上一百零八张 CD；四个唱片箱各十四张唱片；试听台上的唱盘每分钟三十三转；三个客人翻唱片、一个在试听；两箱旧书、四张海报', () => {
  const p = planOf('shop/records'), X = p.w / 2, Z = p.d / 2;
  for (const [n, layer, min] of [['record crate', 'std', 3], ['CD wall', 'std', 1], ['listening station', 'std', 1], ['used book crate', 'std', 2], ['poster wall', 'wall', 1], ['checkout counter', 'std', 1], ['bench', 'std', 1]] as [string, Item['layer'], number][])
    assert.ok(count(p, n, layer) >= min, `唱片店的${n}(${layer}）不到 ${min} 件`);
  assert.equal(count(p, 'record crate'), 4); assert.equal(count(p, 'used book crate'), 2);
  /* 原来进去是电子市场或者阅览室：那几样家具一件都不许留 */
  for (const n of ['counter', 'island case', 'repair bench', 'bookshelf', 'reading table', 'store shelf', 'freezer case']) assert.equal(count(p, n), 0, '唱片店里不该有' + n);
  /* CD 墙：背靠后墙，六排十八张封面朝外的 CD，颜色至少八种 */
  const wall = named(p, 'CD wall')[0], covers = wall.parts.filter((x) => x.g === 'box' && x.s[0] === 0.15 && x.s[1] === 0.14);
  assert.ok(itemFoot(wall)[1] < -Z + 0.01, 'CD 墙背靠后墙'); assert.equal(covers.length, CD_COLS * CD_ROWS); assert.equal(CD_COLS * CD_ROWS, 108); assert.ok(new Set(covers.map((x) => x.c)).size >= 8, 'CD 的颜色');
  /* 唱片箱：每个两列、各七张竖着往后靠的唱片，唱片的上沿露出箱沿；四个拼成一个岛，前两个面朝门口这边、后两个面朝后墙 */
  for (const it of named(p, 'record crate')) {
    const recs = it.parts.filter((x) => x.g === 'box' && !!x.rx && SLEEVES.includes(x.c)); assert.equal(recs.length, 14, '一个唱片箱十四张唱片');
    const lip = Math.max(...it.parts.filter((x) => !x.rx).map((x) => partBox(x)[4])); assert.ok(recs.every((x) => partBox(x)[4] > lip - 0.05), '唱片的上沿要从箱子里露出来');
  }
  assert.deepEqual(BINS.map((b) => b[2]).sort(), [0, 0, P, P]);
  /* 三个翻唱片的客人：各自站在一个唱片箱前、面朝它 */
  const bins = named(p, 'record crate').map(itemFoot);
  assert.ok(p.stand.filter((s) => !s.staff && bins.some((f) => gap(s.x, s.z, f) < 0.6 && facing(s, ...mid(f), 30))).length >= 3, '三个客人在翻唱片');
  /* 试听台：唱盘的转盘是自己转的会动的东西（每分钟三十三转左右），转轴在试听台上、唱机底座的高度；一个客人站在试听台前面朝它 */
  const desk = footOfName(p, 'listening station'), disc = p.movers[0];
  assert.ok(disc.spin !== undefined && disc.spin >= 3 && disc.spin <= 4, '唱盘每分钟三十三转（弧度每秒 3.5 左右）'); assert.deepEqual(disc.a, disc.b, '唱盘原地转');
  assert.equal(gap(disc.a[0], disc.a[2], desk), 0, '唱盘在试听台上'); assert.ok(disc.a[1] > 0.8 && disc.a[1] < 1.0, '唱盘在台面上的唱机里'); assert.ok(reach(disc) <= 0.25, '唱盘不大');
  assert.ok(p.stand.some((s) => !s.staff && gap(s.x, s.z, desk) < 0.9 && facing(s, ...mid(desk), 30)), '要有一个客人在试听');
  /* 上班的：店员抱着一箱 CD 在 CD 墙前补货；老板站在收银台和右墙之间 */
  const [clerk, boss] = p.stand, till = footOfName(p, 'checkout counter');
  assert.ok(clerk.hold === 'box' && gap(clerk.x, clerk.z, itemFoot(wall)) < 0.6 && facing(clerk, clerk.x, -Z, 5), '店员在 CD 墙前补货');
  assert.ok(boss.x > till[2] && gap(boss.x, boss.z, till) < 0.7 && facing(boss, ...mid(till), 10), '老板在收银台后面');
  /* 旧书箱：每箱七本竖着的旧书，大半本冒出箱沿；海报墙：后墙上四张颜色不同的海报 */
  for (const it of named(p, 'used book crate')) { const [crate, ...books] = it.parts; assert.equal(books.length, 7); assert.ok(books.filter((b) => partBox(b)[4] > partBox(crate)[4]).length >= 4, '旧书要冒出箱沿'); assert.ok(itemFoot(it)[0] < -X + 0.05, '旧书箱靠左墙'); }
  const posters = named(p, 'poster wall')[0].parts.filter((x) => x.g === 'box' && x.s[0] === 0.85 && x.s[1] === 1.15);
  assert.equal(posters.length, 4); assert.equal(new Set(posters.map((x) => x.c)).size, 4); for (const x of named(p, 'poster wall')[0].parts) assert.ok(partBox(x)[2] < -Z + 0.1, '海报贴在后墙上');
  /* 长凳上坐着一个翻旧书的 */
  const bench = footOfName(p, 'bench'); assert.ok(p.extras.some((s) => s.a === 'Sitting' && gap(s.x, s.z, bench) === 0), '长凳上坐着一个人');
});

test('电器 · 相机：电视墙六块亮着的屏；相机柜台上三台相机；小家电架上电饭煲和水壶；墙上空调样机；风扇展台上两暴风雪扇在转台上原地转；沙发上的客人看着电视', () => {
  const p = planOf('shop/appliance'), X = p.w / 2, Z = p.d / 2;
  for (const [n, layer, min] of [['TV wall', 'std', 1], ['camera counter', 'std', 1], ['small appliance shelf', 'std', 1], ['fan display', 'std', 1], ['air conditioner demo unit', 'wall', 1], ['Sofa', 'std', 1], ['promo lightbox', 'wall', 1]] as [string, Item['layer'], number][])
    assert.ok(count(p, n, layer) >= min, `电器行的${n}(${layer}）不到 ${min} 件`);
  /* 原来进去是五个档口的电子市场：那几样家具一件都不许留 */
  for (const n of ['counter', 'island case', 'repair bench', 'cardboard box', 'small cart', 'store shelf', 'checkout counter', 'freezer case']) assert.equal(count(p, n), 0, '电器行里不该有' + n);
  /* 电视墙：背靠后墙，六块亮着的屏，画面颜色各不相同 */
  const tv = named(p, 'TV wall')[0], screens = tv.parts.filter((x) => x.glow && x.s[0] === 1.46 && x.s[1] === 0.8);
  assert.ok(itemFoot(tv)[1] < -Z + 0.01, '电视墙背靠后墙'); assert.equal(screens.length, 6, '六块屏'); assert.deepEqual([...new Set(screens.map((x) => x.c))].sort(), [...SCREENS].sort());
  /* 相机柜台：亮着的玻璃柜，台面上三台相机（黑机身、往前伸出的镜头），正面一排镜头 */
  const cam = named(p, 'camera counter')[0]; assert.ok(cam.parts.some((x) => x.glow), '相机柜台的玻璃柜要亮着');
  assert.equal(cam.parts.filter((x) => x.g === 'box' && x.s[0] === 0.16 && x.s[1] === 0.1).length, 3, '三台相机'); assert.ok(cam.parts.filter((x) => x.g === 'cyl' && x.rx === P / 2).length >= 3, '相机的镜头往前伸');
  /* 小家电架：背靠左墙，三个电饭煲、四个水壶 */
  const rack = named(p, 'small appliance shelf')[0]; assert.ok(itemFoot(rack)[0] < -X + 0.05, '小家电架背靠左墙');
  assert.equal(rack.parts.filter((x) => x.g === 'cyl' && x.s[0] === 0.15).length, 3, '三个电饭煲'); assert.equal(rack.parts.filter((x) => x.g === 'cyl' && x.s[0] === 0.09).length, 4, '四个水壶');
  /* 空调样机：挂在左墙高处，人碰不到 */
  for (const it of named(p, 'air conditioner demo unit')) for (const x of it.parts) { const b = partBox(x); assert.ok(b[0] < -X + 0.25 && b[1] >= 2, '空调样机挂在左墙高处'); }
  /* 风扇展台：两暴风雪扇，各在台上的一个转台上原地转（两台转的方向相反），转起来扫过的圈不出展台 */
  const stage = named(p, 'fan display')[0], sf = itemFoot(stage), turntables = stage.parts.filter((x) => x.g === 'cyl' && x.c === '#b8bec6');
  assert.equal(p.movers.length, 2); assert.equal(FAN_DX.length, 2); assert.ok(p.movers[0].spin! * p.movers[1].spin! < 0, '两台反着转');
  for (const m of p.movers) {
    assert.ok(m.spin && Math.abs(m.spin) < 1.5, '风扇在转台上慢慢转'); assert.deepEqual(m.a, m.b, '原地转'); assert.ok(m.parts.length >= 5, '一暴风雪扇的零件');
    const r = reach(m); assert.ok(m.a[0] - r >= sf[0] && m.a[0] + r <= sf[2] && m.a[2] - r >= sf[1] && m.a[2] + r <= sf[3], '风扇转起来扫过的圈出了展台');
    assert.ok(turntables.some((t) => Math.hypot(t.p[0] - m.a[0], t.p[2] - m.a[2]) < 1e-6 && Math.abs(partBox(t)[4] - m.a[1]) < 1e-6), '风扇立在转台上'); assert.ok(top(m.parts) + m.a[1] > 1.1, '落地扇有一人腰高以上');
  }
  /* 上班的：店员在相机柜台后面拿着相机给人看，老板站在风扇展台边面朝它；一个客人在柜台前、一个看风扇、一个在小家电架前、一个坐在沙发上面朝电视墙 */
  const cf = itemFoot(cam), [clerk, boss] = p.stand;
  assert.ok(clerk.hold === 'phone' && clerk.z < cf[1] && gap(clerk.x, clerk.z, cf) < 0.5 && (clerk.ry || 0) === 0, '店员在相机柜台后面拿着相机'); assert.ok(gap(boss.x, boss.z, sf) < 0.7 && facing(boss, ...mid(sf), 10), '老板在风扇展台边');
  assert.ok(guests(p).some((s) => s.z > cf[3] && gap(s.x, s.z, cf) < 0.6 && facing(s, ...mid(cf), 10)), '有人在柜台前看相机'); assert.ok(guests(p).some((s) => gap(s.x, s.z, sf) < 1.1 && facing(s, ...mid(sf), 10)), '有人在看风扇');
  assert.ok(guests(p).some((s) => gap(s.x, s.z, itemFoot(rack)) < 0.6 && facing(s, -X, s.z, 5)), '有人在小家电架前挑');
  const sofa = footOfName(p, 'Sofa'), tvf = itemFoot(tv), watcher = guests(p).find((s) => s.a === 'Sitting' && gap(s.x, s.z, sofa) === 0);
  assert.ok(watcher && facing(watcher, watcher.x, tvf[3], 5) && watcher.x > tvf[0] && watcher.x < tvf[2], '沙发上坐着一个人，面朝电视墙');
});

test('大押：一米六高的柜台，上面一排铁栏、留一个小窗口；朝奉站在垫台上隔着窗口收东西；当品架、保险柜、账本柜都在柜台后面；进门的遮羞板挡住门口望向柜台的那一眼', () => {
  const p = planOf('shop/pawn'), X = p.w / 2, Z = p.d / 2;
  for (const n of ['privacy screen', 'high counter', 'safe', 'pawned goods shelf', 'ledger cabinet', 'step platform', 'bench']) assert.equal(count(p, n, 'std'), 1, '大押的' + n);
  assert.equal(count(p, 'notice sign', 'wall'), 1); assert.equal(count(p, 'pendant light', 'ceil'), 1);
  /* 原来进去是银行：柜台、取款机、取号机、填单台、理财台、等候椅一件都不许留 */
  for (const n of ['counter', 'ATM', 'queue ticket machine', 'form desk', 'advisor desk', 'waiting chair']) assert.equal(count(p, n), 0, '大押里不该有' + n);
  /* 高柜台：台面一米五到一米六五；台面上三十根以上的铁栏杆，顶到两米五；窗口那一截（窗口中心左右 0.3 米）两米以下没有栏杆，窗口前伸出一块小台子 */
  const ctr = named(p, 'high counter')[0], cf = itemFoot(ctr), wx = PAWN_AT.counter[0] + PAWN_AT.WINDOW_DX, body = ctr.parts.filter((x) => x.g === 'box' && partBox(x)[1] < 0.01);
  const deskTop = Math.max(...ctr.parts.filter((x) => x.g === 'box' && partBox(x)[1] < 1.55).map((x) => partBox(x)[4])); assert.ok(deskTop >= 1.5 && deskTop <= 1.65, '柜台的台面 ' + deskTop);
  assert.ok(body.length >= 1 && cf[0] < -X + 0.05, '柜台从左墙拉过来'); assert.ok(cf[2] < X - 2.5, '柜台右头留出走道');
  const bars = ctr.parts.filter((x) => x.g === 'cyl' && x.c === '#2b2f36'); assert.ok(bars.length >= 30, '铁栏杆 ' + bars.length); assert.ok(bars.every((x) => partBox(x)[4] >= 2.5), '铁栏杆顶到两米五');
  const ledge = ctr.parts.find((x) => x.g === 'box' && partBox(x)[5] > cf[3] - 1e-9); assert.ok(ledge, '窗口前要有一块小台子'); assert.ok(Math.abs(ledge.p[0] - wx) < 1e-9, '小台子正对窗口');
  for (const x of bars) { const b = partBox(x); if (Math.abs((b[0] + b[3]) / 2 - wx) < 0.3) assert.ok(b[1] >= 2.0, '窗口那一截两米以下不能有栏杆'); }
  /* 朝奉（上班的第一位）站在垫台上、正对窗口、面朝客人；伙计（第二位）也在垫台上；垫台在柜台后面 */
  const deck = named(p, 'step platform')[0], df = itemFoot(deck), deckTop = top(deck.parts), [boss, clerk] = p.stand;
  assert.equal(deckTop, PAWN_AT.deckH); assert.ok(df[3] <= cf[1] + 1e-9, '垫台在柜台后面');
  for (const s of [boss, clerk]) assert.ok(s.on && s.y === deckTop && gap(s.x, s.z, df) === 0, '上班的两位都站在垫台上');
  assert.ok(Math.abs(boss.x - wx) < 0.3 && (boss.ry || 0) === 0, '朝奉正对窗口、面朝客人');
  /* 窗口前一个客人拎着东西递进去，正对窗口、面朝柜台；长凳上坐着一个等的 */
  assert.ok(p.stand.some((s) => !s.staff && s.hold === 'bag' && Math.abs(s.x - wx) < 0.3 && s.z > cf[3] && gap(s.x, s.z, cf) < 0.6 && facing(s, wx, cf[1], 10)), '窗口前一个客人在递东西');
  const bench = footOfName(p, 'bench'); assert.ok(p.stand.some((s) => !s.staff && s.a === 'Sitting' && gap(s.x, s.z, bench) === 0), '长凳上坐着一个等的');
  /* 当品架、保险柜靠后墙，账本柜靠左墙，都在柜台后面（客人够不着）；当品架上有一台相机、红签的当品包 */
  for (const n of ['pawned goods shelf', 'safe']) { const f = footOfName(p, n); assert.ok(f[1] < -Z + 0.05 && f[3] < cf[1], n + ' 靠后墙、在柜台后面'); }
  const led = footOfName(p, 'ledger cabinet'); assert.ok(led[0] < -X + 0.05 && led[3] < cf[1], '账本柜靠左墙、在柜台后面');
  const shelf = named(p, 'pawned goods shelf')[0]; assert.ok(shelf.parts.some((x) => x.g === 'cyl' && x.rx === P / 2), '当品架上有一台相机'); assert.ok(shelf.parts.filter((x) => x.c === '#c62828').length >= 2, '当品包挂着红签');
  /* 遮羞板：两米二以上，竖在门和柜台之间、侧对着镜头（顺着进深长、横着很薄），从门口任何一点望向窗口、柜台两头的线都被它挡住 */
  const scr = named(p, 'privacy screen')[0], sc = itemFoot(scr); assert.ok(top(scr.parts) >= 2.2, '遮羞板要高过人头'); assert.ok(sc[3] - sc[1] > 4 * (sc[2] - sc[0]), '遮羞板侧对着镜头');
  for (const dz of [-0.5, 0, 0.5]) for (const to of [[wx, cf[3]], [cf[0] + 0.1, cf[3]], [cf[2] - 0.05, cf[3]]] as [number, number][])
    assert.ok(crosses([X - 0.05, p.door + dz], to, sc), `从门口 (${dz}) 望向 (${to}) 没被遮羞板挡住`);
});

test('一间一个样子：占地家具的名字和全城别的每一间都不一样，四间之间也不一样；摆法也不同；和原来那几间（电子市场、阅览室、银行）最多共用一样家具', () => {
  const sigs = KEYS.map((k) => stdSig(planOf(k))), shapes = KEYS.map((k) => shapeOf(planOf(k)));
  assert.equal(new Set(sigs).size, 4); assert.equal(new Set(shapes).size, 4);
  for (const r of ROOM_REFS) { if ((KEYS as string[]).includes(refKey(r))) continue; const p = roomPlan(r, 0), s = stdSig(p);
    assert.ok(!sigs.includes(s), `${refKey(r)} 摆的家具名字和 M17 的一间一模一样：${s}`); assert.ok(!shapes.includes(shapeOf(p)), `${refKey(r)} 的摆法和 M17 的一间一样`); }
  for (const [k, old] of [['shop/watch', { kind: 'market' }], ['shop/records', { kind: 'market' }], ['shop/records', { kind: 'library' }], ['shop/appliance', { kind: 'market' }], ['shop/pawn', { kind: 'bank' }]] as [Key, RoomRef][]) {
    const was = new Set(roomPlan(old, 0).items.filter((it) => it.layer === 'std').map((it) => it.n)), now = stdSig(planOf(k)).split('|');
    assert.ok(now.filter((n) => was.has(n)).length <= 1, `${k} 和原来那间 ${refKey(old)} 还有好几样一样的家具：${now.filter((n) => was.has(n))}`);
  }
});

test('装扮的空位和玩家的站位：贴墙、地面都找得到；合适的每件摆设放上去都守规矩；玩家有六个站位，第 0 个在门这一侧的前排；每间都有一个坐得上去的“坐一会儿”', () => {
  const seat: Record<Key, string> = { 'shop/watch': 'waiting chair', 'shop/records': 'bench', 'shop/appliance': 'Sofa', 'shop/pawn': 'bench' };
  for (const k of KEYS) {
    const p = planOf(k), bigs = [...bigPropsFor(p.kind), ...SIGN_PROPS], smalls = smallPropsFor(p.kind), ws = wallSpots(p), fs = floorSpots(p);
    assert.ok(ws.length >= 1, k + ' 找不到贴墙的空位'); assert.ok(fs.length >= 4, `${k} 的地面空位只有 ${fs.length} 个`);
    for (const s of ws.slice(0, 4)) for (const prop of bigs) { const it = propItem(prop, s.x, s.z, s.ry); assert.deepEqual(faults({ ...p, items: [...p.items, it] }, { only: [it] }), [], `${k}:${prop.name} 摆在 (${s.x}, ${s.z})`); }
    for (const s of fs.slice(0, 4)) for (const prop of smalls) { const it = propItem(prop, s.x, s.z, s.ry); assert.deepEqual(faults({ ...p, items: [...p.items, it] }, { only: [it] }), [], `${k}:${prop.name} 摆在 (${s.x}, ${s.z})`); }
    /* 门里面的地垫：贴着右墙里面一点（roomDress 的 matSpot），六种都守规矩 */
    for (const mat of DOOR_MATS) { const it = propItem(mat, p.w / 2 - 0.6, p.door, P / 2); assert.deepEqual(faults({ ...p, items: [...p.items, it] }, { only: [it] }), [], `${k}:${mat.name}`); }
    const vs = visitorSpots(p), m = mirrorPlan(p), vm = visitorSpots(m);
    assert.equal(vs.length, 6, k + ' 的玩家站位'); assert.ok(vs[0][0] > 0 && vs[0][1] > 0, `${k} 的第 0 个站位 (${vs[0]}) 不在门这一侧的前排`);
    assert.equal(vm.length, 6, k + ' 对调以后的玩家站位'); assert.ok(vm[0][0] < 0 && vm[0][1] > 0, `${k} 对调以后第 0 个站位 (${vm[0]}) 不在左边的前排`);
    const sp = spotsOf(p); assert.ok(sp.length >= 1 && sp.length <= 6 && spotsOf(m).length <= 6, k + ' 能用的点 ' + sp.length);
    assert.ok(sp.some((s) => s.thing.n === seat[k] && s.thing.label === 'Sit a while' && !!s.seat), `${k} 的${seat[k]}排不上“坐一会儿”`);
  }
});

test('这几种店都只挂招牌、没有挂场所的门：不用往门上的招牌表里加行，接线只改街上的招牌规则', () => {
  const re = /Watch|Clock|Timepiece|Optical|Records|Appliance|Camera|Pawn/; let signs = 0;
  for (const make of Object.values(LAYOUTS)) for (const b of make().blds) if (b.sign && re.test(b.sign)) { assert.equal(b.place, undefined, `"${b.sign}」挂着场所 ${b.place}`); signs++; }
  assert.equal(signs, 8, '全城挂这几种招牌的楼'); /* Chinatown: Watches & Optical, Watch & Clock Shop, Appliances · Cameras; Little India: Bollywood Records & Video; Buffalo: Watch Outlet, Vinyl Records & Comics, Electronics · Appliances, Pawn Shop */
});

/* 接上以后才跑：ROOM_REFS 里有了这四间（总装的人改完 venues.ts 的招牌规则和背景声、venueRooms.ts 的分派） */
const wired = KEYS.every((k) => ROOM_REFS.some((r) => refKey(r) === k));
const WANT: [RegExp, string][] = [[/Watch|Clock|Timepiece|Optical/, 'watch'], [/Records/, 'records'], [/Appliance|Camera/, 'appliance'], [/Pawn|Pawnshop|Pawnbroker/, 'pawn']];
test('接上以后：roomPlan 搭出来的就是这四间；全城九栋挂这几种招牌的楼进去是对的屋子、顶上写招牌；别的招牌不受影响；唱片店听得到音乐', { skip: !wired }, () => {
  for (const k of KEYS) for (const seed of [0, 7]) { const m = MINE[k]; assert.equal(fingerprint(roomPlan({ kind: m.kind, v: m.v }, seed)), fingerprint(planOf(k)), `roomPlan(${k}, ${seed}) 不是这一间`); }
  for (const [sign, v] of [['Watches & Optical', 'watch'], ['Watch & Clock Shop', 'watch'], ['Watch Shop', 'watch'], ['Optical Shop', 'watch'], ['Records & Video', 'records'], ['Used Books · Records', 'records'], ['Appliances · Cameras', 'appliance'], ['Appliances', 'appliance'], ['Camera', 'appliance'], ['Pawnshop', 'pawn'], ['Pawnbroker', 'pawn']])
    assert.deepEqual(roomOfSign(sign, 12), { kind: 'shop', v }, sign);
  let n = 0;
  for (const [d, make] of Object.entries(LAYOUTS)) make().blds.forEach((b, i) => {
    const hit = b.sign ? WANT.find(([re]) => re.test(b.sign!)) : undefined; if (!hit) return;
    const v = bldInside(d, i); assert.ok(v, `${d} 的「${b.sign}"`); assert.deepEqual([v.kind, v.v, v.title], ['shop', hit[1], b.sign], `${d} 的「${b.sign}"`); n++;
  });
  assert.equal(n, 8, '挂这几种招牌的楼');
  /* 别的招牌不受影响：银行还是银行，数码城还是电子市场，独立书店还是新书台的书店，太古广场的电子楼还是它自己的那间 */
  assert.deepEqual(roomOfSign('Bank', 12), { kind: 'bank' }); assert.deepEqual(roomOfSign('Digital City', 12), { kind: 'market' }); assert.deepEqual(roomOfSign('Indie Bookstore', 12), { kind: 'library', v: 'store' }); assert.deepEqual(roomOfSign('PC & Gaming', 11), { kind: 'market', v: 'hqew' });
  assert.equal(soundOf('shop', 'records'), 'music', '唱片店放着音乐'); for (const v of ['watch', 'appliance', 'pawn']) assert.equal(soundOf('shop', v), 'quiet', 'shop/' + v + ' 是安静的店');
});

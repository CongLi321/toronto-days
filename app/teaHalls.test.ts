// 茶楼和茶餐厅重搭的两间屋子（rooms/teaHalls.ts，spec-match.md 3.5 的 M26 两行和 4.2 的 M26）：接线以前就能查。
// 查的和接线以后 venues.test.ts、roomDress.test.ts、roomUse.test.ts 对每间屋子查的是同一套（不穿模、不闪、人站的位置、装扮的空位、玩家的站位、能用的点），
// 再加这两间自己的：规格里钉的家具和件数、别的测试认的名字（点心车、面包柜、饮料柜）、推车的阿姨从车边端着蒸笼走到桌边、老街坊坐满大圆桌看报饮茶、
// 茶餐厅十个人在卡座里搭台、伙计拿着单子站在卡座边、冲奶茶的站在水吧后面、头上的吊扇在转。
// 最后两组等总装的人接上以后才跑（现在跳过）：roomPlan 给的就是这两间，市中心的茶楼、奥特莱斯的冰室茶餐厅进去是它们，背景声跟着小餐馆走。
import test from 'node:test';
import assert from 'node:assert/strict';
import { refKey, shapeOf } from './buildings';
import { LAYOUTS } from './layouts';
import { insideOfPlace } from './placeInside';
import { P, bx, type Rm } from './roomKit';
import { faults, fingerprint, gapTo, itemFoot, partBox, type Foot4 } from './roomChecks';
import { FLOOR_MIX, FLOOR_TINTS, WALL_MIX, WALL_TINTS, floorSpots, mirrorPlan, tint, wallSpots } from './roomDress';
import { PROP_LIMIT, SIGN_PROPS, bigPropsFor, propItem, smallPropsFor } from './roomProps';
import { spotsOf, visitorSpots } from './roomUse';
import { BAKERY, BAR, BOOTHS, BOOTH_SEATS, CARTS, CHAIR_DEG, CHAIR_R, DESK, DIM_TABLES, FANS, FAN_Y, LEATHER, SMALL_TABLES, WALL_X, boothSeat, chaaRoom, dimSeat, dimsumHall } from './rooms/teaHalls';
import type { Amb } from './sfx';
import * as venues from './venues';
import { ROOM_INFO, ROOM_REFS, ROOM_SOUND, roomOfSign } from './venues';
import { roomPlan, type Item, type RoomPlan, type Stand } from './venueRooms';

const MINE = { tearoom: dimsumHall, chaa: chaaRoom };
type V = keyof typeof MINE;
const VARIANTS: V[] = ['tearoom', 'chaa'];
/** 照 roomPlan 的最后两步：右墙上的门、要的话一盏顶灯，拼成一份图纸 */
function planFrom(r: Rm, v: string): RoomPlan {
  if (r.walls === 'all') r.right('door', r.door, 1.1, 1.1, 2.2, '#8a6442', {}, 0.1); if (r.lamp) r.ceil('overhead light', [bx(0, r.h - 0.08, 0.6, 1.6, 0.06, 0.5, '#ffe9b8', { glow: true })]);
  return { kind: 'eatery', v, w: r.w, d: r.d, h: r.h, wall: r.wall, floor: r.floor, door: r.door, items: r.items, stand: r.stand, extras: r.extras, light: r.light, movers: r.movers, walls: r.walls };
}
/* 每间只搭一次：玩家站位、能用的点都按图纸对象记着，同一份才不重算 */
const BUILT = new Map<V, RoomPlan>();
const planOf = (v: V): RoomPlan => { let p = BUILT.get(v); if (!p) { p = planFrom(MINE[v](), v); BUILT.set(v, p); } return p; };
const named = (p: RoomPlan, n: string, layer?: Item['layer']) => p.items.filter((it) => it.n === n && (!layer || it.layer === layer));
const count = (p: RoomPlan, n: string, layer?: Item['layer']) => named(p, n, layer).length;
const stdSig = (p: RoomPlan) => [...new Set(p.items.filter((it) => it.layer === 'std').map((it) => it.n))].sort().join('|');
const partsOf = (p: RoomPlan) => p.items.reduce((n, it) => n + it.parts.length, 0);
const footOfName = (p: RoomPlan, n: string): Foot4 => { const it = named(p, n, 'std')[0]; assert.ok(it, `eatery/${p.v} 里没有${n}`); return itemFoot(it); };
const rectGap = (a: Foot4, b: Foot4) => Math.hypot(Math.max(b[0] - a[2], 0, a[0] - b[2]), Math.max(b[1] - a[3], 0, a[1] - b[3]));
const top = (it: Item) => Math.max(...it.parts.map((x) => partBox(x)[4]));
const low = (it: Item) => Math.min(...it.parts.map((x) => partBox(x)[1]));
/** 站在 (x, z)、朝 ry 的人，是不是面朝 (tx, tz)：朝向和连线的夹角不到 25 度 */
const facing = (s: { x: number; z: number; ry?: number }, tx: number, tz: number) => { const dx = tx - s.x, dz = tz - s.z, L = Math.hypot(dx, dz), ry = s.ry || 0; return (Math.sin(ry) * dx + Math.cos(ry) * dz) / L > Math.cos((25 * P) / 180); };
/** 面朝一件家具：朝着它占地里离自己最近的那一点 */
const facingFoot = (s: { x: number; z: number; ry?: number }, f: Foot4) => facing(s, Math.max(f[0], Math.min(f[2], s.x)), Math.max(f[1], Math.min(f[3], s.z)));
const everyone = (p: RoomPlan) => [...p.stand, ...p.extras];
const seated = (p: RoomPlan) => everyone(p).filter((s) => s.a === 'Sitting');
/** 走到头的那个人：站的位置换成终点、朝向换成到了以后的朝向 */
const arrived = (s: Stand) => ({ x: s.walk![0], z: s.walk![1], ry: s.walk![2] });

test('两间都搭得出来，每次搭出来一模一样；大小、门、墙色、地色、灯照这份设计', () => {
  for (const v of VARIANTS) { assert.equal(fingerprint(planFrom(MINE[v](), v)), fingerprint(planOf(v)), v + ' 两次搭出来不一样'); assert.equal(MINE[v]().own, true, v + '：自己把背景人排好了（own），不走 EXTRA'); }
  const t = planOf('tearoom'), c = planOf('chaa');
  assert.deepEqual([t.w, t.d, t.h, t.door, t.walls], [16, 10, 4.6, 3, 'all']); assert.deepEqual([c.w, c.d, c.h, c.walls], [13, 8.4, 3.6, 'all']); assert.ok(Math.abs(c.door - 2.2) < 1e-9, '茶餐厅的门在右墙 z 2.2');
  assert.deepEqual([t.wall, t.floor, t.light], ['#efdcb4', '#7d2a26', { amb: 1.08, point: 7, tint: '#ffe2b8' }], '茶楼：米黄的墙、红地毯、暖光');
  assert.deepEqual([c.wall, c.floor, c.light.tint], ['#dfeee4', '#bdb5a6', '#fff8ec'], '茶餐厅：薄荷绿的墙、水磨石色的地、日光灯');
  for (const p of [t, c]) assert.equal(count(p, 'overhead light'), 0, p.v + ' 用自己的灯（红灯笼、日光灯），不要普通顶灯');
});

test('守规矩：原样和左右对调都不穿模、不闪、人站得对；大小、件数、零件在限度里；茶楼没有会动的东西，茶餐厅只有两台吊扇', () => {
  for (const v of VARIANTS) {
    const p = planOf(v), nm = 'eatery/' + v;
    assert.deepEqual(faults(p), [], nm); assert.deepEqual(faults(mirrorPlan(p), { doorLeft: true }), [], nm + '（左右对调）');
    assert.ok(p.w >= 8 && p.w <= 17 && p.d >= 6.5 && p.d <= 10.5 && p.h >= 3 && p.h <= 7, nm + ' 的大小');
    assert.ok(p.items.length >= 8, nm + ' 摆设太少'); assert.ok(partsOf(p) <= 900 - 26, `${nm} 零件 ${partsOf(p)}，装扮还要再加 26 个`);
    /* 装扮要混墙色和地板色：颜色得是 #rrggbb，混出来六个墙色、五个地板色各不相同 */
    assert.match(p.wall, /^#[0-9a-f]{6}$/i); assert.match(p.floor, /^#[0-9a-f]{6}$/i);
    assert.equal(new Set(WALL_TINTS.map((t) => tint(p.wall, t, WALL_MIX))).size, 6, nm); assert.equal(new Set(FLOOR_TINTS.map((t) => tint(p.floor, t, FLOOR_MIX))).size, 5, nm);
    /* 墙色、地板色没有被哪个零件用掉：装扮换色的时候不会把家具也跟着换掉 */
    for (const it of p.items) for (const x of it.parts) assert.ok(x.c !== p.wall && x.c !== p.floor, `${nm} 的${it.n}和墙或地板同色`);
    /* 不是左右对称的：对调出来是另一个样子，装扮的“对调”才算数 */
    assert.notEqual(fingerprint(mirrorPlan(p), { colours: false }), fingerprint(p, { colours: false }), nm + ' 对调以后和原来一样');
  }
  assert.equal(planOf('tearoom').movers.length, 0, '茶楼：规格写的是没有会动的东西');
  const fans = planOf('chaa').movers; assert.equal(fans.length, 2, '茶餐厅两台吊扇');
  for (const m of fans) { assert.ok(m.spin && m.spin > 0 && m.a.every((n, i) => n === m.b[i]), '吊扇原地转'); assert.equal(m.a[1], FAN_Y); assert.ok(Math.min(...m.parts.map((x) => partBox(x)[1])) + m.a[1] >= 2.5, '吊扇挂得够高'); }
  assert.deepEqual(fans.map((m) => [m.a[0], m.a[2]]), FANS);
});

test('人：上班的正好两个、排在最前面（店老板、服务员）；客人至少四个、背景人至少一个；坐着的都在座位上，不走动、不是店员', () => {
  assert.deepEqual(ROOM_INFO.eatery.roles, ['Owner', 'Server'], '行当表还是这两位：第一个位置给老板，第二个给服务员');
  for (const v of VARIANTS) {
    const p = planOf(v), nm = 'eatery/' + v;
    assert.equal(p.stand.filter((s) => s.staff).length, 2, nm + ' 上班的'); assert.ok(p.stand[0].staff && p.stand[1].staff, nm + '：上班的两个位置排在最前面');
    assert.ok(p.stand.length - 2 >= 4, nm + ' 客人的位置'); assert.ok(p.extras.length >= 1, nm + ' 背景人');
    for (const s of seated(p)) assert.ok(s.on && !s.staff && !s.walk, nm + '：坐着的人在座位上，不走动、不是店员');
  }
});

test('茶楼：两位推点心车的阿姨各从自己的车边端着蒸笼走到桌边；老街坊坐满六张大圆桌（每张三四个），个个坐在椅子上朝着桌心，几张桌上摊着报纸；有人在领位台边拿着号等位', () => {
  const p = planOf('tearoom'), carts = named(p, 'dim sum cart').map(itemFoot), tables = named(p, 'big round table');
  /* 阿姨：粉色工服、端着一摞蒸笼，起点挨着自己那辆车的车把，各是各的车；走一米半以上，走到一张桌子边、面朝它 */
  const aunties = p.stand.slice(0, 2), used = new Set<number>();
  for (const a of aunties) {
    assert.equal(a.wear, 8, '阿姨穿粉色的工服'); assert.equal(a.hold, 'box', '阿姨端着一摞蒸笼'); assert.ok(a.walk && Math.hypot(a.walk[0] - a.x, a.walk[1] - a.z) >= 1.5, '阿姨在走');
    const k = carts.findIndex((f) => gapTo(a.x, a.z, f) < 0.6 && a.x > f[2]); assert.ok(k >= 0 && !used.has(k), `(${a.x}, ${a.z}) 不在哪辆车的车把边上`); used.add(k);
    assert.ok(facingFoot(a, carts[k]), '阿姨在车边的时候朝着车');
    const end = arrived(a), t = tables.find((it) => gapTo(end.x, end.z, itemFoot(it)) < 1.0); assert.ok(t, `阿姨走到 (${end.x}, ${end.z}) 旁边没有桌子`); assert.ok(facingFoot(end, itemFoot(t)), '阿姨走到桌边要面朝桌子');
  }
  assert.deepEqual(CARTS.length, 2);
  /* 坐着的：二十一个，每张桌子三四个；坐在 dimSeat 给的椅子上，朝着桌心，不重座 */
  const ss = seated(p), all = DIM_TABLES.flatMap((_, k) => CHAIR_DEG.map((d) => ({ k, at: dimSeat(k, d) })));
  assert.equal(ss.length, 21, '二十一个饮茶的');
  for (const s of ss) { const seat = all.find(({ at: [x, z] }) => x === s.x && z === s.z); assert.ok(seat, `(${s.x}, ${s.z}) 不在哪张桌子的椅子上`); assert.equal(s.ry, seat.at[2]);
    const [cx, cz] = DIM_TABLES[seat.k]; assert.ok(Math.abs(Math.hypot(s.x - cx, s.z - cz) - CHAIR_R) < 0.02 && facing(s, cx, cz), `(${s.x}, ${s.z}) 没朝着桌心`); }
  assert.equal(new Set(ss.map((s) => s.x + ',' + s.z)).size, ss.length, '两个人坐了同一把椅子');
  DIM_TABLES.forEach(([cx, cz], k) => { const n = ss.filter((s) => Math.hypot(s.x - cx, s.z - cz) < CHAIR_R + 0.05).length; assert.ok(n >= 3 && n <= 4, `第 ${k} 张桌子坐了 ${n} 个`); });
  /* 看报：至少四张桌上摊着报纸，每张报纸都在一个坐着的人跟前（离他不到 0.7 米） */
  const papers = tables.flatMap((it) => it.parts.filter((x) => x.c === '#e9e6dc'));
  assert.ok(papers.length >= 4, '摊着报纸的桌子不到四张'); for (const x of papers) assert.ok(ss.some((s) => Math.hypot(s.x - x.p[0], s.z - x.p[2]) < 0.7), `(${x.p[0]}, ${x.p[2]}) 的报纸跟前没人`);
  /* 有人端着茶杯 */
  assert.ok(ss.filter((s) => s.hold === 'cup').length >= 3, '端着茶杯的不到三个');
  /* 等位：一个有名有姓的客人拿着手机（号）站在领位台边、朝着它 */
  const desk = footOfName(p, 'host stand'), waiting = p.stand.find((s) => !s.staff && !s.a && s.hold === 'phone');
  assert.ok(waiting && gapTo(waiting.x, waiting.z, desk) < 1.0 && facingFoot(waiting, desk), '领位台边没有等位的人'); assert.ok(Math.abs((desk[0] + desk[2]) / 2 - DESK.x) < 0.01 && Math.abs((desk[1] + desk[3]) / 2 - DESK.z) < 0.01);
});

test('茶楼的摆设：六张铺白布的大圆桌（转盘、蒸笼、六把椅子）、两辆点心车（三摞蒸笼）、后墙红底金色的龙凤墙、每桌上方一盏红灯笼、左墙一扇屏风、右墙水牌、角上饮料柜；不再是白色快餐店', () => {
  const p = planOf('tearoom'), X = p.w / 2, Z = p.d / 2;
  for (const [n, layer, min] of [['big round table', 'std', 5], ['dim sum cart', 'std', 2], ['dragon and phoenix wall', 'wall', 1], ['Folding screen', 'std', 1], ['drink cooler', 'std', 1], ['red lantern', 'ceil', 5], ['specials board', 'wall', 1], ['host stand', 'std', 1]] as [string, Item['layer'], number][])
    assert.ok(count(p, n, layer) >= min, `茶楼的${n}(${layer}）不到 ${min} 件`);
  assert.equal(count(p, 'big round table'), 6, '六张大圆桌'); assert.equal(count(p, 'dim sum cart'), 2, '两辆点心车');
  for (const n of ['food pass', 'dining table', 'small table', 'kitchen window', 'sterilizer cabinet', 'menu board']) assert.equal(count(p, n), 0, `还留着快餐店的${n}`);
  /* 大圆桌：白台布垂到半腰，中间一个转盘，转盘上至少两层蒸笼，一圈六把椅子 */
  for (const t of named(p, 'big round table')) {
    const cloth = t.parts.find((x) => x.g === 'cyl' && x.c === '#fbf7ee'); assert.ok(cloth && cloth.s[0] >= 0.85 && partBox(cloth)[1] <= 0.4, '大圆桌要铺一块垂下来的白台布');
    assert.ok(t.parts.some((x) => x.g === 'cyl' && x.c === '#e6d6b0' && x.s[0] < cloth.s[0]), '大圆桌上没有转盘'); assert.ok(t.parts.filter((x) => x.g === 'cyl' && /^#(d7b77a|c9a36b)$/.test(x.c)).length >= 2, '转盘上没有蒸笼');
    assert.equal(t.parts.filter((x) => x.g === 'box' && x.s[0] === 0.46 && x.s[1] === 0.07 && x.s[2] === 0.46).length, 6, '一张桌子六把椅子');
  }
  /* 点心车：每辆三摞竹蒸笼；一辆停在后墙前的过道（后排桌子后面），一辆停在两排桌子中间；都不碰桌子 */
  const tf = named(p, 'big round table').map(itemFoot), back = Math.min(...tf.map((f) => f[1])), rows = [...new Set(tf.map((f) => f[3]))].sort((a, b) => a - b);
  for (const c of named(p, 'dim sum cart')) assert.ok(c.parts.filter((x) => x.g === 'cyl' && /^#(d7b77a|c9a36b)$/.test(x.c)).length >= 9, '点心车上要有三摞蒸笼');
  const cf = named(p, 'dim sum cart').map(itemFoot).sort((a, b) => a[1] - b[1]); assert.ok(cf[0][3] < back, '一辆点心车停在后排桌子后面'); assert.ok(cf[1][1] > rows[0] && cf[1][3] < Math.min(...tf.filter((f) => f[1] > rows[0]).map((f) => f[1])), '一辆点心车停在两排桌子中间');
  /* 龙凤墙：贴后墙，六米多宽；金框、红底；左边一条龙（九节以上）、右边一只凤，中间一颗发亮的珠子；最低处高过点心车，不被挡住 */
  const dw = named(p, 'dragon and phoenix wall')[0], boxes = dw.parts.map(partBox);
  assert.ok(boxes.every((b) => b[2] <= -Z + 0.2), '龙凤墙没贴着后墙'); assert.ok(Math.max(...boxes.map((b) => b[3])) - Math.min(...boxes.map((b) => b[0])) >= 6, '龙凤墙不够宽');
  assert.ok(dw.parts.some((x) => x.g === 'box' && x.c === '#a3171b') && dw.parts.some((x) => x.g === 'box' && x.c === '#c9a04a'), '龙凤墙要金框红底');
  const gold = dw.parts.filter((x) => x.g === 'sph' && /^#(d4af37|e8c55a)$/.test(x.c)); assert.ok(gold.filter((x) => x.p[0] < WALL_X - 0.4).length >= 9, '左边的龙不到九节'); assert.ok(gold.filter((x) => x.p[0] > WALL_X + 0.4).length >= 6, '右边的凤太简单');
  assert.ok(dw.parts.filter((x) => x.p[0] > WALL_X + 1.8 && x.s[0] >= 0.5).length >= 5, '凤要有五根长尾羽'); assert.ok(dw.parts.some((x) => x.glow && Math.abs(x.p[0] - WALL_X) < 0.01), '中间没有发亮的珠子');
  assert.ok(low(dw) > Math.max(...named(p, 'dim sum cart').map(top)), '龙凤墙被点心车挡住了');
  /* 红灯笼：每张桌子正上方一盏，红身子发亮，最低处 3 米以上（镜头斜着从前面看，挂低了会挡住后排的人） */
  for (const [x, z] of DIM_TABLES) { const l = named(p, 'red lantern').find((it) => it.parts.some((q) => q.g === 'sph' && q.glow && q.c === '#d32f2f' && Math.hypot(q.p[0] - x, q.p[2] - z) < 0.3)); assert.ok(l, `(${x}, ${z}) 那张桌子上方没有红灯笼`); assert.ok(low(l) >= 3.0, '红灯笼挂得太低'); }
  /* 屏风：四扇以上、折着立（每扇都斜着），高不过 1.9 米，立在左墙前 */
  const sc = named(p, 'Folding screen')[0], panels = sc.parts.filter((x) => x.g === 'box' && x.c === '#4e2a1e' && x.s[1] === 1.75);
  assert.ok(panels.length >= 4 && panels.every((x) => Math.abs(Math.sin(2 * (x.ry || 0))) > 0.1), '屏风要四扇、折着立'); assert.ok(top(sc) <= 1.9); assert.ok(itemFoot(sc)[0] < -X + 0.7, '屏风没立在左墙前');
  /* 饮料柜在后右角；水牌贴右墙、不压着门；领位台靠门 */
  const fr = footOfName(p, 'drink cooler'); assert.ok(fr[1] < -Z + 0.1 && fr[2] > X - 0.6, '饮料柜不在角上');
  const wb = named(p, 'specials board', 'wall')[0].parts.map(partBox); assert.ok(wb.every((b) => b[3] >= X - 0.2 && (b[5] < p.door - 0.6 || b[2] > p.door + 0.6)), '水牌要贴右墙、不压着门');
  const desk = footOfName(p, 'host stand'); assert.ok(desk[0] > X - 3 && Math.abs((desk[1] + desk[3]) / 2 - p.door) < 2, '领位台要在门边');
});

test('茶餐厅：四个卡座（绿、棕两色皮、高靠背）坐了十个搭台吃饭的；伙计拿着单子站在卡座边；冲奶茶的站在水吧后面；有人在面包柜前买面包', () => {
  const p = planOf('chaa'), Z = p.d / 2, booths = named(p, 'booth seat');
  /* 坐在卡座里的十个：个个在 boothSeat 给的座位上，隔着桌子朝对面；不重座 */
  const all = BOOTHS.flatMap((_, k) => BOOTH_SEATS.map((__, i) => ({ k, at: boothSeat(k, i) }))), inBooth = seated(p).filter((s) => all.some(({ at: [x, z] }) => x === s.x && z === s.z));
  assert.equal(inBooth.length, 10, '卡座里搭台吃饭的十个');
  for (const s of inBooth) { const seat = all.find(({ at: [x, z] }) => x === s.x && z === s.z)!; assert.equal(s.ry, seat.at[2]); assert.ok(facing(s, BOOTHS[seat.k][0], s.z), `(${s.x}, ${s.z}) 没朝着对面`); }
  assert.equal(new Set(inBooth.map((s) => s.x + ',' + s.z)).size, inBooth.length, '两个人坐了同一个座位');
  /* 搭台：至少两个卡座两条长凳上都有人（不认识的人坐对面） */
  assert.ok(BOOTHS.filter(([bx0]) => inBooth.some((s) => s.x < bx0 && Math.abs(s.x - bx0) < 1) && inBooth.some((s) => s.x > bx0 && Math.abs(s.x - bx0) < 1)).length >= 2, '没有搭台的卡座');
  /* 别的坐着的人都在小方桌的凳子上 */
  for (const s of seated(p)) if (!inBooth.includes(s)) assert.ok(named(p, 'small square table').some((t) => gapTo(s.x, s.z, itemFoot(t)) === 0), `(${s.x}, ${s.z}) 坐在哪儿？`);
  /* 冲奶茶的（上班的第一个）：站在水吧和后墙之间、在水吧的长度以内，脸朝屋里，手里一杯奶茶 */
  const bar = footOfName(p, 'drinks bar'), maker = p.stand[0];
  assert.ok(maker.z < bar[1] && maker.z > -Z && maker.x > bar[0] && maker.x < bar[2] && (maker.ry || 0) === 0 && maker.hold === 'cup', `冲奶茶的不在水吧后面 (${maker.x}, ${maker.z})`);
  assert.ok(Math.abs((bar[0] + bar[2]) / 2 - BAR.x) < 0.01 && Math.abs((bar[1] + bar[3]) / 2 - BAR.z) < 0.01);
  /* 伙计（上班的第二个）：拿着单子（手机那么大的一样东西），站在一个有人坐着的卡座边、朝着它 */
  const waiter = p.stand[1], near = booths.find((b) => gapTo(waiter.x, waiter.z, itemFoot(b)) < 0.8);
  assert.equal(waiter.hold, 'phone'); assert.ok(!waiter.walk, '伙计站着写单'); assert.ok(near && facingFoot(waiter, itemFoot(near)), '伙计不在卡座边');
  assert.ok(inBooth.some((s) => gapTo(s.x, s.z, itemFoot(near)) === 0), '伙计跟前的卡座没人');
  /* 买面包的：拎着袋子站在面包柜前、朝着它 */
  const bread = footOfName(p, 'bakery case'), buyer = p.stand.find((s) => !s.staff && s.hold === 'bag');
  assert.ok(buyer && buyer.z > bread[3] && gapTo(buyer.x, buyer.z, bread) < 1.0 && facingFoot(buyer, bread), '面包柜前没有买面包的');
});

test('茶餐厅的摆设：卡座、面包柜（菠萝包、蛋挞）、水吧（奶茶桶、冲茶的布袋）、后墙密密的彩色餐牌、饮料柜、收银台、两张小方桌、两台吊扇；不再是白色快餐店', () => {
  const p = planOf('chaa'), X = p.w / 2, Z = p.d / 2;
  for (const [n, layer, min] of [['booth seat', 'std', 3], ['bakery case', 'std', 1], ['drinks bar', 'std', 1], ['menu wall', 'wall', 1], ['drink cooler', 'std', 1], ['checkout counter', 'std', 1], ['small square table', 'std', 2], ['ceiling fan rod', 'ceil', 2], ['fluorescent light', 'ceil', 2]] as [string, Item['layer'], number][])
    assert.ok(count(p, n, layer) >= min, `茶餐厅的${n}(${layer}）不到 ${min} 件`);
  assert.equal(count(p, 'booth seat'), 4, '四个卡座');
  for (const n of ['food pass', 'dining table', 'small table', 'kitchen window', 'sterilizer cabinet', 'menu board']) assert.equal(count(p, n), 0, `还留着快餐店的${n}`);
  /* 卡座：绿、棕两种皮都有；每个两条长凳、靠背高过 1 米，中间一张桌子 */
  const colours = new Set<string>();
  for (const b of named(p, 'booth seat')) { const backs = b.parts.filter((x) => x.g === 'box' && x.s[1] === 0.65 && partBox(x)[4] >= 1.05); assert.equal(backs.length, 2, '卡座要两条高靠背'); colours.add(backs[0].c);
    assert.ok(b.parts.some((x) => x.g === 'box' && x.c === '#f1ede4'), '卡座中间没有桌子'); }
  assert.deepEqual([...colours].sort(), [...LEATHER].sort(), '绿、棕两种皮座都要有');
  /* 面包柜：靠后墙，后面一块发亮的灯板，下层至少四个菠萝包、上层至少四个蛋挞 */
  const bread = named(p, 'bakery case')[0]; assert.ok(itemFoot(bread)[1] < -Z + 0.1, '面包柜没靠后墙'); assert.ok(Math.abs((itemFoot(bread)[0] + itemFoot(bread)[2]) / 2 - BAKERY.x) < 0.01);
  assert.ok(bread.parts.some((x) => x.glow), '面包柜没有灯'); assert.ok(bread.parts.filter((x) => x.g === 'sph' && x.c === '#e0a43c').length >= 4, '菠萝包不到四个'); assert.ok(bread.parts.filter((x) => x.g === 'cyl' && x.c === '#ffd54f').length >= 4, '蛋挞不到四个');
  /* 水吧：两只奶茶桶（又粗又高的圆柱）、冲茶架上挂着两只棕色布袋 */
  const bar = named(p, 'drinks bar')[0];
  assert.ok(bar.parts.filter((x) => x.g === 'cyl' && x.s[0] >= 0.15 && x.s[1] >= 0.4).length >= 2, '水吧上没有两只奶茶桶'); assert.equal(bar.parts.filter((x) => x.g === 'sph' && /^#(a0522d|8d4b2a)$/.test(x.c)).length, 2, '冲茶架上要挂两只布袋');
  /* 餐牌墙：后墙上一格格彩色纸条，至少三十条、四种以上颜色；左墙上也贴了一片 */
  const menus = named(p, 'menu wall', 'wall'), backMenu = menus.find((it) => it.parts.every((x) => partBox(x)[2] <= -Z + 0.2)); assert.ok(backMenu, '后墙上没有餐牌墙');
  const strips = backMenu.parts.filter((x) => x.s[1] === 0.2); assert.ok(strips.length >= 30, '后墙的餐牌不到三十条'); assert.ok(new Set(strips.map((x) => x.c)).size >= 4, '餐牌的颜色不到四种');
  assert.ok(menus.some((it) => it.parts.every((x) => partBox(x)[0] <= -X + 0.2)), '左墙上没有餐牌');
  /* 饮料柜靠后墙；收银台在门边（离门三米以内），不挡门（faults 查过） */
  assert.ok(footOfName(p, 'drink cooler')[1] < -Z + 0.15, '饮料柜没靠着后墙');
  const till = footOfName(p, 'checkout counter'); assert.ok(till[2] > X - 2 && Math.abs((till[1] + till[3]) / 2 - p.door) < 3, '收银台不在门边');
  /* 吊扇挂在卡座和小方桌上面的过道上 */
  for (const [x, z] of FANS) assert.ok([...named(p, 'booth seat'), ...named(p, 'small square table')].some((it) => gapTo(x, z, itemFoot(it)) < 1.5), `(${x}, ${z}) 的吊扇下面没有座位`);
  assert.deepEqual(SMALL_TABLES.length, 2);
});

test('一间一个样子：占地家具的名字和全城别的种类的每一间都不一样，两间之间也不一样；摆法也不同于全城任何一间', () => {
  const mine = new Set(VARIANTS.map((v) => 'eatery/' + v)), sigs = VARIANTS.map((v) => stdSig(planOf(v))), shapes = VARIANTS.map((v) => shapeOf(planOf(v)));
  assert.notEqual(sigs[0], sigs[1]); assert.notEqual(shapes[0], shapes[1]);
  for (const r of ROOM_REFS) { if (mine.has(refKey(r))) continue; const p = roomPlan(r, 0), s = stdSig(p);
    if (r.kind !== 'eatery') assert.ok(!sigs.includes(s), `${refKey(r)} 摆的家具名字和这两间的一间一模一样：${s}`);
    assert.ok(!shapes.includes(shapeOf(p)), `${refKey(r)} 的摆法和这两间的一间一样`); }
});

test('装扮的空位、玩家的站位、能用的点：贴墙和地面的空位都够四个，合适的每件摆设放上去都守规矩，门里铺得下地垫；玩家有六个站位；两间都排得上“买瓶水”', () => {
  const bigs = [...bigPropsFor('eatery'), ...SIGN_PROPS], smalls = smallPropsFor('eatery'), M = PROP_LIMIT.mat;
  for (const v of VARIANTS) {
    const p = planOf(v), nm = 'eatery/' + v, ws = wallSpots(p), fs = floorSpots(p);
    assert.ok(ws.length >= 4, `${nm} 的贴墙空位只有 ${ws.length} 个`); assert.ok(fs.length >= 4, `${nm} 的地面空位只有 ${fs.length} 个`);
    for (const s of ws.slice(0, 4)) for (const prop of bigs) { const it = propItem(prop, s.x, s.z, s.ry); assert.deepEqual(faults({ ...p, items: [...p.items, it] }, { only: [it] }), [], `${nm}:${prop.name} 摆在 (${s.x}, ${s.z})`); }
    for (const s of fs.slice(0, 4)) for (const prop of smalls) { const it = propItem(prop, s.x, s.z, s.ry); assert.deepEqual(faults({ ...p, items: [...p.items, it] }, { only: [it] }), [], `${nm}:${prop.name} 摆在 (${s.x}, ${s.z})`); }
    /* 门里面的地垫（roomDress 的 matSpot）：贴着右墙里面一点，那块地上没有贴地的东西，离家具也有空 */
    const mx = Math.round((p.w / 2 - 0.3 - M.d / 2) * 100) / 100, mat: Foot4 = [mx - M.d / 2, p.door - M.w / 2, mx + M.d / 2, p.door + M.w / 2];
    assert.ok(p.items.every((it) => it.layer !== 'flat' || rectGap(mat, itemFoot(it)) >= 0.05) && p.items.every((it) => it.layer !== 'std' || rectGap(mat, itemFoot(it)) > 0.1), nm + ' 门里铺不下地垫');
    const vs = visitorSpots(p), m = mirrorPlan(p), vm = visitorSpots(m);
    assert.equal(vs.length, 6, nm + ' 的玩家站位'); assert.ok(vs[0][0] > 0 && vs[0][1] > 0, `${nm} 的第 0 个站位 (${vs[0]}) 不在门这一侧的前排`);
    assert.equal(vm.length, 6, nm + ' 对调以后的玩家站位'); assert.ok(vm[0][0] < 0 && vm[0][1] > 0, `${nm} 对调以后第 0 个站位 (${vm[0]}) 不在左边的前排`);
    for (const q of [p, m]) { const sp = spotsOf(q), tag = nm + (q === m ? '（对调）' : '');
      assert.ok(sp.length >= 1 && sp.length <= 6, tag + ' 能用的点 ' + sp.length); assert.ok(sp.some((s) => s.thing.n === 'drink cooler' && s.thing.label === 'Buy water'), tag + ' 排不上“买瓶水”'); }
  }
});

/* 接上以后才跑：总装的人在 venueRooms.ts 的 eatery 那一截接上了这两间（这两个变体本来就在 ROOM_REFS 里，所以拿 roomPlan 搭出来的是不是这里搭的来认） */
const wired = VARIANTS.every((v) => fingerprint(roomPlan({ kind: 'eatery', v }, 0)) === fingerprint(planOf(v)));
/* soundOf 是总装的人接 M8 时加进 venues.ts 的：还没加的时候是 undefined，背景声那一组跳过 */
const sound = venues as unknown as { soundOf?: (kind: venues.RoomKind, v?: string) => Amb };

test('接上以后：roomPlan 搭出来的就是这两间，十二种配色都一样；市中心的茶楼、挂“茶樓 飲茶”的楼、奥特莱斯的冰室茶餐厅、挂“茶餐廳”的楼进去就是它们；能用的点照样排得上', { skip: !wired }, () => {
  for (const v of VARIANTS) for (const seed of [0, 7, 12]) assert.equal(fingerprint(roomPlan({ kind: 'eatery', v }, seed)), fingerprint(planOf(v)), `roomPlan(eatery/${v}, ${seed}) 不是这一间`);
  const yum = insideOfPlace('cbd', 'yumcha'); assert.ok(yum); assert.deepEqual([yum.kind, yum.v], ['eatery', 'tearoom'], '金融区 的茶楼');
  /* the place 'chaa' is still the Hong Kong diner room; Buffalo's "Diner · Burgers & Shakes" door (the first chaa door on that street) is routed to the burger counter by doorRoom.ts,
     and the Hong Kong diners that really stand on a street are Pacific Mall's and Chinatown's (sign-only buildings) */
  assert.deepEqual(venues.roomOfPlace('chaa'), { kind: 'eatery', v: 'chaa' }); const hk = insideOfPlace('hk', 'chaa'); assert.ok(hk); assert.deepEqual([hk.kind, hk.v], ['eatery', 'chaa'], 'the Buffalo diner'); /* Sixty places (2026-11-27): the burger-counter door rule is gone, the Buffalo diner (the one open `chaa` door) is the room with the green booths again */
  assert.equal(LAYOUTS.hk().blds.filter((x) => x.place === 'chaa').length, 0, 'the only restaurant is the burger counter in St. Lawrence');
  for (const [d, sign] of [['hqb', 'Hong Kong Diner · Baked Rice'], ['zhongying', 'HK Diner']] as const) { const b = LAYOUTS[d]().blds.find((x) => x.sign === sign); assert.ok(b && !b.place, sign); assert.deepEqual(roomOfSign(b!.sign, b!.h), { kind: 'eatery', v: 'chaa' }, sign); }
  assert.deepEqual(roomOfSign('Diner · Brunch', 12), { kind: 'eatery', v: 'tearoom' }); assert.deepEqual(roomOfSign('HK Diner', 12), { kind: 'eatery', v: 'chaa' });
  for (const v of VARIANTS) assert.ok(spotsOf(roomPlan({ kind: 'eatery', v }, 0)).some((s) => s.thing.label === 'Buy water'), v + ' 排不上“买瓶水”');
});

test('接上以后 · 背景声：两间都跟着小餐馆走，是人声', { skip: !wired || !sound.soundOf }, () => {
  const soundOf = sound.soundOf!;
  assert.equal(ROOM_SOUND.eatery, 'crowd'); for (const v of VARIANTS) assert.equal(soundOf('eatery', v), ROOM_SOUND.eatery, v);
});

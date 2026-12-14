// 凉茶铺、糖水铺、咖啡 · 画吧三间屋子（rooms/drinkRooms.ts，spec-match.md 3.5 和 4.2 的 M11）：接线以前就能查。
// 查的和接线以后 venues.test.ts、roomDress.test.ts、roomUse.test.ts 对每间屋子查的是同一套（不穿模、不闪、人站的位置、装扮的空位、玩家的站位），
// 再加这三间自己的：规格钉的家具和件数、柜台上的三只铜壶和前面端碗喝的三个人、两口锅和十二碗不同颜色的糖水、坐满的小桌和吊扇、画架桌前坐着画的人和在过道里走的老师。
// 最后两组等总装的人接上以后才跑（现在跳过）：街上的招牌、士嘉堡那扇“糖水 · 柠檬茶”的门、背景声真的指到这三间。
import test from 'node:test';
import assert from 'node:assert/strict';
import { refKey, shapeOf } from './buildings';
import { DOOR_RULES, roomOfDoor } from './doorRoom';
import { LAYOUTS, RAW_STREETS } from './layouts';
import { insideOfPlace } from './placeInside';
import { P, bx, type Rm } from './roomKit';
import { faults, fingerprint, gapTo, itemFoot, partBox, type Foot4 } from './roomChecks';
import { FLOOR_MIX, FLOOR_TINTS, WALL_MIX, WALL_TINTS, floorSpots, mirrorPlan, tint, wallSpots } from './roomDress';
import { SIGN_PROPS, bigPropsFor, propItem, smallPropsFor } from './roomProps';
import { spotsOf, visitorSpots } from './roomUse';
import { ART_TABLES, COPPER, DESSERT_TABLES, SWEET, dessertShop, herbalShop, paintCafe } from './rooms/drinkRooms';
import * as V from './venues';
import { roomPlan, type Item, type RoomPlan, type Stand } from './venueRooms';

const MINE = { herbal: herbalShop, dessert: dessertShop, art: paintCafe };
type Var = keyof typeof MINE;
const VARIANTS: Var[] = ['herbal', 'dessert', 'art'];
/** 照 roomPlan 的最后两步：右墙上的门、要的话一盏顶灯，拼成一份图纸 */
function planFrom(r: Rm, v: string): RoomPlan {
  if (r.walls === 'all') r.right('door', r.door, 1.1, 1.1, 2.2, '#8a6442', {}, 0.1); if (r.lamp) r.ceil('overhead light', [bx(0, r.h - 0.08, 0.6, 1.6, 0.06, 0.5, '#ffe9b8', { glow: true })]);
  return { kind: 'cafe', v, w: r.w, d: r.d, h: r.h, wall: r.wall, floor: r.floor, door: r.door, items: r.items, stand: r.stand, extras: r.extras, light: r.light, movers: r.movers, walls: r.walls };
}
/* 每间只搭一次：玩家站位、能用的点都按图纸对象记着，同一份才不重算 */
const BUILT = new Map<Var, RoomPlan>();
const planOf = (v: Var): RoomPlan => { let p = BUILT.get(v); if (!p) { p = planFrom(MINE[v](), v); BUILT.set(v, p); } return p; };
const count = (p: RoomPlan, n: string, layer?: Item['layer']) => p.items.filter((it) => it.n === n && (!layer || it.layer === layer)).length;
const stdSig = (p: RoomPlan) => [...new Set(p.items.filter((it) => it.layer === 'std').map((it) => it.n))].sort().join('|');
const partsOf = (p: RoomPlan) => p.items.reduce((n, it) => n + it.parts.length, 0);
const itemOf = (p: RoomPlan, n: string, layer: Item['layer'] = 'std'): Item => { const it = p.items.find((x) => x.n === n && x.layer === layer); assert.ok(it, `cafe/${p.v} 里没有${n}(${layer})`); return it; };
const footOfName = (p: RoomPlan, n: string): Foot4 => itemFoot(itemOf(p, n));
const top = (it: Item) => Math.max(...it.parts.map((x) => partBox(x)[4]));
const people = (p: RoomPlan): Stand[] => [...p.stand, ...p.extras];
const near = (s: Stand, f: Foot4, d: number) => gapTo(s.x, s.z, f) < d;
/** 站在 (x, z)、朝 ry 的人，是不是面朝 (tx, tz)：朝向和连线的夹角不到 25 度 */
const facing = (s: { x: number; z: number; ry?: number }, tx: number, tz: number) => { const dx = tx - s.x, dz = tz - s.z, L = Math.hypot(dx, dz), ry = s.ry || 0; return (Math.sin(ry) * dx + Math.cos(ry) * dz) / L > Math.cos((25 * P) / 180); };
const close = (a: number, b: number) => Math.abs(a - b) < 1e-9;

test('三间都搭得出来，每次搭出来一模一样；大小、门、墙和灯照规格；自己把背景人排好了', () => {
  for (const v of VARIANTS) { assert.equal(fingerprint(planFrom(MINE[v](), v)), fingerprint(planOf(v)), v + ' 两次搭出来不一样'); assert.equal(MINE[v]().own, true, v + '：自己把背景人排好了（own），不走 EXTRA'); }
  const h = planOf('herbal'), d = planOf('dessert'), a = planOf('art');
  assert.deepEqual([h.w, h.d, h.h, h.door, h.walls], [10, 7, 3.4, 1.5, 'all'], '凉茶铺 10 × 7 × 3.4');
  assert.deepEqual([d.w, d.d, d.h, d.door, d.walls], [11, 8, 3.4, 2, 'all'], '糖水铺 11 × 8 × 3.4');
  assert.deepEqual([a.w, a.d, a.h, a.door, a.walls], [11, 8, 3.6, 2, 'all'], '咖啡画吧 11 × 8 × 3.6');
  assert.equal(new Set(VARIANTS.map((v) => planOf(v).wall)).size, 3, '三间墙色各不相同'); assert.equal(new Set(VARIANTS.map((v) => planOf(v).floor)).size, 3, '三间地板各不相同');
});

test('守规矩：原样和左右对调都不穿模、不闪、人站得对；大小、件数、零件、会动的东西在限度里', () => {
  const movers: Record<Var, number> = { herbal: 0, dessert: 1, art: 0 }; /* 规格：只有糖水铺有会动的（吊扇） */
  for (const v of VARIANTS) {
    const p = planOf(v), nm = 'cafe/' + v;
    assert.deepEqual(faults(p), [], nm); assert.deepEqual(faults(mirrorPlan(p), { doorLeft: true }), [], nm + '（左右对调）');
    assert.ok(p.w >= 8 && p.w <= 17 && p.d >= 6.5 && p.d <= 10.5 && p.h >= 3 && p.h <= 7, nm + ' 的大小');
    assert.ok(p.items.length >= 8, nm + ' 摆设太少'); assert.ok(partsOf(p) <= 900 - 26, `${nm} 零件 ${partsOf(p)}，装扮还要再加 26 个`);
    assert.equal(p.movers.length, movers[v], nm + ' 会动的东西'); assert.ok(p.movers.reduce((n, m) => n + m.parts.length * (m.n || 1), 0) <= 90, nm + ' 会动的东西零件太多');
    /* 装扮要混墙色和地板色：颜色得是 #rrggbb，混出来六个墙色、五个地板色各不相同 */
    assert.match(p.wall, /^#[0-9a-f]{6}$/i); assert.match(p.floor, /^#[0-9a-f]{6}$/i);
    assert.equal(new Set(WALL_TINTS.map((t) => tint(p.wall, t, WALL_MIX))).size, 6, nm); assert.equal(new Set(FLOOR_TINTS.map((t) => tint(p.floor, t, FLOOR_MIX))).size, 5, nm);
    /* 不是左右对称的：对调出来是另一个样子，装扮的“对调”才算数 */
    assert.notEqual(fingerprint(mirrorPlan(p), { colours: false }), fingerprint(p, { colours: false }), nm + ' 对调以后和原来一样');
    /* 门口 1 米里没有占地的东西 */
    for (const it of p.items.filter((x) => x.layer === 'std')) { const f = itemFoot(it); assert.ok(!(f[2] > p.w / 2 - 1 && f[1] < p.door + 1 && f[3] > p.door - 1), `${nm}:${it.n} 在门口 1 米里`); }
  }
});

test('人：上班的正好两个、排在最前面（行当表是店员、店长）；客人至少四个，背景人有', () => {
  assert.deepEqual(V.ROOM_INFO.cafe.roles, ['Clerk', 'Store manager']);
  for (const v of VARIANTS) {
    const p = planOf(v), nm = 'cafe/' + v;
    assert.equal(p.stand.filter((s) => s.staff).length, 2, nm + ' 上班的'); assert.ok(p.stand[0].staff && p.stand[1].staff, nm + '：上班的两个位置排在最前面');
    assert.ok(p.stand.length - 2 >= 4, nm + ' 客人的位置'); assert.ok(p.extras.length >= 1, nm + ' 背景人');
    assert.ok(people(p).every((s) => !s.staff || p.stand.includes(s)), nm + '：上班的都是有名有姓的位置');
  }
});

test('凉茶铺：铜壶柜台上三只大铜壶、凉茶碗、龟苓膏冰柜、后墙的药材柜、左墙的长凳都在；三个客人站在柜台前端着碗喝，两位店员在柜台后面', () => {
  const p = planOf('herbal'), X = p.w / 2, B = -p.d / 2;
  for (const [n, layer, min] of [['copper urn counter', 'std', 1], ['herbal tea bowls', 'std', 1], ['herbal jelly fridge', 'std', 1], ['herb cabinet', 'std', 1], ['bench', 'std', 1], ['old plaque', 'wall', 1], ['price board', 'wall', 1], ['gourd', 'wall', 1]] as [string, Item['layer'], number][])
    assert.ok(count(p, n, layer) >= min, `凉茶铺的${n}(${layer}）不到 ${min} 件`);
  /* 三只大铜壶：铜色的圆柱，立在柜台的台面上，每只半米多高 */
  const counter = itemOf(p, 'copper urn counter'), deck = Math.max(...counter.parts.filter((x) => x.g === 'box' && x.s[0] >= 4).map((x) => partBox(x)[4]));
  const urns = counter.parts.filter((x) => x.g === 'cyl' && x.c === COPPER);
  assert.equal(urns.length, 3, '柜台上的铜壶'); for (const u of urns) { const b = partBox(u); assert.ok(Math.abs(b[1] - deck) < 1e-9 && b[4] - b[1] >= 0.5 && u.s[0] >= 0.2, '铜壶立在台面上、大大的一只'); }
  /* 凉茶碗：碗台上至少六只盛着凉茶的白碗；碗台挨着柜台 */
  const bowls = itemOf(p, 'herbal tea bowls'), cups = bowls.parts.filter((x) => x.g === 'cyl' && x.c === '#f4f4f1');
  assert.ok(cups.length >= 6, '凉茶碗 ' + cups.length); assert.ok(bowls.parts.filter((x) => x.g === 'cyl' && x.c === '#4a2a16').length === cups.length, '每只碗里都倒好了凉茶');
  const cf = itemFoot(counter), bf = itemFoot(bowls); assert.ok(bf[0] - cf[2] > 0 && bf[0] - cf[2] < 1 && Math.abs(bf[1] - cf[1]) < 0.2, '碗台挨着柜台的右头');
  /* 药材柜靠后墙，一格格小抽屉至少三十个；龟苓膏冰柜也靠后墙，玻璃门亮着 */
  const cab = itemOf(p, 'herb cabinet'), kf = itemFoot(cab); assert.ok(kf[1] < B + 0.01, '药材柜靠后墙'); assert.ok(cab.parts.filter((x) => x.g === 'box' && x.s[2] <= 0.01).length >= 30, '药材柜的小抽屉');
  const fr = itemOf(p, 'herbal jelly fridge'); assert.ok(itemFoot(fr)[1] < B + 0.01 && fr.parts.some((x) => x.glow), '龟苓膏冰柜靠后墙、亮着灯');
  /* 长凳顺着左墙放 */
  const bench = footOfName(p, 'bench'); assert.ok(bench[0] < -X + 0.3 && bench[3] - bench[1] > bench[2] - bench[0], '长凳顺着左墙');
  /* 三个客人站在柜台前、面朝柜台、手里端着碗；两位店员站在柜台和药材柜之间，面朝镜头 */
  const drinkers = p.stand.filter((s) => !s.staff && !s.on && s.hold === 'cup' && s.z > cf[3] && s.z - cf[3] < 0.6 && s.x > cf[0] && s.x < cf[2]);
  assert.equal(drinkers.length, 3, '柜台前端着碗喝的'); for (const s of drinkers) assert.ok(close(s.ry || 0, P), '端碗的人面朝柜台');
  for (const s of p.stand.filter((x) => x.staff)) { assert.ok(s.z < cf[1] && s.z > kf[3] && s.x > cf[0] && s.x < cf[2], '店员在柜台后面'); assert.equal(s.ry || 0, 0, '店员面朝镜头'); }
  assert.ok(people(p).some((s) => s.a === 'Sitting' && s.on && near(s, bench, 0.3)), '长凳上坐着人'); assert.ok(people(p).some((s) => !s.on && near(s, itemFoot(fr), 0.6)), '有人在冰柜前挑龟苓膏');
});

test('糖水铺：大锅灶上红豆沙、绿豆沙两口锅，糖水柜上十二碗不同颜色的糖水，五张大理石小桌坐了八个人，一位店员在锅边舀、一位在柜台，头顶一台吊扇在转', () => {
  const p = planOf('dessert'), B = -p.d / 2;
  for (const [n, layer, min] of [['dessert soup counter', 'std', 1], ['big pot stove', 'std', 1], ['small marble table', 'std', 4], ['menu sign', 'wall', 1], ['range hood', 'ceil', 1], ['ceiling fan rod', 'ceil', 1]] as [string, Item['layer'], number][])
    assert.ok(count(p, n, layer) >= min, `糖水铺的${n}(${layer}）不到 ${min} 件`);
  assert.equal(count(p, 'small marble table', 'std'), 5, '五张大理石小桌');
  /* 两口大锅：左边红豆沙、右边绿豆沙，都坐在灶台上 */
  const stove = itemOf(p, 'big pot stove'), sf = itemFoot(stove), pots = stove.parts.filter((x) => x.g === 'cyl' && x.s[0] >= 0.4);
  assert.equal(pots.length, 2, '两口大锅'); assert.deepEqual(stove.parts.filter((x) => x.g === 'cyl' && SWEET.includes(x.c)).sort((a, b) => a.p[0] - b.p[0]).map((x) => x.c), [SWEET[0], SWEET[1]], '左边红豆沙、右边绿豆沙');
  assert.ok(sf[1] < B + 0.01, '大锅灶靠后墙');
  /* 糖水柜：台面上至少十碗糖水，不少于五种颜色 */
  const cs = itemOf(p, 'dessert soup counter'), cf = itemFoot(cs), sweets = cs.parts.filter((x) => x.g === 'cyl' && SWEET.includes(x.c));
  assert.ok(sweets.length >= 10, '糖水柜上的糖水 ' + sweets.length); assert.ok(new Set(sweets.map((x) => x.c)).size >= 5, '一碗碗不同颜色的糖水');
  /* 小桌在规格写的位置；八个人坐着吃，每个人坐在一张小桌边上、面朝桌子 */
  const tables = p.items.filter((it) => it.n === 'small marble table'), mids = tables.map((it) => { const f = itemFoot(it); return [(f[0] + f[2]) / 2, (f[1] + f[3]) / 2]; });
  assert.deepEqual(mids.map(([x, z]) => [+x.toFixed(3), +z.toFixed(3)]), DESSERT_TABLES);
  const eaters = people(p).filter((s) => s.a === 'Sitting'); assert.equal(eaters.length, 8, '坐着吃糖水的');
  for (const s of eaters) { const k = tables.findIndex((it) => near(s, itemFoot(it), 0.3)); assert.ok(k >= 0 && s.on, `(${s.x}, ${s.z}) 不在小桌边上`); assert.ok(facing(s, mids[k][0], mids[k][1]), `(${s.x}, ${s.z}) 没朝着桌子`); }
  /* 一位店员在锅边舀（面朝锅，手里有勺），一位在糖水柜后面面朝镜头；柜台前有人在点 */
  const [ladle, till] = p.stand; assert.ok(near(ladle, sf, 0.6) && facing(ladle, (sf[0] + sf[2]) / 2, sf[1]) && ladle.hold, '店员在锅边舀');
  assert.ok(till.z < cf[1] && till.x > cf[0] && till.x < cf[2] && (till.ry || 0) === 0, '另一位在糖水柜后面');
  assert.ok(p.stand.some((s) => !s.staff && s.z > cf[3] && s.z - cf[3] < 0.6 && s.x > cf[0] && s.x < cf[2]), '柜台前有人在点');
  /* 吊扇：挂在杆子下面自己转，在头顶上，扇叶不出屋 */
  const fan = p.movers[0], pole = partBox(itemOf(p, 'ceiling fan rod', 'ceil').parts[0]);
  assert.ok(fan.spin && fan.a[1] > 2 && fan.a[0] > pole[0] && fan.a[0] < pole[3] && fan.a[2] > pole[2] && fan.a[2] < pole[5] && close(fan.a[1], pole[1]), '吊扇挂在杆子下面转');
});

test('咖啡 · 画吧：咖啡吧台、四张画架桌、作品墙、颜料架都在；六个客人坐在画架前画，老师在两排桌子中间的过道里走，咖啡师在吧台后面', () => {
  const p = planOf('art'), X = p.w / 2, B = -p.d / 2;
  for (const [n, layer, min] of [['coffee bar', 'std', 1], ['easel table', 'std', 3], ['paint rack', 'std', 1], ['bookshelf', 'std', 1], ['artwork wall', 'wall', 1], ['chalkboard menu', 'wall', 1], ['pendant light', 'ceil', 1]] as [string, Item['layer'], number][])
    assert.ok(count(p, n, layer) >= min, `画吧的${n}(${layer}）不到 ${min} 件`);
  assert.equal(count(p, 'easel table', 'std'), 4, '四张画架桌');
  /* 作品墙贴着左墙，一格格小画至少十五幅 */
  const wall = itemOf(p, 'artwork wall', 'wall'); assert.ok(wall.parts.every((x) => partBox(x)[0] < -X + 0.1), '作品墙贴着左墙');
  assert.ok(wall.parts.filter((x) => x.s[1] <= 0.4 && x.s[2] <= 0.5 && x.c !== '#f4f4f1').length >= 15, '作品墙上的小画');
  /* 咖啡吧台上有一台亮着小屏的咖啡机；颜料架靠后墙 */
  const bar = itemOf(p, 'coffee bar'), bf = itemFoot(bar); assert.ok(bar.parts.some((x) => x.glow) && top(bar) > 1.5, '吧台上的咖啡机'); assert.ok(footOfName(p, 'paint rack')[1] < B + 0.01, '颜料架靠后墙');
  /* 每张画架桌上立着两块画布，每块画布上画了一半（一块颜色） */
  const tables = p.items.filter((it) => it.n === 'easel table'), canvases = tables.flatMap((it) => it.parts.filter((x) => x.c === '#fafafa'));
  for (const it of tables) { const c = it.parts.filter((x) => x.c === '#fafafa'); assert.equal(c.length, 2, '一张画架桌两块画布'); for (const x of c) assert.ok(partBox(x)[1] > 0.74, '画布立在桌面上'); }
  assert.deepEqual(tables.map((it) => { const f = itemFoot(it); return [+((f[0] + f[2]) / 2).toFixed(3), +(f[1] + 0.375).toFixed(3)]; }), ART_TABLES);
  /* 六个客人坐着画：每个人面前（一米以内、面朝着）有一块画布 */
  const painters = people(p).filter((s) => s.a === 'Sitting'); assert.equal(painters.length, 6, '坐着画的');
  for (const s of painters) assert.ok(s.on && !s.staff && canvases.some((c) => Math.hypot(c.p[0] - s.x, c.p[2] - s.z) < 1 && facing(s, c.p[0], c.p[2])), `(${s.x}, ${s.z}) 面前没有画布`);
  /* 老师（上班的）沿着两排桌子中间的过道来回走，路线至少三米；咖啡师在吧台后面面朝镜头 */
  const teacher = p.stand.find((s) => s.staff && s.walk); assert.ok(teacher && teacher.walk, '在桌子之间走的老师');
  const feet = tables.map(itemFoot), front = feet.filter((f) => f[1] < 0), back = feet.filter((f) => f[1] > 0);
  assert.ok(Math.hypot(teacher.walk[0] - teacher.x, teacher.walk[1] - teacher.z) >= 3, '老师的路线太短');
  for (const z of [teacher.z, teacher.walk[1]]) assert.ok(z > Math.max(...front.map((f) => f[3])) && z < Math.min(...back.map((f) => f[1])), '老师走在两排桌子中间');
  const barista = p.stand.find((s) => s.staff && !s.walk); assert.ok(barista && barista.z < bf[1] && barista.x > bf[0] && barista.x < bf[2] && (barista.ry || 0) === 0, '咖啡师在吧台后面');
  assert.ok(p.stand.some((s) => !s.staff && s.z > bf[3] && s.z - bf[3] < 0.6), '吧台前有人在点咖啡');
});

test('一间一个样子：占地家具的名字和全城别的每一间都不一样，三间之间也不一样；摆法也不同；不再是奶茶外卖柜台、不再是画室', () => {
  const mine = new Set(VARIANTS.map((v) => 'cafe/' + v)), sigs = VARIANTS.map((v) => stdSig(planOf(v))), shapes = VARIANTS.map((v) => shapeOf(planOf(v)));
  assert.equal(new Set(sigs).size, 3); assert.equal(new Set(shapes).size, 3);
  for (const r of V.ROOM_REFS) { if (mine.has(refKey(r))) continue; const p = roomPlan(r, 0), s = stdSig(p);
    assert.ok(!sigs.includes(s), `${refKey(r)} 摆的家具名字和这三间的一间一模一样：${s}`); assert.ok(!shapes.includes(shapeOf(p)), `${refKey(r)} 的摆法和这三间的一间一样`); }
  const tea = new Set(stdSig(roomPlan({ kind: 'cafe', v: 'tea' }, 0)).split('|')), studio = new Set(stdSig(roomPlan({ kind: 'studio' }, 0)).split('|'));
  for (const v of VARIANTS) for (const n of stdSig(planOf(v)).split('|')) assert.ok(!tea.has(n), `cafe/${v} 里还有奶茶外卖柜台的「${n}"`);
  for (const n of stdSig(planOf('art')).split('|')) assert.ok(!studio.has(n), `画吧里还有油画画室的「${n}"`);
});

test('装扮的空位和玩家的站位：贴墙、地面都找得到；合适的每件摆设放上去都守规矩；玩家有六个站位，第 0 个在门这一侧的前排；各有一件能用的东西', () => {
  const bigs = [...bigPropsFor('cafe'), ...SIGN_PROPS], smalls = smallPropsFor('cafe');
  const use: Record<Var, [string, string]> = { herbal: ['bench', 'Sit a while'], dessert: ['Potted plant', 'Water it'], art: ['bookshelf', 'Flip a few pages'] };
  for (const v of VARIANTS) {
    const p = planOf(v), nm = 'cafe/' + v, ws = wallSpots(p), fs = floorSpots(p);
    assert.ok(ws.length >= 1 && ws.some((s) => s.open), nm + ' 找不到身后空着的贴墙空位'); assert.ok(fs.length >= 4, `${nm} 的地面空位只有 ${fs.length} 个`);
    for (const s of ws.slice(0, 4)) for (const prop of bigs) { const it = propItem(prop, s.x, s.z, s.ry); assert.deepEqual(faults({ ...p, items: [...p.items, it] }, { only: [it] }), [], `${nm}:${prop.name} 摆在 (${s.x}, ${s.z})`); }
    for (const s of fs.slice(0, 4)) for (const prop of smalls) { const it = propItem(prop, s.x, s.z, s.ry); assert.deepEqual(faults({ ...p, items: [...p.items, it] }, { only: [it] }), [], `${nm}:${prop.name} 摆在 (${s.x}, ${s.z})`); }
    const vs = visitorSpots(p), m = mirrorPlan(p), vm = visitorSpots(m);
    assert.equal(vs.length, 6, nm + ' 的玩家站位'); assert.ok(vs[0][0] > 0 && vs[0][1] > 0, `${nm} 的第 0 个站位 (${vs[0]}) 不在门这一侧的前排`);
    assert.equal(vm.length, 6, nm + ' 对调以后的玩家站位'); assert.ok(vm[0][0] < 0 && vm[0][1] > 0, `${nm} 对调以后第 0 个站位 (${vm[0]}) 不在左边的前排`);
    const sp = spotsOf(p); assert.ok(sp.length >= 1 && sp.length <= 6 && spotsOf(m).length <= 6, nm + ' 能用的点 ' + sp.length);
    assert.ok(sp.some((s) => s.thing.n === use[v][0] && s.thing.label === use[v][1]), `${nm} 的${use[v][0]}排不上「${use[v][1]}"`);
  }
});

/* 接上以后才跑：ROOM_REFS 里有了这三间（总装的人改完 venueRooms.ts、venues.ts 的招牌规则） */
const wired = VARIANTS.every((v) => V.ROOM_REFS.some((r) => r.kind === 'cafe' && r.v === v));
/* 背景声按变体走要等门上的招牌那份（M8）接上：venues.ts 里有了 soundOf 才查 */
const OPT: Record<string, unknown> = { ...V };
const soundOf = typeof OPT.soundOf === 'function' ? (OPT.soundOf as (kind: string, v?: string) => string) : null;
test('接上以后：roomPlan 搭出来的就是这三间；街上挂着凉茶、糖水、画吧招牌的楼各进各的屋子，奶茶店不受影响；凉茶铺和画吧是安静的', { skip: !wired }, () => {
  for (const v of VARIANTS) for (const seed of [0, 7]) assert.equal(fingerprint(roomPlan({ kind: 'cafe', v }, seed)), fingerprint(planOf(v)), `roomPlan(cafe/${v}, ${seed}) 不是这一间`);
  const ref = (sign: string) => refKey(V.roomOfSign(sign, 12));
  for (const s of ['Herbal Tea Shop', 'Herbal Tea Stand', 'Herbal Tea · Herbal Jelly']) assert.equal(ref(s), 'cafe/herbal', s);
  assert.equal(ref('Dessert Shop'), 'cafe/dessert'); assert.equal(ref('Coffee · Art Cafe'), 'cafe/art'); assert.equal(ref('Bubble Tea · Lemon Tea'), 'cafe/tea'); assert.equal(ref('Abstract Painting Studio'), 'studio');
  /* 全城没挂场所的楼：招牌里有凉茶的 6 栋、有糖水的 3 栋、有画吧的 1 栋，各进各的 */
  const got: Record<string, number> = {};
  /* 2026-11-27 "the sixty places": counted on the streets as built (RAW_STREETS). On the real streets the closed doors are sign-only too, which would mix shops that have a place into this count; none of these buildings can be entered now, the sign rules are what is pinned */
  for (const f of Object.values(RAW_STREETS)) for (const b of f().blds) if (b.sign && !b.place && /Herbal Tea|Dessert|Sweet Soup|Art Cafe|Chocolate|Ice Cream|Gelato|Bakery|Butter Tart/.test(b.sign)) { const k = refKey(V.roomOfSign(b.sign, b.h)); got[k] = (got[k] || 0) + 1; }
  /* Toronto streets: one herbal tea stand is left (Chinatown); the dessert room is now every ice-cream parlour, bakery and chocolate maker (11 of them); the art café is in Guild Park */
  assert.deepEqual(got, { 'cafe/dessert': 11, 'cafe/art': 1 });
  if (soundOf) { assert.equal(soundOf('cafe', 'herbal'), 'quiet'); assert.equal(soundOf('cafe', 'art'), 'quiet'); assert.equal(soundOf('cafe', 'dessert'), V.ROOM_SOUND.cafe, '糖水铺跟着种类，是热闹的'); }
});

/* 门上的招牌：总装的人往 doorRoom.ts 的表里加了“糖水”那一行才跑 */
const doorWired = DOOR_RULES.some(([place, re]) => place === 'tea' && 'Sweet Soup · Lemon Tea'.search(re) >= 0);
test('接上以后：士嘉堡那扇“糖水 · 柠檬茶”的门（奶茶店的卡）进去是糖水铺，别的奶茶店的门不受影响', { skip: !doorWired }, () => {
  assert.deepEqual(roomOfDoor('tea', 'Sweet Soup · Lemon Tea', 'yantian'), { room: { kind: 'cafe', v: 'dessert' } }); assert.equal(roomOfDoor('tea', 'Bubble Tea · Lemon Tea', 'hqb'), null);
  /* Port Lands (Cherry St): the dessert counter's door hangs the bubble-tea place, and its sign says desserts */
  assert.deepEqual(roomOfDoor('tea', 'Desserts · Butter Tarts', 'yantian'), { room: { kind: 'cafe', v: 'dessert' } });
  /* 2026-11-27 "the sixty places": that door is scenery now (the Port Lands keep only the fish market), so it is found on the street as built and its row is asked directly.
     The dessert room is still behind a real door: Unionville's cream-tea room (its own row, with its own name), and the bubble tea in Chinatown is still the bubble tea shop */
  const i = RAW_STREETS.yantian().blds.findIndex((b) => b.place === 'tea' && b.sign === 'Desserts · Butter Tarts'); assert.ok(i >= 0, 'the dessert door on Cherry St'); assert.equal(LAYOUTS.yantian().blds[i].place, undefined);
  assert.ok(!LAYOUTS.gankeng().blds.some(b=>b.place === 'tea'));
  assert.equal(roomOfDoor('tea','Tea Room · Cream Tea & Scones','gankeng')?.room.v,'dessert');
  const bubble = insideOfPlace('zhongying', 'tea'); assert.ok(bubble); assert.equal(refKey(bubble), 'cafe/tea');
});

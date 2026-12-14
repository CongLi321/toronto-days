// 海味干货、鲜肉菜店、湖边小卖部三间屋子（rooms/freshShops.ts，spec-match.md 3.5 和 4.2 的 M13）：接线以前就能查。
// 查的和接线以后 venues.test.ts、roomDress.test.ts、roomUse.test.ts 对每间屋子查的是同一套（不穿模、不闪、人站的位置、装扮的空位、玩家的站位），
// 再加这三间自己的：规格里钉的家具和件数、门前一排四个麻袋、玻璃罐墙上二十四个罐子、参茸柜红布上的人参、老板在电子秤后面称货、三个拎菜篮的阿姨，
// 切肉的戴红帽、三个阶梯菜架、两个收银台、四个下班来买菜的，后墙十二个泳圈、买冰棍的、斜立的遮阳伞；原来那几间屋子的家具（货架、冷柜、水果摊）一样都不许留。
// 最后几组等总装的人接上以后才跑（现在跳过）：屋子、街上的招牌、门上的招牌、背景声真的指到这三间。
import test from 'node:test';
import assert from 'node:assert/strict';
import { bldInside, refKey, shapeOf } from './buildings';
import { PLACE_DEFS } from './data';
import { DOOR_RULES, roomOfDoor } from './doorRoom';
import { LAYOUTS, RAW_STREETS } from './layouts';
import { insideOfPlace } from './placeInside';
import { P, bx, type Rm } from './roomKit';
import { faults, fingerprint, itemFoot, partBox, type Foot4 } from './roomChecks';
import { FLOOR_MIX, FLOOR_TINTS, WALL_MIX, WALL_TINTS, floorSpots, mirrorPlan, tint, wallSpots } from './roomDress';
import { DOOR_MATS, SIGN_PROPS, bigPropsFor, propItem, smallPropsFor } from './roomProps';
import { spotsOf, visitorSpots } from './roomUse';
import { FISH, GLASS, JAR_GOODS, JAR_LID, MEAT, RINGS, RING_HOLE, ROOT, SACK, SACKS_AT, SACK_GOODS, SLIPPERS, SUITS, VEG, beachShop, driedGoods, freshMarket } from './rooms/freshShops';
import type { Amb } from './sfx';
import * as venues from './venues';
import { ROOM_REFS, roomOfSign, type RoomKind, type RoomRef } from './venues';
import { roomPlan, type Item, type RoomPlan, type Stand } from './venueRooms';

type Key = 'shop/dried' | 'shop/fresh' | 'shop/beach';
const MINE: Record<Key, { kind: RoomKind; v: string; make: () => Rm }> = {
  'shop/dried': { kind: 'shop', v: 'dried', make: driedGoods }, 'shop/fresh': { kind: 'shop', v: 'fresh', make: freshMarket }, 'shop/beach': { kind: 'shop', v: 'beach', make: beachShop },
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
const top = (it: Item) => Math.max(...it.parts.map((x) => partBox(x)[4]));

test('三间都搭得出来，每次搭出来一模一样；大小、门、墙色、地色、灯照规格', () => {
  for (const k of KEYS) { const m = MINE[k]; assert.equal(fingerprint(planFrom(m.make(), m.kind, m.v)), fingerprint(planOf(k)), k + ' 两次搭出来不一样'); assert.equal(m.make().own, true, k + '：自己把背景人排好了（own），不走 EXTRA'); }
  const d = planOf('shop/dried'), f = planOf('shop/fresh'), b = planOf('shop/beach');
  assert.deepEqual([d.w, d.d, d.h, d.door, d.walls], [12, 8, 3.6, 2, 'all']); assert.deepEqual([f.w, f.d, f.h, f.door, f.walls], [12, 8, 3.4, 2, 'all']); assert.deepEqual([b.w, b.d, b.h, b.door, b.walls], [11, 7.5, 3.4, 1.75, 'all']);
  assert.deepEqual([d.wall, d.floor], ['#efe3cc', '#9c8468'], '干货铺：米色墙、旧红砖色的地'); assert.deepEqual([f.wall, f.floor], ['#f4f6f5', '#c5ccd0'], '鲜肉菜店：白瓷砖墙、灰地砖'); assert.deepEqual([b.wall, b.floor], ['#dff3f1', '#e3d2a8'], '小卖部：浅海蓝的墙、沙色的地');
  for (const k of KEYS) assert.equal(count(planOf(k), 'overhead light'), 1, k + ' 一盏普通顶灯');
});

test('守规矩：原样和左右对调都不穿模、不闪、人站得对；大小、件数、零件在限度里；三间都没有会动的东西；门口 1 米里没有占地的东西', () => {
  for (const k of KEYS) {
    const p = planOf(k);
    assert.deepEqual(faults(p), [], k); assert.deepEqual(faults(mirrorPlan(p), { doorLeft: true }), [], k + '（左右对调）');
    assert.ok(p.w >= 8 && p.w <= 17 && p.d >= 6.5 && p.d <= 10.5 && p.h >= 3 && p.h <= 7, k + ' 的大小');
    assert.ok(p.items.length >= 8, k + ' 摆设太少'); assert.ok(partsOf(p) <= 900 - 26, `${k} 零件 ${partsOf(p)}，装扮还要再加 26 个`);
    assert.equal(p.movers.length, 0, k + '：规格写的是没有会动的东西');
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

test('海味干货：门前一排四个敞口麻袋（虾米、瑶柱、香菇、红枣）；后墙玻璃罐墙二十四个罐子；左墙参茸柜的红布上六根人参；天花两排鱼干；老板在电子秤后面称货，三个拎菜篮的阿姨挑货、讲价', () => {
  const p = planOf('shop/dried'), X = p.w / 2, Z = p.d / 2;
  for (const [n, layer, min] of [['dried goods sack', 'std', 4], ['glass jar wall', 'std', 1], ['ginseng cabinet', 'std', 1], ['hanging dried fish', 'ceil', 1], ['digital scale', 'std', 1], ['counter', 'std', 1], ['bamboo sieve table', 'std', 1], ['gift box rack', 'std', 1], ['plastic stool', 'std', 1]] as [string, Item['layer'], number][])
    assert.ok(count(p, n, layer) >= min, `干货铺的${n}(${layer}）不到 ${min} 件`);
  assert.equal(count(p, 'dried goods sack'), 4);
  /* 原来进去是水产市场的档口或者药房：那几样家具一件都不许留 */
  for (const n of ['store shelf', 'island case', 'fish tank', 'ice table', 'glass case', 'freezer case', 'drink fridge']) assert.equal(count(p, n), 0, '干货铺里不该有' + n);
  /* 麻袋：每个一只麻布袋身、袋里冒尖的一堆货；四个装的货各不一样，虾米、瑶柱、香菇都有；在屋子前半截排成一排 */
  const sacks = named(p, 'dried goods sack'), goods = sacks.map((it) => it.parts.find((x) => x.g === 'sph' && SACK_GOODS.includes(x.c))?.c);
  for (const it of sacks) assert.ok(it.parts.some((x) => x.g === 'cyl' && x.c === SACK), '麻袋没有麻布袋身');
  assert.deepEqual([...new Set(goods)].sort(), [...SACK_GOODS].sort(), '四个麻袋装的是四样货'); for (const c of SACK_GOODS.slice(0, 3)) assert.ok(goods.includes(c), '虾米、瑶柱、香菇都要有');
  const centers = sacks.map((it) => mid(itemFoot(it))).sort((a, b) => a[0] - b[0]);
  assert.deepEqual(centers.map((c) => c.map((n) => Math.round(n * 100) / 100)), SACKS_AT); assert.equal(new Set(centers.map((c) => c[1])).size, 1, '四个麻袋排成一排'); assert.ok(centers[0][1] > Z / 2, '麻袋在前面');
  for (let i = 1; i < 4; i++) assert.ok(centers[i][0] - centers[i - 1][0] <= 0.8, '麻袋一个挨一个');
  /* 玻璃罐墙：背靠后墙；四层各六个罐子，每个罐子一段货、一段空玻璃、一个红盖子；货至少六种颜色 */
  const jars = named(p, 'glass jar wall')[0], jf = itemFoot(jars); assert.ok(jf[1] < -Z + 0.01, '玻璃罐墙靠后墙');
  assert.equal(jars.parts.filter((x) => x.g === 'cyl' && x.c === GLASS).length, 24, '二十四个罐子'); assert.equal(jars.parts.filter((x) => x.g === 'cyl' && x.c === JAR_LID).length, 24, '每个罐子一个盖子');
  const fills = jars.parts.filter((x) => x.g === 'cyl' && JAR_GOODS.includes(x.c)); assert.equal(fills.length, 24); assert.ok(new Set(fills.map((x) => x.c)).size >= 6, '罐子里的货至少六种');
  /* 参茸柜：背靠左墙、正面朝屋里；台面一块红布，红布上躺着六根人参 */
  const ginseng = named(p, 'ginseng cabinet')[0]; assert.ok(itemFoot(ginseng)[0] < -X + 0.05, '参茸柜靠左墙');
  const cloth = ginseng.parts.find((x) => x.g === 'box' && x.c === '#b71c1c'); assert.ok(cloth, '参茸柜上没有红布'); const clothTop = partBox(cloth)[4];
  const roots = ginseng.parts.filter((x) => x.c === ROOT); assert.equal(roots.length, 6, '六根人参'); for (const x of roots) assert.ok(partBox(x)[1] >= clothTop - 1e-9, '人参躺在红布上');
  /* 鱼干：两排挂在天花上，每排一根竹竿、一串串鱼干，最低的也在 2.3 米以上 */
  assert.equal(count(p, 'hanging dried fish', 'ceil'), 2); const fish = named(p, 'hanging dried fish').flatMap((it) => it.parts.filter((x) => x.g === 'sph' && FISH.includes(x.c)));
  assert.ok(fish.length >= 30, '鱼干 ' + fish.length); for (const it of named(p, 'hanging dried fish')) for (const x of it.parts) assert.ok(partBox(x)[1] >= 2.3, '鱼干挂得太低');
  /* 电子秤：一块亮着的读数屏；老板（店老板，行当表第二位）站在秤后面面朝客人，伙计（店员）站在柜台后面 */
  const scale = footOfName(p, 'digital scale'), desk = footOfName(p, 'counter'), [clerk, boss] = p.stand;
  assert.ok(named(p, 'digital scale')[0].parts.some((x) => x.glow && x.c === '#ff5a4d'), '秤上有亮着的读数屏');
  assert.ok(!boss.on && gap(boss.x, boss.z, scale) < 0.5 && boss.z < scale[1] && (boss.ry || 0) === 0, '老板在电子秤后面'); assert.ok(gap(clerk.x, clerk.z, desk) < 0.5 && clerk.z < desk[1] && (clerk.ry || 0) === 0, '伙计在柜台后面');
  /* 三个拎菜篮的阿姨：一个在秤前讲价、一个在麻袋前挑、一个在竹筛台前看 */
  const aunties = guests(p).filter((s) => s.hold === 'basket'); assert.ok(aunties.length >= 3, '拎菜篮的阿姨 ' + aunties.length);
  assert.ok(aunties.some((s) => gap(s.x, s.z, scale) < 0.6 && facing(s, ...mid(scale), 10)), '要有一个在秤前讲价');
  assert.ok(aunties.some((s) => sacks.some((it) => gap(s.x, s.z, itemFoot(it)) < 0.6 && facing(s, mid(itemFoot(it))[0], mid(itemFoot(it))[1], 40))), '要有一个在麻袋前挑货');
  const sieve = footOfName(p, 'bamboo sieve table'); assert.ok(aunties.some((s) => gap(s.x, s.z, sieve) < 0.7 && facing(s, ...mid(sieve), 30)), '要有一个在竹筛台前');
  /* 坐在塑料凳上的客人面朝参茸柜看人参 */
  const stool = footOfName(p, 'plastic stool'); assert.ok(p.stand.some((s) => s.a === 'Sitting' && gap(s.x, s.z, stool) < 1e-9 && facing(s, ...mid(itemFoot(ginseng)), 5)), '塑料凳上的人面朝参茸柜');
});

test('鲜肉菜店：后墙一条鲜肉柜，切肉的戴红帽站在后面；三个阶梯菜架；称重台、冷藏柜（鸡蛋、豆腐）、两个收银台、一摞购物篮、红色的打折牌都在；四个拎篮子的下班族', () => {
  const p = planOf('shop/fresh'), X = p.w / 2, Z = p.d / 2;
  for (const [n, layer, min] of [['fresh meat case', 'std', 1], ['vegetable rack', 'std', 3], ['weigh station', 'std', 1], ['refrigerated case', 'std', 1], ['checkout counter', 'std', 2], ['shopping baskets', 'std', 1], ['plastic stool', 'std', 1], ['sale sign', 'wall', 1], ['meat hooks', 'wall', 1]] as [string, Item['layer'], number][])
    assert.ok(count(p, n, layer) >= min, `鲜肉菜店的${n}(${layer}）不到 ${min} 件`);
  assert.equal(count(p, 'vegetable rack'), 3); assert.equal(count(p, 'checkout counter'), 2);
  /* 原来进去是水果店：水果摊、西瓜、货架、冷柜一件都不许留 */
  for (const n of ['fruit stand', 'watermelon', 'store shelf', 'low shelf', 'freezer case', 'drink fridge']) assert.equal(count(p, n), 0, '鲜肉菜店里不该有' + n);
  /* 鲜肉柜：靠后、两排一块块的肉（至少十二块），前面一块亮着的玻璃；切肉的（店老板，行当表第二位）戴红帽站在柜子后面 */
  const meat = named(p, 'fresh meat case')[0], mf = itemFoot(meat); assert.ok(mf[1] < -Z + 1, '鲜肉柜靠后墙'); assert.ok(mf[2] - mf[0] >= 3, '鲜肉柜是长长的一条');
  assert.ok(meat.parts.filter((x) => x.g === 'sph' && MEAT.includes(x.c)).length >= 12, '肉柜里的肉'); assert.ok(meat.parts.some((x) => x.glow && x.c === '#d9f3ff'), '肉柜前面一块亮玻璃');
  const [cashier, butcher] = p.stand; assert.equal(butcher.hat, 'cap:#d32f2f', '切肉的戴红帽'); assert.ok(gap(butcher.x, butcher.z, mf) < 0.5 && butcher.z < mf[1] && (butcher.ry || 0) === 0, '切肉的站在鲜肉柜后面');
  /* 收银的（店员，夜里留下的那一位）站在一个收银台和右墙之间 */
  const desks = named(p, 'checkout counter').map(itemFoot); assert.ok(desks.some((f) => cashier.x > f[2] && gap(cashier.x, cashier.z, f) < 0.6), '收银的在收银台后面');
  /* 两个收银台里一个是自助的：一块亮屏朝着客人，有人站在它前面用手机扫码 */
  const self = named(p, 'checkout counter').filter((it) => it.parts.some((x) => x.glow && x.c === '#9fd8ff')); assert.equal(self.length, 1, '一个自助收银台');
  const sf = itemFoot(self[0]); assert.ok(guests(p).some((s) => s.hold === 'phone' && s.x < sf[0] && gap(s.x, s.z, sf) < 0.6 && facing(s, ...mid(sf), 10)), '有人在自助收银台扫码');
  /* 三个阶梯菜架：每个三级台阶（0.42、0.72、1.02 米高），一级级往后升高，每个至少十二堆菜 */
  for (const it of named(p, 'vegetable rack')) {
    const steps = it.parts.filter((x) => x.g === 'box' && x.s[0] >= 2).map((x) => Math.round(partBox(x)[4] * 100) / 100).sort((a, b) => a - b); assert.deepEqual(steps, [0.42, 0.72, 1.02], '三级台阶');
    assert.ok(it.parts.filter((x) => x.g === 'sph' && VEG.includes(x.c)).length >= 12, '一个菜架至少十二堆菜');
  }
  for (const it of named(p, 'vegetable rack').filter((x) => !x.parts[0].ry)) { const z = (h: number) => it.parts.find((x) => x.g === 'box' && Math.abs(partBox(x)[4] - h) < 1e-6)!.p[2]; assert.ok(z(0.42) > z(0.72) && z(0.72) > z(1.02), '高的一级在后面'); }
  /* 冷藏柜：背靠后墙，一盒盒鸡蛋、一块块豆腐 */
  const cold = named(p, 'refrigerated case')[0]; assert.ok(itemFoot(cold)[1] < -Z + 0.01, '冷藏柜靠后墙');
  assert.ok(cold.parts.filter((x) => x.g === 'sph' && x.c === '#f5e6c8').length >= 8, '冷藏柜里的鸡蛋'); assert.ok(cold.parts.filter((x) => x.g === 'box' && x.c === '#fafafa').length >= 3, '冷藏柜里的豆腐');
  /* 打折牌：后墙上一块红牌子（只有色块） */
  const board = named(p, 'sale sign')[0], big = board.parts.reduce((a, b) => (a.s[0] * a.s[1] >= b.s[0] * b.s[1] ? a : b)); assert.equal(big.c, '#d32f2f', '打折牌是红的'); for (const x of board.parts) assert.ok(partBox(x)[2] < -Z + 0.2, '打折牌挂在后墙上');
  /* 四个拎篮子、拎袋子的下班族；一摞购物篮在门里面这一侧 */
  assert.ok(p.stand.filter((s) => !s.staff && (s.hold === 'basket' || s.hold === 'bag')).length >= 4, '拎篮子的客人'); assert.ok(mid(footOfName(p, 'shopping baskets'))[0] > X / 2, '购物篮在门这一侧');
});

test('湖边小卖部：后墙泳圈墙上十二个泳圈（彩色大圆套深色小圆）；泳衣架、拖鞋架、卧式冷饮冰柜、沙滩玩具筐、斜立的遮阳伞都在；老板在柜台后面，有人挑泳圈、有人买冰棍', () => {
  const p = planOf('shop/beach'), X = p.w / 2, Z = p.d / 2;
  for (const [n, layer, min] of [['swim ring wall', 'wall', 1], ['swimsuit rack', 'std', 1], ['flip-flop rack', 'std', 1], ['cold drink freezer', 'std', 1], ['beach toy bin', 'std', 1], ['beach umbrella', 'std', 1], ['counter', 'std', 1], ['drink fridge', 'std', 1]] as [string, Item['layer'], number][])
    assert.ok(count(p, n, layer) >= min, `小卖部的${n}(${layer}）不到 ${min} 件`);
  /* 原来进去是普通便利店：货架、矮货架、冷柜、收银台一件都不许留 */
  for (const n of ['store shelf', 'low shelf', 'freezer case', 'checkout counter']) assert.equal(count(p, n), 0, '小卖部里不该有' + n);
  /* 泳圈墙：贴后墙；十二个泳圈，每个中间一个更小的深色圆，在它前面一点；两排；至少六种颜色 */
  const wall = named(p, 'swim ring wall')[0], rings = wall.parts.filter((x) => x.g === 'cyl' && RINGS.includes(x.c)), holes = wall.parts.filter((x) => x.g === 'cyl' && x.c === RING_HOLE);
  assert.equal(rings.length, 12, '十二个泳圈'); assert.equal(holes.length, 12, '每个泳圈中间一个深色的圆'); assert.ok(new Set(rings.map((x) => x.c)).size >= 6);
  for (const r of rings) { const h = holes.find((x) => x.p[0] === r.p[0] && x.p[1] === r.p[1]); assert.ok(h && h.s[0] < r.s[0] && h.p[2] > r.p[2], `(${r.p[0]}, ${r.p[1]}) 那个泳圈中间没有深色的圆`); }
  assert.equal(new Set(rings.map((x) => x.p[1])).size, 2, '两排'); for (const x of wall.parts) assert.ok(partBox(x)[5] < -Z + 0.2, '泳圈墙贴着后墙');
  /* 泳衣架上七件泳衣；拖鞋架背靠左墙，二十四只拖鞋 */
  assert.equal(named(p, 'swimsuit rack')[0].parts.filter((x) => x.g === 'box' && SUITS.includes(x.c)).length, 7, '七件泳衣');
  const slip = named(p, 'flip-flop rack')[0]; assert.ok(itemFoot(slip)[0] < -X + 0.05, '拖鞋架靠左墙'); assert.equal(slip.parts.filter((x) => SLIPPERS.includes(x.c)).length, 24, '十二双拖鞋');
  /* 冷饮冰柜是卧式的：不到一米高，横着比竖着长，盖子是亮的玻璃 */
  const fz = named(p, 'cold drink freezer')[0], ff = itemFoot(fz); assert.ok(top(fz) < 1 && ff[2] - ff[0] > ff[3] - ff[1], '冷饮冰柜是卧式的'); assert.ok(fz.parts.some((x) => x.glow && x.c === '#bfe3f2'), '玻璃推拉盖');
  /* 遮阳伞：斜插的伞杆，伞面在 1.6 米以上，立在屋子前半截的墙角 */
  const um = named(p, 'beach umbrella')[0]; assert.ok(um.parts.some((x) => x.g === 'cyl' && !!x.rz), '伞杆是斜的'); assert.ok(um.parts.filter((x) => x.g === 'sph' && x.c === '#e53935').every((x) => partBox(x)[1] >= 1.6), '伞面太低');
  assert.ok(mid(itemFoot(um))[1] > 0 && itemFoot(um)[0] < -X + 0.6, '遮阳伞在前面的墙角');
  /* 老板（店老板，行当表第二位）在柜台和右墙之间；店员抱着一箱泳圈在泳圈墙前补货 */
  const desk = footOfName(p, 'counter'), [clerk, boss] = p.stand; assert.ok(boss.x > desk[2] && gap(boss.x, boss.z, desk) < 0.6, '老板在柜台后面');
  assert.ok(clerk.hold === 'box' && clerk.z < -Z + 1 && clerk.ry === P, '店员在泳圈墙前补货');
  /* 两个以上的客人面朝泳圈墙挑泳圈；一个拿着冰棍站在冷饮冰柜前 */
  assert.ok(guests(p).filter((s) => s.z < -Z + 1.3 && s.ry === P).length >= 2, '挑泳圈的客人'); assert.ok(guests(p).some((s) => s.hold === 'cup' && gap(s.x, s.z, ff) < 0.7 && facing(s, ...mid(ff), 10)), '买冰棍的');
});

test('一间一个样子：占地家具的名字和全城别的每一间都不一样，三间之间也不一样；摆法也不同；和原来那几间（水产档口、药房、水果店、便利店）最多共用一样家具', () => {
  const sigs = KEYS.map((k) => stdSig(planOf(k))), shapes = KEYS.map((k) => shapeOf(planOf(k)));
  assert.equal(new Set(sigs).size, 3); assert.equal(new Set(shapes).size, 3);
  for (const r of ROOM_REFS) { if ((KEYS as string[]).includes(refKey(r))) continue; const p = roomPlan(r, 0), s = stdSig(p);
    assert.ok(!sigs.includes(s), `${refKey(r)} 摆的家具名字和 M13 的一间一模一样：${s}`); assert.ok(!shapes.includes(shapeOf(p)), `${refKey(r)} 的摆法和 M13 的一间一样`); }
  for (const [k, old] of [['shop/dried', { kind: 'market', v: 'fish' }], ['shop/dried', { kind: 'shop', v: 'pharmacy' }], ['shop/fresh', { kind: 'shop', v: 'fruit' }], ['shop/beach', { kind: 'shop' }]] as [Key, RoomRef][]) {
    const was = new Set(roomPlan(old, 0).items.filter((it) => it.layer === 'std').map((it) => it.n)), now = stdSig(planOf(k)).split('|');
    assert.ok(now.filter((n) => was.has(n)).length <= 1, `${k} 和原来那间 ${refKey(old)} 还有好几样一样的家具：${now.filter((n) => was.has(n))}`);
  }
});

test('装扮的空位和玩家的站位：贴墙、地面都找得到；合适的每件摆设放上去都守规矩；玩家有六个站位，第 0 个在门这一侧的前排；每间至少一件事可做', () => {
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
  }
  /* 干货铺和鲜肉菜店的塑料凳排得上“坐一会儿”、真的坐得上去；小卖部的饮料冰箱排得上“买瓶水” */
  for (const k of ['shop/dried', 'shop/fresh'] as Key[]) assert.ok(spotsOf(planOf(k)).some((s) => s.thing.n === 'plastic stool' && s.thing.label === 'Sit a while' && !!s.seat), k + ' 的塑料凳排不上“坐一会儿”');
  assert.ok(spotsOf(planOf('shop/beach')).some((s) => s.thing.n === 'drink fridge' && s.thing.label === 'Buy water'), '小卖部的饮料冰箱排不上“买瓶水”');
});

/* 接上以后才跑：ROOM_REFS 里有了这三间（总装的人改完 venues.ts 的招牌规则和 qdm 那一行、venueRooms.ts 的分派） */
const wired = KEYS.every((k) => ROOM_REFS.some((r) => refKey(r) === k));
const indexOf = (d: keyof typeof LAYOUTS, sign: string) => { const i = LAYOUTS[d]().blds.findIndex((b) => b.sign === sign); assert.ok(i >= 0, `${d} 街上没有「${sign}"`); return i; };
test('接上以后：roomPlan 搭出来的就是这三间；只挂招牌的三栋海味铺进去是干货铺；老街区那家连锁的鲜肉菜店进去是鲜肉菜店；别的招牌不受影响', { skip: !wired }, () => {
  for (const k of KEYS) for (const seed of [0, 7]) { const m = MINE[k]; assert.equal(fingerprint(roomPlan({ kind: m.kind, v: m.v }, seed)), fingerprint(planOf(k)), `roomPlan(${k}, ${seed}) 不是这一间`); }
  for (const sign of ['Dried Goods', 'Ginseng & Dried Goods', 'Dried Goods & Ginseng', 'Ginseng · Dried Seafood']) assert.deepEqual(roomOfSign(sign, 10), { kind: 'shop', v: 'dried' }, sign);
  for (const sign of ['Swimwear · Kiosk', 'Corner Store · Swim Rings']) assert.deepEqual(roomOfSign(sign, 10), { kind: 'shop', v: 'beach' }, sign);
  for (const [d, sign] of [['zhongying', 'Dried Goods'], ['zhongying', 'Ginseng & Dried Goods']] as [keyof typeof LAYOUTS, string][]) { const v = bldInside(d, indexOf(d, sign)); assert.ok(v, sign); assert.deepEqual([v.kind, v.v, v.title], ['shop', 'dried', sign]); }
  const qdm = insideOfPlace('village', 'qdm'); assert.ok(qdm); assert.deepEqual([qdm.kind, qdm.v, qdm.title], ['shop', 'fresh', PLACE_DEFS.qdm.name]);
  /* 别的招牌不受影响：海鲜市场还是水产市场，大药房还是药房，水果店还是水果店，士多还是便利店 */
  assert.deepEqual(roomOfSign('Fish Market', 10), { kind: 'market', v: 'fish' }); assert.deepEqual(roomOfSign('Pharmacy', 10), { kind: 'shop', v: 'pharmacy' }); assert.deepEqual(roomOfSign('Fruit Shop', 10), { kind: 'shop', v: 'fruit' }); assert.deepEqual(roomOfSign('Corner Store', 10), { kind: 'shop' });
});
/* 门上的招牌（M8 的 doorRoom.ts）里有了这两行才跑：士嘉堡“海味干货”那扇门、伍德拜恩沙滩和皮克灵两家卖泳圈的小卖部 */
const doorWired = DOOR_RULES.some(([pl, , r]) => pl === 'fishmkt' && r.v === 'dried') && DOOR_RULES.some(([pl, , r]) => pl === 'store' && r.v === 'beach');
test('接上以后：士嘉堡的海味干货那扇门进去是干货铺、海鲜市场那扇门不变；两家卖泳圈的小卖部进去是湖边小卖部，全城别的便利店门一扇都没被带过来', { skip: !wired || !doorWired }, () => {
  /* 2026-11-27 "the sixty places": the smokehouse (the fish market's second door) and the beach shop are scenery now, so nobody walks into these two rooms from a street.
     Their rows are asked directly, for the doors of the streets as built (RAW_STREETS); the doors that are still open are walked into as before */
  const rawDoor = (d: keyof typeof RAW_STREETS, sign: string, place: string) => { const i = indexOf(d, sign), b = RAW_STREETS[d]().blds[i]; assert.equal(b.sign, sign); assert.equal(b.place, place, `${d}: ${sign}`); assert.equal(LAYOUTS[d]().blds[i].place, undefined, `${d}: ${sign} is scenery now`); return roomOfDoor(place, sign, d); };
  assert.deepEqual(rawDoor('yantian', 'Smokehouse · Dried Goods', 'fishmkt'), { room: { kind: 'shop', v: 'dried' } });
  const fish = insideOfPlace('yantian', 'fishmkt', undefined, indexOf('yantian', 'Fish Market')); assert.ok(fish); assert.deepEqual([fish.kind, fish.v], ['market', 'fish'], '海鲜市场那扇门还是水产市场'); assert.deepEqual(insideOfPlace('yantian', 'fishmkt'), fish);
  assert.deepEqual(rawDoor('meisha', 'Beach Shop · Swimwear', 'store'), { room: { kind: 'shop', v: 'beach' } });
  let others = 0, open = 0;
  for (const [d, make] of Object.entries(RAW_STREETS)) { const live = LAYOUTS[d as keyof typeof LAYOUTS]().blds; make().blds.forEach((b, i) => {
    if ((b.place !== 'store' && b.place !== 'fishmkt') || /Swimwear|Swim Ring|Dried Seafood|Dried Goods/.test(b.sign || '')) return;
    const r = roomOfDoor(b.place, b.sign, d)?.room || venues.roomOfPlace(b.place); others++; assert.ok(r && r.v !== 'beach' && r.v !== 'dried', `${d} 的「${b.sign}」不该进这两间`);
    if (live[i].place === b.place) { const v = insideOfPlace(d, b.place, undefined, i); open++; assert.ok(v && v.v !== 'beach' && v.v !== 'dried', `${d} 的「${b.sign}」不该进这两间`); }
  }); }
  assert.ok(others >= 5, '别的便利店和海鲜市场门 ' + others); assert.equal(open, 2, 'still open: the corner store in Parkdale and the Port Lands fish market');
});
/* 背景声按变体走（M8 加的 soundOf）：三间都是店里本来的安静，不用往 SOUND_V 里加 */
const sound = venues as unknown as { soundOf?: (kind: RoomKind, v?: string) => Amb };
test('接上以后：三间听起来都是安静的小店', { skip: !sound.soundOf }, () => {
  for (const k of KEYS) assert.equal(sound.soundOf!('shop', MINE[k].v), 'quiet', k);
});

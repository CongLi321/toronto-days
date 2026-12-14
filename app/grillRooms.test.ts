// 烧烤店和海鲜大排档重搭的两间屋子（rooms/grillRooms.ts，spec-match.md 3.5 的 M25 两行和 4.2 的 M25）：接线以前就能查。
// 查的和接线以后 venues.test.ts、roomDress.test.ts、roomUse.test.ts 对每间屋子查的是同一套（不穿模、不闪、人站的位置、装扮的空位、玩家的站位、能用的点），
// 再加这两间自己的：规格里钉的家具和件数、别的测试认的名字（烤炉、冰鲜台、鱼缸、饮料柜）、师傅站在炉子后面朝外烤、老板站在秤后面称海鲜、坐着吃的人都坐在凳子上朝着桌子。
// 最后两组等总装的人接上以后才跑（现在跳过）：roomPlan 给的就是这两间，木屋烧烤、老街区的烧烤、几家海鲜大排档进去是它们，烧烤的背景声是 sizzle。
import test from 'node:test';
import assert from 'node:assert/strict';
import { refKey, shapeOf } from './buildings';
import { insideOfPlace } from './placeInside';
import { P, bx, type Rm } from './roomKit';
import { faults, fingerprint, gapTo, itemFoot, partBox, type Foot4 } from './roomChecks';
import { FLOOR_MIX, FLOOR_TINTS, WALL_MIX, WALL_TINTS, floorSpots, mirrorPlan, tint, wallSpots } from './roomDress';
import { PROP_LIMIT, SIGN_PROPS, bigPropsFor, propItem, smallPropsFor } from './roomProps';
import { spotsOf, visitorSpots } from './roomUse';
import { BBQ_TABLES, BENCH_SEATS, GRILL, ROUND_TABLES, SCALE, STOOL_DEG, TANK_X, TANK_Z, bbqRoom, benchSeat, roundSeat, seafoodHall } from './rooms/grillRooms';
import type { Amb } from './sfx';
import * as venues from './venues';
import { ROOM_INFO, ROOM_REFS, ROOM_SOUND, roomOfSign } from './venues';
import { roomPlan, type Item, type RoomPlan, type Stand } from './venueRooms';

const MINE = { bbq: bbqRoom, seafood: seafoodHall };
type V = keyof typeof MINE;
const VARIANTS: V[] = ['bbq', 'seafood'];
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
const overlaps = (a: Foot4, b: Foot4) => a[0] < b[2] && b[0] < a[2] && a[1] < b[3] && b[1] < a[3];
const rectGap = (a: Foot4, b: Foot4) => Math.hypot(Math.max(b[0] - a[2], 0, a[0] - b[2]), Math.max(b[1] - a[3], 0, a[1] - b[3]));
/** 站在 (x, z)、朝 ry 的人，是不是面朝 (tx, tz)：朝向和连线的夹角不到 25 度 */
const facing = (s: { x: number; z: number; ry?: number }, tx: number, tz: number) => { const dx = tx - s.x, dz = tz - s.z, L = Math.hypot(dx, dz), ry = s.ry || 0; return (Math.sin(ry) * dx + Math.cos(ry) * dz) / L > Math.cos((25 * P) / 180); };
/** 面朝一件家具：朝着它占地里离自己最近的那一点 */
const facingFoot = (s: Stand, f: Foot4) => facing(s, Math.max(f[0], Math.min(f[2], s.x)), Math.max(f[1], Math.min(f[3], s.z)));
const everyone = (p: RoomPlan) => [...p.stand, ...p.extras];
const seated = (p: RoomPlan) => everyone(p).filter((s) => s.a === 'Sitting');

test('两间都搭得出来，每次搭出来一模一样；大小、门、墙色、地色、灯照这份设计', () => {
  for (const v of VARIANTS) { assert.equal(fingerprint(planFrom(MINE[v](), v)), fingerprint(planOf(v)), v + ' 两次搭出来不一样'); assert.equal(MINE[v]().own, true, v + '：自己把背景人排好了（own），不走 EXTRA'); }
  const b = planOf('bbq'), s = planOf('seafood');
  assert.deepEqual([b.w, b.d, b.h, b.walls], [13, 8.4, 3.6, 'all']); assert.ok(Math.abs(b.door - 2.2) < 1e-9, '烧烤的门在右墙 z 2.2');
  assert.deepEqual([s.w, s.d, s.h, s.door, s.walls], [15, 9.5, 4, 2.75, 'all']);
  assert.deepEqual([b.wall, b.floor, b.light], ['#a9805a', '#6e6862', { amb: 1.0, point: 7, tint: '#ffd6a0' }], '烧烤：木头色的墙、暖光');
  assert.deepEqual([s.wall, s.floor, s.light.tint], ['#e3ecef', '#8e979b', '#f2f7ff'], '大排档：浅色瓷砖墙、水泥地、日光灯的冷光');
  for (const p of [b, s]) assert.equal(count(p, 'overhead light'), 0, p.v + ' 用自己的灯（灯泡串、日光灯），不要普通顶灯');
});

test('守规矩：原样和左右对调都不穿模、不闪、人站得对；大小、件数、零件在限度里，两间都没有会动的东西', () => {
  for (const v of VARIANTS) {
    const p = planOf(v), nm = 'eatery/' + v;
    assert.deepEqual(faults(p), [], nm); assert.deepEqual(faults(mirrorPlan(p), { doorLeft: true }), [], nm + '（左右对调）');
    assert.ok(p.w >= 8 && p.w <= 17 && p.d >= 6.5 && p.d <= 10.5 && p.h >= 3 && p.h <= 7, nm + ' 的大小');
    assert.ok(p.items.length >= 8, nm + ' 摆设太少'); assert.ok(partsOf(p) <= 900 - 26, `${nm} 零件 ${partsOf(p)}，装扮还要再加 26 个`);
    assert.equal(p.movers.length, 0, nm + '：规格写的是没有会动的东西');
    /* 装扮要混墙色和地板色：颜色得是 #rrggbb，混出来六个墙色、五个地板色各不相同 */
    assert.match(p.wall, /^#[0-9a-f]{6}$/i); assert.match(p.floor, /^#[0-9a-f]{6}$/i);
    assert.equal(new Set(WALL_TINTS.map((t) => tint(p.wall, t, WALL_MIX))).size, 6, nm); assert.equal(new Set(FLOOR_TINTS.map((t) => tint(p.floor, t, FLOOR_MIX))).size, 5, nm);
    /* 不是左右对称的：对调出来是另一个样子，装扮的“对调”才算数 */
    assert.notEqual(fingerprint(mirrorPlan(p), { colours: false }), fingerprint(p, { colours: false }), nm + ' 对调以后和原来一样');
  }
});

test('人：上班的正好两个、排在最前面（店老板、服务员），服务员端着杯子来回走；客人至少四个；坐着吃的烧烤十个、大排档十二个，个个坐在凳子上、朝着自己那张桌子', () => {
  assert.deepEqual(ROOM_INFO.eatery.roles, ['Owner', 'Server'], '行当表还是这两位：第一个位置给老板，第二个给服务员');
  for (const v of VARIANTS) {
    const p = planOf(v), nm = 'eatery/' + v;
    assert.equal(p.stand.filter((s) => s.staff).length, 2, nm + ' 上班的'); assert.ok(p.stand[0].staff && p.stand[1].staff, nm + '：上班的两个位置排在最前面');
    const waiter = p.stand[1]; assert.equal(waiter.hold, 'cup', nm + '：服务员端着杯子'); assert.ok(waiter.walk && Math.hypot(waiter.walk[0] - waiter.x, waiter.walk[1] - waiter.z) >= 1.5, nm + '：服务员在走');
    assert.ok(p.stand.length - 2 >= 4, nm + ' 客人的位置'); assert.ok(p.extras.length >= 1, nm + ' 背景人');
    for (const s of seated(p)) assert.ok(s.on && !s.staff && !s.walk, nm + '：坐着的人在凳子上，不走动、不是店员');
  }
  /* 烧烤：十个人坐在长木桌两边的塑料凳上，靠后一排朝镜头、靠前一排背对镜头，都朝着桌子 */
  const b = planOf('bbq'), bs = seated(b), benchAll = BBQ_TABLES.flatMap((_, k) => BENCH_SEATS.map((__, i) => benchSeat(k, i)));
  assert.equal(bs.length, 10, '十个夜里吃烧烤的');
  for (const s of bs) { const seat = benchAll.find(([x, z]) => x === s.x && z === s.z); assert.ok(seat, `(${s.x}, ${s.z}) 不在哪张桌子的凳子上`); assert.equal(s.ry, seat[2]);
    const k = BBQ_TABLES.findIndex(([x, z]) => Math.abs(s.x - x) <= 0.8 + 1e-9 && Math.abs(s.z - z) < 0.7); assert.ok(k >= 0 && facing(s, s.x, BBQ_TABLES[k][1]), `(${s.x}, ${s.z}) 没朝着桌子`); }
  assert.equal(new Set(bs.map((s) => s.x + ',' + s.z)).size, bs.length, '两个人坐了同一张凳子');
  /* 大排档：十二个人围着五张圆桌，坐在离桌心一米的凳子上，面朝桌心 */
  const sf = planOf('seafood'), ss = seated(sf), roundAll = ROUND_TABLES.flatMap((_, k) => STOOL_DEG.map((d) => ({ k, at: roundSeat(k, d) })));
  assert.equal(ss.length, 12, '十二个食客');
  for (const s of ss) { const seat = roundAll.find(({ at: [x, z] }) => x === s.x && z === s.z); assert.ok(seat, `(${s.x}, ${s.z}) 不在哪张圆桌的凳子上`); assert.equal(s.ry, seat.at[2]);
    const [cx, cz] = ROUND_TABLES[seat.k]; assert.ok(Math.abs(Math.hypot(s.x - cx, s.z - cz) - 1) < 0.02 && facing(s, cx, cz), `(${s.x}, ${s.z}) 没朝着桌心`); }
  assert.equal(new Set(ss.map((s) => s.x + ',' + s.z)).size, ss.length, '两个人坐了同一张凳子');
  assert.ok(ROUND_TABLES.every((_, k) => ss.some((s) => Math.hypot(s.x - ROUND_TABLES[k][0], s.z - ROUND_TABLES[k][1]) < 1.1)), '五张桌子都有人在吃');
});

test('烧烤：长炭炉叫“烤炉”，师傅站在炉子后面朝外烤，炉上排烟罩、罩下有烟；串串冰柜前有人挑串；饮料柜、啤酒箱堆、收银台、四张长木桌；不再是白色快餐店', () => {
  const p = planOf('bbq'), Z = p.d / 2;
  for (const [n, layer, min] of [['grill', 'std', 1], ['skewer freezer', 'std', 1], ['drink cooler', 'std', 1], ['beer case pile', 'std', 1], ['wooden table', 'std', 3], ['checkout counter', 'std', 1], ['range hood', 'ceil', 1], ['smoke', 'ceil', 1],
    ['menu board', 'wall', 1], ['string lights', 'ceil', 2]] as [string, Item['layer'], number][]) assert.ok(count(p, n, layer) >= min, `烧烤的${n}(${layer}）不到 ${min} 件`);
  assert.equal(count(p, 'wooden table'), 4, '四张长木桌'); assert.equal(count(p, 'grill'), 1);
  for (const n of ['food pass', 'dining table', 'small table', 'kitchen window', 'sterilizer cabinet']) assert.equal(count(p, n), 0, `还留着快餐店的${n}`);
  /* 烤炉：三米多长，一槽发亮的炭，炭上架着十几根串；在桌子后面 */
  const grill = named(p, 'grill')[0], gf = itemFoot(grill), coal = grill.parts.find((x) => x.glow && x.c === '#ff5a36');
  assert.ok(coal, '炉子里没有发亮的炭'); assert.ok(gf[2] - gf[0] >= 3.0, '长炭炉不够长 ' + gf);
  assert.ok(grill.parts.filter((x) => x.g === 'box' && x.c === '#c9a36b').length >= 10, '炭上架着的串不到十根');
  for (const t of named(p, 'wooden table')) assert.ok(itemFoot(t)[1] > gf[3] + 0.5, '桌子要在炉子前面，留出过道');
  /* 师傅：上班的第一个，站在炉子和后墙之间，在炉子的长度以内，脸朝屋里 */
  const cook = p.stand[0]; assert.ok(cook.staff && (cook.ry || 0) === 0, '师傅脸朝屋里'); assert.ok(cook.z < gf[1] && cook.z > -Z && cook.x > gf[0] && cook.x < gf[2], `师傅不在炉子后面 (${cook.x}, ${cook.z})`);
  assert.ok(Math.abs(GRILL.x - (gf[0] + gf[2]) / 2) < 0.3, 'GRILL 记的就是炉子的位置');
  /* 排烟罩罩住整条炭，底比炉子高、碰不到人；烟在炭和罩子之间 */
  const hood = partBox(named(p, 'range hood')[0].parts[0]), cb = partBox(coal);
  assert.ok(hood[0] <= cb[0] && hood[3] >= cb[3] && hood[2] <= cb[2] && hood[5] >= cb[5] && hood[1] >= 1.9, '排烟罩没罩住整条炭 ' + hood);
  for (const part of named(p, 'smoke')[0].parts) { const b = partBox(part); assert.ok(b[1] >= 1.9 && part.p[1] < hood[4] && part.p[0] > gf[0] && part.p[0] < gf[2], '烟不在炉子和罩子之间'); }
  /* 串串冰柜：挑串的客人拿着菜篮站在它前面，面朝它 */
  const cooler = footOfName(p, 'skewer freezer'), picker = p.stand.find((s) => !s.staff && s.hold === 'basket');
  assert.ok(picker && gapTo(picker.x, picker.z, cooler) < 0.8 && facingFoot(picker, cooler), '串串冰柜前没有挑串的人');
  /* 服务员从冰柜那头走到桌子边 */
  const w = p.stand[1], end = w.walk!; assert.ok(gapTo(w.x, w.z, cooler) < 1.5 || gapTo(w.x, w.z, footOfName(p, 'drink cooler')) < 1.5, '服务员不是从冰柜那头出发');
  assert.ok(named(p, 'wooden table').some((t) => gapTo(end[0], end[1], itemFoot(t)) < 1.0), '服务员没走到桌子边');
  /* 饮料柜、啤酒箱堆、收银台、串串冰柜靠着后墙；啤酒箱绿黄两色 */
  for (const n of ['drink cooler', 'beer case pile', 'skewer freezer']) assert.ok(footOfName(p, n)[1] < -Z + 0.15, n + ' 没靠着后墙');
  const crates = new Set(named(p, 'beer case pile')[0].parts.filter((x) => x.g === 'box').map((x) => x.c)); assert.ok(crates.has('#2e7d32') && crates.has('#f2c200'), '啤酒箱要绿黄两色');
  /* 坐着的十个人都在木桌上：桌子的占地包着凳子 */
  for (const s of seated(p)) assert.ok(named(p, 'wooden table').some((t) => gapTo(s.x, s.z, itemFoot(t)) === 0), `(${s.x}, ${s.z}) 不在哪张木桌的凳子上`);
});

test('海鲜大排档：左墙一溜三节发亮的鱼缸，有人对着拍；冰鲜台旁边是点菜秤，老板在秤后面称、客人在秤前面等；出菜口后面灶火发亮；五张圆桌、泡沫箱堆、饮料柜', () => {
  const p = planOf('seafood'), X = p.w / 2, Z = p.d / 2;
  for (const [n, layer, min] of [['fish tank', 'std', 3], ['seafood ice table', 'std', 1], ['round table', 'std', 4], ['seafood scale', 'std', 1], ['foam cooler pile', 'std', 1], ['drink cooler', 'std', 1], ['kitchen pass', 'std', 1],
    ['kitchen window', 'wall', 1], ['stove flame', 'wall', 1], ['specials board', 'wall', 1], ['fluorescent light', 'ceil', 1]] as [string, Item['layer'], number][]) assert.ok(count(p, n, layer) >= min, `大排档的${n}(${layer}）不到 ${min} 件`);
  assert.equal(count(p, 'round table'), 5, '五张大圆桌'); assert.equal(count(p, 'fish tank'), 3, '三节鱼缸');
  for (const n of ['food pass', 'dining table', 'small table', 'sterilizer cabinet']) assert.equal(count(p, n), 0, `还留着快餐店的${n}`);
  /* 鱼缸：都贴着左墙、长边顺着墙，连成一溜（合起来四米多），每节有两层发亮的蓝色水箱和游着的东西 */
  const tanks = named(p, 'fish tank').map((it) => ({ it, f: itemFoot(it) })).sort((a, b) => a.f[1] - b.f[1]);
  for (const { it, f } of tanks) { assert.ok(f[0] < -X + 0.05 && f[3] - f[1] > f[2] - f[0], '鱼缸没顺着左墙 ' + f);
    assert.ok(it.parts.filter((x) => x.glow && x.g === 'box' && /^#(4fc3f7|29b6f6)$/.test(x.c)).length >= 2, '鱼缸要上下两层发亮的蓝色水箱'); assert.ok(it.parts.filter((x) => x.g === 'sph').length >= 4, '鱼缸里没有游着的东西'); }
  for (let i = 1; i < tanks.length; i++) assert.ok(tanks[i].f[1] - tanks[i - 1].f[3] < 0.2, '鱼缸要连成一溜');
  assert.ok(tanks[2].f[3] - tanks[0].f[1] >= 4.5, '一溜鱼缸太短'); assert.deepEqual(TANK_Z.length, 3); assert.ok(tanks.every(({ f }) => Math.abs((f[0] + f[2]) / 2 - TANK_X) < 0.05));
  const fishers = everyone(p).filter((s) => tanks.some(({ f }) => gapTo(s.x, s.z, f) < 1.0 && facingFoot(s, f)));
  assert.ok(fishers.length >= 2 && fishers.some((s) => s.hold === 'phone'), '鱼缸前要有人在看，有人拿手机拍');
  /* 冰鲜台靠后墙，点菜秤就在它旁边；老板（上班的第一个）站在秤和后墙之间朝屋里，拎袋子的客人站在秤前面朝着它 */
  const ice = footOfName(p, 'seafood ice table'), sc = footOfName(p, 'seafood scale'); assert.ok(ice[1] < -Z + 0.1, '冰鲜台没靠后墙'); assert.ok(rectGap(ice, sc) < 0.8, '点菜秤不在冰鲜台旁边');
  assert.ok(Math.abs((sc[0] + sc[2]) / 2 - SCALE.x) < 0.01 && Math.abs((sc[1] + sc[3]) / 2 - SCALE.z) < 0.05, 'SCALE 记的就是秤的位置');
  const boss = p.stand[0]; assert.ok(boss.staff && (boss.ry || 0) === 0 && boss.z < sc[1] && gapTo(boss.x, boss.z, sc) < 0.8, `老板不在秤后面 (${boss.x}, ${boss.z})`);
  const buyer = p.stand.find((s) => !s.staff && s.hold === 'bag'); assert.ok(buyer && buyer.z > sc[3] && gapTo(buyer.x, buyer.z, sc) < 0.8 && facingFoot(buyer, sc), '秤前没有等着称的客人');
  /* 出菜口靠后墙，后厨窗和灶火在它正上方的墙上，灶火是发亮的；服务员从出菜口走到桌子边 */
  const pass = footOfName(p, 'kitchen pass'), fire = partBox(named(p, 'stove flame')[0].parts[0]); assert.ok(pass[1] < -Z + 0.05, '出菜口没靠后墙');
  assert.ok(named(p, 'stove flame')[0].parts[0].glow && fire[0] < pass[2] && fire[3] > pass[0] && fire[1] > 1.1, '灶火不在出菜口上方');
  const w = p.stand[1], end = w.walk!; assert.ok(gapTo(w.x, w.z, pass) < 0.8, '服务员不是从出菜口出发'); assert.ok(named(p, 'round table').some((t) => gapTo(end[0], end[1], itemFoot(t)) < 1.0), '服务员没走到桌子边');
  /* 每张圆桌一个转盘、六张塑料凳 */
  for (const t of named(p, 'round table')) { assert.equal(t.parts.filter((x) => x.g === 'cyl' && x.s[0] === 0.18 && Math.abs(x.s[1] - 0.45) < 1e-9).length, 6, '一张圆桌六张凳子'); assert.ok(t.parts.some((x) => x.c === '#cfe3ee'), '圆桌上没有转盘'); }
  /* 饮料柜、泡沫箱堆靠后墙 */
  for (const n of ['drink cooler', 'foam cooler pile']) assert.ok(footOfName(p, n)[1] < -Z + 0.15, n + ' 没靠着后墙');
});

test('一间一个样子：占地家具的名字和全城别的种类的每一间都不一样，两间之间也不一样；摆法也不同于全城任何一间', () => {
  const mine = new Set(VARIANTS.map((v) => 'eatery/' + v)), sigs = VARIANTS.map((v) => stdSig(planOf(v))), shapes = VARIANTS.map((v) => shapeOf(planOf(v)));
  assert.notEqual(sigs[0], sigs[1]); assert.notEqual(shapes[0], shapes[1]);
  for (const r of ROOM_REFS) { if (mine.has(refKey(r))) continue; const p = roomPlan(r, 0), s = stdSig(p);
    if (r.kind !== 'eatery') assert.ok(!sigs.includes(s), `${refKey(r)} 摆的家具名字和这两间的一间一模一样：${s}`);
    assert.ok(!shapes.includes(shapeOf(p)), `${refKey(r)} 的摆法和这两间的一间一样`); }
});

test('装扮的空位、玩家的站位、能用的点：贴墙和地面的空位都够四个，合适的每件摆设放上去都守规矩，门里铺得下地垫；玩家有六个站位；烧烤排得上“买瓶水”，大排档“看鱼”“买瓶水”都排得上', () => {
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
      assert.ok(sp.length >= 1 && sp.length <= 6, tag + ' 能用的点 ' + sp.length);
      assert.ok(sp.some((s) => s.thing.n === 'drink cooler' && s.thing.label === 'Buy water'), tag + ' 排不上“买瓶水”');
      if (v === 'seafood') assert.ok(sp.some((s) => s.thing.n === 'fish tank' && s.thing.label === 'Watch the fish'), tag + ' 排不上“看鱼”'); }
  }
});

/* 接上以后才跑：总装的人在 venueRooms.ts 的 eatery 那一截接上了这两间（这两个变体本来就在 ROOM_REFS 里，所以拿 roomPlan 搭出来的是不是这里搭的来认） */
const wired = VARIANTS.every((v) => fingerprint(roomPlan({ kind: 'eatery', v }, 0)) === fingerprint(planOf(v)));
/* soundOf 是总装的人接 M8 时加进 venues.ts 的：还没加的时候是 undefined，背景声那一组跳过 */
const sound = venues as unknown as { soundOf?: (kind: venues.RoomKind, v?: string) => Amb };

test('接上以后：roomPlan 搭出来的就是这两间，十二种配色都一样；木屋烧烤、老街区的烧烤、几家海鲜大排档进去就是它们；能用的点照样排得上', { skip: !wired }, () => {
  for (const v of VARIANTS) for (const seed of [0, 7, 12]) assert.equal(fingerprint(roomPlan({ kind: 'eatery', v }, seed)), fingerprint(planOf(v)), `roomPlan(eatery/${v}, ${seed}) 不是这一间`);
  const muwu = insideOfPlace('tech', 'muwu'); assert.ok(muwu); assert.deepEqual([muwu.kind, muwu.v], ['eatery', 'bbq'], '自由村的木屋烧烤');
  assert.deepEqual(roomOfSign('BBQ', 12), { kind: 'eatery', v: 'bbq' }, '老街区挂着“烧烤”的那一栋'); assert.deepEqual(roomOfSign('Fisherman\'s Village Seafood Stalls', 12), { kind: 'eatery', v: 'seafood' });
  for (const d of ['yantian', 'dapeng']) { const one = insideOfPlace(d, 'seafood'); assert.ok(one); assert.deepEqual([one.kind, one.v], ['eatery', 'seafood'], d + ' 的海鲜大排档'); }
  const sea = spotsOf(roomPlan({ kind: 'eatery', v: 'seafood' }, 0)).map((s) => s.thing.label); assert.ok(sea.includes('Watch the fish') && sea.includes('Buy water'));
  assert.ok(spotsOf(roomPlan({ kind: 'eatery', v: 'bbq' }, 0)).some((s) => s.thing.label === 'Buy water'));
});

test('接上以后 · 背景声：烧烤是滋滋的炭火声，大排档跟着小餐馆走，是人声', { skip: !wired || !sound.soundOf }, () => {
  const soundOf = sound.soundOf!;
  assert.equal(soundOf('eatery', 'bbq'), 'sizzle'); assert.equal(soundOf('eatery', 'seafood'), ROOM_SOUND.eatery); assert.equal(ROOM_SOUND.eatery, 'crowd');
});

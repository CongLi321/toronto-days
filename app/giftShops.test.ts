// 手信 · 文创、港货店、化妆品 · 护肤、药房四间屋子（rooms/giftShops.ts，spec-match.md 3.5 和 4.2 的 M14）：接线以前就能查。
// 查的和接线以后 venues.test.ts、roomDress.test.ts、roomUse.test.ts 对每间屋子查的是同一套（不穿模、不闪、人站的位置、装扮的空位、玩家的站位、有事可做），
// 再加这四间自己的：规格里钉的家具和件数；手信店和港货店里没有饮料冷柜；慢慢转的明信片架；罐子码成金字塔的奶粉堆头；化妆镜一圈小灯泡、坐着试妆的客人；
// 药师站在药品柜和药师柜台之间、坐着量血压的人；地图上要撑起每个格子的两间（手信店、药房）装扮的档数够用。
// 最后两组等总装的人接上以后才跑（现在跳过）：屋子、场所、门上的招牌、街上的招牌真的指到这四间。背景声那一组现在就跑（M8 的 soundOf 已经接上）。
import test from 'node:test';
import assert from 'node:assert/strict';
import { refKey, shapeOf } from './buildings';
import { DOOR_RULES, roomOfDoor } from './doorRoom';
import { LAYOUTS, RAW_STREETS } from './layouts';
import { insideOfPlace } from './placeInside';
import { P, bx, type Rm } from './roomKit';
import { faults, fingerprint, itemFoot, partBox, type Foot4 } from './roomChecks';
import { FLOOR_MIX, FLOOR_TINTS, WALL_MIX, WALL_TINTS, floorSpots, mirrorPlan, tint, wallSpots } from './roomDress';
import { DOOR_MATS, SIGN_PROPS, bigPropsFor, propItem, smallPropsFor } from './roomProps';
import { spotsOf, visitorSpots } from './roomUse';
import { BOTTLES, BP_AT, BP_CHAIR, BULB, CAN, CARD_AT, CARD_SPIN, CROSS, DESK_SCREEN, GIFT_GOLD, GIFT_RED, GLOW_WHITE, MASKS, OILS, PYRAMID, TINS, TRY_STOOLS, TRY_Z, cosmeticsShop, giftShop, hkGoods, pharmacyShop } from './rooms/giftShops';
import * as venues from './venues';
import { roomPlan, type Item, type Part, type RoomPlan, type Stand } from './venueRooms';

type Key = 'shop/gift' | 'shop/hk' | 'shop/cosmetics' | 'shop/pharmacy';
const MINE: Record<Key, { v: string; make: () => Rm }> = {
  'shop/gift': { v: 'gift', make: giftShop }, 'shop/hk': { v: 'hk', make: hkGoods }, 'shop/cosmetics': { v: 'cosmetics', make: cosmeticsShop }, 'shop/pharmacy': { v: 'pharmacy', make: pharmacyShop },
};
const KEYS = Object.keys(MINE) as Key[];
/** 照 roomPlan 的最后两步：右墙上的门、要的话一盏顶灯，拼成一份图纸 */
function planFrom(r: Rm, v: string): RoomPlan {
  if (r.walls === 'all') r.right('door', r.door, 1.1, 1.1, 2.2, '#8a6442', {}, 0.1); if (r.lamp) r.ceil('overhead light', [bx(0, r.h - 0.08, 0.6, 1.6, 0.06, 0.5, '#ffe9b8', { glow: true })]);
  return { kind: 'shop', v, w: r.w, d: r.d, h: r.h, wall: r.wall, floor: r.floor, door: r.door, items: r.items, stand: r.stand, extras: r.extras, light: r.light, movers: r.movers, walls: r.walls };
}
/* 每间只搭一次：玩家站位、能用的点都按图纸对象记着，同一份才不重算 */
const BUILT = new Map<Key, RoomPlan>();
const planOf = (k: Key): RoomPlan => { let p = BUILT.get(k); if (!p) { p = planFrom(MINE[k].make(), MINE[k].v); BUILT.set(k, p); } return p; };
const named = (p: RoomPlan, n: string, layer?: Item['layer']) => p.items.filter((it) => it.n === n && (!layer || it.layer === layer));
const count = (p: RoomPlan, n: string, layer?: Item['layer']) => named(p, n, layer).length;
const stdNames = (p: RoomPlan) => [...new Set(p.items.filter((it) => it.layer === 'std').map((it) => it.n))].sort();
const stdSig = (p: RoomPlan) => stdNames(p).join('|');
const partsOf = (p: RoomPlan) => p.items.reduce((n, it) => n + it.parts.length, 0);
const footOfName = (p: RoomPlan, n: string): Foot4 => { const it = named(p, n, 'std')[0]; assert.ok(it, `${p.kind}/${p.v} 里没有${n}`); return itemFoot(it); };
const mid = (f: Foot4): [number, number] => [(f[0] + f[2]) / 2, (f[1] + f[3]) / 2];
const gap = (x: number, z: number, f: Foot4) => Math.hypot(Math.max(f[0] - x, 0, x - f[2]), Math.max(f[1] - z, 0, z - f[3]));
/** 站在 (x, z)、朝 ry 的人，是不是面朝 (tx, tz)：朝向和连线的夹角不到 deg 度 */
const facing = (s: Stand, tx: number, tz: number, deg = 25) => { const dx = tx - s.x, dz = tz - s.z, L = Math.hypot(dx, dz), ry = s.ry || 0; return (Math.sin(ry) * dx + Math.cos(ry) * dz) / L > Math.cos((deg * P) / 180); };
const everyone = (p: RoomPlan) => [...p.stand, ...p.extras];
const cyls = (parts: Part[], colours: readonly string[]) => parts.filter((x) => x.g === 'cyl' && colours.includes(x.c));
/* 便利店那一套：这几样一件都不该在这四间里出现（规格：手信店不再是换色便利店，没有饮料冷柜） */
const STORE_STUFF = ['freezer case', 'drink fridge', 'drink cooler', 'store shelf', 'low shelf'];

test('四间都搭得出来，每次搭出来一模一样；大小、门、墙色、地色、顶灯照规格', () => {
  for (const k of KEYS) { const m = MINE[k]; assert.equal(fingerprint(planFrom(m.make(), m.v)), fingerprint(planOf(k)), k + ' 两次搭出来不一样'); assert.equal(m.make().own, true, k + '：自己把背景人排好了（own），不走 EXTRA'); }
  const g = planOf('shop/gift'), h = planOf('shop/hk'), c = planOf('shop/cosmetics'), ph = planOf('shop/pharmacy');
  assert.deepEqual([g.w, g.d, g.h, g.door, g.walls], [11, 8, 3.6, 2, 'all']); assert.deepEqual([h.w, h.d, h.h, h.door, h.walls], [12, 8, 3.6, 2, 'all']);
  assert.deepEqual([c.w, c.d, c.h, c.door, c.walls], [11, 8, 3.6, 2, 'all']); assert.deepEqual([ph.w, ph.d, ph.h, ph.door, ph.walls], [11, 8, 3.6, 2, 'all']);
  assert.deepEqual([g.wall, g.floor], ['#f7ecd9', '#b98a5e'], '手信店：暖白墙、木地板'); assert.deepEqual([h.wall, h.floor], ['#f2f1ec', '#cfd3d6'], '港货店：白墙、灰地砖');
  assert.deepEqual([c.wall, c.floor], ['#fbf0f3', '#ece6e2'], '化妆品店：浅粉白墙、浅色石材地'); assert.deepEqual([ph.wall, ph.floor], ['#f1f7f4', '#dfe4e2'], '药房：淡绿白墙、浅灰地砖');
  for (const k of KEYS) assert.equal(count(planOf(k), 'overhead light'), 1, k + ' 有一盏普通顶灯');
});

test('守规矩：原样和左右对调都不穿模、不闪、人站得对；大小、件数、零件、会动的东西在限度里', () => {
  for (const k of KEYS) {
    const p = planOf(k);
    assert.deepEqual(faults(p), [], k); assert.deepEqual(faults(mirrorPlan(p), { doorLeft: true }), [], k + '（左右对调）');
    assert.ok(p.w >= 8 && p.w <= 17 && p.d >= 6.5 && p.d <= 10.5 && p.h >= 3 && p.h <= 7, k + ' 的大小');
    assert.ok(p.items.length >= 8, k + ' 摆设太少'); assert.ok(partsOf(p) <= 900 - 26, `${k} 零件 ${partsOf(p)}，装扮还要再加 26 个`);
    assert.ok(p.movers.length <= 14, k + ' 会动的东西'); assert.ok(p.movers.reduce((n, m) => n + m.parts.length * (m.n || 1), 0) <= 90, k + ' 会动的东西零件太多');
    /* 装扮要混墙色和地板色：颜色得是 #rrggbb，混出来六个墙色、五个地板色各不相同 */
    assert.match(p.wall, /^#[0-9a-f]{6}$/i); assert.match(p.floor, /^#[0-9a-f]{6}$/i);
    assert.equal(new Set(WALL_TINTS.map((t) => tint(p.wall, t, WALL_MIX))).size, 6, k); assert.equal(new Set(FLOOR_TINTS.map((t) => tint(p.floor, t, FLOOR_MIX))).size, 5, k);
    /* 不是左右对称的：对调出来是另一个样子，装扮的“对调”才算数 */
    assert.notEqual(fingerprint(mirrorPlan(p), { colours: false }), fingerprint(p, { colours: false }), k + ' 对调以后和原来一样');
    /* 门口 1 米里没有占地的东西 */
    for (const it of p.items.filter((x) => x.layer === 'std')) { const f = itemFoot(it); assert.ok(!(f[2] > p.w / 2 - 1 && f[1] < p.door + 1 && f[3] > p.door - 1), `${k}:${it.n} 在门口 1 米里`); }
    /* 便利店那一套一件都没有 */
    for (const n of STORE_STUFF) assert.equal(count(p, n), 0, `${k} 里不该有${n}`);
  }
  /* 规格写的会动的东西：只有手信店的明信片架在转；别的三间没有 */
  assert.equal(planOf('shop/gift').movers.length, 1); for (const k of ['shop/hk', 'shop/cosmetics', 'shop/pharmacy'] as Key[]) assert.equal(planOf(k).movers.length, 0, k);
});

test('人：上班的正好两个、排在最前面；客人至少四个，背景人有', () => {
  for (const k of KEYS) {
    const p = planOf(k);
    assert.equal(p.stand.filter((s) => s.staff).length, 2, k + ' 上班的'); assert.ok(p.stand[0].staff && p.stand[1].staff, k + '：上班的两个位置排在最前面（行当表的顺序：店员、店老板）');
    assert.ok(p.stand.length - 2 >= 4, k + ' 客人的位置'); assert.ok(p.extras.length >= 1, k + ' 背景人');
    /* 收银台靠右墙，有一个上班的站在收银台和右墙之间、面朝屋里 */
    const till = footOfName(p, 'checkout counter'); assert.ok(till[2] > p.w / 2 - 1.5, k + ' 的收银台靠右墙');
    assert.ok(p.stand.some((s) => s.staff && s.x > till[2] && gap(s.x, s.z, till) < 0.6 && s.z > till[1] && s.z < till[3] && s.ry === -P / 2), k + '：收银台后面有上班的');
  }
});

test('手信 · 文创：两个礼盒堆头（一红一金）、慢慢转的明信片架、两张文创展台、手信墙、包装台都在，没有饮料冷柜；店员在包装台后面，三个拎袋子的游客', () => {
  const p = planOf('shop/gift');
  for (const [n, layer, min] of [['gift box display', 'std', 2], ['postcard rack', 'std', 1], ['souvenir display table', 'std', 2], ['souvenir wall', 'std', 1], ['gift wrap table', 'std', 1], ['checkout counter', 'std', 1], ['bench', 'std', 1], ['ribbon rack', 'wall', 1], ['souvenir wall sign', 'wall', 1]] as [string, Item['layer'], number][])
    assert.ok(count(p, n, layer) >= min, `手信店的${n}(${layer}）不到 ${min} 件`);
  assert.equal(count(p, 'gift box display'), 2); assert.equal(count(p, 'souvenir display table'), 2); assert.equal(count(p, 'postcard rack'), 1);
  /* 礼盒堆头：一个红盒子多、一个金盒子多；每个都码了三层（最高的盒子顶在 0.9 米以上），每盒一道彩带 */
  const piles = named(p, 'gift box display').map((it) => ({ red: it.parts.filter((x) => x.c === GIFT_RED && x.s[0] >= 0.3).length, gold: it.parts.filter((x) => x.c === GIFT_GOLD && x.s[0] >= 0.3).length, top: Math.max(...it.parts.map((x) => partBox(x)[4])), it }));
  assert.ok(piles.some((x) => x.red >= 9 && x.gold === 0) && piles.some((x) => x.gold >= 9 && x.red === 0), '一个红堆头、一个金堆头');
  for (const x of piles) { assert.ok(x.top > 0.9, '礼盒码了三层'); assert.equal(x.it.parts.filter((q) => q.g === 'box' && Math.abs(q.s[0] - 0.06) < 1e-9).length, 9, '九个礼盒各一道彩带'); }
  /* 明信片架：底座在 CARD_AT；会动的那一截绕着立杆慢慢转（自己转、不挪地方），转起来扫过的圈不出底座 */
  const stand = footOfName(p, 'postcard rack'), [mv] = p.movers; assert.deepEqual(mid(stand).map((n) => Math.round(n * 100) / 100), CARD_AT);
  assert.deepEqual([mv.a[0], mv.a[2]], CARD_AT); assert.deepEqual(mv.a, mv.b, '明信片架原地转，不挪地方'); assert.ok(mv.spin === CARD_SPIN && CARD_SPIN > 0 && CARD_SPIN <= 1, '慢慢转');
  const reach = Math.max(...mv.parts.map((x) => { const b = partBox(x); return Math.max(Math.hypot(b[0], b[2]), Math.hypot(b[0], b[5]), Math.hypot(b[3], b[2]), Math.hypot(b[3], b[5])); }));
  assert.ok(reach <= (stand[2] - stand[0]) / 2, `明信片架转起来扫到 ${reach.toFixed(2)} 米，出了底座`); assert.ok(mv.parts.filter((x) => x.s[2] <= 0.011 || x.s[0] <= 0.011).length >= 24, '四面插满明信片');
  /* 手信墙靠后墙；包装台上有一卷彩带；店员（行当表第一位）站在包装台后面、面朝镜头 */
  assert.ok(footOfName(p, 'souvenir wall')[1] < -p.d / 2 + 0.01, '手信墙靠后墙');
  const desk = footOfName(p, 'gift wrap table'), [clerk] = p.stand; assert.ok(clerk.z < desk[1] && gap(clerk.x, clerk.z, desk) < 0.5 && clerk.x > desk[0] && clerk.x < desk[2] && (clerk.ry || 0) === 0, '店员在包装台后面');
  assert.ok(named(p, 'gift wrap table')[0].parts.some((x) => x.g === 'cyl' && x.c === GIFT_RED), '包装台上一卷红彩带');
  /* 三个拎着袋子的游客（有名有姓的），一个拿手机拍明信片架 */
  assert.ok(p.stand.slice(2).filter((s) => s.hold === 'bag').length >= 3, '三个拎袋子的游客');
  const shooter = everyone(p).find((s) => s.hold === 'phone'); assert.ok(shooter && facing(shooter, CARD_AT[0], CARD_AT[1], 5), '有人拿手机对着明信片架');
});

test('港货店：饼干罐墙一排排圆罐、玻璃药油柜里外的小瓶、码成金字塔的奶粉堆头、两排挂红价签的港货货架、墙上一排红价格牌；店员收银，老板抱着货补架子，客人提着篮子', () => {
  const p = planOf('shop/hk');
  for (const [n, layer, min] of [['cookie tin wall', 'std', 1], ['medicated oil cabinet', 'std', 1], ['baby formula display', 'std', 1], ['import goods shelf', 'std', 2], ['checkout counter', 'std', 1], ['Potted plant', 'std', 1], ['price tag board', 'wall', 1]] as [string, Item['layer'], number][])
    assert.ok(count(p, n, layer) >= min, `港货店的${n}(${layer}）不到 ${min} 件`);
  assert.equal(count(p, 'import goods shelf'), 2);
  /* 饼干罐墙：靠后墙，至少 30 个圆罐，五种颜色都有 */
  const wall = named(p, 'cookie tin wall')[0], tins = cyls(wall.parts, TINS); assert.ok(itemFoot(wall)[1] < -p.d / 2 + 0.01, '饼干罐墙靠后墙');
  assert.ok(tins.length >= 30, '饼干罐 ' + tins.length); assert.equal(new Set(tins.map((x) => x.c)).size, TINS.length, '五种颜色的罐子');
  /* 药油柜：至少 12 小瓶药油（绿、红、琥珀三种都有） */
  const oils = cyls(named(p, 'medicated oil cabinet')[0].parts, OILS); assert.ok(oils.length >= 12 && new Set(oils.map((x) => x.c)).size === 3, '药油 ' + oils.length);
  /* 奶粉堆头：每一层比下面一层少，最上面一罐；罐子都是白身，摆在越来越高的地方 */
  const cans = named(p, 'baby formula display')[0].parts.filter((x) => x.g === 'cyl' && x.c === CAN), levels = [...new Set(cans.map((x) => Math.round(partBox(x)[1] * 100)))].sort((a, b) => a - b);
  const per = levels.map((y) => cans.filter((x) => Math.round(partBox(x)[1] * 100) === y).length);
  assert.ok(levels.length >= 3, '奶粉罐至少码三层'); for (let i = 1; i < per.length; i++) assert.ok(per[i] < per[i - 1], '一层比一层少：' + per); assert.equal(per[per.length - 1], 1, '最上面一罐');
  assert.deepEqual(per, PYRAMID.map(([a, b]) => a * b));
  /* 港货货架：两面都摆货，每层前沿一条红价签 */
  for (const it of named(p, 'import goods shelf')) assert.ok(it.parts.filter((x) => x.c === '#c62828' && x.s[2] <= 0.011).length >= 6, '每个货架两面三层红价签');
  /* 收银的（行当表第一位）在收银台后面；老板抱着一箱货、面朝饼干罐墙；有名有姓的客人里至少两个提着篮子 */
  const [cashier, boss] = p.stand, till = footOfName(p, 'checkout counter'); assert.ok(cashier.x > till[2] && gap(cashier.x, cashier.z, till) < 0.6 && cashier.ry === -P / 2, '收银的在收银台后面');
  const tinF = itemFoot(wall); assert.ok(boss.hold === 'box' && boss.z - tinF[3] < 0.7 && boss.x > tinF[0] && boss.x < tinF[2] && boss.ry === P, '老板抱着一箱货在补饼干罐');
  assert.ok(p.stand.slice(2).filter((s) => s.hold === 'basket').length >= 2, '提篮子的客人');
});

test('化妆品 · 护肤：两个白色发亮的护肤柜台、靠左墙的试用台（两张圆凳）、上方带一圈小灯泡的化妆镜、面膜架、收银台；顾问对着坐在试用台的客人，两个人在柜台前看', () => {
  const p = planOf('shop/cosmetics'), X = p.w / 2;
  for (const [n, layer, min] of [['skincare counter', 'std', 2], ['tester station', 'std', 1], ['makeup mirror', 'wall', 1], ['face mask rack', 'std', 1], ['checkout counter', 'std', 1], ['Sofa', 'std', 1], ['lightbox', 'wall', 1]] as [string, Item['layer'], number][])
    assert.ok(count(p, n, layer) >= min, `化妆品店的${n}(${layer}）不到 ${min} 件`);
  assert.equal(count(p, 'skincare counter'), 2);
  /* 护肤柜台：白色的灯带亮着；台上台下至少十个瓶瓶罐罐 */
  for (const it of named(p, 'skincare counter')) { assert.ok(it.parts.some((x) => x.glow && x.c === GLOW_WHITE), '护肤柜台有发亮的白灯带'); assert.ok(cyls(it.parts, BOTTLES).length >= 10, '护肤柜台上的瓶子'); }
  /* 试用台靠左墙，两张圆凳；化妆镜贴在左墙、正好在试用台上方，镜子发亮，外面一圈至少 12 个亮着的小灯泡，最低的灯泡也高过试用台上的东西 */
  const desk = footOfName(p, 'tester station'), deskIt = named(p, 'tester station')[0]; assert.ok(desk[0] < -X + 0.01, '试用台靠左墙'); assert.equal(deskIt.parts.filter((x) => x.g === 'cyl' && x.s[0] >= 0.17).length, 2 * TRY_STOOLS.length, '两张圆凳');
  const mirror = named(p, 'makeup mirror')[0], bulbs = mirror.parts.filter((x) => x.g === 'sph' && x.glow && x.c === BULB); assert.ok(bulbs.length >= 12, '化妆镜的小灯泡 ' + bulbs.length);
  assert.ok(mirror.parts.some((x) => x.g === 'box' && x.glow), '镜面亮着');
  for (const x of mirror.parts) { const b = partBox(x); assert.ok(b[0] < -X + 0.1, '化妆镜贴着左墙'); assert.ok(b[2] >= desk[1] - 0.2 && b[5] <= desk[3] + 0.2, '化妆镜在试用台正上方'); assert.ok(b[1] > Math.max(...deskIt.parts.map((q) => partBox(q)[4])) - 0.1, '化妆镜不被台上的东西挡住'); }
  /* 面膜架：靠后墙，至少 30 片面膜 */
  const masks = named(p, 'face mask rack')[0]; assert.ok(itemFoot(masks)[1] < -p.d / 2 + 0.01, '面膜架靠后墙'); assert.ok(masks.parts.filter((x) => MASKS.includes(x.c)).length >= 30, '面膜');
  /* 坐着试妆的客人：在试用台的凳子上（TRY_Z 靠前那张）、面朝左墙的化妆镜；美容顾问（行当表第一位）站在旁边面朝她 */
  const sitter = p.stand.find((s) => !s.staff && s.a === 'Sitting' && gap(s.x, s.z, desk) < 1e-9); assert.ok(sitter, '有人坐在试用台前');
  assert.equal(sitter.z, TRY_Z - TRY_STOOLS[0]); assert.ok(facing(sitter, -X, sitter.z, 5), '坐着的人面朝左墙的化妆镜');
  const [adviser] = p.stand; assert.ok(!adviser.on && facing(adviser, sitter.x, sitter.z, 5) && Math.hypot(adviser.x - sitter.x, adviser.z - sitter.z) < 1.2, '美容顾问对着坐在试用台的客人');
  /* 两个人在护肤柜台前、面朝柜台 */
  const counters = named(p, 'skincare counter').map(itemFoot); assert.ok(everyone(p).filter((s) => !s.staff && counters.some((f) => s.z > f[3] && gap(s.x, s.z, f) < 0.7 && facing(s, mid(f)[0], f[3], 30))).length >= 2, '两个人在柜台前看');
});

test('药房：高药品柜在药师柜台后面、药师（白衣）站在两者之间；药师柜台有屏；血压计前坐着人；后墙发亮的绿十字灯箱；保健品架、玻璃柜、收银台都在', () => {
  const p = planOf('shop/pharmacy'), X = p.w / 2;
  for (const [n, layer, min] of [['medicine cabinet', 'std', 1], ['pharmacist counter', 'std', 1], ['blood pressure monitor', 'std', 1], ['green cross lightbox', 'wall', 1], ['supplement rack', 'std', 1], ['glass case', 'std', 1], ['checkout counter', 'std', 1], ['waiting chair', 'std', 1]] as [string, Item['layer'], number][])
    assert.ok(count(p, n, layer) >= min, `药房的${n}(${layer}）不到 ${min} 件`);
  /* 药品柜靠后墙、比人高（2.3 米以上）；药师柜台在它正前方，台上一块朝着客人的亮屏 */
  const cab = footOfName(p, 'medicine cabinet'), desk = footOfName(p, 'pharmacist counter'), deskIt = named(p, 'pharmacist counter')[0];
  assert.ok(cab[1] < -p.d / 2 + 0.01 && Math.max(...named(p, 'medicine cabinet')[0].parts.map((x) => partBox(x)[4])) >= 2.3, '药品柜靠后墙、比人高');
  assert.ok(desk[1] > cab[3] && desk[0] < cab[2] && desk[2] > cab[0], '药师柜台在药品柜前面');
  const screen = deskIt.parts.find((x) => x.glow && x.c === DESK_SCREEN); assert.ok(screen && partBox(screen)[1] > 1.0, '药师柜台上有一块亮着的屏');
  /* 药师（行当表第一位）：白衣（wear 6），站在药品柜和药师柜台之间、面朝镜头 */
  const [chemist] = p.stand; assert.ok(chemist.wear === 6 && chemist.z > cab[3] && chemist.z < desk[1] && chemist.x > desk[0] && chemist.x < desk[2] && (chemist.ry || 0) === 0, '药师在药品柜和柜台之间');
  /* 两个问药的：站在药师柜台前面、面朝它 */
  assert.ok(p.stand.filter((s) => !s.staff && s.z > desk[3] && gap(s.x, s.z, desk) < 0.7 && facing(s, s.x, desk[3], 5)).length >= 2, '两个在柜台前问药的');
  /* 血压计：桌上一台亮着小屏的机器、桌前一把椅子；有人坐在椅子上、面朝机器 */
  const bp = named(p, 'blood pressure monitor')[0], bpF = itemFoot(bp); assert.ok(bp.parts.some((x) => x.glow), '血压计的小屏亮着'); assert.ok(bpF[0] < -X + 0.1, '血压计靠左墙');
  const sitter = p.stand.find((s) => !s.staff && s.a === 'Sitting' && s.on && gap(s.x, s.z, bpF) < 1e-9); assert.ok(sitter, '有人坐着量血压');
  assert.deepEqual([sitter.x, sitter.z], [BP_AT[0] + BP_CHAIR, BP_AT[1]]); assert.ok(facing(sitter, BP_AT[0], BP_AT[1], 5), '量血压的人面朝血压计');
  /* 绿十字灯箱：贴后墙，一个发亮的绿十字（一横一竖），挂在 1.9 米以上 */
  const cross = named(p, 'green cross lightbox')[0], bars = cross.parts.filter((x) => x.glow && x.c === CROSS); assert.equal(bars.length, 2, '一横一竖');
  assert.ok(bars.some((x) => x.s[0] > x.s[1] * 2) && bars.some((x) => x.s[1] > x.s[0] * 2), 'cross'); for (const x of cross.parts) { const b = partBox(x); assert.ok(b[2] < -p.d / 2 + 0.1 && b[1] >= 1.9, '绿十字灯箱贴后墙、挂得够高'); }
  /* 保健品架靠左墙 */
  assert.ok(footOfName(p, 'supplement rack')[0] < -X + 0.01, '保健品架靠左墙');
});

/* 原来那两间（venueRooms.ts 里 shop 那一段：换色便利店、便利店加绿十字）占地的家具，照现在的代码抄下来：接线以后 roomPlan 拿到的就是新的了，所以写死在这里 */
const OLD: Record<'gift' | 'pharmacy', string[]> = { gift: ['store shelf', 'freezer case', 'low shelf', 'checkout counter'], pharmacy: ['store shelf', 'glass case', 'low shelf', 'checkout counter'] };
test('一间一个样子：占地家具的名字和全城别的每一间都不一样，四间之间也不一样；摆法也不同；和原来的换色便利店最多共用收银台（药房另留着玻璃柜）', () => {
  const sigs = KEYS.map((k) => stdSig(planOf(k))), shapes = KEYS.map((k) => shapeOf(planOf(k)));
  assert.equal(new Set(sigs).size, 4); assert.equal(new Set(shapes).size, 4);
  for (const r of venues.ROOM_REFS) { if ((KEYS as string[]).includes(refKey(r))) continue; const p = roomPlan(r, 0), s = stdSig(p);
    assert.ok(!sigs.includes(s), `${refKey(r)} 摆的家具名字和这四间里的一间一模一样：${s}`); assert.ok(!shapes.includes(shapeOf(p)), `${refKey(r)} 的摆法和这四间里的一间一样`); }
  /* 手信店、港货店、化妆品店原来都进那间换色便利店（东区唐人街的三扇门是 shop/gift），药房原来是便利店加绿十字：新的只许和它共用收银台；药房的玻璃柜是“看看”那件事认的，留着 */
  for (const k of ['shop/gift', 'shop/hk', 'shop/cosmetics'] as Key[]) { const same = stdNames(planOf(k)).filter((n) => OLD.gift.includes(n)); assert.deepEqual(same, ['checkout counter'], `${k} 和原来的换色便利店还有一样的家具：${same}`); }
  assert.deepEqual(stdNames(planOf('shop/pharmacy')).filter((n) => OLD.pharmacy.includes(n)), ['checkout counter', 'glass case'].sort());
});

/** 装扮的档数（roomDress 的 CAP，照 layoutOf 的算法另算一遍）：2 × 大件 × 贴墙空位 × 小件 × 地面空位 × 地垫 × 墙色 × 地色，空位各最多用 4 个 */
function capOf(p: RoomPlan): number {
  const ws = wallSpots(p).slice(0, 4), fs = floorSpots(p, ws).slice(0, 4);
  return 2 * (ws.length ? Math.max(1, bigPropsFor(p.kind).length) : 1) * Math.max(1, ws.length) * (fs.length ? Math.max(1, smallPropsFor(p.kind).length) : 1) * Math.max(1, fs.length) * DOOR_MATS.length * WALL_TINTS.length * FLOOR_TINTS.length;
}
test('装扮的空位和玩家的站位：贴墙、地面都找得到；合适的每件摆设放上去都守规矩；玩家有六个站位，第 0 个在门这一侧的前排；每间都有事可做；地图上的两间档数够用', () => {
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
    const sp = spotsOf(p); assert.ok(sp.length >= 1 && sp.length <= 6 && spotsOf(m).length >= 1 && spotsOf(m).length <= 6, k + ' 能用的点 ' + sp.length);
    assert.ok(!sp.some((s) => s.thing.label === 'Buy water'), k + '：没有冷柜，也就排不上“买瓶水”');
  }
  /* 每间认得出的那件事：药房进门第一个是玻璃柜“看看”（roomUse.test 钉着）；手信店的长凳、化妆品店的沙发坐得上去；港货店的绿植浇点水 */
  const first = spotsOf(planOf('shop/pharmacy'))[0]; assert.deepEqual([first.thing.n, first.thing.label], ['glass case', 'Look']);
  for (const [k, n, label] of [['shop/gift', 'bench', 'Sit a while'], ['shop/cosmetics', 'Sofa', 'Sit a while'], ['shop/hk', 'Potted plant', 'Water it'], ['shop/pharmacy', 'waiting chair', 'Sit a while']] as [Key, string, string][])
    assert.ok(spotsOf(planOf(k)).some((s) => s.thing.n === n && s.thing.label === label), `${k} 的${n}排不上「${label}"`);
  /* 大地图上的“手信店”“药房”（towers.ts）用的就是这两间：每个格子一个编号，要 CAP ≥ 256 + 12,032（roomDress.test 的 TOWER_REFS） */
  for (const k of ['shop/gift', 'shop/pharmacy'] as Key[]) { const cap = capOf(planOf(k)); assert.ok(cap >= 12288 && cap % 7919 !== 0, `${k} 的 CAP 只有 ${cap}`); }
});

/* 接上以后才跑：ROOM_REFS 里有了港货店和化妆品店（总装的人改完 venues.ts 的招牌规则和 dutyfree 那一行、venueRooms.ts 的分派） */
const wired = ['shop/hk', 'shop/cosmetics'].every((k) => venues.ROOM_REFS.some((r) => refKey(r) === k));
/** 全城挂着这块招牌的楼：[片区, 第几栋] */
const signAt = (sign: string): [string, number][] => Object.entries(LAYOUTS).flatMap(([d, make]) => make().blds.flatMap((b, i): [string, number][] => (b.sign === sign ? [[d, i]] : [])));
test('接上以后：roomPlan 搭出来的就是这四间；东区唐人街的港货店进去是港货店；招牌“大药房”“特产 · 手信”“港货”“化妆品”指到对的屋子；奥特莱斯“藥房 手信”是药房', { skip: !wired }, () => {
  for (const k of KEYS) for (const seed of [0, 7]) assert.equal(fingerprint(roomPlan({ kind: 'shop', v: MINE[k].v }, seed)), fingerprint(planOf(k)), `roomPlan(${k}, ${seed}) 不是这一间`);
  assert.deepEqual(venues.roomOfPlace('dutyfree'), { kind: 'shop', v: 'hk' });
  for (const sign of ['Import Shop · Snacks & Balms', 'Housewares · Imported Goods']) { /* Chinatown (Spadina Ave): the two import shops */ const [[d, i]] = signAt(sign); assert.equal(d, 'zhongying', sign); const v = insideOfPlace(d, 'dutyfree', undefined, i); assert.ok(v); assert.deepEqual([v.kind, v.v, v.title], ['shop', 'hk', 'Import Shop'], sign); }
  for (const [sign, v] of [['Pharmacy', 'pharmacy'], ['Local Treats · Souvenirs', 'gift'], ['Craft Shop', 'gift'], ['Straw Hat Dolls · Crafts', 'gift'], ['HK Goods', 'hk'], ['Import Shop', 'hk'], ['Cosmetics', 'cosmetics'], ['Skincare', 'cosmetics'], ['Cosmetics · Skincare', 'cosmetics']]) assert.deepEqual(venues.roomOfSign(sign, 10), { kind: 'shop', v }, sign);
  const hk = insideOfPlace('hk', 'hkshop'); assert.ok(hk); assert.deepEqual([hk.kind, hk.v], ['shop', 'pharmacy']);
  /* 别的招牌不受影响：士多还是普通小店，水果店还是水果店 */
  assert.deepEqual(venues.roomOfSign('Corner Store', 10), { kind: 'shop' }); assert.deepEqual(venues.roomOfSign('Fruit Shop', 10), { kind: 'shop', v: 'fruit' });
});
/* 门上的招牌（M8 的 doorRoom.ts）里有了这两行才跑：东区唐人街“化妝品 · 護膚”、卡萨罗马“纪念品 · 便利店”、机场“便利店 · 特产” */
const doorWired = DOOR_RULES.some(([pl, , r]) => pl === 'store' && r.v === 'gift') && DOOR_RULES.some(([pl, , r]) => pl === 'dutyfree' && r.v === 'cosmetics');
test('接上以后：东区唐人街的化妆品门进去是化妆品店，另两扇港货门不变；卖纪念品、特产的两家便利店进去是手信店；别的便利店门不变', { skip: !wired || !doorWired }, () => {
  /* 2026-11-27 "the sixty places": the cosmetics door in Chinatown, Casa Loma's gift shop and the Pearson newsstand are scenery now, so nobody walks into these rooms from a street.
     Their rows are asked directly, for the doors of the streets as built (RAW_STREETS); the doors that are still open are walked into as before */
  const rawPlace = (rd: string, ri: number) => { assert.equal(LAYOUTS[rd as keyof typeof LAYOUTS]().blds[ri].place, undefined, `${rd} ${ri} is scenery now`); return RAW_STREETS[rd as keyof typeof RAW_STREETS]().blds[ri].place; };
  const [[d, i]] = signAt('Cosmetics · Skincare'); assert.equal(rawPlace(d, i), 'dutyfree'); assert.deepEqual(roomOfDoor('dutyfree', 'Cosmetics · Skincare', d), { room: { kind: 'shop', v: 'cosmetics' } });
  const gifts = [...signAt('Castle Gift Shop · Souvenirs'), ...signAt('Newsstand · Souvenirs')] /* Casa Loma's gift shop, the Pearson newsstand */; assert.equal(gifts.length, 2);
  for (const [gd, gi] of gifts) { assert.equal(rawPlace(gd, gi), 'store'); assert.deepEqual(roomOfDoor('store', LAYOUTS[gd as keyof typeof LAYOUTS]().blds[gi].sign, gd), { room: { kind: 'shop', v: 'gift' } }, `${gd} 第 ${gi} 栋`); }
  /* 全城别的便利店、港货店门：招牌里没有“纪念品”“特产”“化妝品”“護膚”的，进去都不是这两间 */
  let others = 0, open = 0;
  for (const [od, make] of Object.entries(RAW_STREETS)) { const live = LAYOUTS[od as keyof typeof LAYOUTS]().blds; make().blds.forEach((b, k) => {
    if ((b.place !== 'store' && b.place !== 'dutyfree') || /Souvenir|Local Treats|Cosmetics|Skincare/.test(b.sign || '')) return;
    const r = roomOfDoor(b.place, b.sign, od)?.room || venues.roomOfPlace(b.place); others++; assert.ok(r && r.v !== 'gift' && r.v !== 'cosmetics', `${od} 的「${b.sign}」不该进这两间`);
    if (live[k].place === b.place) { const v = insideOfPlace(od, b.place, undefined, k); open++; assert.ok(v && v.v !== 'gift' && v.v !== 'cosmetics', `${od} 的「${b.sign}」不该进这两间`); }
  }); }
  assert.ok(others >= 3, '别的便利店和港货店门 ' + others); assert.equal(open, 1, 'still open: the corner store in Parkdale');
});
/* 背景声按变体走（M8 加的 soundOf，已经接上了）。这四间都是 shop 本来的安静，不用往 SOUND_V 里加；谁往表里给它们加了别的声音，这里就叫 */
test('四间店里都是安静的', () => {
  for (const k of KEYS) assert.equal(venues.soundOf('shop', MINE[k].v), 'quiet', k);
});

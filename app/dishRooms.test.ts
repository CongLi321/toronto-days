// 椰子鸡、肠粉、烧腊三间屋子（rooms/dishRooms.ts，spec-match.md 3.5 和 4.2 的 M10）：接线以前就能查。
// 查的和接线以后 venues.test.ts、roomDress.test.ts、roomUse.test.ts 对每间屋子查的是同一套（不穿模、不闪、人站的位置、装扮的空位和地垫、玩家的站位），
// 再加这三间自己的：规格里钉的家具和件数、每桌一口锅坐在发亮的炉圈上、蒸柜那个一进一出的抽屉和头顶的白汽、门边烧腊档里挂着的烧鹅和叉烧、各自的人在干什么。
// 最后两组等总装的人接上以后才跑（现在跳过）：屋子、招牌、门真的指到这三间。
import test from 'node:test';
import assert from 'node:assert/strict';
import { refKey, shapeOf } from './buildings';
import { PLACE_DEFS } from './data';
import { DOOR_RULES, roomOfDoor } from './doorRoom';
import { LAYOUTS, RAW_STREETS } from './layouts';
import { insideOfPlace } from './placeInside';
import { P, bx, type Rm, type Stand } from './roomKit';
import { faults, fingerprint, gapTo, itemFoot, partBox, type Foot4 } from './roomChecks';
import { FLOOR_MIX, FLOOR_TINTS, WALL_MIX, WALL_TINTS, floorSpots, mirrorPlan, tint, wallSpots } from './roomDress';
import { DOOR_MATS, PROP_LIMIT, SIGN_PROPS, bigPropsFor, propItem, smallPropsFor } from './roomProps';
import { spotsOf, visitorSpots } from './roomUse';
import { BOOTHS, DISH, HOTPOT_TABLES, ROUND_TABLES, RT_SEAT, SAUCES, SQ_SEAT, SQ_TABLES, cheungRoom, hotpotRoom, roastRoom } from './rooms/dishRooms';
import { ROOM_REFS, ROOM_SOUND, roomOfPlace, roomOfSign } from './venues';
import { roomPlan, type Item, type RoomPlan } from './venueRooms';

type V = 'hotpot' | 'cheung' | 'roast';
const MINE: Record<V, () => Rm> = { hotpot: hotpotRoom, cheung: cheungRoom, roast: roastRoom };
const VARIANTS: V[] = ['hotpot', 'cheung', 'roast'];
/** 照 roomPlan 的最后两步：右墙上的门、要的话一盏顶灯，拼成一份图纸 */
function planFrom(r: Rm, v: string): RoomPlan {
  if (r.walls === 'all') r.right('door', r.door, 1.1, 1.1, 2.2, '#8a6442', {}, 0.1); if (r.lamp) r.ceil('overhead light', [bx(0, r.h - 0.08, 0.6, 1.6, 0.06, 0.5, '#ffe9b8', { glow: true })]);
  return { kind: 'eatery', v, w: r.w, d: r.d, h: r.h, wall: r.wall, floor: r.floor, door: r.door, items: r.items, stand: r.stand, extras: r.extras, light: r.light, movers: r.movers, walls: r.walls };
}
/* 每间只搭一次：玩家站位、能用的点都按图纸对象记着，同一份才不重算 */
const BUILT = new Map<V, RoomPlan>();
const planOf = (v: V): RoomPlan => { let p = BUILT.get(v); if (!p) { p = planFrom(MINE[v](), v); BUILT.set(v, p); } return p; };
const count = (p: RoomPlan, n: string, layer?: Item['layer']) => p.items.filter((it) => it.n === n && (!layer || it.layer === layer)).length;
const named = (p: RoomPlan, n: string) => p.items.filter((it) => it.n === n && it.layer === 'std');
const stdSig = (p: RoomPlan) => [...new Set(p.items.filter((it) => it.layer === 'std').map((it) => it.n))].sort().join('|');
const partsOf = (p: RoomPlan) => p.items.reduce((n, it) => n + it.parts.length, 0);
const footOfName = (p: RoomPlan, n: string): Foot4 => { const it = named(p, n)[0]; assert.ok(it, `eatery/${p.v} 里没有${n}`); return itemFoot(it); };
const mid = (f: Foot4): [number, number] => [(f[0] + f[2]) / 2, (f[1] + f[3]) / 2];
const rectGap = (a: Foot4, b: Foot4) => Math.hypot(Math.max(b[0] - a[2], 0, a[0] - b[2]), Math.max(b[1] - a[3], 0, a[1] - b[3]));
const everyone = (p: RoomPlan): Stand[] => [...p.stand, ...p.extras];
const seated = (p: RoomPlan) => everyone(p).filter((s) => s.a === 'Sitting' && s.on);
/** 站在 (x, z)、朝 ry 的人，是不是面朝 (tx, tz)：朝向和连线的夹角不到 25 度 */
const facing = (s: { x: number; z: number; ry?: number }, tx: number, tz: number) => { const dx = tx - s.x, dz = tz - s.z, L = Math.hypot(dx, dz), ry = s.ry || 0; return (Math.sin(ry) * dx + Math.cos(ry) * dz) / L > Math.cos((25 * P) / 180); };

test('三间都搭得出来，每次搭出来一模一样；大小、门、墙色、地色照规格，自己排背景人', () => {
  const SPEC: Record<V, [number, number, number, string, string]> = { hotpot: [13, 8.4, 3.6, '#f1ecdc', '#9c7b5b'], cheung: [11, 8, 3.4, '#f4f1ea', '#b9b4aa'], roast: [12, 8, 3.4, '#f3e9d8', '#a65a45'] };
  for (const v of VARIANTS) {
    const p = planOf(v), [w, d, h, wall, floor] = SPEC[v];
    assert.equal(fingerprint(planFrom(MINE[v](), v)), fingerprint(p), v + ' 两次搭出来不一样'); assert.equal(MINE[v]().own, true, v + '：自己把背景人排好了（own），不走 EXTRA');
    assert.deepEqual([p.kind, p.w, p.d, p.h, p.walls, p.wall, p.floor], ['eatery', w, d, h, 'all', wall, floor], v);
    assert.ok(Math.abs(p.door - (d / 2 - 2)) < 1e-9, v + ' 的门在右墙 d/2 − 2'); assert.equal(count(p, 'door', 'wall'), 1); assert.equal(count(p, 'overhead light', 'ceil'), 1, v + ' 留着普通顶灯');
  }
});

test('守规矩：原样和左右对调都不穿模、不闪、人站得对；大小、件数、零件、会动的东西在限度里', () => {
  for (const v of VARIANTS) {
    const p = planOf(v), nm = 'eatery/' + v;
    assert.deepEqual(faults(p), [], nm); assert.deepEqual(faults(mirrorPlan(p), { doorLeft: true }), [], nm + '（左右对调）');
    assert.ok(p.w >= 8 && p.w <= 17 && p.d >= 6.5 && p.d <= 10.5 && p.h >= 3 && p.h <= 7, nm + ' 的大小');
    assert.ok(p.items.length >= 8, nm + ' 摆设太少'); assert.ok(partsOf(p) <= 900 - 26, `${nm} 零件 ${partsOf(p)}，装扮还要再加 26 个`);
    assert.ok(p.movers.length <= 14, nm + ' 会动的东西'); assert.ok(p.movers.reduce((n, m) => n + m.parts.length * (m.n || 1), 0) <= 90, nm + ' 会动的东西零件太多');
    /* 装扮要混墙色和地板色：颜色得是 #rrggbb，混出来六个墙色、五个地板色各不相同 */
    assert.match(p.wall, /^#[0-9a-f]{6}$/i); assert.match(p.floor, /^#[0-9a-f]{6}$/i);
    assert.equal(new Set(WALL_TINTS.map((t) => tint(p.wall, t, WALL_MIX))).size, 6, nm); assert.equal(new Set(FLOOR_TINTS.map((t) => tint(p.floor, t, FLOOR_MIX))).size, 5, nm);
    /* 不是左右对称的：对调出来是另一个样子，装扮的“对调”才算数 */
    assert.notEqual(fingerprint(mirrorPlan(p), { colours: false }), fingerprint(p, { colours: false }), nm + ' 对调以后和原来一样');
  }
  /* 会动的：只有肠粉店蒸柜那个抽屉（规格里另外两间没有会动的） */
  assert.deepEqual(VARIANTS.map((v) => planOf(v).movers.length), [0, 1, 0]);
});

test('人：上班的正好两个、排在最前面（店老板、服务员）；客人至少四个，有背景人、有走动的，饭馆里坐满了吃饭的', () => {
  const SITTING: Record<V, number> = { hotpot: 18, cheung: 10, roast: 14 };
  for (const v of VARIANTS) {
    const p = planOf(v), nm = 'eatery/' + v;
    assert.equal(p.stand.filter((s) => s.staff).length, 2, nm + ' 上班的'); assert.ok(p.stand[0].staff && p.stand[1].staff, nm + '：上班的两个位置排在最前面（行当表是店老板、服务员）');
    assert.ok(p.stand.length - 2 >= 4, nm + ' 客人的位置'); assert.ok(p.extras.length >= 1, nm + ' 背景人');
    assert.ok(everyone(p).some((s) => s.walk && !s.staff), nm + ' 要有端着东西走动的');
    assert.ok(seated(p).length >= SITTING[v], `${nm} 坐着吃的只有 ${seated(p).length} 个`);
    assert.ok(p.stand.slice(2).some((s) => s.a === 'Sitting') && p.stand.slice(2).some((s) => s.a !== 'Sitting'), nm + ' 有名有姓的客人里，有坐着吃的，也有站着的');
  }
});

test('椰子鸡：五张火锅桌每张一口锅坐在发亮的炉圈上、围着三位以上；开椰台前店老板在劈椰子；调料台一排小碗、有人在调酱；服务员在桌边倒椰子水', () => {
  const p = planOf('hotpot');
  for (const [n, layer, min] of [['hot pot table', 'std', 5], ['coconut basket', 'std', 2], ['coconut cracking station', 'std', 1], ['condiment station', 'std', 1], ['ingredient rack', 'std', 1], ['pass counter', 'std', 1], ['drink cooler', 'std', 1], ['pendant light', 'ceil', 5], ['menu board', 'wall', 1], ['menu board lettering', 'wall', 4]] as [string, Item['layer'], number][])
    assert.ok(count(p, n, layer) >= min, `椰子鸡的${n}(${layer}）不到 ${min} 件`);
  assert.equal(count(p, 'hot pot table', 'std'), 5, '规格：五张圆桌');
  /* 每张火锅桌：桌子正中一个发亮的炉圈贴着桌面，锅坐在炉圈上、比炉圈小一圈（亮的一圈露在外面），锅里有汤；三位以上坐着、面朝锅 */
  for (const it of named(p, 'hot pot table')) {
    const [cx, cz] = mid(itemFoot(it)), burner = it.parts.find((x) => x.g === 'cyl' && x.glow); assert.ok(burner, '火锅桌上没有炉圈');
    assert.ok(HOTPOT_TABLES.some(([x, z]) => Math.abs(x - cx) < 1e-9 && Math.abs(z - cz) < 1e-9), `火锅桌 (${cx}, ${cz}) 不在规定的位置`);
    const bb = partBox(burner), pot = it.parts.find((x) => x.g === 'cyl' && !x.glow && Math.abs(partBox(x)[1] - bb[4]) < 1e-9 && x.s[0] > 0.2);
    assert.ok(pot, '炉圈上没有坐着锅'); assert.ok(pot.s[0] < burner.s[0], '锅要比炉圈小，亮的一圈才看得见'); assert.ok(Math.abs(bb[1] - 0.74) < 1e-9, '炉圈贴着桌面');
    for (const x of [burner, pot]) assert.ok(Math.abs(x.p[0] - cx) < 1e-9 && Math.abs(x.p[2] - cz) < 1e-9, '锅和炉圈在桌子正中');
    assert.ok(it.parts.some((x) => x.g === 'cyl' && Math.abs(partBox(x)[1] - partBox(pot)[4]) < 0.02 && x.s[0] < pot.s[0] && x.s[1] <= 0.02), '锅里要有汤');
    const diners = seated(p).filter((s) => Math.hypot(s.x - cx, s.z - cz) < 1.3 && facing(s, cx, cz)); assert.ok(diners.length >= 3, `(${cx}, ${cz}) 那桌围着锅吃的只有 ${diners.length} 个`);
  }
  /* 开椰台：台面上至少四个青椰（一个劈开的露出白色切口）；店老板站在它前面、面朝它、手在动 */
  const bench = named(p, 'coconut cracking station')[0], bf = itemFoot(bench), boss = p.stand[0];
  assert.ok(bench.parts.filter((x) => x.g === 'sph' && (x.c === DISH.coco || x.c === DISH.coco2)).length >= 4, '开椰台上的青椰'); assert.ok(bench.parts.some((x) => x.c === '#f4f1e6'), '劈开的青椰露出白色的切口');
  assert.ok(boss.staff && gapTo(boss.x, boss.z, bf) < 0.6 && facing(boss, ...mid(bf)) && boss.a === 'Clapping', '店老板不在开椰台前劈椰子');
  for (const it of named(p, 'coconut basket')) assert.ok(it.parts.filter((x) => x.g === 'sph' && (x.c === DISH.coco || x.c === DISH.coco2)).length >= 4, '一筐青椰至少四个');
  /* 调料台：八种颜色的小碗（规格那一排）；一位客人站在跟前、面朝它、手里拿着碗 */
  const sauce = named(p, 'condiment station')[0], sf = itemFoot(sauce), bowls = sauce.parts.filter((x) => x.g === 'cyl' && x.s[0] <= 0.08 && x.s[1] <= 0.06);
  assert.ok(bowls.length >= 6, '调料台上的小碗'); for (const c of SAUCES) assert.ok(bowls.some((x) => x.c === c), '调料台少了颜色 ' + c);
  assert.ok(sf[0] < -p.w / 2 + 0.1 && sf[3] - sf[1] > sf[2] - sf[0], '调料台靠左墙、长边顺着墙');
  assert.ok(p.stand.some((s) => !s.staff && gapTo(s.x, s.z, sf) < 0.6 && facing(s, ...mid(sf)) && s.hold === 'cup'), '没有人在调料台调酱');
  /* 服务员：拿着杯子，站在一张火锅桌边上 */
  const waiter = p.stand[1]; assert.equal(waiter.hold, 'cup', '服务员倒椰子水'); assert.ok(named(p, 'hot pot table').some((it) => gapTo(waiter.x, waiter.z, itemFoot(it)) < 0.6), '服务员不在桌边');
  /* 开椰台、两筐青椰、出菜台、菜架、饮料柜都靠着后墙 */
  for (const n of ['coconut cracking station', 'coconut basket', 'pass counter', 'ingredient rack', 'drink cooler']) for (const it of named(p, n)) assert.ok(itemFoot(it)[1] < -p.d / 2 + 0.2, n + ' 没有靠后墙');
  assert.equal(ROOM_SOUND.eatery, 'crowd', '饭馆里是人声');
});

test('肠粉：蒸柜三个关着的抽屉、最上面那屉一进一出（拉出来铺着白白的粉皮）、头顶冒白汽；师傅守着蒸柜，收银的在收银台；四张小方桌坐着吃的，拎着打包袋等的', () => {
  const p = planOf('cheung');
  for (const [n, layer, min] of [['rice roll steamer', 'std', 1], ['sauce station', 'std', 1], ['small square table', 'std', 4], ['checkout counter', 'std', 1], ['rice batter bucket', 'std', 1], ['drink cooler', 'std', 1], ['plastic stool', 'std', 2], ['steam', 'ceil', 1], ['ordering menu', 'wall', 1], ['ordering menu lettering', 'wall', 3], ['ordering menu picture', 'wall', 3]] as [string, Item['layer'], number][])
    assert.ok(count(p, n, layer) >= min, `肠粉店的${n}(${layer}）不到 ${min} 件`);
  assert.equal(count(p, 'small square table', 'std'), 4, '规格：四张小方桌');
  /* 点餐牌是发亮的 */
  for (const it of p.items.filter((x) => x.n === 'ordering menu lettering' || x.n === 'ordering menu picture')) assert.ok(it.parts.every((x) => x.glow), '点餐牌上的字条和菜图要发亮');
  /* 蒸柜：贴着后墙；正面三块关着的抽屉面板（1.3 宽、0.26 高），上面那一格是会动的抽屉进出的口 */
  const cab = named(p, 'rice roll steamer')[0], cf = itemFoot(cab), body = partBox(cab.parts[0]);
  assert.ok(cf[1] < -p.d / 2 + 0.1, '蒸柜靠后墙');
  const fronts = cab.parts.filter((x) => x.g === 'box' && Math.abs(x.s[0] - 1.3) < 1e-9 && Math.abs(x.s[1] - 0.26) < 1e-9); assert.equal(fronts.length, 3, '关着的三个抽屉');
  for (const x of fronts) assert.ok(partBox(x)[2] >= body[5] - 1e-9, '抽屉面板在柜子正面');
  /* 会动的抽屉：从柜子正面拉出来 0.3 米以上再推回去（swing），在胸口那么高，托盘上铺着薄薄的一张粉皮；拉到头也碰不到师傅 */
  assert.equal(p.movers.length, 1); const dr = p.movers[0], chef = p.stand[0];
  assert.equal(dr.mode, 'swing'); assert.ok(Math.abs(dr.a[2] - body[5]) < 0.02, '抽屉从柜子正面开始'); assert.ok(dr.b[2] - dr.a[2] >= 0.3, '抽屉拉出来不到 0.3 米');
  assert.ok(dr.a[0] === dr.b[0] && dr.a[0] > cf[0] && dr.a[0] < cf[2] && dr.a[1] >= 0.9 && dr.a[1] <= 1.4 && dr.a[1] === dr.b[1], '抽屉只往外拉，在柜子那么宽、胸口那么高');
  assert.ok(dr.parts.some((x) => x.g === 'box' && x.c === DISH.sheet && x.s[1] <= 0.02), '抽屉里没有粉皮');
  assert.ok(Math.max(...dr.parts.map((x) => partBox(x)[5])) + dr.b[2] < chef.z - 0.2, '抽屉拉到头碰到了师傅');
  /* 白汽：挂在高处的几团白球，就在蒸柜正上方 */
  const steam = p.items.find((it) => it.n === 'steam' && it.layer === 'ceil'); assert.ok(steam);
  for (const x of steam.parts) { const b = partBox(x); assert.equal(x.g, 'sph'); assert.ok(b[1] >= 1.9 && b[1] > body[4], '白汽在蒸柜上方、碰不到人'); assert.ok(x.p[0] > cf[0] - 0.3 && x.p[0] < cf[2] + 0.3 && x.p[2] > cf[1] - 0.3 && x.p[2] < cf[3] + 0.3, '白汽不在蒸柜上方'); }
  /* 师傅（店老板）：戴厨师帽，站在蒸柜正前面、面朝它；收银的在收银台跟前 */
  assert.ok(chef.staff && chef.hat === 'chef' && facing(chef, ...mid(cf)), '师傅要戴厨师帽、面朝蒸柜');
  assert.ok(chef.x > cf[0] && chef.x < cf[2] && chef.z - cf[3] >= 0.24 && chef.z - cf[3] <= 0.9, '师傅不在蒸柜正前面');
  assert.ok(gapTo(p.stand[1].x, p.stand[1].z, footOfName(p, 'checkout counter')) < 0.6, '收银的不在收银台');
  /* 小方桌：每张四张塑料凳，至少两位坐着吃；拎着打包袋等的至少两个 */
  for (const it of named(p, 'small square table')) {
    const [cx, cz] = mid(itemFoot(it)); assert.ok(SQ_TABLES.some(([x, z]) => Math.abs(x - cx) < 1e-9 && Math.abs(z - cz) < 1e-9));
    assert.equal(it.parts.filter((x) => x.g === 'cyl' && x.s[0] === 0.18 && x.s[1] === 0.45).length, 4, '一张小方桌四张塑料凳');
    assert.ok(seated(p).filter((s) => Math.abs(Math.hypot(s.x - cx, s.z - cz) - SQ_SEAT) < 0.05 && facing(s, cx, cz)).length >= 2, `(${cx}, ${cz}) 那张桌子坐着吃的不到两个`);
  }
  assert.ok(everyone(p).filter((s) => s.hold === 'bag').length >= 2, '拎着打包袋等的');
});

test('烧腊：门边的玻璃烧腊档挂着四只烧鹅、四条叉烧，从屋里看得见；斩料师傅站在档和砧板台中间、对着大圆木墩；后墙三个卡座、两张小圆桌都坐着人', () => {
  const p = planOf('roast'), X = p.w / 2;
  for (const [n, layer, min] of [['BBQ meat counter', 'std', 1], ['chopping station', 'std', 1], ['rice bucket', 'std', 1], ['booth seat', 'std', 3], ['small round table', 'std', 2], ['checkout counter', 'std', 1], ['drink cooler', 'std', 1], ['menu board', 'wall', 1], ['menu board picture', 'wall', 6], ['mirror panel', 'wall', 1], ['pendant light', 'ceil', 2]] as [string, Item['layer'], number][])
    assert.ok(count(p, n, layer) >= min, `烧腊店的${n}(${layer}）不到 ${min} 件`);
  assert.equal(count(p, 'booth seat', 'std'), 3, '规格：三个卡座'); assert.equal(count(p, 'small round table', 'std'), 2, '规格：两张小圆桌');
  /* 门边：烧腊档贴着右墙（门在右墙上），靠门的那一头离门口不到 1.2 米，但不挡门 */
  const cs = named(p, 'BBQ meat counter')[0], cf = itemFoot(cs);
  assert.ok(cf[2] >= X - 0.05 && cf[2] <= X, '烧腊档没有贴着右墙'); assert.ok(cf[3] < p.door - 0.6 && p.door - 0.6 - cf[3] <= 1.2, `烧腊档离门 ${p.door - 0.6 - cf[3]} 米，不在门边`);
  /* 挂着的：烧鹅（椭球）四只、叉烧（红条）四条，都悬在台面上方 */
  const top = Math.max(...cs.parts.filter((x) => x.g === 'box' && partBox(x)[4] < 1.0).map((x) => partBox(x)[4]));
  const geese = cs.parts.filter((x) => x.g === 'sph' && x.c === DISH.goose && partBox(x)[1] > top), bars = cs.parts.filter((x) => x.g === 'box' && x.c === DISH.charSiu && partBox(x)[1] > top);
  assert.equal(geese.length, 4, '挂着的烧鹅'); assert.equal(bars.length, 4, '挂着的叉烧');
  /* 从屋里看得见：每只烧鹅前面（朝屋里那一侧）没有挡住它上半截的方块——前面的玻璃挡板只到它下半截 */
  for (const g of geese) { const gb = partBox(g);
    for (const x of cs.parts) { if (x.g !== 'box') continue; const b = partBox(x);
      if (b[3] <= gb[0] && Math.min(b[5], gb[5]) - Math.max(b[2], gb[2]) > 0.02 && b[1] < gb[4] - 0.05 && b[4] > (gb[1] + gb[4]) / 2) assert.fail(`烧鹅 (${g.p}) 前面挡着一块 ${x.c}`); } }
  /* 砧板台：一个大圆木墩，墩面上一把刀；斩料师傅（店老板）站在烧腊档和砧板台中间，面朝木墩，手在动 */
  const chop = named(p, 'chopping station')[0], hf = itemFoot(chop), block = chop.parts.filter((x) => x.g === 'cyl' && x.s[0] >= 0.3), blockTop = Math.max(...block.map((x) => partBox(x)[4]));
  assert.ok(block.length >= 1, '砧板台上没有大圆木墩'); assert.ok(chop.parts.some((x) => x.g === 'box' && x.s[1] <= 0.02 && Math.abs(partBox(x)[1] - blockTop) < 1e-9), '木墩上没有刀');
  const master = p.stand[0]; assert.ok(master.staff && master.hat === 'chef' && master.a === 'Clapping', '斩料师傅');
  assert.ok(master.x > hf[2] && master.x < cf[0] && master.z > hf[1] && master.z < hf[3] && master.z > cf[1] && master.z < cf[3], '斩料师傅不在烧腊档和砧板台中间');
  assert.ok(facing(master, ...mid(hf)), '斩料师傅要面朝砧板台');
  assert.ok(gapTo(p.stand[1].x, p.stand[1].z, footOfName(p, 'checkout counter')) < 0.6, '收银的不在收银台');
  /* 有一位客人在砧板台前面对着师傅点斩料 */
  assert.ok(p.stand.some((s) => !s.staff && s.x < hf[0] && gapTo(s.x, s.z, hf) < 0.6 && facing(s, ...mid(hf))), '没有人在砧板台前点斩料');
  /* 卡座：一头顶着后墙，每个至少两位坐在两边的软座上、面朝中间的桌子 */
  for (const it of named(p, 'booth seat')) {
    const f = itemFoot(it), [cx] = mid(f); assert.ok(f[1] < -p.d / 2 + 0.1, '卡座没有顶着后墙'); assert.ok(BOOTHS.some((x) => Math.abs(x - cx) < 1e-9));
    const sit = seated(p).filter((s) => s.x > f[0] && s.x < f[2] && s.z > f[1] && s.z < f[3] && facing(s, cx, s.z)); assert.ok(sit.length >= 2, `(${cx}) 那个卡座坐着的不到两个`);
  }
  /* 小圆桌：每张至少两位坐着，面朝桌子 */
  for (const [cx, cz] of ROUND_TABLES) assert.ok(seated(p).filter((s) => Math.abs(Math.hypot(s.x - cx, s.z - cz) - RT_SEAT) < 0.05 && facing(s, cx, cz)).length >= 2, `(${cx}, ${cz}) 那张小圆桌坐着的不到两个`);
  /* 门口有个等单的外卖骑手（安全帽） */
  assert.ok(everyone(p).some((s) => (s.hat || '').startsWith('helmet')), '没有等单的外卖骑手');
});

test('一间一个样子：占地家具的名字和全城别的每一间都不一样，三间之间也不一样；摆法也不同于这几扇门原来进去的那几间', () => {
  const mine = new Set(VARIANTS.map((v) => 'eatery/' + v)), sigs = VARIANTS.map((v) => stdSig(planOf(v))), shapes = VARIANTS.map((v) => shapeOf(planOf(v)));
  assert.equal(new Set(sigs).size, 3, '三间的家具名字一样'); assert.equal(new Set(shapes).size, 3, '三间的摆法一样');
  for (const r of ROOM_REFS) { if (mine.has(refKey(r))) continue; const p = roomPlan(r, 0), s = stdSig(p);
    assert.ok(!sigs.includes(s), `${refKey(r)} 摆的家具名字和这三间里的一间一模一样：${s}`); assert.ok(!shapes.includes(shapeOf(p)), `${refKey(r)} 的摆法和这三间里的一间一样`); }
  /* 原来这几扇门进去是：小餐馆（市中心、黑溪、圣劳伦斯）、面馆（老街区的肠粉店）、茶餐厅（奥特莱斯的燒臘飯店） */
  for (const v of ['', 'noodle', 'chaa']) { const old = roomPlan({ kind: 'eatery', v }, 0); for (const k of VARIANTS) assert.notEqual(shapeOf(planOf(k)), shapeOf(old), `eatery/${k} 和 eatery/${v} 是同一种摆法`); }
});

test('装扮的空位、门里的地垫和玩家的站位：贴墙、地面都找得到，合适的每件摆设放上去都守规矩；地垫铺得下；玩家有六个站位，第 0 个在门这一侧的前排；饮料柜排得上“买瓶水”', () => {
  const bigs = [...bigPropsFor('eatery'), ...SIGN_PROPS], smalls = smallPropsFor('eatery'), M = PROP_LIMIT.mat;
  for (const v of VARIANTS) {
    const p = planOf(v), nm = 'eatery/' + v, ws = wallSpots(p), fs = floorSpots(p);
    assert.ok(ws.length >= 1, nm + ' 找不到贴墙的空位'); assert.ok(fs.length >= 4, `${nm} 的地面空位只有 ${fs.length} 个`);
    for (const s of ws.slice(0, 4)) for (const prop of bigs) { const it = propItem(prop, s.x, s.z, s.ry); assert.deepEqual(faults({ ...p, items: [...p.items, it] }, { only: [it] }), [], `${nm}:${prop.name} 摆在 (${s.x}, ${s.z})`); }
    for (const s of fs.slice(0, 4)) for (const prop of smalls) { const it = propItem(prop, s.x, s.z, s.ry); assert.deepEqual(faults({ ...p, items: [...p.items, it] }, { only: [it] }), [], `${nm}:${prop.name} 摆在 (${s.x}, ${s.z})`); }
    /* 地垫：贴着右墙里面一点、对着门，那块地上没有贴地的东西、离家具也有空（照 roomDress 找地垫的办法），每种地垫铺上去都守规矩 */
    const mx = Math.round((p.w / 2 - 0.3 - M.d / 2) * 100) / 100, mf: Foot4 = [mx - M.d / 2, p.door - M.w / 2, mx + M.d / 2, p.door + M.w / 2];
    for (const it of p.items) { if (it.layer === 'flat') assert.ok(rectGap(mf, itemFoot(it)) >= 0.05, nm + ' 的地垫压着贴地的东西'); if (it.layer === 'std') assert.ok(rectGap(mf, itemFoot(it)) > 0.04, nm + ' 的地垫挨着' + it.n); }
    for (const prop of DOOR_MATS) { const it = propItem(prop, mx, p.door, P / 2); assert.deepEqual(faults({ ...p, items: [...p.items, it] }, { only: [it] }), [], `${nm}:${prop.name}`); }
    /* 玩家站位：原样和对调以后都是六个，第 0 个在门这一侧的前排 */
    const vs = visitorSpots(p), m = mirrorPlan(p), vm = visitorSpots(m);
    assert.equal(vs.length, 6, nm + ' 的玩家站位'); assert.ok(vs[0][0] > 0 && vs[0][1] > 0, `${nm} 的第 0 个站位 (${vs[0]}) 不在门这一侧的前排`);
    assert.equal(vm.length, 6, nm + ' 对调以后的玩家站位'); assert.ok(vm[0][0] < 0 && vm[0][1] > 0, `${nm} 对调以后第 0 个站位 (${vm[0]}) 不在左边的前排`);
    const sp = spotsOf(p); assert.ok(sp.length >= 1 && sp.length <= 6 && spotsOf(m).length <= 6, nm + ' 能用的点 ' + sp.length);
    assert.ok(sp.some((s) => s.thing.n === 'drink cooler' && s.thing.label === 'Buy water'), nm + ' 的饮料柜排不上“买瓶水”');
  }
  assert.ok(spotsOf(planOf('cheung')).some((s) => s.thing.n === 'plastic stool' && s.thing.label === 'Sit a while'), '肠粉店等打包的塑料凳排得上“坐一会儿”');
});

/* 接上以后才跑：ROOM_REFS 里有了这三间（总装的人改完 venueRooms.ts 的分派和 venues.ts 的招牌规则） */
const wired = VARIANTS.every((v) => ROOM_REFS.some((r) => r.kind === 'eatery' && r.v === v));
test('接上以后：roomPlan 搭出来的就是这三间；招牌“椰子鸡”“肠粉店”“烧腊饭”“燒臘飯店”认得出来；场所本身不变', { skip: !wired }, () => {
  for (const v of VARIANTS) for (const seed of [0, 7]) assert.equal(fingerprint(roomPlan({ kind: 'eatery', v }, seed)), fingerprint(planOf(v)), `roomPlan(eatery/${v}, ${seed}) 不是这一间`);
  const ref = (s: string) => refKey(roomOfSign(s, 12));
  for (const [sign, v] of [['Coconut Chicken', 'hotpot'], ['Hot Pot', 'hotpot'], ['Rice Roll Shop', 'cheung'], ['Granny\'s Rice Rolls · 30 Years', 'cheung'], ['Roast Meat Rice', 'roast'], ['Roast Meat Restaurant', 'roast']]) assert.equal(ref(sign), 'eatery/' + v, sign);
  /* 别的招牌照旧：面馆、茶餐厅、木桶饭、椰子水（奶茶柜台） */
  assert.equal(ref('Lanzhou Noodles'), 'eatery/noodle'); assert.equal(ref('HK Diner'), 'eatery/chaa'); assert.equal(ref('Hunan wooden-bucket rice'), 'eatery'); assert.equal(ref('Coconut Water'), 'cafe/tea');
  const eat = roomOfPlace('eat'), chaa = roomOfPlace('chaa'); assert.ok(eat && chaa); assert.equal(refKey(eat), 'eatery', '小餐馆这个场所还是小餐馆'); assert.equal(refKey(chaa), 'eatery/chaa', '茶餐厅这个场所还是茶餐厅');
});

/* 门上的招牌（doorRoom.ts）接上以后才跑：DOOR_RULES 里有了这三间的行 */
const DOORS: [string, string, V][] = [['Coconut Chicken', 'eat', 'hotpot'], /* the Distillery District and St. Lawrence Market no longer have a rice-roll or a roast-meat-rice door */['Roast Beef', 'chaa', 'roast']];
const doorsWired = wired && DOORS.every(([, , v]) => DOOR_RULES.some((r) => refKey(r[2]) === 'eatery/' + v)); /* only the dishes that still have a door on some street */
/* The coconut-chicken hot pot is on Spadina Ave in Chinatown now (streets/zhongying.ts), not in the Financial District */
test('接上以后：唐人街椰子鸡、黑溪阿婆肠粉、圣劳伦斯烧腊饭、奥特莱斯燒臘飯店四扇门走进去是这三间，卡和名字不变；同一个场所别的门照旧', { skip: !doorsWired }, () => {
  /* 2026-11-27 "the sixty places": the coconut-chicken hot pot (Chinatown) and the roast beef (Buffalo) are scenery on the real streets — they are the second door of a shop that keeps only its first.
     Their rows are still checked against the signs on the streets as built (RAW_STREETS): sign → dish room, no new name. On the real streets none of the dish rooms is behind a door,
     and every restaurant / diner door that is open gets the room and the name its own row says (or the place's own when it has no row). */
  const seen = new Set<string>();
  for (const [d, f] of Object.entries(RAW_STREETS)) { const live = LAYOUTS[d as keyof typeof LAYOUTS]().blds; f().blds.forEach((b, i) => {
    if (b.place !== 'eat' && b.place !== 'chaa') return;
    const mine = DOORS.find(([s, place]) => place === b.place && !!b.sign && b.sign.includes(s)), hit = roomOfDoor(b.place, b.sign, d), base = roomOfPlace(b.place); assert.ok(base);
    if (mine) { seen.add(mine[0]); assert.ok(hit); assert.equal(refKey(hit.room), 'eatery/' + mine[2], b.sign); assert.equal(hit.title, undefined, '屋里顶上还是场所的名字'); assert.equal(live[i].place, undefined, `${d}: ${b.sign} is scenery now`); }
    if (live[i].place !== b.place) return;
    const got = insideOfPlace(d, b.place, undefined, i); assert.ok(got, `${d} 第 ${i} 栋`);
    assert.equal(got.title, hit?.title || PLACE_DEFS[b.place].name, `${d}: the name on the bar inside`); assert.equal(refKey(got), refKey(hit?.room || base), `${d} 的${b.sign || b.place} 不该换屋子`);
    assert.ok(!VARIANTS.some((v) => refKey(got) === 'eatery/' + v), `${d}: ${b.sign} opens a dish room`);
  }); }
  assert.deepEqual([...seen].sort(), DOORS.map(([s]) => s).sort(), '四扇门都找到了');
});

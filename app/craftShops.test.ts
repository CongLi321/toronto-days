// 客家黄酒、竹编 · 藤编、花布 · 蓝染、波鞋街四间屋子（rooms/craftShops.ts，spec-match.md 3.5 和 4.2 的 M23）：接线以前就能查。
// 查的和接线以后 venues.test.ts、roomChecks.test.ts、roomDress.test.ts、roomUse.test.ts 对每间屋子查的是同一套（不穿模、不闪、人站的位置、装扮的空位、玩家的站位），
// 再加这四间自己的：规格表里“钉的”家具一样不少、摆的地方对、人在干规格说的事，四间各是各的样子，也和全城别的屋子（包括原来那间手信店、小服装店）不一样。
// 最后一组等总装的人把它们接进 venueRooms.ts、venues.ts 才跑：没接的时候跳过。
import test from 'node:test';
import assert from 'node:assert/strict';
import { allBuildings, refKey, shapeOf } from './buildings';
import { RAW_STREETS } from './layouts';
import {
  BENCH_X, BENCH_Z, CUPS, CUP_R, INDIGO, JAR_BACK_X, JAR_BACK_Z, JAR_BIG, JAR_FRONT_X, JAR_FRONT_Z, JAR_SMALL, LEVELS, POLES, RACK_BAR, SEAL, SOLE, SOLE_S, STAKES, STRIP_W, TRAY_R,
  VAT_BIG_R, VAT_R, VAT_X, VAT_Z, WALL_BASKET_R, WALL_COLS, WEAVE_SEAT, WEAVE_X, WINE, bambooShop, dyeShop, sneakerShop, wineShop,
} from './rooms/craftShops';
import { P, bx, type Part, type Rm } from './roomKit';
import { faults, fingerprint, gapTo, itemFoot } from './roomChecks';
import { FLOOR_MIX, FLOOR_TINTS, WALL_MIX, WALL_TINTS, floorSpots, mirrorPlan, tint, wallSpots } from './roomDress';
import { SIGN_PROPS, bigPropsFor, propItem, smallPropsFor } from './roomProps';
import { DRESS_USE, spotsOf, visitorSpots } from './roomUse';
import { AMBS } from './sfx';
import { ROOM_REFS, roomOfSign, soundOf, type RoomKind } from './venues';
import { roomPlan, type Item, type RoomPlan, type Stand } from './venueRooms';

type Key = 'shop/wine' | 'shop/craft' | 'shop/dye' | 'shop/shoes';
interface Spec { kind: RoomKind; v: string; build: () => Rm; /** 规格 3.5 那张表里的大小：宽 × 深 × 高 */ size: [number, number, number]; /** 屋里能做的事里一定排得上的 */ use: string[] }
const SPEC: Record<Key, Spec> = {
  'shop/wine': { kind: 'shop', v: 'wine', build: wineShop, size: [10, 8, 3.6], use: ['Sit a while'] },
  'shop/craft': { kind: 'shop', v: 'craft', build: bambooShop, size: [11, 8, 3.6], use: ['Sit a while', 'Water it'] },
  'shop/dye': { kind: 'shop', v: 'dye', build: dyeShop, size: [12, 8, 4], use: ['Sit a while'] },
  'shop/shoes': { kind: 'shop', v: 'shoes', build: sneakerShop, size: [10, 8, 3.6], use: ['Water it'] },
};
const KEYS = Object.keys(SPEC) as Key[];

/** 照 roomPlan 的最后两步：右墙上的门、要的话一盏顶灯，拼成一份图纸 */
function planFrom(r: Rm, kind: RoomKind, v: string): RoomPlan {
  if (r.walls === 'all') r.right('door', r.door, 1.1, 1.1, 2.2, '#8a6442', {}, 0.1); if (r.lamp) r.ceil('overhead light', [bx(0, r.h - 0.08, 0.6, 1.6, 0.06, 0.5, '#ffe9b8', { glow: true })]);
  return { kind, v, w: r.w, d: r.d, h: r.h, wall: r.wall, floor: r.floor, door: r.door, items: r.items, stand: r.stand, extras: r.extras, light: r.light, movers: r.movers, walls: r.walls };
}
/* 每间只搭一次：玩家站位、能用的点都按图纸对象记着，同一份才不重算 */
const BUILT = new Map<Key, RoomPlan>();
const planOf = (k: Key): RoomPlan => { let p = BUILT.get(k); if (!p) { const s = SPEC[k]; p = planFrom(s.build(), s.kind, s.v); BUILT.set(k, p); } return p; };
const named = (p: RoomPlan, n: string): Item[] => p.items.filter((it) => it.n === n);
/** 叫这个名字的东西正好一件，拿出来 */
const only = (p: RoomPlan, n: string): Item => { const got = named(p, n); assert.equal(got.length, 1, `${p.kind}/${p.v} 里的${n}该是一件，现在 ${got.length} 件`); return got[0]; };
const stdSig = (p: RoomPlan) => [...new Set(p.items.filter((it) => it.layer === 'std').map((it) => it.n))].sort().join('|');
const partsOf = (p: RoomPlan) => p.items.reduce((n, it) => n + it.parts.length, 0);
const mid = (f: readonly number[]): [number, number] => [(f[0] + f[2]) / 2, (f[1] + f[3]) / 2];
const inside = (s: Stand, f: readonly number[]) => s.x > f[0] && s.x < f[2] && s.z > f[1] && s.z < f[3];
const everyone = (p: RoomPlan): Stand[] => [...p.stand, ...p.extras];
/** 这个人面朝的方向（ry = 0 朝 +z、P/2 朝 +x）和他到 (x, z) 的方向夹角的余弦：1 是正对着 */
const facing = (s: Stand, x: number, z: number) => { const dx = x - s.x, dz = z - s.z, L = Math.hypot(dx, dz); return (Math.sin(s.ry || 0) * dx + Math.cos(s.ry || 0) * dz) / L; };
/** 面朝一件家具：朝着它占地上离自己最近的那一点 */
const facingFoot = (s: Stand, f: readonly number[]) => facing(s, Math.max(f[0], Math.min(f[2], s.x)), Math.max(f[1], Math.min(f[3], s.z)));
/** 一个零件最高到哪、最低到哪（没转过的；转过的另算） */
const topOf = (x: Part) => (x.g === 'sph' ? x.p[1] + x.s[1] : x.p[1] + x.s[1] / 2);
const near = (a: number, b: number, e = 1e-6) => Math.abs(a - b) < e;
const sitting = (s: Stand) => s.a === 'Sitting' && !!s.on;

test('四间都搭得出来、每次一样；大小照规格；件数、零件在限度里；没有会动的东西（规格写的是“无”）；人自己排好了（own）；都有顶灯', () => {
  for (const k of KEYS) {
    const s = SPEC[k], r = s.build(), p = planOf(k);
    assert.equal(r.own, true, k + '：背景人自己排，不走 EXTRA'); assert.equal(fingerprint(planFrom(r, s.kind, s.v)), fingerprint(p), k + ' 两次搭出来不一样');
    assert.deepEqual([p.w, p.d, p.h], s.size, k + ' 的大小'); assert.equal(p.door, p.d / 2 - 2, k + ' 的门在右墙 d/2 − 2'); assert.equal(p.walls, 'all');
    assert.ok(p.items.length >= 8, k + ' 摆设太少'); assert.ok(partsOf(p) <= 700, `${k} 零件 ${partsOf(p)}，要给装扮和以后留余量`);
    assert.equal(p.movers.length, 0, k + ' 会动的东西'); assert.equal(named(p, 'overhead light').length, 1, k + ' 的顶灯');
    /* 装扮的七件摆设（自动售货机、鱼缸柜……）只许装扮来摆：原装的屋子里有了，roomUse.test.ts 会红 */
    for (const t of DRESS_USE) assert.equal(named(p, t.n).length, 0, `${k} 原装就有「${t.n}"`);
  }
});

test('守规矩：原样和左右对调都不穿模、不闪、人站得对；墙和地板混得了色；没有一间是左右对称的', () => {
  for (const k of KEYS) {
    const p = planOf(k);
    assert.deepEqual(faults(p), [], k); assert.deepEqual(faults(mirrorPlan(p), { doorLeft: true }), [], k + '（左右对调）');
    /* 装扮要混墙色和地板色：颜色得是 #rrggbb，混出来六个墙色、五个地板色各不相同（roomDress.test.ts 对每间屋子查的同一条） */
    assert.match(p.wall, /^#[0-9a-f]{6}$/i); assert.match(p.floor, /^#[0-9a-f]{6}$/i);
    assert.equal(new Set(WALL_TINTS.map((t) => tint(p.wall, t, WALL_MIX))).size, 6, k); assert.equal(new Set(FLOOR_TINTS.map((t) => tint(p.floor, t, FLOOR_MIX))).size, 5, k);
    assert.notEqual(fingerprint(mirrorPlan(p), { colours: false }), fingerprint(p, { colours: false }), k + ' 对调以后和原来一样');
  }
});

test('人：上班的两位排在最前面；客人的位置不少于四个；有背景人、不超过 24 个；门口一块空着', () => {
  for (const k of KEYS) {
    const p = planOf(k), staff = p.stand.filter((s) => s.staff).length;
    assert.equal(staff, 2, k + ' 上班的'); assert.ok(p.stand.slice(0, staff).every((s) => s.staff), k + '：上班的位置排在最前面（来上班的人按顺序先占）');
    assert.ok(p.stand.length - staff >= 4, k + ' 客人的位置'); assert.ok(p.extras.length >= 1 && p.extras.length <= 24, `${k} 背景人 ${p.extras.length}`);
    for (const s of everyone(p)) assert.ok(!(s.x > p.w / 2 - 1.0 && Math.abs(s.z - p.door) < 0.6), `${k}: (${s.x}, ${s.z}) 堵着门`);
  }
});

test('黄酒铺：左后两排酒坛（后排五只大的靠着后墙、前排四只小的卡在两只中间），只只坛口蒙着红布；一口比酒坛大得多的酒缸，缸里一面琥珀色的酒；后墙酒架上一排排小酒坛', () => {
  const p = planOf('shop/wine'), jars = named(p, 'wine jar'); assert.ok(jars.length >= 8, '酒坛 ' + jars.length);
  const back = jars.filter((it) => near(mid(itemFoot(it))[1], JAR_BACK_Z, 0.02)), front = jars.filter((it) => near(mid(itemFoot(it))[1], JAR_FRONT_Z, 0.02));
  assert.equal(back.length, JAR_BACK_X.length, '后排'); assert.equal(front.length, JAR_FRONT_X.length, '前排'); assert.equal(back.length + front.length, jars.length);
  for (const it of back) assert.ok(itemFoot(it)[1] <= -p.d / 2 + 0.1, '后排靠着后墙');
  const xs = (list: Item[]) => list.map((it) => mid(itemFoot(it))[0]).sort((a, b) => a - b), bx0 = xs(back), fx = xs(front);
  for (let i = 0; i < fx.length; i++) assert.ok(fx[i] > bx0[i] && fx[i] < bx0[i + 1], '前排一只卡在后排两只中间');
  for (const it of jars) {
    const body = it.parts.find((x) => x.g === 'sph' && (x.s[0] === JAR_BIG[0] || x.s[0] === JAR_SMALL[0])); assert.ok(body, '坛身是一个椭球');
    const highest = it.parts.reduce((a, b) => (topOf(b) > topOf(a) ? b : a)); assert.equal(highest.c, SEAL, '坛口最上面蒙着红布'); assert.equal(highest.g, 'sph');
  }
  const tall = (list: Item[]) => Math.max(...list.flatMap((it) => it.parts.map(topOf)));
  assert.ok(tall(back) > tall(front) + 0.08, '后排比前排高，镜头看得见两排');
  const vat = only(p, 'wine vat'), shell = vat.parts.find((x) => x.g === 'cyl' && x.s[0] === VAT_BIG_R), wine = vat.parts.find((x) => x.c === WINE);
  assert.ok(shell && wine, '缸身和缸里的酒'); assert.ok(wine.s[0] < shell.s[0] - 0.02 && near(wine.p[1] - wine.s[1] / 2, shell.p[1] + shell.s[1] / 2), '酒面比缸身小一圈（看得见缸沿），就在缸口');
  assert.ok(VAT_BIG_R > JAR_BIG[0] * 1.6, '酒缸比酒坛大得多'); assert.ok(vat.parts.some((x) => x.g === 'box' && x.c === '#8a6442' && x.s[0] < 2 * VAT_BIG_R), '半边盖着木板');
  const rack = only(p, 'wine rack'), rf = itemFoot(rack); assert.ok(near(rf[1], -p.d / 2, 0.01), '酒架靠着后墙');
  const small = rack.parts.filter((x) => x.g === 'cyl' && x.s[0] === 0.1), caps = rack.parts.filter((x) => x.g === 'cyl' && x.c === SEAL);
  assert.ok(small.length >= 12 && caps.length === small.length, `酒架上 ${small.length} 只小酒坛、${caps.length} 块红布`);
  only(p, 'checkout counter'); only(p, 'bench');
});

test('黄酒铺：试饮台上铺着红布、一排白瓷小杯、一把长柄竹勺；老板站在酒缸和试饮台中间、端着杯子面朝台子；台前三个游客面朝台子尝酒，至少两个端着杯子', () => {
  const p = planOf('shop/wine'), bar = only(p, 'tasting bar'), bf = itemFoot(bar), vf = itemFoot(only(p, 'wine vat'));
  assert.equal(bar.parts.filter((x) => x.g === 'cyl' && x.s[0] === CUP_R).length, CUPS, '一排小杯'); assert.ok(CUPS >= 4);
  assert.ok(bar.parts.some((x) => x.g === 'cyl' && x.rz === P / 2 && x.s[1] >= 0.5), '一把长柄竹勺'); assert.ok(bar.parts.some((x) => x.g === 'box' && x.c === SEAL && x.s[1] < 0.02), '台面上铺着红布');
  const [boss, clerk] = p.stand;
  assert.ok(boss.staff && boss.hold === 'cup' && boss.a !== 'Sitting', '老板站着、端着杯子'); assert.ok(gapTo(boss.x, boss.z, bf) <= 0.5 && facingFoot(boss, bf) > 0.99, '老板在试饮台后面、面朝台子');
  assert.ok(gapTo(boss.x, boss.z, vf) <= 0.8 && boss.z > mid(vf)[1] && boss.z < mid(bf)[1], '老板在酒缸和试饮台中间（转身就舀得到酒）');
  const tasters = p.stand.filter((s) => !s.staff && s.z > bf[3] && gapTo(s.x, s.z, bf) <= 0.6 && facingFoot(s, bf) > 0.99);
  assert.ok(tasters.length >= 3, '尝酒的游客 ' + tasters.length); assert.ok(tasters.filter((s) => s.hold === 'cup').length >= 2, '至少两个端着杯子');
  const cash = itemFoot(only(p, 'checkout counter')); assert.ok(clerk.staff && gapTo(clerk.x, clerk.z, cash) <= 0.6 && facingFoot(clerk, cash) > 0.99, '店员在收银台后面');
});

test('竹编铺：后墙一整面竹编墙，挂着簸箕、竹篮、竹篓；编织台上一只编了一半的篮子（一圈竖着的竹篾）、一捆竹篾；右后一堆竹篮、墙角一捆竹竿；两把藤椅', () => {
  const p = planOf('shop/craft'), wall = only(p, 'woven bamboo wall'), wf = itemFoot(wall);
  assert.equal(wall.layer, 'wall'); assert.ok(wall.parts.every((x) => itemFoot({ n: '', layer: 'wall', parts: [x] })[1] <= -p.d / 2 + 0.1), '整面贴着后墙');
  assert.ok(near(wf[0], WEAVE_X[0], 0.01) && near(wf[2], WEAVE_X[1], 0.01) && WEAVE_X[1] - WEAVE_X[0] >= 5, '竹编墙占了后墙一大半');
  assert.ok(wall.parts.filter((x) => x.g === 'cyl' && x.rx === P / 2 && x.s[0] === TRAY_R).length >= 4, '至少四个簸箕'); assert.ok(wall.parts.filter((x) => x.g === 'sph' && x.s[0] === WALL_BASKET_R).length >= 3, '至少三只竹篮');
  assert.ok(wall.parts.some((x) => x.g === 'cyl' && !x.rx && !x.rz && x.s[1] >= 0.6), '一只长竹篓');
  const table = only(p, 'weaving table'), stakes = table.parts.filter((x) => x.g === 'cyl' && x.s[0] === 0.008);
  assert.equal(stakes.length, STAKES, '一圈竖着的竹篾'); const cx = stakes.reduce((a, x) => a + x.p[0], 0) / stakes.length, cz = stakes.reduce((a, x) => a + x.p[2], 0) / stakes.length;
  const rad = stakes.map((x) => Math.hypot(x.p[0] - cx, x.p[2] - cz)); assert.ok(Math.max(...rad) - Math.min(...rad) < 1e-6, '竹篾围成一个圆');
  const band = table.parts.find((x) => x.g === 'cyl' && x.s[0] >= 0.29 && near(x.p[0], cx, 0.01)); assert.ok(band, '编好的一圈');
  assert.ok(Math.min(...stakes.map(topOf)) > topOf(band) + 0.1, '竹篾比编好的那一圈高出一截：篮子编了一半');
  assert.ok(table.parts.filter((x) => x.g === 'cyl' && x.rz === P / 2 && x.s[1] >= 0.5).length >= 5, '一捆横躺的竹篾');
  const pile = only(p, 'bamboo basket pile'), baskets = pile.parts.filter((x) => x.g === 'cyl' && x.s[0] >= 0.2 && x.c !== '#6d4c2e'), rims = pile.parts.filter((x) => x.g === 'cyl' && x.c === '#6d4c2e');
  assert.ok(baskets.length >= 5 && rims.length === baskets.length, '竹篮堆：每只口上一道深色的边'); assert.ok(baskets.some((x) => x.p[1] - x.s[1] / 2 > 0.1), '有叠在上面的');
  const pf = itemFoot(pile); assert.ok(mid(pf)[0] > 0 && pf[1] < -p.d / 2 + 0.6, '竹篮堆在右后');
  const poles = only(p, 'bamboo pole bundle'), tallOnes = poles.parts.filter((x) => x.g === 'cyl' && x.s[1] >= 2.5), bf = itemFoot(poles);
  assert.equal(tallOnes.length, POLES, '一捆竹竿'); assert.ok(new Set(tallOnes.map((x) => x.s[1])).size >= 3, '高矮不一'); assert.ok(bf[2] > p.w / 2 - 0.4 && bf[1] < -p.d / 2 + 0.5, '靠在右后的墙角');
  assert.equal(named(p, 'rattan chair').length, 2, '两把藤椅'); only(p, 'bench'); only(p, 'Potted plant'); only(p, 'checkout counter');
});

test('竹编铺的人：师傅坐在编织台后面的矮凳上，面朝那只编了一半的篮子；一个客人坐在藤椅上试；有人站在编织台前看师傅编', () => {
  const p = planOf('shop/craft'), table = only(p, 'weaving table'), tf = itemFoot(table), [master, clerk] = p.stand;
  assert.ok(master.staff && sitting(master) && master.ry === 0, '师傅坐着、面朝镜头');
  const stool = table.parts.find((x) => x.g === 'cyl' && x.s[0] === 0.2 && near(x.p[0], master.x) && near(x.p[2], master.z)); assert.ok(stool, '师傅屁股底下就是那张矮凳');
  const top = table.parts.find((x) => x.g === 'box' && x.s[0] === 1.8 && x.s[1] === 0.05); assert.ok(top, '编织台的台面');
  assert.ok(near(stool.p[2] - top.p[2], WEAVE_SEAT[1]) && stool.p[2] < top.p[2] - top.s[2] / 2, '矮凳在台子后面');
  const stakes = table.parts.filter((x) => x.g === 'cyl' && x.s[0] === 0.008), bx0 = stakes.reduce((a, x) => a + x.p[0], 0) / stakes.length, bz = stakes.reduce((a, x) => a + x.p[2], 0) / stakes.length;
  assert.ok(facing(master, bx0, bz) > 0.99 && Math.hypot(bx0 - master.x, bz - master.z) < 1.0, '面朝手里那只篮子，伸手够得着');
  const chairs = named(p, 'rattan chair').map(itemFoot), tryOut = p.stand.filter((s) => !s.staff && sitting(s) && chairs.some((f) => inside(s, f)));
  assert.ok(tryOut.length >= 1, '客人坐在藤椅上试'); assert.ok(everyone(p).filter((s) => sitting(s) && chairs.some((f) => inside(s, f))).length === 2, '两把藤椅上都坐着人');
  assert.ok(p.stand.some((s) => !s.staff && !s.on && s.z > tf[3] && gapTo(s.x, s.z, tf) <= 0.6 && facingFoot(s, tf) > 0.99), '有人站在编织台前看');
  const cash = itemFoot(only(p, 'checkout counter')); assert.ok(clerk.staff && gapTo(clerk.x, clerk.z, cash) <= 0.6 && facingFoot(clerk, cash) > 0.99, '店员在收银台后面');
});

test('蓝染坊：后墙边一排三口染缸，缸里是深靛蓝的染液；右后一架高高的晾布架，两排布从横竿上垂下来，大多是靛蓝的，有几条印着白花；扎染桌上三团扎好的布；左墙布匹架叠满花布；右墙一个水槽', () => {
  const p = planOf('shop/dye'), vats = named(p, 'dye vat'); assert.equal(vats.length, VAT_X.length, '三口染缸'); assert.ok(vats.length >= 2);
  for (const it of vats) {
    const f = itemFoot(it); assert.ok(near(mid(f)[1], VAT_Z, 0.05), '染缸排成一排');
    const liquid = it.parts.find((x) => x.g === 'cyl' && INDIGO.includes(x.c) && x.s[1] < 0.05); assert.ok(liquid, '缸里一面靛蓝的染液'); assert.ok(liquid.s[0] < VAT_R, '液面比缸身小一圈');
  }
  const poles = vats.flatMap((it) => it.parts.filter((x) => x.g === 'cyl' && x.s[1] >= 1.2 && (x.rx || 0) !== 0)); assert.equal(poles.length, 1, '一口缸里插着搅缸棍');
  assert.ok(Math.sin(poles[0].rx || 0) < 0, '搅缸棍往后斜（握棍的师傅在缸后面）');
  const rack = only(p, 'cloth drying rack'), strips = rack.parts.filter((x) => x.g === 'box' && x.s[0] === STRIP_W && x.s[2] === 0.02);
  assert.ok(strips.length >= 10, '晾着的布 ' + strips.length); assert.ok(strips.filter((x) => INDIGO.includes(x.c)).length >= strips.length - 3, '大多是靛蓝的');
  assert.ok(new Set(strips.filter((x) => INDIGO.includes(x.c)).map((x) => x.c)).size >= 4, '深深浅浅好几种蓝');
  for (const x of strips) { assert.ok(RACK_BAR.some((y) => near(x.p[1] + x.s[1] / 2, y)), '布从横竿上垂下来'); assert.ok(x.p[1] - x.s[1] / 2 >= 0.5, '布的下摆离地'); }
  assert.equal(new Set(strips.map((x) => x.p[2])).size, 2, '前后两排'); assert.ok(Math.min(...RACK_BAR) >= 3.2, '晾布架高高的');
  assert.ok(rack.parts.filter((x) => x.g === 'cyl' && x.rx === P / 2 && x.c === '#eef1f8').length >= 4, '前排的布上印着白花');
  const rf = itemFoot(rack); assert.ok(mid(rf)[0] > 0 && rf[1] < -p.d / 2 + 0.5, '晾布架在右后');
  const tie = only(p, 'tie-dye table'), bundles = tie.parts.filter((x) => x.g === 'sph' && x.c === '#f5f5f0' && x.s[0] === 0.12), ties = tie.parts.filter((x) => x.g === 'sph' && x.c === '#37474f');
  assert.equal(bundles.length, 3, '三团扎好的布'); assert.equal(ties.length, 2 * bundles.length, '每团缠着两道线');
  const tf = itemFoot(tie), bench = itemFoot(only(p, 'bench')); assert.ok(bench[3] <= tf[1] + 1e-9 && tf[1] - bench[3] < 0.1, '长凳贴着扎染桌的里侧');
  const shelf = only(p, 'fabric bolt rack'), sf = itemFoot(shelf), folds = shelf.parts.filter((x) => x.g === 'box' && x.s[1] === 0.07);
  assert.ok(near(sf[0], -p.w / 2, 0.01), '布匹架靠着左墙'); assert.ok(folds.length >= 32 && new Set(folds.map((x) => x.c)).size >= 6, `叠着的花布 ${folds.length} 块`);
  const sink = itemFoot(only(p, 'sink')); assert.ok(sink[2] >= p.w / 2 - 0.2, '水槽靠着右墙');
  assert.equal(only(p, 'indigo wall hanging').layer, 'wall');
});

test('蓝染坊的人：染布师傅在插着搅缸棍的那口缸后面、面朝缸；帮工在晾布架前面朝架子；三个游客坐在扎染桌后的长凳上面朝桌子；有人拿手机对着晾的布', () => {
  const p = planOf('shop/dye'), [master, helper] = p.stand;
  const stirred = named(p, 'dye vat').find((it) => it.parts.some((x) => x.g === 'cyl' && x.s[1] >= 1.2)); assert.ok(stirred); const vf = itemFoot(stirred);
  assert.ok(master.staff && !master.on && master.z < vf[1] && gapTo(master.x, master.z, vf) <= 0.4 && facingFoot(master, vf) > 0.99, '师傅在缸后面、面朝缸');
  const rack = itemFoot(only(p, 'cloth drying rack')); assert.ok(helper.staff && helper.z > rack[3] && gapTo(helper.x, helper.z, rack) <= 0.6 && facingFoot(helper, rack) > 0.99, '帮工在晾布架前面晾布');
  const tf = itemFoot(only(p, 'tie-dye table')), bench = itemFoot(only(p, 'bench'));
  const learners = p.stand.filter((s) => !s.staff && sitting(s) && gapTo(s.x, s.z, bench) < 0.3 && facingFoot(s, tf) > 0.99 && gapTo(s.x, s.z, tf) < 0.6);
  assert.equal(learners.length, 3, '三个学扎染的游客（有名有姓、能聊）'); assert.ok(learners.every((s) => s.x > tf[0] && s.x < tf[2]), '都坐在桌子跟前');
  assert.ok(everyone(p).some((s) => s.hold === 'phone' && gapTo(s.x, s.z, rack) <= 1.0 && facingFoot(s, rack) > 0.99), '有人拿手机对着晾的布');
});

test('波鞋店：后墙、左墙两面鞋墙，一格摆一双（左右两只同色、并排）；两条试鞋凳，凳前一只鞋盒摆着一双鞋；一面贴地往后仰的试鞋镜；左后角一堆鞋盒；收银台后面一面形象墙', () => {
  const p = planOf('shop/shoes'), walls = named(p, 'shoe wall'); assert.equal(walls.length, 2, '两面鞋墙');
  const backWall = walls.find((it) => near(itemFoot(it)[1], -p.d / 2, 0.01)), leftWall = walls.find((it) => near(itemFoot(it)[0], -p.w / 2, 0.01));
  assert.ok(backWall && leftWall && backWall !== leftWall, '一面靠后墙、一面靠左墙');
  for (const [it, cols] of [[backWall, WALL_COLS[0]], [leftWall, WALL_COLS[1]]] as [Item, number][]) {
    const soles = it.parts.filter((x) => x.g === 'box' && x.c === SOLE && x.s.every((n, i) => n === SOLE_S[i])); assert.equal(soles.length, 2 * cols * LEVELS, '一格一双');
    const uppers = it.parts.filter((x) => x.g === 'box' && x.s[0] === 0.09 && x.s[2] === 0.19); assert.equal(uppers.length, soles.length);
    for (const u of uppers) assert.ok(uppers.some((o) => o !== u && o.c === u.c && near(o.p[1], u.p[1]) && near(Math.hypot(o.p[0] - u.p[0], o.p[2] - u.p[2]), 0.15)), '左右两只同色、并排');
    assert.ok(new Set(uppers.map((x) => x.c)).size >= 8, '颜色多');
  }
  const benches = named(p, 'shoe fitting bench'); assert.equal(benches.length, 2, '两条试鞋凳');
  for (const it of benches) assert.equal(it.parts.filter((x) => x.g === 'box' && x.c === SOLE).length, 2, '凳前鞋盒上一双鞋');
  const mirror = only(p, 'shoe mirror'), glass = mirror.parts.find((x) => x.c === '#d6ecf5'); assert.ok(glass && (glass.rx || 0) !== 0, '镜面往后仰'); assert.ok(Math.max(...mirror.parts.map(topOf)) < 0.8, '贴地的矮镜子');
  const pile = only(p, 'shoebox pile'), boxes = pile.parts.filter((x) => x.g === 'box' && x.s[0] === 0.34 && x.s[1] === 0.13);
  assert.ok(boxes.length >= 15 && new Set(boxes.map((x) => x.c)).size >= 4, '鞋盒 ' + boxes.length); const pf = itemFoot(pile); assert.ok(mid(pf)[0] < 0 && pf[1] < -p.d / 2 + 0.6, '鞋盒堆在左后角');
  const cash = itemFoot(only(p, 'checkout counter')), wallPanel = only(p, 'feature wall'), wf = itemFoot(wallPanel);
  assert.equal(wallPanel.layer, 'wall'); assert.ok(wf[0] < mid(cash)[0] && wf[2] > mid(cash)[0] && wf[1] <= -p.d / 2 + 0.05, '形象墙就在收银台后面的墙上'); only(p, 'Potted plant');
});

test('波鞋店的人：店员抱着鞋盒从鞋盒堆走到试鞋凳那边；收银员站在收银台后面；两条试鞋凳上各坐一个试鞋的，左边那个对着试鞋镜；两个客人面朝鞋墙看鞋', () => {
  const p = planOf('shop/shoes'), [clerk, cashier] = p.stand, pile = itemFoot(only(p, 'shoebox pile')), benches = named(p, 'shoe fitting bench').map(itemFoot);
  assert.ok(clerk.staff && clerk.hold === 'box' && clerk.walk, '店员抱着鞋盒在走'); const w = clerk.walk!;
  assert.ok(gapTo(clerk.x, clerk.z, pile) <= 1.0, '从鞋盒堆那儿出发'); assert.ok(benches.some((f) => gapTo(w[0], w[1], f) <= 1.2), '走到试鞋凳那边'); assert.ok(Math.hypot(w[0] - clerk.x, w[1] - clerk.z) >= 1.5);
  const cash = itemFoot(only(p, 'checkout counter')); assert.ok(cashier.staff && cashier.z < cash[1] && gapTo(cashier.x, cashier.z, cash) <= 0.6 && facingFoot(cashier, cash) > 0.99, '收银员在收银台后面');
  for (const f of benches) assert.equal(p.stand.filter((s) => !s.staff && sitting(s) && inside(s, f)).length, 1, '每条试鞋凳上坐着一个试鞋的');
  const left = p.stand.find((s) => !s.staff && sitting(s) && near(s.x, BENCH_X[0] - 0.3) && near(s.z, BENCH_Z)); assert.ok(left);
  const mf = itemFoot(only(p, 'shoe mirror')); assert.ok(facingFoot(left, mf) > 0.99 && gapTo(left.x, left.z, mf) < 1.6, '左边试鞋的对着试鞋镜');
  const glass = only(p, 'shoe mirror').parts.find((x) => x.c === '#d6ecf5'); assert.ok(glass && Math.cos(glass.ry || 0) < -0.99 && left.z < mf[1], '镜面朝着坐着试鞋的人');
  const walls = named(p, 'shoe wall').map(itemFoot), lookers = p.stand.filter((s) => !s.staff && !s.on && walls.some((f) => gapTo(s.x, s.z, f) <= 1.0 && facingFoot(s, f) > 0.99));
  assert.ok(lookers.length >= 2, '看鞋墙的客人 ' + lookers.length); assert.ok(walls.every((f) => lookers.some((s) => gapTo(s.x, s.z, f) <= 1.0 && facingFoot(s, f) > 0.99)), '两面墙前各有人看');
});

test('一种地方一个样子：四间的摆法、占地家具的名字合起来互相都不一样；也和全城别的任何一间不一样（包括原来那间手信店、小服装店）', () => {
  const sigs = KEYS.map((k) => stdSig(planOf(k))), shapes = KEYS.map((k) => shapeOf(planOf(k)));
  assert.equal(new Set(sigs).size, KEYS.length); assert.equal(new Set(shapes).size, KEYS.length);
  for (const v of ['gift', 'clothes']) { const old = roomPlan({ kind: 'shop', v }, 0); assert.ok(!sigs.includes(stdSig(old)) && !shapes.includes(shapeOf(old)), `和原来那间 shop/${v} 一样`); }
  /* 接线以后名单里也有这四间，跳过它们自己 */
  const mine = new Set<string>(KEYS);
  for (const r of ROOM_REFS) {
    if (mine.has(refKey(r))) continue; const p = roomPlan(r, 0), s = stdSig(p);
    assert.ok(!sigs.includes(s), `${refKey(r)} 摆的家具名字和这四间里的一间一模一样：${s}`); assert.ok(!shapes.includes(shapeOf(p)), `${refKey(r)} 和这四间里的一间摆法一样`);
  }
});

test('装扮的空位和玩家的站位：贴墙、地面都找得到；合适的每件摆设放上去都守规矩；玩家有六个站位，第 0 个在门这一侧的前排；屋里有事可做', () => {
  for (const k of KEYS) {
    const p = planOf(k), bigs = [...bigPropsFor(p.kind), ...SIGN_PROPS], smalls = smallPropsFor(p.kind), ws = wallSpots(p), fs = floorSpots(p);
    assert.ok(ws.length >= 1, k + ' 找不到贴墙的空位'); assert.ok(ws.some((s) => s.open), k + ' 要有一个身后空着的贴墙空位'); assert.ok(fs.length >= 4, `${k} 的地面空位只有 ${fs.length} 个`);
    for (const s of ws.slice(0, 4)) for (const prop of bigs) { const it = propItem(prop, s.x, s.z, s.ry); assert.deepEqual(faults({ ...p, items: [...p.items, it] }, { only: [it] }), [], `${k}:${prop.name} 摆在 (${s.x}, ${s.z})`); }
    for (const s of fs.slice(0, 4)) for (const prop of smalls) { const it = propItem(prop, s.x, s.z, s.ry); assert.deepEqual(faults({ ...p, items: [...p.items, it] }, { only: [it] }), [], `${k}:${prop.name} 摆在 (${s.x}, ${s.z})`); }
    const vs = visitorSpots(p), m = mirrorPlan(p), vm = visitorSpots(m);
    assert.equal(vs.length, 6, k + ' 的玩家站位'); assert.ok(vs[0][0] > 0 && vs[0][1] > 0, `${k} 的第 0 个站位 (${vs[0]}) 不在门这一侧的前排`);
    assert.equal(vm.length, 6, k + ' 对调以后的玩家站位'); assert.ok(vm[0][0] < 0 && vm[0][1] > 0, `${k} 对调以后第 0 个站位 (${vm[0]}) 不在左边的前排`);
    const sp = spotsOf(p); assert.ok(sp.length >= 1 && sp.length <= 6 && spotsOf(m).length >= 1 && spotsOf(m).length <= 6, k + ' 能用的点');
    for (const label of SPEC[k].use) assert.ok(sp.some((s) => s.thing.label === label), `${k} 里排不上「${label}"`);
  }
});

/* 接没接上：名单里有这四间（venues.ts 的招牌规则加了那一行）。只改了 venues.ts、没接分派（venueRooms.ts）的时候，下面第一条会红：roomPlan 给的还是原来那间小店 */
const wired = KEYS.every((k) => ROOM_REFS.some((r) => refKey(r) === k));

test('接上以后 · roomPlan 给的就是这里搭的，十二种配色都一样（不看种子）；原来那间手信店、小服装店还在（别的招牌还在用）', { skip: !wired }, () => {
  for (const k of KEYS) { const { kind, v } = SPEC[k], want = fingerprint(planOf(k)); for (let s = 0; s < 12; s++) assert.equal(fingerprint(roomPlan({ kind, v }, s)), want, `${k} 第 ${s} 种配色`); }
  for (const k of ['shop/gift', 'shop/clothes']) assert.ok(ROOM_REFS.some((r) => refKey(r) === k), k + ' 还在名单里');
});

test('接上以后 · 街上挂“黄酒”“竹编 · 藤编”“花布 · 蓝染”“波鞋”的楼进去是这四间，别的招牌一栋都没被抢走；背景声是安静的', { skip: !wired }, () => {
  const want: [string, Key][] = [['Homemade Rice Wine', 'shop/wine'], ['Ontario Icewine & Cider', 'shop/wine'], ['Wicker · Rattan Baskets', 'shop/craft'], ['Quilts · Print Fabric', 'shop/dye'], ['Sneaker Street', 'shop/shoes']];
  for (const [sign, k] of want) assert.equal(refKey(roomOfSign(sign, 8)), k, sign);
  const RE: Record<Key, RegExp> = { 'shop/wine': /Rice Wine|Icewine/, 'shop/craft': /Bamboo|Rattan/, 'shop/dye': /Indigo|Print Fabric/, 'shop/shoes': /Sneaker/ }, hit = new Map<Key, number>();
  /* 2026-11-27 "the sixty places": sign-only buildings are scenery — they are not on the building list and nobody walks in. The sign rules are still checked against every such sign on the streets as built */
  assert.ok(!allBuildings().some((b) => b.cat === 'sign' || (KEYS as string[]).includes(b.ref)), 'none of these four rooms is behind an open door');
  for (const [d, f] of Object.entries(RAW_STREETS)) for (const b of f().blds) {
    if (b.place || !b.sign) continue; const k = KEYS.find((x) => RE[x].test(b.sign!)), ref = refKey(roomOfSign(b.sign, b.h));
    if (k) { assert.equal(ref, k, `${d}"${b.sign}"`); hit.set(k, (hit.get(k) || 0) + 1); } else assert.ok(!(KEYS as string[]).includes(ref), `${d}"${b.sign}」被这几间抢走了`);
  }
  for (const k of KEYS) assert.ok((hit.get(k) || 0) >= 1, k + ' 在街上至少有一栋');
  for (const k of KEYS) { const { kind, v } = SPEC[k], amb = soundOf(kind, v); assert.equal(amb, 'quiet', k); assert.ok((AMBS as readonly string[]).includes(amb)); }
});

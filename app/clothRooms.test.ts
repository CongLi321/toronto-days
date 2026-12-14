// 服装批发城、布料店、裁缝铺三间屋子（rooms/clothRooms.ts，spec-match.md 3.5 和 4.2 的 M22）：接线以前就能查。
// 查的和接线以后 venues.test.ts、roomChecks.test.ts、roomDress.test.ts、roomUse.test.ts 对每间屋子查的是同一套（不穿模、不闪、人站的位置、装扮的空位、玩家的站位），
// 再加这三间自己的：规格表里“钉的”家具一样不少、摆的地方对、人在干规格说的事，三间各是各的样子，也和全城别的屋子（包括原来那间小服装店）不一样。
// 最后一组等总装的人把它们接进 venueRooms.ts、venues.ts 才跑：没接的时候跳过。
import test from 'node:test';
import assert from 'node:assert/strict';
import { allBuildings, refKey, shapeOf } from './buildings';
import { LAYOUTS, RAW_STREETS } from './layouts';
import { insideOfPlace } from './placeInside';
import { LANE_A, LANE_B, MIRROR_Z, ROLL_R, ROW_BACK, ROW_FRONT, SEW_SEAT, STALL_SEAT, STALL_W, STALL_X, clothesStalls, fabricShop, hsl, rollColour, tailorShop } from './rooms/clothRooms';
import { P, bx, type Rm } from './roomKit';
import { faults, fingerprint, gapTo, itemFoot } from './roomChecks';
import { FLOOR_MIX, FLOOR_TINTS, WALL_MIX, WALL_TINTS, floorSpots, mirrorPlan, tint, wallSpots } from './roomDress';
import { SIGN_PROPS, bigPropsFor, propItem, smallPropsFor } from './roomProps';
import { spotsOf, visitorSpots } from './roomUse';
import { AMBS, type Amb } from './sfx';
import * as venues from './venues';
import { roomPlan, type Item, type RoomPlan, type Stand } from './venueRooms';

const { ROOM_REFS, ROOM_SOUND, roomOfPlace, roomOfSign } = venues;
type ClothingVenue = 'market/clothes' | 'shop/fabric' | 'shop/tailor';
interface Spec { kind: venues.RoomKind; v: string; build: () => Rm; /** 规格 3.5 那张表里的大小：宽 × 深 × 高 */ size: [number, number, number]; /** 要不要那盏普通的顶灯（批发城用自己的一排排灯管） */ lamp: boolean }
const SPEC: Record<ClothingVenue, Spec> = {
  'market/clothes': { kind: 'market', v: 'clothes', build: clothesStalls, size: [16, 10, 4.2], lamp: false },
  'shop/fabric': { kind: 'shop', v: 'fabric', build: fabricShop, size: [11, 8, 3.6], lamp: true },
  'shop/tailor': { kind: 'shop', v: 'tailor', build: tailorShop, size: [10, 7.5, 3.4], lamp: true },
};
const KEYS = Object.keys(SPEC) as ClothingVenue[];

/** 照 roomPlan 的最后两步：右墙上的门、要的话一盏顶灯，拼成一份图纸 */
function planFrom(r: Rm, kind: venues.RoomKind, v: string): RoomPlan {
  if (r.walls === 'all') r.right('door', r.door, 1.1, 1.1, 2.2, '#8a6442', {}, 0.1); if (r.lamp) r.ceil('overhead light', [bx(0, r.h - 0.08, 0.6, 1.6, 0.06, 0.5, '#ffe9b8', { glow: true })]);
  return { kind, v, w: r.w, d: r.d, h: r.h, wall: r.wall, floor: r.floor, door: r.door, items: r.items, stand: r.stand, extras: r.extras, light: r.light, movers: r.movers, walls: r.walls };
}
/* 每间只搭一次：玩家站位、能用的点都按图纸对象记着，同一份才不重算 */
const BUILT = new Map<ClothingVenue, RoomPlan>();
const planOf = (k: ClothingVenue): RoomPlan => { let p = BUILT.get(k); if (!p) { const s = SPEC[k]; p = planFrom(s.build(), s.kind, s.v); BUILT.set(k, p); } return p; };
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
const rgb = (c: string) => { const n = parseInt(c.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
/** 两个颜色差多少：红绿蓝三路差的和（0–765） */
const colourGap = (a: string, b: string) => { const x = rgb(a), y = rgb(b); return Math.abs(x[0] - y[0]) + Math.abs(x[1] - y[1]) + Math.abs(x[2] - y[2]); };

test('色相换颜色的小算术：纯红、纯绿、纯蓝、灰都对；色相转一圈回到原处', () => {
  assert.equal(hsl(0, 1, 0.5), '#ff0000'); assert.equal(hsl(120, 1, 0.5), '#00ff00'); assert.equal(hsl(240, 1, 0.5), '#0000ff'); assert.equal(hsl(77, 0, 0.5), '#808080');
  assert.equal(hsl(400, 0.55, 0.4), hsl(40, 0.55, 0.4)); assert.equal(hsl(-20, 0.55, 0.4), hsl(340, 0.55, 0.4)); assert.match(rollColour(1, 3, 22), /^#[0-9a-f]{6}$/);
});

test('三间都搭得出来、每次一样；大小照规格；件数、零件在限度里；没有会动的东西（规格写的是“无”）；人自己排好了（own）', () => {
  for (const k of KEYS) {
    const s = SPEC[k], r = s.build(), p = planOf(k);
    assert.equal(r.own, true, k + '：背景人自己排，不走 EXTRA'); assert.equal(fingerprint(planFrom(r, s.kind, s.v)), fingerprint(p), k + ' 两次搭出来不一样');
    assert.deepEqual([p.w, p.d, p.h], s.size, k + ' 的大小'); assert.equal(p.door, p.d / 2 - 2, k + ' 的门在右墙 d/2 − 2'); assert.equal(p.walls, 'all');
    assert.ok(p.items.length >= 8, k + ' 摆设太少'); assert.ok(partsOf(p) <= 700, `${k} 零件 ${partsOf(p)}，要给装扮和以后留余量`);
    assert.equal(p.movers.length, 0, k + ' 会动的东西');
    assert.equal(named(p, 'overhead light').length, s.lamp ? 1 : 0, k + ' 的顶灯'); if (!s.lamp) assert.ok(named(p, 'light tube').length >= 1, k + ' 不要顶灯，就得有自己的灯管');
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

test('批发城：八个 2.3 米宽的窄档口，两排各四家一家挨一家，中间夹一条两米多宽的过道；后排靠着后墙', () => {
  const p = planOf('market/clothes'), feet = named(p, 'Clothing booth').map(itemFoot);
  assert.equal(feet.length, 8, '八个档口'); assert.ok(feet.length >= 6);
  const back = feet.filter((f) => mid(f)[1] < 0.5 * (ROW_BACK + ROW_FRONT)), front = feet.filter((f) => mid(f)[1] > 0.5 * (ROW_BACK + ROW_FRONT));
  assert.equal(back.length, 4, '后排四家'); assert.equal(front.length, 4, '前排四家');
  for (const row of [back, front]) {
    const s = [...row].sort((a, b) => a[0] - b[0]); assert.deepEqual(s.map((f) => +mid(f)[0].toFixed(3)), STALL_X);
    for (const f of s) assert.ok(Math.abs(f[2] - f[0] - STALL_W) < 1e-6, '档口宽 ' + (f[2] - f[0]));
    for (let i = 1; i < s.length; i++) assert.ok(Math.abs(s[i][0] - s[i - 1][2]) < 1e-6, '一家挨着一家，中间没有缝');
  }
  for (const f of back) assert.ok(Math.abs(f[1] + p.d / 2) < 1e-6, '后排靠着后墙');
  const a0 = Math.max(...back.map((f) => f[3])), a1 = Math.min(...front.map((f) => f[1]));
  assert.ok(a1 - a0 >= 2.0, '过道 ' + (a1 - a0)); assert.ok(LANE_A > a0 + 0.6 && LANE_A < a1 - 0.6 && LANE_B > a0 + 0.6 && LANE_B < a1 - 0.6 && LANE_B - LANE_A >= 0.5, '两条走道都在过道里');
});

test('批发城：每个档口三面挂满衣服，里面一张小凳、一个小柜台，柜台在朝过道的那一边；前排背板外面也挂着衣服；每家都有一个卖货的', () => {
  const p = planOf('market/clothes'), people = everyone(p);
  for (const it of named(p, 'Clothing booth')) {
    const f = itemFoot(it), [cx, cz] = mid(f), isBack = cz < 0.5 * (ROW_BACK + ROW_FRONT), tag = `${isBack ? '后' : '前'}排 x ${cx.toFixed(2)} 的档口`;
    /* 背板上贴着挂的样衣（薄薄一层）：上衣连袖子、裙子；两边隔板上横杆挂的（和隔板垂直） */
    const flat = it.parts.filter((x) => x.g === 'box' && x.s[2] === 0.03), sides = it.parts.filter((x) => x.g === 'box' && x.s[0] === 0.4 && x.s[2] === 0.06);
    const panel = isBack ? f[1] : f[3], inner = flat.filter((x) => Math.abs(x.p[2] - panel) < 0.1 && (isBack ? x.p[2] > panel : x.p[2] < panel - 0.03));
    assert.ok(inner.length >= 12, tag + ' 背板上的样衣 ' + inner.length); assert.ok(new Set(inner.map((x) => x.c)).size >= 4, tag + ' 背板上的颜色太少');
    assert.equal(sides.filter((x) => x.p[0] < cx).length, 4, tag + ' 左边隔板挂四件'); assert.equal(sides.filter((x) => x.p[0] > cx).length, 4, tag + ' 右边隔板挂四件');
    const stools = it.parts.filter((x) => x.g === 'cyl' && x.s[0] === 0.17), desks = it.parts.filter((x) => x.g === 'box' && x.s[0] === 0.8 && x.s[1] === 0.9 && x.s[2] === 0.44);
    assert.equal(stools.length, 1, tag + ' 一张小凳'); assert.equal(desks.length, 1, tag + ' 一个小柜台');
    assert.ok(isBack ? desks[0].p[2] > stools[0].p[2] : desks[0].p[2] < stools[0].p[2], tag + '：柜台在开口那一边（后排朝镜头，前排朝过道）');
    if (!isBack) { const outer = flat.filter((x) => x.p[2] > f[3] - 0.03); assert.ok(outer.length >= 8, tag + '：背对镜头的背板外面要挂衣服 ' + outer.length); }
    const sellers = people.filter((s) => s.on && inside(s, f)); assert.equal(sellers.length, 1, tag + ' 里卖货的人');
    assert.ok(facing(sellers[0], cx, isBack ? cz + 5 : cz - 5) > 0.99, tag + '：卖货的面朝过道');
  }
  assert.equal(named(p, 'plastic bag pile').length, 2, '两堆黑胶袋'); only(p, 'cart'); only(p, 'packing table'); assert.equal(named(p, 'plastic stool').length, 2);
  assert.ok(named(p, 'plastic bag pile').every((it) => it.parts.every((x) => x.g === 'sph' && rgb(x.c).every((n) => n < 60))), '胶袋是黑的');
  assert.ok(only(p, 'freight elevator').layer === 'wall' && itemFoot(only(p, 'freight elevator'))[2] >= p.w / 2 - 0.2, '货梯在右墙上');
});

test('批发城的人：老板坐在后排档口的小凳上、伙计站在隔壁档口里；四个拎着大袋子的客人在过道里来回挑货；搬运工抱着货站在推车把手后面；打包台边有人在打包', () => {
  const p = planOf('market/clothes'), stalls = named(p, 'Clothing booth').map(itemFoot), back = stalls.filter((f) => mid(f)[1] < 0.5 * (ROW_BACK + ROW_FRONT));
  const [boss, hand] = p.stand;
  assert.ok(boss.staff && boss.a === 'Sitting' && boss.on, '老板坐着'); assert.ok(Math.abs(boss.x - (STALL_X[1] + STALL_SEAT[0])) < 1e-9 && Math.abs(boss.z - (ROW_BACK + STALL_SEAT[1])) < 1e-9, '老板坐在后排第二家的小凳上');
  const stool = named(p, 'Clothing booth').flatMap((it) => it.parts).find((x) => x.g === 'cyl' && x.s[0] === 0.17 && Math.hypot(x.p[0] - boss.x, x.p[2] - boss.z) < 1e-9); assert.ok(stool, '老板屁股底下就是那张小凳');
  assert.ok(hand.staff && hand.on && hand.a !== 'Sitting', '伙计站着'); for (const s of [boss, hand]) { assert.ok(back.some((f) => inside(s, f)), '上班的在后排档口里（镜头看得见）'); assert.equal(s.ry, 0, '面朝过道和镜头'); }
  const a0 = Math.max(...back.map((f) => f[3])), a1 = Math.min(...stalls.filter((f) => !back.includes(f)).map((f) => f[1]));
  const buyers = p.stand.filter((s) => !s.staff && s.walk);
  assert.equal(buyers.length, 4, '四个在过道里挑货的客人');
  for (const s of buyers) {
    const w = s.walk!; assert.equal(s.hold, 'bag', '拎着大袋子'); assert.ok(Math.hypot(w[0] - s.x, w[1] - s.z) >= 1.5, '走得够远');
    for (const z of [s.z, w[1]]) assert.ok(z > a0 + 0.24 && z < a1 - 0.24, '在两排档口中间的过道里');
    assert.ok(w[2] === P ? Math.abs(w[1] - LANE_A) < 1e-9 : w[2] === 0 && Math.abs(w[1] - LANE_B) < 1e-9, '走到一家门口停下来，面朝靠得近的那一排');
  }
  const cart = itemFoot(only(p, 'cart')), porter = p.extras.filter((s) => s.hold === 'box');
  assert.equal(porter.length, 1, '一个搬运工'); assert.ok(gapTo(porter[0].x, porter[0].z, cart) <= 0.6 && facingFoot(porter[0], cart) > 0.99, '搬运工站在推车旁边、面朝推车');
  assert.ok(porter[0].x > cart[2], '站在把手那一头');
  const pack = itemFoot(only(p, 'packing table')); assert.ok(everyone(p).filter((s) => gapTo(s.x, s.z, pack) <= 0.6).length >= 2, '打包台边两个人');
});

test('布料店：后墙两个布匹架，一卷卷布横躺着、截面朝镜头；同一层左右挨着的两卷颜色几乎一样，一层走过去颜色慢慢变；两个架子是两个色系', () => {
  const p = planOf('shop/fabric'), racks = named(p, 'fabric bolt rack'); assert.equal(racks.length, 2, '两个布匹架');
  const firsts: string[] = [];
  for (const it of racks) {
    const f = itemFoot(it); assert.ok(Math.abs(f[1] + p.d / 2) < 1e-6, '布匹架靠着后墙'); assert.ok(Math.max(...it.parts.filter((x) => x.g === 'box').map((x) => x.p[1] + x.s[1] / 2)) <= 2.4 + 1e-9, '架子 2.4 米高');
    const rolls = it.parts.filter((x) => x.g === 'cyl' && x.rx === P / 2 && x.s[0] === ROLL_R); assert.equal(rolls.length, 92, '四层、每层 23 卷横躺着（轴朝镜头）');
    for (let lv = 0; lv < 4; lv++) {
      const row = rolls.filter((x) => Math.floor((x.p[1] - 0.12) / 0.56) === lv).sort((a, b) => a.p[0] - b.p[0]); assert.equal(row.length, 23, '第 ' + lv + ' 层');
      for (let m = 1; m < row.length; m++) assert.ok(colourGap(row[m].c, row[m - 1].c) <= 12, `第 ${lv} 层第 ${m} 卷和左边那卷颜色差太多`);
      assert.ok(colourGap(row[0].c, row[22].c) >= 40, `第 ${lv} 层从左到右颜色没怎么变`);
    }
    const ends = [...rolls].sort((a, b) => a.p[1] - b.p[1] || a.p[0] - b.p[0]); assert.ok(colourGap(ends[0].c, ends[ends.length - 1].c) >= 150, '一个架子从下到上是一大段颜色'); firsts.push(ends[0].c);
  }
  assert.ok(colourGap(firsts[0], firsts[1]) >= 150, '两个架子是两个色系');
});

test('布料店：量布台上摊着一段布、右头压着同色的那卷，前沿一条黄尺子、一把张开的剪刀；左墙一面布样墙；右后角一堆竖着的布卷', () => {
  const p = planOf('shop/fabric'), desk = only(p, 'measuring table'), df = itemFoot(desk);
  assert.ok(df[2] - df[0] >= 3.0, '量布台是一张长台'); assert.ok(Math.abs(mid(df)[0]) < p.w / 4 && Math.abs(mid(df)[1]) < p.d / 4, '量布台在屋子中间');
  const cloth = desk.parts.filter((x) => x.g === 'box' && x.s[1] === 0.01), roll = desk.parts.filter((x) => x.g === 'cyl' && x.rx === P / 2);
  assert.equal(cloth.length, 1, '摊开的布'); assert.equal(roll.length, 1, '一卷布'); assert.equal(roll[0].c, cloth[0].c, '摊开的就是那一卷');
  assert.ok(desk.parts.some((x) => x.g === 'box' && x.c === '#f2c200' && x.s[1] <= 0.02 && x.s[0] >= 2.5), '前沿一条长长的黄尺子');
  const blades = desk.parts.filter((x) => x.g === 'box' && x.ry !== undefined && x.ry !== 0); assert.equal(blades.length, 2, '剪刀两片刀'); assert.ok((blades[0].ry || 0) === -(blades[1].ry || 0), '两片刀张开');
  const wall = only(p, 'swatch wall'), wf = itemFoot(wall); assert.equal(wall.layer, 'wall'); assert.ok(wf[0] <= -p.w / 2 + 0.2, '布样墙在左墙上');
  const swatches = wall.parts.filter((x) => x.s[1] < 0.5); assert.ok(swatches.length >= 20, '布样 ' + swatches.length); assert.ok(new Set(swatches.map((x) => x.c)).size >= 20, '布样一块一个颜色');
  const pile = only(p, 'fabric roll pile'), pf = itemFoot(pile), up = pile.parts.filter((x) => x.g === 'cyl' && !x.rx && x.s[1] >= 1.2);
  assert.ok(up.length >= 8, '竖着的布卷 ' + up.length); assert.ok(mid(pf)[0] > p.w / 4 && mid(pf)[1] < -p.d / 4, '布卷堆在右后角');
});

test('布料店的人：老板站在量布台后面面朝台子量布，店员在收银台后面；至少三个客人在摸布（面朝布匹架、布样墙、布卷堆，一米以内）', () => {
  const p = planOf('shop/fabric'), [boss, clerk] = p.stand, df = itemFoot(only(p, 'measuring table')), cash = itemFoot(only(p, 'checkout counter'));
  assert.ok(boss.staff && boss.z < df[1] && gapTo(boss.x, boss.z, df) <= 0.5 && facingFoot(boss, df) > 0.99, '老板在量布台后面量布');
  assert.ok(clerk.staff && clerk.z < cash[1] && gapTo(clerk.x, clerk.z, cash) <= 0.5 && facingFoot(clerk, cash) > 0.99, '店员在收银台后面');
  const cloth = [...named(p, 'fabric bolt rack'), ...named(p, 'swatch wall'), ...named(p, 'fabric roll pile')].map(itemFoot);
  const touch = everyone(p).filter((s) => !s.staff && cloth.some((f) => gapTo(s.x, s.z, f) <= 1.0 && facingFoot(s, f) > 0.9));
  assert.ok(touch.length >= 3, '摸布料的 ' + touch.length); assert.ok(p.stand.filter((s) => !s.staff && touch.includes(s)).length >= 3, '其中三个是有名有姓、能聊的客人');
});

test('裁缝铺：两台老式缝纫机（木台、铸铁腿、黑机头、后面一把椅子）；裁剪台上有纸样和划粉；两个人台；熨烫台上一只熨斗；挂衣杆挂着做好的衣服；右墙一面穿衣镜', () => {
  const p = planOf('shop/tailor'), machines = named(p, 'sewing machine'); assert.equal(machines.length, 2, '两台缝纫机');
  for (const it of machines) {
    assert.ok(it.parts.filter((x) => x.c === '#1b1b1b').length >= 4, '黑色的机头'); assert.ok(it.parts.some((x) => x.c === '#d4af37'), '机头上一条金线');
    assert.ok(it.parts.some((x) => x.g === 'cyl' && x.rz === P / 2 && x.s[0] >= 0.2), '台子下面的大轮'); assert.ok(it.parts.some((x) => x.g === 'box' && x.s[0] === 0.46 && x.s[1] === 0.07), '后面一把椅子');
  }
  const cut = only(p, 'cutting table'), pieces = cut.parts.filter((x) => x.g === 'box' && x.s[1] < 0.01 && ['#e6d3a8', '#efe2c2', '#d9c393'].includes(x.c));
  assert.ok(pieces.length >= 3, '台上三片纸样'); assert.ok(cut.parts.some((x) => x.c === '#f4f4f1' && x.s[0] <= 0.1), '一块划粉'); assert.ok(cut.parts.some((x) => x.c === '#f2c200'), '一条软尺');
  assert.equal(named(p, 'dress form').length, 2, '两个人台'); for (const it of named(p, 'dress form')) assert.ok(it.parts.some((x) => x.g === 'sph') && Math.max(...it.parts.map((x) => x.p[1] + x.s[1] / 2)) >= 1.5, '人台有身子、一人高');
  assert.ok(only(p, 'ironing table').parts.some((x) => x.c === '#cfd3d8'), '熨烫台上一只熨斗');
  const rail = only(p, 'clothes rail'); assert.ok(rail.parts.filter((x) => x.g === 'box' && x.s[0] === 0.07).length >= 6, '挂衣杆上挂着做好的衣服'); only(p, 'fabric rack'); assert.ok(named(p, 'pattern wall').length === 1 && named(p, 'pattern wall')[0].layer === 'wall');
  const mirror = only(p, 'dressing mirror'), mf = itemFoot(mirror); assert.equal(mirror.layer, 'wall'); assert.ok(mf[2] >= p.w / 2 - 0.2 && Math.abs(mid(mf)[1] - MIRROR_Z) < 1e-9, '穿衣镜在右墙上');
});

test('裁缝铺的人：裁缝坐在缝纫机后面的椅子上，徒弟站在熨烫台后面面朝台子熨衣服；一个客人站在穿衣镜前量身，身后有人给他量；有人坐在长凳上等', () => {
  const p = planOf('shop/tailor'), [tailor, prentice] = p.stand;
  assert.ok(tailor.staff && tailor.a === 'Sitting' && tailor.on && tailor.ry === 0, '裁缝坐着、面朝缝纫机');
  /* 椅面（0.46 见方的那一块）就在台面正后方 SEW_SEAT 米，裁缝正坐在椅面上 */
  const seated = named(p, 'sewing machine').filter((it) => { const top = it.parts.find((x) => x.g === 'box' && x.s[0] === 1.0 && x.s[2] === 0.5), seat = it.parts.find((x) => x.g === 'box' && x.s[0] === 0.46 && x.s[1] === 0.07);
    return top && seat && Math.abs(seat.p[2] - top.p[2] - SEW_SEAT) < 1e-9 && Math.abs(seat.p[0] - tailor.x) < 1e-9 && Math.abs(seat.p[2] - tailor.z) < 1e-9; });
  assert.equal(seated.length, 1, '坐在一台缝纫机后面的椅子上');
  const iron = itemFoot(only(p, 'ironing table')); assert.ok(prentice.staff && !prentice.on && gapTo(prentice.x, prentice.z, iron) <= 0.5 && facingFoot(prentice, iron) > 0.99, '徒弟站在熨烫台后面熨衣服');
  const guest = p.stand.find((s) => !s.staff && s.x > p.w / 2 - 1.0 && Math.abs(s.z - MIRROR_Z) < 0.4); assert.ok(guest, '穿衣镜前站着一个客人'); assert.ok(guest.a !== 'Sitting' && facing(guest, p.w / 2, guest.z) > 0.99, '客人面朝镜子站着');
  const gx = guest.x, gz = guest.z;
  assert.ok(everyone(p).some((s) => s !== guest && Math.hypot(s.x - gx, s.z - gz) <= 1.0 && facing(s, gx, gz) > 0.99), '身后有人给他量身');
  const bench = itemFoot(only(p, 'bench')); assert.ok(everyone(p).some((s) => s.a === 'Sitting' && s.on && !s.staff && gapTo(s.x, s.z, bench) < 0.3), '长凳上坐着等的人');
});

test('一种地方一个样子：三间的摆法、占地家具的名字合起来互相都不一样；也和全城别的任何一间不一样（包括原来那间小服装店）', () => {
  const sigs = KEYS.map((k) => stdSig(planOf(k))), shapes = KEYS.map((k) => shapeOf(planOf(k)));
  assert.equal(new Set(sigs).size, 3); assert.equal(new Set(shapes).size, 3);
  const old = roomPlan({ kind: 'shop', v: 'clothes' }, 0); assert.ok(!sigs.includes(stdSig(old)) && !shapes.includes(shapeOf(old)), '和原来那间小服装店一样');
  /* 接线以后名单里也有这三间，跳过它们自己 */
  const mine = new Set<string>(KEYS);
  for (const r of ROOM_REFS) {
    if (mine.has(refKey(r))) continue; const p = roomPlan(r, 0), s = stdSig(p);
    assert.ok(!sigs.includes(s), `${refKey(r)} 摆的家具名字和这三间里的一间一模一样：${s}`); assert.ok(!shapes.includes(shapeOf(p)), `${refKey(r)} 和这三间里的一间摆法一样`);
  }
});

test('装扮的空位和玩家的站位：贴墙、地面都找得到；合适的每件摆设放上去都守规矩；玩家有六个站位，第 0 个在门这一侧的前排；能坐一会儿', () => {
  for (const k of KEYS) {
    const p = planOf(k), bigs = [...bigPropsFor(p.kind), ...SIGN_PROPS], smalls = smallPropsFor(p.kind), ws = wallSpots(p), fs = floorSpots(p);
    assert.ok(ws.length >= 1, k + ' 找不到贴墙的空位'); assert.ok(ws.some((s) => s.open), k + ' 要有一个身后空着的贴墙空位'); assert.ok(fs.length >= 4, `${k} 的地面空位只有 ${fs.length} 个`);
    for (const s of ws.slice(0, 4)) for (const prop of bigs) { const it = propItem(prop, s.x, s.z, s.ry); assert.deepEqual(faults({ ...p, items: [...p.items, it] }, { only: [it] }), [], `${k}:${prop.name} 摆在 (${s.x}, ${s.z})`); }
    for (const s of fs.slice(0, 4)) for (const prop of smalls) { const it = propItem(prop, s.x, s.z, s.ry); assert.deepEqual(faults({ ...p, items: [...p.items, it] }, { only: [it] }), [], `${k}:${prop.name} 摆在 (${s.x}, ${s.z})`); }
    const vs = visitorSpots(p), m = mirrorPlan(p), vm = visitorSpots(m);
    assert.equal(vs.length, 6, k + ' 的玩家站位'); assert.ok(vs[0][0] > 0 && vs[0][1] > 0, `${k} 的第 0 个站位 (${vs[0]}) 不在门这一侧的前排`);
    assert.equal(vm.length, 6, k + ' 对调以后的玩家站位'); assert.ok(vm[0][0] < 0 && vm[0][1] > 0, `${k} 对调以后第 0 个站位 (${vm[0]}) 不在左边的前排`);
    const sp = spotsOf(p); assert.ok(sp.length >= 1 && sp.length <= 6 && spotsOf(m).length <= 6, k + ' 能用的点'); assert.ok(sp.some((s) => s.thing.label === 'Sit a while'), k + ' 里能坐一会儿');
  }
});

/* 接没接上：名单里有这三间（venues.ts 的 PLACE_ROOM、招牌规则改了）。只改了 venues.ts、没接分派（venueRooms.ts）的时候，下面第一条会红：roomPlan 给的还是原来那间小服装店 */
const wired = KEYS.every((k) => ROOM_REFS.some((r) => refKey(r) === k));
/* soundOf 和 SOUND_V 是 M8 接线时加进 venues.ts 的：还没加的时候是 undefined，那一句按种类查 */
const sound = venues as unknown as { soundOf?: (kind: venues.RoomKind, v?: string) => Amb };

test('接上以后 · roomPlan 给的就是这里搭的，十二种配色都一样（不看种子）；原来那间小服装店还在（地图上的服装店、奥特莱斯時裝在用）', { skip: !wired }, () => {
  for (const k of KEYS) { const { kind, v } = SPEC[k], want = fingerprint(planOf(k)); for (let s = 0; s < 12; s++) assert.equal(fingerprint(roomPlan({ kind, v }, s)), want, `${k} 第 ${s} 种配色`); }
  assert.ok(ROOM_REFS.some((r) => refKey(r) === 'shop/clothes')); assert.equal(refKey(roomOfSign('Fashion', 12)), 'shop/clothes');
  const old = new Set(roomPlan({ kind: 'shop', v: 'clothes' }, 0).items.map((it) => it.n)); assert.ok(old.has('clothing rack') && old.has('mannequin'));
});

test('接上以后 · 圣劳伦斯两扇批发城的门进去都是档口；街上挂“布料”的进去是布料店、挂“裁缝”的进去是裁缝铺；背景声对', { skip: !wired }, () => {
  assert.equal(refKey(roomOfPlace('clothes')!), 'market/clothes');
  /* 2026-11-27 "the sixty places": the two clothing doors (St. Lawrence, the Financial District) are scenery now — the streets as built still hang the place on them, the real streets and the building list do not.
     The place itself still opens the stalls room. Signs are read on the streets as built too: a scenery building is not entered, but its sign still maps to the room */
  const doors = Object.entries(RAW_STREETS).flatMap(([d, f]) => f().blds.filter((b) => b.place === 'clothes').map(() => d)); assert.equal(doors.length, 2, '服装批发城、潮流服饰批发两扇门'); assert.ok(doors.includes('dongmen'));
  assert.ok(!Object.values(LAYOUTS).some((f) => f().blds.some((b) => b.place === 'clothes')), 'no clothing door on the real streets'); assert.equal(allBuildings().filter((b) => b.v.place === 'clothes').length, 0);
  const into = insideOfPlace(doors[0], 'clothes'); assert.ok(into); assert.equal(refKey(into), 'market/clothes'); assert.equal(into.kind, 'market'); assert.equal(into.v, 'clothes');
  let fabric = 0, tailor = 0;
  for (const f of Object.values(RAW_STREETS)) for (const b of f().blds) {
    if (!b.sign || b.place) continue; const r = refKey(roomOfSign(b.sign, b.h));
    if (/(?<!Print )Fabric/.test(b.sign)) { fabric++; assert.equal(r, 'shop/fabric', b.sign); } else if (/Tailor/.test(b.sign)) { tailor++; assert.equal(r, 'shop/tailor', b.sign); }
  }
  assert.ok(fabric >= 2, '布料市场、布料 · 成衣'); assert.ok(tailor >= 1, 'Tailor Shop');
  for (const k of KEYS) { const { kind, v } = SPEC[k], amb = sound.soundOf ? sound.soundOf(kind, v) : ROOM_SOUND[kind]; assert.equal(amb, kind === 'market' ? 'crowd' : 'quiet', k); assert.ok((AMBS as readonly string[]).includes(amb)); }
});

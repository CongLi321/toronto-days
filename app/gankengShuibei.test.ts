// 炮楼、老照片馆、检测站 · 验金、首饰加工 · 改圈四间屋子（rooms/gankengShuibei.ts，spec-match.md 3.5 和 4.2 的 M28）：接线以前就能查。
// 查的和接线以后 venues.test.ts、roomDress.test.ts、roomUse.test.ts 对每间屋子查的是同一套（不穿模、不闪、人站的位置、装扮的空位、玩家的站位），
// 再加这四间自己的：规格钉的家具和件数；炮楼的木梯、二层楼板、射击孔、瞭望窗、楼上往外看的人，讲解员和三个听的人，没有枪；
// 老照片馆的两面照片墙（只有泛黄和黑白）、相机对着布景、布景前摆姿势的一对；检测站的玻璃窗口和小槽、窗口后面的检测间、拿着首饰等的四个人；
// 首饰加工的三张有人坐的金工台、在转的抛光盘、取货窗口和等着改圈的人。
// 最后一组等总装的人接上以后才跑（现在跳过）：四块招牌真的指到这四间，小印度别的金铺、于人村别的楼没跟着变，背景声对得上。
import test from 'node:test';
import assert from 'node:assert/strict';
import { refKey, shapeOf } from './buildings';
import { LAYOUTS } from './layouts';
import { P, bx, type Rm } from './roomKit';
import { faults, fingerprint, gapTo, itemFoot, partBox, type Foot4 } from './roomChecks';
import { FLOOR_MIX, FLOOR_TINTS, WALL_MIX, WALL_TINTS, floorSpots, mirrorPlan, tint, wallSpots } from './roomDress';
import { SIGN_PROPS, bigPropsFor, propItem, smallPropsFor } from './roomProps';
import { spotsOf, visitorSpots } from './roomUse';
import { BACK_PHOTOS, FORT_EDGE, FORT_LOFT, POLISH_SPIN, SIDE_PHOTOS, assayDesk, goldsmithBench, photoHall, watchTower } from './rooms/gankengShuibei';
import { ROOM_INFO, ROOM_REFS, roomOfPlace, roomOfSign, soundOf } from './venues';
import { roomPlan, type Item, type Part, type RoomPlan, type Stand } from './venueRooms';

const MINE = {
  'museum/fort': { kind: 'museum', v: 'fort', make: watchTower }, 'museum/photo': { kind: 'museum', v: 'photo', make: photoHall },
  'market/assay': { kind: 'market', v: 'assay', make: assayDesk }, 'market/goldsmith': { kind: 'market', v: 'goldsmith', make: goldsmithBench },
} as const;
type Key = keyof typeof MINE;
const KEYS: Key[] = ['museum/fort', 'museum/photo', 'market/assay', 'market/goldsmith'];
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
/** 坐在这件家具上（离它不到 0.3 米）的人 */
const seatedAt = (p: RoomPlan, f: Foot4) => people(p).filter((s) => s.a === 'Sitting' && s.on && gapTo(s.x, s.z, f) < 0.3);
const rgb = (c: string) => { const n = parseInt(c.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };

test('四间都搭得出来，每次搭出来一模一样；大小、门照规格；自己把背景人排好了，用自己的灯', () => {
  for (const k of KEYS) {
    assert.equal(fingerprint(planFrom(MINE[k].make(), k)), fingerprint(planOf(k)), k + ' 两次搭出来不一样'); assert.equal(MINE[k].make().own, true, k + '：自己把背景人排好了（own），不走 EXTRA');
    assert.equal(count(planOf(k), 'overhead light'), 0, k + '：用自己的马灯、灯盘、日光灯，不要普通的长条顶灯');
  }
  const want: Record<Key, (number | string)[]> = { 'museum/fort': [10, 8, 6.5, 2, 'all'], 'museum/photo': [11, 8, 3.8, 2, 'all'], 'market/assay': [10, 7.5, 3.4, 1.75, 'all'], 'market/goldsmith': [10, 7.5, 3.4, 1.75, 'all'] };
  for (const k of KEYS) { const p = planOf(k); assert.deepEqual([p.w, p.d, p.h, p.door, p.walls], want[k], k + ' 的大小和门'); }
  assert.equal(planOf('museum/fort').wall, '#8c8478', '炮楼是厚石墙的颜色');
  assert.equal(new Set(KEYS.map((k) => planOf(k).wall)).size, 4, '四间的墙色各不一样'); assert.equal(new Set(KEYS.map((k) => planOf(k).floor)).size, 4, '四间的地面各不一样');
});

test('守规矩：原样和左右对调都不穿模、不闪、人站得对；大小、件数、零件在限度里；只有首饰加工的抛光盘会动；门口 1 米里是空的', () => {
  for (const k of KEYS) {
    const p = planOf(k);
    assert.deepEqual(faults(p), [], k); assert.deepEqual(faults(mirrorPlan(p), { doorLeft: true }), [], k + '（左右对调）');
    assert.ok(p.w >= 8 && p.w <= 17 && p.d >= 6.5 && p.d <= 10.5 && p.h >= 3 && p.h <= 7, k + ' 的大小');
    assert.ok(p.items.length >= 8, k + ' 摆设太少'); assert.ok(partsOf(p) <= 900 - 26, `${k} 零件 ${partsOf(p)}，装扮还要再加 26 个`);
    assert.equal(p.movers.length, k === 'market/goldsmith' ? 1 : 0, k + ' 会动的东西：规格只给抛光机的轮子写了“在转”');
    assert.ok(p.movers.reduce((n, m) => n + m.parts.length * (m.n || 1), 0) <= 90);
    /* 装扮要混墙色和地板色：颜色得是 #rrggbb，混出来六个墙色、五个地板色各不相同 */
    assert.match(p.wall, /^#[0-9a-f]{6}$/i); assert.match(p.floor, /^#[0-9a-f]{6}$/i);
    assert.equal(new Set(WALL_TINTS.map((t) => tint(p.wall, t, WALL_MIX))).size, 6, k); assert.equal(new Set(FLOOR_TINTS.map((t) => tint(p.floor, t, FLOOR_MIX))).size, 5, k);
    /* 不是左右对称的：对调出来是另一个样子，装扮的“对调”才算数 */
    assert.notEqual(fingerprint(mirrorPlan(p), { colours: false }), fingerprint(p, { colours: false }), k + ' 对调以后和原来一样');
    for (const it of p.items.filter((x) => x.layer === 'std')) { const f = itemFoot(it); assert.ok(!(f[2] > p.w / 2 - 1 && f[1] < p.door + 1 && f[3] > p.door - 1), `${k}:${it.n} 在门口 1 米里`); }
  }
});

test('人：上班的正好两个、排在最前面，行当对得上；客人至少四个，背景人有', () => {
  assert.deepEqual(ROOM_INFO.museum.roles, ['Tour guide', 'Museum staff']); assert.deepEqual(ROOM_INFO.market.roles, ['Stall owner', 'Stall helper']);
  for (const k of KEYS) {
    const p = planOf(k);
    assert.equal(p.stand.filter((s) => s.staff).length, 2, k + ' 上班的'); assert.ok(p.stand[0].staff && p.stand[1].staff, k + '：上班的两个位置排在最前面');
    assert.ok(p.stand.length - 2 >= 4, k + ' 客人的位置'); assert.ok(p.extras.length >= 1, k + ' 背景人'); assert.ok(p.extras.every((s) => !s.staff), k + '：上班的都是有名有姓的位置');
  }
});

test('炮楼：左边一部陡木梯靠在二层木楼板边上（栏杆在那儿留着口），楼板盖住后面一半、3.2 米高；墙上一道道射击孔，二层高处一扇小瞭望窗；不放枪', () => {
  const p = planOf('museum/fort'), X = p.w / 2, B = -p.d / 2;
  for (const [n, layer, want] of [['wooden ladder', 'std', 1], ['wooden loft floor', 'ceil', 1], ['lookout window', 'wall', 1], ['grain jar', 'std', 2], ['brass gong', 'std', 1], ['display panel', 'wall', 2], ['bench', 'std', 1], ['wooden post', 'std', 2], ['roof beam', 'ceil', 2]] as [string, Item['layer'], number][])
    assert.equal(count(p, n, layer), want, `炮楼的${n}(${layer}）该是 ${want} 件`);
  assert.ok(count(p, 'hurricane lantern', 'ceil') >= 2, 'hurricane lantern');
  /* 二层木楼板：最大的那块板面在 3.2 米，从后墙铺到 FORT_EDGE，横跨整间屋子，盖住三到六成的地面 */
  const loft = itemOf(p, 'wooden loft floor', 'ceil'), deck = loft.parts.reduce((a, x) => (x.s[0] * x.s[2] > a.s[0] * a.s[2] ? x : a)), db = partBox(deck);
  assert.ok(Math.abs(db[4] - FORT_LOFT) < 1e-9 && FORT_LOFT === 3.2, '楼板面 3.2 米高'); assert.ok(Math.abs(db[2] - B) < 1e-9 && Math.abs(db[5] - FORT_EDGE) < 1e-9, '楼板从后墙铺到 FORT_EDGE');
  assert.ok(db[3] - db[0] >= p.w - 1e-9, '楼板横跨整间屋子'); const share = (db[5] - db[2]) / p.d; assert.ok(share >= 0.3 && share <= 0.6, '楼板盖住一半左右的地面：' + share);
  /* 木梯：脚在地上、顶够到楼板，往后斜着靠在楼板边上；梯子顶那一段楼板边上没有栏杆 */
  const ladder = itemOf(p, 'wooden ladder'), lf = itemFoot(ladder);
  assert.ok(low(ladder) >= 0 && low(ladder) < 0.05 && high(ladder) >= FORT_LOFT - 0.05, `木梯从地上够到二层（${low(ladder)}–${high(ladder)})`);
  const top = ladder.parts.reduce((a, x) => (partBox(x)[4] > partBox(a)[4] ? x : a)), foot = ladder.parts.reduce((a, x) => (partBox(x)[1] < partBox(a)[1] ? x : a));
  assert.ok(ladder.parts.filter((x) => x.rx).length === 2, '两根斜着的梯帮'); assert.ok(ladder.parts.filter((x) => !x.rx).length >= 6, '横档');
  const rungs = ladder.parts.filter((x) => !x.rx).sort((a, b) => a.p[1] - b.p[1]); assert.ok(rungs.every((x, i) => i === 0 || (x.p[1] > rungs[i - 1].p[1] && x.p[2] < rungs[i - 1].p[2])), '横档一根比一根高、一根比一根靠后：梯子往后斜着');
  assert.ok(top.p[2] <= foot.p[2] + 1e-9 && lf[1] <= FORT_EDGE + 0.1 && lf[1] >= FORT_EDGE - 0.15, '木梯顶靠在楼板边上'); assert.ok(lf[0] < -X / 2, '木梯在左边');
  for (const x of loft.parts.filter((x) => partBox(x)[1] >= FORT_LOFT - 1e-9)) { const b = partBox(x); assert.ok(b[3] <= lf[0] || b[0] >= lf[2], '栏杆挡住了梯子上来的口'); }
  /* 射击孔：至少六道，后墙、左墙、右墙都有，楼下楼上都有；每道中间一条深色的窄缝 */
  const slits = itemsOf(p, 'gun slit', 'wall'); assert.ok(slits.length >= 6, '射击孔 ' + slits.length);
  const where = (it: Item) => { const b = partBox(it.parts[0]); return b[2] <= B + 0.2 ? 'back' : b[0] <= -X + 0.2 ? 'left' : 'right'; };
  for (const side of ['back', 'left', 'right']) assert.ok(slits.some((it) => where(it) === side), side + ' 墙上没有射击孔');
  assert.ok(slits.some((it) => high(it) < FORT_LOFT) && slits.some((it) => low(it) > FORT_LOFT), '楼下楼上都有射击孔');
  for (const it of slits) { const cut = it.parts.find((x) => Math.max(...rgb(x.c)) < 0x40); assert.ok(cut, '射击孔中间那条缝是深色的'); const w = where(it) === 'back' ? cut.s[0] : cut.s[2]; assert.ok(w <= 0.1 && cut.s[1] >= 0.6, '射击孔是窄窄的一条竖缝'); }
  /* 瞭望窗：在后墙、二层高处（窗底高出楼板一米），小小的一扇，玻璃外面是天 */
  const win = itemOf(p, 'lookout window', 'wall'), glass = win.parts.find((x) => x.c === '@sky' && x.glow);
  assert.ok(glass, '瞭望窗外面是天'); const gb = partBox(glass); assert.ok(gb[2] <= B + 0.2, '瞭望窗在后墙'); assert.ok(gb[1] >= FORT_LOFT + 1 && gb[3] - gb[0] <= 1.0, '瞭望窗在二层高处，小小的一扇');
  /* 不放枪（规格第六节第 10 条）：屋里没有一件东西叫枪、炮、弓、刀 */
  for (const it of p.items) assert.ok(!/枪|炮|弓|刀|弹/.test(it.n), '炮楼里不放兵器：' + it.n);
});

test('炮楼：储粮缸、挂在木架上的铜锣、两侧的展板；讲解员对着三个人讲，一个人站在二层楼板上从瞭望窗往外看，有人拍铜锣', () => {
  const p = planOf('museum/fort'), X = p.w / 2, all = people(p);
  /* 储粮缸：两堆加起来至少四口（圆肚子），都在楼板底下 */
  const jars = itemsOf(p, 'grain jar'); assert.ok(jars.reduce((n, it) => n + it.parts.filter((x) => x.g === 'sph' && x.s[0] >= 0.25).length, 0) >= 4, '至少四口储粮缸'); assert.ok(jars.every((it) => itemFoot(it)[3] < FORT_EDGE), '储粮缸在楼板底下');
  /* 铜锣：一面铜色的圆锣，锣面朝着镜头（转过 90 度的圆柱），挂在一人高的木架上 */
  const gong = itemOf(p, 'brass gong'), face = gong.parts.find((x) => x.g === 'cyl' && x.rx && x.s[0] >= 0.35); assert.ok(face, '铜锣的锣面');
  const [r0, g0, b0] = rgb(face.c); assert.ok(r0 > b0 + 60 && g0 > b0 + 30, '锣是铜色的 ' + face.c); assert.ok(partBox(face)[1] > 0.6 && high(gong) >= 1.9, '锣挂在一人高的木架上');
  /* 展板：两块，一块在左墙、一块在右墙 */
  const boards = itemsOf(p, 'display panel', 'wall').map((it) => Math.sign(mid(itemFoot(it))[0])).sort(); assert.deepEqual(boards, [-1, 1], '展板一左一右');
  /* 讲解员：头一个上班的，拿着话筒、面朝镜头，站在楼板边的下面；前面（镜头那一侧）两米半以内正好三个人面朝他 */
  const guide = p.stand[0]; assert.ok(guide.staff && guide.hold === 'mic' && (guide.ry || 0) === 0, '讲解员拿着话筒、面朝镜头'); assert.ok(guide.z > FORT_EDGE && guide.z - FORT_EDGE < 1.5, '讲解员站在楼板边下面');
  const ring = all.filter((s) => s !== guide && !s.y && s.z > guide.z && Math.hypot(s.x - guide.x, s.z - guide.z) <= 2.5 && facing(s, guide.x, guide.z)); assert.equal(ring.length, 3, '围着讲解员听的');
  const keeper = p.stand[1]; assert.ok(keeper.staff && !keeper.hold, 'Museum staff');
  /* 二层上的人：站在楼板上（y 是楼板面、在家具上），在楼板那一半里，面朝后墙，正对着瞭望窗；是客人 */
  const up = all.filter((s) => (s.y || 0) > 2); assert.equal(up.length, 1, '二层上站着一个人');
  const win = partBox(itemOf(p, 'lookout window', 'wall').parts.find((x) => x.c === '@sky')!), [wx] = [(win[0] + win[3]) / 2];
  assert.ok(up[0].y === FORT_LOFT && up[0].on && up[0].z < FORT_EDGE && Math.abs((up[0].ry || 0) - P) < 1e-9 && Math.abs(up[0].x - wx) < 0.6 && !up[0].staff, '从瞭望窗往外看的人');
  assert.ok(p.stand.includes(up[0]), '二层上那位是有名有姓、能聊的客人');
  /* 有人拿着手机站在铜锣前面拍；左右墙的展板前都有人在看；长凳上坐着人 */
  assert.ok(all.some((s) => s.hold === 'phone' && inFront(s, itemFoot(gong), 1.2)), '有人拍铜锣');
  for (const side of [-1, 1]) assert.ok(all.some((s) => Math.abs(s.x) > X - 1 && Math.sign(s.x) === side && Math.abs((s.ry || 0) - (side * P) / 2) < 1e-9), (side < 0 ? '左' : '右') + '墙的展板前没人看');
  assert.ok(seatedAt(p, itemFoot(itemOf(p, 'bench'))).length >= 1, '长凳上坐着人');
});

test('老照片馆：后墙、左墙两面照片墙，大小不一，只有泛黄和黑白；晾片绳上夹着刚冲出来的照片', () => {
  const p = planOf('museum/photo'), X = p.w / 2, B = -p.d / 2;
  for (const [n, layer, want] of [['photo wall', 'wall', 2], ['vintage camera', 'std', 1], ['photo backdrop', 'std', 1], ['posing chair', 'std', 1], ['photo developing bench', 'std', 1], ['photo album table', 'std', 1], ['bench', 'std', 1], ['photo drying line', 'ceil', 1]] as [string, Item['layer'], number][])
    assert.equal(count(p, n, layer), want, `老照片馆的${n}(${layer}）该是 ${want} 件`);
  const [back, left] = itemsOf(p, 'photo wall', 'wall');
  assert.ok(back.parts.every((x) => partBox(x)[2] <= B + 0.2) && left.parts.every((x) => partBox(x)[0] <= -X + 0.2), '一面在后墙、一面在左墙');
  /* 每张照片：一张相纸（凸出 0.08）外面一个相框（凸出 0.05）。后墙十二张、左墙十张，大小不一 */
  const papers = (it: Item, axis: 0 | 2) => it.parts.filter((x) => Math.abs(x.s[axis] - 0.08) < 1e-9), frames = (it: Item, axis: 0 | 2) => it.parts.filter((x) => Math.abs(x.s[axis] - 0.05) < 1e-9);
  assert.equal(papers(back, 2).length, BACK_PHOTOS.length); assert.equal(papers(left, 0).length, SIDE_PHOTOS.length); assert.ok(BACK_PHOTOS.length >= 10 && SIDE_PHOTOS.length >= 8, '照片挂满两面墙');
  const sizes = new Set([...BACK_PHOTOS, ...SIDE_PHOTOS].map(([, , w, h]) => `${w}×${h}`)); assert.ok(sizes.size >= 8, '照片大小不一');
  /* 相纸只有泛黄的和黑白的（颜色不鲜艳：三路颜色差得不多），两种都有 */
  const all = [...papers(back, 2), ...papers(left, 0)].map((x) => rgb(x.c));
  for (const [r, g, b] of all) assert.ok(Math.max(r, g, b) - Math.min(r, g, b) <= 70, `相纸太鲜艳：${r},${g},${b}`);
  assert.ok(all.some(([r, , b]) => r > b + 30) && all.some(([r, g, b]) => Math.max(r, g, b) - Math.min(r, g, b) <= 15), '泛黄的和黑白的都有');
  /* 同一面墙上的相框一个也不叠在一起（叠在一起的两块不一样颜色会闪，也不像挂着的照片） */
  for (const [it, u] of [[back, 0], [left, 2]] as [Item, 0 | 2][]) { const fs = frames(it, u === 0 ? 2 : 0).map(partBox);
    for (let i = 0; i < fs.length; i++) for (let k = i + 1; k < fs.length; k++) { const a = fs[i], b = fs[k]; assert.ok(!(a[u] < b[u + 3] && b[u] < a[u + 3] && a[1] < b[4] && b[1] < a[4]), '两张照片的相框叠在一起'); } }
  /* 晾片绳：挂在冲印台上方、两米以上，夹着至少三张照片 */
  const line = itemOf(p, 'photo drying line', 'ceil'), dark = itemFoot(itemOf(p, 'photo developing bench')); assert.ok(line.parts.length >= 4 && low(line) >= 1.9, '晾片绳上夹着照片');
  const lf = itemFoot(line); assert.ok(lf[1] < dark[3] && lf[3] > dark[1], '晾片绳在冲印台上方');
});

test('老照片馆：老相机在三脚架上、镜头对着照相布景；布景椅上坐着一个、旁边站着一个，都面朝相机；摄影师在相机后面；冲印台有三只药水盘和一盏红灯；有人看照片、看相册', () => {
  const p = planOf('museum/photo'), X = p.w / 2, B = -p.d / 2, all = people(p);
  /* 老相机：三条斜着撑开的腿踩在地上，机身在一米以上，铜镜头朝着布景那边（往后墙） */
  const cam = itemOf(p, 'vintage camera'), cf = itemFoot(cam), [cx, cz] = mid(cf);
  const legs = cam.parts.filter((x) => x.g === 'cyl' && x.rx && partBox(x)[1] < 0.02); assert.equal(legs.length, 3, '三脚架的三条腿');
  const body = cam.parts.find((x) => x.g === 'box' && x.c === '#7a4e2d'); assert.ok(body && partBox(body)[1] >= 1.0, '木头机身在一米以上');
  const lens = cam.parts.find((x) => x.g === 'cyl' && x.c === '#c9a04a'); assert.ok(lens, '铜镜头'); assert.ok(lens.p[2] < body.p[2], '镜头朝后墙那边（布景在那儿）');
  /* 照相布景：一块两米多宽、两米多高的画板，板上至少五层画上去的景；布景椅在布景和相机中间 */
  const bd = itemOf(p, 'photo backdrop'), bf = itemFoot(bd), panel = bd.parts.reduce((a, x) => (x.s[0] * x.s[1] > a.s[0] * a.s[1] ? x : a));
  assert.ok(panel.s[0] >= 2.4 && panel.s[1] >= 2, '画板两米多宽、两米多高'); assert.ok(bf[1] < B + 0.5, '布景立在后墙前');
  const pb = partBox(panel), painted = bd.parts.filter((x) => x.g === 'box' && partBox(x)[5] > pb[5] + 1e-9 && partBox(x)[0] >= pb[0] - 1e-9 && partBox(x)[3] <= pb[3] + 1e-9 && partBox(x)[1] >= pb[1] - 1e-9 && partBox(x)[4] <= pb[4] + 1e-9);
  assert.ok(new Set(painted.map((x) => partBox(x)[5].toFixed(3))).size >= 5, '画板上一层层画上去的景（每层的正面往前错开）');
  const chair = itemOf(p, 'posing chair'), chf = itemFoot(chair), [chx, chz] = mid(chf), [bx0, bz] = mid(bf);
  assert.ok(bz < chz && chz < cz && Math.abs(chx - bx0) < 0.5 && Math.abs(cx - chx) < 0.5, '布景、布景椅、相机排成一条线');
  /* 一对客人：一个坐在布景椅上、一个站在旁边，都面朝相机 */
  const sitter = seatedAt(p, chf); assert.equal(sitter.length, 1, '布景椅上坐着一个'); assert.ok(!sitter[0].staff && facing(sitter[0], cx, cz), '坐着的面朝相机');
  const stander = all.filter((s) => !s.on && !s.staff && Math.hypot(s.x - chx, s.z - chz) < 1.0); assert.equal(stander.length, 1, '旁边站着一个'); assert.ok(facing(stander[0], cx, cz), '站着的也面朝相机');
  assert.ok(p.stand.includes(sitter[0]) && p.stand.includes(stander[0]), '拍照的一对是有名有姓的客人');
  /* 摄影师：头一个上班的，站在相机后面（相机在他和布景中间），面朝布景 */
  const shooter = p.stand[0]; assert.ok(shooter.staff && shooter.z > cf[3] && shooter.z - cf[3] < 0.6 && Math.abs(shooter.x - cx) < 0.3 && facing(shooter, chx, chz), '摄影师在相机后面');
  /* 冲印台：三只药水盘（白盘子），一盏亮着的红灯；馆员（第二个上班的）站在它前面 */
  const dark = itemOf(p, 'photo developing bench'), df = itemFoot(dark); assert.ok(dark.parts.filter((x) => x.c === '#e9edf0' && x.s[1] <= 0.06).length >= 3, '三只药水盘');
  assert.ok(dark.parts.some((x) => x.g === 'sph' && x.glow && rgb(x.c)[0] > 0xe0 && rgb(x.c)[1] < 0x60), '亮着红光的安全灯');
  const keeper = p.stand[1]; assert.ok(keeper.staff && gapTo(keeper.x, keeper.z, df) < 0.8 && facing(keeper, mid(df)[0], keeper.z), '馆员在冲印台前');
  /* 相册台：三本摊开的相册，有人站在前面看 */
  const album = itemOf(p, 'photo album table'), af = itemFoot(album); assert.ok(album.parts.filter((x) => x.c === '#efe6d2').length >= 3, '三本相册');
  assert.ok(all.some((s) => inFront(s, af, 0.8)), '有人看相册');
  /* 至少三个人站在照片墙前、面朝照片墙；长凳上坐着看照片的 */
  const viewers = all.filter((s) => !s.on && !s.staff && ((s.z < B + 1.3 && Math.abs((s.ry || 0) - P) < 1e-9) || (s.x < -X + 1.3 && Math.abs((s.ry || 0) + P / 2) < 1e-9)));
  assert.ok(viewers.length >= 3, '看照片的 ' + viewers.length);
  const bench = seatedAt(p, itemFoot(itemOf(p, 'bench'))); assert.ok(bench.length >= 1 && Math.abs((bench[0].ry || 0) - P) < 1e-9, '长凳上坐着面朝照片墙的人');
});

test('检测站 · 验金：一道带玻璃的检测窗口，玻璃底下留着递东西的小槽；窗口后面是检测间（X 光检测仪、玻璃罩里的天平、证书打印机、样品托盘），前面是等候椅', () => {
  const p = planOf('market/assay');
  for (const [n, layer, want] of [['testing window', 'std', 1], ['X-ray tester', 'std', 1], ['precision balance', 'std', 1], ['certificate printer', 'std', 1], ['sample tray', 'std', 1], ['waiting chair', 'std', 2], ['water cooler', 'std', 1], ['price lightbox', 'wall', 1]] as [string, Item['layer'], number][])
    assert.equal(count(p, n, layer), want, `检测站的${n}(${layer}）该是 ${want} 件`);
  /* 窗口：五米多长；柜台面在一米上下，上面一整面玻璃（很薄、一米多高），玻璃底边比柜台面高出一截（那就是小槽），两只不锈钢托盘从槽里穿过玻璃；两块亮着红灯的窗口号牌 */
  const win = itemOf(p, 'testing window'), wf = itemFoot(win); assert.ok(wf[2] - wf[0] >= 5, '检测窗口五米多长');
  const glass = win.parts.filter((x) => x.g === 'box' && x.s[0] >= 5 && x.s[2] <= 0.04 && x.s[1] >= 1); assert.equal(glass.length, 1, '一整面玻璃');
  const gb = partBox(glass[0]), deskTop = Math.max(...win.parts.filter((x) => x.g === 'box' && x.s[0] >= 5 && partBox(x)[1] < 0.96).map((x) => partBox(x)[4]));
  assert.ok(deskTop >= 0.9 && deskTop <= 1.1 && gb[1] - deskTop >= 0.04 && gb[4] - gb[1] >= 1, `柜台面 ${deskTop}，玻璃从 ${gb[1]} 到 ${gb[4]}`);
  const trays = win.parts.filter((x) => x.g === 'box' && x.s[2] >= 0.5 && x.s[1] <= 0.05 && partBox(x)[1] >= deskTop - 1e-9 && partBox(x)[4] < gb[1] && partBox(x)[2] < gb[2] && partBox(x)[5] > gb[5]);
  assert.equal(trays.length, 2, '两个窗口，每个一只穿过小槽的托盘');
  assert.equal(win.parts.filter((x) => x.glow && x.c === '#ff5a36').length, 2, '两块窗口号牌');
  /* 检测间的四样东西都在窗口后面；X 光检测仪的屏亮着；天平的秤盘罩在玻璃罩里；托盘架至少四层托盘 */
  for (const n of ['X-ray tester', 'precision balance', 'certificate printer', 'sample tray']) assert.ok(itemFoot(itemOf(p, n))[3] < wf[1], n + ' 在窗口后面的检测间里');
  const xray = itemOf(p, 'X-ray tester'); assert.ok(xray.parts.filter((x) => x.glow).length >= 3 && high(xray) > 1.2, 'X 光检测仪和亮着的能谱屏');
  const bal = itemOf(p, 'precision balance'), pan = bal.parts.find((x) => x.g === 'cyl'), cover = bal.parts.find((x) => x.c === '#e3f2fd'); assert.ok(pan && cover, '秤盘和玻璃罩');
  const cb = partBox(cover); assert.ok(pan.p[0] > cb[0] && pan.p[0] < cb[3] && pan.p[2] > cb[2] && pan.p[2] < cb[5] && pan.p[1] >= cb[1] - 1e-9 && pan.p[1] < cb[4], '秤盘在玻璃罩里');
  assert.ok(itemOf(p, 'sample tray').parts.filter((x) => x.c === '#263238').length >= 4, '四层托盘');
  /* 等候椅：两排在窗口前面，椅子朝着窗口 */
  for (const it of itemsOf(p, 'waiting chair')) assert.ok(itemFoot(it)[1] > wf[3] + 1, '等候椅在窗口前面');
});

test('检测站 · 验金：窗口里的伙计面朝镜头，白大褂的检测员在 X 光检测仪前；四个拿着首饰等结果的客人（两个在窗口前递东西、两个坐着等）', () => {
  const p = planOf('market/assay'), wf = itemFoot(itemOf(p, 'testing window')), xf = itemFoot(itemOf(p, 'X-ray tester'));
  const clerk = p.stand[0], tester = p.stand[1];
  assert.ok(clerk.staff && clerk.z < wf[1] && clerk.x > wf[0] && clerk.x < wf[2] && (clerk.ry || 0) === 0, '窗口里的伙计面朝镜头');
  assert.ok(tester.staff && tester.wear === 6 && tester.z > xf[3] && tester.z - xf[3] < 0.8 && tester.x > xf[0] && tester.x < xf[2] && facing(tester, tester.x, xf[3]), '白大褂的检测员在 X 光检测仪前');
  const holders = p.stand.filter((s) => !s.staff && s.hold === 'bag'); assert.equal(holders.length, 4, '四个拿着首饰的客人');
  assert.equal(holders.filter((s) => inFront(s, wf, 0.8)).length, 2, '两个站在窗口前递首饰');
  const chairs = itemsOf(p, 'waiting chair').map(itemFoot), sat = holders.filter((s) => s.a === 'Sitting' && s.on && chairs.some((f) => gapTo(s.x, s.z, f) < 0.3));
  assert.equal(sat.length, 2, '两个坐在等候椅上'); assert.ok(sat.every((s) => Math.abs((s.ry || 0) - P) < 1e-9), '坐着的面朝窗口');
  assert.ok(p.extras.some((s) => s.wear === 6), '检测间里还有一个白大褂'); assert.ok(people(p).every((s) => s.wear !== 6 || s.z < wf[1]), '白大褂都在窗口后面');
});

test('首饰加工 · 改圈：三张金工台（皮兜、台灯、戒指棒），每张前面坐着一个人；抛光机上的盘子在转；保险柜靠墙；取货窗口有人等着改圈', () => {
  const p = planOf('market/goldsmith'), X = p.w / 2, B = -p.d / 2, all = people(p);
  for (const [n, layer, want] of [['goldsmith bench', 'std', 3], ['polishing machine', 'std', 1], ['safe', 'std', 1], ['pickup window', 'std', 1], ['finished goods cabinet', 'std', 1], ['waiting chair', 'std', 1], ['tool wall', 'wall', 1], ['fluorescent light', 'ceil', 2]] as [string, Item['layer'], number][])
    assert.equal(count(p, n, layer), want, `首饰加工的${n}(${layer}）该是 ${want} 件`);
  /* 金工台：靠后墙一排；每张一盏亮着的台灯、一张皮兜（台面底下深色的兜）、一根戒指棒（下粗上细）套着一只戒指；每张前面坐着一个面朝它的人 */
  const benches = itemsOf(p, 'goldsmith bench'); const seated: Stand[] = [];
  for (const it of benches) {
    const f = itemFoot(it), topY = Math.max(...it.parts.filter((x) => x.g === 'box' && x.s[0] >= 1.2).map((x) => partBox(x)[4]));
    assert.ok(f[1] < B + 0.2, '金工台靠后墙'); assert.ok(it.parts.some((x) => x.glow), '台灯亮着');
    assert.ok(it.parts.some((x) => x.g === 'sph' && !x.glow && partBox(x)[4] < topY && x.s[0] >= 0.2), '台面底下兜着皮兜');
    const rods = it.parts.filter((x) => x.g === 'cyl' && x.c === '#b0b7bf').sort((a, b) => a.p[1] - b.p[1]); assert.ok(rods.length >= 2 && rods[1].s[0] < rods[0].s[0] && Math.abs(rods[1].p[0] - rods[0].p[0]) < 1e-9, '戒指棒下粗上细');
    assert.ok(it.parts.some((x) => x.g === 'cyl' && x.s[0] > rods[1].s[0] && Math.abs(x.p[0] - rods[1].p[0]) < 1e-9 && x.p[1] > rods[0].p[1] && /^#(ffd54f|e0e0e0|ffcc80)$/.test(x.c)), '戒指棒上套着一只戒指');
    const s = seatedAt(p, f); assert.equal(s.length, 1, `金工台 ${f} 前面坐着的人`); assert.ok(Math.abs((s[0].ry || 0) - P) < 1e-9, '面朝金工台'); seated.push(s[0]);
  }
  /* 三个师傅：前两张台子是上班的两位（排在最前面），第三张是徒弟（客人的位置，不是上班的） */
  assert.deepEqual(seated.map((s) => !!s.staff), [true, true, false]); assert.ok(seated[0] === p.stand[0] && seated[1] === p.stand[1] && p.stand.includes(seated[2]), '两位师傅和一个徒弟');
  /* 抛光机：一个会动的东西在它上面、原地自己转；有人站在它前面干活 */
  const pol = itemOf(p, 'polishing machine'), pf = itemFoot(pol), m = p.movers[0];
  assert.deepEqual(m.a, m.b, '抛光盘原地转，不挪窝'); assert.equal(m.spin, POLISH_SPIN); assert.ok(POLISH_SPIN > 0);
  assert.ok(m.a[0] > pf[0] && m.a[0] < pf[2] && m.a[2] > pf[1] && m.a[2] < pf[3] && m.a[1] >= high(pol.parts.filter((x) => x.g === 'cyl' && x.s[0] >= 0.3)) - 1e-9, '抛光盘在抛光机的托盘上');
  assert.ok(m.parts.some((x) => x.g === 'box'), '盘上有抛光膏，转起来看得出在转');
  assert.ok(all.some((s) => inFront(s, pf, 0.8)), '有人在抛光机前干活');
  /* 保险柜靠着左墙；取货窗口：玻璃中间留一个递东西的口子，客人拿着袋子站在窗口前；成品柜前有人看；等候椅上坐着人 */
  assert.ok(itemFoot(itemOf(p, 'safe'))[0] < -X + 0.35, '保险柜靠着左墙');
  const pick = itemOf(p, 'pickup window'), kf = itemFoot(pick), panes = pick.parts.filter((x) => x.c === '#d6ecf7').map(partBox);
  assert.equal(panes.length, 3, '三块玻璃'); const gap = Math.max(...panes.map((b) => b[1])) - Math.min(...panes.map((b) => b[1])); assert.ok(gap >= 0.2, '玻璃中间留着递东西的口子');
  assert.ok(p.stand.some((s) => !s.staff && s.hold === 'bag' && inFront(s, kf, 1.0)), '有人在取货窗口等着改圈');
  const shelf = itemFoot(itemOf(p, 'finished goods cabinet')); assert.ok(shelf[0] < -X + 0.35, '成品柜靠左墙'); assert.ok(all.some((s) => !s.on && s.x > shelf[2] && s.x - shelf[2] < 0.8 && facing(s, shelf[2], s.z)), '有人看成品柜');
  assert.ok(seatedAt(p, itemFoot(itemOf(p, 'waiting chair'))).length >= 1, '等候椅上坐着人');
});

test('一间一个样子：占地家具的名字和全城别的每一间都不一样，四间之间也不一样；摆法也不同；不再是通用的老屋、不再是金饰批发的大厅', () => {
  const mine = new Set<string>(KEYS), sigs = KEYS.map((k) => stdSig(planOf(k))), shapes = KEYS.map((k) => shapeOf(planOf(k)));
  assert.equal(new Set(sigs).size, 4); assert.equal(new Set(shapes).size, 4);
  for (const r of ROOM_REFS) { if (mine.has(refKey(r))) continue; const p = roomPlan(r, 0), s = stdSig(p);
    assert.ok(!sigs.includes(s), `${refKey(r)} 摆的家具名字和这四间的一间一模一样：${s}`); assert.ok(!shapes.includes(shapeOf(p)), `${refKey(r)} 的摆法和这四间的一间一样`); }
  const old = new Set(stdSig(roomPlan({ kind: 'museum', v: 'old' }, 0)).split('|')), gold = new Set(stdSig(roomPlan({ kind: 'market', v: 'gold' }, 0)).split('|'));
  for (const n of ['square dining table', 'armchair', 'millstone', 'long altar table', 'clay jar']) { assert.ok(old.has(n), '老屋里本来有' + n); for (const k of ['museum/fort', 'museum/photo'] as Key[]) assert.ok(!stdSig(planOf(k)).split('|').includes(n), `${k} 里还有老屋的「${n}"`); }
  for (const n of ['jewellery display case', 'island case', 'gold testing desk']) { assert.ok(gold.has(n), '金饰大厅里本来有' + n); for (const k of ['market/assay', 'market/goldsmith'] as Key[]) assert.ok(!stdSig(planOf(k)).split('|').includes(n), `${k} 里还有金饰大厅的「${n}"`); }
});

test('装扮的空位和玩家的站位：贴墙、地面都找得到；合适的每件摆设放上去都守规矩；玩家有六个站位，第 0 个在门这一侧的前排；坐得下“坐一会儿”', () => {
  const seat: Record<Key, string> = { 'museum/fort': 'bench', 'museum/photo': 'bench', 'market/assay': 'waiting chair', 'market/goldsmith': 'waiting chair' };
  for (const k of KEYS) {
    const p = planOf(k), ws = wallSpots(p), fs = floorSpots(p), bigs = [...bigPropsFor(p.kind), ...SIGN_PROPS], smalls = smallPropsFor(p.kind);
    assert.ok(ws.length >= 1 && ws.some((s) => s.open), k + ' 找不到身后空着的贴墙空位'); assert.ok(fs.length >= 4, `${k} 的地面空位只有 ${fs.length} 个`);
    for (const s of ws.slice(0, 4)) for (const prop of bigs) { const it = propItem(prop, s.x, s.z, s.ry); assert.deepEqual(faults({ ...p, items: [...p.items, it] }, { only: [it] }), [], `${k}:${prop.name} 摆在 (${s.x}, ${s.z})`); }
    for (const s of fs.slice(0, 4)) for (const prop of smalls) { const it = propItem(prop, s.x, s.z, s.ry); assert.deepEqual(faults({ ...p, items: [...p.items, it] }, { only: [it] }), [], `${k}:${prop.name} 摆在 (${s.x}, ${s.z})`); }
    const vs = visitorSpots(p), m = mirrorPlan(p), vm = visitorSpots(m);
    assert.equal(vs.length, 6, k + ' 的玩家站位'); assert.ok(vs[0][0] > 0 && vs[0][1] > 0, `${k} 的第 0 个站位 (${vs[0]}) 不在门这一侧的前排`);
    assert.equal(vm.length, 6, k + ' 对调以后的玩家站位'); assert.ok(vm[0][0] < 0 && vm[0][1] > 0, `${k} 对调以后第 0 个站位 (${vm[0]}) 不在左边的前排`);
    const sp = spotsOf(p); assert.ok(sp.length >= 1 && sp.length <= 6 && spotsOf(m).length >= 1 && spotsOf(m).length <= 6, k + ' 能用的点 ' + sp.length);
    assert.ok(sp.some((s) => s.thing.n === seat[k] && s.thing.label === 'Sit a while' && !!s.seat), `${k} 的${seat[k]}排不上“坐一会儿”`);
  }
});

/* 接上以后才跑：ROOM_REFS 里有了这四间（总装的人改完 venueRooms.ts 的分派、venues.ts 的招牌规则） */
const wired = KEYS.every((k) => ROOM_REFS.some((r) => refKey(r) === k));
test('接上以后：roomPlan 搭出来的就是这四间；于人村、小印度街上那四块招牌进去是新屋子，别的金铺、于人村别的楼没跟着变；背景声对得上', { skip: !wired }, () => {
  for (const k of KEYS) for (const seed of [0, 7]) assert.equal(fingerprint(roomPlan({ kind: MINE[k].kind, v: MINE[k].v }, seed)), fingerprint(planOf(k)), `roomPlan(${k}, ${seed}) 不是这一间`);
  const want: Record<string, Key> = { 'Old Feed Mill · Lookout Tower': 'museum/fort', 'Old Photo Studio': 'museum/photo', 'Assay Office · Gold Testing': 'market/assay', 'Jewellery Repair · Ring Resizing': 'market/goldsmith' }, seen = new Set<string>();
  for (const f of Object.values(LAYOUTS)) for (const b of f().blds) if (b.sign && !b.place && Object.hasOwn(want, b.sign)) { assert.equal(refKey(roomOfSign(b.sign, b.h)), want[b.sign], b.sign); seen.add(b.sign); }
  assert.deepEqual([...seen].sort(), Object.keys(want).sort(), '四块招牌在街上都找得到');
  for (const [sign, ref] of [['Gold & Silver Jewellery', 'market/gold'], ['Silver Court · Jade', 'market/gold'], ['Livestream Studio · Jewellery Sales', 'office/ecom'], ['Guesthouse · Heritage Home', 'inn'], ['Hamilton Guild Hall', 'museum/old']]) assert.equal(refKey(roomOfSign(sign, 12)), ref, sign + ' 没跟着变');
  assert.equal(refKey(roomOfPlace('hakkahouse')!), 'museum/old', '客家老围屋还是老屋展馆'); assert.equal(refKey(roomOfPlace('goldmkt')!), 'market/gold', '小印度的金饰批发还是那间大厅');
  assert.equal(soundOf('museum', 'fort'), 'quiet'); assert.equal(soundOf('museum', 'photo'), 'quiet'); assert.equal(soundOf('market', 'assay'), 'quiet'); assert.equal(soundOf('market', 'goldsmith'), 'machine');
});

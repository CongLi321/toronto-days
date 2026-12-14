// 东区唐人街历史博物馆和吉尔德美术馆的两间屋子（rooms/townMuseums.ts，spec-match.md 3.2 前两行和 4.2 的 M2）：接线以前就能查。
// 查的和接线以后 venues.test.ts、roomDress.test.ts、roomUse.test.ts 对每间屋子查的是同一套（不穿模、不闪、人站的位置、装扮的空位、玩家的站位），
// 再加这两间自己的：规格里钉的家具和件数；东区唐人街那间照片墙左黄右灰、中间的竖条和界碑对成一条、街模型、挂在木架上会晃的钟、讲解员在钟前；
// 美术馆那间每幅画三到五块色块、看得出是海和太阳、山和田、人像，两面展墙正反都挂画，两座雕塑，画家站在画架前。
// 最后一组等总装的人接上以后才跑（现在跳过）：两个馆的门真的进到这两间，卡上的事照样能做。
import test from 'node:test';
import assert from 'node:assert/strict';
import { refKey, shapeOf } from './buildings';
import { PLACE_DEFS } from './data';
import { insideOfPlace } from './placeInside';
import { P, bx, type Part, type Rm } from './roomKit';
import { faults, fingerprint, gapTo, itemFoot, partBox, type Foot4 } from './roomChecks';
import { FLOOR_MIX, FLOOR_TINTS, WALL_MIX, WALL_TINTS, floorSpots, mirrorPlan, tint, wallSpots } from './roomDress';
import { PROP_LIMIT, SIGN_PROPS, bigPropsFor, propItem, smallPropsFor } from './roomProps';
import { spotsOf, visitorSpots } from './roomUse';
import { BACK_ART, GREYED, LEFT_ART, STRIP_X, YELLOWED, artGallery, borderMuseum, oil } from './rooms/townMuseums';
import { ROOM_REFS, ROOM_SOUND } from './venues';
import { roomPlan, type Item, type RoomPlan, type Stand } from './venueRooms';

const MINE = { border: borderMuseum, gallery: artGallery };
type K = keyof typeof MINE;
const KEYS: K[] = ['border', 'gallery'];
/** 变体：东区唐人街那间是 museum/border，美术馆是默认的 museum（没有变体） */
const VAR: Record<K, string> = { border: 'border', gallery: '' };
const NAME: Record<K, string> = { border: 'museum/border', gallery: 'museum' };
const GOLD = '#c9a04a', PLINTH = '#f4f4f1';
/** 照 roomPlan 的最后两步：右墙上的门、要的话一盏顶灯，拼成一份图纸 */
function planFrom(r: Rm, v: string): RoomPlan {
  if (r.walls === 'all') r.right('door', r.door, 1.1, 1.1, 2.2, '#8a6442', {}, 0.1); if (r.lamp) r.ceil('overhead light', [bx(0, r.h - 0.08, 0.6, 1.6, 0.06, 0.5, '#ffe9b8', { glow: true })]);
  return { kind: 'museum', v, w: r.w, d: r.d, h: r.h, wall: r.wall, floor: r.floor, door: r.door, items: r.items, stand: r.stand, extras: r.extras, light: r.light, movers: r.movers, walls: r.walls };
}
/* 每间只搭一次：玩家站位、能用的点都按图纸对象记着，同一份才不重算 */
const BUILT = new Map<K, RoomPlan>();
const planOf = (k: K): RoomPlan => { let p = BUILT.get(k); if (!p) { p = planFrom(MINE[k](), VAR[k]); BUILT.set(k, p); } return p; };
const count = (p: RoomPlan, n: string, layer?: Item['layer']) => p.items.filter((it) => it.n === n && (!layer || it.layer === layer)).length;
const find = (p: RoomPlan, n: string): Item => { const it = p.items.find((x) => x.n === n); assert.ok(it, `${NAME[p.v ? 'border' : 'gallery']} 里没有${n}`); return it; };
const stdSig = (p: RoomPlan) => [...new Set(p.items.filter((it) => it.layer === 'std').map((it) => it.n))].sort().join('|');
const partsOf = (p: RoomPlan) => p.items.reduce((n, it) => n + it.parts.length, 0);
const mid = (f: Foot4): [number, number] => [(f[0] + f[2]) / 2, (f[1] + f[3]) / 2];
const overlaps = (a: Foot4, b: Foot4) => a[0] < b[2] && b[0] < a[2] && a[1] < b[3] && b[1] < a[3];
const near = (s: Stand, f: Foot4) => gapTo(s.x, s.z, f);
/** 一个颜色有多“彩”：RGB 里最大和最小的差。泛黄的老照片五六十，灰的十来个 */
const rgb = (c: string) => { const n = parseInt(c.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
const chroma = (c: string) => { const v = rgb(c); return Math.max(...v) - Math.min(...v); };
/** 站在 (x, z)、朝 ry 的人，是不是面朝 (tx, tz)：朝向和连线的夹角不到 deg 度 */
const facing = (s: { x: number; z: number; ry?: number }, tx: number, tz: number, deg = 25) => { const dx = tx - s.x, dz = tz - s.z, L = Math.hypot(dx, dz), ry = s.ry || 0; return (Math.sin(ry) * dx + Math.cos(ry) * dz) / L > Math.cos((deg * P) / 180); };
/** 一块东西在画面上占多大：外包盒三个方向里最大的两个乘起来（挂在后墙上是宽 × 高，挂在左墙上是长 × 高） */
const planeArea = (x: Part) => { const b = partBox(x), e = [b[3] - b[0], b[4] - b[1], b[5] - b[2]].sort((a, c) => c - a); return e[0] * e[1]; };
const isDisc = (x: Part) => x.g === 'cyl' && Math.abs((x.rx || 0) - P / 2) < 1e-9;

test('两间都搭得出来，每次搭出来一模一样；大小、门、墙色、地色、灯照规格', () => {
  for (const k of KEYS) { assert.equal(fingerprint(planFrom(MINE[k](), VAR[k])), fingerprint(planOf(k)), NAME[k] + ' 两次搭出来不一样'); assert.equal(MINE[k]().own, true, NAME[k] + '：自己把背景人排好了（own），不走 EXTRA'); }
  const b = planOf('border'), g = planOf('gallery');
  assert.deepEqual([b.w, b.d, b.h, b.door, b.walls], [13, 8.4, 4.4, 2.2, 'all']); assert.deepEqual([g.w, g.d, g.h, g.door, g.walls], [15, 9.5, 5, 2.75, 'all']);
  for (const k of KEYS) assert.equal(count(planOf(k), 'overhead light'), 0, NAME[k] + ' 用自己的射灯轨道，不要普通顶灯');
  /* 美术馆：白墙（三路都在 240 以上）、浅木地板（偏暖：红 ≥ 绿 ≥ 蓝，而且亮） */
  assert.ok(rgb(g.wall).every((v) => v >= 240), '美术馆的墙要是白的 ' + g.wall);
  const [fr, fg, fb] = rgb(g.floor); assert.ok(fr >= fg && fg >= fb && fr >= 200 && fr - fb >= 48, '美术馆是浅木地板 ' + g.floor);
});

test('守规矩：原样和左右对调都不穿模、不闪、人站得对；大小、件数、零件、会动的东西在限度里', () => {
  for (const k of KEYS) {
    const p = planOf(k), nm = NAME[k];
    assert.deepEqual(faults(p), [], nm); assert.deepEqual(faults(mirrorPlan(p), { doorLeft: true }), [], nm + '（左右对调）');
    assert.ok(p.w >= 8 && p.w <= 17 && p.d >= 6.5 && p.d <= 10.5 && p.h >= 3 && p.h <= 7, nm + ' 的大小');
    assert.ok(p.items.length >= 8, nm + ' 摆设太少'); assert.ok(partsOf(p) <= 900 - 26, `${nm} 零件 ${partsOf(p)}，装扮还要再加 26 个`);
    assert.ok(p.movers.length <= 14, nm + ' 会动的东西太多'); assert.ok(p.movers.reduce((n, m) => n + m.parts.length * (m.n || 1), 0) <= 90, nm + ' 会动的东西零件太多');
    /* 装扮要混墙色和地板色：颜色得是 #rrggbb，混出来六个墙色、五个地板色各不相同 */
    assert.match(p.wall, /^#[0-9a-f]{6}$/i); assert.match(p.floor, /^#[0-9a-f]{6}$/i);
    assert.equal(new Set(WALL_TINTS.map((t) => tint(p.wall, t, WALL_MIX))).size, 6, nm); assert.equal(new Set(FLOOR_TINTS.map((t) => tint(p.floor, t, FLOOR_MIX))).size, 5, nm);
    /* 不是左右对称的：对调出来是另一个样子，装扮的“对调”才算数 */
    assert.notEqual(fingerprint(mirrorPlan(p), { colours: false }), fingerprint(p, { colours: false }), nm + ' 对调以后和原来一样');
    /* 门口 1 米里没有占地的东西 */
    for (const it of p.items.filter((x) => x.layer === 'std')) assert.ok(!overlaps(itemFoot(it), [p.w / 2 - 1, p.door - 1, p.w / 2, p.door + 1]), `${nm}:${it.n} 在门口 1 米里`);
  }
  /* 规格：东区唐人街那间的钟会晃，美术馆那间没有会动的东西 */
  assert.equal(planOf('border').movers.length, 1); assert.equal(planOf('gallery').movers.length, 0);
});

test('人：上班的正好两个、排在最前面，头一个是拿话筒、面朝镜头的讲解员；客人至少四个，背景人有，有人拿手机拍照，有人走动，长凳上坐着人', () => {
  for (const k of KEYS) {
    const p = planOf(k), nm = NAME[k], all = [...p.stand, ...p.extras];
    assert.equal(p.stand.filter((s) => s.staff).length, 2, nm + ' 上班的'); assert.ok(p.stand[0].staff && p.stand[1].staff, nm + '：上班的两个位置排在最前面（行当表是讲解员、馆员）');
    assert.equal(p.stand[0].hold, 'mic', nm + '：头一个上班的位置是讲解员，拿着话筒'); assert.equal(p.stand[0].ry || 0, 0, nm + '：讲解员面朝镜头');
    assert.ok(p.stand.length - 2 >= 4, nm + ' 客人的位置'); assert.ok(p.extras.length >= 1, nm + ' 背景人');
    assert.ok(all.some((s) => s.hold === 'phone'), nm + ' 要有拿手机拍照的'); assert.ok(all.some((s) => s.walk), nm + ' 要有走动的');
    const benches = p.items.filter((it) => it.n === 'bench').map(itemFoot); assert.ok(all.some((s) => s.a === 'Sitting' && s.on && benches.some((f) => near(s, f) < 0.01)), nm + ' 长凳上要坐着人');
    /* 讲解员带着三个背景人：他们在他前面 1.5 米以内、面朝他 */
    const guide = p.stand[0], ring = p.extras.filter((s) => Math.hypot(s.x - guide.x, s.z - guide.z) <= 1.5 && s.z > guide.z && facing(s, guide.x, guide.z));
    assert.equal(ring.length, 3, nm + ' 围着讲解员听的背景人');
    /* 馆员在服务台旁 */
    const desk = itemFoot(find(p, 'service desk')); assert.ok(near(p.stand[1], desk) < 0.8, nm + ' 的馆员不在服务台旁');
  }
});

test('东区唐人街那间：照片墙左半泛黄、右半发灰，中间的竖条、地上的线和界碑对成一条；4 米长的街模型在左边；警世钟挂在右后的木架上会晃，旁边吊着撞木，讲解员在钟前；右墙两个展柜', () => {
  const p = planOf('border'), X = p.w / 2, B = -p.d / 2, all = [...p.stand, ...p.extras];
  for (const [n, layer, min] of [['photo wall', 'wall', 1], ['dividing line', 'wall', 1], ['exhibit title', 'wall', 1], ['old photo', 'wall', 14], ['display panel', 'wall', 1], ['boundary line', 'flat', 1], ['boundary stone', 'std', 1], ['Chinatown model', 'std', 1],
    ['warning bell', 'std', 1], ['display case', 'std', 2], ['bench', 'std', 1], ['service desk', 'std', 1], ['track lighting', 'ceil', 2]] as [string, Item['layer'], number][]) assert.ok(count(p, n, layer) >= min, `东区唐人街那间的${n}(${layer}）不到 ${min} 件`);
  assert.equal(count(p, 'display case', 'std'), 2, '右墙两个展柜');
  /* 照片墙：后墙上的老照片左右各六张，竖条左边的都泛黄（彩度 45–70），右边的都发灰（彩度不到 15）；都在深色底板上；竖条夹在两半中间、比底板上下都长出一截 */
  const strip = partBox(find(p, 'dividing line').parts[0]), board = partBox(find(p, 'photo wall').parts[0]);
  assert.ok(Math.abs((strip[0] + strip[3]) / 2 - STRIP_X) < 1e-9 && Math.abs((board[0] + board[3]) / 2 - STRIP_X) < 1e-9, '竖条在照片墙正中');
  assert.ok(strip[1] < board[1] && strip[4] > board[4], '竖条比照片墙上下都长出一截（顶面、底面不和底板重合）');
  const onBack = p.items.filter((it) => it.n === 'old photo' && partBox(it.parts[0])[2] < B + 0.01), photo = (it: Item) => it.parts[1];
  const left = onBack.filter((it) => partBox(it.parts[0])[3] <= strip[0]), right = onBack.filter((it) => partBox(it.parts[0])[0] >= strip[3]);
  assert.deepEqual([onBack.length, left.length, right.length], [12, 6, 6], '后墙上左右各六张老照片');
  for (const it of left) { const c = photo(it).c; assert.ok(YELLOWED.includes(c) && chroma(c) >= 45 && chroma(c) <= 70, '左半要泛黄 ' + c); }
  for (const it of right) { const c = photo(it).c; assert.ok(GREYED.includes(c) && chroma(c) < 15, '右半要发灰 ' + c); }
  for (const it of onBack) for (const part of it.parts) { const b = partBox(part); assert.ok(b[0] >= board[0] && b[3] <= board[3] && b[1] >= board[1] && b[4] <= board[4], '老照片出了照片墙'); }
  /* 界碑在屋子中间那一段、正对着竖条；地上的线从后墙根一直连到界碑脚下 */
  const stone = itemFoot(find(p, 'boundary stone')), line = itemFoot(find(p, 'boundary line'));
  assert.ok(Math.abs(mid(stone)[0] - STRIP_X) < 1e-9 && Math.abs(mid(stone)[0]) < p.w / 6 && mid(stone)[1] < 0 && stone[1] > B + 1, '界碑在中间、正对着竖条 ' + stone);
  assert.ok(Math.abs(mid(line)[0] - STRIP_X) < 1e-9 && line[1] < B + 0.1 && Math.abs(line[3] - stone[1]) < 0.1, '地上的线连着竖条和界碑 ' + line);
  const stoneTop = Math.max(...find(p, 'boundary stone').parts.map((x) => partBox(x)[4])); assert.ok(stoneTop > 1.6 && stoneTop < 2.2, '界碑一人来高 ' + stoneTop);
  /* 东区唐人街模型：在左边，顺着 x 长 4 米；台面上一条窄街，两边各十间小铺子，街心一排小石桩 */
  const model = find(p, 'Chinatown model'), mf = itemFoot(model), cz = mid(mf)[1];
  assert.ok(mid(mf)[0] < -p.w / 6 && mf[2] - mf[0] >= 4.0 - 1e-9 && mf[3] - mf[1] < 1.5, '街模型在左边、4 米长 ' + mf);
  const shops = model.parts.filter((x) => x.g === 'box' && x.s[0] === 0.3 && x.s[2] === 0.3);
  assert.equal(shops.filter((x) => x.p[2] < cz).length, 10, '街后面一溜十间铺子'); assert.equal(shops.filter((x) => x.p[2] > cz).length, 10, '街前面一溜十间铺子');
  assert.ok(shops.every((x) => partBox(x)[1] >= 0.85 - 1e-9), '铺子都摆在台面上');
  const posts = model.parts.filter((x) => x.g === 'cyl'); assert.ok(posts.length >= 6 && posts.every((x) => Math.abs(x.p[2] - cz) < 1e-9), '街心一排小石桩');
  /* 警世钟：木架在右后；会晃的钟挂在横梁下面、两根立柱中间，下沿离地 1.4 米以上，晃不到 0.1 米；架子上吊着一根横着的撞木 */
  const bell = find(p, 'warning bell'), bf = itemFoot(bell); assert.ok(mid(bf)[0] > p.w / 6 && mid(bf)[1] < -p.d / 6, '警世钟在右后 ' + bf);
  const beam = bell.parts.filter((x) => x.g === 'box').sort((a, b) => b.s[0] - a.s[0])[0], sw = p.movers.find((m) => m.mode === 'swing');
  assert.ok(sw, '钟要会晃'); assert.ok(Math.abs(sw.a[1] - partBox(beam)[1]) < 1e-9, '钟挂在横梁下面');
  const amp = Math.hypot(sw.b[0] - sw.a[0], sw.b[1] - sw.a[1], sw.b[2] - sw.a[2]); assert.ok(amp > 0 && amp <= 0.1, '钟是轻轻晃 ' + amp);
  const postsX = bell.parts.filter((x) => x.g === 'box' && x.s[1] > 2).map((x) => partBox(x)); assert.equal(postsX.length, 2, '两根立柱');
  const inner: [number, number] = [Math.min(...postsX.map((b) => b[3])), Math.max(...postsX.map((b) => b[0]))];
  for (const at of [sw.a, sw.b]) for (const part of sw.parts) { const b = partBox(part); assert.ok(b[0] + at[0] > inner[0] && b[3] + at[0] < inner[1] && b[2] + at[2] >= bf[1] && b[5] + at[2] <= bf[3], '钟在两根立柱中间'); assert.ok(b[1] + at[1] >= 1.4, '钟挂得太低'); }
  assert.ok(bell.parts.some((x) => x.g === 'cyl' && Math.abs((x.rz || 0) - P / 2) < 1e-9 && x.s[1] >= 0.5), '架子上吊着一根横着的撞木');
  /* 讲解员拿着话筒站在钟前（木架前沿外 1.2 米以内、在两根立柱之间） */
  const guide = p.stand[0]; assert.ok(guide.z > bf[3] && guide.z - bf[3] < 1.2 && guide.x > bf[0] && guide.x < bf[2], '讲解员不在钟前');
  /* 右墙两个展柜：贴着右墙、长边顺着墙；一个放纸片（旧票据），一个放金色的小东西（小金饰） */
  const cases = p.items.filter((it) => it.n === 'display case');
  for (const it of cases) { const f = itemFoot(it); assert.ok(f[2] > X - 0.1 && f[2] - f[0] < 0.7 && f[3] - f[1] > 1.4, '展柜靠右墙、长边顺着墙 ' + f); }
  assert.equal(cases.filter((it) => it.parts.filter((x) => x.g === 'box' && x.s[1] < 0.01).length >= 5).length, 1, '一个柜子放旧票据（一张张纸片）');
  assert.equal(cases.filter((it) => it.parts.filter((x) => x.c === '#d4af37' || x.c === '#e0b84a').length >= 10).length, 1, '一个柜子放小金饰');
  /* 客人围着街模型看（模型外沿 0.8 米以内至少三个人），有人拿手机拍照片墙（离后墙 1.2 米以内、面朝后墙） */
  assert.ok(all.filter((s) => near(s, mf) < 0.8).length >= 3, '围着街模型看的人');
  assert.ok(all.some((s) => s.hold === 'phone' && s.z - B < 1.2 && Math.abs((s.ry || 0) - P) < 1e-9 && s.x > board[0] && s.x < board[3]), '拍照片墙的人');
});

test('美术馆那间：后墙五幅、左墙三幅油画，每幅金框里三到五块色块；看得出海和太阳、山和田、人像；两面展墙正反都挂画；两座雕塑；两个画架，一个有画家在画；看画的人面朝画', () => {
  const p = planOf('gallery'), X = p.w / 2, B = -p.d / 2, all = [...p.stand, ...p.extras];
  for (const [n, layer, min] of [['oil painting', 'wall', 8], ['exhibit wall', 'std', 2], ['sculpture', 'std', 2], ['easel', 'std', 2], ['display case', 'std', 1], ['bench', 'std', 2], ['service desk', 'std', 1], ['track lighting', 'ceil', 2]] as [string, Item['layer'], number][])
    assert.ok(count(p, n, layer) >= min, `美术馆的${n}(${layer}）不到 ${min} 件`);
  for (const [n, k] of [['exhibit wall', 2], ['sculpture', 2], ['easel', 2], ['bench', 2]] as [string, number][]) assert.equal(count(p, n, 'std'), k, `美术馆的${n}是 ${k} 件`);
  /* 八幅油画：五幅贴后墙、三幅贴左墙；第一块是金框，别的都在框里；画面上大块的（占 0.02 平方米以上）三到五块、至少三种颜色；框的底边比装扮的大件高 */
  const art = p.items.filter((it) => it.n === 'oil painting'), onBack = art.filter((it) => it.parts.every((x) => partBox(x)[2] < B + 0.2)), onLeft = art.filter((it) => it.parts.every((x) => partBox(x)[0] < -X + 0.2));
  assert.deepEqual([art.length, onBack.length, onLeft.length], [8, 5, 3], '后墙五幅、左墙三幅');
  for (const it of art) {
    const fr = it.parts[0], fb = partBox(fr), big = it.parts.slice(1).filter((x) => planeArea(x) >= 0.02);
    assert.equal(fr.c, GOLD, '第一块是金色画框'); assert.ok(fb[1] >= PROP_LIMIT.big.h, `画框底边 ${fb[1].toFixed(2)} 米，装扮的大件会碰到画`);
    /* 画面那两个方向上都在框里；朝屋里凸出的那个方向（框最薄的方向）可以比框凸，但不超过贴墙东西的 0.2 米 */
    const ext = [fb[3] - fb[0], fb[4] - fb[1], fb[5] - fb[2]], deep = ext.indexOf(Math.min(...ext));
    for (const part of it.parts.slice(1)) { const b = partBox(part); for (let i = 0; i < 3; i++) assert.ok(b[i] >= fb[i] - 1e-9 && b[i + 3] <= fb[i + 3] + (i === deep ? 0.2 - ext[i] : 1e-9), '画出了画框'); }
    assert.ok(big.length >= 3 && big.length <= 5, `一幅画 ${big.length} 块大色块`); assert.ok(new Set(big.map((x) => x.c)).size >= 3, '一幅画至少三种颜色');
  }
  /* 八幅画各不相同（画的什么 + 哪套配色），规格点名的三种都有 */
  const walls = [...BACK_ART, ...LEFT_ART]; assert.equal(new Set(walls.map(([k, , , alt]) => k + '/' + alt)).size, 8, '八幅画有重样的');
  for (const k of ['sea', 'hills', 'face'] as const) assert.ok(walls.some(([x]) => x === k), '少了' + k);
  /* 看得出画的是什么：湖景是天、海、沙滩从上往下三块，太阳（圆盘）在海平线上面；山和田是两座转了 45 度的山，下半截藏在田后面；人像有头发和脸两个椭球，脸在头发前面 */
  const sea = oil('sea', 2, 1.4), tiles = sea.slice(1).filter((x) => x.g === 'box').sort((a, b) => b.p[1] - a.p[1]), sun = sea.find(isDisc);
  assert.equal(tiles.length, 3); assert.ok(sun && sun.p[1] - sun.s[0] > partBox(tiles[1])[4], '太阳在海平线上面');
  const hills = oil('hills', 1.8, 1.2), mts = hills.filter((x) => Math.abs((x.rz || 0) - P / 4) < 1e-9), fields = hills.filter((x) => x.g === 'box' && !x.rz && x.p[1] < 0);
  assert.equal(mts.length, 2, '两座山'); assert.ok(mts.every((m) => fields.every((f) => partBox(f)[5] > partBox(m)[5])), '山的下半截藏在田后面');
  const face = oil('face', 1.1, 1.44), heads = face.filter((x) => x.g === 'sph' && x.s[0] >= 0.15).sort((a, b) => a.p[2] - b.p[2]);
  assert.equal(heads.length, 2, '头发和脸'); assert.ok(heads[1].p[2] > heads[0].p[2] && heads[1].s[1] < heads[0].s[1], '脸在头发前面、比头发小');
  /* 展墙：正反两面各一幅画（两个金框，一个在墙前、一个在墙后） */
  for (const it of p.items.filter((x) => x.n === 'exhibit wall')) {
    const z = mid(itemFoot(it))[1], frames = it.parts.filter((x) => x.c === GOLD); assert.equal(frames.length, 2, '展墙两面各一幅');
    assert.ok(frames.some((x) => x.p[2] > z) && frames.some((x) => x.p[2] < z), '一面一幅');
  }
  /* 雕塑：都在白底座上。一座是叠起来的三个球（越往上越小、一个压一个），一座是扭着的四个方块（一个比一个转得多） */
  const sc = p.items.filter((it) => it.n === 'sculpture'); for (const it of sc) assert.ok(it.parts.some((x) => x.g === 'box' && x.c === PLINTH && Math.abs(partBox(x)[1]) < 1e-9), '雕塑要在白底座上');
  const balls = sc.map((it) => it.parts.filter((x) => x.g === 'sph').sort((a, b) => a.p[1] - b.p[1])).find((l) => l.length >= 3);
  assert.ok(balls, '没有叠起来的球'); for (let i = 1; i < balls.length; i++) { assert.ok(balls[i].s[0] < balls[i - 1].s[0], '球越往上越小'); assert.ok(partBox(balls[i])[1] <= partBox(balls[i - 1])[4] + 1e-9, '球一个压一个'); }
  const cubes = sc.map((it) => it.parts.filter((x) => x.g === 'box' && x.c !== PLINTH).sort((a, b) => a.p[1] - b.p[1])).find((l) => l.length >= 3);
  assert.ok(cubes, '没有扭着的方块'); for (let i = 1; i < cubes.length; i++) assert.ok((cubes[i].ry || 0) > (cubes[i - 1].ry || 0) && Math.abs(Math.sin(2 * (cubes[i].ry || 0))) > 0.1, '方块一个比一个转得多');
  /* 画架：一个画家（客人，站着）离画架不到 0.9 米、面朝它在画 */
  const easels = p.items.filter((it) => it.n === 'easel').map(itemFoot);
  assert.ok(p.stand.some((s) => !s.staff && !s.on && easels.some((f) => near(s, f) < 0.9 && facing(s, mid(f)[0], mid(f)[1], 40))), '没有站在画架前画画的人');
  /* 讲解员站在后墙一幅画前（离后墙 1.2 米以内、在那幅画的左右范围里） */
  const guide = p.stand[0]; assert.ok(guide.z - B < 1.2 && onBack.some((it) => { const b = partBox(it.parts[0]); return guide.x > b[0] && guide.x < b[3]; }), '讲解员不在后墙的画前');
  /* 看画的人：至少三个站在离墙 1.2 米以内、面朝那面墙（后墙 ry = P，左墙 ry = -P/2）；至少一个人站在展墙前面朝它 */
  const atWall = all.filter((s) => !s.on && ((s.z - B < 1.2 && Math.abs((s.ry || 0) - P) < 1e-9) || (s.x + X < 1.2 && Math.abs((s.ry || 0) + P / 2) < 1e-9)));
  assert.ok(atWall.length >= 3, '面朝墙上的画的人 ' + atWall.length);
  const stands = p.items.filter((it) => it.n === 'exhibit wall').map(itemFoot);
  assert.ok(all.some((s) => !s.on && stands.some((f) => s.z > f[3] && s.z - f[3] < 1 && s.x > f[0] && s.x < f[2] && Math.abs((s.ry || 0) - P) < 1e-9)), '没有站在展墙前看画的人');
});

test('一间一个样子：占地家具的名字合起来和全城别的每一间都不一样，两间之间也不一样；摆法也和全城每一间不同；不再是原来那间有围栏的小展厅', () => {
  const mine = new Set(KEYS.map((k) => NAME[k])), sigs = KEYS.map((k) => stdSig(planOf(k))), shapes = KEYS.map((k) => shapeOf(planOf(k)));
  assert.notEqual(sigs[0], sigs[1]); assert.notEqual(shapes[0], shapes[1]);
  for (const r of ROOM_REFS) {
    if (mine.has(refKey(r))) continue; const p = roomPlan(r, 0), s = stdSig(p);
    assert.ok(!sigs.includes(s), `${refKey(r)} 摆的家具名字和这两间的一间一模一样：${s}`); assert.ok(!shapes.includes(shapeOf(p)), `${refKey(r)} 的摆法和这两间的一间一样`);
  }
  for (const k of KEYS) assert.ok(!stdSig(planOf(k)).split('|').includes('fence'), NAME[k] + ' 还是原来那间小展厅');
});

test('装扮的空位和玩家的站位：贴墙、地面都找得到；合适的每件摆设放上去都守规矩；玩家有六个站位，第 0 个在门这一侧的前排；长凳排得上“坐一会儿”', () => {
  const bigs = [...bigPropsFor('museum'), ...SIGN_PROPS], smalls = smallPropsFor('museum');
  for (const k of KEYS) {
    const p = planOf(k), nm = NAME[k], ws = wallSpots(p), fs = floorSpots(p);
    assert.ok(ws.length >= 1, nm + ' 找不到贴墙的空位'); assert.ok(fs.length >= 4, `${nm} 的地面空位只有 ${fs.length} 个`);
    for (const s of ws.slice(0, 4)) for (const prop of bigs) { const it = propItem(prop, s.x, s.z, s.ry); assert.deepEqual(faults({ ...p, items: [...p.items, it] }, { only: [it] }), [], `${nm}:${prop.name} 摆在 (${s.x}, ${s.z})`); }
    for (const s of fs.slice(0, 4)) for (const prop of smalls) { const it = propItem(prop, s.x, s.z, s.ry); assert.deepEqual(faults({ ...p, items: [...p.items, it] }, { only: [it] }), [], `${nm}:${prop.name} 摆在 (${s.x}, ${s.z})`); }
    const vs = visitorSpots(p), m = mirrorPlan(p), vm = visitorSpots(m);
    assert.equal(vs.length, 6, nm + ' 的玩家站位'); assert.ok(vs[0][0] > 0 && vs[0][1] > 0, `${nm} 的第 0 个站位 (${vs[0]}) 不在门这一侧的前排`);
    assert.equal(vm.length, 6, nm + ' 对调以后的玩家站位'); assert.ok(vm[0][0] < 0 && vm[0][1] > 0, `${nm} 对调以后第 0 个站位 (${vm[0]}) 不在左边的前排`);
    const sp = spotsOf(p); assert.ok(sp.length >= 1 && sp.length <= 6 && spotsOf(m).length <= 6, nm + ' 能用的点 ' + sp.length);
    assert.ok(sp.some((s) => s.thing.n === 'bench' && s.thing.label === 'Sit a while' && !!s.seat), nm + ' 的长凳排不上“坐一会儿”（要坐得上去）');
  }
});

/* 接上以后才跑：ROOM_REFS 里有了 museum/border（总装的人改完 venueRooms.ts、venues.ts） */
const wired = ROOM_REFS.some((r) => r.kind === 'museum' && r.v === 'border');
test('接上以后：roomPlan 搭出来的就是这两间；东区唐人街历史博物馆、吉尔德美术馆的门进去是各自那一间，卡上的事照样能做', { skip: !wired }, () => {
  for (const k of KEYS) for (const seed of [0, 7]) assert.equal(fingerprint(roomPlan({ kind: 'museum', v: VAR[k] || undefined }, seed)), fingerprint(planOf(k)), `roomPlan(${NAME[k]}, ${seed}) 不是这一间`);
  const zy = insideOfPlace('zhongying', 'zymuseum'); assert.ok(zy); assert.deepEqual([zy.kind, zy.v, zy.title], ['museum', 'border', 'Chinatown History Museum']);
  const df = insideOfPlace('dafen', 'artmuseum'); assert.ok(df); assert.deepEqual([df.kind, df.v || '', df.title], ['museum', '', 'Clark Centre for the Arts']);
  assert.ok(PLACE_DEFS.zymuseum.acts?.includes('bell') && PLACE_DEFS.zymuseum.acts?.includes('zyhistory'), '东区唐人街历史博物馆还能敲钟、看老照片');
  assert.ok(PLACE_DEFS.artmuseum.acts?.includes('artshow'), '吉尔德美术馆还能看画展');
  const names = new Set(roomPlan({ kind: 'museum' }, 0).items.map((it) => it.n)); assert.ok(names.has('display case') && names.has('bench'), '默认的 museum 要有展柜和长凳（venues.test.ts 钉着）');
  assert.equal(ROOM_SOUND.museum, 'quiet', '博物馆里是安静的');
});

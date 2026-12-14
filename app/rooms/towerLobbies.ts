// 第一加拿大广场、港堡酒店一到就在的那两间屋子（spec-match.md 3.2 的 M3）。原来这两座地标进去是同一间 12 米的小写字楼大堂，只差沙发颜色（截图 match-sheet-spots-01.jpg），玩家来这儿就是为了这栋楼。
// lobby/pingan「观光层售票大厅」：后墙正中一块 5 米高的大楼剖面灯箱，右边四部快速电梯，左边观光层售票台，中间蛇形排队栏杆，电梯前安检机、安检门、检票闸机，后左角一部观光电梯在井里上下。
// lobby/guomao「八十年代大堂」：后墙一面泛黄的历史照片墙和一根十二格的楼层格子（“三天一层楼”），金框的旋转餐厅专梯，中间圆台上一座慢慢转的旋转餐厅模型，水晶吊灯，左前大堂吧两张棕色皮沙发。
// 两间都挂在 lobby 这一种下面（只加变体，不加新种类）：在这儿上班的还是楼里原来那批前台、保安，全城店员的排法不变。
// 屋里不放带字的东西（楼层数、票价、年份都只是发亮的色块），所以不添新的真实世界说法；卡上那几句（观光层、三天一层楼、旋转餐厅）屋里都对得上。
// 纯数据，只引 roomKit。规矩（不穿模、不闪、人站得对、装扮有空位）由 app/towerLobbies.test.ts 查，接线以后 venues.test.ts 也查。
import { P, Rm, benchBack, bx, cy, disc, egate, glassCase, plant, ropeLine, sofa, sp, table, type Part } from '../roomKit';

const GOLD = '#c9a04a';

// ── 第一间：平安 · 观光层售票大厅（17 × 10 × 7） ──

/** 灯箱里那栋楼一节节往上收：每一节的 [宽, 底, 顶]（米） */
export const TOWER_STEPS: [number, number, number][] = [[1.0, 1.2, 3.0], [0.84, 3.0, 4.2], [0.68, 4.2, 5.0], [0.5, 5.0, 5.5], [0.3, 5.5, 5.75]];
/** 四部快速电梯在后墙上的位置（x） */
export const LIFT_X = [3.2, 4.6, 6.0, 7.4];
/** 四排排队栏杆的中心 (x, z)：一排往左错、一排往右错，拉出来是蛇形 */
export const ROPES: [number, number][] = [[-0.6, -2.0], [-1.2, -0.8], [-0.6, 0.4], [-1.2, 1.6]];

/** 后墙正中的大楼剖面灯箱：底板 0.03、发亮的灯片 0.05、塔身 0.08、塔身上的灯带 0.09——四层前后错开，两种颜色的面不贴在一起 */
function sectionLightbox(r: Rm, x0: number): void {
  const B = r.B, tower = '#2b3440', parts: Part[] = [bx(x0, 0.95, B + 0.015, 2.8, 5.1, 0.03, '#5f6369'), bx(x0, 1.0, B + 0.025, 2.6, 5.0, 0.05, '#d6ecff', { glow: true })];
  for (const [w, y0, y1] of TOWER_STEPS) parts.push(bx(x0, y0, B + 0.04, w, y1 - y0, 0.08, tower));
  /* 塔身上一道道亮着的楼层，每一道都比它所在那一节窄一点 */
  for (const [w, y] of [[0.9, 1.6], [0.9, 2.2], [0.9, 2.7], [0.74, 3.4], [0.74, 3.9], [0.58, 4.6]]) parts.push(bx(x0, y, B + 0.045, w, 0.05, 0.09, '#9cc8f0', { glow: true }));
  parts.push(cy(x0, 5.75, B + 0.04, 0.025, 0.2, tower));
  r.items.push({ n: 'tower cross-section lightbox', layer: 'wall', parts });
}
/** 一部快速电梯：金边门框、两扇不锈钢门、门上一块发亮的楼层数（只是一块橙色的亮条，不写字） */
function expressLift(r: Rm, x: number): void {
  const B = r.B;
  r.items.push({ n: 'express elevator', layer: 'wall', parts: [bx(x, 0, B + 0.03, 1.2, 2.7, 0.06, GOLD), bx(x, 0, B + 0.04, 1.0, 2.5, 0.08, '#b8bec6'), bx(x, 0, B + 0.045, 0.02, 2.45, 0.09, '#6b7078'),
    bx(x, 2.85, B + 0.03, 0.56, 0.22, 0.06, '#1b1d22'), bx(x, 2.89, B + 0.04, 0.4, 0.14, 0.08, '#ff9f43', { glow: true })] });
}
/**
 * 观光电梯的井：四根立柱、三道横梁、上下两块盖板，1.6 米见方。没有整块的玻璃——画出来的方块都不透明，整块玻璃会把里面上下的轿厢挡住。
 * 轿厢是会动的东西，放在井的正中，比横梁的内沿小一圈，上下不碰。
 */
function liftShaft(): Part[] {
  const post = '#8a9099', out: Part[] = [bx(0, 0, 0, 1.6, 0.1, 1.6, '#5f6369'), bx(0, 6.7, 0, 1.6, 0.1, 1.6, '#5f6369')];
  for (const [i, k] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) out.push(bx(i * 0.76, 0.1, k * 0.76, 0.08, 6.6, 0.08, post));
  for (const y of [1.7, 3.3, 4.9]) out.push(bx(0, y, 0.76, 1.44, 0.05, 0.04, post), bx(0, y, -0.76, 1.44, 0.05, 0.04, post), bx(-0.76, y, 0, 0.04, 0.05, 1.44, post), bx(0.76, y, 0, 0.04, 0.05, 1.44, post));
  return out;
}
const cabin = (): Part[] => [bx(0, 0, 0, 1.3, 0.08, 1.3, '#5f6369'), bx(0, 0.08, 0, 1.22, 2.0, 1.22, '#cfe3ee'), bx(0, 2.08, 0, 1.3, 0.1, 1.3, '#5f6369')];
/** 观光层售票台（自己的坐标里长 4.2、深 0.7，正面朝 +z）：浅石色台身、深色台面、一条金线；上面四根细柱隔出三个窗口，每个窗口一块浅色玻璃、头顶一块发亮的屏，台面上一台付款机 */
function ticketDesk(): Part[] {
  const out: Part[] = [bx(0, 0, 0, 4.2, 1.05, 0.7, '#e6e2da'), bx(0, 1.05, 0, 4.28, 0.05, 0.78, '#2b2f36'), bx(0, 0.3, 0.355, 3.9, 0.1, 0.01, GOLD), bx(0, 2.1, -0.15, 4.1, 0.26, 0.08, '#2b2f36')];
  for (const x of [-2.0, -0.67, 0.67, 2.0]) out.push(bx(x, 1.1, -0.15, 0.05, 1.0, 0.05, '#8a9099'));
  for (const x of [-1.34, 0, 1.34]) out.push(bx(x, 2.13, -0.105, 0.9, 0.18, 0.01, '#3fd0ff', { glow: true }), bx(x, 1.35, -0.15, 1.1, 0.6, 0.02, '#d6ecf5'), bx(x + 0.35, 1.1, 0.2, 0.2, 0.14, 0.03, '#15171c'));
  return out;
}
/** 纪念品柜上摆的（在 glassCase 的坐标里，台面在 0.98）：一座小塔、一个红礼盒、一只杯子 */
const SOUVENIRS: Part[] = [bx(-0.55, 0.98, 0, 0.09, 0.34, 0.09, '#8a9099'), cy(-0.55, 1.32, 0, 0.012, 0.1, '#cfd3d8'), bx(-0.1, 0.98, 0, 0.22, 0.16, 0.16, '#c62828'), bx(-0.1, 1.14, 0, 0.24, 0.02, 0.18, '#d4af37'), cy(0.4, 0.98, 0, 0.07, 0.12, '#f4f4f1')];
/** 安检机（自己的坐标里传送带顺着 z，人往 -z 走）：下面机柜、上面通道外壳、一条穿过去的传送带，正面一个黑洞洞的通道口和一道红条，顶上一块给安检员看的屏 */
function xray(): Part[] {
  return [bx(0, 0, 0, 0.85, 0.55, 1.4, '#9aa0a8'), bx(0, 0.55, 0, 0.95, 1.0, 1.4, '#d8dde2'), bx(0, 0.62, 0, 0.6, 0.04, 2.6, '#22252b'), bx(0, 0, 1.15, 0.5, 0.62, 0.1, '#6b7078'), bx(0, 0, -1.15, 0.5, 0.62, 0.1, '#6b7078'),
    bx(0, 0.68, 0.705, 0.62, 0.5, 0.01, '#15171c'), bx(0, 1.25, 0.703, 0.9, 0.08, 0.006, '#e53935'), bx(0.22, 1.55, 0.3, 0.42, 0.3, 0.05, '#15171c'), bx(0.22, 1.58, 0.326, 0.36, 0.24, 0.006, '#7fd1ff', { glow: true })];
}
/** 安检门：两根立柱一道横梁，横梁正面一盏绿灯，左柱上一条红色的报警灯 */
const arch = (): Part[] => [bx(-0.5, 0, 0, 0.16, 2.1, 0.5, '#cfd3d8'), bx(0.5, 0, 0, 0.16, 2.1, 0.5, '#cfd3d8'), bx(0, 2.1, 0, 1.16, 0.2, 0.5, '#cfd3d8'), bx(0, 2.14, 0.255, 0.3, 0.1, 0.01, '#39e58c', { glow: true }),
  bx(-0.5, 1.2, 0.255, 0.06, 0.6, 0.01, '#e53935', { glow: true })];
/**
 * 大楼模型：深色台座上一栋一节节往上收的塔，每节一道亮着的楼层，顶上一根塔尖；外面四根细柱和一圈顶框当玻璃罩（整块玻璃会把塔挡住）。
 * 连台座一共 2.65 米高。
 */
function towerModel(): Part[] {
  const out: Part[] = [bx(0, 0, 0, 1.3, 0.6, 1.3, '#2b2f36'), bx(0, 0.6, 0, 1.1, 0.03, 1.1, GOLD)], glass = '#cfe3ee';
  for (const [w, y0, y1] of [[0.44, 0.63, 1.35], [0.36, 1.35, 1.85], [0.28, 1.85, 2.2], [0.2, 2.2, 2.38]]) out.push(bx(0, y0, 0, w, y1 - y0, w, '#5a6b7d'), bx(0, (y0 + y1) / 2, 0, w + 0.02, 0.03, w + 0.02, '#cfe8ff', { glow: true }));
  out.push(cy(0, 2.38, 0, 0.02, 0.22, '#cfd3d8'));
  for (const [i, k] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) out.push(bx(i * 0.52, 0.63, k * 0.52, 0.03, 1.99, 0.03, glass));
  out.push(bx(0, 2.62, 0.52, 1.07, 0.03, 0.03, glass), bx(0, 2.62, -0.52, 1.07, 0.03, 0.03, glass), bx(0.52, 2.62, 0, 0.03, 0.03, 1.07, glass), bx(-0.52, 2.62, 0, 0.03, 0.03, 1.07, glass));
  return out;
}
/** 左墙高处的大屏：放的是观光层上看出去的样子——蓝天、两朵云、底下一排远处的楼（都只是色块） */
function skyScreen(r: Rm): void {
  const L = r.L, parts: Part[] = [bx(L + 0.025, 2.8, -0.3, 0.05, 1.6, 3.6, '#1c2a3a'), bx(L + 0.04, 2.9, -0.3, 0.08, 1.4, 3.4, '#7cc4f0', { glow: true }),
    bx(L + 0.045, 3.3, -1.0, 0.09, 0.18, 0.7, '#ffffff', { glow: true }), bx(L + 0.045, 3.7, 0.5, 0.09, 0.16, 0.9, '#ffffff', { glow: true })];
  for (const [z, h] of [[-1.6, 0.25], [-1.1, 0.4], [-0.5, 0.2], [0.2, 0.35], [0.9, 0.28]]) parts.push(bx(L + 0.045, 2.9, z, 0.09, h, 0.3, '#2b3440'));
  r.items.push({ n: 'big screen', layer: 'wall', parts });
}

/**
 * 平安 · 观光层售票大厅。门在右墙 z = 3（Rm 默认的 d/2 − 2），右墙前半截空着；右前一块空地留给玩家站。
 * 走法：左边售票台买票 → 中间蛇形栏杆排队 → 右边安检机、安检门 → 三台检票闸机 → 后墙四部快速电梯。
 */
export function pinganLobby(): Rm {
  const r = new Rm(17, 10, 7); r.own = true; r.lamp = false; r.wall = '#a3a7ac'; r.floor = '#e2dfd8'; r.light = { amb: 1.15, point: 8, tint: '#f4f8ff' };
  sectionLightbox(r, 0); for (const x of LIFT_X) expressLift(r, x); skyScreen(r);
  r.put('glass elevator', liftShaft(), -7.5, -4.0).move(cabin(), [-7.5, 0.1, -4.0], [-7.5, 4.45, -4.0], 10, { mode: 'stop' });
  r.put('observation deck ticket desk', ticketDesk(), -7.0, -0.3, P / 2).put('souvenir case', [...glassCase(1.6, '#fff3c4'), ...SOUVENIRS], -7.95, 3.3, P / 2);
  for (const [x, z] of ROPES) r.put('queue rope', ropeLine(4.4, '#b71c1c'), x, z);
  r.put('X-ray scanner', xray(), 3.4, -0.3).put('metal detector', arch(), 4.7, -0.3);
  for (const x of [3.6, 4.8, 6.0]) r.put('ticket turnstile', egate(), x, -2.6);
  r.put('tower model', towerModel(), 0.4, 3.4).put('seating bench', benchBack(2.0, '#8d6e63'), -3.6, 4.1).put('Potted plant', plant(1.2), -5.6, 4.2);
  r.ceil('LED strip', [bx(0, 6.8, -2.0, 13, 0.06, 0.24, '#fff3dc', { glow: true }), bx(0, 6.8, 1.4, 13, 0.06, 0.24, '#fff3dc', { glow: true })]);
  /* 上班的三位排在最前面（楼里来上班的人按顺序先占这几个位置）：两位售票员在售票台和左墙之间，一位安检员站在安检门旁边 */
  r.who(-8.0, -1.64, { staff: true, ry: P / 2 }).who(-8.0, 1.04, { staff: true, ry: P / 2 }).who(5.8, -0.3, { staff: true, ry: -P / 2 });
  /* 客人：窗口前买票的、安检门前等着过的、举着手机拍大楼模型的、长椅上坐着的一对、看纪念品的 */
  r.who(-6.0, -1.64, { ry: -P / 2 }).who(4.7, 0.65, { ry: P, hold: 'bag' }).who(1.75, 3.4, { ry: -P / 2, hold: 'phone' }).sit(-4.1, 4.1, 0).sit(-3.1, 4.1, 0).who(-7.0, 3.3, { ry: -P / 2 });
  /* 栏杆里排着的六个游客（背包、拿手机），一排朝右、一排朝左，是蛇形队伍在往前挪 */
  r.ex(-2.2, -1.4, { ry: P / 2, hold: 'bag' }).ex(-1.3, -1.4, { ry: P / 2, hold: 'phone' }).ex(-0.4, -1.4, { ry: P / 2, hold: 'bag' }).ex(0.2, -0.2, { ry: -P / 2, hold: 'phone' }).ex(-0.8, -0.2, { ry: -P / 2, hold: 'bag' }).ex(-1.6, 1.0, { ry: P / 2, hold: 'phone' });
  /* 闸机边上穿深色制服验票的，电梯前等着上去的两位 */
  r.ex(7.0, -2.6, { ry: -P / 2, wear: 7 }).ex(3.9, -4.1, { ry: P }).ex(5.3, -4.2, { ry: P, hold: 'phone' });
  return r;
}

// ── 第二间：港堡 · 八十年代大堂（15 × 9.5 × 5） ──

/** 旋转餐厅专梯在后墙上的位置（x） */
export const REVOLVE_LIFT_X = 3.0;
/** 旋转餐厅模型的中心 (x, z)：水晶吊灯就挂在它正上方 */
export const MODEL_AT: [number, number] = [1.6, 0.6];
/** 历史照片墙上的老照片：泛黄的几种颜色，夹一张黑白的 */
const YELLOWED = ['#cbb68c', '#b39b78', '#d8c8a0', '#a68d6a', '#bfae8e', '#9ea3a8'];
/** 楼层格子十二块，从下往上由深到浅 */
const GREYS = ['#6b6f75', '#73777d', '#7b7f85', '#83878d', '#8b8f95', '#93979d', '#9b9fa5', '#a3a7ad', '#abafb5', '#b3b7bd', '#bbbfc5', '#c3c7cd'];
const LEATHER = '#6d3b24';

/** 后墙左半的历史照片墙：一块木底板、三排五列泛黄的老照片（每张一个金色细框），顶上一块红底的题板（只是色块，不写字） */
function photoWall(r: Rm, cx: number): void {
  const B = r.B, parts: Part[] = [bx(cx, 1.0, B + 0.015, 5.0, 2.6, 0.03, '#5d4037'), bx(cx, 3.75, B + 0.025, 2.0, 0.24, 0.05, '#8d1c1c'), bx(cx, 3.82, B + 0.04, 1.5, 0.1, 0.08, '#d4af37')];
  for (let row = 0; row < 3; row++) for (let k = 0; k < 5; k++) {
    const x = cx + (k - 2) * 0.95, y = 1.2 + row * 0.8;
    parts.push(bx(x, y - 0.04, B + 0.0225, 0.86, 0.68, 0.045, GOLD), bx(x, y, B + 0.03, 0.78, 0.6, 0.06, YELLOWED[(row * 2 + k) % YELLOWED.length]));
  }
  r.items.push({ n: 'history photo wall', layer: 'wall', parts });
}
/** 照片墙旁边的楼层格子：十二块灰块从下往上一块块叠，顶上一台黄色塔吊——“三天一层楼” */
function floorGrid(r: Rm, gx: number): void {
  const B = r.B, parts: Part[] = [bx(gx, 0.35, B + 0.015, 0.74, 4.15, 0.03, '#3e3a35')];
  GREYS.forEach((c, i) => parts.push(bx(gx, 0.45 + i * 0.33, B + 0.035, 0.56, 0.28, 0.07, c)));
  parts.push(bx(gx + 0.45, 3.9, B + 0.04, 0.05, 0.6, 0.08, '#f2c200'), bx(gx + 0.2, 4.5, B + 0.04, 0.9, 0.05, 0.08, '#f2c200'), bx(gx - 0.2, 4.38, B + 0.04, 0.02, 0.12, 0.08, '#3e3a35'));
  r.items.push({ n: 'floor grid', layer: 'wall', parts });
}
/** 旋转餐厅专梯：金框、古铜色的门，门上一块铜牌，再往上一盏红色圆灯（外面一圈金边） */
function revolveLift(r: Rm, x: number): void {
  const B = r.B;
  r.items.push({ n: 'revolving restaurant elevator', layer: 'wall', parts: [bx(x, 0, B + 0.03, 1.6, 2.9, 0.06, GOLD), bx(x, 0, B + 0.04, 1.3, 2.7, 0.08, '#9c6b3f'), bx(x, 0, B + 0.045, 0.02, 2.65, 0.09, '#5d4037'),
    bx(x, 3.02, B + 0.03, 0.7, 0.14, 0.06, '#d4af37'), disc(x, 3.55, B + 0.022, 0.23, GOLD), disc(x, 3.55, B + 0.04, 0.17, '#e53935', { glow: true })] });
}
/** 前台后面墙上的老式钥匙格（三排六格，大半格子里挂着一把铜钥匙）和三只挂钟 */
function keyRack(r: Rm, kx: number): void {
  const B = r.B, parts: Part[] = [bx(kx, 1.4, B + 0.015, 2.2, 1.1, 0.03, '#6d4c41')], clocks: Part[] = [];
  for (let row = 0; row < 3; row++) for (let c = 0; c < 6; c++) {
    const x = kx + (c - 2.5) * 0.34, y = 1.5 + row * 0.34;
    parts.push(bx(x, y, B + 0.03, 0.28, 0.28, 0.06, '#3e2723'));
    if ((row * 6 + c) % 3 !== 1) parts.push(bx(x, y + 0.06, B + 0.04, 0.05, 0.12, 0.08, '#d4af37'));
  }
  r.items.push({ n: 'key cubbies', layer: 'wall', parts });
  for (const x of [kx - 0.8, kx, kx + 0.8]) clocks.push(disc(x, 3.0, B + 0.03, 0.2, '#f4f4f1'), bx(x, 3.0, B + 0.055, 0.02, 0.13, 0.01, '#15171c'), bx(x + 0.045, 2.99, B + 0.055, 0.09, 0.02, 0.01, '#15171c'));
  r.items.push({ n: 'wall clock', layer: 'wall', parts: clocks });
}
/** 左墙上大堂吧沙发上方的一幅风景画：金框、浅蓝的天、两座山（前后错开）、一个太阳 */
function landscape(r: Rm): void {
  const L = r.L;
  r.items.push({ n: 'landscape painting', layer: 'wall', parts: [bx(L + 0.025, 1.95, 2.0, 0.05, 1.3, 2.6, GOLD), bx(L + 0.04, 2.05, 2.0, 0.08, 1.1, 2.4, '#a9c7d8'),
    bx(L + 0.045, 2.05, 1.6, 0.09, 0.5, 1.2, '#4e7d5b'), bx(L + 0.05, 2.05, 2.5, 0.1, 0.4, 1.0, '#3f6b4c'), { g: 'sph', p: [L + 0.1, 2.85, 2.75], s: [0.03, 0.12, 0.12], c: '#f6b26b' }] });
}
/** 老式前台（自己的坐标里长 2.8，正面朝 +z）：木身、正面三块嵌板、铜色台面；台面上一本红皮登记簿、一部黑电话、一只铜铃、一盏绿罩台灯 */
function oldDesk(): Part[] {
  return [bx(0, 0, 0, 2.8, 1.05, 0.75, '#6d4c41'), bx(0, 1.05, 0, 2.9, 0.06, 0.85, '#b87333'), ...[-0.93, 0, 0.93].map((x) => bx(x, 0.2, 0.38, 0.7, 0.65, 0.01, '#5d4037')),
    bx(0.2, 1.11, 0.05, 0.4, 0.03, 0.3, '#8d1c1c'), bx(-0.45, 1.11, -0.05, 0.2, 0.08, 0.16, '#15171c'), sp(0.95, 1.15, 0.18, 0.05, '#d4af37'),
    cy(-1.05, 1.11, -0.15, 0.07, 0.03, '#d4af37'), cy(-1.05, 1.14, -0.15, 0.012, 0.3, '#d4af37'), sp(-1.05, 1.48, -0.15, 0.09, '#2e7d32')];
}
/**
 * 旋转餐厅模型的不动的部分：深色圆台（金边）、一栋米色的方塔（五道浅蓝的窗带）、塔顶一截细颈，转着的那一圈在它上面（见 drum），再上面一块金色的顶盖和一根天线。
 * 圆台半径 1.02，连天线 2.69 米高。
 */
function revolveModel(): Part[] {
  const out: Part[] = [cy(0, 0, 0, 1.0, 0.35, '#5d4037'), cy(0, 0.35, 0, 1.02, 0.03, GOLD), bx(0, 0.38, 0, 0.42, 1.5, 0.42, '#d8d2c4')];
  for (const y of [0.62, 0.9, 1.18, 1.46, 1.74]) out.push(bx(0, y, 0, 0.44, 0.04, 0.44, '#8fb3c9'));
  out.push(cy(0, 1.88, 0, 0.1, 0.04, '#8a9099'), cy(0, 2.14, 0, 0.5, 0.05, GOLD), cy(0, 2.19, 0, 0.025, 0.5, '#cfd3d8'));
  return out;
}
/** 转着的那一圈：一只米白的圆盘，一圈八扇亮着的窗（会动的东西，绕自己的竖轴慢慢转） */
function drum(): Part[] {
  const out: Part[] = [cy(0, 0, 0, 0.52, 0.2, '#efe6d2')];
  for (let k = 0; k < 8; k++) { const a = (k * P) / 4; out.push(bx(Math.sin(a) * 0.52, 0.05, Math.cos(a) * 0.52, 0.2, 0.1, 0.03, '#ffd98a', { glow: true, ry: a })); }
  return out;
}
/** 水晶吊灯：吸顶的金盘、一根吊杆，往下三圈一颗颗亮着的小水晶（一圈比一圈小），最底下一颗大的 */
function chandelier(cx: number, cz: number, h: number): Part[] {
  const out: Part[] = [cy(cx, h - 0.06, cz, 0.28, 0.06, GOLD), cy(cx, 3.5, cz, 0.02, h - 3.56, GOLD)];
  for (const [rad, y, n] of [[0.85, 4.15, 12], [0.6, 3.9, 10], [0.35, 3.65, 8]]) for (let k = 0; k < n; k++) { const a = (k * 2 * P) / n; out.push(sp(cx + Math.sin(a) * rad, y, cz + Math.cos(a) * rad, 0.07, k % 2 ? '#fff6d8' : '#e8f4ff', { glow: true })); }
  out.push(sp(cx, 3.42, cz, 0.1, '#fff6d8', { glow: true }));
  return out;
}
/** 一盆棕榈：陶盆、细树干、四片往下垂的长叶子和顶上一簇（叫“绿植”，屋里“浇点水”认得它） */
function palm(): Part[] {
  const leaf = '#3f8f4a';
  return [cy(0, 0, 0, 0.22, 0.45, '#8d6e63'), cy(0, 0.45, 0, 0.05, 1.0, '#7a5c3e'),
    { g: 'sph', p: [0.3, 1.47, 0], s: [0.36, 0.05, 0.12], c: leaf, rz: -0.35 }, { g: 'sph', p: [-0.3, 1.47, 0], s: [0.36, 0.05, 0.12], c: leaf, rz: 0.35 },
    { g: 'sph', p: [0, 1.47, 0.3], s: [0.12, 0.05, 0.36], c: leaf, rx: 0.35 }, { g: 'sph', p: [0, 1.47, -0.3], s: [0.12, 0.05, 0.36], c: leaf, rx: -0.35 }, sp(0, 1.52, 0, 0.13, '#4caf50')];
}
/** 大堂吧的茶几（自己的坐标里长 1.2）：上面一份摊开的报纸、两杯茶 */
const coffeeTable = (): Part[] => [...table(1.2, 0.7, 0.45, '#3e2723', '#2b1d16'), bx(0.2, 0.45, 0, 0.36, 0.01, 0.26, '#efe9dc'), cy(-0.3, 0.45, 0.1, 0.05, 0.07, '#f4f4f1'), cy(-0.3, 0.45, -0.12, 0.05, 0.07, '#f4f4f1')];

/**
 * 港堡 · 八十年代大堂。门在右墙 z = 2.75，右前一块空地留给玩家站。
 * 后墙从左到右：历史照片墙、楼层格子、旋转餐厅专梯、钥匙格；中间圆台上的模型正对着专梯，服务员从专梯那边斜着走到左前的大堂吧，路线从模型左后方绕过去。
 */
export function guomaoLobby(): Rm {
  const r = new Rm(15, 9.5, 5); r.own = true; r.lamp = false; r.wall = '#efe3c4'; r.floor = '#7b4334'; r.light = { amb: 1.05, point: 6, tint: '#ffe2b8' };
  const [mx, mz] = MODEL_AT;
  photoWall(r, -3.7); floorGrid(r, -0.4); revolveLift(r, REVOLVE_LIFT_X); keyRack(r, 5.6); landscape(r);
  r.flat('floor medallion', mx, mz, 3.2, 3.2, '#9a5a45').flat('red carpet', REVOLVE_LIFT_X, -3.3, 1.2, 2.2, '#8d1c1c');
  r.put('revolving restaurant model', revolveModel(), mx, mz).move(drum(), [mx, 1.92, mz], [mx, 1.92, mz], 1, { spin: 0.25 });
  r.ceil('crystal chandelier', chandelier(mx, mz, r.h));
  r.put('vintage front desk', oldDesk(), 5.6, -2.6);
  r.put('leather sofa', sofa(2.4, LEATHER), -6.95, 2.0, P / 2).put('leather sofa', sofa(2.4, LEATHER), -4.0, 2.0, -P / 2).put('tea table', coffeeTable(), -5.5, 2.0, P / 2);
  for (const [x, z] of [[-6.8, -3.95], [-1.6, 3.95], [6.8, -3.95]]) r.put('Potted plant', palm(), x, z);
  /* 上班的两位礼宾排在最前面：一位在前台后面，一位站在专梯门边 */
  r.who(5.6, -3.6, { staff: true, ry: 0 }).who(4.05, -4.0, { staff: true, ry: 0 });
  /* 客人：专梯前排队上旋转餐厅的三位（面朝专梯），沙发上端着茶看报的老人和另一位，拿手机拍照片墙的游客 */
  r.who(REVOLVE_LIFT_X, -3.85, { ry: P }).who(REVOLVE_LIFT_X, -3.2, { ry: P, hold: 'bag' }).who(REVOLVE_LIFT_X + 0.25, -2.55, { ry: P });
  r.sit(-6.85, 2.0, P / 2, { hold: 'cup' }).sit(-4.1, 1.6, -P / 2).who(-3.7, -3.6, { ry: P, hold: 'phone' });
  /* 背景人：白衣服的服务员端着茶从专梯走到大堂吧，看模型的，看老照片的，前台边提着行李的 */
  r.ex(2.0, -3.0, { walk: [-2.8, 1.8], wear: 6, hold: 'cup' }).ex(0.1, 1.3, { ry: P / 2, hold: 'phone' }).ex(-5.2, -3.5, { ry: P }).ex(3.8, -1.6, { ry: P / 2, hold: 'box' });
  return r;
}

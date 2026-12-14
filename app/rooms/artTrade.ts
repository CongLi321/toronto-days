// 吉尔德画家村三间做画的生意的小店（spec-match.md 3.5 的 M19）。主人的规矩：每栋能进的楼，屋里要是这栋楼该有的样子，不能改个名字就搬同一套家具。
// 这三栋楼原来进去都是同一间油画画室（画架、颜料桌、静物台），现在各是各的：
// shop/artsupply「画材 · 颜料」：后墙一整面颜料墙（五层，一罐罐颜料排成一道斜着走的彩虹），后墙右边一面画框样品墙，左墙两摞靠着的空白画布，
//   中间一个画笔架（五个笔罐插满笔）、一筐调色板，右边收银台；三个拎篮子的画工站在颜料墙前挑颜料。
// shop/frame「画框批发」：后墙一个木线条架（一根根长木条横放在铁臂上），旁边锯台上一片圆锯片在转，左墙挂满大大小小的空框，
//   中间钉框台上夹着一个钉了一半的金框，前面一摞做好的框，后墙右边靠着一排成品；一个客人扛着框来回走。
// depot/art「油画速递 · 打包」：中间一张卷画台（一幅大画摊开了一半、另一半已经卷成筒），左墙躺着一堆画筒，后墙三个木箱、一堆纸箱，
//   右后寄件柜台，地上一台电子秤，右边打包台上一大卷气泡膜；三个画工抱着画来寄，一个快递员守着笼车。
// 前两间挂在现成的种类 shop 下面（行当是店员、店老板），打包寄画挂在 depot 下面（驿站店员、分拣员）：一个新种类都不加，
// 加了行当表会变长，全城的店员都会换人（spec-match.md 3.0 末尾）。屋里不放带字的东西、不放品牌，颜色和形状说明是什么地方。
// 纯数据，只引 roomKit。规矩由 app/artTrade.test.ts 查，接线以后 venues.test.ts、roomDress.test.ts、roomUse.test.ts 也查。
import { ART, P, Rm, at, bx, cartons, counter, cy, el, lift, monitor, plant, sp, stool, table, wheel, type Part } from '../roomKit';

const WOOD = '#8a6442', DARK = '#5d4037', TAG = '#fafafa';

// ── 画材 · 颜料 ──

/** 颜料墙上的颜色：从深红到紫排成一道彩虹，再接白、浅灰、赭石、熟褐、深灰、黑。每一层取挨着的十二种，下一层往后错三格，远看是一面斜着走的渐变 */
export const PAINTS = ['#b71c1c', '#e53935', '#f4511e', '#fb8c00', '#ffb300', '#fdd835', '#c0ca33', '#7cb342', '#43a047', '#00897b', '#00acc1', '#039be5',
  '#1e88e5', '#3949ab', '#5e35b1', '#8e24aa', '#d81b60', '#f4f4f1', '#cfd8dc', '#d7a86e', '#8d5a3b', '#5d4037', '#37474f', '#212121'];
/** 颜料墙的浅木架子、一罐罐颜料的白盖子 */
export const PAINT_RACK = '#d9c7a7', PAINT_LID = '#f2f2ee';
/** 颜料墙五层隔板的高度（隔板底面） */
export const PAINT_SHELVES = [0.08, 0.5, 0.92, 1.34, 1.76];
/**
 * 颜料墙（在自己的坐标里宽 4.0、深 0.46、高 2.24，背朝 -z 靠墙）：浅木的背板、两块侧板、顶板，五层隔板，每层十二罐颜料（罐身是颜料的颜色、白盖子），
 * 每层前沿一条白价签条（只有白条，不写字）。架子的板都是同一个颜色，所以板和板接在一起不会闪。
 */
function paintWall(): Part[] {
  const out: Part[] = [bx(0, 0, -0.205, 4.0, 2.2, 0.04, PAINT_RACK), bx(-1.98, 0, 0, 0.04, 2.2, 0.45, PAINT_RACK), bx(1.98, 0, 0, 0.04, 2.2, 0.45, PAINT_RACK), bx(0, 2.2, 0, 4.0, 0.04, 0.45, PAINT_RACK)];
  PAINT_SHELVES.forEach((y, i) => {
    out.push(bx(0, y, 0.02, 3.92, 0.03, 0.41, PAINT_RACK), bx(0, y - 0.03, 0.228, 3.84, 0.055, 0.006, TAG));
    for (let k = 0; k < 12; k++) { const x = -1.76 + k * 0.32; out.push(cy(x, y + 0.03, 0.02, 0.1, 0.16, PAINTS[(i * 3 + k) % PAINTS.length]), cy(x, y + 0.19, 0.02, 0.07, 0.03, PAINT_LID)); }
  });
  return out;
}

/** 画笔杆的四种颜色、两种笔头（猪鬃的浅、狼毫的深） */
export const HANDLES = ['#c62828', '#212121', '#d7a86e', '#1565c0'], BRISTLES = ['#f0e2c0', '#6d4c41'];
/** 画笔架上的五个笔罐（陶的、铁的、蓝釉的……） */
const JARS = ['#8d6e63', '#b8bec6', '#5d7fa3', '#c98b5e', '#9aa0a8'];
/** 画笔架（1.4 × 0.6，台面 0.8 高，笔尖到 1.3 左右）：一张木台，台上五个笔罐，每罐插着三支笔，两边的往外斜一点，顶上一撮笔头 */
function brushStand(): Part[] {
  const out: Part[] = [...table(1.4, 0.6, 0.8, WOOD, DARK)];
  [-0.5, -0.25, 0, 0.25, 0.5].forEach((x, i) => {
    out.push(cy(x, 0.8, 0, 0.08, 0.18, JARS[i]));
    [-0.035, 0, 0.035].forEach((dx, j) => {
      const tilt = -dx * 5, len = 0.34 + j * 0.03, cx = x + dx * 1.5, cyy = 0.86 + len / 2, tx = cx - (len / 2) * Math.sin(tilt), ty = cyy + (len / 2) * Math.cos(tilt);
      out.push({ g: 'cyl', p: [cx, cyy, 0], s: [0.012, len, 0.012], c: HANDLES[(i + j) % HANDLES.length], rz: tilt }, el(tx, ty + 0.02, 0, 0.022, 0.045, 0.022, BRISTLES[(i + j) % 2]));
    });
  });
  return out;
}

/** 画布的三种颜色：刷过底的白、本色麻布、偏米的白 */
export const CANVAS = ['#f6f3ec', '#e6dcc4', '#efe9dc'];
/** 画布往墙上靠的角度（往后倒） */
const LEAN = -0.16;
/**
 * 一摞靠墙的画布（在自己的坐标里宽 1.0 以内、深约 0.47，背朝 -z 靠墙）：几块大小不一的空白画布一块挨一块往后靠着，最大的在最里面。
 * 每块都斜着（rx），底边刚好落在地上；斜着的面不算“贴在同一个平面上”，摞在一起也不会闪。sizes：每块的 [宽, 高]
 */
function leanStack(sizes: [number, number][], colours: readonly string[]): Part[] {
  const t = 0.03, s = Math.sin(-LEAN), c = Math.cos(LEAN);
  return sizes.map(([w, h], k): Part => ({ g: 'box', p: [0, (h / 2) * c + (t / 2) * s + 0.004, -0.12 + k * 0.075], s: [w, h, t], c: colours[k % colours.length], rx: LEAN }));
}
/** 两摞画布的尺寸：一摞竖的，一摞横的 */
export const CANVAS_TALL: [number, number][] = [[1.0, 1.2], [0.9, 1.0], [0.8, 0.85], [0.65, 0.7], [0.5, 0.5]];
export const CANVAS_WIDE: [number, number][] = [[1.0, 0.8], [0.95, 0.7], [0.8, 0.6], [0.7, 0.5], [0.55, 0.4]];

/** 画框的颜色：金、胡桃木、黑、银、枣红、白（画框样品墙、空框墙、木线条、成品都用这几样） */
export const FRAMES = ['#c9a04a', '#6d4c41', '#2b2724', '#b8bec6', '#8d3b2a', '#ece7dc', '#e0c27a'];
/** 画框样品墙上的六个样框：[中心 x, 中心 y, 画心宽, 画心高, 框色在 FRAMES 里的第几个] */
export const SAMPLES: [number, number, number, number, number][] = [[0.8, 2.6, 0.7, 0.9, 0], [0.8, 1.45, 0.6, 0.5, 1], [1.95, 2.35, 0.9, 1.2, 2], [3.1, 2.75, 0.6, 0.6, 3], [3.1, 1.65, 0.8, 0.7, 4], [4.05, 2.3, 0.5, 0.8, 6]];
/** 样框里垫的白卡纸 */
export const MAT = '#f4f1e8';
/**
 * 画框样品墙（贴后墙）：六个大小不一、颜色不一的样框，每个三层——最外面的框（凸出 0.05）、里面一圈白卡纸（0.07）、正中一小幅画（0.09）。
 * 三层凸出得不一样多，正面不在同一个平面上；样框之间留着缝，互相不碰。
 */
function frameSamples(r: Rm): void {
  const parts: Part[] = [];
  for (const [x, y, w, h, k] of SAMPLES) parts.push({ g: 'box', p: [x, y, r.B + 0.025], s: [w + 0.14, h + 0.14, 0.05], c: FRAMES[k] }, { g: 'box', p: [x, y, r.B + 0.035], s: [w, h, 0.07], c: MAT },
    { g: 'box', p: [x, y, r.B + 0.045], s: [w - 0.16, h - 0.16, 0.09], c: ART[(k * 2 + 1) % ART.length] });
  r.items.push({ n: 'frame sample wall', layer: 'wall', parts });
}

/** 调色板的木色 */
export const PALETTE = '#e3cfa6';
/** 调色板筐（半径 0.32、高约 0.75）：藤筐里竖插着四块木调色板（扁椭圆，各朝一个方向），每块上三团颜料 */
function paletteBasket(): Part[] {
  const out: Part[] = [cy(0, 0, 0, 0.3, 0.42, '#c9a36b'), cy(0, 0.42, 0, 0.32, 0.04, '#a8854f')];
  for (let k = 0; k < 4; k++) {
    const a = (k * P) / 2 + 0.4, nx = Math.sin(a), nz = Math.cos(a), cx = 0.11 * nx, cz = 0.11 * nz;
    out.push({ ...el(cx, 0.62, cz, 0.19, 0.15, 0.012, PALETTE), ry: a });
    [-0.08, 0, 0.08].forEach((u, j) => out.push(sp(cx + nx * 0.016 + Math.cos(a) * u, 0.64 + (j === 1 ? 0.05 : 0), cz + nz * 0.016 - Math.sin(a) * u, 0.025, PAINTS[(k * 5 + j * 3) % 17])));
  }
  return out;
}

/**
 * 收银台（1.8 × 0.6，高 1.05；摆的时候转 -90 度，正面朝屋里，收银的站在靠右墙那一边）：白身木台面，正面一块赭红色的板；
 * 台上一台收银机（一块亮着的小屏朝客人）、一个笔筒、四支躺着的颜料管。
 */
const cashDesk = (): Part[] => [...counter(1.8, 0.6, 1.0, '#f4f1ea', WOOD), bx(0, 0.15, 0.301, 1.6, 0.6, 0.006, '#b5532c'), bx(0.45, 1.05, -0.1, 0.36, 0.22, 0.3, '#15171c'),
  bx(0.45, 1.13, 0.053, 0.26, 0.08, 0.006, '#9fd8ff', { glow: true }), cy(-0.55, 1.05, 0, 0.07, 0.16, '#8d6e63'), ...[-0.25, -0.15, -0.05, 0.05].map((x, i) => bx(x, 1.05, 0.12, 0.05, 0.03, 0.16, PAINTS[i * 5]))];

/**
 * shop/artsupply 画材 · 颜料：11 × 8 × 3.6，米白墙、旧木色的地。门在右墙 z = 2。
 * 后墙：左边一整面颜料墙，右边画框样品墙，右后角一盆绿植。左墙两摞靠着的画布。中间画笔架，左前一筐调色板。右边收银台（收银的站在台子和右墙之间）。
 * 右前方空着：玩家进门站的地方；左墙前半截空着：装扮摆大件的地方。
 * 上班的两个位置排在最前面：行当表是“店员、店老板”，所以先是收银台后面的店员（夜里留她），再是站在颜料墙边招呼画工的老板。
 */
export function artSupply(): Rm {
  const r = new Rm(11, 8, 3.6); r.own = true; r.wall = '#f3ede2'; r.floor = '#a8916f'; r.light = { amb: 1.15, point: 7, tint: '#fff3e0' };
  r.put('paint wall', paintWall(), -2.8, r.B + 0.225);
  frameSamples(r);
  r.put('Potted plant', plant(1.0), 4.9, -3.4);
  r.put('canvas pile', leanStack(CANVAS_TALL, CANVAS), r.L + 0.25, -2.6, P / 2).put('canvas pile', leanStack(CANVAS_WIDE, [CANVAS[1], CANVAS[0], CANVAS[2]]), r.L + 0.25, -1.2, P / 2);
  r.put('paintbrush rack', brushStand(), 0.8, -0.8).put('palette bin', paletteBasket(), -2.0, 0.6);
  r.put('checkout counter', cashDesk(), 4.0, -1.4, -P / 2);
  /* 人：店员在收银台后面，老板站在颜料墙右头招呼；三个拎篮子的画工面朝颜料墙挑颜料，一个在收银台前扫码付钱，一个在画笔架前挑笔，一个在画布堆前看画布 */
  r.who(4.85, -1.4, { staff: true, ry: -P / 2 }).who(-0.35, -3.05, { staff: true, ry: -P / 2 });
  r.who(-4.2, -3.05, { ry: P, hold: 'basket' }).who(-3.0, -3.05, { ry: P, hold: 'basket' }).who(-1.8, -3.05, { ry: P, hold: 'basket' });
  r.who(3.1, -1.4, { ry: P / 2, hold: 'phone' }).who(0.8, -0.05, { ry: P }).who(-4.55, -1.2, { ry: -P / 2 });
  /* 背景人：一个在翻调色板筐，一个仰头看画框样品 */
  r.ex(-2.0, 1.45, { ry: P }).ex(2.1, -3.05, { ry: P });
  return r;
}

// ── 画框批发 ──

/** 木线条架、锯台的铁件颜色 */
const IRON = '#4a4f57';
/** 木线条架四层横臂的高度 */
export const RACK_LEVELS = [0.25, 0.7, 1.15, 1.6];
/** 木线条架上每层前后三根木条的 z（在架子自己的坐标里） */
const RACK_ROWS = [-0.14, 0.02, 0.18];
/**
 * 木线条架（在自己的坐标里宽 4.0、深 0.56、高 2.0，背朝 -z 靠墙）：三根铁立柱，每根伸出四条横臂；每层横臂上搁着前后三根长木条（3.5–3.9 米，金、胡桃木、黑、白、银……），
 * 从正面看是一格格横着的色条。木条前后隔开，长短错开，颜色不一样的面不会贴在一起。
 */
function mouldingRack(): Part[] {
  const out: Part[] = [];
  for (const x of [-1.9, 0, 1.9]) { out.push(bx(x, 0, -0.25, 0.08, 2.0, 0.08, IRON)); for (const y of RACK_LEVELS) out.push(bx(x, y, 0.02, 0.06, 0.04, 0.5, IRON)); }
  RACK_LEVELS.forEach((y, i) => RACK_ROWS.forEach((z, j) => { const len = 3.5 + ((i + j * 2) % 4) * 0.12, off = (((i * 3 + j) % 3) - 1) * 0.05;
    out.push(bx(off, y + 0.04, z, len, 0.05, 0.07, FRAMES[(i * 3 + j) % FRAMES.length])); }));
  return out;
}

/** 锯片在锯台上的位置（锯台自己的坐标）、锯片转多快（弧度每秒） */
export const SAW_X = 0.2, SAW_Z = 0.03, SAW_SPIN = 14;
/**
 * 锯台（2.6 × 0.7，台面 0.9 高）：铁腿木面的长台，后沿一条靠山；台上一台切角锯：深灰底座，后面一根橙色立柱伸出一条横臂，臂上一个电机，臂下挂着黄色的护罩。
 * 护罩下面那片圆锯片单独做成会转的（frameShop 里的 move）：屋里的东西只会绕竖轴转，所以锯片是平放的。左边搁着一根待锯的木线条，右边两截锯好的。
 */
function sawBench(): Part[] {
  return [...table(2.6, 0.7, 0.9, '#9c8a70', IRON), bx(0, 0.9, -0.29, 2.4, 0.08, 0.05, '#b8bec6'), bx(SAW_X, 0.9, -0.02, 0.6, 0.04, 0.5, '#3a3d45'),
    bx(SAW_X, 0.94, -0.21, 0.1, 0.5, 0.1, '#e65100'), bx(SAW_X, 1.36, -0.03, 0.1, 0.08, 0.36, '#e65100'), cy(SAW_X, 1.2, SAW_Z, 0.025, 0.16, '#6b7078'),
    bx(SAW_X, 1.08, SAW_Z, 0.44, 0.12, 0.44, '#f2c200'), wheel(SAW_X + 0.12, 1.52, -0.05, 0.08, 0.2, '#3a3d45'),
    bx(-0.68, 0.9, 0.05, 1.1, 0.05, 0.07, FRAMES[0]), bx(0.85, 0.9, 0.08, 0.4, 0.05, 0.07, FRAMES[0]), bx(1.0, 0.9, -0.08, 0.4, 0.05, 0.07, FRAMES[2])];
}
/** 会转的圆锯片：一片银色的薄圆盘、一圈八个深色锯齿、中间一个黑轴心（在锯片自己的坐标里，盘心在原点） */
export const sawBlade = (): Part[] => [cy(0, 0, 0, 0.17, 0.012, '#d5d9de'), ...Array.from({ length: 8 }, (_, k): Part => { const a = (k * P) / 4; return bx(0.185 * Math.sin(a), 0, 0.185 * Math.cos(a), 0.05, 0.012, 0.03, '#6b7078', { ry: a }); }),
  cy(0, 0.012, 0, 0.04, 0.02, '#22252b')];

/** 空框墙（左墙）上的八个空框：[中心 z, 中心 y, 宽, 高, 框色在 FRAMES 里的第几个, 凸出多少] */
export const EMPTY_FRAMES: [number, number, number, number, number, number][] = [[-2.4, 2.4, 1.2, 1.5, 0, 0.05], [-2.4, 1.15, 0.8, 0.6, 1, 0.06], [-1.0, 2.6, 0.9, 1.1, 6, 0.06], [-1.0, 1.4, 1.1, 0.8, 2, 0.05],
  [0.4, 2.2, 1.0, 1.4, 0, 0.08], [1.6, 2.7, 0.8, 0.8, 3, 0.05], [1.6, 1.5, 0.9, 1.0, 6, 0.06], [2.8, 2.1, 1.1, 1.6, 0, 0.05]];
/** 空框墙：左墙上挂满大大小小的空框，每个框是四根框条，中间空着，看得见墙 */
function emptyFrameWall(r: Rm): void {
  const parts: Part[] = [], b = 0.08;
  for (const [z, y, w, h, k, t] of EMPTY_FRAMES) {
    const x = r.L + t / 2, c = FRAMES[k];
    parts.push({ g: 'box', p: [x, y + h / 2 - b / 2, z], s: [t, b, w], c }, { g: 'box', p: [x, y - h / 2 + b / 2, z], s: [t, b, w], c },
      { g: 'box', p: [x, y, z - w / 2 + b / 2], s: [t, h - 2 * b, b], c }, { g: 'box', p: [x, y, z + w / 2 - b / 2], s: [t, h - 2 * b, b], c });
  }
  r.items.push({ n: 'empty frame wall', layer: 'wall', parts });
}

/** 钉框台上那个钉了一半的框的颜色 */
export const NAIL_FRAME = FRAMES[6];
/**
 * 钉框台（1.6 × 1.0，台面 0.85 高）：木台面上平放着一个钉了一半的香槟金框（四根框条），两个黑色快速夹夹住对角；右头一台灰色的角码机（钉框角的机器），顶上一个红按钮。
 */
function nailTable(): Part[] {
  const y = 0.85, fw = 1.0, fd = 0.7, b = 0.08, x0 = -0.2, c = NAIL_FRAME;
  return [...table(1.6, 1.0, 0.85, '#b59a74', DARK),
    bx(x0, y, -fd / 2 + b / 2, fw, 0.04, b, c), bx(x0, y, fd / 2 - b / 2, fw, 0.04, b, c), bx(x0 - fw / 2 + b / 2, y, 0, b, 0.04, fd - 2 * b, c), bx(x0 + fw / 2 - b / 2, y, 0, b, 0.04, fd - 2 * b, c),
    bx(-0.66, y, -0.31, 0.12, 0.12, 0.16, '#22252b'), bx(0.26, y, 0.31, 0.12, 0.12, 0.16, '#22252b'),
    bx(0.58, y, -0.12, 0.3, 0.34, 0.4, '#6b7480'), bx(0.58, 1.19, -0.2, 0.14, 0.08, 0.14, '#3a3d45'), cy(0.66, 1.19, 0.0, 0.03, 0.03, '#e53935')];
}
/** 成品摞的五层框（从下往上一个比一个小）的颜色 */
export const STACK = [FRAMES[0], FRAMES[1], FRAMES[2], FRAMES[3], FRAMES[6]];
/** 一摞做好的框（平放，1.2 × 0.9 往上收）：五个框一个比一个小，最上面那个框里镶着一幅小画（白卡纸上一块色） */
function frameStack(): Part[] {
  const out: Part[] = [[1.2, 0.9], [1.1, 0.82], [1.0, 0.74], [0.9, 0.66], [0.8, 0.58]].map(([w, d], k) => bx(0, k * 0.07, 0, w, 0.07, d, STACK[k]));
  out.push(bx(0, 0.35, 0, 0.62, 0.006, 0.4, MAT), bx(-0.06, 0.356, 0.02, 0.36, 0.006, 0.22, ART[1]));
  return out;
}
/** 一排靠墙的成品（在自己的坐标里宽 1.3 以内，背朝 -z 靠墙）：四个镶好画的框一个挨一个往后靠着；每个是框加一幅画，画比框凸出一点 */
function leanFrames(): Part[] {
  const t = 0.04, s = Math.sin(-LEAN), c = Math.cos(LEAN), out: Part[] = [];
  ([[1.3, 1.1], [1.1, 0.95], [0.95, 0.8], [0.7, 0.6]] as [number, number][]).forEach(([w, h], k) => {
    const y = (h / 2) * c + (t / 2) * s + 0.004, z = -0.12 + k * 0.08;
    out.push({ g: 'box', p: [0, y, z], s: [w, h, t], c: STACK[k], rx: LEAN }, { g: 'box', p: [0, y + 0.012 * s, z + 0.012 * c], s: [w - 0.18, h - 0.18, t], c: ART[(k * 3 + 2) % ART.length], rx: LEAN });
  });
  return out;
}

/**
 * shop/frame 画框批发：12 × 8 × 3.8，米色墙、水泥灰的地。门在右墙 z = 2。
 * 后墙：左边木线条架，中间锯台（锯片在转，台前地上一片木屑），右边靠着一排镶好画的成品。左墙挂满空框。中间偏左是钉框台，旁边一张塑料凳；右边一摞做好的框。
 * 右前方空着：玩家进门站的地方。
 * 上班的两个位置排在最前面：行当表是“店员、店老板”，所以先是锯木条的师傅（夜里留他），再是在钉框台上钉框的老板。
 */
export function frameShop(): Rm {
  const r = new Rm(12, 8, 3.8); r.own = true; r.wall = '#ece3d3'; r.floor = '#9a9286'; r.light = { amb: 1.15, point: 7, tint: '#fff1dc' };
  r.put('moulding rack', mouldingRack(), -3.9, -3.71);
  const [bx0, bz0] = [0.6, -3.55];
  r.put('saw table', sawBench(), bx0, bz0).flat('sawdust', 0.7, -2.85, 1.6, 0.5, '#d9c29a');
  r.move(sawBlade(), [bx0 + SAW_X, 0.95, bz0 + SAW_Z], [bx0 + SAW_X, 0.95, bz0 + SAW_Z], 1, { spin: SAW_SPIN });
  r.put('finished frame stack', leanFrames(), 4.3, r.B + 0.25);
  emptyFrameWall(r);
  r.put('framing table', nailTable(), -2.6, -0.9).put('plastic stool', stool('#1e88e5'), -4.0, -0.9);
  r.put('finished frame stack', frameStack(), 2.4, -0.5);
  /* 人：师傅站在锯台前锯木条，老板站在钉框台后面钉框；一个客人在空框墙前挑框，一个在成品摞前挑，一个扛着框在屋里来回走，一个坐在塑料凳上看老板钉框 */
  r.who(0.6, -2.75, { staff: true, ry: P }).who(-2.6, -1.85, { staff: true, ry: 0 });
  r.who(-5.15, -1.0, { ry: -P / 2 }).who(2.4, 0.4, { ry: P }).who(3.8, 1.3, { ry: -P / 2, hold: 'box', walk: [-0.6, 1.3, P / 2] }).sit(-4.0, -0.9, P / 2);
  /* 背景人：一个在空框墙前比画大小，一个在靠墙的成品前看画 */
  r.ex(-5.0, 1.2, { ry: -P / 2 }).ex(4.3, -3.0, { ry: P });
  return r;
}

// ── 油画速递 · 打包 ──

/** 胶合板、木条的颜色（木箱、秤上的画箱） */
export const PLY = '#c49a64', SLAT = '#8d6e4a';
/** 画筒的三种颜色（牛皮纸、白、灰）和深色的筒盖 */
export const TUBES = ['#c9a36b', '#ece7dc', '#9aa0a8'], TUBE_CAP = '#3a3d45';
/** 卷画台上那幅画：天、海、远处的山、太阳、两条船（只有色块） */
export const SKY = '#9fd3f0', SEA = '#2f6db0', ROLL = '#e8dcc4';
/**
 * 卷画台（3.2 × 1.2，台面 0.85 高）：一张长木台铺着一层白纸；台上一幅大油画摊开着（天、海、山、太阳、两条船），右半截已经卷成一个筒；
 * 台角一卷牛皮纸、一把黄色美工刀。
 */
function rollTable(): Part[] {
  const y = 0.85, p0 = y + 0.006;
  return [...table(3.2, 1.2, 0.85, '#c9b08a', DARK), bx(0.025, y, 0, 2.95, 0.006, 1.1, '#f4f1e8'),
    bx(-0.35, p0, 0, 1.8, 0.01, 0.9, SKY), bx(-0.35, p0 + 0.01, 0.215, 1.76, 0.006, 0.43, SEA), bx(0.15, p0 + 0.01, -0.25, 0.6, 0.006, 0.3, '#5b8f4a'),
    cy(-0.8, p0 + 0.01, -0.2, 0.1, 0.008, '#ffcc33'), bx(-0.2, p0 + 0.016, 0.2, 0.18, 0.006, 0.06, '#c62828'), bx(0.15, p0 + 0.016, 0.28, 0.14, 0.006, 0.05, '#fafafa'),
    { g: 'cyl', p: [0.68, p0 + 0.11, 0], s: [0.11, 0.92, 0.11], c: ROLL, rx: P / 2 }, { g: 'cyl', p: [1.25, p0 + 0.08, 0.3], s: [0.08, 0.5, 0.08], c: '#c9a36b', rx: P / 2 },
    bx(1.2, p0, -0.35, 0.18, 0.02, 0.04, '#f2c200')];
}
/** 画筒堆（在自己的坐标里宽 0.62、长约 1.7）：两块木垫上躺着六根长纸筒（下三、中二、上一），两头是深色的筒盖；卷好的画装进去寄 */
function tubePile(): Part[] {
  const r = 0.09, out: Part[] = [bx(0, 0, -0.55, 0.62, 0.05, 0.1, DARK), bx(0, 0, 0.55, 0.62, 0.05, 0.1, DARK)];
  ([[-0.2, 0], [0, 0], [0.2, 0], [-0.1, 1], [0.1, 1], [0, 2]] as [number, number][]).forEach(([x, k], i) => {
    const y = 0.05 + r + k * r * Math.sqrt(3), len = 1.55 + (i % 3) * 0.05;
    out.push({ g: 'cyl', p: [x, y, 0], s: [r, len, r], c: TUBES[i % 3], rx: P / 2 }, { g: 'cyl', p: [x, y, len / 2 + 0.01], s: [r + 0.006, 0.02, r + 0.006], c: TUBE_CAP, rx: P / 2 },
      { g: 'cyl', p: [x, y, -len / 2 - 0.01], s: [r + 0.006, 0.02, r + 0.006], c: TUBE_CAP, rx: P / 2 });
  });
  return out;
}
/** 寄画的木箱（宽 w、厚 d、高 h，正面朝 +z）：胶合板箱身，正面三条横木条和一条斜撑（防压） */
function crate(w: number, d: number, h: number): Part[] {
  return [bx(0, 0, 0, w, h, d, PLY), bx(0, 0.08, d / 2 + 0.01, w - 0.06, 0.1, 0.02, SLAT), bx(0, h / 2 - 0.05, d / 2 + 0.01, w - 0.06, 0.1, 0.02, SLAT), bx(0, h - 0.18, d / 2 + 0.01, w - 0.06, 0.1, 0.02, SLAT),
    { g: 'box', p: [0, h / 2, d / 2 + 0.012], s: [0.08, Math.hypot(w - 0.2, h - 0.3), 0.016], c: SLAT, rz: Math.atan2(w - 0.2, h - 0.3) }];
}
/** 寄件柜台（2.4 × 0.7，高 1.05）：白身咖啡色台面，客人那一面一块咖啡色的板；台上一台面单打印机（吐着一张白单）、一台朝店员的显示器、一卷封箱胶带 */
const shipDesk = (): Part[] => [...counter(2.4, 0.7, 1.0, '#f4f4f1', '#6d4c41'), bx(0, 0.12, 0.351, 2.2, 0.6, 0.006, '#6d4c41'), bx(-0.6, 1.05, -0.05, 0.3, 0.16, 0.3, '#e9edf0'),
  bx(-0.6, 1.21, 0.0, 0.2, 0.02, 0.12, '#fafafa'), ...at(lift(monitor('#9fd8ff'), 1.05), 0.5, -0.1, P), cy(0.0, 1.05, 0.1, 0.09, 0.07, '#c9a36b')];
/** 地上的电子秤（0.6 × 0.6）：贴地的灰色秤台，上面压着一个扁扁的画箱；后面一根细杆撑着一个亮红读数的秤头 */
const floorScale = (): Part[] => [bx(0, 0, 0, 0.6, 0.08, 0.6, '#9aa0a8'), bx(0, 0.08, 0.02, 0.5, 0.12, 0.42, PLY), cy(0, 0.08, -0.27, 0.02, 0.85, '#6b7078'), bx(0, 0.93, -0.27, 0.26, 0.16, 0.08, '#22252b'),
  bx(0, 0.98, -0.227, 0.18, 0.06, 0.006, '#ff5a4d', { glow: true })];
/** 气泡膜的颜色 */
export const BUBBLE = '#d6ecf5';
/** 打包台（1.6 × 0.8，台面 0.85 高）：台上一大卷横躺的气泡膜、两卷封箱胶带、一把红色胶带枪、两张压扁的纸箱 */
const packTable = (): Part[] => [...table(1.6, 0.8, 0.85, '#d7c19a', '#6b7078'), wheel(-0.35, 1.07, -0.12, 0.22, 0.8, BUBBLE), cy(0.35, 0.85, 0.15, 0.08, 0.06, '#c9a36b'), cy(0.55, 0.85, 0.15, 0.08, 0.06, '#c9a36b'),
  bx(0.45, 0.85, -0.18, 0.5, 0.06, 0.36, '#c9a36b'), bx(0.47, 0.91, -0.17, 0.44, 0.03, 0.32, '#b98f62'), bx(0.2, 0.85, 0.28, 0.1, 0.12, 0.16, '#c62828')];
/** 笼车（0.9 × 0.7，高 1.44）：铁底板、四根立柱、四个小轮，里面竖着三件包好的画（牛皮纸、气泡膜、牛皮纸） */
const cageCart = (): Part[] => [bx(0, 0.14, 0, 0.9, 0.05, 0.7, '#8a9099'), ...[[-1, -1], [1, -1], [-1, 1], [1, 1]].flatMap(([i, k]) => [bx(i * 0.43, 0.14, k * 0.33, 0.04, 1.3, 0.04, '#8a9099'), cy(i * 0.38, 0, k * 0.28, 0.06, 0.14, '#22252b')]),
  bx(-0.2, 0.19, 0, 0.1, 0.9, 0.6, '#c9a36b'), bx(0, 0.19, 0, 0.1, 0.8, 0.55, BUBBLE), bx(0.2, 0.19, 0, 0.1, 1.0, 0.6, '#b98f62')];

/**
 * depot/art 油画速递 · 打包：12 × 8 × 3.6，暖白墙、灰褐的地。门在右墙 z = 2。
 * 后墙：左边三个木箱，中间一堆纸箱，右边寄件柜台（店员站在柜台和后墙之间），柜台左前一台地秤。左墙躺着一堆画筒。中间卷画台，右边打包台，前面一辆笼车。
 * 右前方空着：玩家进门站的地方。
 * 上班的两个位置排在最前面：行当表是“驿站店员、分拣员”，所以先是寄件柜台后面的店员（夜里留她），再是在卷画台后面卷画的打包师傅。
 */
export function paintShipping(): Rm {
  const r = new Rm(12, 8, 3.6); r.own = true; r.wall = '#efe9de'; r.floor = '#a9a297'; r.light = { amb: 1.15, point: 7, tint: '#fff5e6' };
  r.put('wooden crate', crate(1.4, 0.3, 1.3), -4.8, r.B + 0.17).put('wooden crate', crate(1.2, 0.3, 1.0), -3.2, r.B + 0.17).put('wooden crate', crate(1.0, 0.5, 0.55), -1.6, r.B + 0.27);
  r.put('cardboard box pile', cartons(), 0.3, -3.65).put('shipping counter', shipDesk(), 3.4, -2.8).put('digital scale', floorScale(), 1.6, -2.4);
  r.put('art tube pile', tubePile(), r.L + 0.36, -1.0).put('painting rolling table', rollTable(), -1.6, -0.5);
  r.put('packing table', packTable(), 4.4, -0.3).put('roll cage', cageCart(), 0.4, 1.6);
  /* 人：店员在寄件柜台后面，打包师傅站在卷画台后面卷画；两个抱着画的画工在柜台前排着，一个抱着画站在卷画台前等，快递员戴蓝帽、抱着一件守在笼车边 */
  r.who(3.4, -3.6, { staff: true, ry: 0 }).who(-1.6, -1.55, { staff: true, ry: 0 });
  r.who(2.8, -1.95, { ry: P, hold: 'box' }).who(4.0, -1.95, { ry: P, hold: 'box' }).who(-1.0, 0.6, { ry: P, hold: 'box' }).who(1.3, 1.6, { ry: -P / 2, hold: 'box', hat: 'cap:#1e88e5' });
  /* 背景人：一个在打包台前缠气泡膜，一个在画筒堆前挑画筒 */
  r.ex(4.4, 0.6, { ry: P }).ex(-4.9, -1.0, { ry: -P / 2 });
  return r;
}

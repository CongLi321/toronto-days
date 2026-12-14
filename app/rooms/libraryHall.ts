// 图书馆 · 音乐厅这个地标的两间屋子（spec-match.md 3.2 的最后两行、4.2 的 M6）。原来一到这儿是 5 个书架的小阅览室，屋里叫“图书馆 · 书吧”，卡上卖的音乐会没有地方听。
// library/grand「图书馆」是一到就在的那间：后墙一整面波浪形的玻璃墙，左边三排背靠背的高书架，中间三张阅览长桌，右后三级宽木台阶，后面高处一条二层回廊，左前服务台、自助借还机、还书车。
// cinema/concert「音乐厅」是“这栋楼里还有”的那间：后部一个大舞台（三角钢琴、谱架、定音鼓、指挥台都拼在舞台这一件里），后墙一整面管风琴，前面五排一排比一排高的观众席，两边墙上高处各一排包厢。
// 音乐厅挂在 cinema 这一种下面（店员是影院检票员，背景声由 SOUND_V 换成音乐），不新加种类：加一种，行当表变长，全城每家店的店员都会换人（spec-match 3.0 末尾）。
// 屋里不放带字的东西，颜色和形状说明是什么地方。纯数据，只引 roomKit。规矩由 app/libraryHall.test.ts 查，接线以后 venues.test.ts 也查。
import { P, Rm, at, benchBack, bx, chair, counter, cy, el, kiosk, lift, monitor, plant, shelf, sp, table, type Part } from '../roomKit';

const r2 = (n: number): number => Math.round(n * 100) / 100;
/** 两点之间的朝向：站在 (x, z) 的人面朝 (tx, tz) */
const face = (x: number, z: number, tx: number, tz: number): number => Math.round(Math.atan2(tx - x, tz - z) * 1000) / 1000;
const BOOKS = ['#c62828', '#1565c0', '#2e7d32', '#f9a825', '#6a1b9a', '#00838f', '#5d4037', '#ef6c00'];

// ── 图书馆 ──

/** 波浪玻璃墙：8 块竖板的中心 x（每块宽 1.95，隔 2.05 一块，铺满后墙），厚度一前一后错开，像一道波浪 */
export const WAVE_X = [-7.175, -5.125, -3.075, -1.025, 1.025, 3.075, 5.125, 7.175];
export const WAVE_T = [0.04, 0.07];
/** 竖板之间的白色竖框（两头各多一根） */
const MULLION_X = [-8.2, -6.15, -4.1, -2.05, 0, 2.05, 4.1, 6.15, 8.2];
/** 三排背靠背的高书架：每排的中心 x。书架顺着 z 摆（从镜头看过去是一条条书架之间的过道），中心 z、长、高 */
export const STACK_X = [-7.6, -6.0, -4.4];
export const STACK_Z = -2.4, STACK_LEN = 2.4, STACK_H = 3.2;
/** 三张阅览长桌的中心：后面并排两张，前面中间一张 */
export const TABLES: [number, number][] = [[-1.8, -2.0], [1.6, -2.0], [-0.1, 1.4]];
/** 三级台阶：每一级前沿的 z 和这一级的高，从前往后一级比一级高；最后一级后面离后墙留 0.15 米 */
export const STEPS: [number, number][] = [[-2.85, 0.45], [-3.6, 0.9], [-4.35, 1.35]];
const STEP_X0 = 4.2, STEP_X1 = 8.5, STEP_BACK = -5.1;
/** 二层回廊：楼板面多高，占后墙前面哪一段（左边一大段；右后台阶那一段敞着，玻璃墙从地一直看到顶） */
export const GALLERY_Y = 3.6;
const GX0 = -8.5, GX1 = 2.6, GZ0 = -5.1, GZ1 = -3.7;

/** 阅览长桌（在自己的坐标里 3 × 1，高 0.74）：两边各三把椅子，桌子中线上两盏绿罩台灯，四本摊开的书 */
function readingTable(): Part[] {
  const out: Part[] = [...table(3.0, 1.0, 0.74, '#b08a5e', '#5d4a3a')];
  for (const x of [-1, 0, 1]) out.push(...at(chair('#5b6f8a'), x, -0.75), ...at(chair('#5b6f8a'), x, 0.75, P));
  for (const x of [-0.5, 0.5]) out.push(cy(x, 0.74, 0, 0.07, 0.02, '#b08d57'), cy(x, 0.76, 0, 0.012, 0.28, '#b08d57'), cy(x, 1.0, 0, 0.13, 0.08, '#1f6b3a'), sp(x, 0.99, 0, 0.05, '#fff1c4', { glow: true }));
  for (const [x, z] of [[-1, -0.27], [1, -0.27], [0, 0.27], [-1, 0.27]]) out.push(bx(x, 0.74, z, 0.26, 0.02, 0.2, '#f4f1e8'));
  return out;
}
/**
 * 台阶阅读区：三级宽木台阶靠着右墙，一级比一级高；每级上一两块彩色坐垫，两本放下的书。
 * 三块木头一样颜色：三级的侧面在同一个平面上，颜色一样才不闪。
 */
function readingSteps(): Part[] {
  const wood = '#b98a5a', cx = (STEP_X0 + STEP_X1) / 2, w = STEP_X1 - STEP_X0;
  const out: Part[] = STEPS.map(([front, h], k) => { const rear = k < STEPS.length - 1 ? STEPS[k + 1][0] : STEP_BACK; return bx(cx, 0, (front + rear) / 2, w, h, front - rear, wood); });
  for (const [x, k, c] of [[5.0, 0, '#5b8fd0'], [7.4, 0, '#d0735b'], [6.3, 1, '#5bb08a'], [5.0, 2, '#e0b04a']] as [number, number, string][]) { const [front, h] = STEPS[k]; out.push(bx(x, h, r2(front - 0.3), 0.9, 0.05, 0.5, c)); }
  out.push(bx(7.9, 0.9, -3.95, 0.24, 0.07, 0.18, '#c62828'), bx(6.2, 1.35, -4.7, 0.24, 0.07, 0.18, '#1565c0'));
  return out;
}
/** 还书车（在自己的坐标里 0.5 × 0.9）：两层板、两头的挡板，上层一排还回来的书 */
const bookCart = (): Part[] => [bx(0, 0.2, 0, 0.5, 0.05, 0.9, '#9aa0a8'), bx(0, 0.62, 0, 0.5, 0.05, 0.9, '#9aa0a8'), ...[-1, 1].map((k) => bx(0, 0, k * 0.42, 0.5, 0.95, 0.04, '#9aa0a8')),
  ...[0, 1, 2, 3].map((k) => bx(0, 0.67, -0.3 + k * 0.2, 0.36, 0.26, 0.14, BOOKS[k + 2]))];

/** library/grand：17 × 10.5 × 7 米。门在右墙 z = 3.25；右前角留空，给玩家站和装扮的摆设 */
export function grandLibrary(): Rm {
  const r = new Rm(17, 10.5, 7); r.own = true; r.lamp = false; r.wall = '#f1ece3'; r.floor = '#c9a97f'; r.light = { amb: 1.15, point: 7, tint: '#fff4e2' };
  /* 后墙：8 块 5.5 米高的玻璃竖板（窗外的天），厚 0.04、0.07 一前一后；白色竖框，上下各一道横框 */
  r.items.push({ n: 'wavy glass wall', layer: 'wall', parts: WAVE_X.map((x, i): Part => { const t = WAVE_T[i % 2]; return { g: 'box', p: [x, 3.15, r.B + t / 2], s: [1.95, 5.5, t], c: '@sky', glow: true }; }) });
  const white = '#f4f4f1';
  r.items.push({ n: 'glass mullion', layer: 'wall', parts: [...MULLION_X.map((x): Part => ({ g: 'box', p: [x, 3.125, r.B + 0.045], s: [0.1, 5.75, 0.09], c: white })),
    { g: 'box', p: [0, 6.06, r.B + 0.045], s: [16.6, 0.12, 0.09], c: white }, { g: 'box', p: [0, 0.325, r.B + 0.045], s: [16.6, 0.15, 0.09], c: white }] });
  /* 左墙：服务台后面一块借阅指引（深色底板上三条颜色，不写字） */
  r.items.push({ n: 'borrowing guide', layer: 'wall', parts: [{ g: 'box', p: [r.L + 0.025, 2.6, 2.6], s: [0.05, 1.2, 2.4], c: '#2f4a44' },
    ...([[2.95, '#f2c94c'], [2.6, '#9fd8ff'], [2.25, '#c8f7d8']] as [number, string][]).map(([y, c]): Part => ({ g: 'box', p: [r.L + 0.04, y, 2.6], s: [0.08, 0.12, 1.9], c }))] });
  /* 左边：三排背靠背的高书架，每排两面（一面朝左、一面朝右），朝镜头的那一头立一块深绿的端板 */
  for (const c of STACK_X) {
    r.put('bookshelf', shelf(STACK_LEN, STACK_H, 0.45, '#7a5a3c', BOOKS, 6), c - 0.225, STACK_Z, -P / 2).put('bookshelf', shelf(STACK_LEN, STACK_H, 0.45, '#7a5a3c', BOOKS, 6), c + 0.225, STACK_Z, P / 2);
    r.put('bookshelf end panel', [bx(0, 0, 0, 0.9, 3.3, 0.04, '#2e5d4b'), bx(0, 2.6, 0.025, 0.6, 0.3, 0.01, '#f1ece3')], c, r2(STACK_Z + STACK_LEN / 2 + 0.02));
  }
  /* 中间：三张阅览长桌；右后：三级台阶；左前：服务台、两台自助借还机、还书车，墙角一盆绿植（右前角离门太近，留空） */
  for (const [x, z] of TABLES) r.put('long reading table', readingTable(), x, z);
  r.put('reading steps', readingSteps());
  r.put('service desk', [...counter(2.6, 0.75, 1.05, '#8a6442', '#f1ece3'), ...at(lift(monitor('#9fd8ff'), 1.1), -0.6, -0.1, P), ...at(lift(monitor('#c8f7d8'), 1.1), 0.6, -0.1, P),
    bx(0, 1.1, 0.15, 0.36, 0.14, 0.26, '#c62828'), bx(0.02, 1.24, 0.15, 0.3, 0.1, 0.22, '#1565c0')], -6.0, 2.6);
  r.put('self-checkout kiosk', kiosk('#2e7d32'), -3.9, 3.2).put('self-checkout kiosk', kiosk('#2e7d32'), -3.1, 3.2).put('book return cart', bookCart(), -1.9, 4.2, P / 2).put('Potted plant', plant(1.1), -7.9, 4.6);
  /* 高处：二层回廊（楼板、一道玻璃栏板和扶手，右头也封上）；三张桌子上方各一盏长条吊灯 */
  const gx = (GX0 + GX1) / 2, gz = (GZ0 + GZ1) / 2, glass = '#cfe8f5', rail = '#8a9099';
  r.ceil('upper gallery', [bx(gx, GALLERY_Y - 0.18, gz, GX1 - GX0, 0.18, GZ1 - GZ0, '#e9e4da'),
    bx((GX0 + 2.58) / 2, GALLERY_Y, -3.75, 2.58 - GX0, 0.9, 0.02, glass), bx((GX0 + 2.59) / 2, GALLERY_Y + 0.9, -3.75, 2.59 - GX0, 0.05, 0.06, rail),
    bx(2.56, GALLERY_Y, -4.42, 0.02, 0.9, 1.32, glass), bx(2.56, GALLERY_Y + 0.9, -4.42, 0.06, 0.05, 1.34, rail)]);
  for (const [x, z] of TABLES) r.ceil('pendant light', [bx(x, 5.2, z, 2.8, 0.06, 0.22, '#fff3d6', { glow: true }), cy(x - 1.2, 5.26, z, 0.008, 1.74, '#6b7078'), cy(x + 1.2, 5.26, z, 0.008, 1.74, '#6b7078')]);
  /* 人：上班的两位排在最前面（行当表：管理员、店员），都在服务台后面面朝镜头 */
  r.who(-6.7, 1.85, { staff: true, ry: 0 }).who(-5.3, 1.85, { staff: true, ry: 0 });
  /* 客人：前面那张桌子坐着看书的、在第二三排书架之间找书的、在借还机前的、坐在台阶上的、仰头拍玻璃墙的、在服务台借书的 */
  r.sit(-1.1, 2.15, P).who(-5.2, -2.0, { ry: -P / 2 }).who(-3.9, 3.85, { ry: P }).sit(5.2, -3.05, 0).who(2.6, -4.6, { ry: P, hold: 'phone' }).who(-6.0, 3.45, { ry: P, hold: 'bag' });
  /* 背景人：回廊上一个往下看的，第一二排书架之间来回找书的，台阶上三个看书的，阅览桌坐满大半 */
  r.ex(-1.0, -4.4, { y: GALLERY_Y, on: true, ry: 0 }).ex(-6.8, -3.3, { walk: [-6.8, -1.5] });
  r.exs(7.4, -3.05, 0).exs(6.3, -3.8, 0, { y: 0.45 }).exs(5.0, -4.55, 0, { y: 0.9 });
  for (const [x, z, ry] of [[-2.8, -2.75, 0], [-1.8, -2.75, 0], [-0.8, -2.75, 0], [-2.8, -1.25, P], [-0.8, -1.25, P], [0.6, -2.75, 0], [2.6, -2.75, 0], [0.6, -1.25, P], [1.6, -1.25, P], [2.6, -1.25, P],
    [-1.1, 0.65, 0], [0.9, 0.65, 0], [0.9, 2.15, P]]) r.exs(x, z, ry);
  return r;
}

// ── 音乐厅 ──

/** 舞台：前沿 z、多高。舞台从后墙一直伸到这里，宽 13.6 */
export const STAGE_FRONT = -1.85, STAGE_H = 0.6;
/** 五排观众席：每排的中心 z（离舞台最近的是第 0 排），每往后一排垫高多少；一排 12 个座的中心 x */
export const ROW_Z = [-0.7, 0.4, 1.5, 2.6, 3.7], ROW_RISE = 0.15;
export const SEAT_X = [-4.95, -4.05, -3.15, -2.25, -1.35, -0.45, 0.45, 1.35, 2.25, 3.15, 4.05, 4.95];
/** 指挥站在指挥台上；五位弦乐围成半圈朝着他（后面正中那位拉大提琴）；钢琴在舞台左边，定音鼓在右后 */
export const CONDUCTOR: [number, number] = [0, -2.35];
export const STRINGS: [number, number][] = [[-1.47, -3.2], [-0.72, -3.89], [0.72, -3.89], [1.47, -3.2], [0, -4.75]];
const PIANIST: [number, number] = [-6.15, -3.3], DRUMMER: [number, number] = [4.65, -4.85];
const rowY = (k: number): number => r2(k * ROW_RISE);

/** 谱架（在自己的坐标里，谱面朝 +z，谱面上一张白色的乐谱） */
const musicStand = (): Part[] => [cy(0, 0, 0, 0.14, 0.02, '#1b1b1b'), cy(0, 0.02, 0, 0.012, 1.0, '#1b1b1b'), { g: 'box', p: [0, 1.12, 0], s: [0.48, 0.34, 0.02], c: '#1b1b1b', rx: -0.35 },
  { g: 'box', p: [0, 1.12, 0.015], s: [0.4, 0.28, 0.005], c: '#f4f1e8', rx: -0.35 }];
/**
 * 舞台这一件（世界坐标，摆在原点）：0.6 米高的台子、前沿一道暖光灯带；台上的三角钢琴和琴凳、五把椅子和谱架、四把小提琴一把大提琴、两只定音鼓和鼓凳、指挥台和指挥的谱架。
 * 都拼在一件里：家具不许压着家具，乐手坐的椅子要是单独算一件，就和舞台“插在一起”了。
 */
function stageParts(): Part[] {
  const black = '#141414', out: Part[] = [bx(0, 0, r2((-5.25 + STAGE_FRONT) / 2), 13.6, STAGE_H, r2(STAGE_FRONT + 5.25), '#5a3a26'), bx(0, 0.44, -1.835, 13.4, 0.05, 0.03, '#ffd27a', { glow: true })];
  /* 三角钢琴：琴身顺着 x，键盘在左头，琴盖朝后支起来；琴凳在键盘前面 */
  out.push(bx(-4.55, 1.28, -3.3, 1.9, 0.3, 1.3, black), el(-3.6, 1.43, -3.3, 0.35, 0.15, 0.62, black), { g: 'box', p: [-4.5, 2.0, -3.62], s: [1.8, 0.03, 1.25], c: black, rx: 0.75 },
    cy(-5.3, 0.6, -3.8, 0.05, 0.68, black), cy(-5.3, 0.6, -2.8, 0.05, 0.68, black), cy(-3.8, 0.6, -3.3, 0.05, 0.68, black),
    bx(-5.6, 1.22, -3.3, 0.22, 0.06, 1.2, '#f4f4f1'), bx(-5.58, 1.28, -3.3, 0.12, 0.02, 1.1, black), bx(PIANIST[0], 0.6, PIANIST[1], 0.36, 0.48, 0.7, '#1b1b1b'));
  /* 弦乐：每人一把椅子，面朝指挥；谱架在他前面 0.55 米，谱面朝着他。前四位肩上一把小提琴，后面正中那位腿前一把大提琴 */
  STRINGS.forEach(([x, z], k) => {
    const ry = face(x, z, CONDUCTOR[0], CONDUCTOR[1]), s = Math.sin(ry), c = Math.cos(ry);
    out.push(...lift(at(chair('#2b2b2b', '#2b2b2b'), x, z, ry), STAGE_H), ...lift(at(musicStand(), r2(x + 0.55 * s), r2(z + 0.55 * c), ry + P), STAGE_H));
    if (k < 4) out.push(el(r2(x + 0.12 * s), 1.66, r2(z + 0.12 * c), 0.07, 0.04, 0.07, '#9b5a2a'));
    else out.push(el(x, 1.05, r2(z + 0.32), 0.2, 0.3, 0.1, '#7b3f1e'), cy(x, 1.3, r2(z + 0.3), 0.02, 0.55, '#3b2414'));
  });
  /* 定音鼓：铜色的鼓身、白色的鼓面，鼓手坐在后面的高凳上 */
  for (const x of [4.2, 5.1]) out.push(cy(x, 0.6, -4.3, 0.12, 0.12, '#2b2b2b'), cy(x, 0.72, -4.3, 0.33, 0.5, '#b87333'), cy(x, 1.22, -4.3, 0.345, 0.025, '#f1ece0'));
  out.push(cy(DRUMMER[0], 0.6, DRUMMER[1], 0.18, 0.5, '#1b1b1b'));
  /* 指挥台：舞台前沿中间一块矮台子，指挥的谱架在他和乐团之间 */
  out.push(bx(CONDUCTOR[0], STAGE_H, CONDUCTOR[1], 0.8, 0.2, 0.8, '#2b1d14'), ...lift(at(musicStand(), CONDUCTOR[0], r2(CONDUCTOR[1] - 0.6), 0), STAGE_H));
  return out;
}
/** 一排观众席（在自己的坐标里，座位朝 -z 对着舞台）：后面几排垫着台阶；12 个座，每个座一块坐垫、一块椅背，座和座之间一道扶手 */
function audienceRow(k: number): Part[] {
  const h = rowY(k), out: Part[] = k ? [bx(0, 0, 0, 10.8, h, 1.1, '#3a2a22')] : [];
  for (const x of SEAT_X) out.push(bx(x, h + 0.24, 0, 0.62, 0.16, 0.55, '#8d1c2c'), bx(x, h + 0.4, 0.26, 0.62, 0.62, 0.1, '#6e1420'), bx(r2(x - 0.36), h + 0.24, 0.02, 0.07, 0.36, 0.5, '#2a1a14'));
  out.push(bx(r2(SEAT_X[SEAT_X.length - 1] + 0.36), h + 0.24, 0.02, 0.07, 0.36, 0.5, '#2a1a14'));
  return out;
}
/** 一排包厢（s = -1 左墙、1 右墙）：挑出墙 1.3 米的楼板，前面一道栏板和金色扶手，两道隔板分成三间，栏板外面三盏小灯 */
function balcony(s: 1 | -1): Part[] {
  const x = (v: number) => s * v;
  return [bx(x(7.85), 3.0, 0.6, 1.3, 0.2, 7.6, '#6b4430'), bx(x(7.21), 3.15, 0.6, 0.06, 0.9, 7.64, '#8a5a36'), bx(x(7.21), 4.05, 0.6, 0.1, 0.05, 7.7, '#d4af37'),
    ...[-0.7, 1.9].map((z) => bx(x(7.86), 3.2, z, 1.24, 0.8, 0.05, '#5a3626')), ...[-2.0, 0.6, 3.2].map((z) => sp(x(7.15), 3.6, z, 0.06, '#ffe2a8', { glow: true }))];
}
/** 大吊灯：一根吊杆、一圈金色的灯盘，两圈亮着的灯球，最下面一颗大的 */
function chandelier(x: number, z: number): Part[] {
  const ring = (n: number, rad: number, y: number, rr: number, turn: number): Part[] => Array.from({ length: n }, (_, k) => { const a = (k * 2 * P) / n + turn; return sp(r2(x + rad * Math.cos(a)), y, r2(z + rad * Math.sin(a)), rr, '#fff1c4', { glow: true }); });
  return [cy(x, 6.1, z, 0.03, 0.9, '#c9a04a'), cy(x, 5.85, z, 0.55, 0.12, '#c9a04a'), ...ring(10, 0.75, 5.72, 0.1, 0), ...ring(6, 0.42, 5.5, 0.08, 0.3), sp(x, 5.35, z, 0.16, '#ffe9a8', { glow: true })];
}
/** 侧墙下半截的木格栅：一块浅木板，上面一条条深色的竖条（竖条比木板矮一点、厚一点，顶面和正面都不和木板贴在一起） */
function slats(r: Rm, s: 1 | -1, z0: number, z1: number): void {
  const wx = (t: number) => s * (r.R - t / 2), parts: Part[] = [{ g: 'box', p: [wx(0.05), 1.5, r2((z0 + z1) / 2)], s: [0.05, 2.4, r2(z1 - z0)], c: '#c08a5a' }];
  for (let z = z0 + 0.4; z < z1 - 0.2; z += 0.8) parts.push({ g: 'box', p: [wx(0.08), 1.5, r2(z)], s: [0.08, 2.3, 0.08], c: '#7a4a2a' });
  r.items.push({ n: 'wood slat panel', layer: 'wall', parts });
}

/** cinema/concert：17 × 10.5 × 7 米，暖木色的墙、深色的地。门在右墙 z = 3.25（包厢在门上方 3 米以上） */
export function concertHall(): Rm {
  const r = new Rm(17, 10.5, 7); r.own = true; r.lamp = false; r.wall = '#a8754a'; r.floor = '#3b2b25'; r.light = { amb: 0.95, point: 6, tint: '#ffe0b8' };
  /* 后墙：管风琴。深色的背板和一道底座，上面 41 根银色的管子，两头和正中最高（6.2 米），中间两段低下去（3.8 米） */
  const pipes: Part[] = [{ g: 'box', p: [0, 4.4, r.B + 0.02], s: [12.4, 3.8, 0.04], c: '#4a2e1c' }, { g: 'box', p: [0, 2.45, r.B + 0.06], s: [12.8, 0.3, 0.12], c: '#3a2416' }];
  for (let i = 0; i <= 40; i++) { const top = r2(6.2 - 2.4 * Math.abs(Math.sin((P * i) / 20))); pipes.push(cy(r2(-5.6 + i * 0.28), 2.6, r.B + 0.19, 0.065, r2(top - 2.6), '#cfd6dc')); }
  r.items.push({ n: 'pipe organ', layer: 'wall', parts: pipes });
  slats(r, -1, -1.4, 3.8); slats(r, 1, -1.4, 2.0);
  /* 后部：舞台（乐手的椅子、钢琴、定音鼓都在这一件里）；前面：五排观众席 */
  r.put('stage', stageParts());
  ROW_Z.forEach((z, k) => r.put('audience seating', audienceRow(k), 0, z));
  /* 左边过道靠墙一条长椅（来早了、中场歇脚的人坐）：屋里能做的事认“长椅”，玩家进来能坐一会儿 */
  r.put('seating bench', benchBack(2.0, '#7a4a2a'), -8.05, 2.8, P / 2);
  /* 高处：两边墙上的包厢，两盏大吊灯，舞台前沿上方一排舞台灯 */
  r.ceil('box seats', balcony(-1)).ceil('box seats', balcony(1)).ceil('pendant light', chandelier(-3.4, 1.2)).ceil('pendant light', chandelier(3.4, 1.2));
  r.ceil('stage lights', [bx(0, 6.3, -1.5, 13.0, 0.12, 0.12, '#2b2b2b'), ...[-5.4, -3.6, -1.8, 0, 1.8, 3.6, 5.4].flatMap((x) => [cy(x, 5.95, -1.5, 0.11, 0.35, '#1b1b1b'), sp(x, 5.95, -1.5, 0.08, '#fff3c4', { glow: true })])]);
  /* 人：上班的两位（行当表：影院检票员、卖品部店员）站在两边的过道，面朝场内 */
  r.who(7.1, 0.2, { staff: true, ry: -P / 2 }).who(-7.1, 0.2, { staff: true, ry: P / 2 });
  /* 客人：后两排坐着的三位，右边过道上一个拍管风琴的，最后面一个刚进场找座的 */
  r.sit(SEAT_X[2], ROW_Z[3], P, { y: rowY(3) }).sit(SEAT_X[9], ROW_Z[3], P, { y: rowY(3) }).sit(SEAT_X[6], ROW_Z[4], P, { y: rowY(4) }).who(6.6, -1.2, { ry: P, hold: 'phone' }).who(6.2, 4.6, { ry: P });
  /*
   * 背景人：先排台上的（钢琴、五位弦乐、定音鼓坐着，指挥站在指挥台上面朝乐团），再排前三排坐满的观众，最后是后两排零星几位和一个沿左边过道往前找座的。
   * 屋里同时最多画 24 位背景人（Interior.tsx），排在前面的先画：所以乐团排最前，前三排按“中间、两边”交错着排，画不完的时候也是匀开的
   */
  r.exs(PIANIST[0], PIANIST[1], P / 2, { y: STAGE_H });
  for (const [x, z] of STRINGS) r.exs(x, z, face(x, z, CONDUCTOR[0], CONDUCTOR[1]), { y: STAGE_H });
  r.exs(DRUMMER[0], DRUMMER[1], 0, { y: STAGE_H }).ex(CONDUCTOR[0], CONDUCTOR[1], { y: STAGE_H + 0.2, on: true, ry: P });
  for (const i of [5, 6, 2, 9, 0, 11, 3, 8, 1, 10, 4, 7]) for (const k of [0, 1, 2]) r.exs(SEAT_X[i], ROW_Z[k], P, { y: rowY(k) });
  for (const [k, i] of [[3, 0], [3, 5], [3, 11], [4, 1], [4, 10]]) r.exs(SEAT_X[i], ROW_Z[k], P, { y: rowY(k) });
  r.ex(-6.3, 4.7, { walk: [-6.3, 1.4] });
  return r;
}

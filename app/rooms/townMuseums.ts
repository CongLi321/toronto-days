// 东区唐人街历史博物馆和吉尔德美术馆的屋子（spec-match.md 3.2 前两行、4.2 的 M2）。原来这两个馆和城市博物馆进去是同一间 13 米的小美术展厅：墙上五块色块、三个展柜、一根围栏，三个馆一模一样。
// museum/border「东区唐人街历史博物馆」：后墙一面老照片，左半泛黄、右半发灰，中间一条石灰色的竖条把两半分开；屋子中间一根界碑的复制品，地上一条浅色的线从竖条连到界碑；
// 左边一张 4 米长的东区唐人街模型（一条窄街，两边一溜小铺子，一边素一边艳，街心一排小石桩）；右后一口挂在木架上的警世钟，旁边吊着一根撞木；右墙两个展柜（旧票据、小金饰）。
// museum（默认，吉尔德美术馆）：白墙、浅木地板；后墙五幅、左墙三幅看得出画的是什么的油画（海和太阳、山和田、人像、凌晨的画室、老街区），每幅三到五块色块拼出来，金色画框；
// 中间两面独立展墙，正反两面都挂画；两座白底座上的雕塑（叠起来的球、扭着的方块）；两个画架，一个是成品，一个画家正在画；一个放画笔和调色板的展柜。
// 卡上的话屋里都对得上（警世钟、界碑、老照片；村里画工自己的原创、凌晨的画室和一排没干的向日葵）。屋里不放带字的东西，不添新的真实世界说法。
// 纯数据，只引 roomKit。规矩（不穿模、不闪、人站得对、装扮有空位）由 app/townMuseums.test.ts 查，接线以后 venues.test.ts 也查。
import { P, Rm, at, benchSeat, bx, counter, cy, disc, easel, el, lift, showcase, sp, wheel, type Part } from '../roomKit';

/** 两个人之间的朝向：站在 (x, z) 的人面朝 (tx, tz) */
const face = (x: number, z: number, tx: number, tz: number): number => Math.round(Math.atan2(tx - x, tz - z) * 1000) / 1000;

// ── 东区唐人街历史博物馆 ──

const FRAME = '#2b2724';
/** 老照片的颜色：照片墙左半是泛黄的，右半是发灰的（一眼看出两半不一样） */
export const YELLOWED = ['#b39b78', '#a68d6a', '#bfa784', '#9c8462'], GREYED = ['#9ea3a8', '#8d949b', '#b0b4b8', '#7f868d'];
/** 照片墙中间那条石灰色竖条（也是界碑和地上那条线）的 x */
export const STRIP_X = -0.6;

/** 后墙上一张带框的老照片，(x, y) 是中心。相框厚 0.06、照片厚 0.08：两个面前后错开，不闪 */
function backPhoto(r: Rm, x: number, y: number, c: string): void {
  r.items.push({ n: 'old photo', layer: 'wall', parts: [{ g: 'box', p: [x, y, r.B + 0.03], s: [1.0, 0.8, 0.06], c: FRAME }, { g: 'box', p: [x, y, r.B + 0.04], s: [0.86, 0.66, 0.08], c }] });
}
/** 左墙展板上一张带框的老照片：z 是它在墙上的前后位置 */
function leftPhoto(r: Rm, z: number, y: number, c: string): void {
  r.items.push({ n: 'old photo', layer: 'wall', parts: [{ g: 'box', p: [r.L + 0.03, y, z], s: [0.06, 0.66, 0.86], c: FRAME }, { g: 'box', p: [r.L + 0.04, y, z], s: [0.08, 0.52, 0.72], c }] });
}

/** 界碑的复制品：两级石底座上一根方石柱，顶上收圆，正面一块微微凸出的碑面（不刻字） */
function boundaryStone(): Part[] {
  const stone = '#c9c4b6';
  return [bx(0, 0, 0, 1.0, 0.24, 1.0, '#8a857a'), bx(0, 0.24, 0, 0.7, 0.16, 0.7, '#9a958a'), bx(0, 0.4, 0, 0.34, 1.4, 0.24, stone), el(0, 1.8, 0, 0.17, 0.07, 0.12, stone),
    bx(0, 0.62, 0.122, 0.2, 0.9, 0.008, '#b3ad9f')];
}

/**
 * 东区唐人街模型（在自己的坐标里顺着 x 长 4.0、深 1.3、台面高 0.85）：台面上一条窄街，两边各一溜十间小铺子——后面一边素净（浅色），前面一边鲜艳——街心一排九根小石桩，四边一圈矮玻璃沿。
 * 小铺子一间一块、互相留着缝，两间颜色不同的铺子不会有贴在同一个平面上的面。
 */
function streetModel(): Part[] {
  const plain = ['#f4efe6', '#e8d9c0', '#d6e4ec', '#efe1d1', '#e0e6d8'], loud = ['#c0504d', '#3d6fb4', '#e0a030', '#4f8f5a', '#8e5a9e'], rim = '#cfe3ee';
  const out: Part[] = [bx(0, 0, 0, 4.0, 0.8, 1.3, '#5d4f42'), bx(0, 0.8, 0, 4.0, 0.05, 1.3, '#d9d4c8'), bx(0, 0.85, 0, 3.7, 0.01, 0.26, '#8f8a80'),
    bx(0, 0.85, -0.635, 4.0, 0.18, 0.03, rim), bx(0, 0.85, 0.635, 4.0, 0.18, 0.03, rim), bx(-1.985, 0.85, 0, 0.03, 0.18, 1.24, rim), bx(1.985, 0.85, 0, 0.03, 0.18, 1.24, rim)];
  for (let k = 0; k < 10; k++) {
    const x = Math.round((-1.62 + k * 0.36) * 100) / 100;
    out.push(bx(x, 0.85, -0.34, 0.3, 0.12 + ((k * 3) % 5) * 0.04, 0.3, plain[k % 5]), bx(x, 0.85, 0.34, 0.3, 0.14 + ((k * 2 + 1) % 5) * 0.04, 0.3, loud[k % 5]));
  }
  for (let k = 0; k < 9; k++) out.push(cy(Math.round((-1.6 + k * 0.4) * 100) / 100, 0.86, 0, 0.022, 0.07, '#e8e2d5'));
  return out;
}

/** 警世钟的木架（在自己的坐标里宽 2.3、深 0.8、横梁顶 2.9）：两根立柱、一根横梁；横梁左边用两根绳子吊着一根撞木，木头的一头对着钟。钟本身挂在横梁右边，会晃，搭在 borderMuseum 里 */
function bellFrame(): Part[] {
  const wood = '#5d4037', post = '#6d4c41', rope = '#d9c48a';
  return [bx(-0.95, 0, 0, 0.3, 0.12, 0.8, wood), bx(0.95, 0, 0, 0.3, 0.12, 0.8, wood), bx(-0.95, 0.12, 0, 0.16, 2.6, 0.16, post), bx(0.95, 0.12, 0, 0.16, 2.6, 0.16, post),
    bx(0, 2.72, 0, 2.3, 0.18, 0.2, wood), wheel(-0.5, 1.75, 0, 0.09, 0.6, '#8a6442'), cy(-0.68, 1.84, 0, 0.012, 0.88, rope), cy(-0.32, 1.84, 0, 0.012, 0.88, rope)];
}
/** 钟（挂点在原点，往下挂）：挂钩、圆顶、钟身、一道箍、下沿，铜色，下沿离挂点 1.04 米 */
const BELL: Part[] = [cy(0, -0.2, 0, 0.035, 0.2, '#3a3d45'), el(0, -0.24, 0, 0.27, 0.1, 0.27, '#8a6a3a'), cy(0, -0.98, 0, 0.3, 0.74, '#8a6a3a'), cy(0, -0.66, 0, 0.305, 0.05, '#6e5430'), cy(0, -1.04, 0, 0.34, 0.08, '#6e5430')];

/** 靠墙的长展柜（在自己的坐标里长 1.5、深 0.56，正面朝 +z）：柜身 0.9 高，柜面铺一块布摆东西，四角细柱撑一块薄玻璃（浅色、不发亮，不然东西被盖住） */
function wallCase(cloth: string, things: Part[]): Part[] {
  return [bx(0, 0, 0, 1.5, 0.9, 0.56, '#e6e1d8'), bx(0, 0.9, 0, 1.24, 0.01, 0.38, cloth), ...things,
    ...[[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([i, k]) => bx(i * 0.71, 0.9, k * 0.24, 0.03, 0.5, 0.03, '#8a9099')), bx(0, 1.4, 0, 1.5, 0.03, 0.56, '#dfeef4')];
}
/* 一个柜子放旧票据（五张发黄的纸片、一个红印章），一个放小金饰（一圈金珠子的链子、红绒盒上一枚戒指、两枚散放的戒指）：卡上说八十年代全国的人都来这儿买金首饰 */
const RECEIPTS: Part[] = [...[0, 1, 2, 3, 4].map((k) => bx(Math.round((-0.48 + k * 0.24) * 100) / 100, 0.91, k % 2 ? 0.06 : -0.06, 0.18, 0.006, 0.12, ['#efe3c0', '#e8d8b0', '#f4ecd8', '#e3cf9e', '#efe3c0'][k])),
  cy(0.32, 0.91, -0.11, 0.03, 0.06, '#b71c1c')];
const GOLD_BITS: Part[] = [...[0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map((k) => sp(Math.round((-0.36 + 0.11 * Math.cos((k * P) / 5)) * 1000) / 1000, 0.926, Math.round(0.11 * Math.sin((k * P) / 5) * 1000) / 1000, 0.016, '#d4af37')),
  bx(0.05, 0.91, 0, 0.22, 0.06, 0.16, '#8d1c1c'), cy(0.05, 0.97, 0, 0.035, 0.012, '#e0b84a'), cy(0.34, 0.91, -0.06, 0.03, 0.014, '#d4af37'), cy(0.42, 0.91, 0.08, 0.025, 0.014, '#e0b84a')];

/** 两条射灯轨道（在天花上顺着 x），每条五盏 */
function tracks(r: Rm, y: number, len: number, zs: number[]): void {
  for (const z of zs) r.ceil('track lighting', [bx(0, y, z, len, 0.05, 0.08, '#3a3d45'), ...[-0.4, -0.2, 0, 0.2, 0.4].map((k) => cy(Math.round(k * len * 100) / 100, y - 0.18, z, 0.06, 0.18, '#fff3c4', { glow: true }))]);
}

/**
 * museum/border 东区唐人街历史博物馆：13 × 8.4 × 4.4 米，门在右墙 z = 2.2。
 * 讲解员拿着话筒站在钟前给三个人讲；馆员在服务台；客人围着街模型看、拍照片墙；一个背景人顺着屋子中间慢慢走。钟轻轻晃。
 */
export function borderMuseum(): Rm {
  const r = new Rm(13, 8.4, 4.4); r.own = true; r.lamp = false; r.wall = '#e6dfd0'; r.floor = '#7f786c'; r.light = { amb: 1.05, point: 7, tint: '#fff0d6' };
  /* 后墙：深色的照片墙，左半六张泛黄的老照片、右半六张发灰的，中间一条石灰色竖条（比照片墙高出一截，上下两头的面都不和底板重合）；墙上方一块展题 */
  r.back('photo wall', STRIP_X, 2.35, 8.4, 2.3, '#3e3a35', {}, 0.03).back('dividing line', STRIP_X, 2.35, 0.14, 2.6, '#c8c4b8', {}, 0.05);
  [1.1, 2.25, 3.4].forEach((dx, k) => {
    for (const [row, y] of [[0, 2.9], [1, 1.8]]) { backPhoto(r, Math.round((STRIP_X - dx) * 100) / 100, y, YELLOWED[(k + row * 2) % 4]); backPhoto(r, Math.round((STRIP_X + dx) * 100) / 100, y, GREYED[(k + row * 2) % 4]); }
  });
  r.back('exhibit title', STRIP_X, 3.95, 4.2, 0.42, '#7a1f1f', {}, 0.05).back('exhibit title lettering', STRIP_X, 3.95, 3.2, 0.14, '#e2c27a', {}, 0.08);
  /* 左墙后段一块展板，上面两张老照片 */
  r.left('display panel', -2.4, 2.3, 2.6, 1.5, '#3e4a5a', {}, 0.03); leftPhoto(r, -3.0, 2.3, YELLOWED[1]); leftPhoto(r, -1.8, 2.3, GREYED[0]);
  /* 地上一条浅色的线，从照片墙的竖条一直连到界碑脚下；界碑在屋子中间、正对着竖条 */
  r.flat('boundary line', STRIP_X, -3.3, 0.12, 1.7, '#c8c4b8');
  r.put('boundary stone', boundaryStone(), STRIP_X, -1.9);
  /* 左边：4 米长的东区唐人街模型；右后：警世钟和撞木；右墙：两个展柜（旧票据、小金饰），都避开门口 */
  r.put('Chinatown model', streetModel(), -3.7, 0.6);
  r.put('warning bell', bellFrame(), 4.6, -3.0);
  r.put('display case', wallCase('#7a2e2e', RECEIPTS), 6.19, -1.3, -P / 2).put('display case', wallCase('#2e3a5a', GOLD_BITS), 6.19, 0.4, -P / 2);
  /* 前面：服务台（台面上一块铜牌）、一条长凳（坐着的人面朝照片墙） */
  r.put('service desk', [...counter(2.0, 0.6, 1.0, '#f4f1ec', '#6d4c41'), bx(0.6, 1.05, 0, 0.3, 0.04, 0.2, '#c9a04a')], -4.4, 3.1);
  r.put('bench', benchSeat(2.2, '#6d4c41'), 1.4, 2.7);
  tracks(r, 4.25, 10, [-3.1, 0.6]);
  /* 人：上班的两位排在最前面（行当表的顺序：讲解员、馆员）。讲解员拿着话筒站在钟前、面朝镜头，三个背景人面朝他听 */
  const guide: [number, number] = [4.6, -2.05];
  r.who(guide[0], guide[1], { staff: true, ry: 0, hold: 'mic' }).who(-4.4, 3.8, { staff: true, ry: P });
  r.who(-3.2, 1.75, { ry: P, hold: 'phone' }).who(-4.9, 1.8, { ry: P }).who(-2.6, -0.6, { ry: 0 }).who(1.6, -3.35, { ry: P, hold: 'phone' }).sit(1.4, 2.7, P);
  for (const [x, z] of [[3.9, -1.2], [4.6, -1.0], [5.3, -1.2]]) r.ex(x, z, { ry: face(x, z, guide[0], guide[1]) });
  r.ex(-2.85, -3.35, { ry: P }).ex(-5.6, -1.6, { walk: [-2.0, -1.6] });
  /* 会动的：钟挂在横梁右边，来回轻轻晃 5 厘米 */
  r.move(BELL, [4.95, 2.72, -3.0], [5.0, 2.72, -3.0], 3, { mode: 'swing' });
  return r;
}

// ── 吉尔德美术馆 ──

const GOLD = '#c9a04a', PLINTH = '#f4f4f1';
export type ArtKind = 'sea' | 'hills' | 'face' | 'studio' | 'village';
/** 每种画的几套配色（同一种画挂两幅也不一样） */
const PAL: Record<ArtKind, string[][]> = {
  /* 天、海、沙滩、太阳 */ sea: [['#9fc5e8', '#2f6f9f', '#e8d3a2', '#f6a04d'], ['#f4b183', '#5b5f97', '#d9c59a', '#ffd966'], ['#cfe2f3', '#3d85c6', '#f1e3c6', '#e06666']],
  /* 天、左边的田、右边的田、远山、近山 */ hills: [['#cfe2f3', '#93c47d', '#e2c76b', '#4f7a4d', '#6f9a6a'], ['#fce5cd', '#b6d7a8', '#d9b66b', '#7a6a8a', '#94849f']],
  /* 底色、衣服、头发、脸 */ face: [['#d9a06b', '#3d6fb4', '#3b2a22', '#efcaa4'], ['#7fa7a1', '#a33b3b', '#1f1f24', '#e6bf98'], ['#c7b8d9', '#2f5d50', '#5a3a28', '#f0d0b0']],
  /* 夜里的屋子、地板、窗外快亮的天、台灯、向日葵 */ studio: [['#22304a', '#4a3b30', '#5d7fa8', '#ffe08a', '#f2c200'], ['#2b2440', '#55402f', '#7b8fb8', '#ffd27a', '#f4b400']],
  /* 天、四栋楼 */ village: [['#d6e6f2', '#e8d5b5', '#c9b79c', '#d98b6a', '#9fb3c8'], ['#f6d7b0', '#b9c7d6', '#e3c9a8', '#8fa98a', '#d7a3a3']],
};
/**
 * 一块从 (x0, y0) 到 (x1, y1) 的色块，第 k 层：越往前的层背面离墙越远、正面越凸（正面 0.08、0.10、0.12）。
 * 叠在一起的两块总是在不同的层，所以它们的面永远不在同一个平面上（不闪）；同一层的色块只挨着、不重叠。
 */
const tile = (x0: number, y0: number, x1: number, y1: number, k: number, c: string): Part => { const z0 = 0.004 * (k + 1), z1 = 0.08 + 0.02 * k; return { g: 'box', p: [(x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2], s: [x1 - x0, y1 - y0, z1 - z0], c }; };
/**
 * 一幅油画（在自己的坐标里中心在原点、宽 w 高 h，背面贴着墙、画面朝 +z）：第一块是一圈金色画框，后面是三到五块色块拼出来的画，再加几个小点缀（眼睛、向日葵）。
 * sea 天、海、沙滩、太阳；hills 天、两块田、两座山（转 45 度的方块，下半截藏在田后面，露出来是三角）；face 人像（底色、衣服、头发、脸）；studio 凌晨的画室（夜色、地板、窗、台灯，地上一排向日葵）；village 老街区（天和四栋高高低低的楼）。
 */
export function oil(kind: ArtKind, w: number, h: number, alt = 0): Part[] {
  const W = w / 2, H = h / 2, m = Math.min(w, h), pal = PAL[kind][alt % PAL[kind].length], frame: Part = { g: 'box', p: [0, 0, 0.025], s: [w + 0.14, h + 0.14, 0.05], c: GOLD };
  if (kind === 'sea') { const hy = -h * 0.05; return [frame, tile(-W, hy, W, H, 0, pal[0]), tile(-W, -h * 0.3, W, hy, 0, pal[1]), tile(-W, -H, W, -h * 0.3, 0, pal[2]), disc(w * 0.22, h * 0.24, 0.1, m * 0.1, pal[3])]; }
  if (kind === 'hills') { const hy = -h * 0.05, a = h * 0.5, b = h * 0.38;
    return [frame, tile(-W, hy, W, H, 0, pal[0]), tile(-W, -H, -w * 0.1, hy, 2, pal[1]), tile(-w * 0.1, -H, W, hy, 2, pal[2]),
      { g: 'box', p: [-w * 0.18, hy, 0.09], s: [a, a, 0.04], c: pal[3], rz: P / 4 }, { g: 'box', p: [w * 0.26, hy, 0.095], s: [b, b, 0.04], c: pal[4], rz: P / 4 }]; }
  if (kind === 'face') return [frame, tile(-W, -H, W, H, 0, pal[0]), tile(-w * 0.36, -H, w * 0.36, -h * 0.2, 1, pal[1]), el(0, h * 0.08, 0.09, w * 0.25, h * 0.25, 0.03, pal[2]), el(0, h * 0.03, 0.11, w * 0.19, h * 0.21, 0.03, pal[3]),
    sp(-w * 0.07, h * 0.06, 0.135, 0.018, '#2b2b2b'), sp(w * 0.07, h * 0.06, 0.135, 0.018, '#2b2b2b')];
  if (kind === 'studio') return [frame, tile(-W, -h * 0.2, W, H, 0, pal[0]), tile(-W, -H, W, -h * 0.2, 0, pal[1]), tile(w * 0.12, h * 0.08, w * 0.4, h * 0.4, 1, pal[2]), disc(-w * 0.28, h * 0.26, 0.1, m * 0.09, pal[3]),
    ...[0, 1, 2].map((k) => disc(-w * 0.2 + k * w * 0.16, -h * 0.06, 0.1, 0.045, pal[4]))];
  const houses: [number, number, number][] = [[-0.42, -0.2, 0.15], [-0.17, 0.03, 0.3], [0.06, 0.26, 0.05], [0.29, 0.45, 0.22]];
  return [frame, tile(-W, -H, W, H, 0, pal[0]), ...houses.map(([a, b, top], k) => tile(w * a, -H, w * b, h * top, 1, pal[k + 1]))];
}
/** 后墙五幅、左墙三幅：[画的什么, 宽, 高, 第几套配色, 在墙上的位置（后墙是 x，左墙是 z）] */
export const BACK_ART: [ArtKind, number, number, number, number][] = [['sea', 2.2, 1.4, 0, -5.2], ['hills', 1.8, 1.2, 0, -2.2], ['face', 1.1, 1.44, 0, 0.4], ['studio', 1.6, 1.2, 0, 2.9], ['village', 1.6, 1.3, 0, 5.4]];
export const LEFT_ART: [ArtKind, number, number, number, number][] = [['sea', 1.8, 1.2, 1, -2.9], ['face', 1.0, 1.4, 1, -0.3], ['hills', 1.6, 1.1, 1, 2.1]];
/** 后墙、左墙的画挂多高（中心）：最高的画 1.44 米，加上画框，底边也在 1.9 米以上——墙根留给装扮的大件（1.85 米高），摆上去碰不到画 */
export const BACK_Y = 2.7, LEFT_Y = 2.7;

/** 独立展墙（在自己的坐标里长 3.0、厚 0.16、高 2.4，站在一块矮底座上）：正面（+z）、背面各挂一幅画，画的中心 1.45 米高 */
function standWall(front: Part[], back: Part[]): Part[] {
  return [bx(0, 0, 0, 3.1, 0.1, 0.5, '#d9d4c8'), bx(0, 0.1, 0, 3.0, 2.3, 0.16, '#fbfaf7'), ...at(lift(front, 1.45), 0, 0.08), ...at(lift(back, 1.45), 0, -0.08, P)];
}
/** 叠起来的球：白底座上三个一个比一个小的球，一个压一个（铜、黑、红） */
const ballStack = (): Part[] => [bx(0, 0, 0, 0.7, 0.95, 0.7, PLINTH), sp(0, 1.25, 0, 0.3, '#b87333'), sp(0.04, 1.73, 0, 0.21, '#2b2b2b'), sp(-0.02, 2.05, 0.02, 0.13, '#c62828')];
/** 扭着的方块：白底座上四个方块，一个比一个小，每个比下面那个多转一点 */
const twistCubes = (): Part[] => [bx(0, 0, 0, 0.7, 0.95, 0.7, PLINTH),
  ...[0, 1, 2, 3].map((k): Part => ({ g: 'box', p: [0, Math.round((1.13 + k * 0.36) * 100) / 100, 0], s: [0.46 - k * 0.06, 0.36, 0.46 - k * 0.06], c: ['#3d85c6', '#5b9bd5', '#9fc5e8', '#f2c200'][k], ry: 0.3 + k * 0.32 }))];
/** 画架上村里画工的一幅成品：天、海、太阳 */
const easelDone = (): Part[] => [...easel('#9fc5e8'), bx(0, 0.77, 0.1, 0.6, 0.3, 0.008, '#2f6f9f'), disc(0.14, 1.35, 0.11, 0.07, '#f6a04d')];
/** 正在画的一幅：画布上只画了左上角一块绿、一笔红 */
const easelWip = (): Part[] => [...easel('#f4efe6'), bx(-0.15, 1.1, 0.1, 0.3, 0.47, 0.008, '#93c47d'), bx(0.12, 0.9, 0.1, 0.2, 0.06, 0.008, '#e06666')];
/** 展柜里：一块调色板（上面五团颜料）和插在杯子里的三支画笔 */
const PAINT_KIT: Part[] = [el(-0.12, 0.02, 0.05, 0.24, 0.02, 0.17, '#c9a77a'), ...['#e06666', '#f2c200', '#3d85c6', '#93c47d', '#f4f4f1'].map((c, k) => sp(Math.round((-0.24 + k * 0.06) * 100) / 100, 0.045, k % 2 ? 0.04 : -0.04, 0.03, c)),
  cy(0.24, 0, -0.12, 0.07, 0.16, '#6b7078'), ...[-0.25, 0, 0.25].map((t, k): Part => ({ g: 'cyl', p: [0.24 + t * 0.12, 0.27, -0.12], s: [0.01, 0.34, 0.01], c: ['#8a6442', '#c62828', '#3a3d45'][k], rz: t }))];

/**
 * 默认的 museum（吉尔德美术馆）：15 × 9.5 × 5 米，门在右墙 z = 2.75。原来那间小展厅只有吉尔德还在用，所以整间重搭；“展柜”“长凳”留着（venues.test.ts 钉着）。
 * 讲解员拿着话筒站在后墙那幅山和田前面，三个背景人面朝他听；馆员在服务台；一位画家站在画架前现场画；看画的人面朝画；长凳上坐着人；一个背景人顺着左边慢慢走。
 */
export function artGallery(): Rm {
  const r = new Rm(15, 9.5, 5); r.own = true; r.lamp = false; r.wall = '#f6f5f1'; r.floor = '#d8bf96'; r.light = { amb: 1.15, point: 8, tint: '#fff6e8' };
  /* 后墙五幅、左墙三幅油画，都挂得高（画框底边在 1.9 米以上） */
  for (const [kind, w, h, alt, x] of BACK_ART) r.items.push({ n: 'oil painting', layer: 'wall', parts: at(lift(oil(kind, w, h, alt), BACK_Y), x, r.B) });
  for (const [kind, w, h, alt, z] of LEFT_ART) r.items.push({ n: 'oil painting', layer: 'wall', parts: at(lift(oil(kind, w, h, alt), LEFT_Y), r.L, z, P / 2) });
  /* 中间：两面独立展墙（正反两面都挂画）、两座雕塑 */
  r.put('exhibit wall', standWall(oil('village', 1.4, 1.0, 1), oil('studio', 1.2, 0.9, 1)), -3.0, -1.2).put('exhibit wall', standWall(oil('sea', 1.4, 1.0, 2), oil('face', 0.9, 1.1, 2)), 3.2, -0.6);
  r.put('sculpture', ballStack(), 0.4, -1.9).put('sculpture', twistCubes(), 6.3, -2.4);
  /* 前面：两个画架（左边那个有人在画）、放画笔和调色板的展柜、两条长凳、服务台 */
  r.put('easel', easelWip(), -0.6, 2.2).put('easel', easelDone(), 1.0, 2.4);
  r.put('display case', showcase(PAINT_KIT), -2.8, 3.7);
  r.put('bench', benchSeat(2.2, '#a67c52'), -3.0, 0.5).put('bench', benchSeat(2.2, '#a67c52'), 3.4, 1.5);
  r.put('service desk', [...counter(2.2, 0.65, 1.0, '#ffffff', '#c9b08a'), bx(0.6, 1.05, 0, 0.3, 0.03, 0.2, '#e06666')], -5.2, 3.3);
  tracks(r, 4.72, 13, [-3.9, -0.2]);
  /* 人：上班的两位排在最前面（讲解员、馆员） */
  const guide: [number, number] = [-2.2, -3.75];
  r.who(guide[0], guide[1], { staff: true, ry: 0, hold: 'mic' }).who(-5.2, 4.1, { staff: true, ry: P });
  r.who(-1.05, 2.95, { ry: face(-1.05, 2.95, -0.6, 2.25) }).who(-6.55, -0.3, { ry: -P / 2 }).who(2.9, -3.75, { ry: P, hold: 'phone' }).who(3.0, 0.3, { ry: P }).sit(-3.0, 0.5, P);
  for (const [x, z] of [[-2.9, -2.75], [-2.2, -2.55], [-1.5, -2.75]]) r.ex(x, z, { ry: face(x, z, guide[0], guide[1]) });
  r.ex(-5.2, -3.7, { ry: P }).exs(3.4, 1.5, P).ex(5.4, -1.7, { ry: face(5.4, -1.7, 6.3, -2.4) }).ex(-5.8, 2.0, { walk: [-5.8, -2.2] });
  return r;
}

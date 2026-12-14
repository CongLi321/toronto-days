// 吉尔德画家村三间画画的屋子（spec-match.md 3.5 的 M20）。主人的规矩：每栋能进的楼，屋里要是这栋楼该有的样子，不能改个名字就搬同一套家具。
// 这四栋只挂招牌的楼（「国画 · 书法」「油画批发 · 外贸订单」「装饰画 · 酒店工程」「壁画 · 墙绘」）原来进去都是同一间油画画室（五个画架、颜料桌、静物台），现在各是各的：
// studio/ink「国画 · 书法」：后墙一排挂轴（左边一幅山水夹在两条对联中间，右边字、墨竹、字），中间两张红木书画长案，一张书法家站着写，一张学生坐着练米字格；
//   左墙一个落地笔架挂满毛笔，后墙右边宣纸架、一口插着卷轴的画缸；右后角一张茶几两把椅，店主在泡茶，对面坐着喝茶的客人；案子上方两盏宫灯。
// studio/wholesale「油画批发 · 外贸订单」（「装饰画 · 酒店工程」也是这间）：一排六个流水画架，六个画工背对着门坐成一排，画的是同一幅向日葵，从左到右一架画到一步——
//   起稿、铺底色、画花瓶、画花、点花心、落款；后墙成品墙上同几幅画一排排挂满（上排湖景、中排向日葵、下排田园），右边订单板、打卷台；左墙两个晾画架；老板拿着单子沿着画工背后来回走。
// studio/mural「壁画 · 墙绘」：后墙一整面画了一半的壁画，左半边上好了色（天、太阳、云、山、楼、海和船），右半边只有炭笔的轮廓和放大用的格子；
//   一座移动脚手架架在画好和没画好的交界上，画师站在平台上接着画；地上铺着防尘布，人字梯、油漆桶堆、投影仪、工作灯、材料架；老板在样稿桌后面给客户看小样。
// 三间都挂在现成的种类 studio 下面（行当是画师、画室店主）：一个新种类都不加，加了行当表会变长，全城的店员都会换人（spec-match.md 3.0 末尾）。
// 屋里不放带字的东西（挂轴上的“字”只是几笔墨块，订单只是灰条），不放品牌；颜色和形状说明是什么地方。
// 纯数据，只引 roomKit。规矩由 app/artStudios.test.ts 查，接线以后 venues.test.ts、roomDress.test.ts、roomUse.test.ts 也查。
import { P, Rm, at, benchSeat, bx, cy, el, shelf, sp, stool, table, wheel, type Part } from '../roomKit';

// ── 画面：一层层叠上去的颜色 ──
/** 画面上一层颜色往前挪多少、有多厚：每层 4 毫米厚，层和层之间留 1 毫米，叠在一起的两块颜色不会贴在同一个平面上（不闪）；薄到侧面也不会和别的面贴在一起 */
export const FILM = 0.005, THIN = 0.004;
/** 在一块底子上画东西。rect 方块（turn：在画面里转多少）、dot 圆点、peak 转了 45 度的方块（山尖、帆）。u、v 是画面上的位置（米，画面中心是原点，v 朝上），k 是第几层（越大越靠前） */
export interface Surf {
  rect(u: number, v: number, w: number, h: number, k: number, c: string, turn?: number): Part;
  dot(u: number, v: number, r: number, k: number, c: string): Part;
  peak(u: number, v: number, s: number, k: number, c: string): Part;
}
/** 立着的画面（正面朝 +z）：画面中心在 (x, y)，底子的正面在 z0 */
export function upright(x: number, y: number, z0: number): Surf {
  const z = (k: number) => z0 + FILM * (k + 1) - THIN / 2;
  return {
    rect: (u, v, w, h, k, c, turn) => ({ g: 'box', p: [x + u, y + v, z(k)], s: [w, h, THIN], c, ...(turn ? { rz: turn } : {}) }),
    dot: (u, v, r, k, c) => ({ g: 'cyl', p: [x + u, y + v, z(k)], s: [r, THIN, r], c, rx: P / 2 }),
    peak: (u, v, s, k, c) => ({ g: 'box', p: [x + u, y + v, z(k)], s: [s, s, THIN], c, rz: P / 4 }),
  };
}
/** 平放的画面（正面朝上，画的上边朝 -z，站在镜头这边看是正的）：画面中心在 (x, z)，底子的顶面在 y0 */
export function lying(x: number, y0: number, z: number): Surf {
  const y = (k: number) => y0 + FILM * (k + 1) - THIN / 2;
  return {
    rect: (u, v, w, h, k, c, turn) => ({ g: 'box', p: [x + u, y(k), z - v], s: [w, THIN, h], c, ...(turn ? { ry: turn } : {}) }),
    dot: (u, v, r, k, c) => ({ g: 'cyl', p: [x + u, y(k), z - v], s: [r, THIN, r], c }),
    peak: (u, v, s, k, c) => ({ g: 'box', p: [x + u, y(k), z - v], s: [s, THIN, s], c, ry: P / 4 }),
  };
}

/** 向日葵（吉尔德临摹得最多的一幅）的颜色：赭黄的底、棕色的桌面、蓝花瓶、黄花瓣、深褐的花心、绿叶、炭笔的稿线、红色的落款 */
export const OCHRE = '#d9a441', TABLE_BROWN = '#8d5a3b', VASE = '#3d6fb4', PETAL = '#f2b705', SEED = '#6d3a1e', LEAF = '#4f8a3a', SKETCH = '#7a7a7a', SIGN_RED = '#c0392b';
/** 画布的白 */
export const CANVAS_WHITE = '#f6f3ec';
/** 三朵花：[左右, 上下, 半径]（都按画面的宽、高算的比例） */
const HEADS: [number, number, number][] = [[-0.2, 0.3, 0.13], [0.1, 0.36, 0.12], [0.27, 0.18, 0.11]];
/**
 * 向日葵：赭黄的底、棕色的桌面、一只蓝花瓶插着三朵黄花。stage 是画到第几步（流水画架一个架子一步）：
 * 0 只有炭笔起的稿（桌沿、花瓶的方框、三个花的圈）；1 铺好了底色和桌面，稿线还露着；2 画了花瓶、花茎和叶子；3 花瓣上了色；4 点了花心；5 落了款，画完。不写就是画完的。
 */
export function sunflowers(s: Surf, w: number, h: number, stage = 5): Part[] {
  const out: Part[] = [], L = 0.012, vase = (k: number, c: string) => [s.rect(0.02 * w, -0.12 * h, 0.24 * w, 0.3 * h, k, c), s.rect(0.02 * w, 0.06 * h, 0.12 * w, 0.06 * h, k, c)];
  const ring = (u: number, v: number, r: number, k: number, inner: string) => [s.dot(u * w, v * h, r * w, k, SKETCH), s.dot(u * w, v * h, r * w - 0.008, k + 1, inner)];
  if (stage >= 1) out.push(s.rect(0, 0.14 * h, 0.94 * w, 0.64 * h, 0, OCHRE), s.rect(0, -0.32 * h, 0.94 * w, 0.28 * h, 0, TABLE_BROWN));
  else out.push(s.rect(0, -0.18 * h, 0.94 * w, L, 0, SKETCH));
  if (stage <= 1) { /* 花瓶还只是一个方框：左右两竖、上下两横 */
    const k = stage, x0 = 0.02 * w, y0 = -0.12 * h, vw = 0.24 * w, vh = 0.3 * h;
    out.push(s.rect(x0 - vw / 2, y0, L, vh, k, SKETCH), s.rect(x0 + vw / 2, y0, L, vh, k, SKETCH), s.rect(x0, y0 + vh / 2, vw, L, k, SKETCH), s.rect(x0, y0 - vh / 2, vw, L, k, SKETCH));
  } else out.push(...vase(1, VASE), s.rect(-0.08 * w, 0.17 * h, 0.022 * w, 0.18 * h, 2, LEAF, 0.35), s.rect(0.07 * w, 0.2 * h, 0.022 * w, 0.22 * h, 2, LEAF, -0.1), s.peak(-0.15 * w, 0.06 * h, 0.1 * w, 2, LEAF), s.peak(0.19 * w, 0.08 * h, 0.09 * w, 2, LEAF));
  for (const [u, v, r] of HEADS) {
    if (stage <= 2) out.push(...ring(u, v, r, stage === 0 ? 0 : 3, stage === 0 ? CANVAS_WHITE : OCHRE));
    else { out.push(s.dot(u * w, v * h, r * w, 3, PETAL)); if (stage >= 4) out.push(s.dot(u * w, v * h, r * w * 0.38, 4, SEED)); }
  }
  if (stage >= 5) out.push(s.rect(0.36 * w, -0.42 * h, 0.1 * w, 0.025 * h, 1, SIGN_RED));
  return out;
}
/** 湖景帆船：浅蓝的天、深蓝的海、一轮黄太阳、一条棕色的船挂着白帆、两道浪花 */
export const SKY = '#9fd3f0', SEA = '#2f6db0';
export function seascape(s: Surf, w: number, h: number): Part[] {
  return [s.rect(0, 0, 0.94 * w, 0.92 * h, 0, SKY), s.rect(0, -0.24 * h, 0.94 * w, 0.44 * h, 1, SEA), s.dot(-0.3 * w, 0.25 * h, 0.08 * w, 1, '#ffcc33'),
    s.peak(0.05 * w, 0.1 * h, 0.18 * w, 2, '#fafafa'), s.rect(0.05 * w, -0.04 * h, 0.3 * w, 0.07 * h, 3, '#5d4037'), s.rect(-0.25 * w, -0.2 * h, 0.16 * w, 0.015 * h, 2, '#e8f4fb'), s.rect(0.3 * w, -0.32 * h, 0.14 * w, 0.015 * h, 2, '#e8f4fb')];
}
/** 田园：淡蓝的天，一远一近两座绿山，一片金黄的田，田里一间红顶小屋和一棵树 */
export function farmland(s: Surf, w: number, h: number): Part[] {
  return [s.rect(0, 0, 0.94 * w, 0.92 * h, 0, '#cfe6f2'), s.peak(0.2 * w, 0.04 * h, 0.36 * w, 1, '#8fbf7f'), s.peak(-0.15 * w, -0.02 * h, 0.42 * w, 2, '#5f9e4f'), s.rect(0, -0.3 * h, 0.94 * w, 0.32 * h, 3, '#d4b95a'),
    s.rect(0.25 * w, -0.2 * h, 0.08 * w, 0.08 * h, 4, '#b5532c'), s.dot(-0.3 * w, -0.18 * h, 0.05 * w, 4, '#3f7d3a')];
}
export type Design = 'sun' | 'sea' | 'hill';
export const DESIGNS: Record<Design, (s: Surf, w: number, h: number) => Part[]> = { sun: (s, w, h) => sunflowers(s, w, h), sea: seascape, hill: farmland };

// ── 国画 · 书法 ──
/** 红木、墨、印泥、宣纸、案上的深色毛毡 */
export const ROSE = '#4a2c20', INK = '#1f1d1b', SEAL = '#b3261e', XUAN = '#f6f1e4', FELT = '#2f3a33';
/** 装裱的四种颜色：茶褐、墨绿、靛蓝、绛红 */
export const MOUNTS = ['#6d4c41', '#2e4a3e', '#3b3f5c', '#7a2e2e'];
export type ScrollKind = 'couplet' | 'hill' | 'word' | 'bamboo';
/** 后墙上的挂轴：[中心 x, 宽, 高, 画的是什么, 装裱颜色在 MOUNTS 里的第几个]。左边一组是“中堂配对联”（一幅山水夹在两条对联中间），右边三条：字、墨竹、字 */
export const SCROLLS: [number, number, number, ScrollKind, number][] = [
  [-5.2, 0.42, 2.1, 'couplet', 0], [-4.05, 1.3, 2.1, 'hill', 1], [-2.9, 0.42, 2.1, 'couplet', 0], [-1.65, 0.7, 1.9, 'word', 2], [-0.6, 0.7, 1.9, 'bamboo', 3], [0.45, 0.7, 1.9, 'word', 1]];
/** 挂轴的中心高度；画心比裱边每边窄 0.06，上面的“天头”比下面的“地头”长 */
export const SCROLL_Y = 2.2;
export const paperOf = (w: number, h: number): { pw: number; ph: number; py: number } => ({ pw: w - 0.12, ph: h - 0.42, py: SCROLL_Y - 0.06 });
/** 一个“字”（只是几笔墨，不写真字）：四种笔画的样子轮着用，每笔 [左右, 上下, 宽, 高]（米，一个字约 11 厘米见方） */
const GLYPHS: [number, number, number, number][][] = [
  [[0, 0.04, 0.11, 0.022], [0, -0.005, 0.022, 0.1], [0, -0.045, 0.09, 0.022]],
  [[-0.03, 0, 0.022, 0.11], [0.022, 0.025, 0.07, 0.022], [0.028, -0.03, 0.022, 0.06]],
  [[0, 0.035, 0.1, 0.022], [-0.034, -0.012, 0.022, 0.08], [0.034, -0.012, 0.022, 0.08]],
  [[0, 0, 0.11, 0.022], [0, 0, 0.022, 0.11]],
];
/** 在画面 s 的 (u, v) 写第 n 种字，放大 k 倍 */
const glyph = (s: Surf, u: number, v: number, n: number, layer = 0, k = 1, c = INK): Part[] => GLYPHS[n % GLYPHS.length].map(([du, dv, w, h]) => s.rect(u + du * k, v + dv * k, w * k, h * k, layer, c));

/** 挂轴上画心里的东西（只写墨和印，宣纸、裱边在 scrollWall 里） */
function scrollInk(s: Surf, kind: ScrollKind, pw: number, i: number): Part[] {
  const out: Part[] = [];
  if (kind === 'couplet') { for (let j = 0; j < 7; j++) out.push(...glyph(s, 0, 0.6 - j * 0.19, i * 3 + j)); out.push(s.rect(0, -0.72, 0.07, 0.07, 1, SEAL)); }
  else if (kind === 'word') {
    for (const [c, u] of [[0, 0.12], [1, -0.12]]) for (let j = 0; j < 4; j++) out.push(...glyph(s, u, 0.45 - j * 0.22, i + c * 4 + j));
    out.push(s.rect(-0.2, -0.5, 0.07, 0.07, 1, SEAL), s.rect(0.18, 0.62, 0.05, 0.09, 1, SEAL));
  } else if (kind === 'hill') {
    out.push(s.peak(-0.18, -0.12, 0.56, 0, '#9a9a94'), s.peak(0.22, -0.28, 0.46, 1, '#4a4a44'), s.rect(0, -0.62, pw - 0.08, 0.36, 2, '#c4cccb'), s.rect(0.15, -0.6, 0.14, 0.03, 3, INK), s.dot(0.38, 0.5, 0.05, 0, '#c0392b'));
    for (let j = 0; j < 3; j++) out.push(...glyph(s, -0.45, 0.66 - j * 0.18, j + 1, 0, 0.8));
    out.push(s.rect(-0.45, 0.16, 0.06, 0.06, 1, SEAL));
  } else {
    /* 墨竹：三竿竹子带竹节，几片竹叶斜着出去 */
    for (const [u, v, w, hh] of [[-0.12, 0, 0.03, 1.2], [0.02, 0.1, 0.025, 1.1], [0.14, -0.05, 0.02, 0.9]]) {
      out.push(s.rect(u, v, w, hh, 0, INK)); for (let j = -2; j <= 2; j++) out.push(s.rect(u, v + j * 0.22, w + 0.02, 0.012, 0, INK));
    }
    for (const [u, v, len, t] of [[0.05, 0.45, 0.16, 0.5], [-0.05, 0.4, 0.15, -0.6], [0.16, 0.25, 0.13, 0.4], [0.17, 0.32, 0.15, -0.3], [-0.19, 0.15, 0.14, 0.7], [-0.08, 0.05, 0.13, -0.5]]) out.push(s.rect(u, v, len, 0.025, 1, INK, t));
    out.push(s.rect(0.2, -0.6, 0.07, 0.07, 1, SEAL));
  }
  return out;
}
/** 挂轴墙（贴后墙）：每条挂轴是裱边、宣纸画心、上面一根细天杆、下面一根粗地轴，画心里是字、山水或者墨竹，都盖着红印 */
function scrollWall(r: Rm): void {
  const parts: Part[] = [], B = r.B;
  SCROLLS.forEach(([x, w, h, kind, m], i) => {
    const y = SCROLL_Y, { pw, ph, py } = paperOf(w, h);
    parts.push({ g: 'box', p: [x, y, B + 0.02], s: [w, h, 0.04], c: MOUNTS[m] }, { g: 'box', p: [x, py, B + 0.03], s: [pw, ph, 0.06], c: XUAN }, /* 画心比裱边窄一圈、偏下一点 */
      { g: 'cyl', p: [x, y + h / 2 + 0.02, B + 0.035], s: [0.02, w + 0.04, 0.02], c: '#5d4037', rz: P / 2 }, { g: 'cyl', p: [x, y - h / 2 - 0.025, B + 0.035], s: [0.03, w + 0.14, 0.03], c: '#3e2723', rz: P / 2 },
      ...scrollInk(upright(x, py, B + 0.06), kind, pw, i));
  });
  r.items.push({ n: 'hanging scroll wall', layer: 'wall', parts });
}

/**
 * 书画长案（2.4 × 0.9，台面 0.82 高）：红木的案面、四条方腿、前后两根横枨；案上铺一块深色毛毡，毡上一张宣纸，左右压一对镇纸，右边砚台（一汪墨）、笔洗、笔搁上搁着一支毛笔。
 * practice 是学生那一张：纸上一格格红色的米字格，字写在格子里，旁边摊着一本字帖。
 */
function longDesk(practice: boolean): Part[] {
  const top = 0.82, out: Part[] = [bx(0, top - 0.06, 0, 2.4, 0.06, 0.9, ROSE), ...[[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([i, k]) => bx(i * 1.1, 0, k * 0.36, 0.07, top - 0.06, 0.07, ROSE)),
    bx(0, 0.12, 0.36, 2.13, 0.05, 0.04, ROSE), bx(0, 0.12, -0.36, 2.13, 0.05, 0.04, ROSE),
    bx(-0.15, top, 0, 1.6, 0.01, 0.72, FELT), bx(-0.15, top + 0.01, 0.02, 1.1, 0.004, 0.62, XUAN),
    bx(-0.15, top + 0.014, -0.255, 1.0, 0.02, 0.035, '#5d4037'), bx(-0.15, top + 0.014, 0.295, 1.0, 0.02, 0.035, '#5d4037'),
    bx(0.85, top, -0.15, 0.24, 0.04, 0.32, '#2b2b2b'), bx(0.85, top + 0.04, -0.2, 0.16, 0.004, 0.13, '#0d0d0d'), bx(0.85, top, 0.06, 0.16, 0.03, 0.04, '#9e9e9e'), { g: 'cyl', p: [0.83, top + 0.045, 0.06], s: [0.01, 0.26, 0.01], c: '#8d6e4a', rz: P / 2 }, el(0.68, top + 0.045, 0.06, 0.04, 0.014, 0.014, INK)];
  const s = lying(-0.15, top + 0.014, 0.02);
  if (!practice) { /* 书法家正在写的那一张：三行大字，第三行只写了两个 */
    [[0.25, 3], [0, 3], [-0.25, 2]].forEach(([u, n], c) => { for (let j = 0; j < n; j++) out.push(...glyph(s, u, 0.18 - j * 0.18, c * 3 + j + 2, 0, 1.4)); });
    out.push(cy(0.85, top, 0.25, 0.08, 0.07, '#8fb8c9')); /* 笔洗 */
  } else {
    for (let i = 0; i <= 4; i++) out.push(s.rect(-0.44 + i * 0.22, 0, 0.008, 0.44, 0, '#d84a3a'));
    for (let j = 0; j <= 2; j++) out.push(s.rect(0, -0.22 + j * 0.22, 0.88, 0.008, 0, '#d84a3a'));
    [[-0.33, 0.11], [-0.11, 0.11], [0.11, 0.11], [-0.33, -0.11], [-0.11, -0.11]].forEach(([u, v], j) => out.push(...glyph(s, u, v, j, 1, 1.2)));
    out.push(bx(0.85, top, 0.24, 0.3, 0.012, 0.2, '#e9dfc8'), ...glyph(lying(0.85, top + 0.012, 0.24), 0, 0, 1, 0, 0.9)); /* 摊开的字帖 */
  }
  return out;
}

/** 落地笔架上挂着几支笔：上梁七支（最右边一支是写大字的斗笔），下梁六支小楷 */
export const BRUSHES_TOP = 7, BRUSHES_LOW = 6;
/** 落地笔架（1.0 × 0.36，1.67 高，正面朝 +z）：木底座、两根立柱、上下两根横梁，梁下挂着一支支毛笔：笔杆朝上、笔头朝下 */
function brushRack(): Part[] {
  const W = '#5d4037', out: Part[] = [bx(0, 0, 0, 1.0, 0.06, 0.36, W), bx(-0.46, 0.06, 0, 0.05, 1.56, 0.05, W), bx(0.46, 0.06, 0, 0.05, 1.56, 0.05, W), bx(0, 1.62, 0, 1.0, 0.05, 0.07, W), bx(0, 0.98, 0, 0.92, 0.04, 0.06, W)];
  for (let j = 0; j < BRUSHES_TOP; j++) { const big = j === BRUSHES_TOP - 1, r = big ? 0.03 : 0.012 + (j % 3) * 0.003, len = big ? 0.3 : 0.22 + (j % 3) * 0.05, x = -0.36 + j * 0.12;
    out.push(cy(x, 1.62 - len, 0, r, len, ['#c9a36b', '#3e2723', '#8d6e4a'][j % 3]), el(x, 1.62 - len - 0.04, 0, r * 1.6, 0.05, r * 1.6, j % 2 ? '#f0e2c0' : INK)); }
  for (let j = 0; j < BRUSHES_LOW; j++) { const len = 0.16 + (j % 2) * 0.06, x = -0.3 + j * 0.12;
    out.push(cy(x, 0.98 - len, 0, 0.01, len, ['#8d6e4a', '#c9a36b'][j % 2]), el(x, 0.98 - len - 0.03, 0, 0.014, 0.035, 0.014, j % 3 ? INK : '#f0e2c0')); }
  return out;
}

/** 宣纸架（1.8 × 0.46，1.94 高，背朝 -z 靠墙）：两块侧板、顶板，四层隔板，每层一摞摞宣纸（腰上一道红纸条）和横躺着的纸卷，还有一摞洒金的红纸 */
function paperRack(): Part[] {
  const W = '#8a6442', out: Part[] = [bx(-0.88, 0, 0, 0.04, 1.9, 0.46, W), bx(0.88, 0, 0, 0.04, 1.9, 0.46, W), bx(0, 1.9, 0, 1.8, 0.04, 0.46, W)];
  [0.08, 0.55, 1.02, 1.48].forEach((y, i) => {
    const t = y + 0.03, hh = 0.1 + (i % 2) * 0.05;
    out.push(bx(0, y, 0, 1.72, 0.03, 0.44, W), bx(0.42, t, 0, 0.7, hh, 0.36, i === 2 ? '#b8402e' : i === 1 ? '#efe3c6' : XUAN), bx(0.42, t + hh * 0.3, 0, 0.72, 0.04, 0.37, i === 2 ? '#f2c94c' : '#c62828'));
    for (const [z, c] of [[-0.1, XUAN], [0.08, '#efe3c6']] as [number, string][]) out.push({ g: 'cyl', p: [-0.42, t + 0.065, z], s: [0.065, 0.74, 0.065], c, rz: P / 2 });
  });
  return out;
}

/** 画缸（青花瓷，半径 0.3、0.62 高）：缸身白、腰上一圈蓝、蓝口沿；里面斜插着六卷卷好的画，轴头是深色的 */
function scrollJar(): Part[] {
  const out: Part[] = [cy(0, 0, 0, 0.3, 0.62, '#eef2f6'), cy(0, 0.38, 0, 0.305, 0.1, '#2f5f9e'), cy(0, 0.62, 0, 0.27, 0.03, '#2f5f9e')];
  for (let k = 0; k < 6; k++) { const a = (k * P) / 3, d = 0.12, len = 0.7 + (k % 3) * 0.1, x = d * Math.sin(a), z = d * Math.cos(a), t = 0.12;
    out.push({ g: 'cyl', p: [x, 0.3 + len / 2, z], s: [0.035, len, 0.035], c: k % 2 ? XUAN : '#efe3c6', rx: t * Math.cos(a), rz: -t * Math.sin(a) },
      sp(x - (len / 2 + 0.02) * Math.sin(-t * Math.sin(a)), 0.3 + len + 0.02, z + (len / 2 + 0.02) * Math.sin(t * Math.cos(a)), 0.04, '#3e2723')); }
  return out;
}

/** 一把红木椅（正面朝 +z）：座面、四条腿、两根后柱、搭脑和一块靠背板，全是一个颜色 */
const woodChair = (c: string): Part[] => [bx(0, 0.42, 0, 0.48, 0.05, 0.46, c), ...[[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([i, k]) => bx(i * 0.2, 0, k * 0.19, 0.04, 0.42, 0.04, c)),
  bx(-0.2, 0.47, -0.21, 0.04, 0.55, 0.04, c), bx(0.2, 0.47, -0.21, 0.04, 0.55, 0.04, c), bx(0, 0.98, -0.21, 0.52, 0.05, 0.05, c), bx(0, 0.47, -0.215, 0.18, 0.5, 0.03, c)];
/** 茶几一套（2.16 × 0.97）：矮茶几上一只竹茶盘、一把紫砂壶、四只白杯；后面一只小炉子烧着一壶水；左右两把红木椅面对面（左边是店主泡茶坐的） */
function teaSet(): Part[] {
  return [bx(0, 0.44, 0, 1.0, 0.06, 0.6, ROSE), ...[[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([i, k]) => bx(i * 0.44, 0, k * 0.24, 0.06, 0.44, 0.06, ROSE)),
    bx(0, 0.5, 0, 0.56, 0.03, 0.34, '#a5793f'), el(-0.12, 0.6, 0, 0.08, 0.07, 0.08, '#7a3b28'), cy(-0.12, 0.66, 0, 0.025, 0.02, '#5a2a1c'), cy(-0.03, 0.59, 0, 0.012, 0.07, '#7a3b28', { rz: -0.9 }),
    ...[0.06, 0.16].flatMap((x) => [-0.07, 0.07].map((z) => cy(x, 0.53, z, 0.03, 0.04, '#fafafa'))),
    cy(0, 0, -0.55, 0.12, 0.3, '#8d6e63'), cy(0, 0.3, -0.55, 0.09, 0.02, '#ff7043', { glow: true }), el(0, 0.4, -0.55, 0.1, 0.08, 0.1, '#b8bec6'), cy(0, 0.48, -0.55, 0.02, 0.03, '#22252b'),
    ...at(woodChair(ROSE), -0.85, 0, P / 2), ...at(woodChair(ROSE), 0.85, 0, -P / 2)];
}
/** 一盆青花瓷盆里的竹子：三竿竹子、三团竹叶（叫“绿植”：屋里能做的事“浇点水”认这个名字） */
const bambooPot = (): Part[] => [cy(0, 0, 0, 0.22, 0.4, '#eef2f6'), cy(0, 0.12, 0, 0.225, 0.1, '#2f5f9e'), cy(0, 0.4, 0, 0.2, 0.02, '#4a3526'),
  ...([[-0.06, 0.02, 1.5], [0.05, -0.04, 1.75], [0.08, 0.06, 1.3]] as [number, number, number][]).flatMap(([x, z, hh], i) => [cy(x, 0.42, z, 0.022, hh, '#6b8f3a'), el(x + (i - 1) * 0.12, 0.32 + hh, z, 0.2, 0.12, 0.14, i % 2 ? '#3f7d3a' : '#4f8a3a')])];
/** 宫灯（挂在天花上，最低处离地 2.3 米）：吊绳、深红的上下盖、亮着的灯身、一缕红穗子 */
const palaceLantern = (x: number, z: number, h: number): Part[] => [cy(x, h - 0.4, z, 0.008, 0.4, '#3e2723'), cy(x, h - 0.48, z, 0.2, 0.08, '#6d2b1e'), cy(x, h - 0.9, z, 0.18, 0.42, '#e8a85a', { glow: true }),
  cy(x, h - 0.98, z, 0.2, 0.08, '#6d2b1e'), cy(x, h - 1.28, z, 0.02, 0.3, SEAL)];

/** 国画 · 书法里两张书画长案的位置：书法家那张、学生那张 */
export const DESK_A: [number, number] = [-2.6, -1.7], DESK_B: [number, number] = [-1.4, 1.5];
/**
 * studio/ink 国画 · 书法：12 × 8 × 3.6，宣纸色的墙、深色木地板。门在右墙 z = 2。
 * 后墙：左边挂轴墙，右边画缸、宣纸架，右后角一盆竹子。左墙靠后一个落地笔架。中间偏左两张书画长案：后面那张书法家站着写，前面那张学生坐着练。右后是茶几（地上铺一块地毯）。
 * 右前方空着：玩家进门站的地方；左墙前半截空着：装扮摆大件的地方。
 * 上班的两个位置排在最前面：行当表是“画师、画室店主”，所以先是站在长案后面写字的书法家（夜里留他），再是坐在茶几边泡茶的店主。
 */
export function inkStudio(): Rm {
  const r = new Rm(12, 8, 3.6); r.own = true; r.wall = '#efe8da'; r.floor = '#8c6e52'; r.light = { amb: 1.1, point: 7, tint: '#fff3df' };
  scrollWall(r);
  r.put('scroll jar', scrollJar(), 1.7, -3.45).put('rice paper rack', paperRack(), 3.4, r.B + 0.24).put('Potted plant', bambooPot(), 5.4, -3.4);
  r.put('brush rack', brushRack(), -5.55, -2.9, P / 2);
  r.put('calligraphy table', longDesk(false), ...DESK_A).put('calligraphy table', [...longDesk(true), ...at(stool(ROSE), 0, -0.78)], ...DESK_B);
  r.flat('Rug', 3.6, -1.25, 2.6, 1.6, '#7a3b2e').put('tea table', teaSet(), 3.6, -1.2);
  r.ceil('palace lantern', palaceLantern(DESK_A[0], DESK_A[1], r.h)).ceil('palace lantern', palaceLantern(DESK_B[0], DESK_B[1], r.h));
  /* 人：书法家站在长案后面面朝镜头写字，店主坐在茶几左边泡茶；学生坐在前面那张长案后面练字，一个客人站在书法家对面看他写，两个看挂轴（一个拿手机拍），对面椅子上坐着喝茶的客人 */
  r.who(DESK_A[0], -2.5, { staff: true, ry: 0 }).sit(2.75, -1.2, P / 2, { staff: true });
  r.sit(DESK_B[0], DESK_B[1] - 0.78, 0).who(DESK_A[0], -0.85, { ry: P }).who(-4.4, -3.25, { ry: P }).who(-1.0, -3.25, { ry: P, hold: 'phone' }).sit(4.45, -1.2, -P / 2);
  /* 背景人：一个在宣纸架前挑纸，一个在笔架前看笔 */
  r.ex(3.4, -3.0, { ry: P }).ex(-4.75, -2.75, { ry: -P / 2 });
  return r;
}

// ── 油画批发 · 外贸订单 ──
const EASEL_WOOD = '#8a6442';
/** 流水画架上那幅画的大小（竖的）：宽、高；画布下沿搁在 0.74 高的托板上 */
export const LINE_W = 0.62, LINE_H = 0.8, LEDGE = 0.74;
/** 六个流水画架的 x（从左到右画到第 0–5 步）、画架所在的 z；画工坐在画架前 0.75 米的圆凳上 */
export const LINE_X = [-5.6, -4.2, -2.8, -1.4, 0, 1.4], LINE_Z = -2.1, SEAT_DZ = 0.75;
/**
 * 一个流水画架（在自己的坐标里画布朝 +z，画工坐在 +z 那一边面朝画）：两条前腿、一条斜撑的后腿、托板、上面的夹子；画布上是画到第 stage 步的向日葵；
 * 画工的圆凳在 (0, 0.75)；右手边一张小颜料台，上面一块调色板、三团颜料、一个笔筒。
 */
function lineEasel(stage: number): Part[] {
  const cz = 0.1, front = cz + 0.015;
  return [bx(-0.3, 0, 0.05, 0.05, 1.75, 0.05, EASEL_WOOD), bx(0.3, 0, 0.05, 0.05, 1.75, 0.05, EASEL_WOOD), { g: 'box', p: [0, 0.765, -0.2], s: [0.05, 1.55, 0.05], c: EASEL_WOOD, rx: 0.3 },
    bx(0, LEDGE - 0.04, 0.08, 0.72, 0.04, 0.12, EASEL_WOOD), bx(0, LEDGE + LINE_H - 0.02, 0.12, 0.14, 0.05, 0.06, EASEL_WOOD),
    bx(0, LEDGE, cz, LINE_W, LINE_H, 0.03, CANVAS_WHITE), ...sunflowers(upright(0, LEDGE + LINE_H / 2, front), LINE_W, LINE_H, stage),
    ...at(stool('#5d7fa3'), 0, SEAT_DZ), bx(0.5, 0, 0.35, 0.3, 0.62, 0.3, '#6d4c41'), el(0.5, 0.635, 0.35, 0.13, 0.012, 0.1, '#e3cfa6'),
    ...[OCHRE, VASE, PETAL].map((c, i) => sp(0.44 + i * 0.05, 0.65, 0.33 + (i % 2) * 0.04, 0.02, c)), cy(0.58, 0.62, 0.42, 0.04, 0.12, '#b8bec6')];
}
/** 成品墙：三排，每排七幅同一幅画（上排湖景帆船、中排向日葵、下排田园），一排一种框：[画的是什么, 中心高度, 框的颜色] */
export const WALL_ROWS: [Design, number, string][] = [['sea', 3.1, '#ece7dc'], ['sun', 2.15, '#c9a04a'], ['hill', 1.2, '#6d4c41']];
export const WALL_COLS = 7, WALL_X0 = -6.6, WALL_DX = 1.3, PIC_W = 0.9, PIC_H = 0.66;
function finishedWall(r: Rm): void {
  const parts: Part[] = [];
  for (const [d, y, frame] of WALL_ROWS) for (let i = 0; i < WALL_COLS; i++) { const x = WALL_X0 + i * WALL_DX;
    parts.push({ g: 'box', p: [x, y, r.B + 0.02], s: [PIC_W + 0.14, PIC_H + 0.14, 0.04], c: frame }, { g: 'box', p: [x, y, r.B + 0.025], s: [PIC_W, PIC_H, 0.05], c: CANVAS_WHITE }, ...DESIGNS[d](upright(x, y, r.B + 0.05), PIC_W, PIC_H)); }
  r.items.push({ n: 'finished works wall', layer: 'wall', parts });
}
/** 订单板上的订单：三列三行，白、黄、粉、浅蓝轮着；有三张贴着一小块样画的颜色 */
export const ORDERS = 9, ORDER_COLS = ['#fafafa', '#fff3b0', '#f8d0dc', '#d6ecf5'];
/** 订单板（贴后墙，1.6 × 1.1）：铝边框、软木板，钉着九张订单，每张两行字（只是灰条）、一个红图钉 */
function orderBoard(r: Rm, x: number, y: number): void {
  const B = r.B, parts: Part[] = [{ g: 'box', p: [x, y, B + 0.0125], s: [1.66, 1.16, 0.025], c: '#8a9099' }, { g: 'box', p: [x, y, B + 0.015], s: [1.6, 1.1, 0.03], c: '#b98a5a' }], s = upright(x, y, B + 0.03);
  for (let i = 0; i < ORDERS; i++) { const u = ((i % 3) - 1) * 0.5, v = (1 - Math.floor(i / 3)) * 0.34;
    parts.push(s.rect(u, v, 0.38, 0.28, 0, ORDER_COLS[i % 4]), s.rect(u, v + 0.05, 0.28, 0.018, 1, '#6b7078'), s.rect(u - 0.03, v - 0.01, 0.22, 0.018, 1, '#6b7078'), s.dot(u, v + 0.12, 0.018, 2, '#e53935'));
    if (i % 3 === 1) parts.push(s.rect(u + 0.1, v - 0.08, 0.1, 0.07, 1, [OCHRE, SEA, '#5f9e4f'][Math.floor(i / 3)])); }
  r.items.push({ n: 'work order board', layer: 'wall', parts });
}
/**
 * 打卷台（2.4 × 0.9，台面 0.85 高）：左边一摞从内框上拆下来的画布（最上面那张是画好的向日葵），中间一幅湖景正从后沿往前卷、卷好的一截搁在后沿，
 * 一卷封箱胶带；右边三根装好画的牛皮纸筒；台子右头立着一大卷牛皮纸。
 */
function rollDesk(): Part[] {
  const top = 0.85, out: Part[] = [...table(2.4, 0.9, top, '#c8b28e', '#6b7078')];
  for (let k = 0; k < 5; k++) out.push(bx(-0.75, top + k * 0.008, 0, 0.86 - k * 0.02, 0.008, 0.66 - k * 0.02, [CANVAS_WHITE, '#e8e1d2'][k % 2]));
  out.push(...sunflowers(lying(-0.75, top + 0.04, 0), 0.78, 0.58));
  out.push(bx(0.2, top, 0.05, 0.8, 0.004, 0.55, CANVAS_WHITE), ...seascape(lying(0.2, top + 0.004, 0.05), 0.8, 0.55), { g: 'cyl', p: [0.2, top + 0.06, -0.28], s: [0.06, 0.84, 0.06], c: '#e8dcc4', rz: P / 2 });
  out.push(cy(-0.25, top, 0.3, 0.06, 0.05, '#c9a36b'));
  for (const [x, y] of [[0.95, 0.07], [1.1, 0.07], [1.025, 0.07 + 0.07 * Math.sqrt(3)]]) out.push({ g: 'cyl', p: [x, top + y, 0], s: [0.07, 0.8, 0.07], c: '#c9a36b', rx: P / 2 }, { g: 'cyl', p: [x, top + y, 0.41], s: [0.075, 0.02, 0.075], c: '#3a3d45', rx: P / 2 });
  out.push(cy(1.38, 0, -0.2, 0.12, 1.0, '#c9a36b'), cy(1.38, 1.0, -0.2, 0.04, 0.01, '#8d6e4a'));
  return out;
}
/** 晾画架（在自己的坐标里宽 1.6、深 0.5、2.1 高，画朝 +z）：两根带脚的立柱、上下两根横杆，每根杆下夹着两幅刚画好的画（每幅两个黑夹子）。design：晾的是哪一幅 */
export const RACK_PIC: [number, number] = [0.5, 0.62];
function dryRack(design: Design): Part[] {
  const W = EASEL_WOOD, [cw, ch] = RACK_PIC, out: Part[] = [bx(-0.78, 0, 0, 0.06, 0.04, 0.5, W), bx(0.78, 0, 0, 0.06, 0.04, 0.5, W), bx(-0.78, 0.04, 0, 0.05, 2.06, 0.05, W), bx(0.78, 0.04, 0, 0.05, 2.06, 0.05, W),
    bx(0, 2.02, 0, 1.61, 0.04, 0.05, W), bx(0, 1.12, 0, 1.61, 0.04, 0.05, W)];
  for (const bar of [2.02, 1.12]) for (const x of [-0.38, 0.38]) {
    const y = bar - 0.03 - ch / 2;
    out.push({ g: 'box', p: [x, y, 0.045], s: [cw, ch, 0.03], c: CANVAS_WHITE }, ...DESIGNS[design](upright(x, y, 0.06), cw, ch),
      bx(x - 0.16, bar - 0.06, 0.075, 0.04, 0.08, 0.03, '#22252b'), bx(x + 0.16, bar - 0.06, 0.075, 0.04, 0.08, 0.03, '#22252b'));
  }
  return out;
}
/** 车间的日光灯（挂在天花上）：灰色灯罩、一根亮着的灯管 */
const tubeLight = (x: number, z: number, h: number): Part[] => [bx(x, h - 0.08, z, 2.5, 0.06, 0.22, '#d9dde2'), bx(x, h - 0.12, z, 2.4, 0.04, 0.16, '#f4f9ff', { glow: true })];

/**
 * studio/wholesale 油画批发 · 外贸订单：15 × 9 × 4，白墙、水泥地。门在右墙 z = 2.5。
 * 后墙：左边成品墙（三排二十一幅），右边订单板；右后角打卷台。中间一排六个流水画架（底下铺一块沾满颜料的旧帆布），画工都背对镜头坐着、面朝自己的画。
 * 左墙前半截两个晾画架（画朝屋里）。前面一条长凳。右前方空着：玩家进门站的地方。
 * 上班的两个位置排在最前面：行当表是“画师、画室店主”，所以先是第一个画架前的画工（夜里留他赶货），再是拿着单子沿着画工背后来回走的老板。
 */
export function copyLine(): Rm {
  const r = new Rm(15, 9, 4); r.own = true; r.wall = '#f1ece2'; r.floor = '#a09a90'; r.light = { amb: 1.2, point: 8, tint: '#fff8ec' };
  finishedWall(r); orderBoard(r, 3.1, 2.0);
  r.put('roll-up table', rollDesk(), 5.4, -3.6);
  r.items.push({ n: 'old canvas', layer: 'flat', parts: [{ g: 'box', p: [-2.0, 0.012, -1.85], s: [8.2, 0.02, 1.8], c: '#cfc6b3' },
    ...([[-5.0, -1.4, OCHRE], [-3.3, -2.3, VASE], [-1.9, -1.2, PETAL], [-0.6, -2.2, TABLE_BROWN], [0.9, -1.5, SEA], [1.8, -2.4, LEAF]] as [number, number, string][]).map(([x, z, c], i) => cy(x, 0.022, z, 0.06 + (i % 3) * 0.03, 0.004, c))] });
  LINE_X.forEach((x, k) => r.put('production easel', lineEasel(k), x, LINE_Z));
  r.put('painting drying rack', dryRack('sun'), r.L + 0.26, -0.4, P / 2).put('painting drying rack', dryRack('sea'), r.L + 0.26, 1.6, P / 2);
  r.put('bench', benchSeat(2.0, '#8a6442'), -3.4, 3.55);
  r.ceil('fluorescent light', tubeLight(-3.6, LINE_Z + 0.3, r.h)).ceil('fluorescent light', tubeLight(0, LINE_Z + 0.3, r.h));
  /* 人：第一个画架前的画工（上班的），老板沿着画工背后来回走、到头面朝画工；外商站在晾画架前拿手机拍样，一个客人在另一个晾画架前挑，
     一个游客站在后面看画工画，一个跟单的在看订单板，一个客人在打卷台前等着自己那批画卷好，一个坐在长凳上等货的 */
  r.sit(LINE_X[0], LINE_Z + SEAT_DZ, P, { staff: true }).who(-5.2, -0.45, { staff: true, ry: P / 2, walk: [2.0, -0.45, P] });
  r.who(-6.35, -0.4, { ry: -P / 2, hold: 'phone' }).who(-6.35, 1.6, { ry: -P / 2 }).who(-1.6, 0.5, { ry: P }).who(3.1, -3.75, { ry: P }).who(4.4, -2.55, { ry: P }).sit(-3.0, 3.55, P);
  /* 背景人：另外五个画工坐在自己的画架前，一个店员站在打卷台前卷画 */
  LINE_X.slice(1).forEach((x) => r.exs(x, LINE_Z + SEAT_DZ, P));
  r.ex(5.6, -2.65, { ry: P });
  return r;
}

// ── 壁画 · 墙绘 ──
const STEEL = '#9aa3ad', ALU = '#b8bec6';
/** 壁画的白底、天的蓝、炭笔轮廓的深灰、放大格子的浅灰 */
export const PRIMER = '#f4f1ea', MURAL_SKY = '#86c5e8', OUTLINE = '#4a4a4a', GRID = '#cdc6b8';
/** 壁画在后墙上的范围：[左, 右, 下, 上]（米） */
export const MURAL: [number, number, number, number] = [-6.1, 4.9, 0.5, 4.0];
/** 画到哪儿了：这条线左边是上好色的风景，右边只有炭笔的轮廓和放大用的格子（天空已经往右刷出去一截） */
export const MURAL_EDGE = -0.2;
/** 左半边画好的那几栋楼：[中心 x, 宽, 楼顶高]；右半边还只有轮廓的那几栋 */
export const PAINTED_TOWERS: [number, number, number][] = [[-2.6, 0.4, 3.2], [-2.0, 0.5, 3.55], [-1.4, 0.35, 3.0], [-0.8, 0.45, 3.35]];
export const OUTLINE_TOWERS: [number, number, number][] = [[2.3, 0.5, 3.3], [3.0, 0.6, 3.7], [3.7, 0.45, 3.1], [4.35, 0.5, 3.5]];
/** 在画的壁画（贴后墙）：一整块打了白底的墙，左半边画好了，右半边是轮廓线和格子 */
function mural(r: Rm): void {
  const [x0, x1, y0, y1] = MURAL, e = MURAL_EDGE, lx = (x0 + e) / 2, lw = e - x0, rx = (e + x1) / 2, rw = x1 - e;
  const parts: Part[] = [{ g: 'box', p: [(x0 + x1) / 2, (y0 + y1) / 2, r.B + 0.015], s: [x1 - x0 + 0.1, y1 - y0 + 0.1, 0.03], c: PRIMER }], s = upright(0, 0, r.B + 0.03);
  /* 左半边：天（上面一道深一点的蓝）、太阳、三团云、三座山、一片绿地、一片海、四栋楼（每栋两扇亮窗）、四道浪花、一条帆船；右边那截先刷上去的天 */
  parts.push(s.rect(lx, 3.2, lw, 1.6, 0, MURAL_SKY), s.rect(lx, 3.8, lw, 0.4, 1, '#5fa8d8'), s.rect(e + 0.5, 3.55, 1.0, 0.9, 1, MURAL_SKY), s.dot(-5.5, 3.45, 0.28, 2, '#ffd54f'),
    s.dot(-2.2, 3.35, 0.22, 2, '#ffffff'), s.dot(-1.9, 3.4, 0.26, 2, '#ffffff'), s.dot(-3.5, 3.05, 0.2, 2, '#ffffff'),
    s.peak(-4.6, 2.4, 1.4, 1, '#4f9a4a'), s.peak(-3.0, 2.3, 1.1, 2, '#6cb35a'), s.peak(-1.3, 2.35, 0.9, 1, '#4f9a4a'),
    s.rect(lx, 1.9, lw, 1.0, 3, '#9ccc65'), s.rect(lx, 0.95, lw, 0.9, 3, '#2f7fb8'));
  PAINTED_TOWERS.forEach(([x, w, t], i) => parts.push(s.rect(x, (2.0 + t) / 2, w, t - 2.0, 4, ['#eceff1', '#b0bec5', '#90caf9', '#ffffff'][i]), s.rect(x, t - 0.3, w * 0.5, 0.12, 5, '#fff3c4'), s.rect(x, t - 0.7, w * 0.5, 0.12, 5, '#fff3c4')));
  for (const [x, y, w] of [[-4.8, 1.0, 0.5], [-3.6, 0.8, 0.6], [-2.0, 1.1, 0.5], [-1.0, 0.75, 0.4]]) parts.push(s.rect(x, y, w, 0.03, 4, '#e8f4fb'));
  parts.push(s.rect(-4.0, 1.2, 0.5, 0.12, 5, '#6d4c41'), s.peak(-4.0, 1.42, 0.3, 4, '#fafafa'));
  /* 右半边：放大用的格子（浅灰），上面是炭笔的轮廓：天际线、湖岸线、一座山的两道坡、四栋楼的框、一条船、三道浪 */
  for (let i = 1; i <= 8; i++) parts.push(s.rect(e + i * 0.6, (y0 + y1) / 2, 0.02, y1 - y0, 0, GRID));
  for (let j = 1; j <= 6; j++) parts.push(s.rect(rx, 0.5 + j * 0.5, rw, 0.02, 0, GRID));
  parts.push(s.rect(rx, 2.4, rw, 0.03, 1, OUTLINE), s.rect(rx, 1.4, rw, 0.03, 1, OUTLINE), s.rect(0.65, 2.7, Math.hypot(0.7, 0.6), 0.03, 1, OUTLINE, Math.atan2(0.6, 0.7)), s.rect(1.4, 2.7, Math.hypot(0.8, 0.6), 0.03, 1, OUTLINE, -Math.atan2(0.6, 0.8)));
  for (const [x, w, t] of OUTLINE_TOWERS) parts.push(s.rect(x - w / 2, (2.4 + t) / 2, 0.03, t - 2.4, 1, OUTLINE), s.rect(x + w / 2, (2.4 + t) / 2, 0.03, t - 2.4, 1, OUTLINE), s.rect(x, t, w, 0.03, 1, OUTLINE));
  for (const [x, y, w] of [[3.2, 1.0, 0.5], [3.2, 0.9, 0.4], [1.0, 0.9, 0.4], [2.2, 1.1, 0.5], [4.2, 0.75, 0.4]]) parts.push(s.rect(x, y, w, 0.03, 1, OUTLINE));
  r.items.push({ n: 'mural in progress', layer: 'wall', parts });
}
/** 脚手架的平台面有多高：站在上面画画的画师就站在这个高度 */
export const DECK = 1.5;
/**
 * 移动脚手架（2.64 × 0.74，3.2 高）：四根钢管立杆装着脚轮，底下、平台下、齐腰各一圈横杆，正面一根斜撑，左头三根横杆当爬梯；
 * 平台是两块木跳板加一圈黄色踢脚板，板上放着一桶天蓝的漆和一个滚筒。
 */
function scaffold(): Part[] {
  const out: Part[] = [], X = 1.25, Zp = 0.3, r = 0.025, lo = 0.3, mid = DECK - 0.07;
  for (const i of [-1, 1]) for (const k of [-1, 1]) out.push(cy(i * X, 0.14, k * Zp, r, 3.06, STEEL), wheel(i * X, 0.07, k * Zp, 0.07, 0.05, '#22252b'));
  for (const y of [lo, mid, 2.5]) for (const k of [-1, 1]) out.push({ g: 'cyl', p: [0, y, k * Zp], s: [r, 2 * X, r], c: STEEL, rz: P / 2 });
  for (const y of [lo, mid, 0.6, 0.9, 1.2]) out.push({ g: 'cyl', p: [-X, y, 0], s: [r, 2 * Zp, r], c: STEEL, rx: P / 2 });
  out.push({ g: 'cyl', p: [X, mid, 0], s: [r, 2 * Zp, r], c: STEEL, rx: P / 2 }, { g: 'cyl', p: [0, (lo + mid) / 2, Zp], s: [r * 0.8, Math.hypot(2 * X, mid - lo), r * 0.8], c: STEEL, rz: -Math.atan2(2 * X, mid - lo) });
  out.push(bx(0, DECK - 0.05, -0.15, 2.6, 0.05, 0.28, '#c9a36b'), bx(0, DECK - 0.05, 0.15, 2.6, 0.05, 0.28, '#b98f5a'),
    bx(0, DECK, 0.31, 2.6, 0.12, 0.02, '#f2c200'), bx(0, DECK, -0.31, 2.6, 0.12, 0.02, '#f2c200'), bx(-1.31, DECK, 0, 0.02, 0.12, 0.64, '#f2c200'), bx(1.31, DECK, 0, 0.02, 0.12, 0.64, '#f2c200'),
    cy(0.8, DECK, 0.1, 0.12, 0.22, '#f4f4f1'), cy(0.8, DECK + 0.22, 0.1, 0.1, 0.006, MURAL_SKY), { g: 'cyl', p: [0.4, DECK + 0.04, 0.15], s: [0.04, 0.22, 0.04], c: '#5fa8d8', rz: P / 2 });
  return out;
}
/** 人字梯（0.5 宽，1.8 高）：前后两对铝梯腿斜着撑开，前面三级踏板，顶上一块平台板，平台上一个小漆桶 */
function stepLadder(): Part[] {
  const H = 1.8, A = 0.35, L = Math.hypot(H, A), a = Math.atan2(A, H), out: Part[] = [];
  for (const i of [-1, 1]) out.push({ g: 'box', p: [i * 0.22, H / 2 + 0.006, A / 2], s: [0.04, L, 0.05], c: ALU, rx: -a }, { g: 'box', p: [i * 0.22, H / 2 + 0.006, -A / 2], s: [0.04, L, 0.05], c: ALU, rx: a });
  for (const y of [0.45, 0.9, 1.35]) out.push(bx(0, y - 0.015, A * (1 - y / H), 0.44, 0.03, 0.09, ALU));
  out.push(bx(0, H, 0, 0.5, 0.04, 0.22, '#6b7078'), cy(0.05, H + 0.04, 0, 0.07, 0.12, '#f4f4f1'));
  return out;
}
/** 油漆桶堆（1.0 × 0.7）：后排三只、上面两只、顶上一只盖着盖的大桶（白桶身，盖子的颜色就是里面的漆色）；前排两只开着盖，露出蓝、黄两种漆，一只里插着一根搅漆棍 */
function paintPile(): Part[] {
  const out: Part[] = [], R = 0.16, H = 0.32, lids = ['#5fa8d8', '#9ccc65', '#f2b705', '#e57373', '#2f7fb8', '#6cb35a'];
  ([[-0.34, 0], [0, 0], [0.34, 0], [-0.17, 1], [0.17, 1], [0, 2]] as [number, number][]).forEach(([x, lvl], i) => { const y = lvl * (H + 0.02); out.push(cy(x, y, -0.1, R, H, '#eceff1'), cy(x, y + H, -0.1, R + 0.005, 0.02, lids[i])); });
  for (const [x, c] of [[-0.2, '#5fa8d8'], [0.2, '#f2b705']] as [number, string][]) out.push(cy(x, 0, 0.3, 0.14, 0.28, '#eceff1'), cy(x, 0.28, 0.3, 0.125, 0.006, c));
  out.push({ g: 'cyl', p: [-0.16, 0.42, 0.3], s: [0.012, 0.45, 0.012], c: '#c9a36b', rz: -0.35 });
  return out;
}
/** 一个三脚架：三条斜腿往外撑开（腿底离中心 0.31），一根中杆到 top */
const tripod = (top: number): Part[] => [...[0, 1, 2].flatMap((i) => at([{ g: 'cyl', p: [0, 0.52, 0.16], s: [0.015, 1.05, 0.015], c: '#22252b', rx: -0.3 }], 0, 0, (i * 2 * P) / 3)), cy(0, 0.3, 0, 0.02, top - 0.3, '#22252b')];
/** 投影仪（三脚架上，1.37 高）：一台灰色的投影仪，镜头朝后墙（-z）亮着：墙上右半边那些轮廓就是照着投上去的影子描的 */
const projector = (): Part[] => [...tripod(1.25), bx(0, 1.25, 0, 0.3, 0.12, 0.26, '#cfd3d8'), { g: 'cyl', p: [0.06, 1.31, -0.14], s: [0.045, 0.04, 0.045], c: '#22252b', rx: P / 2 },
  { g: 'cyl', p: [0.06, 1.31, -0.163], s: [0.035, 0.006, 0.035], c: '#fff7d6', glow: true, rx: P / 2 }, bx(-0.08, 1.27, 0.132, 0.1, 0.06, 0.006, '#6b7078')];
/** 工作灯（三脚架上，1.66 高）：一根横杆架着两盏方头的黄色泛光灯，亮的那面朝后墙，照着正在画的那一块 */
const workLight = (): Part[] => [...tripod(1.55), bx(0, 1.55, 0, 0.6, 0.04, 0.04, '#22252b'), ...[-1, 1].flatMap((i) => [bx(i * 0.22, 1.5, -0.02, 0.2, 0.16, 0.1, '#f2c200'), bx(i * 0.22, 1.52, -0.075, 0.16, 0.12, 0.006, '#fff7d6', { glow: true })])];
/** 样稿桌上那张小样的大小（宽、高，米） */
export const DRAFT: [number, number] = [0.92, 0.3];
/** 小样上的八栋楼：[左右（按小样的宽算的比例）, 楼高（按小样的高算的比例）]，左边四栋是墙上已经画好的，右边四栋是墙上还只有轮廓的 */
export const DRAFT_TOWERS: [number, number][] = [[-0.19, 0.3], [-0.135, 0.38], [-0.08, 0.27], [-0.025, 0.33], [0.24, 0.33], [0.3, 0.4], [0.355, 0.28], [0.41, 0.35]];
/**
 * 样稿桌（1.8 × 0.9，0.78 高）：桌上平放着整幅壁画的小样（上好了色，就是墙上那幅画完以后的样子），旁边一把扇形的色卡、一台打开的笔记本电脑（屏幕朝客户）、一杯茶。
 */
function draftTable(): Part[] {
  const top = 0.78, [w, h] = DRAFT, out: Part[] = [...table(1.8, 0.9, top, '#e9e4da', '#6b7078'), bx(-0.3, top, 0, 1.0, 0.01, 0.4, PRIMER)], s = lying(-0.3, top + 0.01, 0);
  /* 小样从下往上：海、绿地、山、天；八栋楼从绿地里立起来（墙上画好的四栋和还只有轮廓的四栋，在小样上都上好了色）；海上两条船 */
  out.push(s.rect(0, 0.275 * h, w, 0.45 * h, 0, MURAL_SKY), s.dot(-0.4 * w, 0.32 * h, 0.03, 1, '#ffd54f'), s.peak(-0.3 * w, 0, 0.1, 1, '#4f9a4a'), s.peak(-0.12 * w, -0.01 * h, 0.08, 1, '#6cb35a'), s.peak(0.12 * w, 0.01 * h, 0.09, 1, '#4f9a4a'),
    s.rect(0, -0.095 * h, w, 0.29 * h, 2, '#9ccc65'), s.rect(0, -0.37 * h, w, 0.26 * h, 2, '#2f7fb8'));
  DRAFT_TOWERS.forEach(([u, t], i) => out.push(s.rect(u * w, (t * h) / 2, 0.045 * w, t * h, 3, ['#eceff1', '#b0bec5', '#90caf9', '#ffffff'][i % 4])));
  out.push(s.rect(-0.3 * w, -0.3 * h, 0.06 * w, 0.04 * h, 3, '#6d4c41'), s.rect(0.15 * w, -0.32 * h, 0.05 * w, 0.04 * h, 3, '#6d4c41'));
  ['#e53935', '#fb8c00', '#fdd835', '#43a047', '#1e88e5'].forEach((c, i) => { const a = -0.36 + i * 0.18; out.push({ g: 'box', p: [0.42 + 0.09 * Math.sin(a), top + 0.004 + i * 0.006, 0.2 - 0.09 * Math.cos(a)], s: [0.05, 0.004, 0.2], c, ry: a }); });
  out.push(bx(0.6, top, -0.12, 0.34, 0.02, 0.24, '#3a3d45'), bx(0.6, top + 0.02, -0.245, 0.34, 0.22, 0.012, '#3a3d45'), bx(0.6, top + 0.035, -0.236, 0.3, 0.18, 0.004, '#9fd8ff', { glow: true }), cy(0.78, top, 0.28, 0.04, 0.09, '#fafafa'));
  return out;
}

/**
 * studio/mural 壁画 · 墙绘：13 × 8.4 × 4.4，浅灰的墙、水泥地。门在右墙 z = 2.2。
 * 后墙一整面在画的壁画；墙根铺着防尘布，上面一座移动脚手架正架在画好和没画好的交界上，左边一架人字梯，右头一堆油漆桶（前面一张红塑料凳）。
 * 左墙靠后一个材料架；中间偏左一盏照墙的工作灯，中间偏右一台投影仪；左前一张样稿桌。右前方空着：玩家进门站的地方；左墙前半截空着：装扮摆大件的地方。
 * 上班的两个位置排在最前面：行当表是“画师、画室店主”，所以先是站在脚手架上画画的画师（夜里留他接着画），再是站在样稿桌后面给客户看小样的老板。
 */
export function muralStudio(): Rm {
  const r = new Rm(13, 8.4, 4.4); r.own = true; r.wall = '#e6e2da'; r.floor = '#9e9a94'; r.light = { amb: 1.15, point: 7, tint: '#fff4e2' };
  mural(r);
  r.items.push({ n: 'drop cloth', layer: 'flat', parts: [{ g: 'box', p: [-0.6, 0.012, -3.55], s: [10.8, 0.02, 1.2], c: '#b7c3cc' },
    ...([[-4.2, -3.2, MURAL_SKY], [-2.6, -3.7, '#9ccc65'], [-1.0, -3.3, '#2f7fb8'], [0.2, -3.05, MURAL_SKY], [1.6, -3.9, '#ffd54f'], [3.2, -3.4, '#5fa8d8']] as [number, number, string][]).map(([x, z, c], i) => cy(x, 0.022, z, 0.05 + (i % 3) * 0.03, 0.004, c))] });
  r.put('scaffold', scaffold(), 0.4, -3.8).put('ladder', stepLadder(), -3.4, -3.6).put('paint can pile', paintPile(), 4.8, -3.55).put('plastic stool', stool('#e53935'), 4.8, -2.7);
  r.put('supply rack', shelf(1.8, 2.0, 0.45, '#8a9099', ['#e53935', '#1e88e5', '#fdd835', '#43a047', '#f4f4f1', '#6d4c41', '#ff7043']), r.L + 0.25, -1.6, P / 2);
  r.put('work light', workLight(), -1.8, -2.7).put('projector', projector(), 2.6, -0.9).put('sketch table', draftTable(), -2.6, 1.0);
  /* 人：画师站在脚手架的平台上面朝墙画（上班的），老板站在样稿桌后面面朝客户（上班的）；客户站在样稿桌前看小样，助手坐在红凳上调漆，
     一个人站着仰头看画师画，一个人拿手机拍画好的那半边 */
  r.who(MURAL_EDGE + 0.1, -3.8, { staff: true, on: true, y: DECK, ry: P }).who(-2.6, 0.15, { staff: true, ry: 0 });
  r.who(-2.6, 1.95, { ry: P }).sit(4.8, -2.7, P).who(1.2, -1.3, { ry: Math.atan2(MURAL_EDGE + 0.1 - 1.2, -3.8 + 1.3) }).who(-4.6, -1.4, { ry: P, hold: 'phone' });
  /* 背景人：一个工人抱着漆桶从油漆桶堆那边走到梯子那边，一个技术员站在投影仪边上调焦 */
  r.ex(4.0, -1.95, { ry: -P / 2, hold: 'box', walk: [-2.8, -1.95] }).ex(3.3, -0.9, { ry: -P / 2 });
  return r;
}

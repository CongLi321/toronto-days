// 服装批发城、布料店、裁缝铺的三间屋子（spec-match.md 3.5 的 M22 三行，单元 M22）。
// 原来三处进去都是同一间小服装店（四个衣架、两个模特、一块试衣帘）：圣劳伦斯的“服装批发城”“潮流服饰批发”是一层楼几十个档口的批发市场，
//   “布料市场”“布料 · 成衣”卖的是一匹匹的布，“裁缝铺”是踩缝纫机、量身做衣服的小铺子，三种地方都不是零售的服装店，所以各搭一间。
// market/clothes「服装批发城」：两排窄档口（每排四个）中间夹一条过道。后排开口朝镜头；前排开口朝过道、背对镜头，背板外面也挂着样衣，镜头这边看得见。
//   每个档口三面挂满衣服，里面一张小凳、一个小柜台，每家坐着或站着一个卖货的。过道里四个拎着大黑胶袋挑货的，右边货梯口一辆平板推车，前面一张打包台、两堆黑胶袋。
// shop/fabric「布料店」：后墙两个布匹架，一卷卷布横躺着、颜色一卷挨一卷渐变过去；右后角一堆竖着的布卷；左墙一面布样墙；中间一张量布台（摊开的布、尺子、剪刀）；右边收银台。
// shop/tailor「裁缝铺」：左边两台老式脚踏缝纫机，中间一张裁剪台（纸样、划粉、软尺），后墙一根挂衣杆挂着做好的衣服、一个布料架、一面挂纸样的墙；
//   右后一张熨烫台，右墙一面穿衣镜，客人站在镜前量身；左前两个人台、一条长凳。
// 为什么挂在现成的种类下面：批发城放 market（行当是档口老板、档口伙计，店员说“这个价是拿货价了”正对得上），布料店和裁缝铺放 shop（店员、店老板）。
//   不加新种类：加了 VENUE_ROLES 会变长，全城的店员都会换人。
// 三间都没有会动的东西（规格写的是“无”），背景声跟着种类走（批发城热闹、两家小铺安静），不用往 SOUND_V 里加。
// 屋里不写字、不放品牌：号牌、价牌都是色块。纯数据，只引 roomKit。规矩由 app/clothRooms.test.ts 查，接线以后 venues.test.ts 也查。
import { P, Rm, at, benchSeat, bx, chair, counter, cy, el, plant, shelf, sp, stool, table, wheel, type Part } from '../roomKit';

/** 站在 (x, z) 的人面朝 (tx, tz) 的朝向（取到千分之一） */
const face = (x: number, z: number, tx: number, tz: number): number => Math.round(Math.atan2(tx - x, tz - z) * 1000) / 1000;

/** 色相 h（度）、饱和度 s、亮度 l（0–1）换成 '#rrggbb'。布匹架上的布按色相一卷卷挨着排，用算的比手写九十多个颜色不容易写错 */
export function hsl(h: number, s: number, l: number): string {
  const hh = ((h % 360) + 360) % 360, a = s * Math.min(l, 1 - l);
  const f = (n: number) => { const k = (n + hh / 30) % 12; return l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1)); };
  return '#' + [f(0), f(8), f(4)].map((v) => Math.round(v * 255).toString(16).padStart(2, '0')).join('');
}

const RAIL = '#8a9099';

// ── 服装批发城 ──

/** 一个档口在自己的坐标里多大：宽 2.3（x）、深 2.0（z）。背板 2.3 高，两边隔板 2.0 高 */
export const STALL_W = 2.3, STALL_D = 2.0;
/** 后排、前排档口的中心 z；四个档口的中心 x（从左到右，一个挨一个） */
export const ROW_BACK = -4.0, ROW_FRONT = 0.1, STALL_X = [-4.45, -2.15, 0.15, 2.45];
/** 过道里两条走道：靠后排的一条、靠前排的一条（离两排档口都有 0.65 米） */
export const LANE_A = -2.35, LANE_B = -1.55;
/** 档口的骨架（背板、隔板）全楼一个颜色：两家挨着的隔板贴在一起，同色就不会闪 */
const FRAME = '#e2e4e8';
/** 八家各卖一路货，每家一组颜色：女装、衬衫、牛仔、童装、运动服、睡衣、外套、连衣裙 */
const LINES: string[][] = [
  ['#f48fb1', '#f8bbd0', '#ce93d8', '#ffffff', '#ec407a', '#fce4ec'], ['#90caf9', '#e3f2fd', '#ffffff', '#64b5f6', '#b0bec5', '#1e88e5'],
  ['#3f51b5', '#5c6bc0', '#283593', '#9fa8da', '#1a237e', '#7986cb'], ['#ffeb3b', '#ff7043', '#66bb6a', '#29b6f6', '#ffca28', '#ab47bc'],
  ['#212121', '#e53935', '#9e9e9e', '#fafafa', '#43a047', '#1565c0'], ['#ffe0b2', '#ffccbc', '#d7ccc8', '#c5e1a5', '#b3e5fc', '#f3c1d4'],
  ['#6d4c41', '#8d6e63', '#455a64', '#a1887f', '#37474f', '#bcaaa4'], ['#e57373', '#ba68c8', '#4db6ac', '#ffb74d', '#7986cb', '#f06292'],
];
/** 档口顶上的号牌：只是一块色块，不写字 */
const PLATES = ['#c62828', '#1565c0', '#2e7d32', '#6a1b9a', '#ef6c00', '#00838f', '#ad1457', '#4e342e'];
/** 背板上四列样衣的中心 x：上衣连袖子 0.46 宽，四列隔 0.52，两件之间留 6 厘米（颜色不同的两件不会贴在一起） */
const SHIRT_X = [-0.78, -0.26, 0.26, 0.78];
/** 卖货的人在档口里坐的小凳、站的位置（自己的坐标，开口朝 +z 的时候） */
export const STALL_SEAT: [number, number] = [0.35, 0.12], STALL_STAND: [number, number] = [-0.4, 0.4];

/**
 * 一个服装档口（自己的坐标里宽 2.3、深 2.0）：背板、两边隔板、背板顶上一块号牌；背板里面两排样衣（上排四件上衣、下排四条裙子），两边隔板上各一根横杆挂四件；
 * 开口那一边一张小柜台（台上两摞叠好的衣服），柜台后面一张小凳。
 * face = 1：开口朝 +z（后排，朝镜头）。face = -1：整个前后翻过来，开口朝 -z（前排，朝过道），只是把 z 取反、不转，零件还是正的方块。
 * outer：背板外面再挂一排四件上衣——前排背对镜头，镜头看到的是它的背板，挂上衣服才看得出是服装档口。
 */
function clothesStall(k: number, face1: 1 | -1, outer: boolean): Part[] {
  const c = LINES[k % LINES.length], B = (x: number, y: number, z: number, w: number, h: number, d: number, col: string): Part => bx(x, y, z * face1, w, h, d, col);
  const out: Part[] = [B(0, 0, -0.98, STALL_W, 2.3, 0.04, FRAME), B(-1.13, 0, 0, 0.04, 2.0, STALL_D, FRAME), B(1.13, 0, 0, 0.04, 2.0, STALL_D, FRAME), B(0, 2.3, -0.97, 1.6, 0.28, 0.06, PLATES[k % PLATES.length])];
  SHIRT_X.forEach((x, i) => {
    /* 上衣是衣身加一条横着的袖子（T 字），裙子一块；两排上下错开，不会贴在一起 */
    out.push(B(x, 1.22, -0.945, 0.34, 0.5, 0.03, c[i]), B(x, 1.62, -0.945, 0.46, 0.14, 0.03, c[i]), B(x, 0.32, -0.945, 0.28 + (i % 2) * 0.06, 0.68 - (i % 2) * 0.1, 0.03, c[(i + 3) % 6]));
    if (outer) out.push(B(x, 1.2, -1.015, 0.34, 0.5, 0.03, c[(i + 2) % 6]), B(x, 1.6, -1.015, 0.46, 0.14, 0.03, c[(i + 2) % 6]));
  });
  /* 两边隔板上的横杆：衣服挂在杆上、和隔板垂直，一件挨一件 */
  for (const s of [-1, 1]) { out.push(B(s * 0.89, 1.62, -0.3, 0.03, 0.03, 1.0, RAIL)); [-0.68, -0.44, -0.2, 0.04].forEach((z, i) => out.push(B(s * 0.89, 0.82, z, 0.4, 0.76, 0.06, c[(i + (s > 0 ? 1 : 4)) % 6]))); }
  out.push(B(0.35, 0, 0.68, 0.8, 0.9, 0.44, '#f1efe9'), B(0.35, 0.9, 0.68, 0.88, 0.05, 0.52, '#9c7b5b'), B(0.2, 0.95, 0.68, 0.3, 0.14, 0.28, c[1]), B(0.53, 0.95, 0.68, 0.3, 0.2, 0.28, c[4]));
  out.push(cy(STALL_SEAT[0], 0, STALL_SEAT[1] * face1, 0.17, 0.44, '#1e88e5'));
  return out;
}
/** 一堆扎好口的黑色大胶袋（批发拿货就是装在这种袋子里扛走的）：三个压扁的椭球，顶上再压一个，袋口各一个小揪 */
const bagPile = (): Part[] => [el(-0.55, 0.4, 0.05, 0.5, 0.4, 0.42, '#1d1f22'), el(0.4, 0.36, -0.08, 0.52, 0.36, 0.4, '#2a2d31'), el(-0.05, 0.34, 0.3, 0.42, 0.34, 0.3, '#232529'),
  el(-0.1, 0.92, 0.0, 0.45, 0.3, 0.36, '#2a2d31'), sp(-0.55, 0.84, 0.05, 0.07, '#1d1f22'), sp(-0.1, 1.24, 0.0, 0.07, '#2a2d31')];
/** 平板推车：蓝色车板、四个小轮、右头竖着把手；车上两袋货、一个纸箱 */
const handCart = (): Part[] => [bx(0, 0.14, 0, 1.2, 0.06, 0.66, '#2f6db5'), ...[-0.48, 0.48].flatMap((x) => [-0.26, 0.26].map((z) => wheel(x, 0.07, z, 0.07, 0.04, '#15171c'))),
  bx(0.62, 0.2, -0.28, 0.04, 0.85, 0.04, RAIL), bx(0.62, 0.2, 0.28, 0.04, 0.85, 0.04, RAIL), bx(0.62, 1.03, 0, 0.04, 0.04, 0.6, RAIL),
  el(-0.25, 0.48, 0.0, 0.32, 0.28, 0.28, '#1d1f22'), el(0.22, 0.46, 0.03, 0.3, 0.26, 0.26, '#2a2d31'), bx(-0.05, 0.74, -0.02, 0.5, 0.3, 0.4, '#c9a36b')];
/** 打包台：一张长木台，台上一个正在装的黑胶袋、两摞叠好的衣服、一卷黑胶袋、一卷封箱胶带 */
const packTable = (): Part[] => [...table(2.4, 0.9, 0.85, '#c8b89a'), el(0.55, 1.13, 0.0, 0.42, 0.28, 0.32, '#1d1f22'), bx(-0.35, 0.85, -0.12, 0.42, 0.18, 0.32, '#90caf9'), bx(-0.35, 1.03, -0.12, 0.38, 0.12, 0.28, '#f48fb1'),
  wheel(-0.95, 0.95, 0.12, 0.1, 0.32, '#2b2d31'), cy(0.05, 0.85, 0.22, 0.08, 0.07, '#c9a36b')];

/** 服装批发城 · 档口（market/clothes），16 × 10 × 4.2 */
export function clothesStalls(): Rm {
  const r = new Rm(16, 10, 4.2); r.own = true; r.lamp = false; r.wall = '#ebe5da'; r.floor = '#b3aea4'; r.light = { amb: 1.2, point: 8, tint: '#fff5e4' };
  STALL_X.forEach((x, k) => { r.put('Clothing booth', clothesStall(k, 1, false), x, ROW_BACK); r.put('Clothing booth', clothesStall(k + 4, -1, true), x, ROW_FRONT); });
  r.put('plastic bag pile', bagPile(), -6.6, 3.7).put('plastic bag pile', bagPile(), 6.2, -4.3);
  r.put('cart', handCart(), 5.25, -1.95).put('packing table', packTable(), -3.2, 3.3).put('plastic stool', stool('#1e88e5'), -4.85, 3.3).put('plastic stool', stool('#e53935'), -1.6, 3.3);
  /* 右墙上的货梯：拿货的推车就是从这儿推出来的。门框、两扇钢门（中间一道缝）、门上一块亮着的楼层灯，各凸出墙面不一样多，不会闪 */
  r.put('freight elevator', [bx(r.R - 0.02, 0, -2.0, 0.04, 2.6, 1.9, '#5d646d'), bx(r.R - 0.03, 0, -2.0, 0.06, 2.5, 1.7, '#9aa3ad'), bx(r.R - 0.04, 0, -2.0, 0.08, 2.48, 0.03, '#3a3d45'),
    bx(r.R - 0.035, 2.68, -2.0, 0.07, 0.14, 0.4, '#ff7043', { glow: true })], 0, 0, 0, 'wall');
  /* 天花上一排排日光灯管（不要那盏普通的顶灯）；过道上空挂两块号牌，色块不写字 */
  r.ceil('light tube', [-4.0, -1.95, 0.1, 3.0].flatMap((z) => [-4.6, 0, 4.6].map((x) => bx(x, 4.04, z, 3.2, 0.05, 0.12, '#fdfcf2', { glow: true }))));
  for (const [x, c] of [[-3.3, '#c62828'], [1.3, '#1565c0']] as [number, string][])
    r.ceil('hanging sign', [bx(x, 2.9, -1.95, 1.2, 0.36, 0.04, c), bx(x, 2.99, -1.95, 0.8, 0.14, 0.06, '#fafafa'), cy(x - 0.5, 3.26, -1.95, 0.01, 0.8, RAIL), cy(x + 0.5, 3.26, -1.95, 0.01, 0.8, RAIL)]);
  /* 上班的两位排最前面：档口老板坐在后排第二家的小凳上，伙计站在第三家里（都在档口里面，算在家具上） */
  r.sit(STALL_X[1] + STALL_SEAT[0], ROW_BACK + STALL_SEAT[1], 0, { staff: true }).who(STALL_X[2] + STALL_STAND[0], ROW_BACK + STALL_STAND[1], { staff: true, on: true, ry: 0 });
  /* 四个拎着大黑胶袋挑货的（有名有姓）：在过道里来回走，走到一家门口停下来看 */
  r.who(-5.0, LANE_A, { ry: P / 2, hold: 'bag', walk: [-2.6, LANE_A, P] }).who(-0.4, LANE_B, { ry: P / 2, hold: 'bag', walk: [1.9, LANE_B, 0] })
    .who(3.0, LANE_A, { ry: -P / 2, hold: 'bag', walk: [0.6, LANE_A, P] }).who(-3.4, LANE_B, { ry: -P / 2, hold: 'bag', walk: [-5.2, LANE_B, 0] });
  /* 别的六家卖货的：后排两家、前排四家（前排面朝过道） */
  r.ex(STALL_X[0] + STALL_STAND[0], ROW_BACK + STALL_STAND[1], { on: true, ry: 0 }).exs(STALL_X[3] + STALL_SEAT[0], ROW_BACK + STALL_SEAT[1], 0);
  r.exs(STALL_X[0] + STALL_SEAT[0], ROW_FRONT - STALL_SEAT[1], P).ex(STALL_X[1] + STALL_STAND[0], ROW_FRONT - STALL_STAND[1], { on: true, ry: P })
    .exs(STALL_X[2] + STALL_SEAT[0], ROW_FRONT - STALL_SEAT[1], P).ex(STALL_X[3] + STALL_STAND[0], ROW_FRONT - STALL_STAND[1], { on: true, ry: P, hold: 'phone' });
  /* 推车的搬运工站在把手后面，打包的一个站着、一个坐在塑料凳上，拿货的一个拎着袋子往门口走、一个站在打包台边等 */
  r.ex(6.25, -1.95, { ry: -P / 2, hold: 'box' }).ex(-3.2, 2.5, { ry: 0 }).exs(-4.85, 3.3, P / 2);
  r.ex(0.4, 2.3, { ry: P / 2, hold: 'bag', walk: [4.6, 2.3, P / 2] }).ex(-2.2, 2.4, { ry: face(-2.2, 2.4, -3.2, 3.3), hold: 'bag' });
  return r;
}

// ── 布料店 ──

/** 布匹架上横躺的布卷：半径、长；一层码两排，下排 12 卷，上排 11 卷压在下排两卷中间 */
export const ROLL_R = 0.12, ROLL_L = 0.72;
/** 两个布匹架各管一段色相：左边从红到绿，右边从青到粉。一层层往上越来越浅 */
const RACK_HUE: [number, number][] = [[0, 150], [185, 160]];
/** 布匹架第 rack 个、第 level 层、从左往右第 m 卷（0–22，上下两排交错着数）的颜色：色相一卷挨一卷往前走，所以挨着的两卷颜色最近 */
export const rollColour = (rack: number, level: number, m: number): string => { const [h0, span] = RACK_HUE[rack % 2]; return hsl(h0 + ((level * 23 + m) * span) / 92, 0.55, 0.4 + level * 0.08); };
/**
 * 布匹架（自己的坐标里宽 3.4、深 0.9、高 2.4，正面朝 +z）：两根立柱、背板、五层隔板，四层上各码两排横躺的布卷，卷的截面朝镜头。
 * 背板比两根立柱之间窄一点、矮一点，和立柱、隔板都不在同一个平面上。
 */
function boltRack(rack: number): Part[] {
  const out: Part[] = [bx(0, 0, -0.43, 3.24, 2.38, 0.04, '#d8cdb8'), bx(-1.67, 0, 0, 0.06, 2.4, 0.9, '#8d6e4f'), bx(1.67, 0, 0, 0.06, 2.4, 0.9, '#8d6e4f')];
  for (let i = 0; i <= 4; i++) out.push(bx(0, 0.08 + i * 0.56, 0.02, 3.28, 0.04, 0.86, '#a1866a'));
  for (let i = 0; i < 4; i++) {
    const y = 0.12 + i * 0.56 + ROLL_R;
    for (let m = 0; m < 23; m++) { const top = m % 2 === 1, x = -1.43 + m * 0.13; out.push({ g: 'cyl', p: [x, top ? y + 0.2 : y, 0.04], s: [ROLL_R, ROLL_L, ROLL_R], c: rollColour(rack, i, m), rx: P / 2 }); }
  }
  return out;
}
/** 竖着的布卷堆：一捆捆卷在纸筒上的布竖着靠在一起（高矮不一），底下一块木托 */
function standingRolls(): Part[] {
  const out: Part[] = [bx(0, 0, 0, 1.2, 0.08, 0.8, '#8d6e4f')];
  const spots: [number, number][] = [[-0.42, -0.24], [-0.16, -0.26], [0.1, -0.24], [0.36, -0.26], [-0.3, 0.0], [-0.04, 0.02], [0.22, 0.0], [0.46, 0.02], [-0.42, 0.26], [-0.16, 0.27], [0.1, 0.26], [0.36, 0.27]];
  spots.forEach(([x, z], k) => out.push(cy(x, 0.08, z, 0.11, 1.25 + ((k * 7) % 5) * 0.1, hsl(k * 53 + 10, 0.45, 0.42 + (k % 3) * 0.12))));
  return out;
}
/** 量布台（自己的坐标里 3.2 × 1.0、台面 0.86 高，正面朝 +z）：下面一排放布的柜子，台面上摊开一段布、右头压着那卷布，前沿一条黄尺子，一把张开的剪刀 */
function measureTable(cloth: string): Part[] {
  return [bx(0, 0, 0, 3.0, 0.82, 0.86, '#e8e0d0'), bx(0, 0.82, 0, 3.2, 0.04, 1.0, '#b08a60'), bx(-0.175, 0.86, -0.05, 2.25, 0.01, 0.8, cloth),
    { g: 'cyl', p: [1.07, 0.98, -0.05], s: [0.12, 0.86, 0.12], c: cloth, rx: P / 2 }, bx(0, 0.86, 0.45, 2.9, 0.016, 0.06, '#f2c200'),
    { g: 'box', p: [-0.7, 0.876, 0.22], s: [0.26, 0.012, 0.03], c: '#8a9099', ry: 0.35 }, { g: 'box', p: [-0.7, 0.876, 0.22], s: [0.26, 0.012, 0.03], c: '#8a9099', ry: -0.35 },
    cy(-0.84, 0.87, 0.17, 0.035, 0.012, '#e53935'), cy(-0.84, 0.87, 0.27, 0.035, 0.012, '#e53935')];
}
/** 布样墙：左墙上一块软木色的板，上面一格格钉着巴掌大的布样（4 行 6 列，颜色各不一样） */
function swatchWall(L: number): Part[] {
  const out: Part[] = [bx(L + 0.02, 0.5, -0.4, 0.04, 2.0, 3.6, '#cdb79e')];
  for (let i = 0; i < 4; i++) for (let k = 0; k < 6; k++) { const n = i * 6 + k; out.push(bx(L + 0.06, 0.66 + i * 0.46, -1.9 + k * 0.6, 0.04, 0.34, 0.46, hsl(n * 41, 0.5, 0.38 + (n % 3) * 0.14))); }
  return out;
}

/** 布料店（shop/fabric），11 × 8 × 3.6 */
export function fabricShop(): Rm {
  const r = new Rm(11, 8, 3.6); r.own = true; r.wall = '#f1ece2'; r.floor = '#c4b49c'; r.light = { amb: 1.15, point: 7, tint: '#fff2dc' };
  r.put('fabric bolt rack', boltRack(0), -3.0, -3.55).put('fabric bolt rack', boltRack(1), 0.6, -3.55);
  /* 两个架子上方各一块红底价牌（不写字，只有三块浅色的条），比架子顶高，不挡布 */
  r.put('price sign', [-3.0, 0.6].flatMap((x) => [bx(x, 2.67, r.B + 0.025, 2.6, 0.36, 0.05, '#b71c1c'), ...[-0.8, 0, 0.8].map((dx) => bx(x + dx, 2.78, r.B + 0.04, 0.6, 0.14, 0.08, '#fff3c4'))]), 0, 0, 0, 'wall');
  r.put('fabric roll pile', standingRolls(), 4.3, -3.3).put('swatch wall', swatchWall(r.L), 0, 0, 0, 'wall').put('measuring table', measureTable('#c2185b'), -1.4, 0.2);
  r.put('checkout counter', [...counter(1.5, 0.55, 0.95, '#f4f1ea', '#8d6e4f'), bx(-0.4, 1.0, 0, 0.26, 0.04, 0.18, '#3a3d45'), bx(0.45, 1.0, 0.05, 0.16, 0.22, 0.03, '#ffffff')], 3.4, -1.0);
  r.put('bench', benchSeat(1.6), -3.9, 2.9).put('Potted plant', plant(0.8), -5.05, 3.55);
  /* 上班的：老板站在量布台后面量布，店员在收银台后面 */
  r.who(-1.0, -0.6, { staff: true, ry: 0 }).who(3.4, -1.65, { staff: true, ry: 0 });
  /* 客人：两个在布匹架前摸布，一个对着布样墙比颜色，一个站在量布台前看老板量，一个在收银台付钱 */
  r.who(-3.6, -2.6, { ry: P }).who(1.3, -2.55, { ry: P, hold: 'bag' }).who(-4.9, -0.6, { ry: -P / 2 }).who(-1.9, 1.15, { ry: P }).who(3.0, -0.25, { ry: P, hold: 'phone' });
  /* 背景人：长凳上坐着等的，翻竖着的布卷的，布匹架前再一个 */
  r.exs(-4.3, 2.9, 0).ex(3.5, -2.45, { ry: face(3.5, -2.45, 4.3, -3.3) }).ex(-2.4, -2.55, { ry: P });
  return r;
}

// ── 裁缝铺 ──

/** 做好等人来取的衣服：西装、旗袍、白衬衫…… */
const DONE = ['#37474f', '#b71c1c', '#eceff1', '#283593', '#5d4037', '#ad1457', '#455a64', '#f5f5f5'];
/** 布料架上叠好的布 */
const FOLDED = ['#37474f', '#5d4037', '#1565c0', '#b71c1c', '#f5f5f5', '#2e7d32', '#6d4c41', '#283593'];
/** 挂衣杆（自己的坐标里宽 w，正面朝 +z）：两根立柱一根横杆、两只脚，杆上挂着做好的衣服（衣服和墙垂直，一件挨一件；每三件里一件是长的） */
function garmentRail(w: number): Part[] {
  const out: Part[] = [bx(-w / 2 + 0.03, 0, 0, 0.05, 1.8, 0.05, RAIL), bx(w / 2 - 0.03, 0, 0, 0.05, 1.8, 0.05, RAIL), bx(0, 1.78, 0, w, 0.04, 0.04, RAIL),
    bx(-w / 2 + 0.03, 0, 0, 0.3, 0.04, 0.5, RAIL), bx(w / 2 - 0.03, 0, 0, 0.3, 0.04, 0.5, RAIL)];
  const n = Math.floor((w - 0.4) / 0.3);
  for (let k = 0; k < n; k++) { const x = -((n - 1) * 0.3) / 2 + k * 0.3, long = k % 3 === 1; out.push(bx(x, long ? 0.55 : 0.85, 0, 0.07, long ? 1.18 : 0.88, 0.48, DONE[k % DONE.length]), bx(x, 1.73, 0, 0.02, 0.05, 0.02, '#cfd3d8')); }
  return out;
}
/** 后墙上挂纸样的地方：一根深色的挂条，下面挂着四张牛皮纸的纸样（大小不一，一张挨一张，不叠在一起） */
const PIECES: [number, number, number, string][] = [[-0.45, 0.45, 0.9, '#e6d3a8'], [0.05, 0.4, 1.1, '#d9c393'], [0.5, 0.38, 0.7, '#efe2c2'], [0.9, 0.3, 0.95, '#cbb586']];
const patternWall = (B: number): Part[] => [bx(0.2, 2.6, B + 0.025, 1.8, 0.04, 0.05, '#5d4037'), ...PIECES.map(([x, w, h, c]) => bx(x, 2.6 - h, B + 0.015, w, h, 0.03, c))];
/** 缝纫机后面那把椅子在自己的坐标里的 z：踩缝纫机的人坐在 (0, SEW_SEAT)，面朝镜头 */
export const SEW_SEAT = -0.55;
/**
 * 老式脚踏缝纫机（自己的坐标里，正面朝 +z）：木台面、两片铸铁腿、一根横撑、脚踏板、右边的大轮、左边一个小抽屉；
 * 台上黑色的机头（底座、立柱、横臂、针头、手轮、横臂上一条金线、一个红线轴）；台后一把木椅。
 */
function sewingMachine(): Part[] {
  const ir = '#2b2b2b', blk = '#1b1b1b';
  return [bx(0, 0.72, 0, 1.0, 0.04, 0.5, '#8a6442'), bx(-0.42, 0, 0, 0.05, 0.72, 0.42, ir), bx(0.42, 0, 0, 0.05, 0.72, 0.42, ir), bx(0, 0.3, -0.18, 0.79, 0.04, 0.04, ir), bx(0, 0.06, 0.06, 0.5, 0.03, 0.3, ir),
    wheel(0.3, 0.38, -0.02, 0.24, 0.03, ir), bx(-0.25, 0.54, 0, 0.22, 0.16, 0.44, '#6d4c41'),
    bx(0, 0.76, -0.04, 0.5, 0.05, 0.2, blk), bx(0.17, 0.81, -0.04, 0.12, 0.22, 0.16, blk), bx(0, 1.03, -0.04, 0.46, 0.1, 0.14, blk), bx(-0.2, 0.86, -0.04, 0.08, 0.17, 0.12, blk),
    bx(0, 1.065, 0.035, 0.36, 0.03, 0.006, '#d4af37'), wheel(0.27, 1.02, -0.04, 0.08, 0.03, '#8a9099'), cy(0.04, 1.13, -0.04, 0.02, 0.06, '#e53935'),
    ...at(chair('#8a6442', '#5d4037'), 0, SEW_SEAT)];
}
/** 裁剪台（自己的坐标里 2.2 × 1.1、台面 0.9 高）：厚木台面、四条粗腿、下面一层放布的隔板；台面上铺着一块布，上面压着三片纸样、一块划粉、一把剪刀，右沿搭着一条软尺 */
function cuttingTable(): Part[] {
  return [...table(2.2, 1.1, 0.9, '#c9a77c', '#7a5a3a'), bx(0, 0.22, 0, 2.0, 0.03, 0.96, '#7a5a3a'), bx(0.1, 0.25, 0, 1.2, 0.12, 0.7, '#5c7fa6'), bx(-0.15, 0.9, 0, 1.7, 0.01, 0.9, '#3d5a80'),
    bx(-0.5, 0.91, -0.12, 0.5, 0.008, 0.36, '#e6d3a8'), bx(0.15, 0.91, 0.1, 0.42, 0.008, 0.3, '#efe2c2'), bx(0.4, 0.91, -0.22, 0.3, 0.008, 0.28, '#d9c393'),
    bx(-0.85, 0.91, 0.25, 0.08, 0.015, 0.05, '#f4f4f1'), bx(0.85, 0.9, 0, 0.04, 0.006, 0.85, '#f2c200'),
    { g: 'box', p: [-0.82, 0.915, -0.2], s: [0.26, 0.012, 0.03], c: '#8a9099', ry: 0.3 }, { g: 'box', p: [-0.82, 0.915, -0.2], s: [0.26, 0.012, 0.03], c: '#8a9099', ry: -0.3 }];
}
/** 熨烫台（自己的坐标里 1.3 × 0.42、台面 0.88 高）：包着浅色布套的烫板、两片腿；板上铺着一件正在烫的白衬衫，右头立着熨斗，旁边一个水壶 */
const ironBoard = (): Part[] => [bx(0, 0.84, 0, 1.3, 0.04, 0.42, '#dfe7ef'), bx(-0.5, 0, 0, 0.04, 0.84, 0.34, RAIL), bx(0.5, 0, 0, 0.04, 0.84, 0.34, RAIL),
  bx(-0.25, 0.88, 0, 0.6, 0.012, 0.36, '#ffffff'), bx(0.36, 0.88, 0.02, 0.24, 0.1, 0.13, '#cfd3d8'), bx(0.36, 0.98, 0.02, 0.16, 0.05, 0.04, '#1b1b1b'), cy(0.57, 0.88, -0.1, 0.04, 0.16, '#64b5f6')];
/** 人台（量体裁衣用的假身子）：圆底座、一根木杆、布面的躯干和肩，身上别着一件做到一半的衣服 */
const dressForm = (cloth: string): Part[] => [cy(0, 0, 0, 0.22, 0.03, '#5d4037'), cy(0, 0.03, 0, 0.025, 0.95, '#8a6442'), el(0, 1.25, 0, 0.19, 0.27, 0.13, '#e8dcc8'), el(0, 1.48, 0, 0.21, 0.1, 0.14, '#e8dcc8'),
  cy(0, 1.56, 0, 0.04, 0.1, '#8a6442'), el(0, 1.18, 0.01, 0.205, 0.22, 0.14, cloth)];

/** 穿衣镜在右墙上的位置（中心 z）；量身的客人就站在它前面 */
export const MIRROR_Z = -1.1;
/** 裁缝铺（shop/tailor），10 × 7.5 × 3.4 */
export function tailorShop(): Rm {
  const r = new Rm(10, 7.5, 3.4); r.own = true; r.wall = '#efe4d0'; r.floor = '#9c7a56'; r.light = { amb: 1.1, point: 6, tint: '#ffe8c4' };
  r.put('clothes rail', garmentRail(3.0), -2.5, -3.25).put('fabric rack', shelf(2.2, 2.2, 0.5, '#8d6e4f', FOLDED, 4), 2.5, -3.5).put('pattern wall', patternWall(r.B), 0, 0, 0, 'wall');
  r.put('sewing machine', sewingMachine(), -3.7, -1.0).put('sewing machine', sewingMachine(), -2.3, -1.0).put('cutting table', cuttingTable(), 0.3, -0.4).put('ironing table', ironBoard(), 2.6, -2.35);
  r.put('dress form', dressForm('#37474f'), -4.2, 0.9).put('dress form', dressForm('#b71c1c'), -3.2, 0.5).put('bench', benchSeat(1.6), -3.0, 2.95);
  /* 右墙上的穿衣镜：木框、浅蓝的镜面，镜面比木框多凸出半厘米 */
  r.put('dressing mirror', [bx(r.R - 0.03, 0.2, MIRROR_Z, 0.06, 1.8, 0.8, '#6d4c41'), bx(r.R - 0.035, 0.28, MIRROR_Z, 0.07, 1.64, 0.72, '#d6ecf5')], 0, 0, 0, 'wall');
  /* 上班的：裁缝坐在左边那台缝纫机前，徒弟在熨烫台后面熨衬衫 */
  r.sit(-3.7, -1.0 + SEW_SEAT, 0, { staff: true }).who(2.6, -2.9, { staff: true, ry: 0 });
  /* 客人：一个站在穿衣镜前量身，一个坐在长凳上等，一个在挂衣杆前取做好的衣服，一个在裁剪台前看纸样 */
  r.who(4.3, MIRROR_Z, { ry: P / 2 }).sit(-3.4, 2.95, 0).who(-1.6, -2.55, { ry: P, hold: 'bag' }).who(0.8, 0.6, { ry: P });
  /* 背景人：站在量身的客人身后拉软尺的老师傅，看人台上那件衣服的 */
  r.ex(3.6, MIRROR_Z, { ry: P / 2 }).ex(-2.5, 1.25, { ry: face(-2.5, 1.25, -3.2, 0.5), hold: 'bag' });
  return r;
}

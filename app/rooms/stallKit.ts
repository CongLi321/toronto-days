// 太古广场档口楼的积木：一米柜台、档口的背架、一排排档口、档口里摆的货，和几样只有档口楼才用得上的小东西。
// 为什么单放一个文件：六栋档口楼（rooms/hqbHalls.ts）都用它；roomKit.ts 是全城共用的、只许加不许改，档口这一套放这里，谁也不碰谁。
// 为什么相邻的档口不会“闪”（两个颜色不同的面贴在同一个平面上）：骨架颜色全楼一样，贴在一起的同色面不算毛病；
//   每家自己的颜色（玻璃里的灯、货、号牌）都往里缩了至少 2 厘米；档口只挨着、不叠（下一家从上一家的 x + w 开始）；
//   背靠背的两家，背板只碰着、不叠；卖货的人站在档口占地里，标 on（和岛柜里的人一个办法），所以一个档口只要 1.5 米深。
// 一米柜台按 1.2 米宽搭：央视 2026-11-12 的报道说“虽然说是一米柜台，实际 1.2 米”。
// 2026-11-27 下午改密（主人：「进入太古广场了 应该都是这种档口」）：原来的玻璃柜是一整块不透明的亮块，放在“里面”的货全被它包住、看不见，
//   远看就是一节节白柜台。现在玻璃柜的正面和前半个顶是空的（画不出透明的玻璃，就只画框），亮的是柜底和柜里的背板，货一排排立在亮底上，
//   从正面、从上面都看得见；后半个顶是一条台面，计算器、价目牌放在上面。每家的背板一个颜色，柜台正面挂一块亮着的号牌。
// 只引 ../roomKit：venueRooms.ts 以后要引这里的东西，反过来引它会绕成圈。纯数据和纯算术，不碰 three、不碰浏览器。
import { P, bx, cy, sp, disc, at, stool, type Part, type Rm } from '../roomKit';

/** 档口的骨架颜色：全楼一样。每家自己的颜色只用在往里缩了的零件上，所以相邻两家怎么挨着摆都不会有两个颜色不同的面贴在同一个平面上 */
export const STALL = { body: '#e3e7ec', drawer: '#c3cad3', rim: '#8a9099', panel: '#3a4152', board: '#5b6475', stool: '#3b3f4a' };
/** 每家背板的颜色（太古广场的档口背后多是一块带颜色的灯箱板，这里不写字、不画牌子，只给颜色） */
export const PANELS: string[] = ['#1f5fa8', '#b8332e', '#2e7d4f', '#6a3d9a', '#d9822b', '#0f7c86', '#8e244d', '#41557a'];
/** 柜底的亮面在多高（货的底面就放在这个高度）；台面（后半个顶）的面在多高 */
export const IN_Y = 0.5, TOP_Y = 0.95;
/** 台面的中心离柜台中心往后多少（台面是柜顶后半截、0.16 深，卖货的人那一边） */
export const LEDGE = -0.22;

/** 档口自己的样子：panel 背板的颜色；no 档口号（给了就在柜台正面挂一块亮着的号牌）；price 价目牌上那条亮字的颜色（给了就在台面上立一块价目牌） */
export interface StallLook { panel?: string; no?: number; price?: string }

/** 柜台正面左上角挂的号牌：一块亮着的小牌，上面一红一黑两个“字”（屋里画不了字，只画字的样子；两个字的宽窄跟着号变，挨着的两家不一样） */
export const numTag = (w: number, z: number, no: number): Part[] => {
  const x = -w / 2 + 0.2, a = no % 2 ? 0.05 : 0.035, b = Math.floor(no / 2) % 2 ? 0.05 : 0.035;
  return [bx(x, 0.8, z + 0.29, 0.22, 0.1, 0.02, '#fff7e0', { glow: true }), bx(x - 0.045, 0.82, z + 0.302, a, 0.06, 0.004, '#c62828'), bx(x + 0.045, 0.82, z + 0.302, b, 0.06, 0.004, '#22252b')];
};
/** 台面上立着的一块小价目牌：黑底，一条亮字（屋里画不了字，只画一条亮着的字行）。x 牌子中心，z 台面中心 */
export const priceBoard = (x: number, z: number, c: string): Part[] => [bx(x, TOP_Y, z, 0.22, 0.17, 0.02, '#1f2227'), bx(x, TOP_Y + 0.08, z + 0.012, 0.16, 0.04, 0.004, c, { glow: true })];

/**
 * 一米柜台：w 宽，下半截抽屉柜（0.48 高），上面一节玻璃柜：亮着的柜底、亮着的背板、两头的边框、正面上沿一根横框、后半个顶一条台面（顶面 0.95）。
 * 玻璃画不出来，所以正面和前半个顶都空着，柜里的货从正面、从上面都看得见。lit 传 '' 是关着灯、背板上贴着白纸条的招租柜台。
 * inside 是柜里的货（底面放在 IN_Y），top 是台面上的东西（放在 TOP_Y，z 用 z + LEDGE）。中心在 (0, z)，正面最外沿 z + 0.306。
 */
export const counter1m = (w: number, lit: string, z = 0, inside: Part[] = [], top: Part[] = [], o: StallLook = {}): Part[] => {
  const c = lit || '#4a4f58', g = lit ? { glow: true } : {};
  return [
    bx(0, 0, z, w, 0.48, 0.6, STALL.body), bx(0, 0.1, z + 0.303, w - 0.16, 0.28, 0.006, STALL.drawer),
    bx(0, 0.48, z, w - 0.06, 0.02, 0.56, c, g), bx(0, 0.5, z - 0.27, w - 0.06, 0.4, 0.02, c, g),
    bx(-w / 2 + 0.015, 0.48, z, 0.03, 0.47, 0.6, STALL.rim), bx(w / 2 - 0.015, 0.48, z, 0.03, 0.47, 0.6, STALL.rim),
    bx(0, 0.92, z + 0.285, w, 0.03, 0.03, STALL.rim), bx(0, 0.9, z + LEDGE, w, 0.05, 0.16, STALL.rim),
    ...(lit ? [] : [bx(0, 0.6, z - 0.258, 0.3, 0.2, 0.006, '#fafafa')]),
    ...(lit && o.no !== undefined ? numTag(w, z, o.no) : []), ...(lit && o.price ? priceBoard(-w / 2 + 0.25, z + LEDGE, o.price) : []),
    ...inside, ...top];
};

/** 档口身后的背架：背板贴在 z = -0.75（panel 是它的颜色，不给就是深灰），两根立柱，levels 层隔板，goods(第几层, 隔板面的高度) 给每层的货；head 是背架顶上那块牌子的颜色 */
export const stallRack = (w: number, h: number, levels: number, goods: (i: number, y: number) => Part[], head?: string, panel = STALL.panel): Part[] => {
  const out: Part[] = [bx(0, 0, -0.73, w, h, 0.04, panel), bx(-w / 2 + 0.02, 0, -0.53, 0.04, h, 0.36, STALL.panel), bx(w / 2 - 0.02, 0, -0.53, 0.04, h, 0.36, STALL.panel)];
  const step = (h - 0.5) / levels;
  for (let i = 0; i < levels; i++) { const y = 0.35 + i * step; out.push(bx(0, y, -0.55, w - 0.08, 0.03, 0.36, STALL.board), ...goods(i, y + 0.03)); }
  if (head) out.push(bx(0, h, -0.73, w - 0.1, 0.22, 0.04, head));
  return out;
};

/** 柜台在档口里的中心 z；台面的中心 z（计算器、价目牌放这里） */
export const STALL_C = 0.444, STALL_TOP = STALL_C + LEDGE;
/** 一个档口：前面一米柜台（正面最外沿 z 0.75）、后面背架；卖货的人站在 (0, STALL_SELL)，算在家具上（on）。占地 w × 1.5 */
export const stall = (w: number, lit: string, rackH: number, levels: number, goods: (i: number, y: number) => Part[], inside: Part[] = [], top: Part[] = [], head?: string, o: StallLook = {}): Part[] =>
  [...counter1m(w, lit, STALL_C, inside, top, o), ...stallRack(w, rackH, levels, goods, head, lit ? o.panel : undefined)];

/** 没有背架的柜台：柜台中心 z 0.3，后面一张凳子，卖货的人坐在 (0, OPEN_SELL) */
export const OPEN_C = 0.3, OPEN_TOP = OPEN_C + LEDGE;
export const stallOpen = (w: number, lit: string, inside: Part[] = [], top: Part[] = [], o: StallLook = {}): Part[] => [...counter1m(w, lit, OPEN_C, inside, top, o), ...at(stool(STALL.stool), 0, -0.4)];

/** 卖货的人站在档口里的 z、档口正面最外沿的 z；开放柜台后面凳子的 z、开放柜台正面最外沿的 z（都在档口自己的坐标里） */
export const STALL_SELL = -0.05, STALL_FRONT = 0.75, OPEN_SELL = -0.4, OPEN_FRONT = 0.606;

/** 一排档口：n 个、每个 w 宽，第一个的左沿在 x0；face 1 朝镜头、-1 背对。返回每个档口的中心 x */
export function stallRow(r: Rm, n: number, w: number, x0: number, z: number, face: 1 | -1, make: (k: number) => Part[], name = 'stall'): number[] {
  const xs: number[] = [];
  for (let k = 0; k < n; k++) { const x = +(x0 + w / 2 + k * w).toFixed(3); xs.push(x); r.put(name, make(k), x, z, face > 0 ? 0 : P); }
  return xs;
}

/** 轮着取：k 可以是负数、可以比表长 */
export const pick = <T>(a: readonly T[], k: number): T => a[((k % a.length) + a.length) % a.length];
/** 五种玻璃柜的灯色 */
export const LIT: string[] = ['#dbeeff', '#fff3d6', '#e3ffe9', '#ffe3ef', '#e8e3ff'];

// ── 柜里的货：都放在柜底的亮面上（IN_Y），c 是柜台中心的 z；前一排在 c + 0.13，后一排在 c − 0.06（台面底下，从正面看得见）──
/** 沿柜台排开 n 件（两头各让出 0.14）：make(第几件, x) 给这一件的零件 */
export const inRow = (w: number, n: number, make: (i: number, x: number) => Part[]): Part[] => Array.from({ length: n }, (_, i) => make(i, -w / 2 + 0.14 + ((i + 0.5) * (w - 0.28)) / n)).flat();
/** 一排面朝上的手机（亮屏、黑屏轮着）：太古广场的柜台里手机都是这样一排排平放着的 */
export const phonesUp = (w: number, n: number, z: number, cs: string[], k = 0): Part[] => inRow(w, n, (i, x) => [bx(x, IN_Y, z, 0.075, 0.012, 0.15, pick(cs, i + k), (i + k) % 3 === 1 ? { glow: true } : {})]);
/** 一排立着的小盒子（包装盒、内存条的盒子），高矮轮着 */
export const boxesUp = (w: number, n: number, z: number, cs: string[], k = 0): Part[] => inRow(w, n, (i, x) => [bx(x, IN_Y, z, Math.min(0.14, (w - 0.36) / n - 0.03), 0.1 + ((i + k) % 3) * 0.04, 0.1, pick(cs, i + k))]);
/** 一排立着的料盘（元器件的卷带盘，面朝外） */
export const reelsUp = (w: number, n: number, z: number, cs: string[], k = 0): Part[] => inRow(w, n, (i, x) => [disc(x, IN_Y + 0.075, z, 0.07, pick(cs, i + k))]);
/** 一排平放的线卷（数据线、灯带一圈圈盘着） */
export const coils = (w: number, n: number, z: number, cs: string[], k = 0, glow = false): Part[] => inRow(w, n, (i, x) => [cy(x, IN_Y, z, 0.06, 0.04, pick(cs, i + k), glow ? { glow: true } : {})]);
/** 一排立着的小屏（翻译机、学习机、小显示屏），屏面亮着 */
export const screensUp = (w: number, n: number, z: number, cs: string[], k = 0): Part[] => inRow(w, n, (i, x) => [bx(x, IN_Y, z, 0.12, 0.16, 0.012, pick(cs, i + k), { glow: true, rx: -0.3 })]);

/** 背架上一层两只立着的料盘（元器件档口） */
export const reels = (cs: string[]) => (i: number, y: number): Part[] => [disc(-0.25, y + 0.15, -0.5, 0.14, pick(cs, i)), disc(0.22, y + 0.13, -0.5, 0.12, pick(cs, i + 2))];
/** 背架上一层一排小盒子 */
export const boxes = (cs: string[], n = 2) => (i: number, y: number): Part[] => Array.from({ length: n }, (_, k) => bx(-0.3 + (k * 0.6) / Math.max(1, n - 1), y, -0.56, 0.36 / n + 0.12, 0.16 + ((i + k) % 3) * 0.04, 0.26, pick(cs, i * 2 + k)));
/** 柜里的几块托盘（老写法，平放在柜底上） */
export const trays = (cs: string[], z: number, k: number): Part[] => [bx(-0.3, IN_Y, z, 0.3, 0.04, 0.2, pick(cs, k)), bx(0.12, IN_Y, z - 0.02, 0.26, 0.06, 0.2, pick(cs, k + 1)), bx(0.38, IN_Y, z + 0.03, 0.18, 0.03, 0.16, pick(cs, k + 2))];
/** 台面上的计算器（报价用）：z 传台面的中心 */
export const calc = (z: number): Part[] => [bx(0.38, TOP_Y, z, 0.12, 0.02, 0.14, '#22252b')];
/** 拉货的小推车：底板、扶手、两只纸箱、四个轮子 */
export const cart = (): Part[] => [bx(0, 0.12, 0, 0.6, 0.05, 0.9, '#3d85c6'), bx(0, 0.17, -0.42, 0.5, 0.9, 0.04, '#8a9099'), bx(0, 0.17, 0.05, 0.5, 0.4, 0.5, '#c9a36b'), bx(0.02, 0.57, 0.05, 0.44, 0.36, 0.44, '#b98f62'),
  ...[[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([i, k]) => cy(i * 0.24, 0, k * 0.36, 0.06, 0.12, '#15171c'))];
/** 充电桩：休息区给人充手机（人民日报 2026-08-26 写过“设置休息区，提供充电服务”） */
export const charger = (): Part[] => [bx(0, 0, 0, 0.42, 1.25, 0.32, '#2e7d32'), bx(0, 0.75, 0.163, 0.3, 0.3, 0.006, '#c8f7d0', { glow: true }), ...[-0.12, 0, 0.12].map((x) => bx(x, 0.4, 0.17, 0.05, 0.1, 0.02, '#15171c'))];
/** 吊牌：挂在天花上的一块牌子和两根吊绳，h 是屋子的高 */
export const hangSign = (x: number, z: number, c: string, h: number): Part[] => [bx(x, h - 1.0, z, 1.8, 0.4, 0.05, c), bx(x, h - 1.0 + 0.12, z + 0.028, 1.2, 0.14, 0.006, '#ffffff', { glow: true }),
  bx(x - 0.7, h - 0.6, z, 0.02, 0.6, 0.02, '#8a9099'), bx(x + 0.7, h - 0.6, z, 0.02, 0.6, 0.02, '#8a9099')];
/** 机器狗（柜台上、展台上来回走的那种小玩具） */
export const robotDog = (): Part[] => [bx(0, 0.08, 0, 0.24, 0.08, 0.12, '#f4f4f1'), bx(0.15, 0.14, 0, 0.09, 0.08, 0.08, '#f4f4f1'), bx(0.18, 0.16, 0.042, 0.03, 0.02, 0.006, '#3fd0ff', { glow: true }),
  ...[[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([i, k]) => bx(i * 0.09, 0, k * 0.045, 0.03, 0.08, 0.03, '#8a9099'))];
/** 小无人机：机身、两根交叉的机臂、一盏绿灯 */
export const miniDrone = (): Part[] => [bx(0, 0, 0, 0.16, 0.05, 0.16, '#22252b'), bx(0, 0.03, 0, 0.36, 0.015, 0.03, '#8a9099', { ry: P / 4 }), bx(0, 0.03, 0, 0.36, 0.015, 0.03, '#8a9099', { ry: -P / 4 }), sp(0, -0.01, 0.08, 0.02, '#39e58c', { glow: true })];

/**
 * 天花上一排排日光灯：每盏是一个浅灰的灯罩、底下一根冷白发亮的灯管（1.2 米）。zs 每排的 z，n 盏一排，排在 x0…x1 之间，灯管的底在 y 高。
 * 光秃秃一根白杠挂在半空，远看像飘着的白条；加个灯罩，一眼看得出是日光灯。
 */
export const tubes = (y: number, zs: number[], x0: number, x1: number, n: number): Part[] => zs.flatMap((z) => Array.from({ length: n }, (_, k) => {
  const x = x0 + ((k + 0.5) * (x1 - x0)) / n; return [bx(x, y, z, 1.2, 0.05, 0.1, '#f2f8ff', { glow: true }), bx(x, y + 0.05, z, 1.32, 0.04, 0.2, '#cfd6de')];
}).flat());
/** 吊扇的叶片（挂在天花上自己转；吊杆另算天花上的东西）。venueRooms.ts 里那份没导出，照抄一份 */
export const fanBlades = (): Part[] => [cy(0, -0.06, 0, 0.12, 0.12, '#6b7078'), ...[0, 1, 2].map((i) => bx(0, -0.02, 0, 1.7, 0.02, 0.16, '#d7dade', { ry: (i * P) / 3 }))];
/** 一板缠着膜的整箱货：木栈板加一大块浅蓝灰的膜，1.24 米高 */
export const pallet = (): Part[] => [bx(0, 0, 0, 1.3, 0.14, 1.1, '#a67c52'), bx(0, 0.14, 0, 1.2, 1.1, 1.0, '#dfe8ef'), bx(0, 0.6, 0.502, 1.0, 0.04, 0.006, '#b8c4cf')];

// 椰子鸡、肠粉、烧腊三间小馆子（spec-match.md 3.5 的 M10）。原来这几扇门进去全是同一间白色快餐店（小餐馆，奥特莱斯那家是茶餐厅、老街区那家是面馆）：
// 市中心“椰子鸡”、黑溪“阿婆肠粉 · 三十年老店”、老街区“肠粉店”、圣劳伦斯“烧腊饭”、奥特莱斯“燒臘飯店”。主人的规矩：每一种地方一间自己的屋子，不是换个名字搬同一套家具。
// eatery/hotpot 椰子鸡：五张圆桌，每张中间一口锅坐在发亮的炉圈上；后墙开椰台、两筐青椰、出菜台、菜架；左墙调料台，有人在那儿调酱。
// eatery/cheung 肠粉：不锈钢蒸柜（三个抽屉关着，最上面一格的抽屉一进一出，拉出来铺着一张白白的粉皮），头顶冒白汽；酱汁台、四张小方桌和塑料凳、墙上发亮的点餐牌、收银台。
// eatery/roast 烧腊：门边的玻璃烧腊档挂着一排烧鹅和叉烧，前面是砧板台（大圆木墩、一把刀），斩料师傅站在两者中间；后墙三个卡座，两张小圆桌，米饭桶、收银台。
// 为什么都挂在 eatery 下面、只加变体：店员还是“店老板、服务员”，背景声还是人声，行当表不变，全城的店员不会跟着换人（spec-match 3.0 最后一段）。
// 屋里不放带字的东西：菜牌、点餐牌只是色块。纯数据，只引 roomKit。规矩由 app/dishRooms.test.ts 查，接线以后 venues.test.ts 也查。
import { P, Rm, at, bx, chair, counter, cy, el, fridge, plant, round, shelf, sp, stool, table, wheel, type Part, type Stand } from '../roomKit';

/** 几样东西的颜色（测试按颜色认：青椰、粉皮、烧鹅、叉烧） */
export const DISH = { coco: '#7cab3c', coco2: '#6a9a30', sheet: '#fbfbf5', goose: '#8d3b1a', charSiu: '#b3261e' } as const;
const STEEL = '#c3c8ce', STEEL2 = '#aeb4bb', TOP = '#e9edf0';
/* 坐标取到厘米：人和椅子的位置是算出来的，不留 0.15000000000000002 这种尾巴 */
const r2 = (n: number): number => Math.round(n * 100) / 100;
type Seat = [number, number, number];
/** 围着一张桌子（中心 x, z）、离桌心 d 米的四个座位：N 在后面面朝镜头，S 在前面背对镜头，W 在左边面朝右，E 在右边面朝左。给 [x, z, 朝向] */
function seatAt(x: number, z: number, d: number, s: 'N' | 'S' | 'W' | 'E'): Seat {
  return s === 'N' ? [x, r2(z - d), 0] : s === 'S' ? [x, r2(z + d), P] : s === 'W' ? [r2(x - d), z, P / 2] : [r2(x + d), z, -P / 2];
}

/** 收银台：一截柜台，上面一台收银机（发亮的小屏）、一块收款码牌、一摞打包袋。正面朝 +z，收银的人站在 -z 那一边 */
const till = (body: string): Part[] => [...counter(1.4, 0.6, 1.0, body, '#b0b6bd'), bx(0.35, 1.05, -0.08, 0.36, 0.12, 0.3, '#22252b'), bx(0.35, 1.17, -0.16, 0.28, 0.18, 0.03, '#3fd0ff', { glow: true }),
  bx(-0.42, 1.05, 0.12, 0.16, 0.22, 0.02, '#f4f4f1'), bx(-0.42, 1.12, 0.133, 0.1, 0.1, 0.006, '#22252b'), bx(-0.08, 1.05, 0, 0.24, 0.28, 0.14, '#fafafa')];
/** 天花上吊下来的一盏灯：一根吊杆、一个灯罩、一个发亮的灯泡（都是圆的，最低处 2.35 米） */
const pendant = (x: number, z: number, h: number, shade: string): Part[] => [cy(x, 2.7, z, 0.012, h - 2.7, '#6b7078'), cy(x, 2.48, z, 0.26, 0.22, shade), sp(x, 2.44, z, 0.09, '#fff3c4', { glow: true })];

// ── 椰子鸡：13 × 8.4 × 3.6 ──

/** 五张火锅桌的中心：后面一排三张、前面一排两张，错开摆 */
export const HOTPOT_TABLES: readonly [number, number][] = [[-3.4, -1.1], [-0.4, -1.1], [2.6, -1.1], [-1.9, 2.2], [1.1, 2.2]];
/** 火锅桌的椅子离桌心多远 */
export const HOT_SEAT = 0.95;
const WOOD = '#8d6e63';
/**
 * 一张火锅桌：圆桌中间一个发亮的炉圈，上面坐一口锅，锅里是椰子水炖的鸡（浅色的汤、两块鸡）；桌上一个插着吸管的青椰、三只碗、一碟菜；
 * 四把木椅子围一圈。椅子都是一个颜色，所以相邻两张桌子的椅子怎么挨着也不会有两个颜色不同的面贴在一起。占地 ±1.18
 */
function hotpotTable(): Part[] {
  return [...round(0.72, 0.74, '#eadfc8'), cy(0, 0.74, 0, 0.27, 0.035, '#ff6d2e', { glow: true }), cy(0, 0.775, 0, 0.24, 0.17, '#c9ccd1'), cy(0, 0.945, 0, 0.215, 0.012, '#f3ecd6'),
    el(0.08, 0.965, 0.05, 0.06, 0.025, 0.045, '#f0c8a0'), el(-0.09, 0.965, -0.04, 0.055, 0.025, 0.04, '#e8b98a'), sp(0.46, 0.85, 0.2, 0.11, DISH.coco), cy(0.48, 0.94, 0.2, 0.01, 0.16, '#ffffff'),
    ...[[-0.42, 0.28], [0.1, -0.5], [0.45, -0.25]].map(([x, z]) => cy(x, 0.74, z, 0.08, 0.05, '#ffffff')), cy(-0.4, 0.74, -0.18, 0.13, 0.025, '#ffffff'), sp(-0.43, 0.8, -0.2, 0.06, '#5fa53a'), sp(-0.36, 0.79, -0.14, 0.05, '#f4e3a1'),
    ...at(chair(WOOD, '#5d4037'), 0, -HOT_SEAT), ...at(chair(WOOD, '#5d4037'), 0, HOT_SEAT, P), ...at(chair(WOOD, '#5d4037'), -HOT_SEAT, 0, P / 2), ...at(chair(WOOD, '#5d4037'), HOT_SEAT, 0, -P / 2)];
}
/** 开椰台：不锈钢台身、木台面；台面上一块圆砧板、一把刀、一个刚劈开的青椰（白色的切口），后面排着三个等着开的，旁边一壶倒出来的椰子水 */
function coconutBench(): Part[] {
  return [...counter(1.8, 0.7, 0.9, '#cfd3d8', '#8a6442'), cy(-0.3, 0.95, 0.05, 0.28, 0.06, '#c49a6c'), bx(-0.22, 1.01, 0.12, 0.26, 0.012, 0.09, '#9aa3ab'), bx(-0.03, 1.01, 0.12, 0.1, 0.03, 0.035, '#3e2723'),
    sp(-0.38, 1.13, -0.02, 0.12, DISH.coco), sp(0.28, 1.07, 0.05, 0.12, DISH.coco2), cy(0.28, 1.17, 0.05, 0.075, 0.012, '#f4f1e6'), ...[0.15, 0.45, 0.75].map((x) => sp(x, 1.06, -0.24, 0.11, DISH.coco)), cy(0.66, 0.95, 0.15, 0.09, 0.26, '#e3f1f6')];
}
/** 一筐青椰：竹筐（矮圆柱、一圈深色的筐沿），上面堆着五个青椰子 */
const coconutBasket = (): Part[] => [cy(0, 0, 0, 0.3, 0.42, '#a87b47'), cy(0, 0.42, 0, 0.31, 0.03, '#7a5230'),
  sp(-0.12, 0.52, -0.08, 0.11, DISH.coco), sp(0.13, 0.52, -0.06, 0.11, DISH.coco2), sp(0, 0.52, 0.14, 0.11, DISH.coco), sp(-0.13, 0.52, 0.12, 0.1, DISH.coco2), sp(0.02, 0.68, 0.02, 0.11, DISH.coco)];
/** 调料台（自己的坐标里长 1.6、深 0.6，正面朝 +z）：一排八只小碗（酱油、辣椒、蒜蓉、葱花、香菜、芝麻、青柠、沙姜），后面三支酱料瓶和一摞小碟 */
export const SAUCES = ['#3e2723', '#d32f2f', '#f5f0e1', '#7cb342', '#558b2f', '#d7b377', '#c0ca33', '#e6c88a'];
const sauceBar = (): Part[] => [bx(0, 0, 0, 1.6, 0.85, 0.56, '#cfd3d8'), bx(0, 0.85, 0, 1.64, 0.04, 0.6, TOP), ...SAUCES.map((c, k) => cy(r2(-0.63 + k * 0.18), 0.89, 0.12, 0.07, 0.05, c)),
  ...['#5d4037', '#c62828', '#f9a825'].map((c, k) => cy(-0.5 + k * 0.2, 0.89, -0.15, 0.04, 0.2, c)), cy(0.4, 0.89, -0.14, 0.09, 0.08, '#ffffff')];
/** 出菜台：后厨窗下面一条不锈钢台，三口刚炖好的锅，一碟斩好的鸡，等着端上桌 */
const passCounter = (): Part[] => [...counter(2.2, 0.6, 0.95, '#cfd3d8', '#b0b6bd'), ...[-0.7, 0, 0.7].flatMap((x) => [cy(x, 1.0, -0.05, 0.2, 0.18, '#c9ccd1'), cy(x, 1.18, -0.05, 0.18, 0.012, '#f3ecd6')]),
  cy(0.35, 1.0, 0.18, 0.12, 0.02, '#ffffff'), el(0.33, 1.035, 0.17, 0.05, 0.02, 0.04, '#f0c8a0'), el(0.39, 1.035, 0.2, 0.04, 0.02, 0.035, '#e8b98a')];
const VEG = ['#7cb342', '#fdd835', '#f5f5f5', '#a1887f', '#f4c2b8', '#ffb74d'];

/** 椰子鸡（市中心）：一进门是一桌桌围着锅吃的人，后墙一排开椰子、上菜的台子，左墙调料台 */
export function hotpotRoom(): Rm {
  const r = new Rm(13, 8.4, 3.6); r.own = true; r.wall = '#f1ecdc'; r.floor = '#9c7b5b'; r.light = { amb: 1.15, point: 8, tint: '#fff0d4' };
  /* 后墙：开椰台、两筐青椰、出菜台（上面是后厨窗和菜牌）、菜架、饮料柜、一盆绿植 */
  r.put('coconut cracking station', coconutBench(), -4.6, -3.75).put('coconut basket', coconutBasket(), -3.0, -3.8).put('coconut basket', coconutBasket(), -2.3, -3.8);
  r.put('pass counter', passCounter(), 0.2, -3.8).back('kitchen window', 0.2, 1.75, 2.2, 0.6, '#3b3f4a').back('kitchen light', 0.2, 1.75, 1.9, 0.4, '#fff1c9', { glow: true }, 0.09);
  r.back('menu board', 0.2, 2.75, 3.6, 0.6, '#1f5c3a');
  for (let i = 0; i < 4; i++) r.back('menu board lettering', r2(-1.05 + i * 0.83), 2.75, 0.66, 0.36, ['#fff3e0', '#ffd98a', '#ffffff', '#c5e1a5'][i], { glow: true }, 0.09);
  r.put('ingredient rack', shelf(1.6, 1.6, 0.5, '#b0b6bd', VEG, 3), 2.7, -3.93).put('drink cooler', fridge(), 4.6, r.B + 0.33).put('Potted plant', plant(1), 5.9, -3.6);
  /* 左墙：调料台（转过来，正面朝屋里），上面一幅椰树画（底板、树干、树叶厚度错开，不闪） */
  r.put('condiment station', sauceBar(), -6.15, -0.8, P / 2);
  r.items.push({ n: 'palm tree painting', layer: 'wall', parts: [{ g: 'box', p: [r.L + 0.025, 2.0, -2.9], s: [0.05, 1.2, 1.6], c: '#d9ecd2' }, { g: 'box', p: [r.L + 0.04, 1.85, -3.1], s: [0.08, 0.8, 0.12], c: '#8d6e63' },
    { g: 'box', p: [r.L + 0.05, 2.35, -3.0], s: [0.1, 0.22, 0.9], c: '#43a047' }] });
  /* 五张火锅桌，每张头顶一盏吊灯 */
  for (const [x, z] of HOTPOT_TABLES) { r.put('hot pot table', hotpotTable(), x, z); r.ceil('pendant light', pendant(x, z, r.h, '#e9d6a8')); }
  const seat = (k: number, s: 'N' | 'S' | 'W' | 'E'): Seat => seatAt(HOTPOT_TABLES[k][0], HOTPOT_TABLES[k][1], HOT_SEAT, s);
  /* 上班的两位：店老板在开椰台前劈椰子；服务员在第三桌旁边倒椰子水 */
  r.who(-4.6, -3.0, { staff: true, ry: P, a: 'Clapping', wear: 6 }).who(4.1, -1.1, { staff: true, ry: -P / 2, hold: 'cup', wear: 6 });
  /* 客人：调料台前调酱的，三桌上各坐一位，饮料柜前拿饮料的 */
  r.who(-5.5, -0.8, { ry: -P / 2, hold: 'cup' }).sit(...seat(0, 'S')).sit(...seat(1, 'N')).sit(...seat(4, 'W')).who(4.6, -3.2, { ry: P });
  /* 背景人：把各桌的座位坐满（留两个空位），一个端着锅从后面走过去上菜 */
  for (const [k, s] of [[0, 'N'], [0, 'W'], [0, 'E'], [1, 'S'], [1, 'W'], [1, 'E'], [2, 'N'], [2, 'S'], [2, 'W'], [2, 'E'], [3, 'N'], [3, 'S'], [3, 'W'], [3, 'E'], [4, 'N'], [4, 'S'], [4, 'E']] as [number, 'N' | 'S' | 'W' | 'E'][]) r.exs(...seat(k, s));
  r.ex(-3.2, -2.8, { walk: [1.6, -2.8], hold: 'cup', wear: 6 });
  return r;
}

// ── 肠粉：11 × 8 × 3.4 ──

/** 蒸柜的中心 */
export const STEAMER: readonly [number, number] = [-2.7, -3.55];
/** 四张小方桌的中心 */
export const SQ_TABLES: readonly [number, number][] = [[-3.7, -1.0], [-1.3, -1.0], [-3.7, 1.4], [-1.3, 1.4]];
/** 小方桌的塑料凳离桌心多远 */
export const SQ_SEAT = 0.58;
/**
 * 肠粉蒸柜（自己的坐标里 1.5 宽、0.8 深、1.5 高，正面朝 +z）：不锈钢柜身，下面三个关着的抽屉（各一个拉手），最上面一格是个深色的口子——会动的那个抽屉从这儿进出；
 * 柜顶一根小烟囱、一个铁盘，盘里三条卷好的肠粉
 */
function steamCabinet(): Part[] {
  return [bx(0, 0, 0, 1.5, 1.5, 0.8, STEEL), ...[0.12, 0.44, 0.76].flatMap((y) => [bx(0, y, 0.415, 1.3, 0.26, 0.03, STEEL2), bx(0, y + 0.1, 0.44, 0.5, 0.04, 0.02, '#6b7078')]),
    bx(0, 1.08, 0.405, 1.32, 0.3, 0.01, '#3a3d45'), cy(0.5, 1.5, -0.1, 0.1, 0.32, '#8a9099'), bx(-0.3, 1.5, 0.05, 0.6, 0.05, 0.4, '#d9dde2'), ...[-0.08, 0.05, 0.18].map((z) => wheel(-0.3, 1.585, z, 0.035, 0.4, DISH.sheet))];
}
/** 会动的那个抽屉（自己的坐标：面板的背面在 z = 0，托盘往 -z 伸 0.6）：托盘上铺着一张白白的粉皮，面板上一个拉手 */
const steamDrawer = (): Part[] => [bx(0, 0, -0.3, 1.24, 0.04, 0.6, '#d9dde2'), bx(0, 0.04, -0.3, 1.1, 0.012, 0.5, DISH.sheet), bx(0, 0, 0.015, 1.3, 0.28, 0.03, STEEL2), bx(0, 0.12, 0.04, 0.5, 0.04, 0.02, '#6b7078')];
/** 米浆桶：白桶、蓝盖子，插着一把长柄勺 */
const milkBucket = (): Part[] => [cy(0, 0, 0, 0.26, 0.62, '#f4f4f1'), cy(0, 0.62, 0, 0.27, 0.04, '#1e88e5'), cy(0.1, 0.66, 0.05, 0.015, 0.4, '#8a9099'), cy(0.1, 0.66, 0.05, 0.06, 0.03, '#8a9099')];
/** 酱汁台：不锈钢台，三锅酱（酱油、辣椒油、花生酱），一摞碟子，一碟刚淋好酱的肠粉 */
const sauceTable = (): Part[] => [bx(0, 0, 0, 1.2, 0.86, 0.6, STEEL), bx(0, 0.86, 0, 1.24, 0.04, 0.64, TOP),
  cy(-0.4, 0.9, -0.1, 0.13, 0.22, '#8a9099'), cy(-0.4, 1.12, -0.1, 0.115, 0.01, '#4e2a12'), cy(-0.05, 0.9, -0.12, 0.1, 0.16, '#8a9099'), cy(-0.05, 1.06, -0.12, 0.085, 0.01, '#c62828'),
  cy(0.28, 0.9, -0.12, 0.09, 0.14, '#8a9099'), cy(0.28, 1.04, -0.12, 0.075, 0.01, '#e0a83a'), cy(0.45, 0.9, 0.16, 0.12, 0.1, '#ffffff'),
  cy(-0.15, 0.9, 0.17, 0.15, 0.015, '#ffffff'), wheel(-0.15, 0.95, 0.12, 0.035, 0.22, DISH.sheet), wheel(-0.15, 0.95, 0.21, 0.035, 0.22, DISH.sheet)];
/** 小方桌：0.8 见方、0.74 高；一碟两条肠粉、一杯豆浆、一筒筷子；四张塑料凳。占地 ±0.76 */
const squareTable = (stoolC: string): Part[] => [...table(0.8, 0.8, 0.74, '#ece8df', '#8a9099'), cy(0, 0.74, 0.12, 0.14, 0.015, '#ffffff'), wheel(0, 0.79, 0.08, 0.035, 0.2, DISH.sheet), wheel(0, 0.79, 0.16, 0.035, 0.2, DISH.sheet),
  cy(0.24, 0.74, -0.2, 0.05, 0.12, '#f3ead2'), cy(-0.27, 0.74, -0.26, 0.04, 0.12, '#8d6e63'), ...[[0, -SQ_SEAT], [0, SQ_SEAT], [-SQ_SEAT, 0], [SQ_SEAT, 0]].flatMap(([x, z]) => at(stool(stoolC), x, z))];

/** 肠粉（黑溪“阿婆肠粉”、老街区“肠粉店”）：师傅守着蒸柜一屉一屉地拉，旁边淋酱，坐着吃的、拎着打包袋等的 */
export function cheungRoom(): Rm {
  const r = new Rm(11, 8, 3.4); r.own = true; r.wall = '#f4f1ea'; r.floor = '#b9b4aa'; r.light = { amb: 1.2, point: 8, tint: '#f6fbff' };
  const [SX, SZ] = STEAMER;
  /* 后墙：米浆桶、蒸柜（最上面那屉一进一出，头顶冒白汽）、酱汁台、点餐牌、饮料柜 */
  r.put('rice batter bucket', milkBucket(), -4.3, -3.55).put('rice roll steamer', steamCabinet(), SX, SZ).put('sauce station', sauceTable(), -0.95, -3.65);
  r.move(steamDrawer(), [SX, 1.09, SZ + 0.4], [SX, 1.09, SZ + 0.76], 3.2, { mode: 'swing' });
  r.ceil('steam', [sp(-2.95, 2.06, -3.45, 0.13, '#f2f5f7'), sp(-2.65, 2.3, -3.4, 0.17, '#eef2f5'), sp(-2.35, 2.62, -3.5, 0.12, '#f2f5f7'), sp(-2.8, 2.8, -3.3, 0.1, '#eef2f5')]);
  r.back('ordering menu', 1.5, 2.3, 3.0, 1.1, '#22252b');
  for (let i = 0; i < 3; i++) { const y = r2(2.62 - i * 0.32); r.back('ordering menu lettering', 2.05, y, 1.7, 0.14, ['#ffd54f', '#ffffff', '#ffab91'][i], { glow: true }, 0.09).back('ordering menu picture', 0.55, y, 0.6, 0.24, ['#fff8e1', '#ffe0b2', '#f8bbd0'][i], { glow: true }, 0.09); }
  r.put('drink cooler', fridge(), 4.4, r.B + 0.33);
  /* 四张小方桌（红凳、蓝凳错开），右边收银台，靠右墙两张给等打包的人坐的塑料凳；左墙一张红纸 */
  SQ_TABLES.forEach(([x, z], k) => r.put('small square table', squareTable(k % 2 ? '#1e88e5' : '#e53935'), x, z));
  r.put('checkout counter', till('#e8dcc6'), 3.3, -1.4).put('plastic stool', stool('#1e88e5'), 4.95, -2.5).put('plastic stool', stool('#e53935'), 4.95, -1.95);
  r.left('red paper sign', -0.4, 1.9, 0.9, 0.6, '#c62828', {}, 0.05);
  const seat = (k: number, s: 'N' | 'S' | 'W' | 'E'): Seat => seatAt(SQ_TABLES[k][0], SQ_TABLES[k][1], SQ_SEAT, s);
  /* 上班的两位：师傅（店老板）在蒸柜前，收银的在收银台后面 */
  r.who(SX, -2.5, { staff: true, ry: P, a: 'Clapping', hat: 'chef', wear: 6 }).who(3.3, -2.05, { staff: true });
  /* 客人：坐着吃的两位，扫码付钱的，拎着打包袋等的，站在后面看点餐牌的 */
  r.sit(...seat(0, 'S')).who(3.3, -0.75, { ry: P, hold: 'phone' }).who(2.3, -0.5, { ry: P / 2, hold: 'bag' }).sit(...seat(3, 'W')).who(1.6, -3.2, { ry: P });
  /* 背景人：小方桌坐了大半；一个坐在塑料凳上等打包，一个拎着袋子站着等；一个端着碟子从酱汁台走到前面 */
  for (const [k, s] of [[0, 'N'], [0, 'E'], [1, 'S'], [1, 'W'], [1, 'N'], [2, 'N'], [2, 'E'], [2, 'W'], [3, 'S'], [3, 'E']] as [number, 'N' | 'S' | 'W' | 'E'][]) r.exs(...seat(k, s));
  r.exs(4.95, -2.5, -P / 2, { hold: 'bag' }).ex(4.35, -0.6, { ry: -P / 2, hold: 'bag' }).ex(0.3, -2.6, { walk: [0.3, 2.6], hold: 'cup', wear: 6 });
  return r;
}

// ── 烧腊：12 × 8 × 3.4 ──

/** 烧腊档的中心（靠右墙、门的里边）和三个卡座的中心 x（卡座一头顶着后墙，中心 z 是 BOOTH_Z） */
export const ROAST_CASE: readonly [number, number] = [5.48, -1.2];
export const BOOTHS: readonly number[] = [-4.7, -2.7, -0.7];
export const BOOTH_Z = -3.4, BOOTH_SEAT = 0.6;
/** 两张小圆桌的中心、圆凳离桌心多远 */
export const ROUND_TABLES: readonly [number, number][] = [[-3.9, 0.3], [-1.5, 1.1]];
export const RT_SEAT = 0.62;
/**
 * 玻璃烧腊档（自己的坐标里长 3.0、深 1.0，正面朝 +z）：不锈钢底柜和台面，前面一道矮玻璃挡板；四根柱子撑着顶棚，顶棚前沿一块红招牌（一道金色的条，不写字），底下一条灯；
 * 一根横杆上挂着四只烧鹅、四条叉烧，台面上一块烧肉、一只豉油鸡。挡板只到 1.26 米，挂着的东西从 1.16 米往上，所以从外面看得见
 */
function roastCase(): Part[] {
  return [bx(0, 0, 0, 3.0, 0.9, 0.95, STEEL), bx(0, 0.9, 0, 3.04, 0.04, 0.99, TOP), bx(0, 0.55, 0.478, 2.9, 0.12, 0.006, '#c62828'), bx(0, 0.94, 0.45, 2.96, 0.32, 0.02, '#dff1f6'),
    ...[[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([i, k]) => bx(i * 1.49, 0.94, k * 0.46, 0.04, 1.26, 0.04, '#8a9099')), bx(0, 2.2, 0, 3.04, 0.06, 0.99, '#8a9099'),
    bx(0, 2.26, 0.4, 3.04, 0.3, 0.06, '#b71c1c'), bx(0, 2.35, 0.433, 2.0, 0.12, 0.006, '#ffd54f', { glow: true }), bx(0, 2.15, 0.1, 2.8, 0.04, 0.5, '#fff1c9', { glow: true }), bx(0, 1.95, 0, 2.9, 0.03, 0.03, '#6b7078'),
    ...[-1.15, -0.65, -0.15, 0.35].flatMap((x) => [bx(x, 1.75, 0, 0.015, 0.2, 0.015, '#6b7078'), cy(x, 1.62, 0, 0.03, 0.14, '#6d2a10'), el(x, 1.4, 0, 0.15, 0.24, 0.12, DISH.goose)]),
    ...[0.85, 1.02, 1.19, 1.36].flatMap((x) => [bx(x, 1.78, 0.05, 0.012, 0.17, 0.012, '#6b7078'), bx(x, 1.38, 0.05, 0.08, 0.4, 0.05, DISH.charSiu)]),
    bx(-0.8, 0.94, -0.15, 0.5, 0.1, 0.3, '#c9773e'), bx(-0.8, 1.04, -0.15, 0.48, 0.025, 0.28, '#e8b46a'), cy(0.3, 0.94, -0.2, 0.22, 0.02, TOP), el(0.3, 1.02, -0.2, 0.17, 0.07, 0.11, '#e6b25a')];
}
/** 砧板台：不锈钢台（0.94 × 1.44，0.86 高），台面上一个大圆木墩（切面颜色浅一点）、一把斩件的刀，一碟斩好的烧鹅、两个叠起来的打包盒 */
const chopBench = (): Part[] => [bx(0, 0, 0, 0.9, 0.82, 1.4, STEEL), bx(0, 0.82, 0, 0.94, 0.04, 1.44, TOP), cy(0, 0.86, -0.15, 0.32, 0.22, '#a06a35'), cy(0, 1.08, -0.15, 0.3, 0.01, '#c89058'),
  bx(0.05, 1.09, -0.12, 0.09, 0.012, 0.26, '#9aa3ab'), bx(0.05, 1.09, 0.06, 0.035, 0.03, 0.1, '#3e2723'),
  cy(-0.05, 0.86, 0.42, 0.16, 0.02, '#ffffff'), ...[[-0.1, 0.38], [0, 0.46], [0.04, 0.36]].map(([x, z]) => el(x - 0.05, 0.9, z, 0.05, 0.025, 0.035, DISH.goose)),
  bx(-0.27, 0.86, -0.55, 0.2, 0.1, 0.16, '#f4f4f1'), bx(-0.27, 0.96, -0.55, 0.2, 0.1, 0.16, '#f4f4f1')];
/** 米饭桶：铁架子上一个大不锈钢桶，盖子上搁着一把饭勺 */
const riceBucket = (): Part[] => [cy(0, 0, 0, 0.26, 0.45, '#8a9099'), cy(0, 0.45, 0, 0.32, 0.6, '#d9dde2'), cy(0, 1.05, 0, 0.33, 0.04, '#b0b6bd'), cy(0, 1.09, 0, 0.05, 0.05, '#22252b'), bx(0.2, 1.09, 0.1, 0.08, 0.02, 0.3, '#f4efe2')];
const BOOTH_C = '#2e6b4f';
/** 卡座（自己的坐标里，一头顶着后墙 -z）：两条对着的长条软座带高靠背，中间一张窄桌，桌上两碟烧腊饭（白饭、几片叉烧、几块烧鹅）、两杯茶。占地 1.7 × 1.1，座位在 x = ±0.6 */
const booth = (): Part[] => [...[-1, 1].flatMap((s) => [bx(s * BOOTH_SEAT, 0, 0, 0.5, 0.45, 1.1, BOOTH_C), bx(s * 0.79, 0, 0, 0.12, 1.1, 1.1, BOOTH_C)]),
  bx(0, 0.72, -0.05, 0.6, 0.05, 0.9, '#f1e6d0'), cy(0, 0, -0.05, 0.05, 0.72, '#8a9099'), cy(0, 0, -0.05, 0.22, 0.03, '#8a9099'),
  ...[-0.25, 0.15].flatMap((z, k) => { const s = k ? 1 : -1; return [cy(s * 0.08, 0.77, z, 0.14, 0.02, '#ffffff'), el(s * 0.08, 0.81, z, 0.08, 0.03, 0.08, DISH.sheet), el(s * 0.08 + 0.05, 0.83, z + 0.03, 0.05, 0.015, 0.03, DISH.charSiu),
    el(s * 0.08 + 0.04, 0.83, z - 0.05, 0.045, 0.02, 0.03, DISH.goose), cy(-s * 0.17, 0.77, z + 0.08, 0.04, 0.07, '#e8dcc2')]; })];
/** 小圆桌：一碟叉烧饭、一杯冻柠茶，三张圆凳（左、右、前）。占地 x ±0.8、z -0.45…0.8 */
const roundTable = (): Part[] => [...round(0.45, 0.74, '#f1e6d0'), cy(0.05, 0.74, 0.08, 0.14, 0.02, '#ffffff'), el(0.03, 0.78, 0.08, 0.08, 0.03, 0.08, DISH.sheet), el(0.09, 0.8, 0.04, 0.05, 0.015, 0.03, DISH.charSiu),
  cy(-0.2, 0.74, -0.15, 0.05, 0.14, '#d9b26a'), ...[[-RT_SEAT, 0], [RT_SEAT, 0], [0, RT_SEAT]].flatMap(([x, z]) => at(stool('#8d2f2f'), x, z))];

/** 烧腊（圣劳伦斯“烧腊饭”、奥特莱斯“燒臘飯店”）：门边挂着烧鹅的玻璃档，师傅在砧板上斩料，后墙一排卡座 */
export function roastRoom(): Rm {
  const r = new Rm(12, 8, 3.4); r.own = true; r.wall = '#f3e9d8'; r.floor = '#a65a45'; r.light = { amb: 1.15, point: 8, tint: '#ffecc8' };
  /* 右墙、门的里边：玻璃烧腊档（转过来，正面朝屋里），前面砧板台；后面角上米饭桶 */
  r.put('BBQ meat counter', roastCase(), ROAST_CASE[0], ROAST_CASE[1], -P / 2).put('chopping station', chopBench(), 3.95, -1.2).put('rice bucket', riceBucket(), 4.6, -3.3);
  /* 后墙：三个卡座（头顶一条镜面、一块带菜图的红菜牌），收银台 */
  for (const x of BOOTHS) r.put('booth seat', booth(), x, BOOTH_Z);
  r.back('mirror panel', -2.7, 1.55, 5.6, 0.6, '#cfe0e8', {}, 0.03).back('menu board', -2.7, 2.45, 5.6, 0.7, '#7a1f1f');
  for (let i = 0; i < 6; i++) r.back('menu board picture', r2(-5.0 + i * 0.92), 2.45, 0.7, 0.44, ['#f6c28b', '#e57373', '#fff3e0', '#ffcc80', '#d7a86e', '#ffe0b2'][i], { glow: true }, 0.09);
  r.put('checkout counter', till('#8d2f2f'), 2.6, -2.85);
  /* 中间两张小圆桌（头顶各一盏吊灯），左墙饮料柜 */
  for (const [x, z] of ROUND_TABLES) { r.put('small round table', roundTable(), x, z); r.ceil('pendant light', pendant(x, z, r.h, '#d8b27a')); }
  r.put('drink cooler', fridge(), -5.65, -1.4, P / 2);
  /* 上班的两位：斩料师傅（店老板）站在烧腊档和砧板台中间、面朝砧板；收银的在收银台后面 */
  const chopper: Partial<Stand> = { staff: true, ry: -P / 2, a: 'Clapping', hat: 'chef', wear: 6 };
  r.who(4.7, -1.2, chopper).who(2.6, -3.55, { staff: true });
  /* 客人：在砧板台前点斩料的，在收银台付钱的，卡座和小圆桌上各坐一位，站在烧腊档前看烧鹅的 */
  const [S2x, S2z] = ROUND_TABLES[1];
  r.who(3.1, -0.9, { ry: P / 2, hold: 'phone' }).who(2.6, -2.15, { ry: P, hold: 'bag' }).sit(r2(BOOTHS[1] + BOOTH_SEAT), -3.08, -P / 2).sit(r2(S2x + RT_SEAT), S2z, -P / 2).who(4.3, 0.9, { ry: 2.4 });
  /* 背景人：三个卡座坐了十位，小圆桌五位；一个端着碟子从收银台那边走过来；一个外卖骑手在门口等单 */
  const sides: [number, number, number][] = [[0, -1, -3.62], [0, -1, -3.08], [0, 1, -3.62], [0, 1, -3.08], [1, -1, -3.62], [1, -1, -3.08], [1, 1, -3.62], [2, -1, -3.35], [2, 1, -3.62], [2, 1, -3.08]];
  for (const [b, s, z] of sides) r.exs(r2(BOOTHS[b] + s * BOOTH_SEAT), z, s < 0 ? P / 2 : -P / 2);
  const [S1x, S1z] = ROUND_TABLES[0];
  r.exs(r2(S1x - RT_SEAT), S1z, P / 2).exs(r2(S1x + RT_SEAT), S1z, -P / 2).exs(S1x, r2(S1z + RT_SEAT), P).exs(r2(S2x - RT_SEAT), S2z, P / 2).exs(S2x, r2(S2z + RT_SEAT), P);
  r.ex(1.0, -1.7, { walk: [-2.8, -1.7], hold: 'cup', wear: 6 }).ex(3.2, 0.3, { ry: P / 2, wear: 2, hat: 'helmet:#fdd835', hold: 'phone' });
  return r;
}

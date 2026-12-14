// 街边五种小门面（spec-match.md 3.5 的 M18）。主人的规矩：每栋能进的楼，屋里要是这栋楼该有的样子，不能改个名字就搬同一套家具。
// shop/exchange「找換店」（新）：奥特莱斯的找換店原来进的是一整间银行。现在是一个玻璃兑换窗口（窗下一道小槽），后墙一块发亮的汇率牌，柜台后面一台验钞机、一个保险柜，左墙一排等候椅。
// shop/keys「修鞋配钥匙」（新）：老街区的修鞋配钥匙原来是五金便利店。现在左边是钥匙墙和配钥匙机（台上一片刀轮在转），右边是修鞋台、补鞋机和一架修好的鞋。
// shop/phonefix「手机维修 · 贴膜」（新）：三家修手机的小店原来进的是五个档口的手机市场。现在一张压着手机的玻璃柜台、靠左墙的维修工位、贴膜台、一面手机壳墙、一台话费充值机。
// shop/hardware「杂货 · 五金」（重搭）：原来是便利店多一把梯子、两台饮料冷柜。现在一面挂满锤子扳手的五金墙、螺丝抽屉柜、水管架、电线卷、斜靠的梯子、油漆桶堆，一台饮料冷柜都没有。
// hall/labor「职业介绍所」（新）：北约克街边的「日结」「职业介绍」原来进的是整间芬治劳务市场。现在后墙贴满招工单，两张登记桌，左前两块 A 字招工牌，一块小黑板，左墙一排塑料凳。
// 前四间挂在现成的 shop 下面（店员、店老板），职业介绍所挂在 hall 下面（窗口工作人员、引导员）：不加新种类，加了行当表会变长，全城的店员都会换人（spec-match.md 3.0 末尾）。
// 屋里不放带字的东西、不放品牌，颜色和形状说明是什么地方。纯数据，只引 roomKit。规矩由 app/tinyShops.test.ts 查，接线以后 venues.test.ts 也查。
import { P, Rm, at, bx, chair, counter, cy, disc, el, lift, monitor, plant, sp, stool, table, waitRow, waterCooler, wheel, type Part } from '../roomKit';

/** 两点之间的朝向：站在 (x, z) 的人面朝 (tx, tz)，取到千分之一 */
const face = (x: number, z: number, tx: number, tz: number): number => Math.round(Math.atan2(tx - x, tz - z) * 1000) / 1000;
/** 一个不转的方块零件，p 是中心（贴墙的东西用它写，位置好算） */
const box = (x: number, y: number, z: number, w: number, h: number, d: number, c: string, o: Partial<Part> = {}): Part => ({ g: 'box', p: [x, y, z], s: [w, h, d], c, ...o });

// ── 找換店 ──

/** 兑换窗口的框色、下面那道小槽的颜色（测试按它认出小槽） */
export const FRAME = '#90a4ae', SLOT = '#22252b';
/**
 * 兑换窗口（3.4 × 0.68，台面 1.05 高，玻璃框顶到 2.41；正面朝 +z，柜员站在后面）：深灰蓝的柜身、浅色台面，台面前沿一道黑色的小槽（递钱递证件的地方）；
 * 台上四根细框分出三格，两边两格下半截是磨砂玻璃，中间一格空着（屋里画不出透明的玻璃，留空才看得见柜员）；顶上一条墨绿的门头和一道亮的灯条
 */
function exchangeWindow(): Part[] {
  return [bx(0, 0, 0, 3.4, 1.0, 0.6, '#455a64'), bx(0, 0.15, 0.303, 3.2, 0.6, 0.006, '#37474f'), bx(0, 1.0, 0, 3.48, 0.05, 0.68, '#e0dcd2'), bx(0, 1.05, 0.2, 0.46, 0.03, 0.18, SLOT),
    ...[-1.68, -0.5, 0.5, 1.68].map((x) => bx(x, 1.05, -0.12, 0.05, 1.2, 0.05, FRAME)), ...[-1.09, 1.09].map((x) => bx(x, 1.05, -0.12, 1.1, 0.55, 0.02, '#cfe3ea')),
    bx(0, 1.05, -0.12, 0.94, 0.04, 0.12, '#b0bec5'), bx(0, 2.25, -0.12, 3.46, 0.16, 0.08, '#00695c'), bx(0, 2.29, -0.075, 2.4, 0.07, 0.01, '#ffe082', { glow: true })];
}
/** 验钞机那张小桌（1.1 × 0.55，高 0.78，正面朝 +z）：台上一台白色验钞机（亮着绿色的读数屏、斜着的进钞斗、出钞的托板），旁边两沓钞票（只是两种颜色的扁块），一盏紫光的验钞灯 */
function billDesk(): Part[] {
  return [...table(1.1, 0.55, 0.78, '#8d6e63', '#5d4037'), bx(-0.15, 0.78, -0.02, 0.36, 0.22, 0.3, '#e9edf0'), bx(-0.15, 0.86, 0.131, 0.16, 0.06, 0.006, '#39e58c', { glow: true }),
    bx(-0.15, 0.98, -0.1, 0.3, 0.03, 0.14, '#b0bec5', { rx: -0.4 }), bx(-0.15, 0.82, 0.16, 0.26, 0.02, 0.08, '#cfd3d8'),
    bx(0.28, 0.78, 0.02, 0.32, 0.05, 0.16, '#c9b27a'), bx(0.28, 0.83, 0.02, 0.3, 0.04, 0.15, '#9fc5a8'), cy(0.38, 0.78, -0.17, 0.05, 0.1, '#5e35b1'), sp(0.38, 0.93, -0.17, 0.05, '#b388ff', { glow: true })];
}
/** 保险柜（0.7 × 0.6，高 1.03，正面朝 +z）：深灰的柜身、一扇门、一个圆拨盘、一根把手 */
const safeBox = (): Part[] => [bx(0, 0, 0, 0.7, 1.0, 0.6, '#5d6d7e'), bx(0, 0.08, 0.303, 0.6, 0.84, 0.006, '#4f5d6b'), disc(0.12, 0.6, 0.315, 0.07, '#cfd3d8'), bx(-0.16, 0.42, 0.315, 0.04, 0.18, 0.02, '#cfd3d8'), bx(0, 1.0, 0, 0.74, 0.03, 0.64, '#3e4a56')];
/** 汇率牌有几行（一行一种钱：左边一小块颜色，右边买入、卖出两道亮条） */
export const RATE_ROWS = 5;
/** 汇率牌上买入、卖出两道亮条的颜色 */
export const BUY = '#ff5a36', SELL = '#39e58c';
const CHIPS = ['#c62828', '#1565c0', '#f2c200', '#2e7d32', '#6a1b9a'];
/** 汇率牌（后墙上，中心在 (x, y)）：黑底板，顶上一道金黄的亮条当标题，下面五行：一块颜色、一道红的、一道绿的，都只是色块，不写字、不画国旗 */
function rateBoard(r: Rm, x: number, y: number): void {
  const z = r.B, parts: Part[] = [box(x, y, z + 0.025, 2.8, 0.9, 0.05, '#1b1d22'), box(x, y + 0.33, z + 0.04, 2.5, 0.1, 0.08, '#ffd56a', { glow: true })];
  for (let i = 0; i < RATE_ROWS; i++) { const yy = y + 0.17 - i * 0.12; parts.push(box(x - 1.18, yy, z + 0.045, 0.2, 0.08, 0.09, CHIPS[i]), box(x - 0.35, yy, z + 0.04, 0.95, 0.06, 0.08, BUY, { glow: true }), box(x + 0.75, yy, z + 0.04, 0.95, 0.06, 0.08, SELL, { glow: true })); }
  r.items.push({ n: 'exchange rate board', layer: 'wall', parts });
}
/** 兑换窗口的中心：柜员站在它正后面，四个排队的人排在它正前面 */
export const WINDOW_AT: [number, number] = [-0.8, -1.6];
/**
 * shop/exchange 找換店：8 × 6.5 × 3.4，浅灰墙、水磨石地。门在右墙 z = 1.25。
 * 后面一排：兑换窗口横在屋子中间偏左，窗口后面左边是验钞机那张小桌（老板背对着人在点钱）、右边一个保险柜；后墙高处一块发亮的汇率牌。
 * 前面：窗口前一道黄色的一米线，四个人排成一列；左墙一排等候椅，左后角一盆绿植把柜台和左墙之间的空当挡上。右前方空着：玩家进门站的地方。
 * 上班的两个位置排在最前面：行当表是“店员、店老板”，所以先是窗口里的柜员，再是点钱的老板（夜里只留柜员）。
 */
export function exchangeBooth(): Rm {
  const r = new Rm(8, 6.5, 3.4); r.own = true; r.wall = '#e8eef0'; r.floor = '#c7c2b8'; r.light = { amb: 1.2, point: 7, tint: '#f6fbff' };
  const [wx, wz] = WINDOW_AT;
  r.put('exchange window', exchangeWindow(), wx, wz).put('bill counter', billDesk(), -2.1, -2.95).put('safe', safeBox(), 0.6, -2.85);
  rateBoard(r, wx, 2.85);
  r.right('licence', -1.5, 2.55, 0.6, 0.45, '#6d4c41', {}, 0.04).right('licence', -1.5, 2.55, 0.48, 0.33, '#fff8e1', {}, 0.06);
  r.flat('wait-here line', wx, -0.45, 1.8, 0.08, '#f2c200');
  r.ceil('camera', [cy(-2.9, 3.3, -0.9, 0.09, 0.08, '#e9edf0'), sp(-2.9, 3.27, -0.9, 0.08, '#22252b')]);
  r.put('waiting chair', waitRow(4, '#26a69a'), -3.62, 1.2, P / 2).put('Potted plant', plant(0.9), -3.4, -1.6);
  /* 人：柜员在窗口里面朝外，老板在小桌前点钱；窗口前一个在递证件，三个在一米线外排着；等候椅上坐着一个看手机的 */
  r.who(wx, -2.3, { staff: true, ry: 0 }).who(-2.1, -2.3, { staff: true, ry: P });
  r.who(wx, -0.85, { ry: P, hold: 'bag' }).who(wx, 0.0, { ry: P, hold: 'phone' }).who(wx, 0.6, { ry: P }).who(wx, 1.2, { ry: P, hold: 'bag' }).sit(-3.6, 0.36, P / 2, { hold: 'phone' });
  /* 背景人：等候椅上又坐着一个；一个站着拿手机拍汇率牌 */
  r.exs(-3.6, 1.48, P / 2, { hold: 'bag' }).ex(1.5, -0.7, { ry: face(1.5, -0.7, wx, r.B), hold: 'phone' });
  return r;
}

// ── 修鞋配钥匙 ──

/** 钥匙的颜色（铜的、银的、红铜的）和钥匙头上套的彩色胶套 */
export const KEYS = ['#c9a04a', '#cfd3d8', '#b87333'], KEY_CAPS = ['#e53935', '#1e88e5', '#43a047', '#fdd835', '#8e24aa', '#cfd3d8'];
/** 钥匙墙上挂几排、每排几把 */
export const KEY_ROWS = 5, KEY_COLS = 12;
/** 钥匙墙（2.4 × 0.44，高 2.31，靠后墙）：下面一截木柜（放钥匙坯），上面一块洞洞板，五排挂满了钥匙坯：一根细的钥匙身、一个套着彩色胶套的钥匙头 */
function keyBoard(): Part[] {
  const out: Part[] = [bx(0, 0, 0, 2.4, 0.85, 0.4, '#6d5a48'), bx(0, 0.12, 0.203, 2.2, 0.6, 0.006, '#7d6a58'), bx(0, 0.85, 0, 2.46, 0.04, 0.44, '#4e3e30'), bx(0, 0.89, -0.17, 2.36, 1.36, 0.04, '#c8b48a'), bx(0, 2.25, -0.17, 2.44, 0.06, 0.06, '#4e3e30')];
  for (let i = 0; i < KEY_ROWS; i++) for (let k = 0; k < KEY_COLS; k++) { const x = -1.045 + k * 0.19, y = 1.0 + i * 0.24; out.push(bx(x, y, -0.135, 0.025, 0.09, 0.01, KEYS[(i + k) % KEYS.length]), bx(x, y + 0.09, -0.135, 0.05, 0.05, 0.012, KEY_CAPS[(i * 5 + k) % KEY_CAPS.length])); }
  return out;
}
/** 配钥匙机上那片刀轮在屋里的位置（会动的东西绕着它自己转） */
export const CUTTER_AT: [number, number, number] = [-2.55, 1.13, -1.9];
/** 刀轮转得多快（弧度每秒）：飞快 */
export const CUTTER_SPIN = 9;
/** 配钥匙机（在一张 1.6 × 0.6、高 0.82 的木桌上，正面朝 +z）：铸铁色的机座、侧面的电机、两个夹钥匙的虎钳、刀轮上方一块黄色的护罩；桌角一盏台灯，一盘钥匙坯 */
function keyMachine(): Part[] {
  return [...table(1.6, 0.6, 0.82, '#8a6442', '#5d4037'), bx(-0.1, 0.82, -0.05, 0.6, 0.16, 0.36, '#3d5a80'), wheel(0.32, 1.1, -0.15, 0.12, 0.26, '#2b4a6e'), bx(-0.25, 0.98, 0.04, 0.14, 0.08, 0.14, '#cfd3d8'), bx(0.05, 0.98, 0.06, 0.12, 0.07, 0.12, '#b0bec5'),
    bx(0.05, 1.2, 0.05, 0.24, 0.03, 0.12, '#ffb300'), cy(0.05, 0.98, -0.12, 0.03, 0.2, '#3a3d45'),
    cy(0.62, 0.82, -0.2, 0.07, 0.02, '#3a3d45'), cy(0.62, 0.84, -0.2, 0.012, 0.36, '#3a3d45'), sp(0.62, 1.22, -0.15, 0.06, '#fff3c4', { glow: true }),
    bx(-0.58, 0.82, 0.12, 0.3, 0.03, 0.2, '#8a9099'), ...[0, 1, 2, 3, 4].map((k) => bx(-0.68 + k * 0.05, 0.85, 0.12, 0.025, 0.012, 0.12, '#c9a04a'))];
}
/** 刀轮（会动的那一截）：一片银色的圆刀，上面一道深色的条，转起来看得出来在转 */
const cutter = (): Part[] => [cy(0, -0.01, 0, 0.09, 0.02, '#e0e0e0'), bx(0, 0.01, 0, 0.16, 0.006, 0.03, '#455a64')];
/** 胶水罐的颜色（测试按它认出修鞋台上的胶水） */
export const GLUE = '#f2c200';
/** 修鞋台（1.4 × 0.6，高 0.55 的矮台，正面朝 +z）：台上一根铁鞋楦（上面套着一只鞋底朝天的鞋）、两罐胶水、一把锤子、一双在修的鞋、一块皮料；台子后面是师傅坐的小板凳 */
function cobblerBench(): Part[] {
  return [...table(1.4, 0.6, 0.55, '#7a5a3e', '#4e3e30'), cy(0.35, 0.55, -0.05, 0.03, 0.32, '#3a3d45'), el(0.35, 0.92, -0.02, 0.06, 0.04, 0.14, '#5d4037'),
    cy(-0.45, 0.55, 0.12, 0.05, 0.1, GLUE), cy(-0.45, 0.65, 0.12, 0.052, 0.015, '#c62828'), cy(-0.3, 0.55, 0.16, 0.04, 0.08, '#e9edf0'),
    bx(-0.02, 0.55, 0.16, 0.25, 0.025, 0.025, '#8a6442'), bx(0.11, 0.55, 0.16, 0.04, 0.05, 0.07, '#3a3d45'), el(-0.05, 0.6, -0.12, 0.06, 0.05, 0.14, '#5d4037'), el(0.1, 0.6, -0.12, 0.06, 0.05, 0.14, '#5d4037'),
    bx(-0.5, 0.55, -0.15, 0.25, 0.012, 0.18, '#a1887f'),
    bx(0, 0.3, -0.55, 0.36, 0.04, 0.26, '#a67c52'), ...[[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([i, k]) => bx(i * 0.14, 0, -0.55 + k * 0.09, 0.04, 0.3, 0.04, '#8a6442'))];
}
/** 修好的鞋的颜色（黑皮鞋、棕皮鞋、白波鞋、红高跟、蓝布鞋） */
export const SHOES = ['#212121', '#6d4c41', '#f4f4f1', '#c62828', '#3949ab'];
/** 鞋架上几层、每层几双 */
export const SHOE_ROWS = 4, SHOE_PAIRS = 5;
/** 鞋架（2.0 × 0.36，高 1.5，靠后墙）：两块侧板、四层隔板，每层五双修好的鞋，每双鞋上夹一张白色的取鞋单 */
function shoeRack(): Part[] {
  const out: Part[] = [bx(-0.98, 0, 0, 0.04, 1.5, 0.36, '#8a6442'), bx(0.98, 0, 0, 0.04, 1.5, 0.36, '#8a6442'), bx(0, 0, -0.165, 1.92, 1.5, 0.03, '#a1887f')];
  for (let i = 0; i < SHOE_ROWS; i++) { const y = 0.1 + i * 0.36; out.push(bx(0, y, 0.01, 1.92, 0.03, 0.32, '#8a6442'));
    for (let k = 0; k < SHOE_PAIRS; k++) { const x = -0.76 + k * 0.38, c = SHOES[(i * 2 + k) % SHOES.length]; out.push(el(x - 0.06, y + 0.08, 0.02, 0.05, 0.05, 0.12, c), el(x + 0.06, y + 0.08, 0.02, 0.05, 0.05, 0.12, c), bx(x, y + 0.03, 0.135, 0.06, 0.08, 0.006, '#fafafa')); } }
  return out;
}
/** 补鞋机（0.5 × 0.45，高 1.04）：铸铁的底座和立柱，上面一只长长的机头，侧面一个手摇轮，机头下面一根针 */
const stitcher = (): Part[] => [bx(0, 0, 0, 0.5, 0.06, 0.4, '#2f3a2f'), cy(0, 0.06, 0, 0.06, 0.8, '#2f3a2f'), bx(0, 0.86, -0.05, 0.16, 0.18, 0.45, '#1b5e20'), wheel(0.12, 0.98, -0.2, 0.12, 0.04, '#8a9099'), bx(0, 0.7, 0.15, 0.02, 0.16, 0.02, '#cfd3d8')];
/** 后墙上的钥匙灯箱（中心在 (x, y)）：红底板上一把发亮的大钥匙（圆环、钥匙身、两个齿），旁边一只发亮的靴子 */
function keySign(r: Rm, x: number, y: number): void {
  const z = r.B, parts: Part[] = [box(x, y, z + 0.025, 1.6, 0.7, 0.05, '#b71c1c'), disc(x - 0.45, y, z + 0.07, 0.15, '#fff3c4', { glow: true }), box(x - 0.05, y, z + 0.07, 0.6, 0.08, 0.06, '#fff3c4', { glow: true }),
    box(x + 0.12, y - 0.08, z + 0.07, 0.05, 0.08, 0.06, '#fff3c4', { glow: true }), box(x + 0.2, y - 0.07, z + 0.07, 0.05, 0.06, 0.06, '#fff3c4', { glow: true }),
    box(x + 0.48, y + 0.05, z + 0.075, 0.12, 0.3, 0.05, '#ffffff', { glow: true }), box(x + 0.54, y - 0.14, z + 0.075, 0.24, 0.08, 0.05, '#ffffff', { glow: true })];
  r.items.push({ n: 'key lightbox', layer: 'wall', parts });
}
/** 左墙上的价目牌（中心在 (z, y)）：绿底板上四道白条，不写字 */
function priceBoard(r: Rm, z: number, y: number): void {
  const x = r.L, parts: Part[] = [box(x + 0.02, y, z, 0.04, 0.6, 0.9, '#2e7d32'), ...[0, 1, 2, 3].map((i) => box(x + 0.03, y + 0.2 - i * 0.13, z - 0.05 + (i % 2) * 0.08, 0.06, 0.05, 0.6, '#f4f4f1'))];
  r.items.push({ n: 'price board', layer: 'wall', parts });
}
/**
 * shop/keys 修鞋配钥匙：9 × 7 × 3.2，暖白墙、水泥地。门在右墙 z = 1.5。
 * 左边：后墙一面钥匙墙，前面一张配钥匙机的桌子，师傅站在两者之间（台上的刀轮在转），左墙一块价目牌。
 * 右边：后墙一架修好的鞋，前面一张矮矮的修鞋台，修鞋师傅坐在台后的小板凳上；旁边一台补鞋机。后墙中间一块钥匙灯箱。
 * 两张塑料凳给等着的人坐。右前方空着：玩家进门站的地方。
 * 上班的两个位置排在最前面：行当表是“店员、店老板”，所以先是配钥匙的师傅，再是修鞋的师傅（夜里只留配钥匙的）。
 */
export function keyStall(): Rm {
  const r = new Rm(9, 7, 3.2); r.own = true; r.wall = '#efe6d6'; r.floor = '#a9a59c'; r.light = { amb: 1.15, point: 7, tint: '#fff1d6' };
  r.put('key wall', keyBoard(), -2.6, r.B + 0.22).put('key cutting machine', keyMachine(), -2.6, -1.95);
  const [cx, cyy, cz] = CUTTER_AT; r.move(cutter(), [cx, cyy, cz], [cx, cyy, cz], 1, { spin: CUTTER_SPIN });
  r.put('cobbler bench', cobblerBench(), 1.0, -2.0).put('shoe rack', shoeRack(), 1.2, r.B + 0.18).put('shoe stitcher', stitcher(), 2.4, -2.2);
  r.put('plastic stool', stool('#e53935'), 2.0, -0.9).put('plastic stool', stool('#1e88e5'), -0.6, -0.5);
  keySign(r, -0.6, 2.45); priceBoard(r, -1.6, 2.3);
  /* 人：配钥匙的师傅站在钥匙墙和机器之间，修鞋的师傅坐在修鞋台后；一个等钥匙的、一个光着脚坐着等鞋的、一个坐着看手机的、一个递鞋的 */
  r.who(-2.6, -2.7, { staff: true, ry: 0 }).sit(1.0, -2.55, 0, { staff: true });
  r.who(-2.6, -1.2, { ry: P, hold: 'bag' }).sit(2.0, -0.9, face(2.0, -0.9, 1.0, -2.55)).sit(-0.6, -0.5, P / 2, { hold: 'phone' }).who(1.0, -1.25, { ry: P, hold: 'bag' });
  /* 背景人：一个从门口那边走过来看钥匙墙的；一个拿着手机等的 */
  r.ex(2.6, 0.8, { walk: [-1.2, 0.8] }).ex(-1.6, -0.9, { ry: P, hold: 'phone' });
  return r;
}

// ── 手机维修 · 贴膜 ──

/** 手机壳的颜色 */
export const CASES = ['#e53935', '#1e88e5', '#fdd835', '#43a047', '#8e24aa', '#f48fb1', '#212121', '#ffffff', '#ff7043', '#26c6da'];
/** 手机壳墙上几排、每排几个 */
export const CASE_ROWS = 5, CASE_COLS = 12;
/** 手机壳墙（3.4 × 0.32，高 2.2，靠后墙）：下面一截白柜，两根立柱夹着一块浅色的洞洞板，五排挂着一个个手机壳 */
function caseWall(): Part[] {
  const out: Part[] = [bx(0, 0, 0, 3.32, 0.7, 0.3, '#f4f6f8'), bx(-1.68, 0, 0, 0.04, 2.2, 0.32, '#8a9099'), bx(1.68, 0, 0, 0.04, 2.2, 0.32, '#8a9099'), bx(0, 0.7, -0.14, 3.32, 1.5, 0.04, '#e8ecef')];
  for (let i = 0; i < CASE_ROWS; i++) for (let k = 0; k < CASE_COLS; k++) out.push(bx(-1.43 + k * 0.26, 0.8 + i * 0.27, -0.1, 0.12, 0.22, 0.02, CASES[(i * 3 + k) % CASES.length]));
  return out;
}
/** 手机的颜色（压在玻璃柜台上的那一排）和亮着的屏 */
export const PHONES = ['#15171c', '#cfd3d8', '#1e3a5f', '#f4e3c1', '#3a3d45', '#8e24aa', '#15171c'], SCREEN = '#9fd8ff';
/** 维修柜台（2.6 × 0.6，高 0.95，正面朝 +z）：下半截白柜，上半截一节亮着的玻璃柜，台面上平放着一排手机（有的亮着屏），一台刷卡机 */
function glassCounter(): Part[] {
  const out: Part[] = [bx(0, 0, 0, 2.6, 0.5, 0.6, '#eceff1'), bx(0, 0.5, 0, 2.56, 0.42, 0.56, '#dff3ff', { glow: true }), bx(0, 0.92, 0, 2.6, 0.03, 0.6, '#90a4ae'), bx(0.95, 0.95, -0.1, 0.12, 0.05, 0.2, '#22252b')];
  PHONES.forEach((c, k) => { const x = -1.05 + k * 0.28; out.push(bx(x, 0.95, 0.05, 0.08, 0.008, 0.16, c)); if (k % 2 === 0) out.push(bx(x, 0.958, 0.05, 0.065, 0.004, 0.14, SCREEN, { glow: true })); });
  return out;
}
/** 放大镜台灯那一圈亮光的颜色 */
export const LAMP = '#fff3c4';
/** 维修工位（1.6 × 0.6 的桌子，高 0.76，正面朝 +z，师傅坐在前面的椅子上面朝桌子）：防静电垫上一台拆开的手机（屏和后盖分在两边，后盖里一块黄色的电池），一盏带放大镜的台灯，一台显示器，热风枪、螺丝刀筒 */
function repairDesk(): Part[] {
  return [...table(1.6, 0.6, 0.76, '#eceff1', '#90a4ae'), bx(0, 0.76, 0.02, 1.2, 0.01, 0.45, '#26a69a'),
    bx(-0.1, 0.77, 0.05, 0.08, 0.008, 0.16, '#15171c'), bx(0.05, 0.77, 0.05, 0.08, 0.012, 0.16, '#3a3d45'), bx(0.05, 0.782, 0.05, 0.05, 0.006, 0.08, '#f2c200'),
    cy(0.6, 0.76, -0.2, 0.08, 0.03, '#37474f'), bx(0.6, 0.79, -0.2, 0.03, 0.4, 0.03, '#37474f'), bx(0.45, 1.19, -0.2, 0.33, 0.03, 0.03, '#37474f'), cy(0.28, 1.12, -0.2, 0.13, 0.04, LAMP, { glow: true }),
    ...at(lift(monitor('#7fd4a8'), 0.76), -0.35, -0.2), bx(-0.62, 0.77, 0.08, 0.08, 0.08, 0.22, '#c62828'), cy(-0.65, 0.76, -0.18, 0.05, 0.12, '#cfd3d8'),
    ...at(chair('#455a64'), 0, 0.6, P)];
}
/** 贴膜台上那块无尘灯板的颜色（发亮） */
export const FILM_PAD = '#e0f7fa';
/** 贴膜台（1.0 × 0.6，高 0.78，正面朝 +z）：台上一块亮着的无尘灯板，灯板上一部手机；一摞膜（两盒），一张刮板，一卷除尘贴；台子后面是贴膜师傅坐的凳子 */
function filmTable(): Part[] {
  return [...table(1.0, 0.6, 0.78, '#fafafa', '#90a4ae'), bx(0, 0.78, 0.05, 0.3, 0.012, 0.22, FILM_PAD, { glow: true }), bx(0, 0.792, 0.05, 0.08, 0.008, 0.16, '#15171c'),
    bx(-0.35, 0.78, -0.15, 0.2, 0.06, 0.14, '#1e88e5'), bx(-0.35, 0.84, -0.15, 0.18, 0.05, 0.12, '#90caf9'), bx(0.3, 0.78, 0.12, 0.08, 0.01, 0.05, '#ffb300'), cy(0.35, 0.78, -0.12, 0.04, 0.05, '#f48fb1'),
    ...at(stool('#37474f'), 0, -0.55)];
}
/** 话费充值机的屏（发亮） */
export const TOPUP_SCREEN = '#bfe9ff';
/** 话费充值机（0.55 × 0.4，高 1.4，正面朝 +z）：红色机身，亮着的屏、斜着的按键板、插卡口，顶上一道亮的灯条 */
const topupKiosk = (): Part[] => [bx(0, 0, 0, 0.55, 1.4, 0.4, '#c62828'), bx(0, 0.8, 0.203, 0.4, 0.35, 0.006, TOPUP_SCREEN, { glow: true }), bx(0, 0.55, 0.22, 0.3, 0.12, 0.04, '#e9edf0', { rx: -0.5 }),
  bx(0.18, 0.4, 0.203, 0.08, 0.02, 0.006, '#22252b'), bx(0, 1.25, 0.203, 0.45, 0.1, 0.006, '#ffe082', { glow: true })];
/** 后墙上的价目灯箱（中心在 (x, y)）：深灰底板，四行：一个手机形的小亮块、一道青色的亮条 */
function repairPrices(r: Rm, x: number, y: number): void {
  const z = r.B, parts: Part[] = [box(x, y, z + 0.025, 2.0, 0.8, 0.05, '#263238')];
  for (let i = 0; i < 4; i++) { const yy = y + 0.24 - i * 0.16; parts.push(box(x - 0.75, yy, z + 0.045, 0.07, 0.12, 0.09, '#ffffff', { glow: true }), box(x + 0.15, yy, z + 0.04, 1.3, 0.06, 0.08, '#4dd0e1', { glow: true })); }
  r.items.push({ n: 'price lightbox', layer: 'wall', parts });
}
/**
 * shop/phonefix 手机维修 · 贴膜：10 × 7 × 3.4，浅蓝白墙、浅灰地砖。门在右墙 z = 1.5。
 * 左边：靠左墙的维修工位（师傅坐着，侧对着镜头），它前面一张压着一排手机的玻璃柜台；左墙往前是两张等候椅和一台话费充值机，左前角一盆绿植。
 * 右边：后墙一面手机壳墙，前面一张贴膜台，贴膜的坐在台后。后墙左边一块价目灯箱。右前方空着：玩家进门站的地方。
 * 上班的两个位置排在最前面：行当表是“店员、店老板”，所以先是修手机的师傅，再是贴膜的（夜里只留修手机的）。
 */
export function phoneFix(): Rm {
  const r = new Rm(10, 7, 3.4); r.own = true; r.wall = '#eef3f8'; r.floor = '#cfd6dc'; r.light = { amb: 1.2, point: 8, tint: '#f4fbff' };
  r.put('phone case wall', caseWall(), 1.6, r.B + 0.16).put('repair desk', repairDesk(), -4.6, -2.3, P / 2).put('repair counter', glassCounter(), -2.0, -1.0).put('screen protector station', filmTable(), 1.6, -1.9);
  r.put('top-up kiosk', topupKiosk(), -4.72, 1.0, P / 2).put('waiting chair', waitRow(2, '#1e88e5'), -4.62, -0.2, P / 2).put('Potted plant', plant(0.9), -4.4, 2.8);
  repairPrices(r, -2.6, 2.5);
  /* 人：修手机的师傅坐在维修工位前（面朝左墙），贴膜的坐在贴膜台后；柜台前一个说手机怎么坏的，贴膜台前一个看着贴，充值机前一个，等候椅上一个 */
  r.sit(-4.0, -2.3, -P / 2, { staff: true }).sit(1.6, -2.45, 0, { staff: true });
  r.who(-2.0, -0.25, { ry: P, hold: 'phone' }).who(1.6, -1.15, { ry: P }).who(-3.95, 1.0, { ry: -P / 2, hold: 'phone' }).sit(-4.6, 0.08, P / 2, { hold: 'phone' });
  /* 背景人：手机壳墙前挑壳子的；柜台边拿着手机等的 */
  r.ex(2.6, -2.75, { ry: P }).ex(-1.0, 0.2, { ry: face(-1.0, 0.2, -2.0, -1.0), hold: 'phone' });
  return r;
}

// ── 杂货 · 五金 ──

/** 锤头的颜色（测试按它数锤子） */
export const HAMMER_HEAD = '#455a64';
/** 五金墙上锤子、扳手、钳子、卷尺、锯子各几把 */
export const TOOLS = { hammer: 6, wrench: 8, pliers: 6, tape: 6, saw: 2 };
/** 五金墙（4.0 × 0.29，高 2.4，靠后墙）：下面一截深木柜，上面一块洞洞板，挂着三排工具：最上面一排锤子，中间一排扳手和两把锯，下面一排钳子和卷尺 */
function toolWall(): Part[] {
  const out: Part[] = [bx(0, 0, 0, 4.0, 0.9, 0.28, '#6d4c41'), bx(0, 0.2, 0.143, 3.8, 0.5, 0.006, '#7b5a4c'), bx(0, 0.9, -0.12, 4.0, 1.5, 0.04, '#b08d57')];
  for (let k = 0; k < TOOLS.hammer; k++) { const x = -1.6 + k * 0.42; out.push(bx(x, 1.9, -0.085, 0.04, 0.32, 0.03, '#a1887f'), bx(x, 2.22, -0.085, 0.16, 0.06, 0.05, HAMMER_HEAD)); }
  for (let k = 0; k < TOOLS.wrench; k++) { const x = -1.75 + k * 0.2; out.push(bx(x, 1.4, -0.09, 0.035, 0.3, 0.012, '#b0bec5'), bx(x, 1.7, -0.09, 0.09, 0.06, 0.014, '#90a4ae')); }
  for (let k = 0; k < TOOLS.saw; k++) { const x = 0.35 + k * 0.75; out.push(bx(x, 1.45, -0.095, 0.5, 0.14, 0.006, '#cfd8dc'), bx(x + 0.31, 1.44, -0.085, 0.12, 0.16, 0.03, '#e53935')); }
  for (let k = 0; k < TOOLS.pliers; k++) { const x = -1.7 + k * 0.3; out.push(bx(x, 0.98, -0.09, 0.03, 0.26, 0.012, '#e53935', { rz: 0.15 }), bx(x, 0.98, -0.09, 0.03, 0.26, 0.012, '#1e88e5', { rz: -0.15 })); }
  for (let k = 0; k < TOOLS.tape; k++) out.push(cy(0.2 + k * 0.28, 1.0, -0.07, 0.06, 0.05, '#fdd835', { rx: P / 2 }));
  return out;
}
/** 螺丝抽屉柜几排、每排几格 */
export const DRAWER_ROWS = 8, DRAWER_COLS = 6, DRAWER_FRONT = '#cfd8dc';
/** 螺丝抽屉柜（1.5 × 0.45，高 1.73，靠后墙）：灰柜身，八排六列的小抽屉，每格一个彩色的拉手（分装螺丝、钉子、垫片） */
function screwDrawers(): Part[] {
  const out: Part[] = [bx(0, 0, 0, 1.5, 1.7, 0.45, '#9e9e9e'), bx(0, 1.7, 0, 1.54, 0.03, 0.47, '#757575')];
  for (let i = 0; i < DRAWER_ROWS; i++) for (let k = 0; k < DRAWER_COLS; k++) { const x = -0.6 + k * 0.24, y = 0.08 + i * 0.2; out.push(bx(x, y, 0.228, 0.2, 0.16, 0.006, DRAWER_FRONT), bx(x, y + 0.06, 0.234, 0.08, 0.03, 0.006, ['#e53935', '#1e88e5', '#fdd835', '#43a047'][(i + k) % 4])); }
  return out;
}
/** 梯子斜靠的角度（弧度）：顶上往后墙倒 */
export const LADDER_TILT = 0.25;
/** 斜靠在后墙上的铝梯（自己的坐标：中心在 (0, 1.27, 0)，长 2.6，宽 0.55）：两根梯帮、八根横档，都顺着梯子斜过去 */
function ladder(): Part[] {
  const a = -LADDER_TILT, up: [number, number] = [Math.cos(a), Math.sin(a)], y0 = 1.27, out: Part[] = [-0.25, 0.25].map((x) => box(x, y0, 0, 0.05, 2.6, 0.06, '#b0bec5', { rx: a }));
  for (let i = 0; i < 8; i++) { const t = -1.05 + i * 0.3; out.push(box(0, y0 + t * up[0], t * up[1], 0.46, 0.04, 0.05, '#cfd8dc', { rx: a })); }
  return out;
}
/** 油漆桶的颜色（桶盖、桶上的一圈色条）：红、蓝、黄、绿、白、灰 */
export const PAINTS = ['#e53935', '#1e88e5', '#fdd835', '#43a047', '#f4f4f1', '#90a4ae'];
/** 油漆桶堆（1.1 × 0.7）：下层两排各三桶，中层两桶，顶上一桶。白桶身，彩色的盖子和一圈色条 */
function paintPile(): Part[] {
  const out: Part[] = [], bucket = (x: number, y: number, z: number, c: string) => out.push(cy(x, y, z, 0.16, 0.34, '#f4f4f1'), cy(x, y + 0.12, z, 0.163, 0.1, c), cy(x, y + 0.34, z, 0.155, 0.02, c));
  [-0.36, 0, 0.36].forEach((x, i) => { bucket(x, 0, -0.17, PAINTS[i]); bucket(x, 0, 0.17, PAINTS[i + 3]); });
  [-0.18, 0.18].forEach((x, i) => bucket(x, 0.36, 0, PAINTS[i * 2 + 1])); bucket(0, 0.72, 0, PAINTS[0]);
  return out;
}
/** 水管的颜色：白的、灰的、橙的 */
export const PIPES = ['#eceff1', '#90a4ae', '#ef6c00'];
/** 水管架（2.6 × 0.6，高 1.3，两面都能拿）：两头两个铁架，三层横杆上各躺着四根长水管 */
function pipeRack(): Part[] {
  const out: Part[] = [bx(-1.27, 0, 0, 0.06, 1.3, 0.6, '#546e7a'), bx(1.27, 0, 0, 0.06, 1.3, 0.6, '#546e7a')];
  for (let i = 0; i < 3; i++) { const y = 0.25 + i * 0.4; out.push(bx(0, y, -0.25, 2.48, 0.04, 0.04, '#546e7a'), bx(0, y, 0.25, 2.48, 0.04, 0.04, '#546e7a'));
    for (let k = 0; k < 4; k++) out.push({ g: 'cyl', p: [0, y + 0.1, -0.18 + k * 0.12], s: [0.05, 2.4, 0.05], c: PIPES[(i + k) % PIPES.length], rz: P / 2 }); }
  return out;
}
/** 电线卷的颜色：红、蓝、黄、绿，两卷黑的盘在地上 */
export const CABLES = ['#e53935', '#1e88e5', '#fdd835', '#43a047'];
/** 电线卷（1.4 × 0.6，高 0.9）：一个矮铁架架着一根横轴，轴上四个电线盘；架子前面地上盘着两卷黑电线 */
function cableStand(): Part[] {
  const out: Part[] = [bx(-0.66, 0, -0.1, 0.05, 0.85, 0.3, '#546e7a'), bx(0.66, 0, -0.1, 0.05, 0.85, 0.3, '#546e7a'), wheel(0, 0.62, -0.1, 0.03, 1.3, '#8a9099')];
  CABLES.forEach((c, k) => out.push(wheel(-0.45 + k * 0.3, 0.62, -0.1, 0.22, 0.2, c), wheel(-0.45 + k * 0.3, 0.62, -0.1, 0.08, 0.22, '#a1887f')));
  out.push(cy(-0.3, 0, 0.18, 0.2, 0.1, '#212121'), cy(-0.3, 0.1, 0.18, 0.08, 0.01, '#5d4037'), cy(0.25, 0, 0.18, 0.18, 0.12, '#424242'), cy(0.25, 0.12, 0.18, 0.07, 0.01, '#5d4037'));
  return out;
}
/** 杂货架（2.4 × 0.45，高 1.8，靠墙）：三层，摆着一摞摞水桶、脸盆、晾衣夹篮；一头斜靠着两把扫把、一个簸箕 */
function sundries(): Part[] {
  const out: Part[] = [bx(-1.18, 0, 0, 0.04, 1.8, 0.45, '#8a9099'), bx(1.18, 0, 0, 0.04, 1.8, 0.45, '#8a9099'), bx(0, 0, -0.2, 2.28, 1.8, 0.03, '#cfd3d8')];
  for (let i = 0; i < 3; i++) { const y = 0.12 + i * 0.58; out.push(bx(0, y, 0.0, 2.32, 0.03, 0.42, '#8a9099'));
    for (let k = 0; k < 4; k++) { const x = -0.85 + k * 0.56, c = ['#1e88e5', '#e53935', '#43a047', '#fdd835'][(i + k) % 4]; out.push(i === 1 ? cy(x, y + 0.03, 0.02, 0.22, 0.1, c) : cy(x, y + 0.03, 0.02, 0.15, 0.26, c)); } }
  out.push(bx(0.9, 0.0, 0.32, 0.04, 1.3, 0.04, '#c9a36b', { rz: 0.12 }), bx(1.02, 0.0, 0.32, 0.04, 1.3, 0.04, '#c9a36b', { rz: 0.16 }), bx(0.8, 0.0, 0.3, 0.3, 0.12, 0.12, '#e53935'));
  return out;
}
/** 五金店的收银台（1.6 × 0.6，高 1.0；转 90 度摆，收银的站在靠右墙那一边）：客人那一面一块橙板；台上收银机、计算器、一盒散装钉子 */
const hwTill = (): Part[] => [...counter(1.6, 0.6, 0.95, '#8d6e63', '#d7ccc8'), bx(0, 0.15, -0.305, 1.4, 0.6, 0.01, '#ef6c00'), bx(0.35, 1.0, 0.05, 0.3, 0.24, 0.3, '#22252b'),
  bx(-0.3, 1.0, 0.0, 0.16, 0.02, 0.22, '#37474f'), cy(-0.6, 1.0, -0.1, 0.08, 0.08, '#8d6e63')];
/** 后墙上的店招（中心在 (x, y)）：橙底板上一把发亮的白扳手（柄和开口的头） */
function hwSign(r: Rm, x: number, y: number): void {
  const z = r.B; r.items.push({ n: 'shop sign', layer: 'wall', parts: [box(x, y, z + 0.025, 2.2, 0.6, 0.05, '#ef6c00'), box(x - 0.1, y, z + 0.06, 0.9, 0.1, 0.07, '#ffffff', { glow: true }), box(x + 0.42, y + 0.09, z + 0.06, 0.14, 0.08, 0.07, '#ffffff', { glow: true }), box(x + 0.42, y - 0.09, z + 0.06, 0.14, 0.08, 0.07, '#ffffff', { glow: true })] });
}
/**
 * shop/hardware 杂货 · 五金：11 × 8 × 3.6，米灰墙、水泥地。门在右墙 z = 2。
 * 后墙：左边一大面五金墙，中间螺丝抽屉柜，再右边一把斜靠着的铝梯、一堆油漆桶，上方一块店招。中间一排：水管架、电线卷。左墙一个杂货架；右墙边收银台，台前一张塑料凳。
 * 没有饮料冷柜：原来这间就是便利店多一把梯子，冷柜是那间店最显眼的东西。右前方空着：玩家进门站的地方。
 * 上班的两个位置排在最前面：行当表是“店员、店老板”，所以先是收银台后的店员，再是拿着扳手在五金墙前给人讲的老板（夜里只留店员）。
 */
export function hardwareShop(): Rm {
  const r = new Rm(11, 8, 3.6); r.own = true; r.wall = '#ece7dc'; r.floor = '#9e9a92'; r.light = { amb: 1.15, point: 8, tint: '#fff3e0' };
  r.put('hardware wall', toolWall(), -3.3, r.B + 0.15).put('screw drawer cabinet', screwDrawers(), -0.4, r.B + 0.235).put('ladder', ladder(), 1.3, -3.63).put('paint can pile', paintPile(), 2.9, -3.3);
  r.put('plumbing pipe rack', pipeRack(), -2.2, -0.9).put('cable spool', cableStand(), 0.9, -0.9).put('sundries shelf', sundries(), r.L + 0.25, 1.4, P / 2);
  r.put('checkout counter', hwTill(), 4.5, -0.9, P / 2).put('plastic stool', stool('#e53935'), 3.7, 0.4);
  hwSign(r, 2.2, 2.9);
  /* 人：店员在收银台后，老板拿着扳手在五金墙前给人讲；问工具的、看水管的、在收银台付钱的、挑电线的 */
  r.who(5.15, -0.9, { staff: true, ry: -P / 2 }).who(-2.2, -3.2, { staff: true, ry: 0, hold: 'wrench' });
  r.who(-2.2, -2.45, { ry: P, hold: 'basket' }).who(-2.8, -0.15, { ry: P }).who(3.7, -0.9, { ry: P / 2, hold: 'bag' }).who(0.9, -0.15, { ry: P });
  /* 背景人：塑料凳上坐着和店员聊天的老街坊；提着篮子在杂货架前挑的；看油漆的 */
  r.exs(3.7, 0.4, P / 2).ex(-4.4, 1.6, { ry: -P / 2, hold: 'basket' }).ex(2.9, -2.5, { ry: P });
  return r;
}

// ── 职业介绍所 ──

/** 招工单的颜色（白纸、黄纸、粉纸、绿纸、蓝纸）和单子顶上那道红条 */
export const SHEETS = ['#ffffff', '#fff59d', '#ffccbc', '#c8e6c9', '#bbdefb'], SHEET_HEAD = '#c62828';
/** 招工单墙上几排、每排几张 */
export const SHEET_ROWS = 4, SHEET_COLS = 22;
/** 招工单墙（后墙上，从 x0 起，宽 8.8）：一大块软木板，贴满四排招工单；每隔一张的顶上有一道红条（“急招”那种，不写字） */
function sheetWall(r: Rm, x0: number): void {
  const z = r.B, parts: Part[] = [box(x0 + 4.4, 1.8, z + 0.015, 8.8, 1.8, 0.03, '#c9a66b')];
  for (let i = 0; i < SHEET_ROWS; i++) for (let k = 0; k < SHEET_COLS; k++) { const x = x0 + 0.2 + k * 0.4, y = 1.13 + i * 0.44; parts.push(box(x, y, z + 0.025, 0.32, 0.38, 0.05, SHEETS[(i * 2 + k) % SHEETS.length]));
    if ((i + k) % 2 === 0) parts.push(box(x, y + 0.12, z + 0.035, 0.26, 0.06, 0.07, SHEET_HEAD)); }
  r.items.push({ n: 'job posting wall', layer: 'wall', parts });
}
/** 登记桌（1.4 × 0.7，高 0.76，正面朝 +z；中介坐在后面的椅子上面朝外）：一本蓝皮登记簿、一摞表格、一个笔筒、一部手机，前沿一块彩色的名牌，正面一块挡板 */
function regDesk(k: number): Part[] {
  return [...table(1.4, 0.7, 0.76, '#e9e4da', '#6b7078'), bx(0, 0.2, 0.33, 1.3, 0.45, 0.02, '#cfc9bd'), bx(-0.2, 0.76, 0.05, 0.4, 0.03, 0.3, '#1565c0'), bx(0.25, 0.76, 0.12, 0.3, 0.04, 0.22, '#fafafa'),
    cy(0.5, 0.76, -0.2, 0.05, 0.12, '#37474f'), bx(0.45, 0.76, -0.02, 0.08, 0.01, 0.15, '#15171c'), bx(0, 0.76, 0.28, 0.4, 0.1, 0.03, k ? '#c62828' : '#2e7d32'), ...at(chair('#3b3f4a'), 0, -0.6)];
}
/** 两张登记桌的中心（中介坐在每张桌子后面 0.6 米） */
export const DESKS: [number, number][] = [[-1.8, -1.7], [0.8, -1.7]];
/** 粉笔字的颜色（白的；有一道是红的） */
export const CHALK = '#f4f4f1';
/** 小黑板（1.54 × 0.4，高 1.7，正面朝 +z）：两根木腿、两只木脚撑着一块墨绿的黑板，板上几道白粉笔写的横线、一道红的，下面一道放粉笔的木槽 */
function blackboard(): Part[] {
  return [bx(-0.62, 0, 0, 0.05, 1.7, 0.05, '#8a6442'), bx(0.62, 0, 0, 0.05, 1.7, 0.05, '#8a6442'), bx(-0.62, 0, 0, 0.3, 0.04, 0.4, '#6b4a30'), bx(0.62, 0, 0, 0.3, 0.04, 0.4, '#6b4a30'),
    bx(0, 0.75, 0, 1.2, 0.9, 0.04, '#24382c'), bx(0, 0.71, 0.01, 1.24, 0.04, 0.08, '#8a6442'), bx(0.3, 0.75, 0.035, 0.08, 0.02, 0.03, '#f4f4f1'),
    ...[0, 1, 2, 3, 4].map((i) => bx(-0.15 + (i % 2) * 0.08, 1.45 - i * 0.14, 0.022, 0.7 - (i % 3) * 0.12, 0.025, 0.006, i === 2 ? '#ef5350' : CHALK))];
}
/** 门口招工牌（A 字架，0.7 × 0.58，高 1.12，正面朝 +z）：两块往中间靠的白板，顶上一根铁合页；正面那块贴着一张黄纸，纸顶上一道颜色（只是色块，不写字） */
function aSign(head: string): Part[] {
  const a = 0.25, f = -a, n: [number, number] = [-Math.sin(f), Math.cos(f)], up: [number, number] = [Math.cos(f), Math.sin(f)], y0 = 0.56, z0 = 0.14;
  return [box(0, y0, z0, 0.7, 1.12, 0.03, '#f4f4f1', { rx: f }), box(0, y0, -z0, 0.7, 1.12, 0.03, '#f4f4f1', { rx: a }), bx(0, 1.07, 0, 0.72, 0.04, 0.06, '#8a9099'),
    box(0, y0 + 0.02 * n[0] - 0.05 * up[0], z0 + 0.02 * n[1] - 0.05 * up[1], 0.6, 0.8, 0.01, '#fff59d', { rx: f }), box(0, y0 + 0.026 * n[0] + 0.3 * up[0], z0 + 0.026 * n[1] + 0.3 * up[1], 0.6, 0.14, 0.01, head, { rx: f })];
}
/**
 * hall/labor 职业介绍所：11 × 8 × 3.6，旧米黄墙、磨旧的地砖。门在右墙 z = 2。
 * 后墙：一大块软木板贴满招工单，上方一条红横幅；右后角一台饮水机。中间两张登记桌，中介坐在桌后面朝外；右边一块小黑板。
 * 左墙一排五张塑料凳，坐着等活的；左前两块 A 字招工牌。右前方空着：玩家进门站的地方。
 * 上班的两个位置排在最前面：行当表是“窗口工作人员、引导员”，两位中介各坐一张登记桌（夜里只留第一张）。
 */
export function laborAgency(): Rm {
  const r = new Rm(11, 8, 3.6); r.own = true; r.wall = '#f1ebe0'; r.floor = '#b9b3a6'; r.light = { amb: 1.15, point: 8, tint: '#fff6e6' };
  sheetWall(r, -5.0);
  r.items.push({ n: 'red banner', layer: 'wall', parts: [box(-0.5, 3.22, r.B + 0.02, 7.0, 0.34, 0.04, '#c62828'), box(-0.5, 3.22, r.B + 0.03, 5.2, 0.12, 0.06, '#ffe082')] });
  DESKS.forEach(([x, z], k) => r.put('registration table', regDesk(k), x, z));
  r.put('small chalkboard', blackboard(), 3.2, -1.5).put('water cooler', waterCooler(), 5.0, -3.5);
  r.put('hiring sandwich board', aSign('#c62828'), -4.4, 2.9).put('hiring sandwich board', aSign('#1565c0'), -3.2, 3.25);
  [-2.2, -1.6, -1.0, -0.4, 0.2].forEach((z, i) => r.put('plastic stool', stool(i % 2 ? '#1e88e5' : '#e53935'), -4.95, z));
  /* 人：两位中介坐在登记桌后（一个在打电话）；一个在桌前填表，两个站在后墙前看招工单（一个拿手机拍下来），一个坐在塑料凳上等活 */
  r.sit(DESKS[0][0], DESKS[0][1] - 0.6, 0, { staff: true }).sit(DESKS[1][0], DESKS[1][1] - 0.6, 0, { staff: true, hold: 'phone' });
  r.who(DESKS[0][0], -0.9, { ry: P }).who(-3.6, -3.45, { ry: P }).who(2.6, -3.45, { ry: P, hold: 'phone' }).sit(-4.95, -1.6, P / 2);
  /* 背景人：塑料凳上又坐着两个等活的；第二张登记桌前一个问活的；一个站着看小黑板 */
  r.exs(-4.95, -0.4, P / 2).exs(-4.95, 0.2, P / 2, { hold: 'phone' }).ex(DESKS[1][0], -0.9, { ry: P, hold: 'bag' }).ex(3.2, -0.6, { ry: P });
  return r;
}

// 手信、港货、化妆品、药房四间店（spec-match.md 3.5 的 M14）。主人的规矩：每栋能进的楼，屋里要是这栋楼该有的样子，不能改个名字就搬同一套家具。
// shop/gift「手信 · 文创」（重搭）：原来是换了色的便利店（三排货架、两台饮料冷柜）。现在两个礼盒堆头、一个慢慢转的明信片架、两张文创展台、一面手信墙、一张包装台，一台饮料冷柜都没有。
// shop/hk「港货店」（新）：东区唐人街的港货店原来也进那间换色便利店。现在后墙一面饼干罐墙，玻璃药油柜，罐子码成金字塔的奶粉堆头，两排挂着红价签的港货货架。
// shop/cosmetics「化妆品 · 护肤」（新）：两个白色发亮的护肤柜台，左墙的试用台上方一面带一圈小灯泡的化妆镜，后墙一架面膜。
// shop/pharmacy「药房」（重搭）：原来是便利店加一个绿十字。现在药师站在药师柜台和一面高药品柜之间，左墙保健品架，左前一台血压计有人坐着量，后墙发亮的绿十字灯箱。
// 四间都挂在现成的 shop 下面（店员、店老板），不加新种类（加了行当表会变长，全城的店员都会换人，见 spec-match.md 3.0 末尾）。
// 屋里不放带字的东西、不放品牌，颜色和形状说明是什么地方。纯数据，只引 roomKit。规矩由 app/giftShops.test.ts 查，接线以后 venues.test.ts 也查。
import { P, Rm, at, benchSeat, bx, chair, counter, cy, disc, el, gondola, lift, monitor, plant, shelf, sofa, sp, waitRow, wheel, type Part } from '../roomKit';

const RED = '#c62828', GOLD = '#d4af37', CREAM = '#f4e3c1', WOOD = '#8a6442';
/** 两点之间的朝向：站在 (x, z) 的人面朝 (tx, tz)，取到千分之一 */
const face = (x: number, z: number, tx: number, tz: number): number => Math.round(Math.atan2(tx - x, tz - z) * 1000) / 1000;

// ── 手信 · 文创 ──

/** 礼盒的两种主色（测试按它们认出一个红堆头、一个金堆头） */
export const GIFT_RED = RED, GIFT_GOLD = GOLD;
/**
 * 礼盒堆头（1.2 × 0.9，高约 1.0，正面朝 +z）：矮木台上码三层礼盒（3 × 2、2 × 1、1），每盒一道彩带，最上面那盒扎一个蝴蝶结。
 * box：礼盒的颜色；band：彩带的颜色（红盒配金带，金盒配红带）。彩带比盒子宽出、高出一点点，免得和盒面贴在同一个平面上
 */
function giftPile(box: string, band: string): Part[] {
  const out: Part[] = [bx(0, 0, 0, 1.2, 0.12, 0.9, '#7a5a3e')];
  const add = (x: number, y: number, z: number, w: number, h: number, d: number) => { out.push(bx(x, y, z, w, h, d, box), bx(x, y, z, 0.06, h + 0.01, d + 0.01, band)); };
  for (const x of [-0.38, 0, 0.38]) for (const z of [-0.2, 0.2]) add(x, 0.12, z, 0.34, 0.3, 0.38);
  for (const x of [-0.19, 0.19]) add(x, 0.42, 0, 0.34, 0.28, 0.36);
  add(0, 0.7, 0, 0.3, 0.26, 0.3);
  out.push(el(-0.06, 1.0, 0, 0.07, 0.04, 0.05, band), el(0.06, 1.0, 0, 0.07, 0.04, 0.05, band));
  return out;
}
/** 明信片的颜色：风景、海、花、红墙…… 只是色块，不印字 */
export const CARDS = ['#6fa8dc', '#f6b26b', '#93c47d', '#e06666', '#ffd966', '#8e7cc3', '#76a5af', '#f4cccc'];
/** 明信片架的底座和立杆（占地 0.72 见方，高 1.9）：转的那一截是会动的东西（cardSpinner），底座比它转起来扫过的圈大，人站不进去 */
const cardStand = (): Part[] => [cy(0, 0, 0, 0.36, 0.05, '#5d5750'), cy(0, 0.05, 0, 0.035, 1.75, '#8a9099'), sp(0, 1.84, 0, 0.06, GOLD)];
/** 明信片架转的那一截（以立杆为中心、从底下往上 1.22 米）：四面插卡板，每面两列四行明信片，四面的颜色错开 */
function cardSpinner(): Part[] {
  return [0, 1, 2, 3].flatMap((k) => {
    const side: Part[] = [bx(0, 0, 0.13, 0.34, 1.22, 0.02, '#e9e4da')];
    for (let row = 0; row < 4; row++) for (let c = 0; c < 2; c++) side.push(bx(c ? 0.08 : -0.08, 0.06 + row * 0.29, 0.145, 0.13, 0.19, 0.01, CARDS[(k * 3 + row * 2 + c) % CARDS.length]));
    return at(side, 0, 0, (k * P) / 2);
  });
}
/** 明信片架转得多快（弧度每秒）：慢慢转，十几秒一圈 */
export const CARD_SPIN = 0.45;
/** 包装台（2.0 × 0.7，高 0.92，正面朝 +z，店员站在后面）：白台身、正面一道红边；台上一卷金色包装纸架在支架上、一卷红彩带、一盒包到一半的礼盒、一摞叠好的纸袋 */
const wrapDesk = (): Part[] => [bx(0, 0, 0, 2.0, 0.88, 0.7, '#f4f1ea'), bx(0, 0.3, 0.355, 1.8, 0.2, 0.01, RED), bx(0, 0.88, 0, 2.06, 0.04, 0.76, '#a67c52'),
  bx(-0.45, 0.92, -0.22, 0.04, 0.22, 0.06, '#8a9099'), bx(0.45, 0.92, -0.22, 0.04, 0.22, 0.06, '#8a9099'), wheel(0, 1.04, -0.22, 0.07, 0.86, GOLD),
  wheel(0.75, 0.97, 0.08, 0.05, 0.07, RED), bx(-0.5, 0.92, 0.1, 0.36, 0.2, 0.28, RED), bx(-0.5, 0.92, 0.1, 0.05, 0.21, 0.29, GOLD), bx(0.3, 0.92, 0.15, 0.4, 0.06, 0.3, CREAM)];
/** 包装台上方后墙上的彩带架：一根横杆穿着五卷彩带，两头各一个托架 */
function ribbonRack(r: Rm, x: number): void {
  const parts: Part[] = [{ g: 'box', p: [x, 1.865, r.B + 0.1], s: [1.8, 0.03, 0.03], c: '#8a9099' }, { g: 'box', p: [x - 0.92, 1.865, r.B + 0.06], s: [0.04, 0.1, 0.12], c: '#8a9099' }, { g: 'box', p: [x + 0.92, 1.865, r.B + 0.06], s: [0.04, 0.1, 0.12], c: '#8a9099' }];
  ['#c62828', '#d4af37', '#ad1457', '#2e7d32', '#1565c0'].forEach((c, k) => parts.push(wheel(x - 0.7 + k * 0.35, 1.88, r.B + 0.1, 0.07, 0.12, c)));
  r.items.push({ n: 'ribbon rack', layer: 'wall', parts });
}
/** 手信墙上一盒盒点心的颜色：红盒、金盒、米白、绿盒、深红、焦糖 */
export const PASTRY = ['#c62828', '#d4af37', '#f4e3c1', '#2e7d32', '#8d1c1c', '#e8b25c'];
/**
 * 文创展台（1.6 × 0.8，高 0.82，四面都能看）：浅色台身、木台面，靠后一层小白台阶。
 * kind 0：一排印花杯子、台阶上三个小摆件、一个不倒翁；kind 1：三本叠着的笔记本、台阶上四把半开的折扇、一盒书签
 */
function craftTable(kind: 0 | 1): Part[] {
  const out: Part[] = [bx(0, 0, 0, 1.6, 0.78, 0.8, '#efe7da'), bx(0, 0.78, 0, 1.66, 0.04, 0.86, '#a67c52'), bx(0.35, 0.82, -0.15, 0.7, 0.14, 0.34, '#ffffff')];
  if (kind === 0) {
    ['#ffffff', '#6fa8dc', '#f6b26b', '#e06666'].forEach((c, i) => out.push(cy(-0.65 + i * 0.17, 0.82, 0.15, 0.055, 0.11, c)));
    [RED, GOLD, '#2e7d32'].forEach((c, i) => out.push(cy(0.15 + i * 0.2, 0.96, -0.15, 0.06, 0.08, c), sp(0.15 + i * 0.2, 1.1, -0.15, 0.05, CREAM)));
    out.push(cy(-0.4, 0.82, -0.2, 0.07, 0.12, '#ffffff'), sp(-0.4, 0.99, -0.2, 0.06, RED));
  } else {
    ['#8e7cc3', '#93c47d', '#f6b26b'].forEach((c, i) => out.push(bx(-0.55 + i * 0.28, 0.82, 0.12, 0.22, 0.03 + i * 0.03, 0.3, c)));
    ['#e06666', '#6fa8dc', '#ffd966', '#76a5af'].forEach((c, i) => out.push(bx(0.08 + i * 0.16, 0.96, -0.15, 0.13, 0.22, 0.02, c, { rx: -0.25 })));
    out.push(bx(-0.45, 0.82, -0.22, 0.3, 0.08, 0.2, '#d9c6a5'));
  }
  return out;
}
/** 手信店的收银台（1.6 × 0.6，高 1.0；摆的时候转 90 度，收银的站在靠右墙那一边）：客人那一面一块红板；台上收银机、一架钥匙扣小转架 */
const giftTill = (): Part[] => [...counter(1.6, 0.6, 0.95, '#f4f1ea', '#a67c52'), bx(0, 0.15, -0.305, 1.4, 0.6, 0.01, RED), bx(0.35, 1.0, 0.05, 0.3, 0.24, 0.3, '#15171c'),
  cy(-0.4, 1.0, 0, 0.12, 0.02, '#8a9099'), cy(-0.4, 1.02, 0, 0.015, 0.36, '#8a9099'), ...[0, 1, 2, 3].map((i) => bx(i % 2 ? -0.34 : -0.46, 1.12 + Math.floor(i / 2) * 0.1, 0, 0.05, 0.07, 0.02, CARDS[i]))];

/** 明信片架的中心（会转的那一截也绕着它转） */
export const CARD_AT: [number, number] = [1.3, -1.2];
/**
 * shop/gift 手信 · 文创：11 × 8 × 3.6，暖白墙、木地板。门在右墙 z = 2。
 * 后墙：左边一面手信墙（上方一块红底金条的招牌，不写字），右边包装台，台后墙上一个彩带架；右墙边是收银台（老板站在收银台和右墙之间）。
 * 中间：左边两个礼盒堆头（一红一金），右边一个慢慢转的明信片架；前面两张文创展台，左前一条长凳。右前方空着：玩家进门站的地方。
 * 上班的两个位置排在最前面：行当表是“店员、店老板”，所以先是包装台后面包礼盒的店员，再是收银台后的老板（夜里只留店员）。
 */
export function giftShop(): Rm {
  const r = new Rm(11, 8, 3.6); r.own = true; r.wall = '#f7ecd9'; r.floor = '#b98a5e'; r.light = { amb: 1.15, point: 7, tint: '#fff0d6' };
  r.put('souvenir wall', shelf(4.4, 2.2, 0.45, WOOD, PASTRY, 4), -2.0, r.B + 0.225);
  r.back('souvenir wall sign', -2.0, 2.6, 3.2, 0.42, RED, {}, 0.05).back('souvenir wall sign', -2.0, 2.6, 2.6, 0.1, GOLD, {}, 0.08);
  r.put('gift wrap table', wrapDesk(), 2.4, -3.0); ribbonRack(r, 2.4);
  r.put('checkout counter', giftTill(), 4.4, -1.0, P / 2);
  r.put('gift box display', giftPile(GIFT_RED, GIFT_GOLD), -3.5, -1.3).put('gift box display', giftPile(GIFT_GOLD, GIFT_RED), -1.0, -1.3);
  const [cx, cz] = CARD_AT; r.put('postcard rack', cardStand(), cx, cz).move(cardSpinner(), [cx, 0.3, cz], [cx, 0.3, cz], 1, { spin: CARD_SPIN });
  r.put('souvenir display table', craftTable(0), -3.5, 1.1).put('souvenir display table', craftTable(1), -0.9, 1.1);
  r.put('bench', benchSeat(1.8, WOOD), -4.4, 3.3);
  /* 人：店员在包装台后面包礼盒，老板在收银台后；三个拎着袋子的游客（挑手信的、付钱的、看文创的），一个拿手机拍明信片架 */
  r.who(2.4, -3.68, { staff: true, ry: 0 }).who(5.15, -1.0, { staff: true, ry: -P / 2 });
  r.who(-2.6, -2.95, { ry: P, hold: 'bag' }).who(3.55, -1.0, { ry: P / 2, hold: 'bag' }).who(-0.9, 2.0, { ry: P, hold: 'bag' }).who(2.3, -0.3, { ry: face(2.3, -0.3, cx, cz), hold: 'phone' });
  /* 背景人：长凳上坐着一个歇脚的（脚边一袋手信）；一个在两排展台之间慢慢逛；一个站在金堆头前看 */
  r.exs(-4.6, 3.3, 0, { hold: 'bag' }).ex(-2.2, -0.5, { walk: [-2.2, 2.4] }).ex(-1.0, -0.35, { ry: P });
  return r;
}

// ── 港货店 ──

/** 饼干罐的颜色：蓝罐、红罐、金罐、绿罐、米白罐（只是颜色，不印牌子） */
export const TINS = ['#1e4fa3', '#b71c1c', '#c9a04a', '#2e7d32', '#efe3c4'];
/** 饼干罐墙（4.8 × 0.45，高 2.2，靠后墙）：深木架子四层，每层九个圆罐、罐口一圈金盖，颜色一个挨一个错开 */
function tinWall(): Part[] {
  const c = '#6d4c41', out: Part[] = [bx(0, 0, -0.205, 4.8, 2.2, 0.04, c), bx(-2.38, 0, 0.02, 0.04, 2.2, 0.41, c), bx(2.38, 0, 0.02, 0.04, 2.2, 0.41, c), bx(0, 2.16, 0.02, 4.72, 0.04, 0.41, c)];
  [0.06, 0.6, 1.14, 1.68].forEach((y, i) => {
    out.push(bx(0, y, 0.02, 4.72, 0.04, 0.41, c));
    for (let k = 0; k < 9; k++) { const x = -2.08 + k * 0.52; out.push(cy(x, y + 0.04, 0.02, 0.14, 0.26, TINS[(i * 2 + k) % TINS.length]), cy(x, y + 0.3, 0.02, 0.145, 0.03, GOLD)); }
  });
  return out;
}
/** 后墙上一排红色价格牌（只有色块、不写字）：每块中间一条浅色的价钱条 */
function priceTags(r: Rm, x0: number, n: number): void {
  const parts: Part[] = [];
  for (let k = 0; k < n; k++) { const x = x0 + k * 0.8; parts.push({ g: 'box', p: [x, 2.6, r.B + 0.025], s: [0.6, 0.36, 0.05], c: RED }, { g: 'box', p: [x, 2.6, r.B + 0.04], s: [0.42, 0.1, 0.08], c: '#fff3e0' }); }
  r.items.push({ n: 'price tag board', layer: 'wall', parts });
}
/** 药油的颜色：绿色的、红色的、琥珀色的（测试按它们数瓶子） */
export const OILS = ['#2e7d32', '#c62828', '#d98c1f'];
/**
 * 药油柜（2.4 × 0.6，高 0.95，正面朝 +z）：白柜身、正面一块淡蓝的玻璃，玻璃上看得见两排小药盒；玻璃台面上两排小瓶药油，靠后一层小台阶上还有一排。
 * 东西都摆在玻璃外面看得见的地方：发亮的玻璃是实心的，放在里面就被盖住了
 */
function oilCase(): Part[] {
  const out: Part[] = [bx(0, 0, 0, 2.4, 0.9, 0.6, '#f4f4f1'), bx(0, 0.25, 0.305, 2.2, 0.55, 0.01, '#d6eef7'), bx(0, 0.9, 0, 2.44, 0.03, 0.64, '#dfeef4'), bx(0, 0.93, -0.22, 2.3, 0.1, 0.16, '#f4f4f1')];
  for (let k = 0; k < 8; k++) out.push(bx(-0.91 + k * 0.26, 0.34, 0.312, 0.16, 0.12, 0.01, OILS[k % 3]), bx(-0.91 + k * 0.26, 0.58, 0.312, 0.16, 0.12, 0.01, OILS[(k + 1) % 3]));
  for (let k = 0; k < 8; k++) for (const [y, z, s] of [[0.93, 0.16, 0], [0.93, -0.02, 1], [1.03, -0.22, 2]]) { const x = -0.98 + k * 0.28; out.push(cy(x, y, z, 0.035, 0.11, OILS[(k + s) % 3]), cy(x, y + 0.11, z, 0.02, 0.03, '#3a3d45')); }
  return out;
}
/** 奶粉罐：罐身都是白的，盖子两种颜色（两个牌子，不写字） */
export const CAN = '#f4f4f1', CAN_LIDS = ['#1e88e5', '#f2c200'];
/** 奶粉堆头每一层几乘几（从下往上一层比一层少，码成金字塔） */
export const PYRAMID: readonly (readonly [number, number])[] = [[4, 3], [3, 2], [2, 1], [1, 1]];
/** 奶粉堆头（1.2 × 0.9，高约 1.15）：红色矮台上码成金字塔的奶粉罐 */
function milkPyramid(): Part[] {
  const out: Part[] = [bx(0, 0, 0, 1.2, 0.1, 0.9, RED)];
  PYRAMID.forEach(([nx, nz], i) => {
    const y = 0.1 + i * 0.26;
    for (let a = 0; a < nx; a++) for (let b = 0; b < nz; b++) { const x = (a - (nx - 1) / 2) * 0.27, z = (b - (nz - 1) / 2) * 0.27; out.push(cy(x, y, z, 0.12, 0.23, CAN), cy(x, y + 0.23, z, 0.122, 0.03, CAN_LIDS[(a + b + i) % 2])); }
  });
  return out;
}
/** 港货的颜色：酱油瓶、即食面、牙膏盒、喉糖、饼干、凉茶盒、咖啡 */
const HK_GOODS = ['#8d1c1c', '#f2c200', '#1e88e5', '#2e7d32', '#ff7043', '#f4f4f1', '#6d4c41'];
/** 港货货架（w × 0.7，高 1.3，两面都摆货）：店中间的矮货架，每层前沿一条红色价签条（比隔板短一点，免得两条边贴在一个面上） */
function hkRack(w: number): Part[] {
  const out = gondola(w, HK_GOODS);
  for (const k of [-1, 1]) for (let i = 0; i < 3; i++) out.push(bx(0, 0.12 + i * 0.38, k * 0.345, w - 0.12, 0.05, 0.01, RED));
  return out;
}
/** 港货店的收银台（1.8 × 0.55，高 1.05；转 90 度摆，收银的站在靠右墙那一边）：客人那一面一块红板；台上收银机、一盒口香糖、一摞红色胶袋 */
const hkTill = (): Part[] => [...counter(1.8, 0.55, 1.0, '#f4f4f1', '#8a9099'), bx(0, 0.2, -0.28, 1.6, 0.6, 0.01, RED), bx(0.4, 1.05, 0.05, 0.3, 0.24, 0.3, '#15171c'),
  bx(-0.3, 1.05, -0.1, 0.36, 0.1, 0.2, '#f2c200'), bx(-0.65, 1.05, 0.05, 0.3, 0.05, 0.22, RED)];

/**
 * shop/hk 港货店：12 × 8 × 3.6，白墙、灰地砖。门在右墙 z = 2。
 * 后墙：左边一面饼干罐墙（上方一排红价格牌），右边一个玻璃药油柜；右墙边收银台。中间两排港货货架，右边一个奶粉堆头；左前角一盆绿植。
 * 不放饮料冷柜：原来这几扇门进去就是一间换色的便利店，冷柜是那间店最显眼的东西。
 * 上班的两个位置排在最前面：行当表是“店员、店老板”，所以先是收银台后的店员，再是抱着一箱货往饼干罐墙上补货的老板（夜里只留收银的）。
 */
export function hkGoods(): Rm {
  const r = new Rm(12, 8, 3.6); r.own = true; r.wall = '#f2f1ec'; r.floor = '#cfd3d6'; r.light = { amb: 1.2, point: 8, tint: '#fff8ec' };
  r.put('cookie tin wall', tinWall(), -2.6, r.B + 0.225); priceTags(r, -4.6, 6);
  r.put('medicated oil cabinet', oilCase(), 2.6, -3.55);
  r.put('checkout counter', hkTill(), 5.0, -1.2, P / 2);
  r.put('import goods shelf', hkRack(3.2), -3.0, -1.6).put('import goods shelf', hkRack(3.2), -3.0, 0.6);
  r.put('baby formula display', milkPyramid(), 0.9, -0.8);
  r.put('Potted plant', plant(), -5.0, 3.3);
  /* 人：店员在收银台后，老板抱着一箱货补饼干罐；提篮子挑货的、看奶粉的、看药油的、排队付钱的 */
  r.who(5.7, -1.2, { staff: true, ry: -P / 2 }).who(-1.0, -3.0, { staff: true, ry: P, hold: 'box' });
  r.who(-3.6, -0.55, { ry: P, hold: 'basket' }).who(0.9, 0.3, { ry: P, hold: 'basket' }).who(2.2, -2.6, { ry: P }).who(4.1, -1.2, { ry: P / 2, hold: 'basket' });
  /* 背景人：饼干罐墙前挑罐子的；提着篮子沿着前面的过道走的；拿手机比价的 */
  r.ex(-3.8, -2.95, { ry: P, hold: 'basket' }).ex(-0.8, 1.9, { walk: [-3.8, 1.9], hold: 'basket' }).ex(3.3, -2.6, { ry: P, hold: 'phone' });
  return r;
}

// ── 化妆品 · 护肤 ──

/** 护肤品瓶瓶罐罐的颜色：白、浅粉、金、浅蓝、乳白 */
export const BOTTLES = ['#ffffff', '#f8bbd0', '#d4af37', '#bbdefb', '#fff3e0'];
/** 护肤柜台的灯带（测试按它认“白色发亮”） */
export const GLOW_WHITE = '#ffffff';
/** 护肤柜台（1.8 × 0.7，高约 1.2，四面都能看）：白柜身，前后各一道发亮的白灯带，玻璃台面上一层粉白小台阶，台上台下一排排瓶瓶罐罐 */
function skinCounter(): Part[] {
  const out: Part[] = [bx(0, 0, 0, 1.8, 0.86, 0.7, '#f7f6f4'), bx(0, 0.62, 0.355, 1.7, 0.16, 0.01, GLOW_WHITE, { glow: true }), bx(0, 0.62, -0.355, 1.7, 0.16, 0.01, GLOW_WHITE, { glow: true }),
    bx(0, 0.86, 0, 1.84, 0.03, 0.74, '#eef4f7'), bx(0, 0.89, -0.12, 1.4, 0.16, 0.26, '#fce4ec')];
  for (let k = 0; k < 6; k++) out.push(cy(-0.6 + k * 0.24, 1.05, -0.12, 0.045, 0.14 + (k % 3) * 0.03, BOTTLES[k % BOTTLES.length]));
  for (let k = 0; k < 5; k++) out.push(cy(-0.66 + k * 0.33, 0.89, 0.2, 0.06, 0.07, BOTTLES[(k + 2) % BOTTLES.length]));
  return out;
}
/** 试用台的两张圆凳在自己坐标里的 x（凳子中心在 z = 0.62） */
export const TRY_STOOLS = [-0.45, 0.45];
/** 试用台（1.8 × 0.5 的长桌，高 0.77，靠墙摆，正面朝 +z）：桌上一排试用装、一盒化妆棉、一面小立镜；桌前两张粉色圆凳 */
function tryDesk(): Part[] {
  return [...counter(1.8, 0.5, 0.72, '#efe6ea', '#ffffff'), ...TRY_STOOLS.flatMap((x) => [cy(x, 0, 0.62, 0.17, 0.44, '#f48fb1'), cy(x, 0.44, 0.62, 0.19, 0.04, '#fce4ec')]),
    ...BOTTLES.map((c, k) => cy(-0.2 + k * 0.1, 0.77, -0.12, 0.025, 0.09, c)), bx(-0.6, 0.77, -0.1, 0.2, 0.06, 0.14, '#ffffff'),
    cy(0.7, 0.77, -0.15, 0.07, 0.02, '#cfd3d8'), cy(0.7, 0.79, -0.15, 0.012, 0.18, '#cfd3d8'), disc(0.7, 1.08, -0.15, 0.13, '#dceff7')];
}
/** 化妆镜的灯泡颜色（发亮） */
export const BULB = '#fff6d8';
/** 化妆镜（左墙上，试用台的正上方，中心在 z）：白框里一面亮的镜子，框外一圈十六个小灯泡 */
function vanityMirror(r: Rm, z: number): void {
  const x = r.L, parts: Part[] = [{ g: 'box', p: [x + 0.01, 1.75, z], s: [0.02, 1.12, 1.72], c: '#ffffff' }, { g: 'box', p: [x + 0.015, 1.75, z], s: [0.03, 1.0, 1.6], c: '#e3f1f8', glow: true }];
  for (let k = 0; k < 6; k++) { const zz = z - 0.75 + k * 0.3; parts.push(sp(x + 0.05, 2.33, zz, 0.035, BULB, { glow: true }), sp(x + 0.05, 1.17, zz, 0.035, BULB, { glow: true })); }
  for (const zz of [z - 0.88, z + 0.88]) for (const y of [1.5, 2.0]) parts.push(sp(x + 0.05, y, zz, 0.035, BULB, { glow: true }));
  r.items.push({ n: 'makeup mirror', layer: 'wall', parts });
}
/** 面膜的颜色（一片片薄薄的，淡色） */
export const MASKS = ['#f8bbd0', '#c8e6c9', '#bbdefb', '#fff9c4', '#e1bee7', '#ffe0b2'];
/** 面膜架（2.4 × 0.37，高 2.1，靠后墙）：下面一截白色矮柜，上面一块白色洞洞板，四排挂着一片片面膜，每排十片 */
function maskRack(): Part[] {
  const out: Part[] = [bx(0, 0, 0, 2.4, 0.8, 0.35, '#f7f2f4'), bx(0, 0.8, 0, 2.44, 0.03, 0.37, '#ffffff'), bx(0, 0.83, -0.155, 2.4, 1.27, 0.04, '#ffffff')];
  for (let row = 0; row < 4; row++) for (let k = 0; k < 10; k++) out.push(bx(-1.035 + k * 0.23, 0.92 + row * 0.29, -0.11, 0.17, 0.23, 0.02, MASKS[(row + k) % MASKS.length]));
  return out;
}
/** 化妆品店的收银台（1.6 × 0.6，高 1.0；转 90 度摆）：白身粉面，客人那一面一块粉板；台上收银机、一摞粉色纸袋、一小盘试用装 */
const beautyTill = (): Part[] => [...counter(1.6, 0.6, 0.95, '#ffffff', '#f8bbd0'), bx(0, 0.15, -0.305, 1.4, 0.6, 0.01, '#f48fb1'), bx(0.35, 1.0, 0.05, 0.3, 0.24, 0.3, '#15171c'),
  bx(-0.35, 1.0, 0.0, 0.34, 0.08, 0.24, '#f48fb1'), cy(-0.05, 1.0, -0.1, 0.08, 0.02, '#cfd3d8')];

/** 试用台靠在左墙上，中心的 z；坐着试妆的客人在靠前那张凳子上 */
export const TRY_Z = 0.6;
/**
 * shop/cosmetics 化妆品 · 护肤：11 × 8 × 3.6，浅粉白墙、浅色石材地。门在右墙 z = 2。
 * 后墙：左边面膜架，右边一块发亮的粉色灯箱（不写字）；中间一左一右两个护肤柜台；右墙边收银台。
 * 左墙：试用台（上方一面带一圈小灯泡的化妆镜），左前一张给陪着来的人坐的沙发。右前方空着：玩家进门站的地方。
 * 上班的两个位置排在最前面：行当表是“店员、店老板”，所以先是站在试用台旁边、对着坐着试妆的客人的美容顾问，再是收银台后的老板（夜里只留顾问）。
 */
export function cosmeticsShop(): Rm {
  const r = new Rm(11, 8, 3.6); r.own = true; r.wall = '#fbf0f3'; r.floor = '#ece6e2'; r.light = { amb: 1.25, point: 8, tint: '#fff4f6' };
  r.put('face mask rack', maskRack(), -2.6, r.B + 0.185);
  r.back('lightbox', 1.9, 2.35, 3.2, 1.0, '#ffd6e4', { glow: true }, 0.05).back('lightbox', 1.9, 2.35, 2.2, 0.12, '#ffffff', { glow: true }, 0.08);
  r.put('skincare counter', skinCounter(), -1.6, -1.2).put('skincare counter', skinCounter(), 1.4, -1.2);
  r.put('checkout counter', beautyTill(), 4.4, -2.0, P / 2);
  r.put('tester station', tryDesk(), r.L + 0.29, TRY_Z, P / 2); vanityMirror(r, TRY_Z);
  r.put('Sofa', sofa(1.4, '#f3c6d3'), -5.05, 3.0, P / 2);
  /* 试用台转了 90 度：自己坐标里的 (x, 0.62) 在屋里是 (左墙 + 0.29 + 0.62, TRY_Z - x)。坐着试妆的客人在靠前那张凳子上，面朝左墙的化妆镜 */
  const sx = r.L + 0.29 + 0.62, sz = TRY_Z - TRY_STOOLS[0];
  r.who(-3.95, 1.75, { staff: true, ry: face(-3.95, 1.75, sx, sz) }).who(5.15, -2.0, { staff: true, ry: -P / 2 });
  r.sit(sx, sz, -P / 2).who(-1.6, -0.3, { ry: P }).who(1.4, -0.3, { ry: P }).who(-2.0, -3.1, { ry: P }).who(3.6, -2.0, { ry: P / 2, hold: 'bag' });
  /* 背景人：沙发上等人的（低头看手机）；在两个柜台之间慢慢逛的；面膜架前挑面膜的 */
  r.exs(-5.0, 3.2, P / 2, { hold: 'phone' }).ex(-0.1, 0.5, { walk: [-0.1, -2.9] }).ex(-3.2, -3.1, { ry: P });
  return r;
}

// ── 药房 ──

/** 药盒的颜色：白、浅绿、浅蓝、橙、淡黄、米白、绿 */
export const MEDS = ['#ffffff', '#c8e6c9', '#bbdefb', '#ffcc80', '#fff9c4', '#f4f4f1', '#a5d6a7'];
/** 保健品的颜色：深绿、棕、金、白、深蓝、红 */
const SUPPS = ['#2e7d32', '#8d6e63', '#d4af37', '#ffffff', '#1565c0', '#c62828'];
/** 药师柜台上那块屏的颜色（发亮，朝着客人） */
export const DESK_SCREEN = '#bfe8d4';
/** 药师柜台（3.0 × 0.7，高 1.05，正面朝 +z，药师站在后面）：白柜身、正面一道绿边；台面上一台朝着客人的屏、一个小药篮、一个笔筒、一摞处方单 */
const pharmDesk = (): Part[] => [...counter(3.0, 0.7, 1.0, '#f4f6f5', '#cfd8d4'), bx(0, 0.7, 0.355, 2.8, 0.12, 0.01, '#2e9c6a'),
  ...at(lift(monitor(DESK_SCREEN), 1.05), -0.7, 0.05), bx(0.5, 1.05, 0, 0.4, 0.1, 0.28, '#4caf50'), cy(0.95, 1.05, -0.1, 0.05, 0.12, '#3a3d45'), bx(-1.15, 1.05, -0.05, 0.3, 0.04, 0.22, '#ffffff')];
/** 药房的玻璃柜（1.6 × 0.55，高约 1.04，正面朝 +z）：白柜身、正面一块发亮的淡绿玻璃，玻璃前两排小药盒；台面上几盒常用药、两瓶维生素 */
const medCase = (): Part[] => [bx(0, 0, 0, 1.6, 0.85, 0.55, '#f4f6f5'), bx(0, 0.22, 0.28, 1.46, 0.52, 0.01, '#e8fff3', { glow: true }), bx(0, 0.85, 0, 1.64, 0.03, 0.59, '#dfeef4'),
  ...[0, 1, 2, 3, 4, 5].flatMap((k) => [bx(-0.6 + k * 0.24, 0.3, 0.29, 0.16, 0.12, 0.01, MEDS[(k + 1) % MEDS.length]), bx(-0.6 + k * 0.24, 0.55, 0.29, 0.16, 0.12, 0.01, MEDS[(k + 3) % MEDS.length])]),
  ...[0, 1, 2, 3].map((k) => bx(-0.55 + k * 0.3, 0.88, -0.05, 0.2, 0.14, 0.12, MEDS[k + 1])), cy(0.6, 0.88, -0.08, 0.06, 0.16, '#ff8f00'), cy(0.45, 0.88, 0.1, 0.06, 0.16, '#ffffff')];
/** 绿十字的颜色（发亮） */
export const CROSS = '#39e58c';
/** 绿十字灯箱（后墙上，中心在 (x, y)）：深绿底板上一个发亮的绿十字 */
function greenCross(r: Rm, x: number, y: number): void {
  r.items.push({ n: 'green cross lightbox', layer: 'wall', parts: [{ g: 'box', p: [x, y, r.B + 0.025], s: [1.1, 1.1, 0.05], c: '#1b5e20' }, { g: 'box', p: [x, y, r.B + 0.04], s: [0.9, 0.28, 0.08], c: CROSS, glow: true }, { g: 'box', p: [x, y, r.B + 0.04], s: [0.28, 0.9, 0.08], c: CROSS, glow: true }] });
}
/** 血压计的椅子在自己坐标里的位置（桌子前 0.62 米，面朝桌子） */
export const BP_CHAIR = 0.62;
/** 血压计（在自己的坐标里：小桌 0.6 × 0.45、高 0.73，正面朝 +z）：桌上一台白色血压计（亮着的小屏、蓝色的袖带口）；桌前一把椅子面朝它 */
const bpStation = (): Part[] => [bx(0, 0, 0, 0.6, 0.7, 0.45, '#e9edf0'), bx(0, 0.7, 0, 0.64, 0.03, 0.49, '#cfd3d8'), bx(0, 0.73, -0.04, 0.4, 0.26, 0.3, '#ffffff'),
  bx(-0.08, 0.86, 0.113, 0.16, 0.1, 0.01, '#3fd0ff', { glow: true }), { g: 'cyl', p: [0.1, 0.86, 0.06], s: [0.07, 0.16, 0.07], c: '#1e88e5', rz: P / 2 }, ...at(chair('#90a4ae'), 0, BP_CHAIR, P)];
/** 药房的收银台（1.6 × 0.6，高 1.0；转 90 度摆）：白身绿面，客人那一面一块绿板；台上收银机、一盒口罩 */
const pharmTill = (): Part[] => [...counter(1.6, 0.6, 0.95, '#f4f6f5', '#2e9c6a'), bx(0, 0.15, -0.305, 1.4, 0.6, 0.01, '#2e9c6a'), bx(0.35, 1.0, 0.05, 0.3, 0.24, 0.3, '#15171c'), bx(-0.4, 1.0, 0, 0.3, 0.12, 0.2, '#bbdefb')];

/** 血压计摆在哪（转 90 度，桌子靠左墙，椅子朝屋里） */
export const BP_AT: [number, number] = [-5.2, 2.3];
/**
 * shop/pharmacy 药房：11 × 8 × 3.6，淡绿白墙、浅灰地砖。门在右墙 z = 2。
 * 后墙：左边一面高药品柜，柜前一张药师柜台（药师站在两者之间）；右边一个玻璃柜，上方墙上发亮的绿十字灯箱；右墙边收银台。
 * 左墙：保健品架；左前一台血压计（有人坐着量），旁边两张等候椅。右前方空着：玩家进门站的地方。
 * 上班的两个位置排在最前面：行当表是“店员、店老板”，所以先是穿白衣的药师，再是收银台后的老板（夜里只留药师）。
 */
export function pharmacyShop(): Rm {
  const r = new Rm(11, 8, 3.6); r.own = true; r.wall = '#f1f7f4'; r.floor = '#dfe4e2'; r.light = { amb: 1.25, point: 8, tint: '#f4fff8' };
  r.put('medicine cabinet', shelf(5.0, 2.4, 0.45, '#eef2ef', MEDS, 6), -1.2, r.B + 0.225);
  r.put('pharmacist counter', pharmDesk(), -1.2, -2.2);
  r.put('glass case', medCase(), 2.6, -3.5); greenCross(r, 2.6, 2.5);
  r.put('checkout counter', pharmTill(), 4.4, -1.4, P / 2);
  r.put('supplement rack', shelf(2.4, 1.9, 0.4, '#e8ece9', SUPPS, 4), r.L + 0.2, -0.6, P / 2);
  const [bx0, bz0] = BP_AT; r.put('blood pressure monitor', bpStation(), bx0, bz0, P / 2);
  r.put('waiting chair', waitRow(2, '#4caf50'), -3.4, 3.35);
  /* 人：药师（白衣）在药师柜台后面，老板在收银台后；坐着量血压的，两个在柜台前问药的，看保健品的，排队付钱的 */
  r.who(-1.2, -3.05, { staff: true, ry: 0, wear: 6 }).who(5.15, -1.4, { staff: true, ry: -P / 2 });
  r.sit(bx0 + BP_CHAIR, bz0, -P / 2).who(-1.9, -1.25, { ry: P }).who(-0.5, -1.25, { ry: P }).who(-4.45, -0.6, { ry: -P / 2 }).who(3.55, -1.4, { ry: P / 2, hold: 'bag' });
  /* 背景人：等候椅上坐着等的；从门口往里慢慢走的；站在血压计旁边陪着的 */
  r.exs(-3.68, 3.37, 0).ex(1.0, 0.4, { walk: [-3.0, 0.4] }).ex(-3.85, 1.6, { ry: face(-3.85, 1.6, bx0 + BP_CHAIR, bz0) });
  return r;
}

// 烧烤店和海鲜大排档两间屋子重搭（spec-match.md 3.5 的 M25 两行，单元 M25）。
// 原来这两间都是同一间白色快餐店：烧烤只在出餐台旁边多一个小烤炉，大排档只在左墙多两节水箱、一张冰鲜台（照片审计判“错”和“偏”，截图 match-place-tech-muwu.jpg、match-place-dapeng-seafood.jpg）。
// eatery/bbq「烧烤」：木头色的墙、夜里的暖光。后墙前一条长炭炉（发亮的炭、一排排串），这一件就叫“烤炉”，师傅站在炉子和后墙之间朝外烤；炉子上方一个排烟罩，罩下几团烟；
//   炉子旁边是自己挑串的串串冰柜、一台装啤酒的饮料柜、一摞啤酒箱和收银台；前面四张长木桌配红蓝塑料凳，头顶两串灯泡。服务员端着啤酒在冰柜和桌子之间来回。
// eatery/seafood「海鲜大排档」：左墙一溜三节鱼缸（上下两层发亮的蓝色水箱，玻璃前面游着鱼、蟹、虾）；后墙冰鲜台、点菜秤（老板站在秤后面给客人称海鲜）、出菜口（后厨窗里灶火发亮）、
//   饮料柜、泡沫箱堆；中间五张铺白台布的大圆桌，每张一个转盘、六张塑料凳，十二个人围着吃。右墙一块水牌。
// 家具的名字沿用别的测试钉着的：烧烤要有“烤炉”“饮料柜”，大排档要有“冰鲜台”“鱼缸”“饮料柜”（venues.test.ts 认前两个，roomUse.test.ts 的“买瓶水”“看鱼”认后两个）。
// 还挂在 eatery 这一种下面，只换样子：行当（店老板、服务员）、热闹程度都对得上，不加种类（加种类会让 VENUE_ROLES 变长，全城的店员都会换人）。
// 屋里不放带字的东西：菜牌、水牌都是色块和亮条。两间都没有会动的东西（规格这么定的）。纯数据，只引 roomKit。规矩由 app/grillRooms.test.ts 查，接线以后 venues.test.ts 也查。
import { P, Rm, at, bx, counter, cy, el, fridge, round, sp, stool, table, type Part } from '../roomKit';

const r2 = (n: number): number => Math.round(n * 100) / 100;
/** 站在 (x, z) 的人面朝 (tx, tz) 的朝向（取到千分之一） */
const face = (x: number, z: number, tx: number, tz: number): number => Math.round(Math.atan2(tx - x, tz - z) * 1000) / 1000;

// ── 烧烤 ──

/** 长炭炉的中心：离后墙 1.25 米，师傅站在炉子和后墙之间，脸朝着屋里 */
export const GRILL = { x: -2.6, z: -2.95 };
/** 四张长木桌的中心：两排两列，右边留给进门的人和端啤酒的服务员 */
export const BBQ_TABLES: [number, number][] = [[-3.9, -0.9], [-0.7, -0.9], [-3.9, 2.2], [-0.7, 2.2]];
/** 一张长木桌的六个塑料凳（桌子自己的坐标）：长边两侧各三个 */
export const BENCH_SEATS: [number, number][] = [[-0.8, -0.62], [0, -0.62], [0.8, -0.62], [-0.8, 0.62], [0, 0.62], [0.8, 0.62]];
/** 串上的颜色：羊肉、鸡翅、玉米、韭菜、牛肉、五花肉 */
const MEAT = ['#8d3b2a', '#d9963f', '#f2c94c', '#4f8a3c', '#a0522d', '#e07a5f'];
/** 串串冰柜里四盘串的颜色（肉、鸡翅、青菜、豆腐） */
const TRAYS = ['#b5452f', '#e0a45a', '#6aa84f', '#f1e3b5'];

/**
 * 长炭炉（自己的坐标，正面朝 +z）：3.2 米长的铁皮炉身，上面一槽发亮的炭，十二根串横架在炭上，每根三块肉；右头一块不锈钢的小台子，放一碗辣椒油、一罐刷料。
 * 串的竹签一样高、一个颜色，压在炭上面 2 厘米，不会和炭贴成一个面。
 */
function charGrill(): Part[] {
  const out: Part[] = [bx(0, 0, 0, 3.2, 0.8, 0.6, '#2b2f36'), bx(0, 0.8, 0, 3.0, 0.04, 0.42, '#ff5a36', { glow: true }),
    bx(1.85, 0.7, 0, 0.5, 0.05, 0.5, '#b0b6bd'), bx(2.05, 0, 0, 0.05, 0.7, 0.05, '#6b7078'), cy(1.75, 0.75, 0.1, 0.09, 0.07, '#c62828'), cy(1.95, 0.75, -0.1, 0.07, 0.09, '#d7b77a'), cy(1.95, 0.84, -0.1, 0.015, 0.22, '#8a6442')];
  for (let i = 0; i < 12; i++) { const x = r2(-1.32 + i * 0.24), c = MEAT[i % MEAT.length];
    out.push(bx(x, 0.86, 0, 0.025, 0.02, 0.56, '#c9a36b'), sp(x, 0.91, -0.12, 0.04, c), sp(x, 0.91, 0, 0.04, c), sp(x, 0.91, 0.12, 0.04, c)); }
  return out;
}
/**
 * 串串冰柜（自己的坐标，正面朝 +z）：一口白色卧柜，柜面上四盘串（每盘三根），前面一块斜着的挡板玻璃，后面两根细柱撑着一条灯。
 * 挑串的人站在它前面拿着菜篮。灯条和柱子错开半厘米以上，不和柜身贴成一个面。
 */
function skewerCooler(): Part[] {
  const out: Part[] = [bx(0, 0, 0, 1.6, 0.8, 0.7, '#e9edf0'), bx(-0.77, 0.8, -0.3, 0.03, 0.42, 0.03, '#8a9099'), bx(0.77, 0.8, -0.3, 0.03, 0.42, 0.03, '#8a9099'),
    bx(0, 1.22, -0.3, 1.58, 0.05, 0.06, '#fff3c4', { glow: true }), bx(0, 0.86, 0.33, 1.56, 0.26, 0.02, '#d9f3ff', { rx: -0.45 })];
  TRAYS.forEach((c, i) => { const x = r2(-0.57 + i * 0.38); out.push(bx(x, 0.8, 0.02, 0.34, 0.04, 0.5, c));
    for (const dx of [-0.1, 0, 0.1]) out.push(bx(r2(x + dx), 0.84, 0.02, 0.02, 0.02, 0.42, '#c9a36b'), sp(r2(x + dx), 0.88, -0.06, 0.03, c), sp(r2(x + dx), 0.88, 0.08, 0.03, c)); });
  return out;
}
/** 一摞啤酒箱：左边三个、右边两个，绿黄相间；最上面那箱露出一排瓶口。右边那一摞往前错 3 厘米，两摞的正面不在一个平面上 */
function beerCrates(): Part[] {
  const out: Part[] = [], crate = (x: number, y: number, z: number, c: string, top: boolean) => {
    out.push(bx(x, y, z, 0.6, 0.3, 0.42, c)); if (top) for (const [i, k] of [[-1, -1], [1, -1], [-1, 1], [1, 1], [0, 0]]) out.push(cy(r2(x + i * 0.18), r2(y + 0.3), r2(z + k * 0.11), 0.03, 0.12, '#6d4c41')); };
  crate(-0.32, 0, 0, '#2e7d32', false); crate(-0.32, 0.3, 0, '#f2c200', false); crate(-0.32, 0.6, 0, '#2e7d32', true);
  crate(0.32, 0, 0.03, '#f2c200', false); crate(0.32, 0.3, 0.03, '#2e7d32', true);
  return out;
}
/** 收银台：木身、浅木台面，上面一台收银机（带一块亮屏）和一块扫码牌 */
const till = (): Part[] => [...counter(1.3, 0.6, 1.0, '#7a5a3e', '#c9a36b'), bx(0.25, 1.05, -0.05, 0.36, 0.16, 0.3, '#2b2f36'), bx(0.25, 1.21, -0.12, 0.3, 0.18, 0.02, '#9fd8ff', { glow: true }),
  bx(-0.35, 1.05, 0.15, 0.14, 0.2, 0.02, '#1e88e5')];
/**
 * 一张长木桌（自己的坐标）：2.4 × 0.8 的木桌，长边两侧各三个塑料凳（红蓝相间，k 让相邻两张桌子错开），桌上几瓶啤酒、一盘串、一碟花生、一个纸巾筒。
 * 桌上的东西都是圆柱和球，盘里的串是斜着放的细条，不会和桌面贴成一个面。
 */
function longTable(k: number): Part[] {
  const out: Part[] = [...table(2.4, 0.8, 0.75, '#9c6b3e', '#5d4037')];
  BENCH_SEATS.forEach(([x, z], i) => out.push(...at(stool((i + k) % 2 ? '#1e88e5' : '#e53935'), x, z)));
  out.push(cy(-0.7, 0.75, 0.08, 0.035, 0.27, '#2e7d32'), cy(-0.58, 0.75, -0.1, 0.035, 0.27, '#2e7d32'), cy(0.62, 0.75, 0.12, 0.035, 0.27, '#2e7d32'), cy(0.2, 0.75, -0.05, 0.22, 0.02, '#f4f4f1'),
    cy(-0.2, 0.75, 0.1, 0.1, 0.02, '#f4f4f1'), sp(-0.2, 0.79, 0.1, 0.05, '#c9a36b'), cy(0.8, 0.75, -0.14, 0.05, 0.12, '#e8e2d5'));
  for (const d of [-0.08, 0, 0.08]) out.push(bx(r2(0.2 + d), 0.775, -0.05, 0.3, 0.015, 0.015, '#c9a36b', { ry: 0.5 }), sp(r2(0.2 + d), 0.8, -0.05, 0.035, MEAT[(k + 1) % MEAT.length]));
  return out;
}
/** 第 k 张长木桌第 i 个凳子的位置，和坐在上面的人该朝哪（靠后的一排朝镜头，靠前的一排背对镜头） */
export const benchSeat = (k: number, i: number): [number, number, number] => { const [x, z] = BBQ_TABLES[k], [sx, sz] = BENCH_SEATS[i]; return [r2(x + sx), r2(z + sz), sz < 0 ? 0 : P]; };

/** eatery/bbq「烧烤」：13 × 8.4 × 3.6，门在右墙 z = 2.2 */
export function bbqRoom(): Rm {
  const r = new Rm(13, 8.4, 3.6);
  r.wall = '#a9805a'; r.floor = '#6e6862'; r.light = { amb: 1.0, point: 7, tint: '#ffd6a0' }; r.lamp = false; r.own = true;
  r.put('grill', charGrill(), GRILL.x, GRILL.z);
  /* 排烟罩挂在炉子正上方，一根烟管通到天花；罩下几团烟（最低的离地 1.94 米，碰不到人） */
  r.ceil('range hood', [bx(GRILL.x, 2.3, GRILL.z, 3.5, 0.4, 0.95, '#9aa0a6'), bx(GRILL.x, 2.7, GRILL.z - 0.6, 0.5, 0.8, 0.5, '#9aa0a6')]);
  r.ceil('smoke', [sp(-3.5, 2.12, -2.95, 0.18, '#d8d4cf'), sp(-2.6, 2.17, -2.85, 0.21, '#e4e0dc'), sp(-1.7, 2.1, -3.0, 0.16, '#cfcac4'), sp(-3.0, 2.3, -3.1, 0.14, '#e9e6e2')]);
  r.put('skewer freezer', skewerCooler(), 0.7, -3.8);
  r.put('drink cooler', fridge(), 2.45, r.B + 0.33);
  r.put('beer case pile', beerCrates(), 3.75, -3.9);
  r.put('checkout counter', till(), 5.4, -3.5);
  r.back('menu board', 1.4, 2.45, 3.2, 0.95, '#1f2227', {}, 0.05);
  ['#ffd98a', '#ffffff', '#ffb27a', '#ffd98a'].forEach((c, i) => r.back('menu board lettering', r2(0.2 + i * 0.8), 2.45, 0.66, 0.6, c, { glow: true }, 0.08));
  /* 夜宵摊常开着电视放球赛：右墙一台，离门两米多 */
  r.right('TV', -1.2, 2.3, 1.3, 0.78, '#15171c', {}, 0.06).right('TV screen', -1.2, 2.3, 1.18, 0.66, '#5fa8d3', { glow: true }, 0.08);
  BBQ_TABLES.forEach(([x, z], k) => r.put('wooden table', longTable(k), x, z));
  for (const z of [-0.9, 2.2]) r.ceil('string lights', [bx(0, 3.14, z, 11, 0.02, 0.02, '#3a3a3a'), ...Array.from({ length: 10 }, (_, i) => sp(r2(-5.4 + i * 1.2), 3.05, z, 0.07, '#ffe9a8', { glow: true }))]);

  /* 上班的两位排在最前面（行当表：店老板、服务员）：烤串的师傅站在炉子后面朝外，服务员端着啤酒从冰柜那边走到桌子边 */
  r.who(GRILL.x, -3.75, { staff: true, ry: 0, wear: 6 }).who(1.3, -2.6, { staff: true, hold: 'cup', walk: [1.3, 1.6, -P / 2] });
  /* 有名有姓的客人：四个坐着吃，一个在串串冰柜前拿着菜篮挑串 */
  for (const [k, i] of [[0, 0], [1, 5], [2, 1], [3, 3]]) { const [x, z, ry] = benchSeat(k, i); r.sit(x, z, ry); }
  r.who(0.5, -2.95, { ry: P, hold: 'basket' });
  /* 背景人：六个坐着吃（加上面四个，一共十个夜里吃烧烤的），一个站在炉子前面等串、看手机 */
  for (const [k, i] of [[0, 1], [0, 3], [1, 1], [2, 2], [2, 4], [3, 1]]) { const [x, z, ry] = benchSeat(k, i); r.exs(x, z, ry); }
  r.ex(-1.8, -2.2, { ry: P, hold: 'phone' });
  return r;
}

// ── 海鲜大排档 ──

/** 三节鱼缸：贴着左墙一溜，中心的 x 和每一节的 z（每节顺着墙 1.6 米长） */
export const TANK_X = -7.17, TANK_Z = [-3.3, -1.6, 0.1];
/** 五张大圆桌的中心：前排三张、后排两张错开 */
export const ROUND_TABLES: [number, number][] = [[-4.4, -1.3], [-1.3, -1.3], [1.8, -1.3], [-2.85, 2.0], [0.25, 2.0]];
/** 一张圆桌的六张塑料凳在哪个角度（度，从 +x 往 +z 转），离桌心 1 米 */
export const STOOL_DEG = [30, 90, 150, 210, 270, 330];
/** 点菜秤的位置：老板站在它和后墙之间，称海鲜的客人站在它前面 */
export const SCALE = { x: -3.4, z: -3.7 };
/** 鱼缸里游的、冰台上摆的：蟹、鱼、虾 */
const LIVE = ['#ff7043', '#90a4ae', '#f48fb1', '#ffb74d', '#b0bec5'];

/**
 * 一节鱼缸（自己的坐标，正面朝 +z，摆的时候转 90 度朝着屋里）：不锈钢底座，上下两层发亮的蓝色水箱，中间一层隔板、顶上一块盖板；
 * 玻璃前面一层游着的：下层贴着底的是蟹和虾，上层是鱼，颜色按第几节错开。两层水箱上下隔着隔板，正面虽然在一个平面上，但上下不挨着。
 */
function tank(k: number): Part[] {
  const out: Part[] = [bx(0, 0, 0, 1.6, 0.35, 0.6, '#8a9099'), bx(0, 0.35, 0, 1.6, 0.6, 0.6, '#4fc3f7', { glow: true }), bx(0, 0.95, 0, 1.64, 0.04, 0.64, '#8a9099'),
    bx(0, 0.99, 0, 1.6, 0.55, 0.6, '#29b6f6', { glow: true }), bx(0, 1.54, 0, 1.64, 0.04, 0.64, '#8a9099')];
  for (let i = 0; i < 4; i++) { const x = r2(-0.6 + i * 0.4);
    out.push(el(x, r2(0.5 + (i % 2) * 0.18), 0.32, 0.1, 0.04, 0.02, LIVE[(i + k) % LIVE.length]), el(r2(x + 0.15), r2(1.2 + ((i + k) % 2) * 0.16), 0.32, 0.11, 0.045, 0.02, LIVE[(i + k + 2) % LIVE.length])); }
  return out;
}
/** 冰鲜台（自己的坐标，正面朝 +z）：不锈钢台身，上面铺一层碎冰；冰上靠后一排鱼，靠前一排蟹和扇贝 */
function iceTable(): Part[] {
  const out: Part[] = [bx(0, 0, 0, 2.0, 0.72, 0.9, '#8a9099'), bx(0, 0.72, 0, 2.06, 0.1, 0.96, '#f4f9ff')];
  for (let i = 0; i < 5; i++) out.push(el(r2(-0.8 + i * 0.4), 0.86, -0.2, 0.17, 0.05, 0.07, i % 2 ? '#b0bec5' : '#90a4ae'));
  for (let i = 0; i < 4; i++) out.push(el(r2(-0.7 + i * 0.45), 0.86, 0.22, 0.12, 0.05, 0.1, i % 2 ? '#ff7043' : '#e53935'), cy(r2(-0.48 + i * 0.45), 0.82, 0.22, 0.06, 0.03, '#f8bbd0'));
  return out;
}
/** 点菜秤（自己的坐标，正面朝 +z）：一张小立柜上放一台电子秤（秤盘、一块发绿光的读数），秤盘上一盆刚捞上来的蟹 */
const scale = (): Part[] => [bx(0, 0, 0, 0.6, 0.8, 0.5, '#cfd3d8'), bx(0, 0.8, 0.02, 0.42, 0.1, 0.36, '#e9edf0'), bx(0, 0.9, 0.02, 0.36, 0.02, 0.3, '#b0b6bd'),
  bx(0, 0.8, 0.205, 0.2, 0.07, 0.01, '#39e58c', { glow: true }), cy(0, 0.92, 0.02, 0.15, 0.06, '#e3f2fd'), el(0, 0.99, 0.02, 0.1, 0.04, 0.07, '#ff7043')];
/** 出菜口（自己的坐标，正面朝 +z）：靠后墙一条不锈钢台，台上刚出锅的几盘：清蒸鱼、一只蟹、一个砂锅、一盘青菜，旁边一个叫菜的铃 */
const passCounter = (): Part[] => [...counter(3.0, 0.5, 1.05, '#cfd3d8', '#9aa0a6'), cy(-0.9, 1.1, 0, 0.17, 0.03, '#f4f4f1'), el(-0.9, 1.16, 0, 0.14, 0.04, 0.05, '#b0bec5'),
  cy(-0.3, 1.1, 0.02, 0.15, 0.03, '#f4f4f1'), el(-0.3, 1.16, 0.02, 0.09, 0.05, 0.08, '#e53935'), cy(0.35, 1.1, -0.02, 0.13, 0.16, '#4e342e'), cy(0.95, 1.1, 0, 0.16, 0.03, '#f4f4f1'),
  sp(0.95, 1.16, 0, 0.07, '#7cb342'), cy(1.3, 1.1, 0.1, 0.05, 0.05, '#c9a04a')];
/** 一摞泡沫箱：左边三个、右边两个，白箱子浅灰盖子；右边那一摞往前错 2 厘米 */
function foamBoxes(): Part[] {
  const out: Part[] = [], box = (x: number, y: number, z: number) => { out.push(bx(x, y, z, 0.62, 0.33, 0.42, '#f4f4f1'), bx(x, r2(y + 0.33), z, 0.64, 0.03, 0.44, '#e2e5e8')); };
  for (let i = 0; i < 3; i++) box(-0.33, r2(i * 0.36), 0);
  for (let i = 0; i < 2; i++) box(0.33, r2(i * 0.36), 0.02);
  return out;
}
/**
 * 一张大圆桌（自己的坐标）：铺白台布的圆桌，中间一个玻璃转盘，转盘上一大盘蟹、几碟菜；桌边几瓶啤酒、几个茶杯；一圈六张塑料凳（红蓝相间，k 让相邻的桌子错开）。
 * 全是圆柱和球，没有方块，所以桌上的东西怎么摆都不会和别的面贴在一起。
 */
function roundTable(k: number): Part[] {
  const out: Part[] = [...round(0.75, 0.76, '#f4f1ea'), cy(0, 0.76, 0, 0.38, 0.02, '#cfe3ee'), cy(0, 0.78, 0, 0.2, 0.03, '#f4f4f1'), el(0, 0.84, 0, 0.15, 0.05, 0.11, LIVE[k % LIVE.length]),
    cy(0.25, 0.78, 0.17, 0.09, 0.03, '#f4f4f1'), sp(0.25, 0.83, 0.17, 0.05, '#7cb342'), cy(-0.24, 0.78, 0.18, 0.09, 0.03, '#f4f4f1'), sp(-0.24, 0.83, 0.18, 0.05, '#f48fb1'),
    cy(0.55, 0.76, -0.25, 0.035, 0.27, '#2e7d32'), cy(-0.5, 0.76, -0.3, 0.035, 0.27, '#2e7d32'), cy(0.05, 0.76, 0.58, 0.04, 0.07, '#f4f4f1'), cy(-0.58, 0.76, 0.1, 0.04, 0.07, '#f4f4f1')];
  STOOL_DEG.forEach((d, i) => { const a = (d * P) / 180; out.push(...at(stool((i + k) % 3 ? '#e53935' : '#1e88e5'), r2(Math.cos(a)), r2(Math.sin(a)))); });
  return out;
}
/** 第 k 张圆桌、角度 deg 那张凳子的位置，和坐在上面的人朝哪（面朝桌心） */
export const roundSeat = (k: number, deg: number): [number, number, number] => {
  const [cx, cz] = ROUND_TABLES[k], a = (deg * P) / 180, x = r2(cx + r2(Math.cos(a))), z = r2(cz + r2(Math.sin(a))); return [x, z, face(x, z, cx, cz)]; };

/** eatery/seafood「海鲜大排档」：15 × 9.5 × 4，门在右墙 z = 2.75 */
export function seafoodHall(): Rm {
  const r = new Rm(15, 9.5, 4);
  r.wall = '#e3ecef'; r.floor = '#8e979b'; r.light = { amb: 1.12, point: 7, tint: '#f2f7ff' }; r.lamp = false; r.own = true;
  TANK_Z.forEach((z, k) => r.put('fish tank', tank(k), TANK_X, z, P / 2));
  r.put('seafood ice table', iceTable(), -5.25, -4.2);
  r.put('seafood scale', scale(), SCALE.x, SCALE.z);
  r.put('kitchen pass', passCounter(), 1.0, r.B + 0.3);
  /* 出菜口后面墙上是后厨的窗，窗里一条发亮的灶火 */
  r.back('kitchen window', 1.0, 1.75, 2.8, 1.0, '#2b2f36', {}, 0.05).back('stove flame', 1.0, 1.45, 2.2, 0.2, '#ff7a2f', { glow: true }, 0.08);
  r.put('drink cooler', fridge(), 3.6, r.B + 0.33);
  r.put('foam cooler pile', foamBoxes(), 5.4, -4.45);
  r.right('specials board', -2.2, 2.3, 2.0, 1.1, '#7a1f1f', {}, 0.05);
  for (const y of [2.6, 2.3, 2.0]) r.right('price board line', -2.2, y, 1.7, 0.16, '#ffe082', { glow: true }, 0.08);
  ROUND_TABLES.forEach(([x, z], k) => r.put('round table', roundTable(k), x, z));
  for (const x of [-3.6, 3.0]) for (const z of [-1.3, 2.0]) r.ceil('fluorescent light', [bx(x, 3.84, z, 2.4, 0.06, 0.14, '#f4fbff', { glow: true }), bx(x, 3.9, z, 2.5, 0.1, 0.18, '#cfd3d8')]);

  /* 上班的两位排在最前面（行当表：店老板、服务员）：老板站在点菜秤后面给客人称海鲜，服务员从出菜口端着东西走到桌子边 */
  r.who(SCALE.x, -4.35, { staff: true, ry: 0, wear: 7 }).who(0.25, -3.7, { staff: true, hold: 'cup', walk: [0.25, 0.3, 0] });
  /* 有名有姓的客人：一个拎着袋子在秤前等称，一个拿手机拍鱼缸，三个坐着吃 */
  r.who(SCALE.x, -2.95, { ry: P, hold: 'bag' }).who(-6.2, -1.6, { ry: -P / 2, hold: 'phone' });
  for (const [k, d] of [[0, 270], [1, 90], [4, 150]]) { const [x, z, ry] = roundSeat(k, d); r.sit(x, z, ry); }
  /* 背景人：九个坐着吃（加上面三个，一共十二个食客），一个提着网兜在鱼缸前挑 */
  for (const [k, d] of [[0, 30], [0, 150], [1, 270], [1, 330], [2, 210], [2, 90], [3, 270], [3, 30], [4, 270]]) { const [x, z, ry] = roundSeat(k, d); r.exs(x, z, ry); }
  r.ex(-6.2, -3.2, { ry: -P / 2, hold: 'basket' });
  return r;
}

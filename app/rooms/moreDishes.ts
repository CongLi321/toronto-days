// 砂锅粥、麻辣烫、轻食、主题餐厅四间馆子（spec-match.md 3.5 的 M24）。原来这几扇门进去不是自己的样子：
// 士嘉堡“砂锅粥 · 生滚”是海鲜大排档那一间，圣劳伦斯“杨国福麻辣烫”是面馆，自由村“轻食简餐”和卡萨罗马“主题餐厅”是白色快餐店。主人的规矩：每一种地方一间自己的屋子。
// eatery/congee 砂锅粥：后墙一排六个煲仔炉（黑砂锅坐在发亮的炉圈上），旁边生滚档（鱼片、牛肉片、一锅滚汤），左墙一架海鲜盆（活虾、活蟹），四张折叠桌和塑料凳，夜宵的人坐满。
// eatery/malatang 麻辣烫：后墙一整面自选冷柜（一格格五颜六色的菜），一摞红色小篮子，称重台，煮烫锅（红汤里插着一排漏勺），四张快餐桌。
// eatery/salad 轻食简餐：沙拉吧（防喷罩下一排碗），鲜榨机台，两张高脚长桌和吧凳（白领抱着电脑），左墙一面绿植墙，右墙取餐柜，收银台。
// eatery/theme 主题餐厅（默认“海底”主题，spec-match 第六节第 9 条）：后墙一整面发亮的大鱼缸，两条鱼来回游；四个贝壳卡座，一座船舵，天花垂着海草和水母灯，服务台。
// 为什么都挂在 eatery 下面、只加变体：店员还是“店老板、服务员”，行当表不变，全城的店员不会跟着换人（spec-match 3.0 最后一段）。
// 屋里不放带字的东西：菜牌、价目牌只是色块。纯数据，只引 roomKit。规矩由 app/moreDishes.test.ts 查，接线以后 venues.test.ts 也查。
import { P, Rm, at, barstool, bx, chair, counter, cy, disc, el, fridge, plant, round, sp, stool, table, wheel, type Part, type Stand } from '../roomKit';

/** 几样东西的颜色（测试按颜色认：砂锅、炉圈、粥面、鱼片、牛肉片、红汤、鱼缸的水） */
export const FOOD = { clay: '#2b2523', ring: '#ff6d2e', congee: '#f3ead2', fish: '#f6d5c8', beef: '#9c2b23', soup: '#c62828', sea: '#1e88e5' } as const;
const STEEL = '#c3c8ce', TOP = '#e9edf0';
/* 坐标取到厘米：人和椅子的位置是算出来的，不留 0.15000000000000002 这种尾巴 */
const r2 = (n: number): number => Math.round(n * 100) / 100;
type Seat = [number, number, number];
type Side = 'N' | 'S' | 'W' | 'E';
/** 围着一张桌子（中心 x, z）的座位：N 在后面面朝镜头，S 在前面背对镜头，W 在左边面朝右，E 在右边面朝左。dz、dx 是前后、左右离桌心多远。给 [x, z, 朝向] */
function seatAt(x: number, z: number, dz: number, dx: number, s: Side): Seat {
  return s === 'N' ? [x, r2(z - dz), 0] : s === 'S' ? [x, r2(z + dz), P] : s === 'W' ? [r2(x - dx), z, P / 2] : [r2(x + dx), z, -P / 2];
}
/** 天花上吊下来的一盏灯：一根吊杆、一个灯罩、一个发亮的灯泡（最低处 2.3 米上下） */
const pendant = (x: number, z: number, h: number, shade: string, y = 2.5): Part[] => [cy(x, y + 0.22, z, 0.012, h - y - 0.22, '#6b7078'), cy(x, y, z, 0.24, 0.22, shade), sp(x, y - 0.04, z, 0.09, '#fff3c4', { glow: true })];
/** 收银台：一截柜台，上面一台收银机（发亮的小屏）、一块收款码牌。正面朝 +z，收银的人站在 -z 那一边 */
const till = (body: string, top: string): Part[] => [...counter(1.4, 0.6, 1.0, body, top), bx(0.35, 1.05, -0.08, 0.36, 0.12, 0.3, '#22252b'), bx(0.35, 1.17, -0.16, 0.28, 0.18, 0.03, '#3fd0ff', { glow: true }),
  bx(-0.42, 1.05, 0.12, 0.16, 0.22, 0.02, '#f4f4f1'), bx(-0.42, 1.12, 0.133, 0.1, 0.1, 0.006, '#22252b')];

// ── 砂锅粥 · 生滚：12 × 8 × 3.4 ──

/** 煲仔炉排的中心（靠后墙）、六口砂锅在炉排上的 x（炉排自己的坐标） */
export const STOVE: readonly [number, number] = [-2.4, -3.56];
export const POT_X: readonly number[] = [-1.75, -1.05, -0.35, 0.35, 1.05, 1.75];
/** 四张折叠桌的中心；塑料凳离桌心前后 0.6、左右 0.75 */
export const FOLD_TABLES: readonly [number, number][] = [[-3.6, -0.6], [-0.8, -0.6], [-2.2, 2.2], [0.6, 2.2]];
export const FOLD_DZ = 0.6, FOLD_DX = 0.75;
/**
 * 煲仔炉排（自己的坐标里 4.2 宽、0.8 深，正面朝 +z）：黑色炉身、深灰台面，台面上六个发亮的炉圈，每个炉圈上坐一口黑砂锅（比炉圈小一圈，火光露在外面）；
 * 单数的锅盖着盖子，双数的开着，看得见白白的粥面。炉身正面每口锅下面一个旋钮
 */
function stoveRow(): Part[] {
  const out: Part[] = [...counter(4.2, 0.8, 0.82, '#3a3d45', '#55585e')];
  POT_X.forEach((x, k) => {
    out.push(cy(x, 0.87, 0, 0.19, 0.03, FOOD.ring, { glow: true }), cy(x, 0.9, 0, 0.16, 0.17, FOOD.clay), disc(x, 0.45, 0.42, 0.05, '#c9ccd1'));
    if (k % 2) out.push(cy(x, 1.07, 0, 0.165, 0.025, '#3e3431'), sp(x, 1.11, 0, 0.03, '#3e3431'));
    else out.push(cy(x, 1.045, 0, 0.14, 0.012, FOOD.congee), sp(x + 0.05, 1.062, 0.03, 0.025, '#7cb342'));
  });
  return out;
}
/** 生滚档（自己的坐标里 1.8 宽、0.7 深）：一锅坐在火上滚着的高汤，冰盘上两排鱼片、两排牛肉片，一块圆砧板、一把刀 */
function rawBar(): Part[] {
  const out: Part[] = [...counter(1.8, 0.7, 0.88, STEEL, TOP), cy(-0.5, 0.93, -0.05, 0.26, 0.03, FOOD.ring, { glow: true }), cy(-0.5, 0.96, -0.05, 0.23, 0.26, '#9aa3ab'), cy(-0.5, 1.2, -0.05, 0.21, 0.012, '#f1e3c0'),
    bx(0.32, 0.93, -0.1, 0.9, 0.04, 0.42, '#e3f2f7'), cy(0.35, 0.93, 0.22, 0.15, 0.04, '#c49a6c'), bx(0.4, 0.97, 0.22, 0.24, 0.012, 0.07, '#9aa3ab')];
  for (let k = 0; k < 4; k++) for (const [z, c] of [[-0.22, FOOD.fish], [-0.12, FOOD.fish], [0.0, FOOD.beef]] as [number, string][]) out.push(bx(r2(0.02 + k * 0.2), 0.97, z, 0.16, 0.015, 0.08, c));
  return out;
}
/** 海鲜盆架（自己的坐标里 2.2 长、0.7 深，正面朝 +z）：矮铁架上四个蓝色大盆，盆里是水、几只活虾（粉红）、一只活蟹（橙），每盆一根打氧的细管 */
function seafoodBasins(): Part[] {
  const out: Part[] = [bx(0, 0, 0, 2.2, 0.36, 0.7, '#8a9099'), bx(0, 0.36, 0, 2.24, 0.03, 0.74, '#6b7078')];
  [-0.81, -0.27, 0.27, 0.81].forEach((x, k) => {
    out.push(cy(x, 0.39, 0, 0.26, 0.2, FOOD.sea), cy(x, 0.575, 0, 0.235, 0.01, '#9fd8f0'), cy(x + 0.15, 0.59, -0.12, 0.008, 0.25, '#e9edf0'));
    if (k % 2) out.push(el(x - 0.06, 0.59, 0.04, 0.09, 0.03, 0.07, '#e65100'), el(x + 0.08, 0.59, -0.02, 0.06, 0.02, 0.05, '#ef6c00'));
    else out.push(el(x - 0.08, 0.59, 0.05, 0.07, 0.02, 0.025, '#e57373'), el(x + 0.06, 0.59, 0.08, 0.07, 0.02, 0.025, '#ef9a9a'), el(x, 0.59, -0.08, 0.07, 0.02, 0.025, '#e57373'));
  });
  return out;
}
/** 一摞啤酒箱：三只绿色塑料箱叠起来，最上面一箱露着一排瓶盖 */
const beerCrates = (): Part[] => [bx(0, 0, 0, 0.6, 0.3, 0.42, '#2e7d32'), bx(0, 0.3, 0, 0.6, 0.3, 0.42, '#1b5e20'), bx(0, 0.6, 0, 0.6, 0.3, 0.42, '#2e7d32'),
  ...[-0.2, 0, 0.2].flatMap((x) => [cy(x, 0.9, -0.1, 0.035, 0.05, '#ffd54f'), cy(x, 0.9, 0.1, 0.035, 0.05, '#ffd54f')])];
/** 折叠桌：1.0 × 0.7、0.72 高，桌上一煲粥（坐在木垫上，开着盖）、两只碗、一把汤勺；四张塑料凳（前后、左右）。占地 x ±0.93、z ±0.78 */
const foldTable = (a: string, b: string): Part[] => [...table(1.0, 0.7, 0.72, '#f1ede4', '#8a9099'), cy(0, 0.72, 0, 0.16, 0.02, '#c49a6c'), cy(0, 0.74, 0, 0.14, 0.13, FOOD.clay), cy(0, 0.858, 0, 0.12, 0.012, FOOD.congee),
  cy(-0.3, 0.72, 0.15, 0.07, 0.05, '#ffffff'), cy(0.3, 0.72, -0.15, 0.07, 0.05, '#ffffff'), bx(0.33, 0.72, 0.13, 0.04, 0.012, 0.16, '#e9edf0'),
  ...([[0, -FOLD_DZ, a], [0, FOLD_DZ, a], [-FOLD_DX, 0, b], [FOLD_DX, 0, b]] as [number, number, string][]).flatMap(([x, z, c]) => at(stool(c), x, z))];

/** 砂锅粥 · 生滚（士嘉堡那一排海鲜档里的一扇门）：夜里才热闹的砂锅粥档，师傅守着一排炉子，旁边现点现滚 */
export function congeeRoom(): Rm {
  const r = new Rm(12, 8, 3.4); r.own = true; r.wall = '#efe6d6'; r.floor = '#8f8a80'; r.light = { amb: 1.1, point: 8, tint: '#ffe7c2' };
  /* 后墙：煲仔炉排（头顶排烟罩、几团白汽）、生滚档、饮料柜、一摞啤酒箱；饮料柜上方一块红菜牌 */
  r.put('clay pot stove row', stoveRow(), STOVE[0], STOVE[1]).put('congee station', rawBar(), 1.0, -3.6).put('drink cooler', fridge(), 3.0, r.B + 0.33).put('beer case', beerCrates(), 5.3, r.B + 0.23);
  r.ceil('range hood', [bx(STOVE[0], 2.4, -3.55, 4.4, 0.36, 0.9, '#b0b6bd'), bx(STOVE[0], 2.76, -3.75, 0.5, 0.64, 0.5, '#9aa3ab')]);
  r.ceil('steam', POT_X.filter((_, k) => !(k % 2)).map((x, k) => sp(r2(STOVE[0] + x), 2.1 + k * 0.06, -3.45, 0.12, '#f2f5f7')));
  r.back('menu board', 4.2, 2.55, 2.6, 0.7, '#b71c1c', {}, 0.05);
  for (let i = 0; i < 3; i++) r.back('menu board lettering', r2(3.4 + i * 0.8), 2.55, 0.6, 0.16, ['#ffe082', '#ffffff', '#ffcc80'][i], { glow: true }, 0.08);
  /* 左墙：海鲜盆架（转过来，正面朝屋里），上面一块蓝色的价目牌 */
  r.put('seafood tub', seafoodBasins(), r.L + 0.4, -1.0, P / 2).left('seafood price board', -1.0, 1.7, 1.8, 0.5, '#1565c0', {}, 0.05);
  for (let i = 0; i < 3; i++) r.left('price board lettering', r2(-1.6 + i * 0.6), 1.7, 0.44, 0.12, '#e3f2fd', { glow: true }, 0.08);
  /* 四张折叠桌，红凳蓝凳；头顶两串灯泡 */
  FOLD_TABLES.forEach(([x, z], k) => r.put('folding table', foldTable(k % 2 ? '#1e88e5' : '#e53935', k % 2 ? '#e53935' : '#1e88e5'), x, z));
  for (const z of [-0.6, 2.2]) r.ceil('string lights', [bx(-1.0, 2.95, z, 9.6, 0.015, 0.015, '#3a3d45'), ...[-5, -4, -3, -2, -1, 0, 1, 2, 3].map((i) => sp(r2(-1.0 + i * 1.05 + 0.5), 2.86, z, 0.06, '#ffe9a8', { glow: true }))]);
  const seat = (k: number, s: Side): Seat => seatAt(FOLD_TABLES[k][0], FOLD_TABLES[k][1], FOLD_DZ, FOLD_DX, s);
  /* 上班的两位：师傅（店老板）守着炉排、手在动；服务员端着一煲粥站在第四张桌边 */
  r.who(STOVE[0], -2.8, { staff: true, ry: P, a: 'Clapping', hat: 'chef', wear: 6 }).who(2.0, 1.2, { staff: true, ry: -0.95, hold: 'cup', wear: 6 });
  /* 客人：坐着吃的两位，在海鲜盆前挑虾的，在生滚档前点鱼片的，在饮料柜前拿啤酒的 */
  r.sit(...seat(0, 'S')).who(-4.8, -1.0, { ry: -P / 2, hold: 'phone' }).who(1.0, -2.8, { ry: P, hold: 'phone' }).sit(...seat(3, 'W')).who(3.0, -2.85, { ry: P });
  /* 背景人：四张桌坐了大半（吃夜宵的），一个帮工端着砂锅从生滚档那边走到炉排这边 */
  for (const [k, s] of [[0, 'N'], [0, 'W'], [1, 'S'], [1, 'E'], [1, 'N'], [2, 'N'], [2, 'E'], [2, 'S'], [3, 'S'], [3, 'E']] as [number, Side][]) r.exs(...seat(k, s));
  r.ex(2.4, -2.1, { walk: [-1.6, -2.1], hold: 'cup', wear: 6 });
  return r;
}

// ── 麻辣烫：12 × 8 × 3.4 ──

/** 自选冷柜的中心（靠后墙）、宽；冷柜上三层菜格，每层 13 格 */
export const COLD: readonly [number, number] = [-2.7, -3.6];
export const COLD_W = 5.0;
/** 菜格的颜色：青菜、生菜、豆腐、玉米、丸子、香菇、宽粉、红肠、藕片、海带 */
export const VEG = ['#43a047', '#9ccc65', '#f5f0e1', '#fdd835', '#f48fb1', '#8d6e63', '#e6d6b8', '#e53935', '#efe7d0', '#2e5d3a'];
/** 四张快餐桌的中心；椅子离桌心前后 0.62 */
export const FAST_TABLES: readonly [number, number][] = [[-4.2, 0.4], [-1.8, 0.4], [-4.2, 2.7], [-1.8, 2.7]];
export const FAST_DZ = 0.62;
/**
 * 自选冷柜（自己的坐标里 5.0 宽、0.8 深，正面朝 +z）：白色柜身，前面一层、后面垫高一层、背板上再挂一层小格，每层 13 格五颜六色的菜；
 * 两根细柱撑着一块红顶棚，顶棚下一条发亮的灯
 */
function coldCase(): Part[] {
  const W = COLD_W, out: Part[] = [bx(0, 0, 0, W, 0.8, 0.8, '#e9edf0'), bx(0, 0.8, -0.2, W, 0.25, 0.4, '#dfe3e8'), bx(0, 0.8, -0.38, W, 1.0, 0.04, '#dfe3e8'), bx(0, 1.3, -0.29, W - 0.12, 0.03, 0.14, '#cfd3d8'),
    ...[-1, 1].map((s) => bx(s * (W / 2 - 0.05), 1.05, -0.1, 0.06, 0.7, 0.06, '#8a9099')), bx(0, 1.75, -0.1, W + 0.04, 0.06, 0.6, FOOD.soup), bx(0, 1.72, 0.05, W - 0.2, 0.03, 0.08, '#fff6d8', { glow: true })];
  for (let k = 0; k < 13; k++) { const x = r2(-2.22 + k * 0.37);
    out.push(bx(x, 0.8, 0.2, 0.3, 0.08, 0.32, VEG[k % VEG.length]), bx(x, 1.05, -0.2, 0.3, 0.08, 0.3, VEG[(k + 4) % VEG.length]), bx(x, 1.33, -0.29, 0.3, 0.07, 0.11, VEG[(k + 7) % VEG.length])); }
  return out;
}
/** 一摞红色小篮子：叠在一起（每只一道深红的沿，最上面那道沿比篮口低一截，免得和篮口贴成一个面），最上面一只插着一把夹子 */
const basketStack = (): Part[] => [bx(0, 0, 0, 0.42, 0.42, 0.32, '#d32f2f'), ...[0, 1, 2, 3, 4, 5].map((k) => bx(0, r2(0.05 + k * 0.06), 0, 0.43, 0.012, 0.33, '#b71c1c')), bx(0.1, 0.42, 0, 0.03, 0.18, 0.03, '#b0b6bd')];
/** 称重台：白柜身、红台面，台面上一台电子秤（不锈钢秤盘、发亮的读数）、一只刚放上去的红篮子、一台收款机、一块收款码牌 */
const scaleDesk = (): Part[] => [...counter(1.6, 0.6, 1.0, '#f4f4f1', FOOD.soup), bx(-0.35, 1.05, 0, 0.42, 0.06, 0.36, '#cfd3d8'), bx(-0.35, 1.11, 0, 0.38, 0.012, 0.32, '#e9edf0'),
  bx(-0.35, 1.05, 0.21, 0.3, 0.07, 0.03, '#3fd0ff', { glow: true }), bx(-0.35, 1.122, 0, 0.32, 0.1, 0.24, '#d32f2f'), sp(-0.35, 1.25, 0, 0.06, '#43a047'),
  bx(0.4, 1.05, -0.08, 0.36, 0.12, 0.3, '#22252b'), bx(0.4, 1.17, -0.16, 0.28, 0.18, 0.03, '#3fd0ff', { glow: true }), bx(0.68, 1.05, 0.15, 0.14, 0.2, 0.02, '#f4f4f1')];
/** 煮烫锅（自己的坐标里 2.0 宽、0.8 深）：不锈钢灶台上一口长方的大锅，红汤里泡着一排七个漏勺，漏勺的长柄靠在后面一根横杆上；右边一摞大碗 */
function cookPot(): Part[] {
  const out: Part[] = [...counter(2.0, 0.8, 0.85, STEEL, TOP), bx(-0.15, 0.9, 0, 1.5, 0.26, 0.55, '#9aa3ab'), bx(-0.15, 1.1, 0, 1.42, 0.04, 0.47, FOOD.soup),
    bx(-0.15, 1.58, -0.2, 1.5, 0.025, 0.025, '#8a9099'), ...[-0.93, 0.63].map((x) => cy(x, 0.9, -0.2, 0.015, 0.7, '#8a9099')), ...[0, 1, 2, 3].map((k) => cy(0.8, 0.9 + k * 0.07, 0.05, 0.13, 0.07, '#ffffff'))];
  for (let k = 0; k < 7; k++) { const x = r2(-0.75 + k * 0.2); out.push(cy(x, 1.04, -0.08, 0.07, 0.12, '#5d6168'), cy(x, 1.16, -0.17, 0.012, 0.43, '#8a9099')); }
  return out;
}
/** 快餐桌：1.0 × 0.7 的白桌面，两碗红汤麻辣烫、一盒纸巾；前后各一把红椅子（后面那把面朝镜头）。占地 x ±0.5、z ±0.85 */
const fastTable = (): Part[] => [...table(1.0, 0.7, 0.74, '#f4f4f1', '#8a9099'), ...[[-0.18, -0.15], [0.18, 0.15]].flatMap(([x, z]) => [cy(x, 0.74, z, 0.13, 0.08, '#ffffff'), cy(x, 0.8, z, 0.115, 0.015, FOOD.soup)]),
  bx(0.36, 0.74, -0.2, 0.14, 0.08, 0.1, '#f8bbd0'), ...at(chair('#c62828'), 0, -FAST_DZ), ...at(chair('#c62828'), 0, FAST_DZ, P)];

/** 麻辣烫（圣劳伦斯的连锁店）：自己拎篮子夹菜，称完重交给锅边的师傅煮，坐下来吃 */
export function malatangRoom(): Rm {
  const r = new Rm(12, 8, 3.4); r.own = true; r.wall = '#fbf1e4'; r.floor = '#c4bdb1'; r.light = { amb: 1.2, point: 8, tint: '#fff6ea' };
  /* 后墙：自选冷柜（上方一块红价目牌）、煮烫锅（头顶排烟罩、白汽）；冷柜左头一摞小篮子 */
  r.put('self-serve cooler', coldCase(), COLD[0], COLD[1]).put('small basket stack', basketStack(), -5.45, -2.55).put('boiling pot', cookPot(), 3.9, -3.56);
  r.back('price board', COLD[0], 2.45, 3.2, 0.6, '#c62828', {}, 0.05);
  for (let i = 0; i < 4; i++) r.back('price board lettering', r2(COLD[0] - 1.2 + i * 0.8), 2.45, 0.6, 0.14, ['#ffffff', '#ffe082', '#ffffff', '#ffe082'][i], { glow: true }, 0.08);
  r.ceil('range hood', [bx(3.9, 2.4, -3.55, 2.2, 0.36, 0.9, '#b0b6bd')]).ceil('steam', [sp(3.5, 2.05, -3.45, 0.13, '#f2f5f7'), sp(4.1, 2.18, -3.5, 0.11, '#eef2f5')]);
  /* 中间：称重台（收银的站在后面）；右墙饮料柜；左墙一幅红辣椒画 */
  r.put('weigh station', scaleDesk(), 1.4, -2.3).put('drink cooler', fridge(), r.R - 0.33, -2.4, -P / 2);
  r.items.push({ n: 'chili painting', layer: 'wall', parts: [{ g: 'box', p: [r.L + 0.025, 1.9, 1.4], s: [0.05, 1.0, 1.4], c: '#fff3e0' }, ...[-0.4, 0, 0.4].map((dz): Part => ({ g: 'sph', p: [r.L + 0.08, 1.9, r2(1.4 + dz)], s: [0.04, 0.26, 0.07], c: '#d32f2f' }))] });
  /* 四张快餐桌，头顶两盏吊灯 */
  for (const [x, z] of FAST_TABLES) r.put('diner table', fastTable(), x, z);
  for (const z of [0.4, 2.7]) r.ceil('pendant light', pendant(-3.0, z, r.h, '#c62828'));
  const seat = (k: number, s: Side): Seat => seatAt(FAST_TABLES[k][0], FAST_TABLES[k][1], FAST_DZ, 0, s);
  /* 上班的两位：煮烫的师傅（店老板）在锅前，称重收银的（服务员）在称重台后面 */
  r.who(3.9, -2.75, { staff: true, ry: P, a: 'Clapping', hat: 'chef', wear: 6 }).who(1.4, -3.0, { staff: true, ry: 0, wear: 0 });
  /* 客人：冷柜前两个提篮子夹菜的，称重台前一个等称的，两张桌上各坐一位 */
  r.who(-4.2, -2.75, { ry: P, hold: 'basket' }).who(-2.6, -2.75, { ry: P, hold: 'basket' }).who(1.4, -1.55, { ry: P, hold: 'basket' }).sit(...seat(0, 'S')).sit(...seat(3, 'N'));
  /* 背景人：冷柜前再一个夹菜的；几张桌坐了大半；服务员端着一碗从称重台那边送到桌边 */
  r.ex(-1.0, -2.75, { ry: P, hold: 'basket' });
  for (const [k, s] of [[0, 'N'], [1, 'N'], [1, 'S'], [2, 'N'], [2, 'S'], [3, 'S']] as [number, Side][]) r.exs(...seat(k, s));
  r.ex(0.4, -1.25, { walk: [-4.6, -1.25], hold: 'cup', wear: 6 });
  return r;
}

// ── 轻食简餐：12 × 8 × 3.6 ──

/** 沙拉吧（岛台）的中心、宽；店员站在它和后墙中间 */
export const SALAD_BAR: readonly [number, number] = [-1.8, -2.6];
export const SALAD_W = 3.4;
/** 两张高脚长桌的中心；吧凳在桌子前后各三张（x 偏 -1、0、1，z 偏 ±0.62），坐着的人抬高 0.3 */
export const HIGH_TABLES: readonly [number, number][] = [[-1.8, 0.4], [-1.8, 2.7]];
export const HIGH_DZ = 0.62, STOOL_Y = 0.3;
/** 沙拉吧里那排碗装的东西：生菜、紫甘蓝、玉米、番茄、鸡胸、鸡蛋、牛油果 */
export const GREENS = ['#7cb342', '#8e24aa', '#fdd835', '#e53935', '#f1e3c0', '#fff3c4', '#9ccc65'];
/**
 * 沙拉吧（自己的坐标里 3.4 宽、0.8 深，正面朝 +z）：浅木柜身、白台面，台面上两排嵌着的碗（每只装一样东西）；
 * 四根细柱撑着一块防喷罩（一块平的、一块挡在前面的玻璃），罩子下一条灯
 */
function saladCounter(): Part[] {
  const out: Part[] = [bx(0, 0, 0, SALAD_W, 0.88, 0.8, '#d9c4a5'), bx(0, 0.88, 0, SALAD_W + 0.08, 0.04, 0.88, '#f4f4f1'),
    ...[-1.6, -0.53, 0.53, 1.6].map((x) => cy(x, 0.92, -0.25, 0.015, 0.5, '#b0b6bd')), bx(0, 1.42, 0.02, 3.3, 0.02, 0.62, '#d6eef6'), bx(0, 1.12, 0.36, 3.3, 0.28, 0.02, '#d6eef6'),
    bx(0, 1.36, 0.02, 3.0, 0.025, 0.06, '#fff6d8', { glow: true })];
  for (const z of [-0.16, 0.14]) for (let k = 0; k < 7; k++) { const x = r2(-1.32 + k * 0.44); out.push(cy(x, 0.92, z, 0.13, 0.08, '#ffffff'), cy(x, 0.96, z, 0.115, 0.03, GREENS[(k + (z > 0 ? 3 : 0)) % GREENS.length])); }
  return out;
}
/** 鲜榨机台（1.6 宽、0.6 深）：两台榨汁机（橙汁、青瓜汁）、一筐橙子、一筐青苹果、一摞杯子 */
const juiceBar = (): Part[] => [...counter(1.6, 0.6, 0.9, '#d9c4a5', '#f4f4f1'), ...[[-0.55, '#ffb74d'], [-0.2, '#9ccc65']].flatMap(([x, c]) => [cy(x as number, 0.95, -0.05, 0.1, 0.18, '#cfd3d8'), cy(x as number, 1.13, -0.05, 0.08, 0.26, c as string)]),
  cy(0.25, 0.95, 0.05, 0.18, 0.1, '#a87b47'), ...[[-0.06, -0.04], [0.06, 0.05], [0.0, -0.08], [-0.05, 0.08]].map(([dx, dz]) => sp(0.25 + dx, 1.08, 0.05 + dz, 0.06, '#fb8c00')),
  cy(0.62, 0.95, 0.05, 0.14, 0.1, '#a87b47'), sp(0.6, 1.08, 0.02, 0.055, '#9ccc65'), sp(0.68, 1.08, 0.1, 0.055, '#9ccc65'), cy(0.6, 0.95, -0.2, 0.05, 0.22, '#f4f4f1')];
/** 取餐柜（自己的坐标里 1.6 宽、0.45 深、1.8 高，正面朝 +z）：白柜身，三排四列小格门，有几格亮着绿灯（餐好了）；上面一块发亮的取餐屏 */
function pickupLockers(): Part[] {
  const out: Part[] = [bx(0, 0, 0, 1.6, 1.8, 0.45, '#f4f4f1'), bx(0, 1.42, 0.231, 0.9, 0.26, 0.012, '#3fd0ff', { glow: true })];
  for (let i = 0; i < 3; i++) for (let k = 0; k < 4; k++) { const x = r2(-0.57 + k * 0.38), y = r2(0.1 + i * 0.42);
    out.push(bx(x, y, 0.235, 0.34, 0.36, 0.02, '#cfe8d8'), bx(r2(x + 0.12), r2(y + 0.28), 0.25, 0.04, 0.04, 0.012, (i * 4 + k) % 3 ? '#9aa3ab' : '#39e58c', (i * 4 + k) % 3 ? {} : { glow: true })); }
  return out;
}
/** 高脚长桌（3.0 长、0.7 宽、1.05 高）：木桌面、两个黑色桌架、一根脚踏杆；前后各三张吧凳；桌上两台开着的笔记本电脑（屏幕朝坐着的人）、两碗沙拉 */
function highTable(): Part[] {
  const out: Part[] = [bx(0, 1.0, 0, 3.0, 0.05, 0.7, '#c8a27a'), bx(-1.3, 0, 0, 0.06, 1.0, 0.6, '#3a3d45'), bx(1.3, 0, 0, 0.06, 1.0, 0.6, '#3a3d45'), bx(0, 0.25, 0, 2.5, 0.03, 0.03, '#3a3d45'),
    ...[-1, 0, 1].flatMap((x) => [...at(barstool('#3a3d45'), x, -HIGH_DZ), ...at(barstool('#3a3d45'), x, HIGH_DZ)])];
  /* 笔记本：前面那台给后排（z 正）坐着的人看，屏幕立在离他远的那一边、朝着他；后面那台反过来 */
  for (const [x, s] of [[-1, 1], [1, -1]] as [number, number][]) out.push(bx(x, 1.05, s * 0.15, 0.34, 0.02, 0.24, '#b0b6bd'), bx(x, 1.07, s * 0.035, 0.34, 0.22, 0.015, '#2b2f36'), bx(x, 1.09, s * 0.05, 0.3, 0.18, 0.004, '#cfe8ff', { glow: true }));
  for (const [x, z] of [[0, 0.15], [0, -0.15]]) out.push(cy(x, 1.05, z, 0.13, 0.06, '#ffffff'), cy(x, 1.09, z, 0.11, 0.025, '#7cb342'));
  return out;
}
/** 绿植墙：左墙上一块深绿的底板，上面密密的叶团（三种绿，球都在墙面 0.2 米以内） */
function plantWall(L: number): Part[] {
  const out: Part[] = [{ g: 'box', p: [L + 0.02, 1.6, -1.2], s: [0.04, 2.4, 4.4], c: '#2f5d2a' }];
  for (let i = 0; i < 6; i++) for (let k = 0; k < 10; k++) out.push({ g: 'sph', p: [L + 0.1, r2(0.6 + i * 0.4 + (k % 2) * 0.12), r2(-3.2 + k * 0.44)], s: [0.07, 0.17, 0.2], c: ['#3f9a45', '#66bb6a', '#2e7d32'][(i + k) % 3] });
  return out;
}

/** 轻食简餐（自由村的写字楼底下）：沙拉吧现装，鲜榨果汁，高脚长桌上一排对着电脑吃午饭的白领 */
export function saladBar(): Rm {
  const r = new Rm(12, 8, 3.6); r.own = true; r.wall = '#f3f5ee'; r.floor = '#d8c3a5'; r.light = { amb: 1.25, point: 8, tint: '#f8fff2' };
  const [BX, BZ] = SALAD_BAR;
  /* 后面：沙拉吧（岛台），后墙上一面木格墙；鲜榨机台、饮料柜靠后墙，上方一块绿菜单 */
  r.put('salad bar', saladCounter(), BX, BZ).back('wood lattice wall', BX, 2.3, 3.8, 1.0, '#b98f62', {}, 0.03);
  for (let i = 0; i < 5; i++) r.back('wood lattice', r2(BX - 1.6 + i * 0.8), 2.3, 0.06, 0.9, '#8d6e63', {}, 0.06);
  r.put('juicer station', juiceBar(), 0.9, -3.65).put('drink cooler', fridge(), 2.5, r.B + 0.33).back('menu', 1.7, 2.4, 2.4, 0.7, '#2e7d32', {}, 0.05);
  for (let i = 0; i < 3; i++) r.back('menu lettering', r2(1.0 + i * 0.7), 2.4, 0.5, 0.14, '#f1f8e9', { glow: true }, 0.08);
  /* 右边：收银台（岛台，收银的站在后面），右墙取餐柜（转过来，正面朝屋里）；左墙绿植墙；两盆绿植 */
  r.put('checkout counter', till('#d9c4a5', '#f4f4f1'), 4.0, -2.3).put('pickup shelf', pickupLockers(), 5.75, -2.7, -P / 2);
  r.items.push({ n: 'plant wall', layer: 'wall', parts: plantWall(r.L) });
  r.put('Potted plant', plant(1), -5.4, 3.4).put('Potted plant', plant(0.9), 4.9, 3.45);
  /* 两张高脚长桌，头顶各两盏藤编吊灯 */
  for (const [x, z] of HIGH_TABLES) { r.put('long high table', highTable(), x, z); for (const dx of [-0.9, 0.9]) r.ceil('pendant light', pendant(r2(x + dx), z, r.h, '#c8a27a', 2.6)); }
  const stoolSeat = (k: number, dx: number, s: 1 | -1): Seat => [r2(HIGH_TABLES[k][0] + dx), r2(HIGH_TABLES[k][1] + s * HIGH_DZ), s > 0 ? P : 0];
  const up: Partial<Stand> = { y: STOOL_Y };
  /* 上班的两位：店员在沙拉吧后面装沙拉（面朝客人，手在动），收银的在收银台后面 */
  r.who(BX, -3.4, { staff: true, ry: 0, a: 'Clapping', wear: 3, hat: 'cap:#43a047' }).who(4.0, -3.05, { staff: true, ry: 0, wear: 3 });
  /* 客人：沙拉吧前排队的两个、收银台前扫码的、取餐柜前取外卖的，高脚长桌上抱着电脑的一位 */
  r.who(-2.7, -1.85, { ry: P, hold: 'phone' }).who(-1.9, -1.85, { ry: P }).who(4.0, -1.55, { ry: P, hold: 'phone' }).who(5.05, -2.7, { ry: P / 2 }).sit(...stoolSeat(0, -1, 1), up);
  /* 背景人：排在第三的、长桌上坐着吃饭敲电脑的白领（每台开着的笔记本前面都坐着人），一个外卖骑手走到取餐柜前 */
  r.ex(-1.1, -1.85, { ry: P });
  for (const [k, dx, s] of [[0, -1, -1], [0, 0, 1], [0, 1, -1], [0, 1, 1], [1, -1, 1], [1, 0, -1], [1, 1, -1], [1, 1, 1]] as [number, number, 1 | -1][]) r.exs(...stoolSeat(k, dx, s), up);
  r.ex(4.9, 0.4, { walk: [4.9, -1.5], wear: 2, hat: 'helmet:#fdd835', hold: 'box' });
  return r;
}

// ── 主题餐厅（海底）：14 × 9 × 4.2 ──

/** 四个贝壳卡座的中心（开口朝镜头）：卡座里后排两个座、左右各一个座 */
export const BOOTHS: readonly [number, number][] = [[-4.8, -1.7], [-1.9, -1.7], [-4.8, 1.8], [-1.9, 1.8]];
export const BOOTH_BACK: readonly [number, number] = [0.4, -0.45];
export const BOOTH_SIDE: readonly [number, number] = [0.75, 0.15];
/** 大鱼缸墙：中心 x、宽、底、高 */
export const TANK = { x: 0, w: 11.0, y: 0.6, h: 2.6 } as const;
const SHELL = '#f8bbd0', SHELL2 = '#f06292', SHELL3 = '#f48fb1';
/**
 * 贝壳卡座（自己的坐标里开口朝 +z）：后排一条长座、左右两条短座（粉色软垫），后面立着一扇扇贝壳靠背（一个大椭球，前面五条放射状的棱）；
 * 中间一张蓝色小圆桌（往前挪了 0.12，桌面不压在后排的座上），桌上一盘虾、两只盘子、两杯饮料。占地 x ±0.95、z -0.88…0.5
 */
export const BOOTH_TABLE_Z = 0.12;
function shellBooth(): Part[] {
  const T = BOOTH_TABLE_Z, out: Part[] = [bx(0, 0, -0.5, 1.8, 0.45, 0.5, SHELL2), bx(0, 0.45, -0.5, 1.76, 0.08, 0.46, SHELL), ...[-1, 1].flatMap((s) => [bx(s * 0.75, 0, 0.1, 0.4, 0.45, 0.7, SHELL2), bx(s * 0.75, 0.45, 0.1, 0.36, 0.08, 0.66, SHELL)]),
    el(0, 1.0, -0.78, 0.95, 0.8, 0.1, SHELL), ...[-1.0, -0.5, 0, 0.5, 1.0].map((t): Part => ({ g: 'sph', p: [r2(Math.sin(t) * 0.45), r2(1.0 + Math.cos(t) * 0.45), -0.68], s: [0.07, 0.42, 0.04], c: SHELL3, rz: -t })),
    ...at(round(0.38, 0.74, '#4fc3f7'), 0, T), cy(0, 0.74, T, 0.16, 0.02, '#ffffff'), ...[[-0.05, 0.02], [0.06, 0.08], [0.02, -0.04]].map(([x, z]) => el(x, 0.78, r2(z + T), 0.06, 0.025, 0.03, '#ff8a65')),
    cy(-0.22, 0.74, r2(T + 0.2), 0.1, 0.015, '#ffffff'), cy(0.22, 0.74, r2(T + 0.2), 0.1, 0.015, '#ffffff'), cy(-0.25, 0.74, r2(T - 0.2), 0.04, 0.13, '#80deea'), cy(0.25, 0.74, r2(T - 0.2), 0.04, 0.13, '#ffcc80')];
  return out;
}
/** 船舵（自己的坐标里正面朝 +z）：木头底座，上面立着一只八根辐条的木舵轮（一圈八段轮缘、八个把手、铜色的轮毂） */
function helm(): Part[] {
  const cx = 0, cyy = 1.35, z = 0.2, out: Part[] = [bx(0, 0, 0, 0.36, 1.0, 0.3, '#6d4c41'), bx(0, 1.0, 0.05, 0.12, 0.2, 0.12, '#5d4037'), disc(cx, cyy, z + 0.02, 0.09, '#c9a04a')];
  for (let k = 0; k < 8; k++) { const t = (k * P) / 4, s = Math.sin(t), c = Math.cos(t);
    out.push({ g: 'box', p: [r2(cx + s * 0.22), r2(cyy + c * 0.22), z], s: [0.04, 0.44, 0.04], c: '#8d6e63', rz: -t },
      { g: 'box', p: [r2(cx + Math.sin(t + P / 8) * 0.42), r2(cyy + Math.cos(t + P / 8) * 0.42), z], s: [0.35, 0.06, 0.05], c: '#8d6e63', rz: -(t + P / 8) },
      { g: 'cyl', p: [r2(cx + s * 0.54), r2(cyy + c * 0.54), z], s: [0.025, 0.16, 0.025], c: '#6d4c41', rz: -t }); }
  return out;
}
/** 服务台：深蓝台身、米色台面，台上一只大湖螺、一盏发亮的小灯、一叠菜单 */
const hostStand = (): Part[] => [...counter(1.8, 0.6, 1.05, '#1565c0', '#f5e6c8'), el(-0.5, 1.2, 0, 0.18, 0.1, 0.1, '#ffe0b2'), sp(-0.36, 1.2, 0.02, 0.06, '#ffcc80'), cy(0.55, 1.1, -0.05, 0.08, 0.04, '#c9a04a'), sp(0.55, 1.22, -0.05, 0.09, '#b3e5fc', { glow: true }),
  bx(0.15, 1.1, 0.05, 0.3, 0.04, 0.4, '#0d47a1')];
/** 大鱼缸墙（贴在后墙上）：深色框、发亮的蓝水、底下一条沙、几丛珊瑚和水草、几条不动的鱼、一串串气泡。都在墙面 0.2 米以内 */
function tankWall(B: number): Part[] {
  const { x, w, y, h } = TANK, out: Part[] = [{ g: 'box', p: [x, y + h / 2, B + 0.015], s: [w + 0.4, h + 0.3, 0.03], c: '#263238' }, { g: 'box', p: [x, y + h / 2, B + 0.03], s: [w, h, 0.06], c: FOOD.sea, glow: true },
    { g: 'box', p: [x, y + 0.12, B + 0.045], s: [w - 0.1, 0.24, 0.09], c: '#e6cf9c' }];
  for (let k = 0; k < 9; k++) { const cxk = r2(x - w / 2 + 0.7 + k * 1.2);
    out.push({ g: 'sph', p: [cxk, y + 0.3, B + 0.12], s: [0.16, 0.14, 0.06], c: ['#ff8a65', '#f06292', '#ffb74d'][k % 3] }, { g: 'cyl', p: [r2(cxk + 0.3), y + 0.6, B + 0.12], s: [0.02, 0.7, 0.02], c: '#43a047' },
      { g: 'sph', p: [r2(cxk - 0.2), r2(y + 1.2 + (k % 3) * 0.35), B + 0.13], s: [0.04, 0.04, 0.04], c: '#e1f5fe' }); }
  for (const [fx, fy, c] of [[-4.2, 1.7, '#ffeb3b'], [-1.0, 2.6, '#ff7043'], [2.4, 1.5, '#4dd0e1'], [4.6, 2.8, '#ffeb3b']] as [number, number, string][])
    out.push({ g: 'sph', p: [fx, fy, B + 0.11], s: [0.2, 0.09, 0.03], c }, { g: 'sph', p: [r2(fx - 0.24), fy, B + 0.11], s: [0.07, 0.08, 0.02], c });
  return out;
}
/** 一条会游的鱼（自己的坐标）：身子、尾巴、一只眼睛 */
const swimFish = (body: string, tail: string): Part[] => [{ g: 'sph', p: [0, 0, 0], s: [0.3, 0.13, 0.04], c: body }, { g: 'sph', p: [-0.34, 0, 0], s: [0.1, 0.12, 0.025], c: tail }, { g: 'sph', p: [0.18, 0.03, 0.035], s: [0.025, 0.025, 0.01], c: '#15171c' }];

/** 主题餐厅（卡萨罗马）：一整面墙的大鱼缸，贝壳卡座里一桌桌吃饭的，天花上垂着海草和水母灯 */
export function themeRestaurant(): Rm {
  /* 不要普通的长条顶灯：海底的屋子靠水母灯和鱼缸的蓝光，一条白灯管挂在海草中间就不像海底了 */
  const r = new Rm(14, 9, 4.2); r.own = true; r.lamp = false; r.wall = '#cfe8f3'; r.floor = '#2d4f6c'; r.light = { amb: 0.95, point: 7, tint: '#d8f0ff' };
  /* 后墙：大鱼缸墙，两条鱼在里面来回游；鱼缸前一座船舵，右后服务台 */
  r.items.push({ n: 'aquarium wall', layer: 'wall', parts: tankWall(r.B) });
  r.move(swimFish('#ff9800', '#ef6c00'), [-4.5, 2.2, r.B + 0.12], [3.5, 2.2, r.B + 0.12], 14, { mode: 'swing' });
  r.move(swimFish('#4fc3f7', '#0288d1'), [4.6, 1.35, r.B + 0.12], [-2.2, 1.35, r.B + 0.12], 11, { mode: 'swing', off: 0.5 });
  r.put('ship wheel decor', helm(), 1.6, -3.4).put('service desk', hostStand(), 4.6, -2.7);
  /* 左墙三个舷窗（发亮的湖水色），右墙饮料柜 */
  for (const z of [-2.4, 0, 2.4]) r.items.push({ n: 'cabin window', layer: 'wall', parts: [wheel(r.L + 0.03, 2.1, z, 0.36, 0.06, '#b0bec5'), wheel(r.L + 0.07, 2.1, z, 0.28, 0.06, '#4fc3f7')] });
  r.put('drink cooler', fridge(), r.R - 0.33, -0.6, -P / 2);
  /* 四个贝壳卡座 */
  for (const [x, z] of BOOTHS) r.put('shell booth seat', shellBooth(), x, z);
  /* 天花：一丛丛海草吊饰、几盏水母灯（最低处都在 2.6 米以上） */
  const weed: Part[] = [];
  for (const [x, z] of [[-6.0, -3.2], [-3.3, -3.4], [-0.3, -2.6], [2.8, -1.0], [-6.2, 0.2], [-3.4, 0.1], [0.4, 0.6], [3.2, 2.2], [-0.4, 3.4], [-5.8, 3.6]] as [number, number][])
    for (const [dx, len, c] of [[-0.08, 0.9, '#2e7d32'], [0.06, 1.2, '#43a047'], [0.16, 0.7, '#66bb6a']] as [number, number, string][]) weed.push(el(r2(x + dx), r2(r.h - len / 2 - 0.02), z, 0.05, r2(len / 2), 0.05, c));
  r.ceil('hanging seaweed decor', weed);
  r.ceil('jellyfish lamp', [[-3.4, -1.7], [-0.4, -1.7], [-3.4, 1.8], [-0.4, 1.8], [3.0, 0.4]].flatMap(([x, z]) => [cy(x, 3.6, z, 0.008, 0.6, '#b0bec5'), sp(x, 3.42, z, 0.2, '#b3e5fc', { glow: true }),
    cy(r2(x - 0.08), 2.95, z, 0.01, 0.4, '#e1f5fe'), cy(r2(x + 0.08), 3.0, z, 0.01, 0.36, '#e1f5fe')]));
  const [bxx, bzz] = BOOTH_BACK, [sxx, szz] = BOOTH_SIDE;
  const back = (k: number, s: 1 | -1): Seat => [r2(BOOTHS[k][0] + s * bxx), r2(BOOTHS[k][1] + bzz), 0];
  const side = (k: number, s: 1 | -1): Seat => [r2(BOOTHS[k][0] + s * sxx), r2(BOOTHS[k][1] + szz), s < 0 ? P / 2 : -P / 2];
  /* 上班的两位，都穿制服（青色上衣）：一位在服务台后面，一位端着托盘从卡座之间走过 */
  r.who(4.6, -3.45, { staff: true, ry: 0, wear: 9 }).who(3.2, 0.1, { staff: true, walk: [-3.4, 0.1], hold: 'cup', wear: 9 });
  /* 客人：两个卡座里各坐一位，船舵前拍照的，鱼缸前看鱼的，服务台前问位子的 */
  r.sit(...back(0, -1)).sit(...side(3, 1)).who(1.6, -2.6, { ry: P, hold: 'phone' }).who(-3.35, -3.6, { ry: P, hold: 'phone' }).who(4.6, -1.9, { ry: P });
  /* 背景人：卡座里一桌桌吃饭的；鱼缸前还站着一个 */
  r.exs(...back(0, 1)).exs(...side(0, -1)).exs(...back(1, -1)).exs(...back(1, 1)).exs(...side(1, 1)).exs(...back(2, -1)).exs(...back(2, 1)).exs(...side(2, -1)).exs(...side(2, 1)).exs(...back(3, -1)).exs(...back(3, 1));
  r.ex(-0.4, -3.7, { ry: P });
  return r;
}

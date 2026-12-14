// 六种小吃档（spec-match.md 3.5 的 M16）：老街区“早餐 · 豆浆油条”、黑溪先锋村“牛杂 · 萝卜”、于人村“客家糍粑”“手打鱼丸”“艾糍 · 茶果”、奥特莱斯“雞蛋仔 魚蛋”。
// 原来这几栋楼进去全是同一间坐着吃的白色快餐店（小餐馆；奥特莱斯那家是快餐）。主人的规矩：每一种地方一间自己的屋子，不是换个名字搬同一套家具。
// 共同的底子（snackStall）：一间 10 × 7 米的窄铺，后墙一块餐牌、墙根一条长灶台，前面（镜头这一边）临街、人站着排队或者坐着吃。
// 每一种的灶具、桌凳和人的站法都不一样：
//   早餐：门里一口大油锅炸油条（旁边沥油架），两只豆浆桶、一摞包子蒸笼、取餐台前排着四个拎袋子的上班族，三张折叠桌；
//   牛杂：屋中间一口特大的牛杂锅，锅沿插满竹签；萝卜筐、剪刀砧板；没有桌子，左墙一条窄台，人都端着杯站着吃；
//   糍粑：石臼和一把一上一下的木槌，师傅在捶，游客围着看；糍粑蒸笼（木饭甑）、花生芝麻盆、两张矮方桌、一条长凳；
//   鱼丸：打鱼浆台上一只大钢盆、一把一上一下的木槌；鱼丸锅、冰鲜鱼箱、右边两张小圆桌、两张等打包的塑料凳；
//   艾糍：阿婆在模具案板前压茶果，旁边一盆绿色的艾草面团、一座八层高的茶果蒸笼、三只晾茶果的竹匾，左墙两条长凳；
//   鸡蛋仔：一道红色的外卖窗，窗后两台鸡蛋仔炉、一锅咖喱鱼蛋，五个人在窗口等，没有座位，两张高脚站桌。
// 为什么都挂在 eatery 下面、只加变体：店员还是“店老板、服务员”，背景声还是人声，行当表不变，全城的店员不会跟着换人（spec-match 3.0 最后一段）。
// 屋里不放带字的东西：餐牌只是色块。纯数据，只引 roomKit。规矩由 app/streetSnacks.test.ts 查，接线以后 venues.test.ts 也查。
import { P, Rm, at, benchSeat, bx, cy, el, fridge, round, sp, stool, table, wheel, type Hold, type Part } from '../roomKit';

export type Snack = 'breakfast' | 'offal' | 'ciba' | 'fishball' | 'aici' | 'waffle';
export const SNACK_KINDS: readonly Snack[] = ['breakfast', 'offal', 'ciba', 'fishball', 'aici', 'waffle'];
/** 几样吃的的颜色（测试按颜色认：油条、包子、萝卜、糯米团、鱼浆、鱼丸、艾草团、茶果、鸡蛋仔、咖喱） */
export const FOOD = { youtiao: '#d9a03c', bun: '#f6f1e4', radish: '#f3efe2', offal: '#7a3b1c', broth: '#6d3518', rice: '#f4f1e6', peanut: '#c99a5b', sesame: '#2b2622',
  paste: '#e9ece8', ball: '#f7f5ee', fish: '#9fb0bb', dough: '#5f8f3a', cake: '#4f7f30', bubble: '#e8b04a', curry: '#e39a2c' } as const;
const STEEL = '#c3c8ce', STEEL2 = '#aeb4bb', TOP = '#e9edf0', FIRE = '#ff6d2e', SKEWER = '#d9c08a', STEAM = '#f2f5f7', STEAM2 = '#eef2f5';
/* 坐标、朝向取到厘米和千分之一弧度：人和椅子的位置是算出来的，不留 0.15000000000000002 这种尾巴 */
const r2 = (n: number): number => Math.round(n * 100) / 100;
/** 站在 (x, z) 的人面朝 (tx, tz) 要转多少（ry） */
const toward = (x: number, z: number, tx: number, tz: number): number => Math.round(Math.atan2(tx - x, tz - z) * 1000) / 1000;

// ── 共同的底子 ──

/** 灶台中心的 z：贴着后墙（台面 0.66 深，前沿在 z = -2.82） */
export const STOVE_Z = -3.15;
/** 每一种的墙色、地色、灯色，餐牌的颜色和位置，灶台的位置和长短 */
export const SHELL: Record<Snack, { wall: string; floor: string; tint: string; board: string; strips: readonly string[]; menuX: number; stoveX: number; stoveLen: number }> = {
  breakfast: { wall: '#f3eee4', floor: '#aaa49b', tint: '#fff6e2', board: '#b71c1c', strips: ['#fff3e0', '#ffd54f', '#ffffff', '#ffe0b2'], menuX: 0.2, stoveX: 0.2, stoveLen: 3.0 },
  offal: { wall: '#efe3cf', floor: '#8f7f6c', tint: '#ffe8c8', board: '#3e2723', strips: ['#ffcc80', '#ffffff', '#ffab91', '#fff59d'], menuX: -0.6, stoveX: -0.6, stoveLen: 3.6 },
  ciba: { wall: '#ece4d2', floor: '#9b8b72', tint: '#fff0d6', board: '#5d4037', strips: ['#f4e3c1', '#ffffff', '#d7b77a', '#f4e3c1'], menuX: -2.4, stoveX: -2.4, stoveLen: 3.0 },
  fishball: { wall: '#e8f0f2', floor: '#a4adb0', tint: '#f2f8ff', board: '#0d47a1', strips: ['#ffffff', '#bbdefb', '#fff9c4', '#e3f2fd'], menuX: 1.6, stoveX: 1.6, stoveLen: 3.2 },
  aici: { wall: '#eef0e2', floor: '#a39478', tint: '#fbffe8', board: '#33691e', strips: ['#f1f8e9', '#dcedc8', '#ffffff', '#c5e1a5'], menuX: -2.0, stoveX: -2.0, stoveLen: 2.8 },
  waffle: { wall: '#f6eadb', floor: '#b0948a', tint: '#fff1dc', board: '#1a1a1a', strips: ['#ffeb3b', '#ff5252', '#ffffff', '#ffb74d'], menuX: 1.0, stoveX: 1.0, stoveLen: 3.4 },
};
/** 一个炉头：发亮的火圈上坐一口锅，锅里一层汤面。在灶台自己的坐标里（台面高 0.89）。锅的半径最大 0.28：火圈比锅大 0.04，再大就伸出了 0.66 深的台面 */
const burner = (x: number, z: number, r: number, h: number, pot: string, soup: string): Part[] => [cy(x, 0.89, z, r + 0.04, 0.03, FIRE, { glow: true }), cy(x, 0.92, z, r, h, pot), cy(x, 0.92 + h, z, r - 0.02, 0.012, soup)];
/** 长灶台（自己的坐标里长 len、深 0.6、高 0.85，正面朝 +z）：不锈钢台身、前面一块面板、台面；top 是这一种自己放在台面上的东西。占地 x ±(len/2 + 0.03)、z ±0.33 */
const stove = (len: number, top: Part[]): Part[] => [bx(0, 0, 0, len, 0.85, 0.6, STEEL), bx(0, 0.1, 0.303, r2(len - 0.12), 0.6, 0.006, STEEL2), bx(0, 0.85, 0, r2(len + 0.06), 0.04, 0.66, TOP), ...top];
/** 各家灶台上的东西（灶台自己的坐标） */
const STOVE_TOP: Record<Snack, () => Part[]> = {
  /* 早餐：一大锅热豆浆、一块煎蛋的铁板（三只荷包蛋） */
  breakfast: () => [...burner(-0.8, 0, 0.28, 0.4, STEEL2, '#f3ead2'), bx(0.6, 0.89, 0, 0.9, 0.03, 0.45, '#2b2f36'), ...[0.35, 0.6, 0.85].flatMap((x) => [cy(x, 0.92, 0.02, 0.08, 0.01, '#fafafa'), sp(x, 0.94, 0.02, 0.03, '#ffb300')])],
  /* 牛杂：一锅熬着的老汤，一盘切好的萝卜块，一把斜搭着的长柄勺 */
  offal: () => [...burner(-1.0, 0, 0.28, 0.45, '#8a9099', FOOD.broth), bx(0.7, 0.89, 0, 0.6, 0.05, 0.4, STEEL2), ...[0.55, 0.7, 0.85].map((x) => el(x, 0.97, 0.02, 0.06, 0.04, 0.06, FOOD.radish)), cy(-0.6, 1.2, 0.1, 0.015, 0.5, '#6b7078', { rz: 0.6 })],
  /* 糍粑：一锅熬着的红糖浆，一盘滚好的糍粑 */
  ciba: () => [...burner(-0.6, 0, 0.28, 0.12, '#3a3d45', '#8d4a1a'), bx(0.7, 0.89, 0, 0.5, 0.04, 0.35, '#d7b77a'), ...[0.55, 0.7, 0.85].map((x, k) => el(x, 0.96, 0, 0.06, 0.035, 0.05, k % 2 ? FOOD.peanut : FOOD.rice))],
  /* 鱼丸：两口汤锅，一摞碗 */
  fishball: () => [...burner(-0.8, 0, 0.26, 0.3, STEEL2, '#e8efe8'), ...burner(0.4, 0, 0.26, 0.3, STEEL2, '#efe4c8'), cy(1.2, 0.89, 0, 0.12, 0.2, '#ffffff')],
  /* 艾糍：一口大铁锅（蒸茶果的水），一把烧水壶 */
  aici: () => [...burner(-0.5, 0, 0.28, 0.14, '#3a3d45', '#cfd8dc'), cy(0.7, 0.89, 0, 0.14, 0.25, '#b0b6bd'), cy(0.7, 1.14, 0, 0.05, 0.05, '#3a3d45'), cy(0.86, 1.0, 0, 0.02, 0.16, '#b0b6bd', { rz: -0.9 })],
  /* 鸡蛋仔：一桶调好的面浆、一摞纸杯、一盘做好的鸡蛋仔 */
  waffle: () => [cy(-1.0, 0.89, 0, 0.2, 0.3, '#fafafa'), cy(-1.0, 1.19, 0, 0.18, 0.012, '#f6e7b0'), cy(-0.5, 0.89, 0, 0.05, 0.22, '#f4f4f1'), bx(0.8, 0.89, 0, 0.6, 0.03, 0.4, '#cfd3d8'),
    ...[0.62, 0.8, 0.98].map((x) => el(x, 0.95, 0, 0.08, 0.03, 0.12, FOOD.bubble))],
};

/**
 * 小吃档的底子：一间 10 × 7 × 3.4 的窄铺（门在右墙 z = 1.5），自己排背景人；后墙一块餐牌（四条亮着的色条，不写字），墙根一条长灶台。
 * 各家的颜色、餐牌和灶台的位置不一样，灶台上摆的东西不一样；别的家具和人由各家自己摆。
 */
export function snackStall(kind: Snack): Rm {
  const s = SHELL[kind], r = new Rm(10, 7, 3.4); r.own = true; r.wall = s.wall; r.floor = s.floor; r.light = { amb: 1.15, point: 8, tint: s.tint };
  r.back('menu sign', s.menuX, 2.55, 3.2, 0.7, s.board);
  s.strips.forEach((c, i) => r.back('menu sign lettering', r2(s.menuX - 1.2 + i * 0.8), 2.55, 0.62, 0.42, c, { glow: true }, 0.09));
  r.put('stove counter', stove(s.stoveLen, STOVE_TOP[kind]()), s.stoveX, STOVE_Z);
  return r;
}

// ── 早餐 · 豆浆油条（老街区） ──

/** 油条锅：砖砌的灶身上坐一口大油锅，油面上漂着三根油条、斜着一双长筷子；右边一排沥油架（铁丝托盘），上面躺着五根炸好的。占地 x -0.56…1.32、z ±0.56 */
const youtiaoWok = (): Part[] => [cy(0, 0, 0, 0.5, 0.7, '#8d5a3b'), cy(0, 0.7, 0, 0.56, 0.16, '#3a3d45'), cy(0, 0.84, 0, 0.5, 0.012, '#e0a83a'),
  el(-0.15, 0.87, 0.1, 0.24, 0.035, 0.05, FOOD.youtiao), el(0.12, 0.87, -0.12, 0.22, 0.035, 0.05, FOOD.youtiao), el(0.05, 0.87, 0.24, 0.2, 0.035, 0.05, FOOD.youtiao), bx(0.2, 0.95, -0.15, 0.02, 0.02, 0.6, '#8a6442', { rx: -0.5 }),
  ...[[0.66, -0.2], [0.66, 0.2], [1.28, -0.2], [1.28, 0.2]].map(([x, z]) => cy(x, 0, z, 0.018, 0.86, '#8a9099')), bx(0.97, 0.86, 0, 0.7, 0.025, 0.5, '#cfd3d8'),
  ...[-0.16, -0.08, 0, 0.08, 0.16].map((z) => el(0.97, 0.915, z, 0.28, 0.03, 0.035, FOOD.youtiao))];
/** 包子蒸笼：铁锅座上摞五层竹蒸笼，盖子上冒着白汽。占地 ±0.38 */
const bunSteamer = (): Part[] => [cy(0, 0, 0, 0.38, 0.6, '#8a9099'), ...[0, 1, 2, 3, 4].map((i) => cy(0, r2(0.6 + i * 0.15), 0, 0.36, 0.14, i % 2 ? '#c9a36b' : '#d7b77a')), cy(0, 1.35, 0, 0.33, 0.06, '#b8935a'), sp(0, 1.45, 0, 0.05, '#8a6442'),
  sp(0.05, 1.7, 0.02, 0.16, STEAM), sp(-0.08, 1.95, -0.03, 0.12, STEAM2)];
/** 豆浆桶：矮铁架上一只保温桶（不锈钢、一圈红箍），盖子、前面一个出浆的龙头和接水盘。占地 x ±0.32、z -0.32…0.36 */
const soyBucket = (): Part[] => [cy(0, 0, 0, 0.32, 0.28, '#6b7078'), cy(0, 0.28, 0, 0.3, 0.72, '#dfe3e8'), cy(0, 0.62, 0, 0.305, 0.1, '#c62828'), cy(0, 1.0, 0, 0.31, 0.04, '#b0b6bd'), cy(0, 1.04, 0, 0.05, 0.05, '#3a3d45'),
  bx(0, 0.42, 0.31, 0.06, 0.05, 0.1, '#6b7078'), cy(0, 0.3, 0.3, 0.06, 0.02, '#b0b6bd')];
/** 取餐台：一截白柜台（前面一块绿面板），台面上一只亮着灯的小玻璃柜、一盘白白的包子、一块收款码牌。正面朝 +z，店员站在 -z 那一边。占地 ±0.84、±0.34 */
const pickupCounter = (): Part[] => [bx(0, 0, 0, 1.6, 1.0, 0.6, '#f4f4f1'), bx(0, 0.2, 0.303, 1.5, 0.5, 0.006, '#2e7d32'), bx(0, 1.0, 0, 1.68, 0.04, 0.68, TOP),
  bx(-0.38, 1.04, -0.05, 0.8, 0.34, 0.44, '#fff3d6', { glow: true }), bx(0.32, 1.04, 0.05, 0.46, 0.02, 0.36, '#cfd3d8'), ...[[0.2, -0.04], [0.44, -0.04], [0.2, 0.14], [0.44, 0.14]].map(([x, z]) => sp(x, 1.11, z, 0.065, FOOD.bun)),
  bx(0.68, 1.04, -0.2, 0.14, 0.2, 0.02, '#f4f4f1'), bx(0.68, 1.1, -0.187, 0.09, 0.09, 0.006, '#22252b')];
/** 折叠桌（1.0 × 0.6）：交叉的铁腿，桌上两碗豆浆、一碟包子；两边各两张塑料凳。占地 x ±0.5、z ±0.73；凳子在 (±0.27, ±0.55) */
export const FOLD_SEAT: readonly [number, number][] = [[-0.27, -0.55], [0.27, -0.55], [-0.27, 0.55], [0.27, 0.55]];
const foldTable = (stoolC: string): Part[] => [bx(0, 0.68, 0, 1.0, 0.04, 0.6, '#f4f1ea'), ...[-0.42, 0.42].flatMap((x) => [bx(x, 0, 0, 0.03, 0.75, 0.03, '#8a9099', { rx: 0.5 }), bx(x, 0, 0, 0.03, 0.75, 0.03, '#8a9099', { rx: -0.5 })]),
  ...[-0.2, 0.2].flatMap((x) => [cy(x, 0.72, -0.12, 0.08, 0.06, '#ffffff'), cy(x, 0.78, -0.12, 0.07, 0.01, '#f3ead2')]), cy(0, 0.72, 0.13, 0.12, 0.02, '#ffffff'), sp(-0.04, 0.78, 0.13, 0.05, FOOD.bun), sp(0.05, 0.78, 0.12, 0.05, FOOD.bun),
  ...FOLD_SEAT.flatMap(([x, z]) => at(stool(stoolC), x, z))];
/** 三张折叠桌的中心 */
export const FOLD_TABLES: readonly [number, number][] = [[-3.5, 1.2], [-1.6, 1.2], [0.3, 1.2]];

/** 早餐 · 豆浆油条（老街区）：门里一口大油锅在炸油条，后墙豆浆桶、包子蒸笼，取餐台前排着赶着上班的人，三张折叠桌上坐着吃的 */
export function breakfastStall(): Rm {
  const r = snackStall('breakfast');
  r.put('bun steamer', bunSteamer(), -4.25, -2.95).put('dough fritter wok', youtiaoWok(), -3.7, -0.9);
  r.put('soy milk bucket', soyBucket(), 2.2, -3.1).put('soy milk bucket', soyBucket(), 2.9, -3.1).put('drink cooler', fridge(), 4.3, r.B + 0.33).put('pickup counter', pickupCounter(), 2.6, -1.6);
  FOLD_TABLES.forEach(([x, z], k) => r.put('folding table', foldTable(k % 2 ? '#1e88e5' : '#e53935'), x, z));
  const seat = (k: number, s: number): [number, number, number] => [r2(FOLD_TABLES[k][0] + FOLD_SEAT[s][0]), r2(FOLD_TABLES[k][1] + FOLD_SEAT[s][1]), FOLD_SEAT[s][1] < 0 ? 0 : P];
  /* 上班的两位：店老板在油锅后面炸油条（面朝街）；服务员在取餐台后面递豆浆 */
  r.who(-3.7, -1.8, { staff: true, ry: 0, a: 'Clapping', wear: 6 }).who(2.6, -2.35, { staff: true, ry: 0, hold: 'cup', wear: 6 });
  /* 客人：取餐台前排着四个拎袋子的上班族，一位坐在中间那张折叠桌上吃 */
  r.who(2.6, -0.95, { ry: P, hold: 'bag' }).who(2.6, -0.4, { ry: P, hold: 'bag' }).who(2.7, 0.15, { ry: P, hold: 'bag' }).who(2.6, 0.7, { ry: P, hold: 'bag' }).sit(...seat(1, 0));
  /* 背景人：折叠桌坐了一半；一个拎着早餐从店里往外走 */
  for (const [k, s] of [[0, 0], [0, 3], [1, 3], [2, 0], [2, 1], [2, 2]]) r.exs(...seat(k, s));
  r.ex(-1.8, -0.05, { walk: [1.4, -0.05], hold: 'bag' });
  return r;
}

// ── 牛杂 · 萝卜（黑溪先锋村） ──

/** 牛杂大锅的竹签插几根 */
export const OFFAL_SKEWERS = 18;
/**
 * 牛杂大锅：铁架子上一口特大的锅（直径一米四多），底下一圈发亮的火；锅里深褐色的汤、一块块牛杂和白萝卜；锅沿一圈插满了竹签（往外斜）。占地约 ±0.78
 */
function offalPot(): Part[] {
  const out: Part[] = [cy(0, 0, 0, 0.6, 0.5, '#3a3d45'), cy(0, 0.5, 0, 0.66, 0.03, FIRE, { glow: true }), cy(0, 0.53, 0, 0.72, 0.45, '#9aa0a8'), cy(0, 0.98, 0, 0.68, 0.012, FOOD.broth)];
  for (const [x, z] of [[-0.3, -0.2], [0.1, -0.35], [0.35, 0.05], [-0.1, 0.3], [-0.42, 0.18], [0.25, 0.38]]) out.push(el(x, 1.0, z, 0.09, 0.04, 0.07, FOOD.offal));
  for (const [x, z] of [[0, 0], [-0.2, 0.42], [0.45, -0.25], [-0.45, -0.3]]) out.push(el(x, 1.0, z, 0.08, 0.05, 0.08, FOOD.radish));
  for (let k = 0; k < OFFAL_SKEWERS; k++) { const a = (k * 2 * P) / OFFAL_SKEWERS, c = Math.cos(a), s = Math.sin(a);
    out.push(cy(r2(0.7 * c), 0.9, r2(0.7 * s), 0.008, 0.4, SKEWER, { rz: r2(-0.3 * c), rx: r2(0.3 * s) })); }
  return out;
}
/** 剪刀砧板：不锈钢小台（0.9 × 0.55），台面上一块圆砧板、一把大剪刀（两片刀身交叉）、两摞纸杯。占地 ±0.47、±0.3 */
const shearBoard = (): Part[] => [bx(0, 0, 0, 0.9, 0.82, 0.55, STEEL), bx(0, 0.82, 0, 0.94, 0.04, 0.59, TOP), cy(-0.12, 0.86, 0, 0.22, 0.05, '#c49a6c'),
  bx(-0.1, 0.91, 0.02, 0.03, 0.01, 0.3, '#6b7078', { ry: 0.5 }), bx(-0.1, 0.92, 0.02, 0.03, 0.01, 0.3, '#6b7078', { ry: -0.5 }), cy(0.3, 0.86, -0.1, 0.05, 0.2, '#f4f4f1'), cy(0.3, 0.86, 0.14, 0.05, 0.14, '#f4f4f1')];
/** 萝卜筐：竹筐里堆着一根根白萝卜（长椭球），两根露出绿缨。占地 ±0.34 */
const radishBasket = (): Part[] => [cy(0, 0, 0, 0.33, 0.38, '#a87b47'), cy(0, 0.38, 0, 0.34, 0.03, '#7a5230'), el(-0.1, 0.46, 0, 0.09, 0.08, 0.24, FOOD.radish), el(0.12, 0.46, 0.05, 0.08, 0.08, 0.22, FOOD.radish),
  el(0, 0.53, -0.12, 0.22, 0.08, 0.08, FOOD.radish), el(0.05, 0.57, 0.1, 0.2, 0.07, 0.07, FOOD.radish), sp(-0.1, 0.5, -0.25, 0.05, '#7cb342'), sp(0.22, 0.57, 0.1, 0.05, '#7cb342')];
/** 靠墙的窄台：一条 0.3 深的木板（1.04 高）架在几根铁腿上，上面零零星星放着纸杯、一盒纸巾。长 len，顺着 z 摆。占地 x ±0.15 */
function ledge(len: number): Part[] {
  const out: Part[] = [bx(0, 1.0, 0, 0.3, 0.04, len, '#8d6e63')], n = Math.max(2, Math.round(len / 1.2) + 1);
  for (let i = 0; i < n; i++) out.push(bx(-0.1, 0, r2(-len / 2 + 0.1 + (i * (len - 0.2)) / (n - 1)), 0.04, 1.0, 0.04, '#5d6168'));
  for (const z of [-1.7, -0.3, 1.0, 2.0]) out.push(cy(0.03, 1.04, z, 0.04, 0.1, '#f4f4f1'));
  out.push(bx(0, 1.04, 0.4, 0.16, 0.08, 0.12, '#e57373'));
  return out;
}
/** 牛杂大锅的中心 */
export const OFFAL_POT: readonly [number, number] = [0, -1.0];

/** 牛杂 · 萝卜（黑溪先锋村）：一口特大的牛杂锅当中摆着，老板拿剪刀一块块剪进纸杯；没有桌子，人都端着杯站着吃，左墙一条窄台 */
export function offalStall(): Rm {
  const r = snackStall('offal'), [PX, PZ] = OFFAL_POT;
  r.put('beef offal pot', offalPot(), PX, PZ).put('scissors and cutting board', shearBoard(), 1.6, -1.9).put('daikon basket', radishBasket(), -1.5, -1.9);
  r.put('narrow ledge', ledge(5.0), -4.84, 0.3).put('drink cooler', fridge(), 4.3, r.B + 0.33);
  /* 上班的两位：店老板在锅后面剪牛杂（面朝街）；服务员在砧板后面装杯 */
  r.who(PX, -2.2, { staff: true, ry: 0, a: 'Clapping', wear: 7, hat: 'cap:#c62828' }).who(1.6, -2.55, { staff: true, ry: 0, hold: 'cup', wear: 7 });
  /* 客人：锅前两个（一个端着杯、一个扫码），砧板前一个等着装杯，窄台前两个 */
  r.who(-0.95, 0.2, { ry: toward(-0.95, 0.2, PX, PZ), hold: 'cup' }).who(0.95, 0.2, { ry: toward(0.95, 0.2, PX, PZ), hold: 'phone' }).who(1.6, -1.2, { ry: P, hold: 'cup' });
  r.who(-4.39, -0.9, { ry: -P / 2, hold: 'cup' }).who(-4.39, 0.5, { ry: -P / 2, hold: 'cup' });
  /* 背景人：窄台前站满一排端着杯吃的；一个端着杯从锅那边走到窄台去 */
  for (const z of [-1.6, -0.2, 1.2, 1.9]) r.ex(-4.39, z, { ry: -P / 2, hold: 'cup' });
  r.ex(-1.2, 1.0, { walk: [-3.7, 1.0], hold: 'cup' });
  return r;
}

// ── 客家糍粑（于人村） ──

/** 糍粑蒸笼：灶座上一只木饭甑（高高的木桶，两道铁箍），竹盖，冒白汽。占地 ±0.42 */
const riceSteamer = (): Part[] => [cy(0, 0, 0, 0.42, 0.55, '#6b7078'), cy(0, 0.55, 0, 0.36, 0.75, '#b07a45'), cy(0, 0.7, 0, 0.365, 0.05, '#3a3d45'), cy(0, 1.15, 0, 0.365, 0.05, '#3a3d45'), cy(0, 1.3, 0, 0.38, 0.05, '#c9a36b'),
  sp(0, 1.55, 0, 0.17, STEAM), sp(0.1, 1.8, 0.05, 0.13, STEAM2)];
/** 石臼：一块凿空的大石头（灰色、上沿粗一圈），臼里一团白白的糯米团。占地 ±0.5 */
const mortar = (): Part[] => [cy(0, 0, 0, 0.46, 0.5, '#9e9a92'), cy(0, 0.5, 0, 0.5, 0.1, '#8f8b84'), cy(0, 0.6, 0, 0.36, 0.012, '#5f5b55'), el(0, 0.63, 0, 0.3, 0.08, 0.28, FOOD.rice)];
/** 木槌（会动的那一件，自己的坐标）：横着的木槌头，柄朝 -z 伸向抡槌的师傅 */
const mallet = (r: number, len: number): Part[] => [wheel(0, 0, 0, r, r2(r * 2.8), '#8d6e63'), bx(0, -0.025, r2(-len / 2 - 0.05), 0.05, 0.05, len, '#a1887f')];
/** 花生芝麻盆：一张木案，两只大陶盆（一盆花生碎、一盆黑芝麻），中间一碟滚好的糍粑。占地 ±0.6、±0.3 */
const powderTable = (): Part[] => [...table(1.2, 0.6, 0.78, '#a1887f', '#6d4c41'), cy(-0.32, 0.78, 0, 0.22, 0.12, '#b5714a'), cy(-0.32, 0.9, 0, 0.2, 0.012, FOOD.peanut), cy(0.32, 0.78, 0, 0.22, 0.12, '#b5714a'),
  cy(0.32, 0.9, 0, 0.2, 0.012, FOOD.sesame), cy(0, 0.78, 0.17, 0.1, 0.02, '#ffffff'), el(-0.03, 0.83, 0.17, 0.05, 0.03, 0.04, FOOD.peanut), el(0.04, 0.83, 0.15, 0.05, 0.03, 0.04, FOOD.sesame)];
/** 矮方桌（0.7 见方、0.62 高）：桌上一碟糍粑、两杯茶；四张小竹凳在四边 0.52。占地 ±0.67 */
export const LOW_SEAT = 0.52;
const lowTable = (): Part[] => [...table(0.7, 0.7, 0.62, '#a1887f', '#6d4c41'), cy(0, 0.62, 0, 0.12, 0.02, '#ffffff'), el(-0.04, 0.67, 0, 0.05, 0.03, 0.04, FOOD.peanut), el(0.05, 0.67, 0.02, 0.05, 0.03, 0.04, FOOD.rice),
  cy(-0.22, 0.62, -0.2, 0.04, 0.07, '#c9a36b'), cy(0.22, 0.62, 0.2, 0.04, 0.07, '#c9a36b'), ...[[0, -LOW_SEAT], [0, LOW_SEAT], [-LOW_SEAT, 0], [LOW_SEAT, 0]].flatMap(([x, z]) => at([cy(0, 0, 0, 0.15, 0.32, '#c9a36b')], x, z))];
/** 石臼和两张矮方桌的中心 */
export const MORTAR: readonly [number, number] = [0, -0.6];
export const LOW_TABLES: readonly [number, number][] = [[-3.6, 0.0], [-1.7, 1.5]];

/** 客家糍粑（于人村）：师傅抡着木槌捶石臼里的糯米团，游客围着看、拍；伙计在花生芝麻盆里滚糍粑；两张矮方桌、一条长凳 */
export function cibaStall(): Rm {
  const r = snackStall('ciba'), [MX, MZ] = MORTAR;
  r.put('rice cake steamer', riceSteamer(), 0.5, -3.0).put('stone mortar', mortar(), MX, MZ).put('peanut sesame basin', powderTable(), 2.2, -1.6).put('bench', benchSeat(1.6, '#8d6e63'), 3.65, -3.15);
  LOW_TABLES.forEach(([x, z]) => r.put('small table', lowTable(), x, z));
  /* 木槌：举过头顶再砸下去，槌头落在糯米团上面一点 */
  r.move(mallet(0.12, 0.7), [MX, 1.55, MZ], [MX, 0.8, MZ], 1.2, { mode: 'swing' });
  const seat = (k: number, dx: number, dz: number, ry: number): [number, number, number] => [r2(LOW_TABLES[k][0] + dx * LOW_SEAT), r2(LOW_TABLES[k][1] + dz * LOW_SEAT), ry];
  /* 上班的两位：师傅（店老板）在石臼后面抡槌；伙计在花生芝麻盆后面滚糍粑 */
  r.who(MX, -1.5, { staff: true, ry: 0, a: 'Clapping', wear: 6 }).who(2.2, -2.35, { staff: true, ry: 0, a: 'Clapping', wear: 6 });
  /* 客人：四个游客围着石臼看（两个举着手机拍），一位坐在矮方桌上吃 */
  for (const [x, z, hold] of [[-0.95, -0.3, 'phone'], [0.95, -0.3, 'phone'], [-0.5, 0.45, undefined], [0.5, 0.45, 'bag']] as [number, number, Hold | undefined][])
    r.who(x, z, { ry: toward(x, z, MX, MZ), ...(hold ? { hold } : {}) });
  r.sit(...seat(0, 0, -1, 0));
  /* 背景人：矮方桌坐了大半，长凳上两个歇脚的，一个游客拿着手机从中间走过去 */
  r.exs(...seat(0, 0, 1, P)).exs(...seat(0, -1, 0, P / 2)).exs(...seat(1, 0, -1, 0)).exs(...seat(1, 1, 0, -P / 2)).exs(...seat(1, -1, 0, P / 2));
  r.exs(3.3, -3.1, 0).exs(4.1, -3.1, 0).ex(0.6, 1.3, { walk: [2.8, 1.3], hold: 'phone' });
  return r;
}

// ── 手打鱼丸（于人村） ──

/** 打鱼浆台：一张厚木案（1.6 × 0.8），案上一只大钢盆，盆里白白的鱼浆；旁边一块砧板、一把刮鱼的刀、一碗盐水。占地 ±0.8、±0.4；钢盆在 x -0.2 */
const pasteTable = (): Part[] => [...table(1.6, 0.8, 0.8, '#8d6e63', '#5d4037'), cy(-0.2, 0.8, 0, 0.4, 0.24, STEEL), cy(-0.2, 1.04, 0, 0.37, 0.012, FOOD.paste), el(-0.25, 1.06, 0.05, 0.2, 0.05, 0.16, FOOD.paste),
  bx(0.5, 0.8, -0.05, 0.4, 0.04, 0.5, '#e8dcc6'), bx(0.48, 0.84, -0.05, 0.05, 0.01, 0.26, '#9aa3ab'), cy(0.55, 0.8, 0.28, 0.08, 0.08, '#ffffff')];
/** 鱼丸锅：铁架子上一口锅，底下一圈火；水面上浮着八颗白鱼丸，锅边斜着一把漏勺。占地 ±0.39 */
export const BALLS = 8;
const ballPot = (): Part[] => [cy(0, 0, 0, 0.36, 0.6, '#3a3d45'), cy(0, 0.6, 0, 0.39, 0.03, FIRE, { glow: true }), cy(0, 0.63, 0, 0.36, 0.3, '#9aa0a8'), cy(0, 0.93, 0, 0.33, 0.012, '#dfe9ea'),
  ...Array.from({ length: BALLS }, (_, k) => { const a = (k * 2 * P) / BALLS; return sp(r2(0.2 * Math.cos(a)), 0.96, r2(0.2 * Math.sin(a)), 0.05, FOOD.ball); }), cy(0.22, 0.95, -0.2, 0.012, 0.42, '#6b7078', { rz: -0.5 })];
/** 冰鲜鱼箱：两只白泡沫箱，一只开着（碎冰上躺着四条鱼），一只盖着盖子。占地 ±0.85、±0.27 */
const fishBox = (): Part[] => [bx(-0.43, 0, 0, 0.8, 0.42, 0.5, '#f4f6f8'), bx(-0.43, 0.42, 0, 0.72, 0.012, 0.42, '#e3f2fd'), ...[[-0.62, -0.1], [-0.3, -0.1], [-0.6, 0.1], [-0.28, 0.1]].map(([x, z]) => el(x, 0.46, z, 0.15, 0.035, 0.05, FOOD.fish)),
  bx(0.43, 0, 0, 0.8, 0.42, 0.5, '#f4f6f8'), bx(0.43, 0.42, 0, 0.84, 0.04, 0.54, '#e8ecef')];
/** 小圆桌：一碗鱼丸汤、一筒筷子；三张塑料凳在左、右、前（离桌心 0.55）。占地 x ±0.73、z -0.42…0.73 */
export const RT_SEAT = 0.55;
const roundTable = (): Part[] => [...round(0.42, 0.72, '#f1e6d0'), cy(0, 0.72, 0.05, 0.12, 0.07, '#ffffff'), cy(0, 0.79, 0.05, 0.1, 0.01, '#f3ead2'), sp(-0.03, 0.8, 0.04, 0.035, FOOD.ball), sp(0.04, 0.8, 0.08, 0.035, FOOD.ball),
  cy(-0.2, 0.72, -0.15, 0.04, 0.14, '#8d6e63'), ...[[-RT_SEAT, 0], [RT_SEAT, 0], [0, RT_SEAT]].flatMap(([x, z]) => at(stool('#1e88e5'), x, z))];
/** 打鱼浆台、鱼丸锅、两张小圆桌的中心 */
export const PASTE: readonly [number, number] = [-2.4, -1.5];
export const BALL_POT: readonly [number, number] = [-0.9, -1.5];
export const ROUND_TABLES: readonly [number, number][] = [[2.2, -0.2], [2.2, 1.8]];

/** 手打鱼丸（于人村）：师傅抡着木槌在钢盆里打鱼浆，伙计在锅边捞鱼丸；冰鲜鱼箱、两张小圆桌、两张等打包的塑料凳 */
export function fishballStall(): Rm {
  const r = snackStall('fishball'), [AX, AZ] = PASTE, [BX, BZ] = BALL_POT;
  r.put('iced fish box', fishBox(), -3.9, -3.15).put('fish paste table', pasteTable(), AX, AZ).put('fish ball pot', ballPot(), BX, BZ);
  ROUND_TABLES.forEach(([x, z]) => r.put('small table', roundTable(), x, z));
  r.put('plastic stool', stool('#e53935'), 4.45, -1.4).put('plastic stool', stool('#e53935'), 4.45, -0.85);
  /* 木槌：在钢盆上方一下一下地打（钢盆在案子中心往左 0.2） */
  r.move(mallet(0.07, 0.55), [AX - 0.2, 1.5, AZ], [AX - 0.2, 1.14, AZ], 0.8, { mode: 'swing' });
  const seat = (k: number, dx: number, dz: number, ry: number): [number, number, number] => [r2(ROUND_TABLES[k][0] + dx * RT_SEAT), r2(ROUND_TABLES[k][1] + dz * RT_SEAT), ry];
  /* 上班的两位：师傅（店老板）在打鱼浆台后面打浆；伙计在鱼丸锅后面捞 */
  r.who(AX - 0.2, -2.25, { staff: true, ry: 0, a: 'Clapping', wear: 6, hat: 'cap:#1565c0' }).who(BX, -2.3, { staff: true, ry: 0, hold: 'cup', wear: 6 });
  /* 客人：锅前扫码点一碗的，案子前看师傅打浆的两个，一位坐在小圆桌上吃 */
  r.who(BX, -0.75, { ry: P, hold: 'phone' }).who(AX, -0.7, { ry: P, hold: 'phone' }).who(-1.6, -0.45, { ry: toward(-1.6, -0.45, AX - 0.2, AZ) }).sit(...seat(0, -1, 0, P / 2));
  /* 背景人：两张小圆桌坐了五位，塑料凳上一个等打包的，一个端着碗从锅边走到桌子那边 */
  r.exs(...seat(0, 1, 0, -P / 2)).exs(...seat(0, 0, 1, P)).exs(...seat(1, -1, 0, P / 2)).exs(...seat(1, 1, 0, -P / 2)).exs(...seat(1, 0, 1, P));
  r.exs(4.45, -1.4, -P / 2, { hold: 'bag' }).ex(0.4, -0.6, { walk: [0.4, 2.0], hold: 'cup', wear: 6 });
  return r;
}

// ── 艾糍 · 茶果（于人村） ──

/** 茶果蒸笼的层数 */
export const STEAMER_LAYERS = 8;
/** 茶果蒸笼：灶座上摞着八层竹蒸笼，比人还高，顶上竹盖、冒着白汽。占地 ±0.44 */
const tallSteamer = (): Part[] => [cy(0, 0, 0, 0.44, 0.5, '#6b7078'), cy(0, 0.5, 0, 0.42, 0.03, FIRE, { glow: true }),
  ...Array.from({ length: STEAMER_LAYERS }, (_, i) => cy(0, r2(0.53 + i * 0.15), 0, 0.4, 0.14, i % 2 ? '#c9a36b' : '#d7b77a')), cy(0, 1.73, 0, 0.36, 0.08, '#b8935a'), sp(0, 1.86, 0, 0.06, '#8a6442'),
  sp(0.08, 2.1, 0, 0.2, STEAM), sp(-0.1, 2.4, 0.05, 0.15, STEAM2)];
/** 模具案板：长木案（1.6 × 0.7），案上三块深色木模具（压出来的圆印）、几团绿艾草团和白米团、一排压好的茶果。正面朝 +z。占地 ±0.8、±0.35 */
const mouldBoard = (): Part[] => [...table(1.6, 0.7, 0.8, '#c8a27a', '#6d4c41'), ...[-0.5, -0.1, 0.3].flatMap((x) => [bx(x, 0.8, -0.12, 0.3, 0.06, 0.18, '#5d4037'), cy(x, 0.86, -0.12, 0.06, 0.006, '#3e2723')]),
  ...[[0.62, -0.32], [0.62, -0.18], [0.62, -0.04]].map(([x, z], k) => sp(x, 0.85, z, 0.06, k === 1 ? FOOD.rice : FOOD.dough)),
  ...[-0.6, -0.4, -0.2, 0, 0.2, 0.4].map((x, k) => el(x, 0.83, 0.18, 0.07, 0.03, 0.06, k % 3 === 2 ? FOOD.rice : FOOD.cake))];
/** 艾草盆：矮木架上一只大瓦盆，盆里一大团揉好的绿色艾草面团，盆边搭一块湿布。占地 ±0.38 */
const doughBasin = (): Part[] => [cy(0, 0, 0, 0.3, 0.45, '#8d6e63'), cy(0, 0.45, 0, 0.38, 0.2, '#b5714a'), cy(0, 0.65, 0, 0.34, 0.012, '#6d4c41'), el(0, 0.68, 0, 0.27, 0.1, 0.25, FOOD.dough), el(0.1, 0.75, -0.05, 0.12, 0.06, 0.1, '#6aa043'),
  bx(0.3, 0.6, 0.1, 0.06, 0.08, 0.22, '#f4f4f1', { rz: 0.4 })];
/** 竹匾：一只圆竹匾（浅浅的大圆盘）搁在竹架上，上面晾着一圈刚出笼的茶果（绿的艾糍、白的米糍）。占地 ±0.42 */
const bambooTray = (): Part[] => [cy(0, 0, 0, 0.25, 0.03, '#a1887f'), cy(0, 0.03, 0, 0.05, 0.6, '#a1887f'), cy(0, 0.63, 0, 0.42, 0.04, '#d7b77a'),
  ...Array.from({ length: 7 }, (_, k) => { const a = (k * 2 * P) / 7; return el(r2(0.26 * Math.cos(a)), 0.7, r2(0.26 * Math.sin(a)), 0.07, 0.03, 0.06, k % 3 === 1 ? FOOD.rice : FOOD.cake); }), el(0, 0.7, 0, 0.07, 0.03, 0.06, FOOD.cake)];
/** 模具案板、艾草盆、三只竹匾的中心 */
export const MOULD: readonly [number, number] = [-0.6, -1.3];
export const BASIN: readonly [number, number] = [-2.3, -1.3];
export const TRAYS: readonly [number, number][] = [[2.5, -3.0], [3.5, -3.0], [3.0, -1.9]];

/** 艾糍 · 茶果（于人村）：阿婆在模具案板前一个个压茶果，伙计在揉艾草面团；八层高的茶果蒸笼冒着白汽，竹匾上晾着刚出笼的；左墙两条长凳坐着吃的游客 */
export function aiciStall(): Rm {
  const r = snackStall('aici'), [MX, MZ] = MOULD, [BX, BZ] = BASIN;
  r.put('tea cake steamer', tallSteamer(), 1.2, -3.0).put('mould board', mouldBoard(), MX, MZ).put('mugwort dough basin', doughBasin(), BX, BZ);
  TRAYS.forEach(([x, z]) => r.put('bamboo tray', bambooTray(), x, z));
  r.put('bench', benchSeat(1.8, '#a1887f'), -4.5, 0.0, P / 2).put('bench', benchSeat(1.8, '#a1887f'), -4.5, 2.1, P / 2);
  /* 上班的两位：阿婆（店老板）在模具案板后面压茶果；伙计在艾草盆后面揉面团 */
  r.who(MX, -2.05, { staff: true, ry: 0, a: 'Clapping' }).who(BX, -2.05, { staff: true, ry: 0, a: 'Clapping', wear: 3 });
  /* 客人：案板前扫码买的，竹匾前拍照的，蒸笼前等下一笼的，长凳上坐着吃的 */
  r.who(MX, -0.55, { ry: P, hold: 'phone' }).who(3.0, -1.1, { ry: P, hold: 'phone' }).who(2.0, -1.1, { ry: toward(2.0, -1.1, 1.2, -3.0), hold: 'bag' }).sit(-4.5, -0.5, P / 2, { hold: 'bag' });
  /* 背景人：长凳上又坐了三个，竹匾边一个探头看的，一个拎着袋子往外走 */
  r.exs(-4.5, 0.3, P / 2).exs(-4.5, 1.6, P / 2).exs(-4.5, 2.5, P / 2).ex(3.9, -1.9, { ry: -P / 2 }).ex(1.6, 0.4, { walk: [-2.4, 0.4], hold: 'bag' });
  return r;
}

// ── 雞蛋仔 魚蛋（奥特莱斯） ──

/** 一台鸡蛋仔炉上的小球（4 × 4） */
export const BUBBLES = 16;
/** 鸡蛋仔炉：不锈钢小架子上一台炉子，下面那块黑铁板上一粒粒金黄的小球（鸡蛋仔），上面那块铁板掀开着。占地约 x ±0.3、z -0.3…0.26 */
const waffleIron = (): Part[] => [bx(0, 0, 0, 0.56, 0.82, 0.48, STEEL), bx(0, 0.82, 0, 0.6, 0.04, 0.52, TOP), cy(0, 0.86, 0.02, 0.2, 0.03, FIRE, { glow: true }), bx(0, 0.89, 0.02, 0.44, 0.04, 0.36, '#2b2f36'),
  ...Array.from({ length: BUBBLES }, (_, k) => sp(r2(-0.15 + (k % 4) * 0.1), 0.94, r2(-0.13 + Math.floor(k / 4) * 0.1), 0.035, FOOD.bubble)), bx(0, 1.1, -0.2, 0.44, 0.04, 0.36, '#2b2f36', { rx: -1.1 }), cy(0.27, 0.88, 0.2, 0.015, 0.12, '#15171c', { rz: P / 2 })];
/** 咖喱鱼蛋锅：铁架上一口锅，锅里金黄的咖喱汁，五串竹签串着的鱼蛋插在里面。占地 ±0.32 */
const curryPot = (): Part[] => [cy(0, 0, 0, 0.3, 0.72, '#3a3d45'), cy(0, 0.72, 0, 0.32, 0.03, FIRE, { glow: true }), cy(0, 0.75, 0, 0.3, 0.26, STEEL), cy(0, 1.01, 0, 0.28, 0.012, FOOD.curry),
  ...[[-0.12, -0.08], [0.1, -0.1], [0, 0.1], [-0.15, 0.12], [0.15, 0.08]].flatMap(([x, z]) => [cy(x, 0.92, z, 0.008, 0.36, SKEWER), sp(x, 1.06, z, 0.04, FOOD.curry), sp(x, 1.14, z, 0.04, FOOD.curry)])];
/** 外卖窗：一截红柜台（4 米长，前面一条黄面板），台面上一摞纸袋、一排纸杯、一块收款码牌；两根黑柱子撑着一道横梁，梁上一条亮着的价目灯条。正面朝 +z。占地 ±2.04、±0.34 */
const takeawayWindow = (): Part[] => [bx(0, 0, 0, 4.0, 1.0, 0.6, '#c62828'), bx(0, 0.15, 0.303, 3.8, 0.6, 0.006, '#ffca28'), bx(0, 1.0, 0, 4.08, 0.04, 0.68, TOP),
  bx(-1.98, 1.04, 0, 0.08, 1.3, 0.08, '#2b2f36'), bx(1.98, 1.04, 0, 0.08, 1.3, 0.08, '#2b2f36'), bx(0, 2.34, 0, 4.04, 0.14, 0.12, '#2b2f36'), bx(0, 2.37, 0.063, 3.6, 0.08, 0.006, '#fff3c4', { glow: true }),
  bx(-1.4, 1.04, 0.05, 0.22, 0.28, 0.14, '#d7b77a'), bx(-1.1, 1.04, 0.05, 0.22, 0.28, 0.14, '#d7b77a'), ...[-0.4, -0.2, 0, 0.2].map((x) => cy(x, 1.04, 0.1, 0.05, 0.12, '#f4f4f1')),
  bx(1.5, 1.04, -0.1, 0.14, 0.2, 0.02, '#f4f4f1'), bx(1.5, 1.1, -0.087, 0.09, 0.09, 0.006, '#22252b')];
/** 站桌：一张高脚小圆桌（1.07 高），桌上一袋鸡蛋仔、一杯咖喱鱼蛋；没有凳子，站着吃。占地 ±0.36 */
const standTable = (): Part[] => [cy(0, 0, 0, 0.26, 0.03, '#3a3d45'), cy(0, 0.03, 0, 0.04, 1.0, '#3a3d45'), cy(0, 1.03, 0, 0.36, 0.04, '#f1e6d0'), el(-0.08, 1.12, 0, 0.12, 0.05, 0.08, FOOD.bubble), cy(0.12, 1.07, 0.08, 0.05, 0.1, '#f4f4f1')];
/** 外卖窗、两台鸡蛋仔炉、咖喱鱼蛋锅、两张站桌的中心 */
export const WINDOW: readonly [number, number] = [0.6, -1.0];
export const IRONS: readonly [number, number][] = [[-0.6, -1.85], [0.2, -1.85]];
export const CURRY: readonly [number, number] = [1.3, -1.85];
export const STAND_TABLES: readonly [number, number][] = [[-3.0, 0.9], [-1.2, 2.0]];

/** 雞蛋仔 魚蛋（奥特莱斯）：一道红色的外卖窗，窗后两台鸡蛋仔炉、一锅咖喱鱼蛋；五个人在窗口等，买到手的围着高脚站桌站着吃 */
export function waffleStall(): Rm {
  const r = snackStall('waffle'), [WX, WZ] = WINDOW;
  r.put('takeout window', takeawayWindow(), WX, WZ);
  IRONS.forEach(([x, z]) => r.put('egg waffle iron', waffleIron(), x, z));
  r.put('curry fish ball pot', curryPot(), CURRY[0], CURRY[1]).put('drink cooler', fridge(), -4.3, r.B + 0.33);
  STAND_TABLES.forEach(([x, z]) => r.put('standing table', standTable(), x, z));
  /* 雨篷：外卖窗上面一道往街上斜下去的红黄条纹篷（挂在高处，不挡路） */
  r.ceil('awning', [0, 1, 2, 3, 4, 5].map((k) => bx(r2(WX - 1.75 + k * 0.7), 2.36, r2(WZ + 0.48), 0.7, 0.04, 0.8, k % 2 ? '#ffca28' : '#d32f2f', { rx: 0.3 })));
  r.left('neon sign', -1.0, 2.4, 1.6, 0.5, '#ff4081', { glow: true }, 0.05);
  /* 上班的两位：店老板守着两台鸡蛋仔炉（面朝窗口）；服务员在咖喱鱼蛋锅后面装杯 */
  r.who(-0.2, -2.5, { staff: true, ry: 0, a: 'Clapping', wear: 7, hat: 'cap:#fdd835' }).who(CURRY[0], -2.5, { staff: true, ry: 0, hold: 'cup', wear: 7 });
  /* 客人：窗口前排着等的四个（第五个是背景人），站桌边一个端着鱼蛋吃的 */
  r.who(-1.0, -0.3, { ry: P, hold: 'phone' }).who(-0.3, -0.3, { ry: P }).who(0.4, -0.3, { ry: P, hold: 'bag' }).who(1.1, -0.3, { ry: P, hold: 'phone' }).who(-3.65, 0.9, { ry: P / 2, hold: 'cup' });
  /* 背景人：窗口前第五个，两张站桌边站着吃的，靠墙一个端着杯的，一个拎着鸡蛋仔往外走 */
  r.ex(1.8, -0.3, { ry: P, hold: 'bag' }).ex(-2.35, 0.9, { ry: -P / 2, hold: 'cup' }).ex(-1.85, 2.0, { ry: P / 2, hold: 'cup' }).ex(-0.55, 2.0, { ry: -P / 2, hold: 'bag' });
  r.ex(-4.5, -1.0, { ry: P / 2, hold: 'cup' }).ex(2.2, 0.4, { walk: [2.2, 2.6], hold: 'bag' });
  return r;
}

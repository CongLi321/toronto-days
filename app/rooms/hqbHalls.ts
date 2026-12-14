// 太古广场的六栋档口楼，一栋一个行当、一栋一种格局（主人：「进入太古广场了 应该都是这种档口 需要修改场景」）。
// 读法：太古广场电子市场里那种“一米柜台”，一节 1.2 米长的玻璃柜台，柜台后面一个卖货的人，一节挨一节、一排挨一排。
// 六间：锦绣（元器件 + 前排 AI 新品）、华强电子世界（内存、装机、LED 屏墙）、二手手机（大岛 + 修手机）、数码广场（手机壳墙 + 配件）、
//   远望（新手机批发 + 机器人展台）、无人机配件（电机飞控 + 试飞网）。出处都在 spec-hqb.md 第三节，屋里不写字、不出现任何真实品牌。
// 2026-11-27 下午加密（领队看过画面：白柜台、几块色块、空地太多）：每节柜台里两排货（手机一排排平放、料盘、线卷、盒子、小屏），
//   每家一块彩色背板、柜台正面一块亮着的号牌、台面上一块小价目牌；日光灯带灯罩；远望、二手手机、数码广场、无人机这几间空地多的，多摆了几家档口。
// 坐标照 venueRooms.ts：屋子中心是原点，x 左→右，z 后墙（负）→敞开的正面（正，镜头这边），门在右墙 z = d/2 − 2。
// 每间都自带背景人（own = true），卖货的排在最前面（屋里最多画 24 个背景人）；上班的两个位置排在 stand 的最前面。
// 门和顶灯照 roomPlan 的最后两步由 venueRooms.ts 加；这里的灯是一排排日光灯管，所以 lamp = false。
import { P, Rm, bx, cy, el, disc, at, lift, stool, table, cartons, benchBack, monitor, drawers, plant, type Part } from '../roomKit';
import {
  STALL, STALL_FRONT, STALL_SELL, OPEN_FRONT, OPEN_C, OPEN_TOP, STALL_C, STALL_TOP, IN_Y, TOP_Y, LEDGE, LIT, PANELS, type StallLook,
  boxes, boxesUp, calc, cart, charger, coils, counter1m, hangSign, inRow, miniDrone, phonesUp, pick, reels, reelsUp, robotDog, screensUp, stall, stallOpen, stallRack, stallRow, tubes, fanBlades, pallet,
} from './stallKit';

/** 天花上一排排日光灯（灯罩加灯管），不要那盏普通的顶灯：每排 ⌊(w − 2) / 1.5⌋ 盏，排在离左右墙各 1 米以内（灯管的样子是印象，只是画面） */
const tubeRows = (r: Rm, zs: number[]) => { r.lamp = false; r.ceil('light tube', tubes(r.h - 0.12, zs, -r.w / 2 + 1, r.w / 2 - 1, Math.floor((r.w - 2) / 1.5))); };
/** 价目牌上那条亮字的颜色 */
const PRICE = ['#ffd23f', '#39e58c', '#ff7043', '#3fd0ff'];
/** 第 k 家的样子：背板颜色、号、价目牌（salt 让不同的一排从不同的颜色起） */
const look = (k: number, no: number, salt = 0): StallLook => ({ panel: pick(PANELS, k + salt), no, price: pick(PRICE, k + salt) });

// ── 1. 锦绣电子市场（market/seg）：一楼是元器件。后墙一排高背架的档口（料盘顶到头），中间一行三个“田”字块（每块四个档口背靠背），前排是 AI 新品的开放柜台（机器狗在台面上走、小无人机悬着）。
//       左后角是货梯，跑腿的抱着纸箱排队；右边一张分拣台，有人一颗颗分芯片；左前是休息区（长椅、充电桩）。16 × 10 × 4
function seg(): Rm {
  const r = new Rm(16, 10, 4.0); r.own = true; r.wall = '#eef1f4'; r.floor = '#c9ced6'; r.light = { amb: 1.25, point: 8, tint: '#f4fbff' };
  const parts = ['#1e88e5', '#22252b', '#43a047', '#e53935', '#fdd835', '#8a9099'];
  /* 柜里：前一排立着的料盘，后一排小盒子（元器件档口“tons of reels”，Bus Pirate 2026-08-05） */
  const comp = (k: number): Part[] => [...reelsUp(1.2, 4, STALL_C + 0.13, parts, k), ...boxesUp(1.2, 3, STALL_C - 0.06, parts, k + 1)];
  /* 后墙九家，第 7 家关着灯、贴着招租的纸条（2026 年很多柜台空了） */
  const back = stallRow(r, 9, 1.2, -5.0, -4.25, 1, (k) => k === 6 ? stall(1.2, '', 2.2, 3, () => []) : stall(1.2, pick(LIT, k), 2.2, 3, reels(parts), comp(k), calc(STALL_TOP), pick(['#1565c0', '#c62828', '#2e7d32', '#6a1b9a', '#ef6c00'], k), look(k, 101 + k)));
  r.back('elevator', -6.6, 1.2, 2.0, 2.4, '#8a9099').back('elevator door', -7.04, 1.1, 0.84, 2.2, '#cfd8dc', {}, 0.09).back('elevator door', -6.16, 1.1, 0.84, 2.2, '#cfd8dc', {}, 0.09).back('floor indicator', -6.6, 2.55, 0.5, 0.16, '#ff5a36', { glow: true }, 0.09);
  r.back('banner', 0.4, 3.2, 9.0, 0.45, '#c62828').back('banner lettering', 0.4, 3.2, 6.0, 0.16, '#ffe082', {}, 0.09);
  const blocks = [-4.6, -0.9, 2.8], fronts: number[] = [], backs: number[] = [];
  blocks.forEach((cx, b) => {
    backs.push(...stallRow(r, 2, 1.2, cx - 1.2, -1.55, -1, (k) => stall(1.2, pick(LIT, b + k + 1), 1.4, 2, boxes(parts), comp(b * 2 + k), calc(STALL_TOP), undefined, look(b * 2 + k, 201 + b * 4 + k, 3))));
    fronts.push(...stallRow(r, 2, 1.2, cx - 1.2, -0.05, 1, (k) => stall(1.2, pick(LIT, b + k + 3), 1.4, 2, boxes(parts), comp(b * 2 + k + 3), calc(STALL_TOP), undefined, look(b * 2 + k, 203 + b * 4 + k, 5))));
  });
  r.ceil('hanging sign', blocks.flatMap((x, i) => hangSign(x, -0.8, ['#1565c0', '#c62828', '#2e7d32'][i], r.h)));
  /* 前排：AI 新品柜台，没有背架，卖货的坐在凳子上。柜里前一排 AI 眼镜和翻译机，后一排立着三台亮着的小屏（学习机、翻译机）；台面上一块黄的“新品”立牌 */
  const aiIn: Part[] = [...inRow(1.4, 4, (i, x) => i % 2 ? [bx(x, IN_Y, OPEN_C + 0.13, 0.1, 0.12, 0.06, '#f4f4f1')] : [el(x, IN_Y + 0.03, OPEN_C + 0.13, 0.08, 0.03, 0.035, '#15171c')]), ...screensUp(1.4, 3, OPEN_C - 0.06, ['#9fd8ff', '#c8f7d8', '#ffe9b8'])];
  const ai = [-5.6, -3.6, -1.6].map((x, i) => { r.put('new arrivals counter', stallOpen(1.4, '#e8f4ff', aiIn, i === 1 ? [] : [bx(0.45, TOP_Y, OPEN_TOP, 0.14, 0.2, 0.02, '#ffd23f')], look(i, 301 + i, 5)), x, 2.4); return x; });
  /* 机器狗在中间那节的台面上来回走（台面只有柜顶后半截，0.16 深）；小无人机悬在第三节上面 */
  r.move(robotDog(), [ai[1] - 0.12, TOP_Y, 2.4 + OPEN_TOP], [ai[1] + 0.12, TOP_Y, 2.4 + OPEN_TOP], 4, { mode: 'swing' }).move(miniDrone(), [ai[2] - 0.1, 1.25, 2.68], [ai[2] - 0.1, 1.55, 2.68], 3, { mode: 'swing', spin: 3 });
  r.put('parts cabinet', drawers(), 6.9, -4.73).put('sorting table', [...table(1.3, 0.7, 0.76, '#e9e4da'), ...[0, 1, 2].map((i) => bx(-0.4 + i * 0.4, 0.76, 0.05, 0.3, 0.03, 0.22, pick(parts, i))), cy(0.5, 0.76, -0.2, 0.03, 0.3, '#8a9099'), cy(0.42, 1.06, -0.12, 0.1, 0.03, '#fff7d6', { glow: true }), ...at(stool(STALL.stool), 0, -0.62)], 5.6, -1.4);
  r.put('small cart', cart(), -7.3, -1.8).put('cardboard box', cartons(), -7.4, -0.2).put('seating bench', benchBack(1.8, '#3d6fb4'), -7.55, 3.3, P / 2).put('charging station', charger(), -7.55, 1.5, P / 2);
  tubeRows(r, [-2.9, -0.3, 2.2]);
  /* 上班的：田字块前面那家、后墙那家，都站在档口里 */
  r.who(fronts[2], -0.05 + STALL_SELL, { staff: true, on: true, ry: 0 }).who(back[3], -4.25 + STALL_SELL - 0.1, { staff: true, on: true, ry: 0 });
  r.who(fronts[0], -0.05 + STALL_FRONT + 0.3, { ry: P, hold: 'phone' }).who(fronts[4], -0.05 + STALL_FRONT + 0.3, { ry: P }).who(back[1], -3.15, { ry: P, hold: 'bag' }).who(backs[3], -2.6, { ry: 0 }).who(ai[0], 2.4 + OPEN_FRONT + 0.3, { ry: P }).who(5.6, 0.3, { ry: P });
  /* 背景人：别家档口里卖货的、排队等货梯的跑腿（抱纸箱）、橙马甲的志愿者、过道里走的 */
  for (const k of [0, 2, 5, 7]) r.ex(back[k], -4.3, { on: true, ry: 0 }); for (const x of [fronts[1], fronts[3], fronts[5]]) r.ex(x, -0.1, { on: true, ry: 0 }); for (const x of [backs[0], backs[2], backs[5]]) r.ex(x, -1.5, { on: true, ry: P });
  for (const x of ai) r.exs(x, 2.0, 0);
  r.ex(-6.6, -4.3, { ry: P, hold: 'box', hat: 'cap:#37474f', wear: 7 }).ex(-6.6, -3.7, { ry: P, hold: 'box', hat: 'cap:#37474f', wear: 7 }).ex(-6.9, -3.1, { ry: P, hold: 'box', wear: 2, hat: 'cap:#f2c200' }).ex(-6.6, 0.6, { wear: 1, ry: P / 2 });
  /* 货梯口边上的左墙挂一块楼层牌：四条亮着的色条（楼层指引 2026 年换成了双语，人民日报 2026-08-26；牌上不写字） */
  r.left('floor directory', -3.2, 2.9, 1.6, 0.9, '#0d2a4a'); for (const [y, c] of [[3.2, '#ff5a36'], [3.0, '#ffd23f'], [2.8, '#39e58c'], [2.6, '#3fd0ff']] as const) r.left('floor directory lettering', -3.2, y, 1.3, 0.1, c, { glow: true }, 0.09);
  r.exs(5.6, -2.02, 0).ex(back[5], -3.15, { ry: P }).ex(backs[1], -2.6, { ry: 0, hold: 'bag' }).ex(fronts[3], 1.06, { ry: P, hold: 'bag' });
  r.ex(-6.4, 1.45, { walk: [3.8, 1.45], hold: 'box' }).ex(4.9, -2.9, { walk: [-4.6, -2.9], hold: 'bag' });
  return r;
}

// ── 2. 华强电子世界（market/hqew）：内存、硬盘、电脑配件，后墙顶上一面 LED 屏墙。这一层“打破了田字形”：两条单面的长柜台、过道宽，
//       右边是装机台和收旧内存的回收台，前面是服务台（双语，橙马甲）和休息区。16 × 10 × 4.2
function hqew(): Rm {
  const r = new Rm(16, 10, 4.2); r.own = true; r.wall = '#eceff3'; r.floor = '#cfd4da'; r.light = { amb: 1.2, point: 8, tint: '#f2f7ff' };
  const mem = ['#2e7d32', '#1b5e20', '#22252b', '#3d85c6', '#c62828', '#8a9099'], led = ['#ff5a36', '#39e58c', '#3fd0ff', '#ffd23f', '#ff7ad9'];
  for (const [x, i] of [[-5.2, 0], [0, 1], [5.2, 2]] as const) { r.back('screen frame', x, 3.25, 4.4, 1.3, '#15171c'); for (let k = 0; k < 4; k++) r.back('screen', x - 1.62 + k * 1.08, 3.25, 1.0, 1.1, pick(led, i + k), { glow: true }, 0.09); }
  /* 左边五家卖 LED 灯带：背架上一卷卷发亮的灯带，柜里一圈圈盘着的灯带也亮着 */
  const ledRack = (i: number, y: number): Part[] => [disc(-0.25, y + 0.13, -0.5, 0.12, pick(led, i), { glow: true }), disc(0.22, y + 0.13, -0.5, 0.12, pick(led, i + 2), { glow: true })];
  const ledIn = (k: number): Part[] => [...coils(1.2, 4, STALL_C + 0.13, led, k, true), ...boxesUp(1.2, 3, STALL_C - 0.06, mem, k)];
  /* 内存条一根根立着排成一排（财联社 2026-07-19：二楼收旧内存、三楼内存批发），后一排是硬盘的盒子 */
  const ramIn = (k: number, c: number): Part[] => [...inRow(1.2, 5, (i, x) => [bx(x, IN_Y, c + 0.13, 0.13, 0.035, 0.012, pick(mem, k + i))]), ...boxesUp(1.2, 3, c - 0.06, mem, k + 2)];
  /* 后墙第 10 家空着：关着灯、贴着招租的纸条（2026 年很多柜台空了，每栋楼放一节） */
  const back = stallRow(r, 10, 1.2, -6.0, -4.25, 1, (k) => k === 9 ? stall(1.2, '', 2.0, 3, () => []) : stall(1.2, pick(LIT, k), 2.0, 3, k < 5 ? ledRack : boxes(mem), k < 5 ? ledIn(k) : ramIn(k, STALL_C), calc(STALL_TOP), undefined, look(k, 401 + k)));
  const row1 = stallRow(r, 7, 1.2, -6.2, -1.3, 1, (k) => stall(1.2, pick(LIT, k + 2), 1.2, 2, boxes(mem, 3), ramIn(k, STALL_C), calc(STALL_TOP), undefined, look(k, 301 + k, 2)));
  const row2 = stallRow(r, 4, 1.2, -6.2, 1.2, 1, (k) => stall(1.2, pick(LIT, k + 4), 1.1, 2, boxes(mem, 3), ramIn(k + 3, STALL_C), calc(STALL_TOP), undefined, look(k, 201 + k, 5)));
  r.put('PC build bench', [...table(1.6, 0.8, 0.76, '#e9e4da'), bx(-0.4, 0.76, -0.05, 0.22, 0.46, 0.44, '#22252b'), bx(-0.288, 0.86, -0.05, 0.006, 0.3, 0.36, '#3fd0ff', { glow: true }), ...at(lift(monitor('#9fd8ff'), 0.76), 0.35, -0.2), ...at(stool(STALL.stool), 0, 0.62)], 5.2, -1.2);
  /* 回收台：柜里一堆堆收来的旧内存，台面上一只纸箱、一叠绿的内存条 */
  r.put('trade-in counter', [...counter1m(1.4, '#eef7e8', 0, inRow(1.4, 6, (i, x) => [bx(x, IN_Y, 0.08, 0.14, 0.03 + (i % 2) * 0.03, 0.22, pick(mem, i))]), [bx(0.3, TOP_Y, LEDGE, 0.3, 0.12, 0.14, '#c9a36b'), bx(-0.25, TOP_Y, LEDGE, 0.26, 0.05, 0.12, '#2e7d32')]), ...at(stool(STALL.stool), 0, -0.68)], 5.2, 1.5);
  r.put('service desk', [...counter1m(1.6, '#fff3d6', 0, screensUp(1.6, 2, 0.05, ['#9fd8ff', '#c8f7d8']), [bx(-0.5, TOP_Y, LEDGE, 0.3, 0.3, 0.04, '#ffd23f')])], -2.6, 3.4).put('seating bench', benchBack(1.8, '#ef6c00'), -7.55, 2.6, P / 2).put('charging station', charger(), -7.55, 0.9, P / 2);
  /* 屏上一条白光来回扫（贴在屏面前面半厘米，不然被屏挡住）；机箱里一个风扇在转 */
  r.move([bx(0, 0, 0, 0.5, 0.06, 0.02, '#ffffff', { glow: true })], [-7.2, 2.7, -4.895], [7.2, 2.7, -4.895], 7, { n: 3 }).move([cy(0, 0, 0, 0.12, 0.02, '#cfd3d8'), bx(0, 0.01, 0, 0.22, 0.012, 0.04, '#8a9099'), bx(0, 0.01, 0, 0.04, 0.012, 0.22, '#8a9099')], [4.8, 1.1, -1.25], [4.8, 1.1, -1.25], 1, { spin: 9 });
  tubeRows(r, [-2.9, -0.3, 2.2]);
  r.who(row1[2], -1.35, { staff: true, on: true, ry: 0 }).who(-2.6, 3.4 - 0.62, { staff: true, ry: 0, wear: 1 });
  r.who(row1[4], -1.3 + STALL_FRONT + 0.32, { ry: P, hold: 'phone' }).who(back[2], -3.15, { ry: P }).who(5.2, 1.5 + 0.306 + 0.32, { ry: P, hold: 'bag' }).who(row2[1], 1.2 + STALL_FRONT + 0.32, { ry: P }).who(-2.6, 3.4 + 0.62, { ry: P, hold: 'bag' });
  for (const k of [0, 3, 6, 8]) r.ex(back[k], -4.3, { on: true, ry: 0 }); for (const k of [0, 5]) r.ex(row1[k], -1.35, { on: true, ry: 0 }); for (const k of [0, 3]) r.ex(row2[k], 1.15, { on: true, ry: 0 });
  r.exs(5.2, -0.58, P, {}).exs(5.2, 0.82, 0).ex(back[5], -3.15, { ry: P, hold: 'bag' }).ex(row1[1], -0.2, { ry: P }).ex(row2[2], 2.3, { ry: P, hold: 'phone' });
  r.ex(-7.2, -3.0, { walk: [6.8, -3.0], hold: 'box', wear: 2 }).ex(6.9, -0.05, { walk: [-1.0, -0.05] });
  return r;
}

// ── 3. 二手手机（market/used，场所 phones）：中间一圈柜台围成的大岛（卖手机的站在圈里，一个在泡功夫茶），后墙一排挂价目牌的档口，
//       左墙三张修手机的台子（显微镜、加热台、一摞屏），右墙三家卖屏幕和电池的配件档口，背包客在外圈转。14 × 9 × 3.6
function used(): Rm {
  const r = new Rm(14, 9, 3.6); r.own = true; r.wall = '#f0eee9'; r.floor = '#c4c9cf'; r.light = { amb: 1.2, point: 8, tint: '#fff8ec' };
  const ph = ['#15171c', '#e9edf0', '#3a3d45', '#d4af37', '#8e9aaf'];
  /* 柜里两排面朝上的手机（亮屏、黑屏轮着）：二手手机的柜台就是一排排平放的手机 */
  const phIn = (k: number, c: number): Part[] => [...phonesUp(1.2, 5, c + 0.13, ph, k), ...phonesUp(1.2, 5, c - 0.06, ph, k + 2)];
  /* 后墙第 4 家空着招租（每栋楼放一节） */
  const back = stallRow(r, 6, 1.2, -3.6, -3.75, 1, (k) => k === 3 ? stall(1.2, '', 2.0, 3, () => []) : stall(1.2, pick(LIT, k), 2.0, 3, boxes(ph, 3), phIn(k, STALL_C), calc(STALL_TOP), undefined, look(k, 301 + k)));
  for (let k = 0; k < 6; k++) r.back('price board', back[k], 2.7, 0.9, 0.5, '#1f2227').back('price lettering', back[k], 2.7, 0.7, 0.3, pick(['#ffd23f', '#ffffff', '#39e58c'], k), { glow: true }, 0.09);
  /* 大岛：前面三节、后面三节、两头各一节，卖手机的站在圈里；前面中间那节的台面上一套功夫茶，后面几节的台面上一叠单据 */
  const iz = 0.2, ix = [-0.2, 1.0, 2.2];
  const tea: Part[] = [cy(-0.05, TOP_Y, LEDGE, 0.07, 0.02, '#8d6e63'), cy(-0.05, TOP_Y + 0.02, LEDGE, 0.03, 0.05, '#f4f4f1'), cy(0.08, TOP_Y, LEDGE, 0.025, 0.035, '#f4f4f1')];
  ix.forEach((x, k) => { r.put('counter', counter1m(1.2, pick(LIT, k), 0, phIn(k, 0), k === 1 ? tea : calc(LEDGE), look(k, 101 + k)), x, iz + 0.9);
    r.put('counter', counter1m(1.2, pick(LIT, k + 2), 0, phIn(k + 2, 0), [bx(0.1, TOP_Y, LEDGE, 0.18, 0.05, 0.13, '#f5f5f0')], look(k, 104 + k, 3)), x, iz - 0.9, P); });
  r.put('counter', counter1m(1.2, '#e3ffe9', 0, phIn(5, 0), calc(LEDGE), look(6, 107)), -1.1, iz, P / 2).put('counter', counter1m(1.2, '#ffe3ef', 0, phIn(6, 0), calc(LEDGE), look(7, 108)), 3.1, iz, -P / 2);
  /* 右墙三家配件档口（飞扬时代二楼是屏幕和维修，HK01 2026-04-10）：柜里一排亮着的屏、一排电池盒，背架上一层层盒子；门口那一段空着 */
  const scr = ['#15171c', '#9fd8ff', '#3a3d45'], bat = ['#2e7d32', '#22252b', '#d4af37'];
  const side = [-1.4, -0.2, 1.0].map((z, k) => { r.put('stall', stall(1.2, pick(LIT, k + 3), 1.9, 3, boxes(bat, 3), [...screensUp(1.2, 4, STALL_C + 0.13, scr, k), ...boxesUp(1.2, 3, STALL_C - 0.06, bat, k)], calc(STALL_TOP), undefined, look(k, 401 + k, 4)), 6.24, z, -P / 2); return z; });
  /* 修手机的台子：显微镜、发亮的加热台、一摞碎屏，修的人面朝墙坐着 */
  const bench = (): Part[] => [...table(1.4, 0.7, 0.78, '#e9e4da'), cy(-0.3, 0.78, -0.12, 0.08, 0.04, '#cfd3d8'), cy(-0.3, 0.82, -0.12, 0.025, 0.3, '#8a9099'), bx(-0.3, 1.1, -0.05, 0.1, 0.12, 0.16, '#3a3d45'), bx(0.3, 0.78, 0.0, 0.34, 0.03, 0.26, '#ff7043', { glow: true }),
    ...[0, 1, 2].map((i) => bx(0.42, 0.78 + i * 0.012, -0.22, 0.16, 0.01, 0.26, '#15171c')), ...at(stool(STALL.stool), 0, 0.62)];
  for (const z of [-2.2, -0.4, 1.4]) r.put('repair bench', bench(), -6.25, z, P / 2);
  /* 纸箱和两只黑袋子挪到右后角（右墙让给了配件档口） */
  r.put('cardboard box', cartons(), 5.9, -3.7).put('black bag', [el(0, 0.22, 0, 0.3, 0.22, 0.26, '#15171c'), el(0.5, 0.18, 0.15, 0.26, 0.18, 0.22, '#22252b')], 4.6, -3.7);
  tubeRows(r, [-1.6, 1.8]);
  /* 两台吊扇：吊杆算天花上的东西，叶片自己转 */
  for (const [x, z] of [[-3.0, -1.4], [2.0, 2.4]]) r.ceil('ceiling fan rod', [bx(x, r.h - 0.4, z, 0.04, 0.4, 0.04, '#6b7078')]).move(fanBlades(), [x, r.h - 0.42, z], [x, r.h - 0.42, z], 1, { spin: 4 });
  r.who(1.0, iz + 0.25, { staff: true, ry: 0 }).who(back[2], -3.8, { staff: true, on: true, ry: 0 });
  r.who(-0.2, iz + 0.9 + 0.31 + 0.32, { ry: P, hold: 'phone' }).who(2.2, iz + 1.53, { ry: P, hold: 'bag' }).who(back[4], -2.7, { ry: P }).who(-5.63, -0.4, { a: 'Sitting', on: true, ry: -P / 2, wear: 6 }).who(1.0, iz - 1.53, { ry: 0 });
  r.ex(-0.2, iz - 0.25, { ry: P }).ex(2.2, iz - 0.25, { ry: P }).ex(back[0], -3.8, { on: true, ry: 0 }).ex(back[5], -3.8, { on: true, ry: 0 });
  /* 修手机的三个人都穿白衣服（印象，只是画面） */
  r.exs(-5.63, -2.2, -P / 2, { wear: 6 }).exs(-5.63, 1.4, -P / 2, { wear: 6 }).ex(back[1], -2.7, { ry: P, hold: 'bag' }).ex(-0.2, iz - 1.53, { ry: 0, hold: 'phone' }).ex(3.75, iz, { ry: -P / 2, hold: 'bag' });
  r.ex(-4.6, 2.5, { walk: [4.6, 2.5], hold: 'bag' }).ex(4.6, -1.9, { walk: [4.6, 2.0], hold: 'bag' }).ex(-4.7, -2.6, { walk: [4.3, -2.6], hold: 'phone' });
  /* 右墙档口里卖货的两个、一个站在柜台前看屏的客人 */
  r.ex(6.29, side[0], { on: true, ry: -P / 2 }).ex(6.29, side[2], { on: true, ry: -P / 2 }).ex(5.17, side[1], { ry: P / 2, hold: 'phone' });
  return r;
}

// ── 4. 数码广场（market/acc）：手机配件。后墙、左墙挂满手机壳的洞洞板，三排堆得冒尖的矮柜台（充电宝、充电头、耳机），台面上几台小风扇在转；右边一张贴膜台。15 × 9 × 3.6
function acc(): Rm {
  const r = new Rm(15, 9, 3.6); r.own = true; r.wall = '#f4f1ea'; r.floor = '#cfc9bd'; r.light = { amb: 1.25, point: 8, tint: '#fffaf0' };
  const cs = ['#e53935', '#1e88e5', '#fdd835', '#43a047', '#8e24aa', '#ff7ad9', '#22252b', '#f4f4f1', '#00bfa5', '#fb8c00'];
  r.back('pegboard', -1.5, 2.2, 11.0, 1.6, '#d8cfc0'); for (let i = 0; i < 18; i++) for (let j = 0; j < 3; j++) r.back('Phone Cases', -6.6 + i * 0.6, 1.75 + j * 0.45, 0.16, 0.3, pick(cs, i + j * 3), {}, 0.09);
  r.left('pegboard', -0.6, 2.0, 4.0, 1.4, '#d8cfc0'); for (let i = 0; i < 6; i++) for (let j = 0; j < 2; j++) r.left('Phone Cases', -2.2 + i * 0.6, 1.75 + j * 0.45, 0.3, 0.16, pick(cs, i * 2 + j), {}, 0.09);
  /* 台面上堆着的货：充电宝、充电头、一盒耳机；带小风扇的那几节再立一根风扇杆（扇叶是会转的那一份） */
  const heap = (k: number, fan: boolean): Part[] => [bx(-0.05, TOP_Y, OPEN_TOP, 0.2, 0.08, 0.14, pick(cs, k)), bx(0.15, TOP_Y, OPEN_TOP, 0.12, 0.12, 0.12, '#f4f4f1'), el(0.4, TOP_Y + 0.04, OPEN_TOP, 0.06, 0.04, 0.05, '#f4f4f1'),
    ...(fan ? [cy(-0.15, TOP_Y + 0.08, OPEN_TOP, 0.012, 0.15, '#f4f4f1')] : [])];
  /* 柜里：前一排立着的手机壳（五颜六色），后一排盘着的数据线 */
  const inC = (k: number): Part[] => [...inRow(1.2, 6, (i, x) => [bx(x, IN_Y, OPEN_C + 0.13, 0.08, 0.15, 0.015, pick(cs, k + i))]), ...coils(1.2, 4, OPEN_C - 0.06, cs, k + 3)];
  const fans = [[0, 2], [1, 1], [1, 4], [2, 3]];
  const rows = [[-3.7, 7, -6.0], [-1.4, 6, -6.0], [0.9, 7, -6.0]] as const, xs: number[][] = [];
  rows.forEach(([z, n, x0], ri) => xs.push(stallRow(r, n, 1.2, x0, z, 1, (k) => stallOpen(1.2, pick(LIT, k + ri), inC(k + ri), heap(k + ri * 2, fans.some(([a, b]) => a === ri && b === k)), look(k, (ri + 1) * 100 + k + 1, ri * 3)), 'low counter')));
  const fan = (): Part[] => [cy(0, 0, 0, 0.012, 0.02, '#f4f4f1'), bx(0, 0.01, 0, 0.16, 0.006, 0.03, '#9fd8ff'), bx(0, 0.01, 0, 0.03, 0.006, 0.16, '#9fd8ff')];
  for (const [ri, k] of fans) r.move(fan(), [xs[ri][k] - 0.15, 1.18, rows[ri][0] + OPEN_TOP], [xs[ri][k] - 0.15, 1.18, rows[ri][0] + OPEN_TOP], 1, { spin: 12 });
  r.put('screen protector station', [...table(1.0, 0.6, 0.76, '#e9e4da'), bx(0, 0.76, 0, 0.2, 0.01, 0.36, '#cfe8f5'), cy(0.3, 0.76, -0.18, 0.02, 0.36, '#8a9099'), cy(0.24, 1.1, -0.1, 0.08, 0.03, '#fff7d6', { glow: true }), ...at(stool(STALL.stool), 0, -0.55), ...at(stool('#ef6c00'), 0, 0.55)], 5.2, -1.6);
  r.put('small cart', cart(), 6.6, -3.6).put('Potted plant', plant(1.1), -6.9, 3.6);
  tubeRows(r, [-2.6, 0.2]);
  r.who(xs[1][2], -1.8, { staff: true, on: true, a: 'Sitting', ry: 0 }).who(5.2, -2.15, { staff: true, on: true, a: 'Sitting', ry: 0 });
  r.who(xs[0][3], -3.7 + OPEN_FRONT + 0.32, { ry: P }).who(xs[1][0], -1.4 + OPEN_FRONT + 0.32, { ry: P, hold: 'bag' }).who(xs[2][1], 0.9 + OPEN_FRONT + 0.32, { ry: P }).who(5.2, -1.05, { a: 'Sitting', on: true, ry: P }).who(xs[2][4], 0.9 + OPEN_FRONT + 0.32, { ry: P, hold: 'phone' });
  for (const k of [0, 4, 6]) r.exs(xs[0][k], -4.1, 0); for (const k of [0, 3, 5]) r.exs(xs[1][k], -1.8, 0); for (const k of [0, 2, 6]) r.exs(xs[2][k], 0.5, 0);
  r.ex(xs[0][5], -3.7 + OPEN_FRONT + 0.32, { ry: P, hold: 'bag' }).ex(xs[1][3], -1.4 + OPEN_FRONT + 0.32, { ry: P }).ex(-6.6, 2.3, { walk: [3.6, 2.3], hold: 'box' });
  return r;
}

// ── 5. 远望数码城（market/yuanwang）：新手机批发。后墙四家大批发档口（两节柜台连成一家，背后一面手机墙），中间两个玻璃岛摆满新机；
//       左墙三家卖平板、手表的档口，前面一排新机柜台；右边一块 AI 机器人展台（机器狗在台上来回走、下棋的机械臂、VR 眼镜架）。15 × 9.5 × 3.8
function yuanwang(): Rm {
  const r = new Rm(15, 9.5, 3.8); r.own = true; r.wall = '#eef0f6'; r.floor = '#d5d9e0'; r.light = { amb: 1.25, point: 8, tint: '#f4f6ff' };
  const ph = ['#15171c', '#f4f4f1', '#3a3d45', '#c9d6ea', '#e8c9a0'], box = ['#f4f4f1', '#22252b', '#c9d6ea'];
  const phoneWall = (i: number, y: number): Part[] => [0, 1, 2, 3, 4].map((k) => bx(-0.9 + k * 0.45, y, -0.6, 0.16, 0.3, 0.02, pick(ph, i + k)));
  /* 两排面朝上的新机，后一排是一摞摞的包装盒 */
  const newIn = (w: number, c: number, k: number): Part[] => [...phonesUp(w, Math.round(w * 3.6), c + 0.13, ph, k), ...boxesUp(w, Math.round(w * 2.4), c - 0.06, box, k)];
  const big = (k: number): Part[] => [...counter1m(2.4, pick(LIT, k), STALL_C, newIn(2.4, STALL_C, k), [bx(0.9, TOP_Y, STALL_TOP, 0.12, 0.02, 0.14, '#22252b')], look(k, 301 + k)), ...stallRack(2.4, 2.2, 3, phoneWall, pick(['#ef6c00', '#1565c0', '#2e7d32', '#6a1b9a'], k), pick(PANELS, k + 2))];
  const back = stallRow(r, 4, 2.4, -6.0, -4.0, 1, big, 'wholesale stall');
  const island = (k: number): Part[] => [...at(counter1m(2.0, pick(LIT, k + 1), 0, newIn(2.0, 0, k), calc(LEDGE), look(k, 201 + k * 2)), 0, 0.6), ...at(counter1m(2.0, pick(LIT, k + 2), 0, newIn(2.0, 0, k + 2), calc(LEDGE), look(k, 202 + k * 2, 3)), 0, -0.6, P)];
  r.put('glass island', island(0), -4.0, -0.2).put('glass island', island(1), -0.6, -0.2);
  /* 左墙三家：平板、手表、耳机；面朝屋里 */
  const tab = ['#22252b', '#9fd8ff', '#c8f7d8'];
  const left = [-1.8, -0.6, 0.6].map((z, k) => { r.put('stall', stall(1.2, pick(LIT, k + 2), 2.0, 3, boxes(box, 3), [...screensUp(1.2, 4, STALL_C + 0.13, tab, k), ...boxesUp(1.2, 3, STALL_C - 0.06, box, k)], calc(STALL_TOP), undefined, look(k, 101 + k, 5)), -6.74, z, P / 2); return z; });
  /* 前面一排新机柜台：开放的一米柜台，卖货的坐在后面，面朝门口进来的人 */
  const front = stallRow(r, 4, 1.2, -2.6, 3.0, 1, (k) => stallOpen(1.2, pick(LIT, k + 1), [...phonesUp(1.2, 5, OPEN_C + 0.13, ph, k), ...boxesUp(1.2, 3, OPEN_C - 0.06, box, k)], calc(OPEN_TOP), look(k, 401 + k, 6)), 'new phone counter');
  r.put('robot display', [cy(0, 0, 0, 1.1, 0.16, '#f4f4f1'), cy(0, 0.16, 0, 1.0, 0.01, '#3fd0ff', { glow: true })], 4.6, -0.6);
  r.move(robotDog(), [3.9, 0.17, -0.6], [5.2, 0.17, -0.6], 6, { mode: 'swing' }).move(robotDog(), [4.2, 0.17, -0.2], [4.9, 0.17, -1.0], 5, { mode: 'swing', off: 0.4 });
  r.put('chess robot', [...table(0.8, 0.6, 0.74, '#e9e4da'), bx(0, 0.74, 0.05, 0.4, 0.01, 0.4, '#f1e6d0'), cy(-0.32, 0.74, -0.15, 0.06, 0.3, '#ff7043'), bx(-0.2, 1.04, -0.15, 0.3, 0.05, 0.05, '#ff7043', { rz: -0.3 })], 4.4, 1.6)
    .put('eyeglass rack', [bx(0, 0, 0, 0.5, 1.1, 0.4, '#e9edf0'), ...[0, 1, 2].map((i) => el(-0.12 + i * 0.12, 1.15 + (i % 2) * 0.02, 0, 0.05, 0.025, 0.03, '#15171c'))], 6.6, -2.6);
  tubeRows(r, [-2.2, 1.0]);
  /* 左前两板缠着膜的整箱新机，等着发走（离走动的那条线 z 2.0 有 0.95 米） */
  r.put('pallet', pallet(), -5.8, 3.5).put('pallet', pallet(), -4.2, 3.5);
  r.who(back[1], -4.05, { staff: true, on: true, ry: 0 }).who(3.3, 0.9, { staff: true, ry: -P / 4, a: 'Clapping' });
  r.who(back[0], -4.0 + STALL_FRONT + 0.32, { ry: P, hold: 'bag' }).who(-4.0, 0.95, { ry: P }).who(-0.6, -1.35, { ry: 0, hold: 'phone' }).who(5.4, 0.9, { ry: P }).who(4.4, 2.25, { ry: P });
  for (const k of [0, 2, 3]) r.ex(back[k], -4.05, { on: true, ry: 0 }); r.ex(back[2] - 0.6, -4.05, { on: true, ry: 0 });
  r.ex(-0.6, 0.95, { ry: P, hold: 'bag' }).ex(-4.0, -1.35, { ry: 0 }).ex(back[3], -2.9, { ry: P, hold: 'bag' }).ex(6.0, 0.4, { ry: P / 2 }).ex(-6.6, 2.0, { walk: [2.8, 2.0], hold: 'bag' });
  /* 前排柜台后面坐着的三个、柜台前看机的两个；左墙档口里站着的两个 */
  for (const k of [0, 1, 3]) r.exs(front[k], 3.0 - 0.4, 0); r.ex(front[0], 3.0 + OPEN_FRONT + 0.32, { ry: P, hold: 'bag' }).ex(front[2], 3.0 + OPEN_FRONT + 0.32, { ry: P });
  r.ex(-6.79, left[0], { on: true, ry: P / 2 }).ex(-6.79, left[2], { on: true, ry: P / 2 });
  return r;
}

// ── 6. 无人机 · 配件（market/drone）：后墙一排档口（电机、飞控板、一袋袋桨叶），左边一个试飞网笼（一架小飞机悬着打转），右后角老板在打包一箱箱的套件，
//       前面两节开放柜台摆整机、两节摆电池和遥控器，左前两节卖一包包的桨叶。13 × 8.6 × 3.6
function drone(): Rm {
  const r = new Rm(13, 8.6, 3.6); r.own = true; r.wall = '#edf0ee'; r.floor = '#c3cbc6'; r.light = { amb: 1.2, point: 8, tint: '#f6fff6' };
  const dc = ['#22252b', '#8a9099', '#ff7043', '#2e7d32', '#1e88e5'];
  const motors = (i: number, y: number): Part[] => [cy(-0.3, y, -0.52, 0.07, 0.08, pick(dc, i)), cy(-0.08, y, -0.52, 0.07, 0.08, pick(dc, i + 1)), bx(0.25, y, -0.55, 0.36, 0.05, 0.24, pick(dc, i + 2))];
  /* 柜里：前一排电机（小圆柱），后一排平放的飞控板（SEG 二楼的电机、飞控、桨，36kr 2026-05-08） */
  const partsIn = (k: number, c: number): Part[] => [...inRow(1.2, 5, (i, x) => [cy(x, IN_Y, c + 0.13, 0.04, 0.05, pick(dc, k + i))]), ...inRow(1.2, 3, (i, x) => [bx(x, IN_Y, c - 0.06, 0.12, 0.012, 0.12, i % 2 ? '#1b5e20' : '#2e7d32')])];
  const back = stallRow(r, 7, 1.2, -6.0, -3.55, 1, (k) => stall(1.2, pick(LIT, k), 2.0, 3, motors, partsIn(k, STALL_C), calc(STALL_TOP), undefined, look(k, 201 + k)));
  r.put('test flight net', [...[[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([i, k]) => bx(i * 1.1, 0, k * 0.9, 0.05, 2.3, 0.05, '#8a9099')), bx(0, 2.3, -0.9, 2.25, 0.04, 0.04, '#8a9099'), bx(0, 2.3, 0.9, 2.25, 0.04, 0.04, '#8a9099'), bx(-1.1, 2.3, 0, 0.04, 0.04, 1.85, '#8a9099'), bx(1.1, 2.3, 0, 0.04, 0.04, 1.85, '#8a9099'),
    bx(0, 0.6, -0.9, 2.2, 0.03, 0.02, '#cfd3d8'), bx(-1.1, 0.6, 0, 0.02, 0.03, 1.8, '#cfd3d8'), bx(1.1, 0.6, 0, 0.02, 0.03, 1.8, '#cfd3d8'), cy(0, 0, 0, 0.5, 0.012, '#ff7043')], -3.6, 0.4);
  r.move(miniDrone(), [-3.6, 0.9, 0.4], [-3.6, 1.5, 0.4], 4, { mode: 'swing', spin: 2 });
  r.put('packing table', [...table(1.6, 0.8, 0.8, '#e9e4da'), bx(-0.4, 0.8, 0, 0.5, 0.35, 0.4, '#c9a36b'), bx(0.25, 0.8, 0.05, 0.36, 0.02, 0.4, '#f4f4f1'), cy(0.6, 0.8, -0.2, 0.07, 0.05, '#8d6e63')], 4.6, -3.2).put('cardboard box', cartons(), 5.0, -1.6);
  /* 整机柜台：柜里一台整机（白机身、交叉的机臂）和两块电池；配件柜台：柜里一排电池、一排遥控器 */
  const show = (k: number): Part[] => stallOpen(1.4, pick(LIT, k + 2), [bx(-0.3, IN_Y, OPEN_C + 0.05, 0.2, 0.05, 0.2, '#f4f4f1'), bx(-0.3, IN_Y + 0.05, OPEN_C + 0.05, 0.5, 0.012, 0.04, '#8a9099', { ry: P / 4 }), bx(-0.3, IN_Y + 0.05, OPEN_C + 0.05, 0.5, 0.012, 0.04, '#8a9099', { ry: -P / 4 }),
    bx(0.25, IN_Y, OPEN_C + 0.1, 0.2, 0.06, 0.12, '#22252b'), bx(0.45, IN_Y, OPEN_C + 0.1, 0.12, 0.06, 0.12, '#ff7043'), ...screensUp(1.4, 2, OPEN_C - 0.12, ['#9fd8ff'], k)], calc(OPEN_TOP), look(k, 301 + k, 3));
  const kit = (k: number): Part[] => stallOpen(1.4, pick(LIT, k + 4), [...boxesUp(1.4, 5, OPEN_C + 0.13, ['#22252b', '#3a3d45', '#ff7043'], k), ...inRow(1.4, 3, (i, x) => [bx(x, IN_Y, OPEN_C - 0.06, 0.18, 0.05, 0.1, i % 2 ? '#f4f4f1' : '#22252b')])], calc(OPEN_TOP), look(k, 303 + k, 6));
  r.put('drone counter', show(0), 0.0, 1.2).put('drone counter', show(1), 1.6, 1.2).put('accessories counter', kit(0), 3.2, 1.2).put('accessories counter', kit(1), 4.8, 1.2);
  /* 左前两节桨叶柜台：柜里一包包桨叶（橙、黑、白），后一排纸盒（二楼的老板“一拿就是几百套”，HK01 2026-04-10） */
  const props = (k: number): Part[] => stallOpen(1.2, pick(LIT, k + 1), [...inRow(1.2, 6, (i, x) => [bx(x, IN_Y, OPEN_C + 0.13, 0.12, 0.03, 0.15, pick(['#ff7043', '#15171c', '#f4f4f1'], i + k))]), ...boxesUp(1.2, 3, OPEN_C - 0.06, ['#c9a36b', '#b98f62'], k)], calc(OPEN_TOP), look(k, 101 + k, 1));
  const pr = stallRow(r, 2, 1.2, -6.0, 3.0, 1, props, 'propeller counter');
  tubeRows(r, [-1.8, 1.0]);
  /* 后墙右边一面桨墙：3 行 × 5 副桨，每副是两片交叉的桨叶，橙、黑、白轮着。贴墙的东西只能用 rz 斜着放，用 ry 斜会超过 0.2 厚 */
  r.back('propeller wall', 4.6, 2.3, 2.2, 1.0, '#2b2f36');
  for (let j = 0; j < 3; j++) for (let k = 0; k < 5; k++) for (const s of [1, -1]) r.back('propeller', 3.8 + k * 0.4, 2.0 + j * 0.3, 0.32, 0.03, pick(['#ff7043', '#15171c', '#f4f4f1'], j * 5 + k), { rz: (s * P) / 4 }, 0.09);
  r.who(back[2], -3.6, { staff: true, on: true, ry: 0 }).who(4.6, -2.55, { staff: true, ry: P, a: 'Clapping' });
  r.who(back[0], -3.55 + STALL_FRONT + 0.32, { ry: P }).who(-3.6, 1.65, { ry: P, hold: 'phone' }).who(0.0, 1.2 + OPEN_FRONT + 0.32, { ry: P, hold: 'bag' }).who(back[4], -2.45, { ry: P }).who(1.6, 1.2 + OPEN_FRONT + 0.32, { ry: P });
  for (const k of [1, 4, 6]) r.ex(back[k], -3.6, { on: true, ry: 0 }); r.exs(0.0, 0.8, 0).exs(1.6, 0.8, 0).exs(3.2, 0.8, 0);
  r.ex(back[5], -2.45, { ry: P, hold: 'bag' }).ex(-5.6, 1.6, { ry: P / 2 }).ex(-5.6, -1.4, { walk: [2.8, -1.4], hold: 'box' }).ex(4.8, 1.2 + OPEN_FRONT + 0.32, { ry: P, hold: 'phone' });
  r.exs(pr[0], 3.0 - 0.4, 0).ex(pr[1], 3.0 + OPEN_FRONT + 0.32, { ry: P, hold: 'bag' });
  return r;
}

/** 太古广场六栋档口楼：变体名 → 搭这间屋子。venueRooms.ts 的 market 先查这张表；只放测试全绿的几间 */
export const HQB_HALLS: Record<string, () => Rm> = { seg, hqew, used, acc, yuanwang, drone };

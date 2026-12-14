// 于人村大街的三间屋子（spec-match.md 3.5 的 M9）。主人的规矩：每栋能进的楼，屋里要是这栋楼该有的样子，不能改个名字就搬同一套家具。
// shop/hat「凉帽手作坊」：原来进去是换了色的便利店（两台饮料冷柜），卡上的事却是“跟师傅学编一顶凉帽”。现在后墙一面凉帽墙，师傅坐在矮编帽台后面编，两个游客坐学徒凳跟着学；没有饮料冷柜。
// cafe/teahouse「茶馆 · 听山歌」：原来是奶茶外卖柜台。现在后面正中一个小戏台，台上一个唱山歌的、一个拉二胡的，四张八仙茶桌的人面朝戏台喝茶听歌。
// eatery/leicha「客家擂茶」（黑溪的“客家酿豆腐”也进这一间）：原来是老屋展馆。现在三张擂茶桌，每桌中间一个大陶擂钵、一根擂棍，靠后一口酿豆腐灶，左墙高处挂着晒谷簸箕。
// 三间都挂在现成的种类下面（shop、cafe、eatery）：店员的行当说得过去，也不用加新种类（加了行当表会变长，全城的店员都会换人，见 spec-match.md 3.0 末尾）。
// 屋里不放带字的东西、不放品牌，颜色和形状说明是什么地方。纯数据，只引 roomKit。规矩由 app/gankengShops.test.ts 查，接线以后 venues.test.ts 也查。
import { P, Rm, at, benchSeat, bx, chair, counter, cy, disc, el, lift, shelf, sp, stool, table, wheel, type Part } from '../roomKit';

const WOOD = '#8a6442', DARK = '#5d4037', BAMBOO = '#d8c58a', STRAW = '#cdb878', TIE = '#c62828';
/** 凉帽的三种颜色：米黄的竹篾帽檐、一圈黑布帽帘、中间的帽顶圈 */
export const HAT = '#e3cf9a', CLOTH = '#26221f', HOLE = '#6d4c41';
/** 擂棍的颜色（测试按它认擂棍） */
export const PESTLE = '#a0784e';
/** 两点之间的朝向：站在 (x, z) 的人面朝 (tx, tz)，取到千分之一 */
const face = (x: number, z: number, tx: number, tz: number): number => Math.round(Math.atan2(tx - x, tz - z) * 1000) / 1000;

// ── 凉帽手作坊 ──

/** 一顶挂起来的凉帽（正面朝 +z）：最外一圈黑布帽帘，里面米黄的帽檐，中间一个深色的帽顶圈。三片前后错开，都是圆的 */
const hangHat = (x: number, y: number, z: number, k = 1): Part[] => [disc(x, y, z, 0.36 * k, CLOTH), disc(x, y, z + 0.02, 0.28 * k, HAT), disc(x, y, z + 0.04, 0.075 * k, HOLE)];

/** 凉帽墙：后墙上一块木板，两排各 6 顶凉帽。12 顶都在一件东西里，测试按颜色数得出来 */
function hatWall(r: Rm): void {
  const parts: Part[] = [{ g: 'box', p: [-0.9, 2.1, r.B + 0.015], s: [5.0, 2.3, 0.03], c: '#b08a5a' }];
  for (const y of [2.6, 1.55]) for (let k = 0; k < 6; k++) parts.push(...hangHat(-2.9 + k * 0.8, y, r.B + 0.055));
  r.items.push({ n: 'straw hat wall', layer: 'wall', parts });
}
/** 晾帽架（在自己的坐标里长 1.7、深 0.5、高 1.9，正面朝 +z）：两根立柱两根竹竿，每根竿下挂三顶刚编好的凉帽 */
function dryRack(): Part[] {
  const out: Part[] = [bx(-0.8, 0, 0, 0.1, 0.04, 0.5, DARK), bx(0.8, 0, 0, 0.1, 0.04, 0.5, DARK), bx(-0.8, 0.04, 0, 0.06, 1.86, 0.06, DARK), bx(0.8, 0.04, 0, 0.06, 1.86, 0.06, DARK),
    wheel(0, 1.86, 0, 0.025, 1.7, BAMBOO), wheel(0, 1.2, 0, 0.025, 1.7, BAMBOO)];
  for (const y of [1.56, 0.9]) for (const x of [-0.5, 0, 0.5]) out.push(...hangHat(x, y, 0.035, 0.8));
  return out;
}
/** 成品架（2.0 × 0.6，高 1.74）：三层隔板，每层三摞叠好的凉帽，帽摞腰上一圈黑布帘 */
function finishedRack(): Part[] {
  const out: Part[] = [bx(-0.975, 0, 0, 0.05, 1.7, 0.56, WOOD), bx(0.975, 0, 0, 0.05, 1.7, 0.56, WOOD), bx(0, 1.7, 0, 2.0, 0.04, 0.6, DARK)];
  for (const y of [0.08, 0.6, 1.12]) {
    out.push(bx(0, y, 0, 1.9, 0.04, 0.56, WOOD));
    for (const x of [-0.6, 0, 0.6]) out.push(cy(x, y + 0.04, 0, 0.26, 0.09, HAT), cy(x, y + 0.07, 0, 0.27, 0.025, CLOTH), cy(x, y + 0.13, 0, 0.075, 0.012, HOLE));
  }
  return out;
}
/** 柜台（1.8 × 0.6，高 1.0；摆的时候转 90 度，店员站在靠右墙那一边）：客人那一面贴一块竹编板，台面上一摞凉帽、一个木托盘、一小篮帽饰 */
const hatCounter = (): Part[] => [...counter(1.8, 0.6, 0.95, '#7a5a3e', DARK), bx(0, 0.2, -0.305, 1.5, 0.55, 0.01, BAMBOO),
  cy(-0.45, 1.0, 0.02, 0.24, 0.05, HAT), cy(-0.45, 1.03, 0.02, 0.25, 0.012, CLOTH), bx(0.3, 1.0, 0.05, 0.42, 0.04, 0.3, '#a67c52'), cy(0.65, 1.0, -0.1, 0.1, 0.08, BAMBOO)];
/**
 * 低矮的编帽台（在自己的坐标里 1.4 × 0.8、高 0.6，正面朝 +z）：后面一张竹凳（坐编帽的人），台上两捆竹篾、一碗泡篾条的水。
 * mold：师傅那张摆着一顶编了一半的帽子（帽圈外面还支着几根没编进去的篾条）；另一张是一个木帽模，上面扣着一顶在定形的帽子。
 */
function weaveTable(mold: boolean): Part[] {
  const out: Part[] = [...table(1.4, 0.8, 0.6, '#9c7a54', DARK), ...at(stool(WOOD), 0, -0.85),
    wheel(0.3, 0.645, -0.22, 0.045, 0.7, BAMBOO), wheel(0.3, 0.645, -0.22, 0.05, 0.03, TIE), wheel(0.35, 0.64, -0.08, 0.04, 0.6, STRAW), cy(0.45, 0.6, 0.22, 0.12, 0.06, '#5b7fa3')];
  if (mold) out.push(cy(-0.3, 0.6, 0, 0.18, 0.12, WOOD), el(-0.3, 0.74, 0, 0.27, 0.04, 0.27, HAT), cy(-0.3, 0.78, 0, 0.07, 0.02, HOLE));
  else {
    out.push(cy(-0.32, 0.6, 0.08, 0.27, 0.02, HAT), cy(-0.32, 0.62, 0.08, 0.08, 0.02, HOLE));
    /* 没编进去的篾条：从帽圈往外支出去，都朝后半边和两侧（不伸出台子） */
    for (const a of [0.3, 1.0, 1.8, 2.5]) out.push(bx(-0.32 + 0.32 * Math.cos(a), 0.6, 0.08 - 0.32 * Math.sin(a), 0.26, 0.008, 0.012, BAMBOO, { ry: a }));
  }
  return out;
}
/** 学徒凳：矮圆凳，面上一层竹编垫 */
const apprenticeStool = (): Part[] => [cy(0, 0, 0, 0.17, 0.42, '#a67c52'), cy(0, 0.42, 0, 0.19, 0.03, BAMBOO)];
/** 竹篾捆（在自己的坐标里长 1.6、深 0.44，摆的时候顺着左墙）：两个木架子上躺着五捆竹篾，下面三捆各扎两道红绳 */
function stripBundles(): Part[] {
  const out: Part[] = [bx(-0.6, 0, 0, 0.06, 0.5, 0.44, DARK), bx(0.6, 0, 0, 0.06, 0.5, 0.44, DARK)];
  for (const z of [-0.15, 0, 0.15]) out.push(wheel(0, 0.57, z, 0.07, 1.55, BAMBOO), wheel(-0.45, 0.57, z, 0.075, 0.03, TIE), wheel(0.45, 0.57, z, 0.075, 0.03, TIE));
  out.push(wheel(0, 0.69, -0.075, 0.065, 1.5, STRAW), wheel(0, 0.69, 0.075, 0.065, 1.5, STRAW));
  return out;
}

/**
 * shop/hat 凉帽手作坊：11 × 8 × 3.6，旧砖地。门在右墙 z = 2。
 * 后墙：左角晾帽架、中间凉帽墙、右边成品架；右墙边是柜台（店员站在柜台和右墙之间）。中间两张编帽台，师傅坐在左边那张后面编，两个游客坐在前面的学徒凳上跟着学。
 * 左墙中段一架竹篾捆；前面左边一条长凳。右前方空着：玩家进门站的地方。
 * 上班的两个位置排在最前面：行当表是“店员、店老板”，所以先是柜台后的店员，再是坐着编帽的师傅（夜里只留店员）。
 */
export function hatWorkshop(): Rm {
  const r = new Rm(11, 8, 3.6); r.own = true; r.wall = '#efe4cc'; r.floor = '#9c5d47'; r.light = { amb: 1.15, point: 7, tint: '#ffe9c8' };
  hatWall(r);
  r.put('hat drying rack', dryRack(), -4.45, -3.5).put('finished goods rack', finishedRack(), 2.9, -3.69).put('counter', hatCounter(), 4.4, -2.4, P / 2);
  r.put('hat weaving table', weaveTable(false), -2.4, -1.3).put('hat weaving table', weaveTable(true), 0.2, -1.3);
  for (const x of [-2.75, -2.05, -0.15, 0.55]) r.put('apprentice stool', apprenticeStool(), x, -0.4);
  r.put('bamboo strip bundle', stripBundles(), -5.15, -1.4, P / 2).put('bench', benchSeat(1.8, '#7a5a3e'), -3.3, 2.9);
  /* 人：店员在柜台后面，师傅坐着编；两个游客坐学徒凳面朝师傅学；两个人在成品架前挑帽子试戴，一个拿手机拍师傅编帽 */
  r.who(5.1, -2.4, { staff: true, ry: -P / 2 }).sit(-2.4, -2.15, 0, { staff: true });
  r.sit(-2.75, -0.4, P).sit(-2.05, -0.4, P).who(2.4, -2.85, { ry: P }).who(3.4, -2.8, { ry: -2.6 }).who(1.9, -0.9, { ry: face(1.9, -0.9, -2.4, -2.15), hold: 'phone' });
  /* 背景人：右边那张台子前也有一个跟着学的；一个站在凉帽墙前看；长凳上坐一个歇脚的；一个慢慢逛的 */
  r.exs(-0.15, -0.4, P).ex(-1.1, -3.2, { ry: P }).exs(-3.8, 2.9, 0).ex(3.0, 0.6, { walk: [3.0, -1.5] });
  return r;
}

// ── 茶馆 · 听山歌 ──

/**
 * 小戏台（在自己的坐标里 3.6 × 1.6、高 0.4，正面朝 +z）：红褐色台子、前沿一道金边，两根红柱撑一根横梁（梁上一道金线），
 * 台上一把椅子，椅前竖着一把二胡（拉二胡的人坐这儿）。唱山歌的人站在台上右边，手里拿话筒，不另立话筒架。
 */
function stage(): Part[] {
  return [bx(0, 0, 0, 3.6, 0.4, 1.58, '#7a3b2a'), bx(0, 0.28, 0.8, 3.56, 0.06, 0.02, '#c9a04a'),
    bx(-1.7, 0.4, 0.68, 0.12, 2.6, 0.12, '#8d1c1c'), bx(1.7, 0.4, 0.68, 0.12, 2.6, 0.12, '#8d1c1c'), bx(0, 3.0, 0.68, 3.6, 0.22, 0.14, '#8d1c1c'), bx(0, 3.05, 0.755, 3.0, 0.1, 0.02, '#c9a04a'),
    ...lift(at(chair('#4a2f1f'), -0.7, -0.2), 0.4), cy(-0.56, 0.86, -0.08, 0.045, 0.1, '#5d4037'), cy(-0.56, 0.96, -0.08, 0.01, 0.75, '#3e2723'),
    { g: 'box', p: [-0.5, 1.1, -0.02], s: [0.6, 0.008, 0.008], c: '#c9b08a', rz: 0.3 }];
}
/** 八仙茶桌（1.0 见方、高 0.82）：深色木桌，桌上一个茶盘、一把紫砂壶、几只白瓷杯、一碟瓜子 */
function teaTable(): Part[] {
  return [...table(1.0, 1.0, 0.82, '#5d3a24', '#4a2f1f'), bx(0.08, 0.82, -0.12, 0.42, 0.02, 0.3, '#3e2723'),
    el(0.02, 0.92, -0.12, 0.1, 0.08, 0.1, '#8d5a3a'), cy(0.02, 0.99, -0.12, 0.035, 0.03, '#6d4c41'), { g: 'cyl', p: [0.14, 0.93, -0.12], s: [0.015, 0.1, 0.015], c: '#8d5a3a', rz: -0.9 },
    cy(0.22, 0.84, -0.18, 0.03, 0.04, '#f4f4f1'), cy(0.22, 0.84, -0.06, 0.03, 0.04, '#f4f4f1'), cy(-0.3, 0.82, 0.25, 0.03, 0.04, '#f4f4f1'), cy(0.3, 0.82, 0.28, 0.03, 0.04, '#f4f4f1'),
    cy(-0.25, 0.82, -0.15, 0.1, 0.015, '#e8dcc0'), cy(-0.25, 0.835, -0.15, 0.07, 0.01, '#3e2723')];
}
/** 茶罐的颜色：红、绿、锡、黄、褐 */
export const TINS = ['#b71c1c', '#2e7d32', '#b8bec6', '#d4a017', '#5d4037'];
/** 茶柜（在自己的坐标里 2.6 × 0.52、高 2.1，摆的时候背靠左墙）：五层隔板，下面四层每层五个带金盖的茶罐 */
function teaCabinet(): Part[] {
  const c = '#4a2f1f', out: Part[] = [bx(0, 0, -0.24, 2.6, 2.1, 0.04, c), bx(-1.28, 0, 0.02, 0.04, 2.1, 0.48, c), bx(1.28, 0, 0.02, 0.04, 2.1, 0.48, c)];
  [0.06, 0.56, 1.06, 1.56, 2.06].forEach((y, i) => {
    out.push(bx(0, y, 0.02, 2.52, 0.04, 0.48, c)); if (i === 4) return;
    for (let k = 0; k < 5; k++) out.push(cy(-1.0 + k * 0.5, y + 0.04, 0.02, 0.1, 0.28, TINS[(i + k) % 5]), cy(-1.0 + k * 0.5, y + 0.32, 0.02, 0.105, 0.03, '#c9a04a'));
  });
  return out;
}
/** 茶馆的柜台（2.2 × 0.6，高 1.05，正面朝屋里）：正面一块红板，台面上三个茶罐、一把壶、一盘杯子、一本账簿 */
const teaCounter = (): Part[] => [...counter(2.2, 0.6, 1.0, '#6d4c41', '#3e2723'), bx(0, 0.15, 0.305, 1.9, 0.6, 0.01, '#8d1c1c'),
  cy(-0.8, 1.05, -0.05, 0.08, 0.22, '#b71c1c'), cy(-0.6, 1.05, -0.05, 0.08, 0.22, '#2e7d32'), cy(-0.4, 1.05, -0.05, 0.08, 0.18, '#d4a017'), el(0.1, 1.13, 0, 0.1, 0.08, 0.1, '#8d5a3a'),
  bx(0.55, 1.05, 0.02, 0.5, 0.02, 0.3, '#2b1d16'), cy(0.42, 1.07, 0.02, 0.03, 0.04, '#f4f4f1'), cy(0.55, 1.07, 0.02, 0.03, 0.04, '#f4f4f1'), cy(0.68, 1.07, 0.02, 0.03, 0.04, '#f4f4f1'), bx(0.95, 1.05, -0.1, 0.22, 0.03, 0.3, '#f1e6d0')];
/** 烧水炉（0.64 见方）：土色的炉身、前面一个亮着火的炉口、铁炉面上一把大铜壶，后面一根烟囱 */
const kettleStove = (): Part[] => [bx(0, 0, 0, 0.6, 0.75, 0.6, '#8a6a55'), bx(0, 0.12, 0.305, 0.26, 0.2, 0.01, '#ff7a2e', { glow: true }), bx(0, 0.75, 0, 0.64, 0.04, 0.64, '#3a3d45'),
  cy(0, 0.79, 0, 0.17, 0.24, '#b87333'), sp(0, 1.03, 0, 0.1, '#b87333'), sp(0, 1.13, 0, 0.03, '#6d4c41'), { g: 'cyl', p: [0.2, 0.93, 0], s: [0.025, 0.22, 0.025], c: '#b87333', rz: -0.9 }, cy(0.18, 0.79, -0.2, 0.06, 1.8, '#5d5750')];
/** 侧墙上卷起一半的竹帘（挂在 2 米以上）：一块竹帘、五道深色的篾线、底下一根卷起来的帘筒。side：-1 左墙，1 右墙 */
function blind(r: Rm, side: -1 | 1, z: number, len: number): void {
  const wx = (t: number) => side * (r.R - t), parts: Part[] = [{ g: 'box', p: [wx(0.025), 2.6, z], s: [0.05, 1.2, len], c: '#c8a96a' }];
  for (const y of [2.15, 2.4, 2.65, 2.9, 3.1]) parts.push({ g: 'box', p: [wx(0.035), y, z], s: [0.07, 0.02, len], c: '#a88a52' });
  parts.push({ g: 'cyl', p: [wx(0.06), 2.0, z], s: [0.05, len + 0.04, 0.05], c: '#b89a5e', rx: P / 2 });
  r.items.push({ n: 'bamboo blind', layer: 'wall', parts });
}
/** 一盏红灯笼：从 top 那么高吊下来，灯笼中心在 y，下面一束红穗子（最低处 y − 0.42，碰不到人） */
const lantern = (x: number, y: number, z: number, top: number): Part[] => [{ ...el(x, y, z, 0.24, 0.2, 0.24, '#d32f2f'), glow: true }, cy(x, y + 0.17, z, 0.11, 0.05, '#c9a04a'), cy(x, y - 0.22, z, 0.11, 0.05, '#c9a04a'),
  cy(x, y + 0.22, z, 0.008, top - (y + 0.22), '#3a3d45'), cy(x, y - 0.42, z, 0.025, 0.2, '#d32f2f')];

/** 戏台的中心：坐着喝茶的人都面朝这里 */
export const STAGE_AT: [number, number] = [0, -3.4];
/**
 * cafe/teahouse 茶馆 · 听山歌：12 × 8.4 × 3.8，土黄墙、旧木地，不要普通顶灯（天花挂红灯笼）。门在右墙 z = 2.2。
 * 后面正中小戏台（后墙挂一块画着山和月亮的红幕布）；前面两排、每排两张八仙茶桌，每张桌前一条长凳，坐的人面朝戏台；
 * 左墙一排茶柜、高处一挂竹帘；右后角柜台和烧水炉，右墙高处也一挂竹帘。
 * 上班的两个位置排在最前面：行当表是“店员、店长”，所以先是提着水壶走来走去的伙计，再是柜台后的掌柜（夜里只留伙计）。
 * 唱山歌的、拉二胡的排在客人位置的头两个：屋里有一个街坊就有人在唱。
 */
export function songTeahouse(): Rm {
  const r = new Rm(12, 8.4, 3.8); r.own = true; r.lamp = false; r.wall = '#d9c08a'; r.floor = '#7a5a3e'; r.light = { amb: 1.15, point: 7, tint: '#ffe2b0' };
  r.put('small stage', stage(), STAGE_AT[0], STAGE_AT[1]);
  r.back('stage curtain', 0, 1.85, 3.3, 2.3, '#9c2b23', {}, 0.03);
  r.items.push({ n: 'stage curtain painting', layer: 'wall', parts: [disc(0.9, 2.5, r.B + 0.05, 0.32, '#e8c25a'), { g: 'box', p: [-0.7, 1.4, r.B + 0.045], s: [1.2, 1.2, 0.02], c: '#4a6b3a', rz: P / 4 }, { g: 'box', p: [0.2, 1.2, r.B + 0.05], s: [0.9, 0.9, 0.02], c: '#5f8a4a', rz: P / 4 }] });
  for (const [x, z] of [[-1.6, -1.25], [1.6, -1.25], [-1.6, 0.9], [1.6, 0.9]]) r.put('square tea table', teaTable(), x, z).put('bench', benchSeat(1.6, '#6d4c41'), x, z + 0.775);
  r.put('tea cabinet', teaCabinet(), -5.72, -1.4, P / 2).put('counter', teaCounter(), 4.0, -2.9).put('kettle stove', kettleStove(), 5.55, -2.95);
  blind(r, -1, 1.6, 1.6); blind(r, 1, -0.3, 1.4);
  for (const [x, z] of [[-1.6, -1.25], [1.6, -1.25], [-1.6, 0.9], [1.6, 0.9]]) r.ceil('lantern', lantern(x, 2.9, z, r.h));
  for (const x of [-1.25, 1.25]) r.ceil('lantern', lantern(x, 2.55, -2.72, 3.0));
  /* 人：伙计提着水壶在柜台和茶桌之间来回，掌柜在柜台后面；台上唱山歌的拿着话筒、拉二胡的坐着；喝茶的人面朝戏台；一个人在茶柜前挑茶叶 */
  const [sx, sz] = STAGE_AT, seat = (x: number, z: number): [number, number, number] => [x, z, face(x, z, sx, sz)];
  r.who(3.3, -2.0, { staff: true, walk: [3.3, 1.2], hold: 'cup' }).who(4.0, -3.6, { staff: true, ry: 0 });
  r.who(0.6, -3.5, { y: 0.4, on: true, ry: 0, hold: 'mic' }).sit(-0.7, -3.6, 0, { y: 0.4 });
  for (const [x, z, ry] of [seat(-1.95, -0.475), seat(-1.25, -0.475), seat(1.25, 1.675)]) r.sit(x, z, ry);
  r.who(-4.9, -1.0, { ry: -P / 2 });
  for (const [x, z, ry] of [seat(1.25, -0.475), seat(1.95, -0.475), seat(-1.95, 1.675), seat(-1.25, 1.675), seat(1.95, 1.675)]) r.exs(x, z, ry);
  return r;
}

// ── 客家擂茶 ──

/** 酿豆腐灶（在自己的坐标里 2.0 × 0.8、高 0.86，正面朝 +z，老板站在灶后面）：砖色灶身、两个亮着火的灶口，灶面上一口炸着酿豆腐的黑锅、一盘白豆腐块、一锅汤 */
function tofuStove(): Part[] {
  const out: Part[] = [bx(0, 0, 0, 2.0, 0.82, 0.8, '#9a5b45'), bx(0, 0.82, 0, 2.04, 0.04, 0.84, '#d7ccc8'),
    bx(-0.5, 0.15, 0.405, 0.3, 0.22, 0.01, '#ff7a2e', { glow: true }), bx(0.45, 0.15, 0.405, 0.3, 0.22, 0.01, '#ff7a2e', { glow: true }),
    el(-0.5, 0.9, 0, 0.34, 0.09, 0.34, '#22252b'), bx(-0.58, 0.93, -0.05, 0.08, 0.05, 0.08, '#e0b55a'), bx(-0.42, 0.93, 0.06, 0.08, 0.05, 0.08, '#e0b55a'), bx(-0.5, 0.93, -0.12, 0.08, 0.05, 0.08, '#e0b55a'),
    cy(0.4, 0.86, 0.1, 0.24, 0.02, '#f4f4f1'), cy(0.15, 0.86, -0.22, 0.13, 0.2, '#5d5750')];
  for (let i = 0; i < 6; i++) out.push(bx(0.28 + (i % 3) * 0.12, 0.88, 0.04 + Math.floor(i / 3) * 0.12, 0.09, 0.06, 0.09, '#f1e2b8'));
  return out;
}
/** 配料柜里一碗碗的颜色：花生、黑芝麻、白芝麻、青菜、茶叶、绿豆 */
export const FILLS = ['#c99a5b', '#2b2b2b', '#efe6cf', '#5a9e3a', '#6b8e23', '#9ccc65'];
/** 配料柜（2.0 × 0.6，高 0.88）：木柜身、两扇柜门、玻璃台面上两排十只白碗，碗里是擂茶的配料 */
function toppingCase(): Part[] {
  const out: Part[] = [bx(0, 0, 0, 2.0, 0.85, 0.6, WOOD), bx(0, 0.85, 0, 2.04, 0.03, 0.64, '#dfeef4'), bx(-0.5, 0.1, 0.305, 0.9, 0.65, 0.01, '#a67c52'), bx(0.5, 0.1, 0.305, 0.9, 0.65, 0.01, '#a67c52')];
  for (const [row, z] of [[0, -0.14], [1, 0.14]]) for (let k = 0; k < 5; k++) out.push(cy(-0.8 + k * 0.4, 0.88, z, 0.12, 0.07, '#f4f1ec'), cy(-0.8 + k * 0.4, 0.95, z, 0.1, 0.012, FILLS[(k + row * 2) % 6]));
  return out;
}
/** 擂茶桌上的擂棍：一根斜靠在擂钵里的长木棍，下端在钵心，上端朝着坐在桌子后面擂茶的人。中心在 (0, 0, 0)，摆的时候挪过去 */
export const pestle = (): Part => ({ g: 'cyl', p: [0, 0, 0], s: [0.025, 0.75, 0.025], c: PESTLE, rx: -0.6 });
/** 擂棍中心相对桌子中心的位置 */
export const PESTLE_AT: [number, number, number] = [0, 1.17, -0.21];
/**
 * 擂茶桌（1.1 见方、高 0.76，四面各一张圆凳）：桌子中间一个大陶擂钵（钵里是绿色的擂茶），三只小碗、一碟酿豆腐。
 * stick：桌上带一根斜靠的擂棍；不带的那张，擂棍是会动的东西（在 leichaHouse 里搭）
 */
function leichaTable(stick: boolean): Part[] {
  const out: Part[] = [...table(1.1, 1.1, 0.76, '#7a5a3e', DARK), ...[[-0.75, 0], [0.75, 0], [0, -0.75], [0, 0.75]].flatMap(([x, z]) => at(stool('#6d4c41'), x, z)),
    cy(0, 0.76, 0, 0.28, 0.2, '#9a5b3a'), cy(0, 0.96, 0, 0.3, 0.025, '#7a4a2f'), el(0, 0.955, 0, 0.24, 0.02, 0.24, '#8a9a5b'),
    cy(-0.36, 0.76, -0.3, 0.12, 0.015, '#f4f4f1'), bx(-0.4, 0.775, -0.3, 0.06, 0.04, 0.06, '#e0b55a'), bx(-0.32, 0.775, -0.3, 0.06, 0.04, 0.06, '#e0b55a')];
  for (const [x, z] of [[0.38, 0.3], [-0.38, 0.3], [0.38, -0.32]]) out.push(cy(x, 0.76, z, 0.07, 0.05, '#f4f1ec'), cy(x, 0.81, z, 0.06, 0.008, '#8a9a5b'));
  if (stick) out.push({ ...pestle(), p: [PESTLE_AT[0], PESTLE_AT[1], PESTLE_AT[2]] });
  return out;
}
/** 簸箕：左墙高处挂着的晒谷竹簸箕（一圈深色的边、米黄的盘面、中间一圈编纹），最低处在 1.9 米以上，不挡装扮的摆设 */
const winnow = (r: Rm, z: number, y: number, rr: number): void => { r.items.push({ n: 'winnowing basket', layer: 'wall', parts: [wheel(r.L + 0.02, y, z, rr + 0.03, 0.03, '#a88a52'), wheel(r.L + 0.04, y, z, rr, 0.04, '#c8a96a'), wheel(r.L + 0.065, y, z, rr * 0.45, 0.01, '#b89a5e')] }); };
/** 柴火堆（摆的时候转 90 度，圆的一头朝镜头）：码成三层的劈柴 */
const firewood = (): Part[] => [...[-0.19, 0, 0.19].map((z) => wheel(0, 0.09, z, 0.09, 0.8, '#7a5a3a')), ...[-0.095, 0.095].map((z) => wheel(0, 0.25, z, 0.09, 0.8, '#6d4c41')), wheel(0, 0.41, 0, 0.09, 0.8, '#7a5a3a')];

/** 三张擂茶桌的中心，第一张的擂棍是会动的 */
export const LEICHA_TABLES: [number, number][] = [[-3.3, -0.6], [-0.5, -0.6], [-1.9, 2.0]];
/**
 * eatery/leicha 客家擂茶：11 × 8 × 3.6。门在右墙 z = 2。
 * 后墙：左角柴火堆、酿豆腐灶（上面一个排烟罩）、配料柜（上方一块菜牌，只有色块不写字）、右边一个碗柜。中间三张擂茶桌，左墙高处挂三个簸箕，右墙边一条长凳给等位的人。
 * 上班的两个位置排在最前面：行当表是“店老板、服务员”，所以先是戴厨师帽站在灶后面的老板，再是端着碗来回走的服务员（夜里只留老板）。
 * 每张桌子后面那张凳子上坐着擂茶的人，面朝镜头；第一张桌子的擂棍在钵里来回晃。
 */
export function leichaHouse(): Rm {
  const r = new Rm(11, 8, 3.6); r.own = true; r.wall = '#f1e6cf'; r.floor = '#9a8670'; r.light = { amb: 1.15, point: 7, tint: '#ffe6c0' };
  r.put('firewood pile', firewood(), -4.9, -3.5, P / 2).put('stuffed tofu stove', tofuStove(), -3.2, -2.9).put('ingredient cabinet', toppingCase(), 0.3, -3.6);
  r.put('dish cabinet', shelf(1.8, 1.8, 0.4, WOOD, ['#f4f1ec', '#e8dcc0', '#c8d6e0', '#f4f1ec', '#d7ccc8']), 3.3, -3.75);
  r.ceil('range hood', [bx(-3.2, 2.2, -3.05, 2.1, 0.3, 0.95, '#b0b6bd'), cy(-3.2, 2.5, -3.3, 0.12, 1.1, '#b0b6bd')]);
  r.back('menu board', 0.3, 2.35, 2.2, 0.8, '#3e2723', {}, 0.03);
  ['#fff3e0', '#ffd98a', '#c5e1a5', '#fff3e0'].forEach((c, i) => r.back('menu board lettering', -0.45 + i * 0.5, 2.35, 0.4, 0.55, c, { glow: true }, 0.06)); /* 色块当菜名，不写真的字 */
  LEICHA_TABLES.forEach(([x, z], i) => r.put('ground tea table', leichaTable(i > 0), x, z));
  for (const [z, y, rr] of [[-1.7, 2.45, 0.42], [-0.45, 2.62, 0.36], [0.85, 2.42, 0.45]]) winnow(r, z, y, rr);
  r.put('bench', benchSeat(1.4, '#6d4c41'), 4.95, -1.0, P / 2);
  /* 人：老板戴着厨师帽站在灶后面；服务员端着碗从配料柜走到桌边；每桌后面那个人在擂茶，别的人围着桌子坐 */
  r.who(-3.2, -3.62, { staff: true, ry: 0, hat: 'chef' }).who(1.4, -2.7, { staff: true, walk: [1.4, 1.2], hold: 'cup' });
  r.sit(-3.3, -1.35, 0).sit(-4.05, -0.6, P / 2).sit(-0.5, -1.35, 0).sit(0.25, -0.6, -P / 2).sit(-1.15, 2.0, -P / 2);
  r.exs(-2.55, -0.6, -P / 2).exs(-0.5, 0.15, P).exs(-1.9, 1.25, 0).exs(-2.65, 2.0, P / 2).exs(4.95, -1.0, -P / 2);
  /* 会动的：第一张桌子的擂棍在钵里左右来回擂 */
  const [tx, tz] = LEICHA_TABLES[0], [px, py, pz] = PESTLE_AT;
  r.move([pestle()], [tx + px - 0.05, py, tz + pz], [tx + px + 0.05, py, tz + pz], 1.4, { mode: 'swing' });
  return r;
}

// 凉茶铺、糖水铺、咖啡 · 画吧三间屋子（spec-match.md 3.5 的 M11）。原来凉茶铺、糖水铺进去都是同一间奶茶外卖柜台（cafe/tea），吉尔德的“咖啡 · 画吧”进去是油画画室。
// cafe/herbal 凉茶铺：柜台上三只大铜壶，旁边一台摆满凉茶碗的碗台，后墙一面一格格小抽屉的药材柜，龟苓膏冰柜，左墙一条长凳；客人站在柜台前端着碗喝。
// cafe/dessert 糖水铺：大锅灶上红豆沙、绿豆沙两口大锅，糖水柜的玻璃挡板下一碗碗不同颜色的糖水，五张大理石小圆桌坐满了吃糖水的人，头顶一台吊扇在转。
// cafe/art 咖啡 · 画吧：咖啡吧台，四张画架桌（桌上立着小画架、画布、颜料杯、调色板），一面挂满客人小画的作品墙，颜料架；客人坐着画，老师在桌子之间走。
// 三间都挂在 cafe 这一种下面（店员还是“店员 / 店长”），不新加种类：加一种会让全城每家店的店员都换人（spec-match 3.0 最后一段）。
// 屋里不放带字的东西：匾、餐牌、菜单都只用色块。纯数据，只引 roomKit。规矩由 app/drinkRooms.test.ts 查，接线以后 venues.test.ts 也查。
import { ART, P, Rm, at, benchSeat, bx, chair, counter, cy, el, plant, shelf, sp, table, type Part } from '../roomKit';

/** 铜壶的颜色（测试按它认铜壶） */
export const COPPER = '#b87333';
/** 一碗一个颜色：红豆沙、绿豆沙、芝麻糊、双皮奶、杨枝甘露、木瓜炖奶 */
export const SWEET = ['#7b2d26', '#7d9b45', '#2b2626', '#f6efdc', '#f6b93b', '#e8a0b4'];
const BOWL = '#f4f4f1';

/** 吊扇：一根杆从天花吊下来（挂在高处，碰不到人），三片扇叶自己转（是会动的东西） */
function ceilingFan(r: Rm, x: number, z: number, y: number): void {
  r.ceil('ceiling fan rod', [bx(x, y, z, 0.04, r.h - y, 0.04, '#6b7078')]);
  r.move([cy(0, -0.06, 0, 0.12, 0.12, '#6b7078'), ...[0, 1, 2].map((i) => bx(0, -0.02, 0, 1.6, 0.02, 0.16, '#e9e4da', { ry: (i * P) / 3 }))], [x, y, z], [x, y, z], 1, { spin: 4 });
}

// ── 凉茶铺 ──

/** 药材柜（自己的坐标里宽 3.4、深 0.45、高 2.3，正面朝 +z）：七列五排小抽屉，每个抽屉一颗铜拉手；柜顶四个装药材的陶罐 */
function herbCabinet(): Part[] {
  const out: Part[] = [bx(0, 0, 0, 3.4, 2.3, 0.45, '#5d3a1f')];
  /* 抽屉之间留 6 厘米的缝：同一排两个颜色不同的抽屉，顶面虽然一样高，左右不挨着就不会闪 */
  for (let i = 0; i < 5; i++) for (let k = 0; k < 7; k++) { const x = -1.38 + k * 0.46, y = 0.15 + i * 0.36;
    out.push(bx(x, y, 0.228, 0.4, 0.3, 0.006, (i + k) % 2 ? '#8a5a35' : '#7a4e2e'), sp(x, y + 0.15, 0.24, 0.025, '#d4a24c')); }
  for (const x of [-1.2, -0.4, 0.4, 1.2]) out.push(cy(x, 2.3, 0, 0.12, 0.3, '#c9b48a'), cy(x, 2.6, 0, 0.1, 0.04, '#8b5a2b'));
  return out;
}

/** 铜壶柜台（宽 4.0、深 0.6、高 1.0）：木柜身、浅色石台面、前脸一条绿色的店招带；台面上三只大铜壶（壶身一圈红带、盖子、铜钮、前面一个出茶的龙头），两摞白瓷碗，一块收款码的小立牌 */
function urnCounter(): Part[] {
  const out: Part[] = [...counter(4.0, 0.6, 1.0, '#4e342e', '#cdbb9a'), bx(0, 0.62, 0.305, 3.7, 0.22, 0.01, '#2e7d32')];
  for (const x of [-1.3, -0.55, 0.2]) out.push(cy(x, 1.05, -0.05, 0.22, 0.62, COPPER), cy(x, 1.32, -0.05, 0.225, 0.07, '#b71c1c'), cy(x, 1.67, -0.05, 0.17, 0.06, '#8d5524'), sp(x, 1.77, -0.05, 0.05, '#d4a24c'), bx(x, 1.16, 0.2, 0.05, 0.05, 0.12, '#d4a24c'));
  out.push(cy(1.0, 1.05, 0, 0.1, 0.18, BOWL), cy(1.28, 1.05, 0.05, 0.1, 0.12, BOWL), bx(1.7, 1.05, 0.1, 0.16, 0.22, 0.03, BOWL), bx(1.7, 1.12, 0.118, 0.1, 0.1, 0.006, '#22252b'));
  return out;
}

/** 凉茶碗（碗台：宽 1.2、深 0.5、高 0.93）：不锈钢台子上两排八只白瓷碗，碗里是倒好的深色凉茶，端起来就喝；前脸一块绿牌子 */
function bowlStand(): Part[] {
  const out: Part[] = [bx(0, 0, 0, 1.2, 0.9, 0.5, '#cfd3d8'), bx(0, 0.9, 0, 1.24, 0.03, 0.54, '#e9edf0'), bx(0, 0.4, 0.255, 0.9, 0.3, 0.01, '#2e7d32')];
  for (const z of [-0.12, 0.12]) for (let k = 0; k < 4; k++) { const x = -0.42 + k * 0.28; out.push(cy(x, 0.93, z, 0.1, 0.07, BOWL), cy(x, 0.99, z, 0.085, 0.008, '#4a2a16')); }
  return out;
}

/** 龟苓膏冰柜（宽 0.9、深 0.6、高 1.75）：白色立柜，亮着灯的玻璃门里三层隔板，每层三碗黑亮的龟苓膏；门顶一条深色的灯牌 */
function jellyFridge(): Part[] {
  const out: Part[] = [bx(0, 0, 0, 0.9, 1.75, 0.6, '#e9edf0'), bx(0, 0.25, 0.303, 0.78, 1.25, 0.006, '#e3f4ff', { glow: true }), bx(0, 1.56, 0.304, 0.78, 0.14, 0.008, '#3e2723', { glow: true })];
  for (let i = 0; i < 3; i++) { const y = 0.35 + i * 0.4; out.push(bx(0, y, 0.31, 0.74, 0.02, 0.006, '#b0b6bd'));
    for (let k = 0; k < 3; k++) out.push(cy(-0.24 + k * 0.24, y + 0.02, 0.3, 0.075, 0.05, BOWL), cy(-0.24 + k * 0.24, y + 0.07, 0.3, 0.062, 0.01, '#1f1410')); }
  return out;
}

/**
 * 凉茶铺（10 × 7 × 3.4）。门在右墙 z 1.5。后墙左半是药材柜、上面一块老匾，右后角是龟苓膏冰柜；中间一条铜壶柜台、右边挨着凉茶碗的碗台；左墙一条长凳、上面挂着葫芦和价目牌。
 * 两位店员站在柜台和药材柜之间面朝镜头，三个客人站在柜台前端着碗喝，长凳上坐着两个，冰柜前一个在挑龟苓膏，碗台前一个在扫码，门口进来一个看手机的。
 */
export function herbalShop(): Rm {
  const r = new Rm(10, 7, 3.4); r.own = true; r.wall = '#efe4cc'; r.floor = '#8f8270'; r.light = { amb: 1.1, point: 7, tint: '#fff0d2' };
  const S = { wear: 3 }; /* 店员穿绿色的工服，和店招一个颜色 */
  r.put('herb cabinet', herbCabinet(), -1.6, r.B + 0.225).put('copper urn counter', urnCounter(), -1.4, -1.75).put('herbal tea bowls', bowlStand(), 1.8, -1.75).put('herbal jelly fridge', jellyFridge(), 3.4, r.B + 0.3);
  r.put('bench', benchSeat(2.2, '#8a6442'), -4.6, 1.3, P / 2);
  /* 药材柜上方一块绿底的老匾，四块金色的方块像四个字，不写字 */
  r.back('old plaque', -1.6, 2.95, 3.0, 0.55, '#1b5e20', {}, 0.05); for (let i = 0; i < 4; i++) r.back('plaque lettering', -2.65 + i * 0.7, 2.95, 0.4, 0.34, '#e8c15a', {}, 0.08);
  /* 左墙：价目牌挂在 1.9 米以上（下面的墙根留给装扮），长凳上方挂一只葫芦（老药铺“悬壶”的意思） */
  r.left('price board', -1.2, 2.3, 1.4, 0.8, '#2e5e3a', {}, 0.05); for (let i = 0; i < 3; i++) r.left('price board line', -1.2, 2.5 - i * 0.2, 1.1, 0.1, '#f3e7c4', {}, 0.08);
  r.items.push({ n: 'gourd', layer: 'wall', parts: [el(r.L + 0.09, 2.05, 1.3, 0.08, 0.17, 0.14, '#c9a227'), el(r.L + 0.09, 2.36, 1.3, 0.07, 0.11, 0.09, '#c9a227'), cy(r.L + 0.09, 2.46, 1.3, 0.02, 0.1, '#5d4037'), bx(r.L + 0.04, 1.72, 1.3, 0.04, 0.2, 0.05, '#c62828')] });
  r.ceil('pendant light', [-2.6, -0.4].flatMap((x) => [bx(x, 2.6, -1.75, 0.02, 0.8, 0.02, '#3b3f4a'), sp(x, 2.52, -1.75, 0.16, '#ffd98a', { glow: true })]));
  r.who(-2.4, -2.55, { staff: true, ry: 0, hold: 'cup', ...S }).who(-0.4, -2.55, { staff: true, ry: 0, a: 'Clapping', ...S });
  r.who(-2.7, -0.95, { ry: P, hold: 'cup' }).who(-1.6, -0.95, { ry: P, hold: 'cup' }).who(-0.5, -0.95, { ry: P, hold: 'cup' }).sit(-4.6, 0.75, P / 2, { hold: 'cup' }).who(3.4, -2.4, { ry: P });
  r.exs(-4.6, 1.95, P / 2, { hold: 'cup' }).ex(1.8, -1.0, { ry: P, hold: 'phone' }).ex(3.4, 0.3, { walk: [0.6, 0.3], hold: 'phone' });
  return r;
}

// ── 糖水铺 ──

/** 大锅灶（宽 2.4、深 0.8，台面高 0.85）：红砖砌的灶身、两个亮着火的灶口，台面上两口大锅：左边红豆沙、右边绿豆沙，各插一把长柄勺 */
function bigStove(): Part[] {
  return [bx(0, 0, 0, 2.4, 0.8, 0.8, '#a84a3a'), bx(0, 0.8, 0, 2.48, 0.05, 0.88, '#d9d4c8'),
    ...[-0.6, 0.6].flatMap((x, i) => [bx(x, 0.18, 0.405, 0.42, 0.24, 0.01, '#ff8a3d', { glow: true }), cy(x, 0.85, 0, 0.42, 0.42, '#3a3d45'), cy(x, 1.24, 0, 0.38, 0.02, SWEET[i]),
      bx(x + 0.2, 1.32, 0.12, 0.04, 0.04, 0.55, '#8a9099', { rx: -0.7 })])];
}

/** 糖水柜（宽 3.2、深 0.7、高 0.92）：白柜身、前脸亮着灯，石台面上两排十二碗不同颜色的糖水，上面一块斜着的玻璃挡板；右后角一台收银机 */
function sweetCase(): Part[] {
  const out: Part[] = [bx(0, 0, 0, 3.2, 0.92, 0.7, '#f4f4f1'), bx(0, 0.3, 0.353, 3.0, 0.4, 0.006, '#fff3d6', { glow: true }), bx(0, 0.92, 0, 3.28, 0.04, 0.78, '#cfc8bc')];
  [0.02, 0.24].forEach((z, row) => { for (let k = 0; k < 6; k++) { const x = -1.25 + k * 0.5; out.push(cy(x, 0.96, z, 0.1, 0.08, BOWL), cy(x, 1.03, z, 0.085, 0.012, SWEET[(k + row * 3) % SWEET.length])); } });
  out.push(cy(-1.5, 0.96, 0.33, 0.015, 0.42, '#8a9099'), cy(1.5, 0.96, 0.33, 0.015, 0.42, '#8a9099'), bx(0, 1.32, 0.2, 3.1, 0.02, 0.5, '#d6ecf5', { rx: -0.35 }),
    bx(1.42, 0.96, -0.24, 0.32, 0.12, 0.26, '#22252b'), bx(1.42, 1.08, -0.28, 0.26, 0.16, 0.03, '#9fd8ff', { glow: true, rx: 0.3 }));
  return out;
}

/** 大理石小桌：一张白色石面的小圆桌（铁脚），左右两张红面圆凳；桌上两碗糖水。全是圆柱，颜色不同的面不会贴在一起 */
function marbleTable(k: number): Part[] {
  return [cy(0, 0.7, 0, 0.42, 0.04, '#ece7df'), cy(0, 0.04, 0, 0.045, 0.66, '#3a3d45'), cy(0, 0, 0, 0.26, 0.04, '#3a3d45'),
    ...[-0.68, 0.68].flatMap((x) => [cy(x, 0, 0, 0.13, 0.41, '#8a9099'), cy(x, 0.41, 0, 0.18, 0.05, '#c62828')]),
    ...[-0.16, 0.16].flatMap((x, i) => { const z = i ? -0.08 : 0.08; return [cy(x, 0.74, z, 0.09, 0.06, BOWL), cy(x, 0.79, z, 0.075, 0.01, SWEET[(k * 2 + i) % SWEET.length])]; })];
}

/** 五张大理石小桌的位置：前后两排，前排右边空着（进门的客人站在那儿等位） */
export const DESSERT_TABLES: [number, number][] = [[-4.0, -0.3], [-1.2, -0.3], [1.6, -0.3], [-2.6, 1.9], [0.2, 1.9]];

/**
 * 糖水铺（11 × 8 × 3.4）。门在右墙 z 2。左后是大锅灶（头顶一个排烟罩），中间偏左一条糖水柜，后墙一面餐牌；前面五张大理石小桌，左前角一盆绿植，一台吊扇在桌子上方转。
 * 一位店员站在锅边舀糖水（背对镜头），一位站在糖水柜后面招呼；八个人坐着吃，一个在柜台前点单，一个拎着袋子等打包。
 */
export function dessertShop(): Rm {
  const r = new Rm(11, 8, 3.4); r.own = true; r.wall = '#fbf1e2'; r.floor = '#cbbfae'; r.light = { amb: 1.15, point: 7, tint: '#fff1d8' };
  const S = { wear: 6 }; /* 白衣服的店员 */
  r.put('big pot stove', bigStove(), -3.3, r.B + 0.44).put('dessert soup counter', sweetCase(), -1.2, -2.0).put('Potted plant', plant(1), -4.95, 3.45);
  DESSERT_TABLES.forEach(([x, z], k) => r.put('small marble table', marbleTable(k), x, z));
  r.ceil('range hood', [bx(-3.3, 2.45, r.B + 0.4, 2.4, 0.45, 0.8, '#b0b6bd')]);
  r.back('menu sign', 0.4, 2.45, 4.4, 0.9, '#3e2723', {}, 0.05); for (let i = 0; i < 4; i++) r.back('menu sign lettering', -1.2 + i * 1.07, 2.45, 0.9, 0.55, ['#fff3e0', '#ffd98a', '#f8bbd0', '#c8e6c9'][i], { glow: true }, 0.08);
  ceilingFan(r, 1.4, 1.0, 2.7);
  r.who(-3.0, -2.74, { staff: true, ry: P, hold: 'cup', ...S }).who(-0.6, -2.78, { staff: true, ry: 0, ...S });
  /* 坐的位置：桌子左边那张凳子上的人面朝右、右边的面朝左 */
  const seat = (k: number, side: -1 | 1): [number, number, number] => [DESSERT_TABLES[k][0] + side * 0.68, DESSERT_TABLES[k][1], side < 0 ? P / 2 : -P / 2];
  r.who(-1.9, -1.25, { ry: P, hold: 'phone' }).sit(...seat(0, -1), { hold: 'cup' }).sit(...seat(1, 1)).sit(...seat(2, -1), { hold: 'cup' }).sit(...seat(4, 1));
  r.exs(...seat(0, 1)).exs(...seat(2, 1), { hold: 'cup' }).exs(...seat(3, -1)).exs(...seat(3, 1), { hold: 'phone' }).ex(0.9, -1.25, { ry: P, hold: 'bag' });
  return r;
}

// ── 咖啡 · 画吧 ──

/** 咖啡吧台（宽 3.4、深 0.7、高 1.05）：深色吧台、木台面，一台咖啡机（亮着小屏，顶上温着三只杯子）、磨豆机、一摞外带杯、两杯做好的 */
function coffeeBar(): Part[] {
  return [...counter(3.4, 0.7, 1.05, '#2f3a40', '#d7b98a'), bx(-0.9, 1.1, -0.05, 0.7, 0.42, 0.5, '#cfd3d8'), bx(-0.9, 1.52, -0.05, 0.66, 0.04, 0.46, '#8a9099'), bx(-0.9, 1.22, 0.203, 0.46, 0.1, 0.006, '#ff7043', { glow: true }),
    ...[-1.1, -0.9, -0.7].map((x) => cy(x, 1.56, -0.05, 0.05, 0.08, '#ffffff')), cy(-0.15, 1.1, 0, 0.09, 0.3, '#22252b'), cy(-0.15, 1.4, 0, 0.13, 0.2, '#6d4c41'),
    cy(0.5, 1.1, 0.1, 0.06, 0.12, BOWL), cy(0.75, 1.1, 0.1, 0.06, 0.12, BOWL), cy(1.3, 1.1, -0.1, 0.07, 0.3, BOWL)];
}

/**
 * 画架桌（桌子 1.3 × 0.75，前面两把椅子朝着桌子）：桌上两个小画架，各撑着一块画到一半的画布（白布上一块颜色）；中间几杯颜料水，每个座位前一块调色板。
 * 画布和画都往后仰一点（rx）：坐着的人看得舒服；画比画布往前挪了 2 厘米，两块面不会贴在一起。
 */
function easelTable(k: number): Part[] {
  const out: Part[] = [...table(1.3, 0.75, 0.74, '#d8c3a0', '#6b5a48')];
  [-0.35, 0.35].forEach((x, i) => { const c = ART[(k * 2 + i) % ART.length];
    out.push(...at(chair('#5d7f8a'), x, 0.62, P), bx(x - 0.13, 0.74, -0.12, 0.025, 0.46, 0.025, '#8a6442', { rx: -0.25 }), bx(x + 0.13, 0.74, -0.12, 0.025, 0.46, 0.025, '#8a6442', { rx: -0.25 }),
      bx(x, 0.86, -0.06, 0.4, 0.3, 0.02, '#fafafa', { rx: -0.15 }), bx(x - 0.05, 0.9, -0.04, 0.22, 0.2, 0.008, c, { rx: -0.15 }),
      bx(x, 0.74, 0.22, 0.2, 0.01, 0.13, '#e8dcc4'), sp(x - 0.05, 0.755, 0.2, 0.02, c), sp(x + 0.05, 0.755, 0.24, 0.02, ART[(k + i + 3) % ART.length])); });
  out.push(cy(-0.06, 0.74, 0, 0.04, 0.08, '#4fc3f7'), cy(0.06, 0.74, 0, 0.04, 0.08, '#e57373'), cy(0, 0.74, 0.12, 0.035, 0.06, '#81c784'));
  return out;
}

/** 作品墙（贴左墙）：一块软木板上三排、每排六幅客人画的小画，白框。整面墙是一件，测试按它数小画 */
function artWall(r: Rm): void {
  const x0 = r.L, parts: Part[] = [{ g: 'box', p: [x0 + 0.015, 2.0, -1.1], s: [0.03, 1.6, 3.6], c: '#d9c4a0' }];
  for (let i = 0; i < 3; i++) for (let k = 0; k < 6; k++) { const y = 1.45 + i * 0.55, z = -2.6 + k * 0.6;
    parts.push({ g: 'box', p: [x0 + 0.025, y, z], s: [0.05, 0.4, 0.5], c: '#f4f4f1' }, { g: 'box', p: [x0 + 0.035, y, z], s: [0.07, 0.32, 0.42], c: ART[(i * 2 + k) % ART.length] }); }
  r.items.push({ n: 'artwork wall', layer: 'wall', parts });
}

/** 四张画架桌的位置：两排两列，排和排之间留一条 1.2 米的过道给老师走 */
export const ART_TABLES: [number, number][] = [[-3.4, -1.0], [-0.6, -1.0], [-3.4, 1.4], [-0.6, 1.4]];

/**
 * 咖啡 · 画吧（11 × 8 × 3.6）。门在右墙 z 2。右后是咖啡吧台，上面一块黑板菜单和一条杯架；左后是颜料架，中间一扇窗；左墙一整面作品墙，左前角一个画册书架；四张画架桌在屋子左半，头顶各一盏吊灯。
 * 咖啡师在吧台后面面朝镜头，老师（店长）沿着两排桌子中间的过道来回走；六个客人坐着画，吧台前一个在点单、一个端着咖啡，作品墙前一个在拍小画。
 */
export function paintCafe(): Rm {
  const r = new Rm(11, 8, 3.6); r.own = true; r.wall = '#f2efe8'; r.floor = '#b28b62'; r.light = { amb: 1.15, point: 7, tint: '#fff2dc' };
  r.put('coffee bar', coffeeBar(), 2.0, -2.7).put('paint rack', shelf(2.0, 1.8, 0.45, '#8a6442', ART, 4), -3.6, r.B + 0.225).put('bookshelf', shelf(1.2, 1.7, 0.35, '#8a6442', ['#f2cc8f', '#3d85c6', '#d1495b', '#81b29a', '#e9e4da'], 4), r.L + 0.175, 3.0, P / 2);
  ART_TABLES.forEach(([x, z], k) => r.put('easel table', easelTable(k), x, z));
  artWall(r); r.window(-1.1, 1.95, 2.2, 1.4);
  r.back('chalkboard menu', 2.0, 2.55, 3.0, 0.9, '#2b3a33', {}, 0.05); for (let i = 0; i < 3; i++) r.back('menu lettering', 1.0 + i * 1.0, 2.55, 0.8, 0.5, ['#ffffff', '#ffd98a', '#c8e6c9'][i], { glow: true }, 0.08);
  r.items.push({ n: 'cup rack', layer: 'wall', parts: [bx(2.0, 1.67, r.B + 0.09, 2.4, 0.06, 0.18, '#8a6442'), ...[1.2, 1.6, 2.0, 2.4, 2.8].map((x) => cy(x, 1.73, r.B + 0.09, 0.05, 0.1, '#ffffff'))] });
  r.ceil('pendant light', ART_TABLES.flatMap(([x, z]) => [bx(x, 2.75, z, 0.02, 0.85, 0.02, '#3b3f4a'), sp(x, 2.65, z, 0.18, '#ffe3a8', { glow: true })]));
  r.who(2.4, -3.5, { staff: true, ry: 0, wear: 7 }).who(-4.3, 0.45, { staff: true, walk: [1.2, 0.45] });
  /* 坐的位置：每张桌子前沿的两把椅子，人面朝桌子（背对镜头），看得见他面前那块画布 */
  const seat = (k: number, side: -1 | 1): [number, number, number] => [ART_TABLES[k][0] + side * 0.35, ART_TABLES[k][1] + 0.62, P];
  r.sit(...seat(0, -1)).sit(...seat(1, 1)).sit(...seat(2, 1)).sit(...seat(3, -1)).who(1.2, -1.95, { ry: P, hold: 'phone' });
  r.exs(...seat(0, 1)).exs(...seat(3, 1)).ex(-4.7, -2.3, { ry: -P / 2, hold: 'phone' }).ex(3.0, -1.95, { ry: P, hold: 'cup' });
  return r;
}

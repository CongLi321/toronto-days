// 茶楼和茶餐厅两间屋子重搭（spec-match.md 3.5 的 M26 两行，单元 M26）。
// 原来这两间都是同一间白色快餐店：茶楼只是换成三张小圆桌、出餐台旁边多一辆点心车，茶餐厅只是多一个面包柜（照片审计判“偏”，截图 match-place-cbd-yumcha.jpg、match-place-hk-chaa.jpg）。
// eatery/tearoom「茶楼」：一间大堂，红地毯、米黄的墙。后墙一面红底金色的龙凤墙（左边一条龙、右边一只凤，中间一颗珠子），六张铺白布的大圆桌，每张一个转盘、六把红椅子，
//   桌上是蒸笼、凤爪、茶壶、一圈茶杯，几张桌上摊着报纸；每张桌子上方挂一盏红灯笼。两辆点心车，推车的阿姨离开车子把点心端到桌边；左墙一扇屏风，门边一个领位台，有人拿着号等位；右墙一块水牌，角上一台饮料柜。
// eatery/chaa「茶餐厅」：薄荷绿的墙。后墙密密的一格格彩色餐牌（左墙也贴了一片），下面是水吧（两只奶茶桶、挂着布袋的冲茶架、开水炉）和面包柜（菠萝包、蛋挞）；
//   四个卡座（绿、棕两色皮座，靠背高过人头）坐了十个搭台吃饭的，伙计拿着单子站在卡座边写；两张小方桌，门边收银台，饮料柜，头上两台吊扇在转。
// 家具的名字沿用别的测试钉着的：茶楼要有“点心车”，茶餐厅要有“面包柜”（venues.test.ts），两间都要有一台“饮料柜”（roomUse.test.ts 的“买瓶水”）。
// 还挂在 eatery 这一种下面，只换样子：行当（店老板、服务员）、热闹程度都对得上，不加种类（加种类会让 VENUE_ROLES 变长，全城的店员都会换人）。
// 屋里不放带字的东西：餐牌、水牌、龙凤墙都是色块和亮条。纯数据，只引 roomKit。规矩由 app/teaHalls.test.ts 查，接线以后 venues.test.ts 也查。
import { P, Rm, at, bx, chair, counter, cy, el, fridge, sp, stool, table, wheel, type Part } from '../roomKit';

const r2 = (n: number): number => Math.round(n * 100) / 100;
/** 站在 (x, z) 的人面朝 (tx, tz) 的朝向（取到千分之一） */
const face = (x: number, z: number, tx: number, tz: number): number => Math.round(Math.atan2(tx - x, tz - z) * 1000) / 1000;
/** 一个能转的椭球（贴在墙上的龙身、凤尾）：rz 是在墙面上转的角度 */
const elz = (x: number, y: number, z: number, rx: number, ry: number, rz: number, c: string, turn: number, o: Partial<Part> = {}): Part => ({ g: 'sph', p: [x, y, z], s: [rx, ry, rz], c, rz: turn, ...o });

// ── 茶楼 ──

/** 六张大圆桌的中心：三列两排；右边留给进门、领位台和饮料柜，后面一条过道停点心车，两排中间一条过道走推车的阿姨 */
export const DIM_TABLES: [number, number][] = [[-5.3, -2.3], [-1.1, -2.3], [3.1, -2.3], [-5.3, 1.9], [-1.1, 1.9], [3.1, 1.9]];
/** 一张大圆桌六把椅子的角度（度，从 +x 往 +z 转），椅子离桌心 CHAIR_R 米 */
export const CHAIR_DEG = [0, 60, 120, 180, 240, 300];
export const CHAIR_R = 1.15;
/** 两辆点心车停的地方：一辆在后墙前的过道，一辆在两排桌子中间的过道；车把在 +x 那头 */
export const CARTS: [number, number][] = [[-3.2, -4.35], [-3.4, -0.2]];
/** 龙凤墙的中心 x（对着中间那一列桌子） */
export const WALL_X = -1.1;
/** 领位台 */
export const DESK = { x: 6.0, z: 4.25 };
const GOLD = '#d4af37', GOLD2 = '#e8c55a', CLOTH = '#fbf7ee', PAPER = '#e9e6dc';

/** 第 k 张大圆桌、deg 度那把椅子的位置，和坐在上面的人朝哪（面朝桌心） */
export const dimSeat = (k: number, deg: number): [number, number, number] => {
  const [cx, cz] = DIM_TABLES[k], a = (deg * P) / 180, x = r2(cx + r2(Math.cos(a) * CHAIR_R)), z = r2(cz + r2(Math.sin(a) * CHAIR_R)); return [x, z, face(x, z, cx, cz)]; };
/** 每张桌子上摊着报纸的那个座位（度）；没写的桌子没有报纸 */
const PAPER_AT: Record<number, number> = { 0: 300, 1: 240, 3: 240, 4: 300, 5: 240 };

/**
 * 一张大圆桌（自己的坐标）：铺到半腰的白台布，中间一个转盘，转盘上两笼点心（各两层竹蒸笼）、一碟凤爪；台布上一把茶壶、六个茶杯（对着六把椅子），有的桌上摊着一张报纸；一圈六把红椅子，金色的腿。
 * 桌上的东西都是圆柱和球，报纸斜着放，不会和别的面贴成一个平面。
 */
function bigTable(k: number): Part[] {
  const out: Part[] = [cy(0, 0, 0, 0.42, 0.03, '#4e342e'), cy(0, 0.03, 0, 0.07, 0.33, '#4e342e'), cy(0, 0.36, 0, 0.9, 0.42, CLOTH), cy(0, 0.78, 0, 0.46, 0.025, '#e6d6b0')];
  for (const [x, z] of [[-0.18, -0.1], [0.16, -0.14]]) out.push(cy(x, 0.805, z, 0.11, 0.06, '#d7b77a'), cy(x, 0.865, z, 0.11, 0.06, '#c9a36b'));
  out.push(cy(0.02, 0.805, 0.2, 0.13, 0.02, '#f4f4f1'), sp(0.02, 0.84, 0.2, 0.06, '#b5651d'));
  out.push(cy(0.6, 0.78, -0.18, 0.09, 0.13, '#f1efe8'), sp(0.6, 0.93, -0.18, 0.045, '#3d6fb6'));
  for (const d of CHAIR_DEG) { const a = (d * P) / 180; out.push(cy(r2(Math.cos(a) * 0.68), 0.78, r2(Math.sin(a) * 0.68), 0.035, 0.05, '#f4f4f1')); }
  const pd = PAPER_AT[k];
  if (pd !== undefined) { const a = (pd * P) / 180, x = r2(Math.cos(a) * 0.62), z = r2(Math.sin(a) * 0.62), turn = Math.round((P / 2 - a) * 1000) / 1000 + 0.25;
    out.push(bx(x, 0.78, z, 0.38, 0.012, 0.27, PAPER, { ry: turn }), bx(x, 0.792, z, 0.28, 0.004, 0.05, '#8d8d8d', { ry: turn })); }
  for (const d of CHAIR_DEG) { const a = (d * P) / 180, x = r2(Math.cos(a) * CHAIR_R), z = r2(Math.sin(a) * CHAIR_R); out.push(...at(chair('#c62828', '#c9a04a'), x, z, face(x, z, 0, 0))); }
  return out;
}

/**
 * 点心车（自己的坐标，长边顺着 x，车把在 +x 那头）：不锈钢的保温车身、底下一层隔板、四个小轮子；车面上三摞竹蒸笼（各三层，带盖），中间那摞冒着一团热气。
 * 车把的两根立柱和横杆同一个颜色；车身、隔板、车面的正面和侧面都错开，不贴成一个面。
 */
function dimsumCart(): Part[] {
  const out: Part[] = [bx(0, 0.16, 0, 1.1, 0.04, 0.56, '#cfd3d8'), bx(0, 0.2, 0, 1.1, 0.6, 0.56, '#b0b6bd'), bx(0, 0.8, 0, 1.16, 0.04, 0.62, '#dfe3e8'),
    bx(0.62, 0.2, -0.24, 0.03, 0.8, 0.03, '#8a9099'), bx(0.62, 0.2, 0.24, 0.03, 0.8, 0.03, '#8a9099'), bx(0.62, 1.0, 0, 0.03, 0.03, 0.51, '#8a9099')];
  for (const [i, k] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) out.push(cy(i * 0.48, 0.1, k * 0.22, 0.02, 0.06, '#8a9099'), { g: 'cyl', p: [i * 0.48, 0.06, k * 0.22], s: [0.06, 0.04, 0.06], c: '#15171c', rx: P / 2 });
  for (const x of [-0.36, 0, 0.36]) { for (let t = 0; t < 3; t++) out.push(cy(x, r2(0.84 + t * 0.08), 0, 0.13, 0.08, t % 2 ? '#c9a36b' : '#d7b77a')); out.push(cy(x, 1.08, 0, 0.12, 0.02, '#b98f62')); }
  out.push(sp(0, 1.22, 0, 0.1, '#f4f4f1'), sp(0.08, 1.36, 0.02, 0.07, '#f4f4f1'));
  return out;
}

/**
 * 龙凤墙（贴后墙，中心 x0）：一块金框红底的大板；左半一条金龙（九节身子顺着 S 形弯、龙头、两只角、三只爪），右半一只金凤（身子、脖子、头、冠羽、两只翅膀、五根长尾羽），
 * 中间一颗发亮的珠子，四角几朵金色的云。金框比红板薄、红板比龙凤薄，一层层往外凸，正面都不在一个平面上；龙凤是扁的椭球，不是方块。
 */
function dragonPhoenix(x0: number, B: number): Part[] {
  const z = B + 0.115, out: Part[] = [bx(x0, 1.45, B + 0.025, 6.4, 2.7, 0.05, '#c9a04a'), bx(x0, 1.57, B + 0.04, 6.16, 2.46, 0.08, '#a3171b')];
  out.push({ g: 'cyl', p: [x0, 2.8, B + 0.1], s: [0.38, 0.04, 0.38], c: '#c9a04a', rx: P / 2 }, { g: 'cyl', p: [x0, 2.8, B + 0.12], s: [0.26, 0.04, 0.26], c: '#ffe08a', rx: P / 2, glow: true });
  const body: [number, number][] = [[-2.75, 2.35], [-2.5, 2.6], [-2.25, 2.85], [-2.0, 3.0], [-1.75, 2.95], [-1.5, 2.75], [-1.25, 2.55], [-1.0, 2.5], [-0.75, 2.62]];
  body.forEach(([dx, y], i) => { const [nx, ny] = body[Math.min(i + 1, body.length - 1)], [px, py] = body[Math.max(i - 1, 0)];
    out.push(elz(r2(x0 + dx), y, z, 0.17, 0.1, 0.03, i % 2 ? GOLD2 : GOLD, Math.round(Math.atan2(ny - py, nx - px) * 1000) / 1000)); });
  out.push(elz(r2(x0 - 0.58), 2.78, z, 0.17, 0.12, 0.03, GOLD, 0.35), elz(r2(x0 - 0.66), 2.97, z, 0.1, 0.025, 0.02, GOLD2, 1.1), elz(r2(x0 - 0.52), 2.98, z, 0.1, 0.025, 0.02, GOLD2, 1.4),
    elz(r2(x0 - 2.95), 2.2, z, 0.14, 0.05, 0.02, GOLD2, 0.9));
  for (const [dx, y] of [[-2.25, 2.66], [-1.5, 2.56], [-1.0, 2.33]]) out.push(elz(r2(x0 + dx), y, z, 0.04, 0.12, 0.02, GOLD, 0.3));
  /* 凤：头朝着珠子 */
  out.push(elz(r2(x0 + 1.5), 2.95, z, 0.3, 0.16, 0.03, GOLD, -0.35), elz(r2(x0 + 1.12), 3.2, z, 0.14, 0.06, 0.03, GOLD2, 0.9), elz(r2(x0 + 0.98), 3.36, z, 0.08, 0.08, 0.03, GOLD, 0),
    elz(r2(x0 + 0.95), 3.5, z, 0.03, 0.08, 0.02, '#f28c28', -0.3), elz(r2(x0 + 1.02), 3.52, z, 0.03, 0.09, 0.02, '#f28c28', 0), elz(r2(x0 + 1.09), 3.49, z, 0.03, 0.08, 0.02, '#f28c28', 0.3),
    elz(r2(x0 + 1.6), 3.3, z, 0.42, 0.13, 0.03, GOLD2, 0.55), elz(r2(x0 + 1.75), 3.15, z, 0.36, 0.11, 0.025, GOLD, 0.3));
  for (let i = 0; i < 5; i++) out.push(elz(r2(x0 + 2.25 + i * 0.05), r2(2.6 - i * 0.12), z, 0.55, 0.06, 0.025, i % 2 ? GOLD : '#f28c28', r2(-0.25 - i * 0.18)));
  for (const [dx, y, r] of [[-2.7, 3.72, 0.14], [2.6, 3.75, 0.13], [-0.6, 1.92, 0.12], [0.7, 1.88, 0.12]]) out.push({ g: 'cyl', p: [r2(x0 + dx), y, B + 0.1], s: [r, 0.04, r], c: '#f0dc9a', rx: P / 2 });
  return out;
}

/** 一盏红灯笼（挂在天花上，身子中心在 y）：一根吊绳、金顶、发亮的红身子、金底、一束金穗子。最低处离地 3.1 米：碰不到人，镜头从前面斜着看过去也不挡后排的人 */
const lantern = (x: number, z: number, y: number, h: number): Part[] => [cy(x, y + 0.4, z, 0.012, r2(h - y - 0.4), '#3a3a3a'), cy(x, y + 0.3, z, 0.14, 0.08, GOLD), { g: 'sph', p: [x, y, z], s: [0.3, 0.34, 0.3], c: '#d32f2f', glow: true },
  cy(x, y - 0.38, z, 0.14, 0.08, GOLD), cy(x, r2(y - 0.7), z, 0.03, 0.32, '#e0b23c')];

/**
 * 屏风（自己的坐标，正面朝 +z）：四扇，一扇朝左偏、一扇朝右偏，折成之字形立着；深色木框，米色的画面，每扇上画一样（远山、梅花、竹子、仙鹤），底下两只脚。
 * 每扇都是斜着的，所以不会和别的面贴成一个平面。高 1.85 米。
 */
function screen(): Part[] {
  const out: Part[] = [], art: Part[][] = [
    [el(0, 0.75, 0.035, 0.16, 0.22, 0.01, '#6f8f6a'), el(0.06, 1.0, 0.035, 0.1, 0.16, 0.01, '#8aa384')],
    [cy(0, 0.4, 0.035, 0.012, 0.9, '#5d4037'), sp(0.05, 1.15, 0.035, 0.05, '#e57373')],
    [cy(-0.06, 0.35, 0.035, 0.015, 1.1, '#558b2f'), el(0.02, 1.2, 0.035, 0.1, 0.03, 0.01, '#7cb342')],
    [el(0, 1.0, 0.035, 0.1, 0.06, 0.01, '#f4f4f1'), el(0.06, 1.12, 0.035, 0.03, 0.08, 0.01, '#c62828')]];
  for (let i = 0; i < 4; i++) {
    const panel: Part[] = [bx(0, 0.1, 0, 0.5, 1.75, 0.04, '#4e2a1e'), bx(0, 0.25, 0, 0.4, 1.45, 0.05, '#efe3c8'), bx(-0.18, 0, 0, 0.06, 0.1, 0.14, '#4e2a1e'), bx(0.18, 0, 0, 0.06, 0.1, 0.14, '#4e2a1e'), ...art[i]];
    out.push(...at(panel, r2((i - 1.5) * 0.47), 0, i % 2 ? -0.35 : 0.35));
  }
  return out;
}

/** 水牌（贴右墙，中心 z、y）：深色木框，红底，五条竖着的金色字条（不写字） */
const waterBoard = (R: number, z: number): Part[] => [bx(R - 0.025, 1.3, z, 0.05, 2.0, 1.4, '#5d2a1a'), bx(R - 0.04, 1.4, z, 0.08, 1.8, 1.24, '#b71c1c'),
  ...[0, 1, 2, 3, 4].map((i) => bx(R - 0.05, 1.6, r2(z - 0.5 + i * 0.25), 0.1, 1.35, 0.12, '#ffd36a'))];

/** 领位台（自己的坐标，正面朝 +z）：深色木身、金色台面，前面一块红布，台上一台出号的小机器 */
const hostDesk = (): Part[] => [bx(0, 0, 0, 0.8, 1.0, 0.5, '#6d3b26'), bx(0, 1.0, 0, 0.86, 0.04, 0.56, '#c9a04a'), bx(0, 0.3, 0.253, 0.6, 0.55, 0.012, '#b71c1c'),
  bx(0.22, 1.04, -0.05, 0.2, 0.14, 0.16, '#e9edf0'), bx(0.22, 1.12, 0.035, 0.12, 0.04, 0.01, '#39e58c', { glow: true })];

/** eatery/tearoom「茶楼」：16 × 10 × 4.6，门在右墙 z = 3 */
export function dimsumHall(): Rm {
  const r = new Rm(16, 10, 4.6);
  r.wall = '#efdcb4'; r.floor = '#7d2a26'; r.light = { amb: 1.08, point: 7, tint: '#ffe2b8' }; r.lamp = false; r.own = true;
  r.put('dragon and phoenix wall', dragonPhoenix(WALL_X, r.B), 0, 0, 0, 'wall');
  DIM_TABLES.forEach(([x, z], k) => r.put('big round table', bigTable(k), x, z));
  /* 每张桌子上方一盏红灯笼 */
  for (const [x, z] of DIM_TABLES) r.ceil('red lantern', lantern(x, z, 3.8, r.h));
  CARTS.forEach(([x, z]) => r.put('dim sum cart', dimsumCart(), x, z));
  /* 屏风立在左墙前，正面朝屋里 */
  r.put('Folding screen', screen(), -7.5, -0.2, P / 2);
  r.put('drink cooler', fridge(), 7.3, r.B + 0.33);
  r.put('specials board', waterBoard(r.R, -1.8), 0, 0, 0, 'wall');
  /* 领位台正面朝着屋里（朝左），等位的人站在它前面 */
  r.put('host stand', hostDesk(), DESK.x, DESK.z, -P / 2);

  /* 上班的两位排在最前面（行当表：店老板、服务员），都是推点心车的阿姨：站在自己车子的车把旁边，端着一摞蒸笼走到桌子边，再走回来 */
  r.who(-2.1, -4.35, { staff: true, ry: -P / 2, wear: 8, hold: 'box', walk: [3.4, -4.35, 0] });
  r.who(-2.3, -0.2, { staff: true, ry: -P / 2, wear: 8, hold: 'box', walk: [2.2, -0.2, P] });
  /* 有名有姓的客人：四个坐着饮茶（两个端着茶杯），一个在领位台边拿着号等位 */
  for (const [k, d, cup] of [[1, 240, 1], [3, 300, 0], [4, 240, 0], [5, 300, 1]] as const) { const [x, z, ry] = dimSeat(k, d); r.sit(x, z, ry, cup ? { hold: 'cup' } : {}); }
  r.who(5.0, 3.7, { ry: face(5.0, 3.7, DESK.x, DESK.z), hold: 'phone' });
  /* 背景人：十七个坐着的老街坊（加上面四个，一共二十一个，每张桌子三四个），一个也在等位 */
  const full: [number, number][] = [[0, 240], [0, 300], [0, 0], [0, 120], [1, 300], [1, 180], [2, 240], [2, 300], [2, 60], [2, 180], [3, 240], [3, 0], [4, 300], [4, 120], [4, 180], [5, 240], [5, 60]];
  full.forEach(([k, d], i) => { const [x, z, ry] = dimSeat(k, d); r.exs(x, z, ry, i % 5 === 2 ? { hold: 'cup' } : {}); });
  r.ex(4.9, 4.5, { ry: face(4.9, 4.5, DESK.x, DESK.z) });
  return r;
}

// ── 茶餐厅 ──

/** 四个卡座的中心：两列两排，左边那列的靠背贴着左墙 */
export const BOOTHS: [number, number][] = [[-5.4, -0.9], [-5.4, 1.5], [-2.2, -0.9], [-2.2, 1.5]];
/** 一个卡座的四个座位（卡座自己的坐标）：左边长凳两个、右边长凳两个，隔着桌子面对面 */
export const BOOTH_SEATS: [number, number][] = [[-0.72, -0.3], [-0.72, 0.3], [0.72, -0.3], [0.72, 0.3]];
/** 两种皮座的颜色：绿、棕 */
export const LEATHER = ['#2e6b4f', '#7a4a2e'];
/** 水吧（靠后墙，冲奶茶的站在它和后墙之间）、面包柜、两张小方桌 */
export const BAR = { x: -3.2, z: -2.9 }, BAKERY = { x: 0, z: -3.82 };
export const SMALL_TABLES: [number, number][] = [[2.6, -0.9], [2.6, 1.5]];
/** 两台吊扇的位置（x、z）和高度 */
export const FANS: [number, number][] = [[-3.8, 0.3], [2.6, 0.3]];
export const FAN_Y = 3.0;
const MENU = ['#fff176', '#ff8a80', '#a5d6a7', '#ffffff', '#ffcc80', '#80deea'];

/** 第 k 个卡座第 i 个座位的位置，和坐在上面的人朝哪（隔着桌子朝对面） */
export const boothSeat = (k: number, i: number): [number, number, number] => { const [x, z] = BOOTHS[k], [sx, sz] = BOOTH_SEATS[i]; return [r2(x + sx), r2(z + sz), sx < 0 ? P / 2 : -P / 2]; };

/**
 * 一个卡座（自己的坐标）：两条长凳隔着一张大理石面的小桌面对面，长凳的靠背高到 1.1 米（k 单数是棕色皮、双数是绿色皮）；桌上两杯奶茶、两碟吃的、一个糖罐。
 * 长凳的座和靠背同一个颜色；桌上的东西都是圆柱和球。
 */
function booth(k: number): Part[] {
  const c = LEATHER[k % 2], out: Part[] = [bx(-0.72, 0, 0, 0.5, 0.45, 1.2, c), bx(-0.99, 0.45, 0, 0.12, 0.65, 1.2, c), bx(0.72, 0, 0, 0.5, 0.45, 1.2, c), bx(0.99, 0.45, 0, 0.12, 0.65, 1.2, c),
    cy(0, 0, 0, 0.22, 0.03, '#6b7078'), cy(0, 0.03, 0, 0.05, 0.66, '#6b7078'), bx(0, 0.69, 0, 0.7, 0.04, 1.05, '#f1ede4')];
  out.push(cy(-0.2, 0.73, -0.3, 0.045, 0.1, '#d9b48a'), cy(0.2, 0.73, 0.28, 0.045, 0.1, '#d9b48a'), cy(-0.12, 0.73, 0.22, 0.12, 0.015, '#f4f4f1'), el(-0.12, 0.77, 0.22, 0.07, 0.04, 0.07, '#e0a43c'),
    cy(0.13, 0.73, -0.25, 0.12, 0.015, '#f4f4f1'), sp(0.13, 0.76, -0.25, 0.06, k % 2 ? '#f2c94c' : '#c0602a'), cy(0, 0.73, 0, 0.04, 0.09, '#e9edf0'));
  return out;
}

/**
 * 水吧（自己的坐标，正面朝 +z）：绿瓷砖的柜身、不锈钢台面；台上两只奶茶桶（带龙头）、一个冲茶架（两根立柱一根横杆，挂着两只棕色的布袋，下面一口锅）、一台开水炉、一把不锈钢壶、三杯冲好的奶茶。
 */
function teaBar(): Part[] {
  return [...counter(2.8, 0.65, 1.0, '#2f6d55', '#cfd3d8'),
    cy(-1.0, 1.05, -0.05, 0.17, 0.46, '#d9dde2'), cy(-0.6, 1.05, -0.05, 0.17, 0.46, '#c3c8ce'), bx(-1.0, 1.15, 0.14, 0.04, 0.04, 0.06, '#8a9099'), bx(-0.6, 1.15, 0.14, 0.04, 0.04, 0.06, '#8a9099'),
    cy(0.1, 1.05, -0.12, 0.015, 0.6, '#8a9099'), cy(0.6, 1.05, -0.12, 0.015, 0.6, '#8a9099'), wheel(0.35, 1.64, -0.12, 0.015, 0.54, '#8a9099'),
    el(0.25, 1.4, -0.12, 0.08, 0.15, 0.08, '#a0522d'), el(0.45, 1.4, -0.12, 0.08, 0.15, 0.08, '#8d4b2a'), cy(0.35, 1.05, -0.12, 0.14, 0.14, '#8a9099'),
    bx(1.05, 1.05, -0.08, 0.5, 0.55, 0.4, '#b0b6bd'), { g: 'cyl', p: [1.05, 1.42, 0.125], s: [0.07, 0.02, 0.07], c: '#f4f4f1', rx: P / 2 },
    cy(0.78, 1.05, 0.18, 0.06, 0.16, '#cfd3d8'), ...[-0.25, -0.1, 0.05].map((x) => cy(x, 1.05, 0.2, 0.04, 0.1, '#d9b48a'))];
}

/**
 * 面包柜（自己的坐标，正面朝 +z）：米色柜身、不锈钢台面，后面一块发亮的灯板，四根细柱撑着绿色的顶；下层四个菠萝包（金黄的面包顶一层酥皮），上层一块隔板上五个蛋挞（酥皮托着黄色的蛋）。
 * 正面敞着（方块不透明，画成玻璃会把面包挡住）。灯板和细柱的侧面错开半厘米以上，不贴成一个面。
 */
function breadCase(): Part[] {
  const out: Part[] = [bx(0, 0, 0, 1.5, 0.8, 0.7, '#e9dfc9'), bx(0, 0.8, 0, 1.52, 0.03, 0.72, '#cfd3d8'), bx(0, 0.83, -0.33, 1.46, 0.62, 0.04, '#fff3d6', { glow: true }),
    bx(0, 1.13, -0.02, 1.4, 0.025, 0.6, '#dfe3e8'), bx(0, 1.45, 0, 1.52, 0.05, 0.72, '#2e6b4f'), ...[[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([i, k]) => bx(i * 0.74, 0.83, k * 0.34, 0.03, 0.62, 0.03, '#cfd3d8'))];
  for (const x of [-0.5, -0.17, 0.17, 0.5]) out.push(el(x, 0.88, 0.08, 0.08, 0.05, 0.08, '#e0a43c'), el(x, 0.915, 0.08, 0.065, 0.03, 0.065, '#f3c96b'));
  for (const x of [-0.52, -0.26, 0, 0.26, 0.52]) out.push(cy(x, 1.155, 0.05, 0.065, 0.03, '#c98a3e'), cy(x, 1.17, 0.05, 0.05, 0.02, '#ffd54f'));
  return out;
}

/** 收银台（自己的坐标，正面朝 +z）：木身、浅色台面，一台收银机（带一块亮屏）、一罐糖 */
const till = (): Part[] => [...counter(1.3, 0.6, 1.0, '#7a5a3e', '#d9d4c8'), bx(0.25, 1.05, -0.05, 0.36, 0.16, 0.3, '#2b2f36'), bx(0.25, 1.21, -0.12, 0.3, 0.18, 0.02, '#9fd8ff', { glow: true }), cy(-0.3, 1.05, 0.05, 0.08, 0.18, '#ffcc80')];
/** 一张小方桌（自己的坐标）：大理石面，四边各一张圆凳；桌上一杯奶茶、一碗面 */
const smallTable = (): Part[] => [...table(0.75, 0.75, 0.74, '#f1ede4', '#6b7078'), ...[[0, -0.6], [0, 0.6], [-0.6, 0], [0.6, 0]].flatMap(([x, z]) => at(stool('#b23a3a'), x, z)),
  cy(0.18, 0.74, 0.12, 0.045, 0.1, '#d9b48a'), cy(-0.1, 0.74, -0.08, 0.13, 0.07, '#f4f4f1'), sp(-0.1, 0.8, -0.08, 0.08, '#f2d16b')];
/** 一台吊扇：中间一个轴，三片扇叶 */
const fanBlades = (): Part[] => [cy(0, -0.06, 0, 0.12, 0.12, '#6b7078'), ...[0, 1, 2].map((i) => bx(0, -0.02, 0, 1.6, 0.02, 0.16, '#e9e4da', { ry: (i * P) / 3 }))];

/** 一片餐牌（贴在一面墙上）：深绿的底板，上面 rows 行 cols 列一条条彩色的纸条。side 'back' 贴后墙（c 是中心 x），'left' 贴左墙（c 是中心 z） */
function menuWall(side: 'back' | 'left', wallAt: number, c: number, y: number, rows: number, cols: number): Part[] {
  const sw = 0.6, sh = 0.2, gx = 0.68, gy = 0.29, W = r2(cols * gx + 0.12), H = r2(rows * gy + 0.14), out: Part[] = [];
  const put = (u: number, v: number, w: number, h: number, t: number, col: string) => out.push(side === 'back' ? bx(r2(c + u), v, wallAt + t / 2, w, h, t, col) : bx(wallAt + t / 2, v, r2(c + u), t, h, w, col));
  put(0, y, W, H, 0.05, '#20463a');
  for (let i = 0; i < rows; i++) for (let k = 0; k < cols; k++) put(r2((k - (cols - 1) / 2) * gx), r2(y + 0.07 + i * gy + (gy - sh) / 2), sw, sh, 0.08, MENU[(i * 4 + k * 7) % MENU.length]);
  return out;
}

/** eatery/chaa「茶餐厅」：13 × 8.4 × 3.6，门在右墙 z = 2.2 */
export function chaaRoom(): Rm {
  const r = new Rm(13, 8.4, 3.6);
  r.wall = '#dfeee4'; r.floor = '#bdb5a6'; r.light = { amb: 1.12, point: 7, tint: '#fff8ec' }; r.lamp = false; r.own = true;
  r.put('menu wall', menuWall('back', r.B, -1.75, 1.8, 4, 8), 0, 0, 0, 'wall');
  r.put('menu wall', menuWall('left', r.L, 0.3, 1.95, 3, 6), 0, 0, 0, 'wall');
  r.put('drinks bar', teaBar(), BAR.x, BAR.z);
  r.put('bakery case', breadCase(), BAKERY.x, BAKERY.z);
  r.put('drink cooler', fridge(), 1.6, r.B + 0.33);
  r.put('checkout counter', till(), 5.35, 3.6, P);
  BOOTHS.forEach(([x, z], k) => r.put('booth seat', booth(k), x, z));
  for (const [x, z] of SMALL_TABLES) r.put('small square table', smallTable(), x, z);
  for (const [x, z] of FANS) r.ceil('ceiling fan rod', [bx(x, FAN_Y, z, 0.04, r2(r.h - FAN_Y), 0.04, '#6b7078')]).move(fanBlades(), [x, FAN_Y, z], [x, FAN_Y, z], 1, { spin: 4 });
  for (const [x, z] of [[-0.6, -1.9], [-3.8, 2.7], [2.6, 2.8]]) r.ceil('fluorescent light', [bx(x, 3.5, z, 1.2, 0.05, 0.12, '#f4fbff', { glow: true }), bx(x, 3.55, z, 1.3, 0.03, 0.18, '#cfd3d8')]);

  /* 上班的两位排在最前面（行当表：店老板、服务员）：老板在水吧后面冲奶茶，伙计拿着单子站在卡座边写 */
  r.who(BAR.x, -3.75, { staff: true, ry: 0, wear: 6, hold: 'cup' });
  r.who(-2.2, -2.05, { staff: true, ry: 0, wear: 7, hold: 'phone' });
  /* 有名有姓的客人：四个坐在卡座里，一个在面包柜前买菠萝包 */
  for (const [k, i] of [[0, 0], [1, 1], [2, 2], [3, 3]]) { const [x, z, ry] = boothSeat(k, i); r.sit(x, z, ry); }
  r.who(BAKERY.x, -2.9, { ry: P, hold: 'bag' });
  /* 背景人：六个坐在卡座里（加上面四个，十个搭台吃饭的），一个坐小方桌，一个在收银台前等外卖 */
  for (const [k, i] of [[0, 1], [0, 2], [1, 2], [2, 0], [2, 3], [3, 0]]) { const [x, z, ry] = boothSeat(k, i); r.exs(x, z, ry, i === 3 ? { hold: 'cup' } : {}); }
  r.exs(r2(SMALL_TABLES[0][0] + 0.6), SMALL_TABLES[0][1], -P / 2);
  r.ex(4.6, 2.75, { ry: 0, hold: 'bag' });
  return r;
}

// 自来水厂和大多地区云计算中心的两间屋子（spec-match.md 3.2 最后两行，单元 M5）。
// 原来两处进去都是电厂的控制室：自来水厂只把屏上的亮条换成蓝色，云计算中心是一间控制室加一个机柜。地标卡上说“看水是怎么变干净的”“机房一年到头十八度”，屋里一样都对不上。
// control/water「净水车间」：左半一个圆形沉淀池，刮泥桥架在池上绕着中心慢慢转；后墙右边三格滤池（两格满水，中间那格放空了、露出砂层）；后墙上方一蓝一绿两根粗管；
//   两台立着手轮的阀门、化验台和取样瓶架、一张小控制台，右墙一张发亮的流程图。讲解员带人看池子，戴安全帽的巡检员沿着池子前面走。
// control/datacenter「机房」：三排机柜，每排 6 个，排顺着进深摆（镜头看得进过道），A、B 两排面对面夹着一条贴地的蓝色冷通道；左墙三台精密空调，后左角一排红色消防气瓶，
//   机柜上方黄色走线架；右边的值班台对着后墙的监控大屏；巡检机器人在热通道里来回，技术员在一个打开的机柜前换硬盘。
// 还是挂在 control 这一种下面、只加变体：行当（值班长、运行值班员）、热闹程度都说得过去，不用加种类（加种类会让 VENUE_ROLES 变长，全城的店员都会换人）。电厂那间（不带变体的 control）一行不动。
// 屋里不放带字的东西：流程图、水质屏、监控大屏都是色块和亮条。纯数据，只引 roomKit。规矩由 app/plantRooms.test.ts 查，接线以后 venues.test.ts 也查。
import { P, Rm, at, benchSeat, bx, cy, gchair, lift, monitor, plant, sp, wheel, type Part } from '../roomKit';

/** 站在 (x, z) 的人面朝 (tx, tz) 的朝向（取到千分之一） */
const face = (x: number, z: number, tx: number, tz: number): number => Math.round(Math.atan2(tx - x, tz - z) * 1000) / 1000;
const r2 = (n: number): number => Math.round(n * 100) / 100;

// ── 自来水厂 · 净水车间 ──

/** 水面和砂层的颜色（测试拿它认滤池里露出来的是水还是砂） */
export const WATER = '#7fc4e6', SAND = '#d8c08e';
const CON = '#b9bcbf', RAIL = '#f2c200';
/** 沉淀池：圆心，池壁外圈半径（直径 5.2）、池壁高、水面高；栏杆一圈的半径在池壁外面，刮泥桥转起来碰不到 */
export const POOL = { x: -4.6, z: -1.4, r: 2.6, h: 1.0, water: 0.9, fence: 3.0 };
/** 刮泥桥一秒转多少（弧度）：差不多一分钟转一圈，看得出在动，又不晃眼 */
export const BRIDGE_SPIN = 0.12;

/**
 * 圆形沉淀池（在自己的坐标里，圆心在原点）：池子里是一层水，水面比池壁低 0.1 米；池壁是十二段斜着拼成的一圈（段和段之间转开半格，没有正对着镜头的面，不会和别的东西闪）；
 * 中间一根柱子露出水面，刮泥桥就架在它上面转；池壁外面一圈八根黄色栏杆柱，上下两道横杆。
 */
function settlingPool(): Part[] {
  const R = POOL.r - 0.08, out: Part[] = [cy(0, 0, 0, 2.55, 0.86, '#8f9396'), cy(0, 0.86, 0, 2.5, POOL.water - 0.86, WATER), cy(0, 0, 0, 0.22, 1.1, '#9ea3a8')];
  for (let k = 0; k < 12; k++) { const a = P / 12 + (k * P) / 6; out.push({ g: 'box', p: [R * Math.sin(a), POOL.h / 2, R * Math.cos(a)], s: [1.36, POOL.h, 0.16], c: CON, ry: a }); }
  /* 栏杆：柱子在正前、正后、正左、正右和四个斜角；横杆架在两根柱子中间，所以横杆都是斜着的 */
  const F = POOL.fence, mid = F * Math.cos(P / 8), bar = 2 * F * Math.sin(P / 8);
  for (let k = 0; k < 8; k++) {
    const b = (k * P) / 4, c = b + P / 8; out.push(cy(F * Math.sin(b), 0, F * Math.cos(b), 0.04, 1.12, RAIL));
    for (const y of [0.55, 1.07]) out.push({ g: 'box', p: [mid * Math.sin(c), y, mid * Math.cos(c)], s: [bar, 0.04, 0.04], c: RAIL, ry: c });
  }
  return out;
}
/**
 * 刮泥桥（会动的东西，绕池子中心转）：一条 4.9 米的桥面、两道扶手，一头一个橙色的驱动箱，桥下两片刮板伸进水里。
 * 桥面最远到 2.46 米：比池壁里沿远一点，但桥面底在 1.1 米、池壁顶只有 1.0，转过去碰不到；栏杆在 3.0 米，更碰不到。
 */
function scraperBridge(): Part[] {
  const out: Part[] = [cy(0, 1.1, 0, 0.3, 0.3, '#3a3d45'), bx(0, 1.1, 0, 4.9, 0.1, 0.5, '#4f6d8f'), bx(2.15, 1.2, 0, 0.45, 0.35, 0.44, '#ff8f00'),
    bx(-1.3, 0.8, 0, 2.0, 0.3, 0.04, '#3a3d45'), bx(1.0, 0.8, 0, 1.6, 0.3, 0.04, '#3a3d45')];
  for (const z of [-0.23, 0.23]) { out.push(bx(0, 1.55, z, 4.9, 0.04, 0.03, RAIL)); for (const x of [-2.3, -1.15, 1.15]) out.push(bx(x, 1.2, z, 0.03, 0.35, 0.03, RAIL)); }
  return out;
}
/**
 * 一格滤池（在自己的坐标里 2.0 × 1.6、池壁高 1.0）：四面池壁，里面一层砂（顶在 0.72）。full：砂上面是一层水（顶在 0.9）；
 * 不 full 的那一格放空了在反冲洗：露出砂层，中间一道排水槽。三格并排，一眼看得出“水”和“砂”两种颜色。
 */
function filterBed(full: boolean): Part[] {
  return [bx(0, 0, -0.74, 2.0, 1.0, 0.12, CON), bx(0, 0, 0.74, 2.0, 1.0, 0.12, CON), bx(-0.94, 0, 0, 0.12, 1.0, 1.36, CON), bx(0.94, 0, 0, 0.12, 1.0, 1.36, CON),
    bx(0, 0, 0, 1.76, 0.72, 1.36, SAND), full ? bx(0, 0.72, 0, 1.76, 0.18, 1.36, WATER) : bx(0, 0.72, 0, 0.26, 0.2, 1.36, CON)];
}
/** 阀门（在自己的坐标里约 0.6 × 0.5）：底板、一截蓝色立管和一段横管、阀体，阀杆朝前伸出来，顶着一个立着的红色手轮（八段轮缘、十字轮辐） */
function valve(): Part[] {
  const red = '#c62828', out: Part[] = [bx(0, 0, 0, 0.6, 0.06, 0.5, '#6b7078'), cy(0, 0.06, -0.1, 0.11, 0.84, '#1e88e5'), wheel(0, 0.62, -0.1, 0.1, 0.6, '#1e88e5'), bx(0, 0.5, -0.1, 0.3, 0.26, 0.28, '#455a64'),
    { g: 'cyl', p: [0, 0.63, 0.12], s: [0.025, 0.2, 0.025], c: '#8a9099', rx: P / 2 }, bx(0, 0.61, 0.25, 0.46, 0.04, 0.03, red), bx(0, 0.39, 0.25, 0.03, 0.48, 0.03, red),
    { g: 'cyl', p: [0, 0.63, 0.25], s: [0.05, 0.06, 0.05], c: '#3a3d45', rx: P / 2 }];
  for (let k = 0; k < 8; k++) { const t = (k * P) / 4; out.push({ g: 'box', p: [0.24 * Math.cos(t), 0.63 + 0.24 * Math.sin(t), 0.25], s: [0.21, 0.04, 0.04], c: red, rz: t + P / 2 }); }
  return out;
}
/** 小控制台（在自己的坐标里 1.7 宽）：台上两台显示器、一条亮着的状态条，前面一把椅子（值班的人朝后墙坐，屏幕朝镜头） */
const smallConsole = (): Part[] => [bx(0, 0, -0.15, 1.6, 0.74, 0.7, '#39414f'), bx(0, 0.74, -0.15, 1.7, 0.04, 0.76, '#22262f'), ...at(lift(monitor('#9fd8ff'), 0.78), -0.4, -0.35),
  ...at(lift(monitor('#c8f7d8'), 0.78), 0.4, -0.35), bx(0, 0.78, 0.08, 0.9, 0.02, 0.14, '#29b6f6', { glow: true }), ...at(gchair('#3d6fb4'), 0, 0.62, P)];
/** 化验台（在自己的坐标里 2.6 × 0.7、台面 0.9 高）：白柜身、黑台面，台上一排样品瓶（清的和浑的错开）、一台显微镜、一块亮着的屏 */
function labBench(): Part[] {
  const out: Part[] = [bx(0, 0, 0, 2.6, 0.86, 0.7, '#e8ecef'), bx(0, 0.86, 0, 2.68, 0.04, 0.78, '#37474f'),
    bx(0.45, 0.9, 0.05, 0.2, 0.03, 0.24, '#f4f4f1'), bx(0.45, 0.93, -0.05, 0.05, 0.32, 0.05, '#f4f4f1'), bx(0.45, 1.02, 0.04, 0.14, 0.02, 0.12, '#22252b'),
    { g: 'cyl', p: [0.45, 1.2, 0], s: [0.028, 0.16, 0.028], c: '#22252b', rx: 0.35 }, ...at(lift(monitor('#7fe3c4'), 0.9), 0.95, -0.12)];
  for (let k = 0; k < 8; k++) out.push(cy(r2(-1.15 + k * 0.15), 0.9, -0.08, 0.035, 0.16, k % 3 === 2 ? '#d8cfa8' : '#cfe8f2'));
  return out;
}
/** 取样瓶架（在自己的坐标里 0.9 × 0.4、1.3 高）：两根立柱、三层隔板，每层四只取样瓶 */
function bottleRack(): Part[] {
  const out: Part[] = [bx(-0.43, 0, 0, 0.04, 1.3, 0.4, '#8a9099'), bx(0.43, 0, 0, 0.04, 1.3, 0.4, '#8a9099')];
  for (const y of [0.3, 0.7, 1.1]) { out.push(bx(0, y, 0, 0.82, 0.03, 0.38, '#cfd3d8')); for (let k = 0; k < 4; k++) out.push(cy(r2(-0.3 + k * 0.2), y + 0.03, 0, 0.05, 0.2, k % 2 ? '#d8cfa8' : '#cfe8f2')); }
  return out;
}

/**
 * 自来水厂 · 净水车间（control/water）：17 × 10 × 6 米，门在右墙 z = 3.0。
 * 左半沉淀池；后墙右边三格滤池，滤池上方挂两根粗管；右半中间一张小控制台，右前化验台和取样瓶架；右墙流程图；左前一条给参观的人歇脚的长凳。
 * 右前角（门这一侧）空着：玩家进门站的地方、装扮放摆设的地方都在那儿。
 */
export function waterPlant(): Rm {
  const r = new Rm(17, 10, 6); r.own = true; r.lamp = false; r.wall = '#d6dadd'; r.floor = '#9a9c98'; r.light = { amb: 1.05, point: 7, tint: '#eaf4ff' };
  r.put('settling tank', settlingPool(), POOL.x, POOL.z);
  ([[1.1, true], [3.3, false], [5.5, true]] as [number, boolean][]).forEach(([x, full]) => r.put('filter bed', filterBed(full), x, -4.0));
  r.put('valve', valve(), -0.7, -4.2).put('valve', valve(), 7.2, -4.2);
  r.put('control console', smallConsole(), 4.6, -1.0).put('testing bench', labBench(), 2.4, 2.0).put('sample bottle rack', bottleRack(), 4.35, 2.0).put('bench', benchSeat(2.0, '#8a6442'), -5.8, 4.0);
  /* 后墙上方：蓝、绿两根粗管挂在 3.2 米高（中心），搭在五个托架上；下面一块水质屏（几条亮条，不写字） */
  r.ceil('pipe rack', [wheel(0.4, 3.2, -4.75, 0.16, 15.6, '#1e88e5'), wheel(0.4, 3.2, -4.3, 0.16, 15.6, '#43a047'), ...[-6.6, -3.4, -0.2, 3.0, 6.2].map((x) => bx(x, 2.98, -4.5, 0.08, 0.06, 1.0, '#6b7078'))]);
  r.back('water quality screen', 3.3, 2.3, 2.6, 0.9, '#0f2a3a', {}, 0.05);
  ([[1.6, '#39e58c'], [1.1, '#4fc3f7'], [1.9, '#39e58c'], [0.8, '#ffd54f']] as [number, string][]).forEach(([w, c], k) => r.back('water quality screen', r2(2.2 + w / 2), r2(2.6 - k * 0.2), w, 0.06, c, { glow: true }, 0.08));
  /* 右墙：一张发亮的流程图——原水、沉淀、过滤、清水四格，中间一条亮线连起来 */
  r.right('process diagram', -1.2, 2.3, 3.6, 1.5, '#12303f', {}, 0.05).right('process diagram', -1.2, 2.3, 2.4, 0.06, '#4fc3f7', { glow: true }, 0.07);
  ['#a1887f', '#4fc3f7', '#81d4fa', '#e1f5fe'].forEach((c, k) => r.right('process diagram', r2(-2.4 + k * 0.8), 2.3, 0.56, 0.44, c, { glow: true }, 0.09));
  /* 高处：两排八盏工矿灯（不要普通的长条顶灯） */
  const lamps: Part[] = [];
  for (const x of [-5.4, -1.8, 1.8, 5.4]) for (const z of [-2.0, 2.2]) lamps.push(cy(x, 5.4, z, 0.015, 0.6, '#3a3d45'), cy(x, 5.2, z, 0.32, 0.2, '#5f6b75'), cy(x, 5.17, z, 0.26, 0.03, '#fff6dc', { glow: true }));
  r.ceil('high bay light', lamps);
  /* 人：上班的两位排在最前面——值班员坐在控制台前，化验员站在化验台后面、手里拿着一杯水样；
     讲解员拿着话筒对着三个参观的人，参观的人都朝着池子；戴安全帽的巡检员沿着池子前面走；一个工人拿扳手守在阀门边 */
  r.sit(4.6, -0.38, P, { staff: true }).who(2.4, 1.25, { staff: true, ry: 0, hold: 'cup' });
  const guide: [number, number] = [-1.05, 1.4], group: [number, number][] = [[-2.5, 2.65], [-1.65, 2.85], [-0.8, 2.65]];
  r.who(guide[0], guide[1], { hold: 'mic', ry: face(guide[0], guide[1], group[1][0], group[1][1]) });
  r.who(-6.9, 2.3, { walk: [-3.4, 2.3], hat: 'helmet:#f2c200' }).who(7.2, -3.3, { ry: P, hold: 'wrench', hat: 'helmet:#1e88e5' });
  r.who(group[0][0], group[0][1], { ry: face(group[0][0], group[0][1], POOL.x, POOL.z), hold: 'phone' });
  for (const [x, z] of group.slice(1)) r.ex(x, z, { ry: face(x, z, POOL.x, POOL.z) });
  r.exs(-5.8, 4.0, P).ex(7.8, -1.2, { ry: P / 2 });
  /* 会动的：刮泥桥绕着池子中心慢慢转 */
  r.move(scraperBridge(), [POOL.x, 0, POOL.z], [POOL.x, 0, POOL.z], 1, { spin: BRIDGE_SPIN });
  return r;
}

// ── 大多地区云计算中心 · 机房 ──

/** 三排机柜：每排中心的 x 和朝向（+1 正面朝 +x，-1 朝 -x）。A、B 面对面夹着冷通道，B、C 背靠背夹着热通道（巡检机器人走这条），C 的正面朝着前面的过道 */
export const ROWS: [number, 1 | -1][] = [[-5.2, 1], [-2.8, -1], [-0.8, 1]];
/** 每排 6 个，顺着进深一个挨一个：第 k 个的中心 z（从后往前） */
export const rackZ = (k: number): number => r2(-3.7 + k * 0.6);
/** 打开着、技术员正在换硬盘的那一个：第几排、第几个 */
export const OPEN_RACK = { row: 2, k: 2 };
const LEDS = ['#39e58c', '#3fd0ff', '#ffb300'];

/** 一个机柜（在自己的坐标里 0.6 宽、1.0 深、2.0 高，正面朝 +z）：深色柜身、一扇略浅的柜门，门上两列一点点发亮的指示灯，顶上一条状态灯。k 让颜色错开 */
function rack(k: number): Part[] {
  const out: Part[] = [bx(0, 0, 0, 0.6, 2.0, 1.0, '#1d2129'), bx(0, 0.06, 0.505, 0.54, 1.88, 0.01, '#2c323c'), bx(0, 1.78, 0.513, 0.36, 0.04, 0.006, LEDS[k % 3], { glow: true })];
  for (let i = 0; i < 6; i++) for (const [j, x] of [[0, -0.16], [1, 0.16]] as [number, number][]) out.push(bx(x, r2(0.3 + i * 0.24), 0.513, 0.06, 0.03, 0.006, LEDS[(k + i + j) % 3], { glow: true }));
  return out;
}
/** 打开的机柜：柜门卸了，看得见一层层服务器（每台一点灯，第五台是黄的），第五台的硬盘托架拉出来一半 */
function openRack(): Part[] {
  const out: Part[] = [bx(0, 0, -0.05, 0.6, 2.0, 0.9, '#1d2129'), bx(-0.28, 0, 0.45, 0.04, 2.0, 0.1, '#1d2129'), bx(0.28, 0, 0.45, 0.04, 2.0, 0.1, '#1d2129'), bx(0, 0.92, 0.56, 0.2, 0.05, 0.2, '#b0b7bf')];
  for (let i = 0; i < 9; i++) { const y = r2(0.12 + i * 0.2); out.push(bx(0, y, 0.43, 0.5, 0.15, 0.06, '#3a414c'), bx(0.17, r2(y + 0.06), 0.463, 0.05, 0.02, 0.006, i === 4 ? '#ffb300' : '#39e58c', { glow: true })); }
  return out;
}
/** 精密空调（在自己的坐标里 1.0 宽、0.8 深、2.0 高，正面朝 +z）：白色高柜，正面一道道格栅，右上角一块亮着的小屏，顶上一圈出风口 */
const crac = (): Part[] => [bx(0, 0, 0, 1.0, 2.0, 0.8, '#eceff1'), bx(0, 2.0, 0, 0.9, 0.06, 0.7, '#cfd5da'), bx(0.25, 1.62, 0.403, 0.26, 0.14, 0.006, '#3fd0ff', { glow: true }),
  ...[0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map((i) => bx(0, r2(0.3 + i * 0.12), 0.403, 0.8, 0.04, 0.006, '#9aa3ad'))];
/** 一排红色消防气瓶（在自己的坐标里 1.7 长）：一块底座、五只红气瓶（圆顶上一个瓶头阀），拦腰一道固定带 */
const gasBottles = (): Part[] => [bx(0, 0, 0, 1.7, 0.05, 0.36, '#6b7078'), bx(0, 0.95, 0.15, 1.7, 0.06, 0.03, '#8a9099'),
  ...[0, 1, 2, 3, 4].flatMap((k) => { const x = r2(-0.68 + k * 0.34); return [cy(x, 0.05, 0, 0.14, 1.4, '#d32f2f'), sp(x, 1.45, 0, 0.13, '#d32f2f'), cy(x, 1.52, 0, 0.035, 0.1, '#8a9099')]; })];
/** 值班台（在自己的坐标里 2.5 宽）：台上三台显示器、两副键盘，前面两把椅子（值班的人朝后墙坐，对着墙上的监控大屏） */
const dutyDesk = (): Part[] => [bx(0, 0, -0.1, 2.4, 0.74, 0.7, '#39414f'), bx(0, 0.74, -0.1, 2.5, 0.04, 0.78, '#22262f'),
  ...([[-0.72, '#9fd8ff'], [0, '#c8f7d8'], [0.72, '#ffe0a3']] as [number, string][]).flatMap(([x, c]) => at(lift(monitor(c), 0.78), x, -0.3)),
  ...[-0.45, 0.45].flatMap((x) => [bx(x, 0.78, 0.1, 0.42, 0.02, 0.13, '#15171c'), ...at(gchair('#3d6fb4'), x, 0.62, P)])];
/** 巡检机器人（会动的东西，在自己的坐标里，正面朝 +z）：白色底盘、四个轮子、一根细杆顶着带摄像头的小脑袋，前面一条绿灯 */
const robot = (): Part[] => [bx(0, 0.06, 0, 0.42, 0.26, 0.55, '#eceff1'), ...([[-0.22, -0.18], [0.22, -0.18], [-0.22, 0.18], [0.22, 0.18]] as [number, number][]).map(([x, z]) => wheel(x, 0.08, z, 0.08, 0.04, '#22252b')),
  cy(0, 0.32, -0.1, 0.03, 0.55, '#8a9099'), bx(0, 0.87, -0.1, 0.22, 0.14, 0.16, '#eceff1'), bx(0, 0.9, -0.017, 0.12, 0.06, 0.006, '#3fd0ff', { glow: true }), bx(0, 0.22, 0.278, 0.28, 0.04, 0.006, '#39e58c', { glow: true })];

/**
 * 大多地区云计算中心 · 机房（control/datacenter）：16 × 9.5 × 4.2 米，门在右墙 z = 2.75。深色墙、浅色架空地板。
 * 左后半是机房：三排机柜（z -4.0 到 -0.4），机柜底下的地板画着格线，A、B 两排中间一条蓝色冷通道；左墙三台精密空调，后左角消防气瓶；机柜上方黄色走线架。
 * 右边是值班的地方：值班台对着后墙的监控大屏。前面一条横着的过道，右前角空着给进门的人站。
 */
export function dataCenter(): Rm {
  const r = new Rm(16, 9.5, 4.2); r.own = true; r.lamp = false; r.wall = '#2b3038'; r.floor = '#c9ccd0'; r.light = { amb: 0.85, point: 5, tint: '#cfe0ff' };
  ROWS.forEach(([x, dir], row) => { for (let k = 0; k < 6; k++) r.put('server rack', row === OPEN_RACK.row && k === OPEN_RACK.k ? openRack() : rack(k + row * 2), x, rackZ(k), (dir * P) / 2); });
  [-3.0, -1.7, -0.4].forEach((z) => r.put('precision cooling unit', crac(), -7.58, z, P / 2));
  r.put('fire suppression cylinder', gasBottles(), -6.7, -4.35).put('duty desk', dutyDesk(), 4.2, -1.8).put('Potted plant', plant(1), 7.3, -1.9);
  /* 地上：机柜那一片的架空地板画着 0.6 米一格的格线；A、B 两排中间是蓝色的冷通道（比格线高出半厘米，两种颜色不贴在同一个面上） */
  const grid: Part[] = [];
  for (let i = 0; i <= 12; i++) grid.push({ g: 'box', p: [r2(-7.0 + i * 0.6), 0.011, -2.4], s: [0.02, 0.02, 4.4], c: '#9ea4ab' });
  for (let j = 0; j <= 7; j++) grid.push({ g: 'box', p: [-3.4, 0.011, r2(-4.6 + j * 0.6)], s: [7.2, 0.02, 0.02], c: '#9ea4ab' });
  r.items.push({ n: 'floor grid lines', layer: 'flat', parts: grid }, { n: 'cold aisle', layer: 'flat', parts: [{ g: 'box', p: [-4.0, 0.016, -2.2], s: [1.2, 0.02, 3.6], c: '#3d8bd9' }] });
  /* 机柜上方：每排一条黄色走线架（托板、两道边、三根线缆、两根吊杆），后头一条横的把三条连起来 */
  const tray: Part[] = [bx(-3.0, 2.45, -4.3, 4.7, 0.03, 0.4, '#f2c200')];
  for (const [x] of ROWS) tray.push(bx(x, 2.45, -2.2, 0.5, 0.03, 3.8, '#f2c200'), bx(r2(x - 0.24), 2.48, -2.2, 0.02, 0.08, 3.8, '#f2c200'), bx(r2(x + 0.24), 2.48, -2.2, 0.02, 0.08, 3.8, '#f2c200'),
    ...([[-0.12, '#1e88e5'], [0, '#fb8c00'], [0.12, '#43a047']] as [number, string][]).map(([dx, c]): Part => ({ g: 'cyl', p: [r2(x + dx), 2.515, -2.2], s: [0.03, 3.7, 0.03], c, rx: P / 2 })),
    cy(r2(x - 0.19), 2.48, -3.9, 0.012, 1.72, '#8a9099'), cy(r2(x - 0.19), 2.48, -0.5, 0.012, 1.72, '#8a9099'));
  r.ceil('cable tray', tray);
  r.ceil('LED strip', [...[-4.0, -1.8].map((x) => bx(x, 4.14, -2.2, 0.24, 0.04, 3.4, '#e8f4ff', { glow: true })), ...[-5.0, -1.0, 3.0, 6.0].map((x) => bx(x, 4.14, 1.6, 1.2, 0.04, 0.3, '#e8f4ff', { glow: true }))]);
  /* 后墙右半：监控大屏，六块发亮的画面，每块上两条亮线（曲线、柱子的意思，不写字） */
  r.back('monitoring wall', 4.2, 2.4, 5.2, 1.9, '#0b1118', {}, 0.04);
  const tiles = ['#12425a', '#14402a', '#12425a', '#3a2350', '#12425a', '#4a3a10'], lines = ['#3fd0ff', '#39e58c', '#ffb300', '#ff5a36', '#b56bff', '#3fd0ff'];
  tiles.forEach((c, k) => {
    const x = r2(4.2 + ((k % 3) - 1) * 1.7), y = k < 3 ? 2.85 : 1.95;
    r.back('monitoring wall', x, y, 1.6, 0.8, c, { glow: true }, 0.07).back('monitoring wall', r2(x - 0.1), r2(y + 0.1), 1.1, 0.05, lines[k], { glow: true }, 0.09).back('monitoring wall', r2(x + 0.25), r2(y - 0.18), 0.7, 0.05, lines[(k + 2) % 6], { glow: true }, 0.09);
  });
  /* 人：上班的两位排在最前面，并排坐在值班台前；工程师在冷通道里来回走；技术员抱着硬盘盒站在打开的机柜前；
     值班长站在值班台后面看大屏；一个来参观的站在冷通道口拿手机拍；背景人一个在看精密空调，一个沿着前面的过道走 */
  r.sit(3.75, -1.18, P, { staff: true }).sit(4.65, -1.18, P, { staff: true });
  r.who(-4.0, -3.6, { walk: [-4.0, -1.0] }).who(0.3, rackZ(OPEN_RACK.k), { ry: -P / 2, hold: 'box' });
  r.who(5.9, -0.6, { ry: face(5.9, -0.6, 4.2, -4.75) }).who(-3.6, 0.2, { ry: face(-3.6, 0.2, -4.0, -2.2), hold: 'phone' });
  r.ex(-6.6, -2.0, { ry: -P / 2 }).ex(-6.3, 1.5, { walk: [1.0, 1.5] });
  /* 会动的：巡检机器人在热通道里走到头、停一会儿、再走回来 */
  r.move(robot(), [-1.8, 0, -3.6], [-1.8, 0, -1.0], 14, { mode: 'stop' });
  return r;
}

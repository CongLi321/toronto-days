// 三处车站的屋子（spec-match.md 3.2 的最后三行、4.2 的 M7）。原来三处都借芬治总站那间GO 火车候车厅（窗外一列白色GO 火车、六台自助闸机），
// 老火车站、湖边的汽车站、古镇的观光小火车站进去一模一样，所以各搭一间：
// hall/luohu「联合车站 · 候车大厅」：联合车站那个地标一到就在的那间。后墙正中一块长长的车次牌，左边一口大钟，右半是站台的窗（窗外一列绿皮带黄条的普通列车进站、停一会儿、再开走），
//   五排蓝色候车椅，三个人工检票口（小台子加铁栏杆，不是闸机），左边问询处、左前小卖部、左墙行李寄存。
// hall/bus「接驳大巴站」：皮克灵那扇挂着“接驳大巴 · 法国人湾”的门（原来进去是地下地铁站台）。左边两个售票窗，后墙左边发车牌，一道检票栏通向车位，
//   窗外停着一辆白蓝两色的大巴，另一辆开进来停一会儿；三排候车椅上坐着拎着泳圈去湖边的人，两个司机站在一边聊天。
// hall/minitrain「于人村 · 小火车站」：于人村只挂招牌的那栋“小火车站”。露天的（只有后面一堵村墙，和夜市一样）：一条铁轨横穿，一列红车头的观光小火车进站、停下、再开走，
//   左前一座木头站房开着售票窗，三根柱子撑着月台雨棚，雨棚下挂一排灯笼。
// 都挂在现成的 hall 种类下：店员的行当、热闹程度跟着办事大厅走，不加新种类（加种类会让全城的店员换人，见 spec-match 3.0）。
// 屋里不放带字的东西（车次、站名都只用色块），所以不添真实世界的说法。纯数据，只引 roomKit。规矩由 app/stationHalls.test.ts 查，接线以后 venues.test.ts 也查。
import { P, Rm, at, benchBack, bx, counter, cy, disc, el, fridge, lift, monitor, plant, planter, shelf, sp, waitRow, wheel, SNACKS, type Part } from '../roomKit';

const RAIL = '#8a9099', NAVY = '#1a237e', YELLOW = '#f2c200', GLASS = '#cfe3ee', DARK = '#15171c';
/* 窗框比天光、站台、车身都凸出得多（0.09）：窗外的车从窗框后面走过，看上去就在窗外 */
const FRAME = '#5d6670';
const r2 = (n: number): number => Math.round(n * 100) / 100;

/** 后墙上一扇横着的长窗：天光、窗外的地面和一条黄线、窗框（上下两条横框加几根竖框）。窗外的车放在天光和窗框之间（离墙 0.045–0.083） */
function longWindow(r: Rm, x0: number, x1: number, y0: number, y1: number, ground: string, panes: number, frame = FRAME): void {
  const wx = (x0 + x1) / 2, ww = x1 - x0, wy = (y0 + y1) / 2, wh = y1 - y0, z = r.B + 0.045;
  r.back('window', wx, wy, ww, wh, '@sky', { glow: true }, 0.04);
  /* 地面、黄线比天光窄一点、厚一点：三样的边和面都错开，不闪 */
  r.back('ground outside window', wx, y0 + 0.14, ww - 0.1, 0.28, ground, {}, 0.05).back('yellow line outside window', wx, y0 + 0.24, ww - 0.2, 0.04, YELLOW, {}, 0.06);
  r.items.push({ n: 'window frame', layer: 'wall', parts: [{ g: 'box', p: [wx, y1, z], s: [ww + 0.08, 0.07, 0.09], c: frame }, { g: 'box', p: [wx, y0, z], s: [ww + 0.08, 0.07, 0.09], c: frame },
    ...Array.from({ length: panes + 1 }, (_, k): Part => ({ g: 'box', p: [r2(x0 + (k * ww) / panes), wy, z], s: [0.08, wh + 0.07, 0.09], c: frame }))] });
}
/** 一个零件挪到后墙上：x 加 dx，z 从“车身中心是 0”挪到离墙 dz */
const onBack = (parts: Part[], dx: number, z: number): Part[] => parts.map((p) => ({ ...p, p: [r2(p.p[0] + dx), p.p[1], r2(p.p[2] + z)] }));
/** 一只拉杆箱：箱身、拉杆、两个小轮子 */
const suitcase = (c: string): Part[] => [bx(0, 0.06, 0, 0.4, 0.6, 0.26, c), bx(0, 0.66, 0, 0.2, 0.3, 0.03, RAIL), cy(-0.14, 0, 0, 0.04, 0.06, DARK), cy(0.14, 0, 0, 0.04, 0.06, DARK)];

// ── 联合车站 · 候车大厅 ──

/** 三个人工检票口的中心 x（都在 z = LUOHU_GATE_Z）；旅客站在通道里（中心 x + 0.1）排队 */
export const LUOHU_GATES = [-6.0, -3.8, -1.6];
export const LUOHU_GATE_Z = -3.5;
/** 五排候车椅（每排九个座）：中心 x，和每排的 [中心 z, 朝向]。两两背靠背，最前面那排朝着检票口 */
export const LUOHU_ROW_X = 2.0;
export const LUOHU_ROWS: [number, number][] = [[-1.5, P], [-0.95, 0], [0.65, P], [1.2, 0], [2.8, P]];
/** 站台的窗：后墙右半 */
export const LUOHU_WINDOW = { x0: -0.4, x1: 8.1, y0: 0.8, y1: 3.2 };
/** 窗外那列绿皮车（车头在 +x）：从 a 开到 b 停一会儿，再开回去，两头都整列在窗里 */
export const LUOHU_TRAIN = { a: 1.85, b: 5.85, len: 4.4 };

/**
 * 人工检票口（在自己的坐标里，旅客从 +z 走过来、往 -z 进站台）：左边一张小检票台（台上竖一块蓝色号牌），右边一道铁栏杆，
 * 检票台后面再一小段栏杆，通道尽头一根红色拦杆。不是闸机：老火车站是检票员站在台子边上一张张看票。
 */
function ticketGate(): Part[] {
  return [bx(-0.5, 0, 0.15, 0.5, 0.95, 0.6, '#cfc6b4'), bx(-0.5, 0.95, 0.15, 0.56, 0.04, 0.66, '#8a6442'),
    cy(-0.68, 0.99, 0.36, 0.02, 0.7, RAIL), bx(-0.68, 1.69, 0.36, 0.34, 0.24, 0.04, '#1565c0'), bx(-0.68, 1.74, 0.383, 0.14, 0.14, 0.006, '#ffffff', { glow: true }),
    ...[-0.7, 0, 0.7].map((z) => bx(0.5, 0, z, 0.05, 1.0, 0.05, RAIL)), bx(0.5, 1.0, 0, 0.05, 0.05, 1.45, RAIL), bx(0.5, 0.5, 0, 0.04, 0.04, 1.4, RAIL),
    bx(-0.3, 0, -0.7, 0.05, 1.0, 0.05, RAIL), bx(-0.3, 1.0, -0.46, 0.05, 0.05, 0.53, RAIL), bx(0.1, 0.85, -0.6, 0.7, 0.04, 0.04, '#c62828')];
}
/** 问询处：一张蓝面的柜台，后面两根细杆撑着一块蓝牌（中间一块白色的亮条，不写字），台上一台屏幕朝着里面的工作人员 */
function infoDesk(): Part[] {
  return [...counter(2.0, 0.7, 1.05, '#e9edf0', '#1565c0'), bx(0, 0.3, 0.353, 1.8, 0.3, 0.006, '#1565c0'),
    cy(-0.8, 1.1, -0.25, 0.025, 0.9, RAIL), cy(0.8, 1.1, -0.25, 0.025, 0.9, RAIL), bx(0, 2.0, -0.25, 1.9, 0.42, 0.05, '#1565c0'), bx(0, 2.07, -0.222, 0.9, 0.26, 0.006, '#ffffff', { glow: true }),
    ...at(lift(monitor('#9fd8ff'), 1.1), 0.55, -0.12, P)];
}
/**
 * 小卖部（在自己的坐标里正面朝 +z，摆的时候靠左墙、正面朝屋里）：前面一张柜台（台上几瓶水、一盒点心），后面一个货架，
 * 两根杆子撑一片红白相间的遮阳棚，棚前一块红牌。卖东西的人站在柜台和货架中间
 */
function kioskShop(): Part[] {
  const SHOP = '#c62828';
  return [bx(0, 0, 0.45, 2.2, 1.0, 0.5, '#f4f4f1'), bx(0, 0.6, 0.703, 2.0, 0.25, 0.006, SHOP), bx(0, 1.0, 0.45, 2.26, 0.04, 0.56, '#8a6442'),
    cy(-0.75, 1.04, 0.45, 0.04, 0.22, '#43a047'), cy(-0.62, 1.04, 0.47, 0.04, 0.22, '#1e88e5'), cy(-0.49, 1.04, 0.44, 0.04, 0.22, '#e53935'), bx(0.55, 1.04, 0.45, 0.36, 0.2, 0.24, '#fdd835'), bx(0.15, 1.04, 0.45, 0.26, 0.12, 0.18, '#fb8c00'),
    ...at(shelf(2.0, 1.8, 0.4, '#8a6442', SNACKS, 4), 0, -0.55),
    bx(-1.05, 0, 0.85, 0.05, 2.2, 0.05, RAIL), bx(1.05, 0, 0.85, 0.05, 2.2, 0.05, RAIL),
    ...[0, 1, 2, 3].map((k) => bx(-0.825 + k * 0.55, 2.2, 0.4, 0.55, 0.06, 1.0, k % 2 ? '#f4f4f1' : SHOP)),
    bx(0, 1.95, 0.9, 1.4, 0.24, 0.03, SHOP), bx(0, 2.0, 0.918, 0.9, 0.12, 0.006, '#ffe082', { glow: true })];
}
/** 窗外的绿皮车（侧面，车头在 +x）：一节车厢加一个车头，墨绿车身、一道黄腰线、一排窗、灰车顶、一盏车灯。z = 0 是车身中心，厚 0.03 */
function greenTrain(): Part[] {
  const G1 = '#2f6b3f', G2 = '#24573a', ROOF = '#6b7078';
  return [bx(-0.7, 1.15, 0, 3.0, 1.45, 0.03, G1), bx(1.5, 1.15, 0, 1.36, 1.5, 0.03, G2), bx(-0.7, 1.45, 0.018, 3.0, 0.1, 0.006, YELLOW), bx(1.5, 1.45, 0.018, 1.36, 0.1, 0.006, YELLOW),
    ...[0, 1, 2, 3, 4, 5].map((k) => bx(-1.95 + k * 0.5, 1.85, 0.018, 0.36, 0.38, 0.006, GLASS)), bx(1.25, 1.95, 0.018, 0.4, 0.4, 0.006, GLASS), bx(1.85, 1.95, 0.018, 0.4, 0.4, 0.006, GLASS),
    bx(-0.7, 2.6, 0, 2.9, 0.1, 0.03, ROOF), bx(1.5, 2.65, 0, 1.3, 0.08, 0.03, ROOF), bx(2.08, 1.3, 0.02, 0.14, 0.1, 0.006, '#fff7d6', { glow: true })];
}
/** 后墙上的一口大钟：深色外圈、白钟面、四个刻度、时针分针（斜着的，不查共面）、中间一颗钉 */
function bigClock(r: Rm, x: number, y: number): void {
  const z = r.B, hand = (len: number, ang: number, w: number): Part => ({ g: 'box', p: [r2(x - (len / 2) * Math.sin(ang)), r2(y + (len / 2) * Math.cos(ang)), z + 0.07], s: [w, len, 0.012], c: DARK, rz: ang });
  const tick = (dx: number, dy: number, w: number, h: number): Part => ({ g: 'box', p: [x + dx, y + dy, z + 0.058], s: [w, h, 0.012], c: DARK });
  r.items.push({ n: 'big clock', layer: 'wall', parts: [disc(x, y, z + 0.025, 0.62, '#3e2723'), disc(x, y, z + 0.035, 0.56, '#fafafa'),
    tick(0, 0.45, 0.04, 0.12), tick(0, -0.45, 0.04, 0.12), tick(0.45, 0, 0.12, 0.04), tick(-0.45, 0, 0.12, 0.04), hand(0.3, P / 3, 0.035), hand(0.44, -P / 3, 0.025), sp(x, y, z + 0.075, 0.035, DARK)] });
}

/** 联合车站 · 候车大厅（hall/luohu）：17 × 10 × 6 */
export function luohuStation(): Rm {
  const r = new Rm(17, 10, 9.2); r.own = true; r.lamp = false; r.wall = '#ece3cf'; r.floor = '#b9b4aa'; r.light = { amb: 1.1, point: 7, tint: '#fff4e0' };
  // The City Archives photograph shows the Great Hall's tall end window, rows of
  // clerestory openings and the vault coffers. Keep the front half open to the camera.
  // https://torontounion.ca/visit/
  // https://urbantoronto.ca/forum/attachments/1698870456207-png.517068/
  const endWindow: Part[] = [];
  for (let k=-6;k<=6;k++) {
    const x=k*.42, height=1.1+Math.sqrt(Math.max(0,2.8**2-x*x));
    endWindow.push(bx(x,5.15,r.B+.075,.39,height,.035,'#c7e2e2'),bx(x-.2,5.12,r.B+.10,.035,height,.035,'#776f5d'));
  }
  for(const [y,width] of [[5.92,5.4],[6.72,5.2],[7.52,4.82],[8.23,3.9]])endWindow.push(bx(0,y,r.B+.13,width,.065,.042,'#776f5d'));
  r.items.push({n:'Great Hall arched glazing',layer:'wall',parts:endWindow});
  for(const x of [-7.7,-5.75,5.75,7.7]) {
    r.back('Clerestory opening',x,6.62,1.24,1.58,'#c3d6d1');
    r.back('Limestone window sill',x,5.79,1.44,.15,'#cbbca2',{},.11);
  }
  for(const z of [-4.82,-3.68,-2.54]){
    const rib:Part[]=[];
    for(let i=0;i<19;i++){
      const angle=(i+.5)*Math.PI/19;
      rib.push({g:'box',p:[7.98*Math.cos(angle),5.64+3.36*Math.sin(angle),z],s:[Math.hypot(7.98*Math.sin(angle),3.36*Math.cos(angle))*Math.PI/19+.06,.19,.15],rz:Math.atan2(3.36*Math.cos(angle),-7.98*Math.sin(angle)),c:'#cdbca0'});
    }
    r.ceil('Limestone vault rib',rib);
  }
  for(let i=1;i<15;i++){
    const a=i*Math.PI/16;
    r.ceil('Coffer rails',[bx(7.98*Math.cos(a),5.61+3.36*Math.sin(a),-3.67,.11,.095,2.39,'#ad987b')]);
  }
  const G = { wear: 4, hat: 'cap:' + NAVY }, gz = LUOHU_GATE_Z;
  /* 后墙：正中一块长长的车次牌（黑底，一行行红、黄、绿的亮条，不写字），左边一口大钟，右半是站台的窗 */
  r.back('departure board', -1.2, 4.35, 9.4, 1.3, DARK, {}, 0.05).back('departure board header', -1.2, 4.88, 9.2, 0.16, '#c62828', {}, 0.08);
  const cols: [number, number][] = [[-5.1, 1.2], [-2.7, 3.2], [-0.1, 1.6], [1.3, 0.8], [2.6, 1.4]];
  r.items.push({ n: 'departure lettering', layer: 'wall', parts: [4.58, 4.34, 4.1, 3.86].flatMap((y, i) => cols.map(([x, w], k): Part => ({ g: 'box', p: [x, y, r.B + 0.04], s: [w, 0.12, 0.08], c: k === 3 ? '#39e58c' : k === 1 || (k === 4 && i % 2) ? '#ff5a36' : '#ffb300', glow: true }))) });
  bigClock(r, -7.2, 4.3);
  const W = LUOHU_WINDOW; longWindow(r, W.x0, W.x1, W.y0, W.y1, '#9a958c', 5);
  r.move(greenTrain(), [LUOHU_TRAIN.a, 0, r.B + 0.06], [LUOHU_TRAIN.b, 0, r.B + 0.06], 26, { mode: 'stop' });
  /* 三个检票口：后墙上各开一个通往站台的深色通道口，上面一块号牌 */
  LUOHU_GATES.forEach((x) => { r.put('ticket gate', ticketGate(), x, gz); r.back('platform passage', x + 0.1, 1.25, 1.3, 2.5, '#3b4048', {}, 0.03).back('passage number', x + 0.1, 2.8, 0.6, 0.3, '#1565c0', {}, 0.05).back('passage number lettering', x + 0.1, 2.8, 0.26, 0.16, '#ffffff', { glow: true }, 0.08); });
  r.flat('yellow line', -3.8, -2.62, 6.2, 0.08, YELLOW);
  /* 五排蓝色候车椅，两两背靠背 */
  for (const [z, ry] of LUOHU_ROWS) r.put('waiting room seat', waitRow(9, '#8d7352'), LUOHU_ROW_X, z, ry);
  /* 左边：问询处、靠左墙的行李寄存架（墙上一块蓝牌）、左前的小卖部 */
  r.put('info counter', infoDesk(), -6.2, 1.0);
  r.put('luggage storage', shelf(2.0, 1.9, 0.6, '#6b7078', ['#c62828', '#1565c0', '#455a64', '#fdd835', '#2e7d32'], 3), r.L + 0.3, -1.4, P / 2);
  r.left('luggage storage sign', -1.4, 2.4, 1.6, 0.4, '#1565c0', {}, 0.05).left('luggage storage sign lettering', -1.4, 2.4, 0.9, 0.16, '#ffffff', { glow: true }, 0.08);
  r.put('Kiosk', kioskShop(), -7.55, 3.6, P / 2);
  /* 右墙一块列车时刻表；旅客脚边的行李、一只编织袋、角上一盆绿植、前面一个垃圾桶；天花三盏大吊灯 */
  r.items.push({ n: 'timetable', layer: 'wall', parts: [{ g: 'box', p: [r.R - 0.025, 2.6, -1.5], s: [0.05, 1.4, 2.8], c: NAVY }, ...[0, 1, 2, 3].map((i): Part => ({ g: 'box', p: [r.R - 0.04, r2(3.05 - i * 0.3), -1.5], s: [0.08, 0.08, i % 2 ? 1.6 : 2.2], c: i % 2 ? '#ffb300' : '#ffffff', glow: true }))] });
  r.put('suitcase', suitcase('#c62828'), -0.24, -0.45).put('suitcase', suitcase('#1565c0'), 2.56, 1.75).put('suitcase', suitcase('#fdd835'), 4.95, 2.8);
  r.put('woven bag', [el(0, 0.3, 0, 0.45, 0.3, 0.35, '#7fa38a'), el(0.08, 0.66, 0.04, 0.34, 0.2, 0.28, '#d9d4c8')], 5.25, -1.45);
  r.put('Potted plant', plant(1.2), 7.85, -4.35).put('garbage bin', [cy(0, 0, 0, 0.25, 0.8, '#455a64'), cy(0, 0.8, 0, 0.27, 0.05, '#263238')], -3.4, 4.5);
  r.ceil('pendant light', [-4.0, 1.5, 6.0].flatMap((x) => [cy(x, 5.42, -0.4, 0.02, 0.58, RAIL), cy(x, 5.3, -0.4, 0.55, 0.12, '#fff3c4', { glow: true })]));
  /* 人：上班的两个排在最前面（行当表是窗口工作人员、引导员）——问询处后面一位，第一个检票口边上一位检票员 */
  const gate = LUOHU_GATES.map((x) => r2(x + 0.1)), seat = (k: number) => r2(LUOHU_ROW_X + (k - 4) * 0.56), sz = (i: number) => r2(LUOHU_ROWS[i][0] + (LUOHU_ROWS[i][1] ? -0.02 : 0.02));
  r.who(-6.2, 0.15, { staff: true, ry: 0, wear: 4 }).who(r2(LUOHU_GATES[0] - 1.15), gz, { staff: true, ry: 0, ...G });
  /* 客人：检票口排队的、坐着等车的、问路的、隔着窗看火车拍照的、买水的 */
  r.who(gate[0], -2.4, { ry: P, hold: 'bag' }).sit(seat(0), sz(1), 0).sit(seat(2), sz(3), 0).who(-6.0, 1.85, { ry: P }).who(3.4, -3.6, { ry: P, hold: 'phone' }).who(-6.15, 3.5, { ry: -P / 2, hold: 'cup' }).sit(seat(3), sz(4), P);
  /* 背景人：第二个检票口的检票员，排队的，寄行李的，看火车的，小卖部里的店主，拖着行李走过去的，坐满大半的候车椅 */
  r.ex(r2(LUOHU_GATES[1] - 1.15), gz, { ry: 0, ...G }).ex(gate[0], -1.8, { ry: P, hold: 'bag' }).ex(gate[1], -2.4, { ry: P, hold: 'bag' }).ex(gate[1], -1.8, { ry: P })
    .ex(-7.35, -1.4, { ry: -P / 2, hold: 'bag' }).ex(5.6, -3.2, { ry: P }).ex(-7.65, 3.6, { on: true, ry: P / 2 }).ex(-4.6, 3.6, { walk: [3.6, 3.6], hold: 'bag' });
  for (const [i, ks] of [[0, [3, 5, 6, 8]], [1, [2, 6, 7]], [2, [3, 4, 7]], [3, [6, 8]], [4, [0, 5]]] as [number, number[]][]) for (const k of ks) r.exs(seat(k), sz(i), LUOHU_ROWS[i][1]);
  return r;
}

// ── 接驳大巴站 ──

/** 发车窗：后墙从车位门往右的一长条 */
export const BUS_WINDOW = { x0: -1.4, x1: 7.1, y0: 0.75, y1: 2.95 };
/** 窗外停着的那辆（中心 x、车长）和开进来的那辆（从 a 开到 b 停一会儿，再倒回去；车长 len）。两辆车头都朝 -x */
export const BUS_PARKED = { x: 0.2, len: 2.9 };
export const BUS_RUN = { a: 5.35, b: 3.5, len: 3.4 };
/** 检票栏的中心（通道中心 x 就是它）；三排候车椅 */
export const BUS_GATE = { x: -2.4, z: -3.45 };
export const BUS_ROW_X = 1.6;
export const BUS_ROWS: [number, number][] = [[-1.0, P], [-0.45, 0], [1.3, P]];

/** 一辆白蓝两色的大巴（侧面，车头朝 -x）：车身 y 1.02–2.32、厚 0.03，z = 0 是车身中心；蓝色裙边、一长条车窗、前挡风、灰车顶、两个轮子 */
function busSide(len: number): Part[] {
  const h = len / 2;
  return [bx(0, 1.02, 0, len, 1.3, 0.03, '#f4f7fa'), bx(0, 1.1, 0.018, len - 0.04, 0.36, 0.006, '#1565c0'), bx(0.25, 1.75, 0.018, len - 0.8, 0.4, 0.006, '#1c2530'),
    bx(r2(-h + 0.13), 1.5, 0.018, 0.2, 0.65, 0.006, GLASS), bx(0, 2.32, 0, len - 0.1, 0.06, 0.03, '#cfd3d8'), disc(r2(-h + 0.6), 1.05, 0.008, 0.17, DARK), disc(r2(h - 0.6), 1.05, 0.008, 0.17, DARK)];
}
/** 售票窗（在自己的坐标里正面朝 +z）：柜台、台面上一整块玻璃、朝客人的一块小屏、玻璃上面一条绿色的门头（中间一块亮条） */
function ticketWindow(): Part[] {
  return [bx(0, 0, 0, 1.4, 1.0, 0.55, '#e9edf0'), bx(0, 1.0, 0, 1.46, 0.04, 0.62, RAIL), bx(0, 1.04, 0.1, 1.36, 1.1, 0.03, '#cfe8f5'),
    bx(0.42, 1.04, 0.2, 0.28, 0.2, 0.03, DARK), bx(0.42, 1.07, 0.217, 0.22, 0.14, 0.006, '#39e58c', { glow: true }),
    bx(0, 2.14, 0.1, 1.5, 0.3, 0.06, '#1b5e20'), bx(0, 2.22, 0.133, 0.8, 0.14, 0.006, '#ffffff', { glow: true }), bx(0, 0.35, 0.278, 1.2, 0.12, 0.006, '#2e7d32')];
}
/** 检票栏（在自己的坐标里旅客从 +z 走过来）：左右两道铁栏杆夹着一条通道，入口左边一个绿色的检票台（台上一台扫码器），入口一根红色拦杆 */
function busGate(): Part[] {
  const rail = (x: number): Part[] => [...[-0.85, 0, 0.85].map((z) => bx(x, 0, z, 0.05, 1.0, 0.05, RAIL)), bx(x, 1.0, 0, 0.05, 0.05, 1.75, RAIL), bx(x, 0.5, 0, 0.04, 0.04, 1.7, RAIL)];
  return [...rail(-0.45), ...rail(0.45), bx(-0.85, 0, 0.6, 0.45, 1.0, 0.45, '#2e7d32'), bx(-0.85, 1.0, 0.6, 0.5, 0.04, 0.5, '#e9edf0'), bx(-0.85, 1.04, 0.6, 0.2, 0.1, 0.15, DARK),
    bx(0, 0.85, 0.85, 0.85, 0.04, 0.04, '#c62828')];
}
/** 一只平放在地上的泳圈：一圈彩色、中间一个白圈、一道白条 */
const ring = (c: string): Part[] => [cy(0, 0, 0, 0.32, 0.1, c), cy(0, 0.1, 0, 0.16, 0.012, '#f4f4f1'), bx(0, 0.1, 0, 0.62, 0.012, 0.05, '#f4f4f1')];

/** 接驳大巴站（hall/bus）：15 × 9 × 4.5 */
export function busStation(): Rm {
  const r = new Rm(15, 9, 4.5); r.own = true; r.wall = '#dcebdc'; r.floor = '#c2c6c0'; r.light = { amb: 1.15, point: 7, tint: '#f6fff0' };
  const D = { wear: 6, hat: 'cap:#1565c0' }, g = BUS_GATE;
  /* 后墙左边一块发车牌（黑底，四行黄、绿、红的亮条） */
  r.back('bus departure board', -5.3, 2.7, 3.0, 1.3, DARK, {}, 0.05).back('bus departure board header', -5.3, 3.22, 2.8, 0.14, '#2e7d32', {}, 0.08);
  r.items.push({ n: 'bus departure lettering', layer: 'wall', parts: [2.95, 2.7, 2.45, 2.2].flatMap((y, i) => [[-6.25, 0.7], [-5.15, 1.1], [-4.225, 0.45]].map(([x, w], k): Part => ({ g: 'box', p: [x, y, r.B + 0.04], s: [w, 0.12, 0.08], c: k === 0 ? '#ffb300' : k === 1 ? '#39e58c' : i % 2 ? '#ff5a36' : '#ffb300', glow: true }))) });
  /* 检票栏后面一扇通到车位的玻璃门，门上一块绿牌 */
  r.back('bay door', g.x, 1.15, 1.2, 2.3, '#a9cfe0', {}, 0.03).back('gate sign', g.x, 2.7, 1.0, 0.3, '#2e7d32', {}, 0.05).back('gate sign lettering', g.x, 2.7, 0.6, 0.14, '#ffffff', { glow: true }, 0.08);
  r.items.push({ n: 'bay door frame', layer: 'wall', parts: [{ g: 'box', p: [g.x - 0.63, 1.19, r.B + 0.03], s: [0.06, 2.38, 0.06], c: '#6b7078' }, { g: 'box', p: [g.x + 0.63, 1.19, r.B + 0.03], s: [0.06, 2.38, 0.06], c: '#6b7078' }, { g: 'box', p: [g.x, 2.34, r.B + 0.03], s: [1.32, 0.08, 0.06], c: '#6b7078' }] });
  /* 发车窗：窗外是车位的地面和黄色路沿；左边停着一辆白蓝两色的大巴，右边另一辆开进来停一会儿再倒出去 */
  const W = BUS_WINDOW; longWindow(r, W.x0, W.x1, W.y0, W.y1, '#5d6166', 4, '#f4f4f1');
  r.items.push({ n: 'coach bus', layer: 'wall', parts: onBack(busSide(BUS_PARKED.len), BUS_PARKED.x, r.B + 0.06) });
  r.move(busSide(BUS_RUN.len), [BUS_RUN.a, 0, r.B + 0.06], [BUS_RUN.b, 0, r.B + 0.06], 22, { mode: 'stop' });
  r.put('ticket barrier', busGate(), g.x, g.z);
  /* 左边两个售票窗（正面朝屋里），墙上一块绿色的“售票处”牌 */
  for (const z of [-2.2, -0.6]) r.put('ticket window', ticketWindow(), -6.6, z, P / 2);
  r.left('ticket office', -1.4, 3.0, 3.4, 0.5, '#1b5e20', {}, 0.05).left('ticket office lettering', -1.4, 3.0, 1.6, 0.2, '#ffffff', { glow: true }, 0.08);
  /* 三排橙色候车椅；脚边的泳圈和沙滩包 */
  for (const [z, ry] of BUS_ROWS) r.put('waiting room seat', waitRow(7, '#ef8a3c'), BUS_ROW_X, z, ry);
  r.put('swim ring', ring('#ff7043'), 0.6, 0.22).put('swim ring', ring('#29b6f6'), 4.1, 1.3).put('beach bag', [el(0, 0.22, 0, 0.3, 0.22, 0.18, '#26a69a'), el(0.05, 0.46, 0, 0.14, 0.06, 0.05, '#00796b')], -0.75, 1.3);
  /* 右墙：行李架（墙上一张线路图）、一台冷饮柜；左前一盆绿植，窗下一个垃圾桶 */
  r.put('luggage rack', shelf(2.0, 1.6, 0.5, '#6b7078', ['#c62828', '#1565c0', '#fdd835', '#2e7d32', '#ff7043'], 3), r.R - 0.25, -1.8, -P / 2);
  r.items.push({ n: 'route map', layer: 'wall', parts: [{ g: 'box', p: [r.R - 0.025, 2.7, -1.8], s: [0.05, 1.0, 2.0], c: '#f4f4f1' },
    { g: 'box', p: [r.R - 0.04, 2.95, -1.8], s: [0.08, 0.05, 1.6], c: '#1565c0' }, { g: 'box', p: [r.R - 0.04, 2.7, -1.7], s: [0.08, 0.05, 1.3], c: '#2e7d32' }, { g: 'box', p: [r.R - 0.04, 2.45, -1.6], s: [0.08, 0.05, 1.0], c: '#ef6c00' }] });
  r.put('cold drink cooler', fridge(), r.R - 0.32, 0.3, -P / 2).put('Potted plant', plant(1.1), -6.9, 3.9).put('garbage bin', [cy(0, 0, 0, 0.26, 0.85, '#2e7d32'), cy(0, 0.85, 0, 0.28, 0.05, '#1b5e20')], -0.9, -3.9);
  /* 人：上班的两位是两个售票窗后面的售票员；客人：窗口买票的、检票栏排队的第一个、坐着等车的两个、一个司机、隔着窗拍车的 */
  const seat = (k: number) => r2(BUS_ROW_X + (k - 3) * 0.56), sz = (i: number) => r2(BUS_ROWS[i][0] + (BUS_ROWS[i][1] ? -0.02 : 0.02));
  r.who(-7.2, -2.2, { staff: true, ry: P / 2, wear: 3 }).who(-7.2, -0.6, { staff: true, ry: P / 2, wear: 3 });
  r.who(-5.85, -2.2, { ry: -P / 2, hold: 'bag' }).who(g.x, -2.2, { ry: P, hold: 'bag' }).sit(seat(2), sz(1), 0).sit(seat(6), sz(2), P).who(4.9, 0.45, { ry: P / 2, ...D }).who(2.2, -3.3, { ry: P, hold: 'phone' });
  /* 背景人：另一个窗口买票的，检票栏后面排着的两个，和他聊天的另一个司机，看车的，走过去的，坐着等车的 */
  r.ex(-5.85, -0.6, { ry: -P / 2 }).ex(g.x, -1.6, { ry: P, hold: 'bag' }).ex(g.x, -1.0, { ry: P }).ex(5.7, 0.45, { ry: -P / 2, ...D }).ex(4.6, -3.0, { ry: P, hold: 'bag' }).ex(-4.5, 2.9, { walk: [3.5, 2.9], hold: 'bag' });
  for (const [i, ks] of [[0, [0, 2, 5]], [1, [4, 6]], [2, [3, 5]]] as [number, number[]][]) for (const k of ks) r.exs(seat(k), sz(i), BUS_ROWS[i][1]);
  return r;
}

// ── 于人村 · 小火车站 ──

/** 铁轨的中心线（横穿全宽）和两根钢轨的 z */
export const TRACK_Z = -2.6;
export const RAILS_Z = [-2.95, -2.25];
/** 小火车（车头在 +x）：从 a 开到 b 停下，再开回去；整列在铁轨上 */
export const MINI_RUN = { a: -3.6, b: 1.4, y: 0.022 };
/** 月台雨棚：底面高度和三根柱子的 x（柱子都在 z = -0.6） */
export const CANOPY = { y: 3.3, posts: [-4.4, 0, 4.4], z: -0.6 };
/** 站房的中心（正面朝 +z，售票窗开在正面） */
export const HUT = { x: -5.6, z: 1.5 };

/** 观光小火车（在自己的坐标里车头朝 +x，铁轨中心是 z = 0）：红车头（底盘、驾驶室、锅炉、烟囱、金色腰线、车灯、两个轮子），后面两节敞篷车厢（黄色栏板、一条长椅、两个轮子） */
function touristTrain(): Part[] {
  const RED = '#c62828', BLACK = '#22252b';
  const car = (c: number): Part[] => [bx(c, 0.18, 0, 1.9, 0.22, 0.9, '#6d4c41'), bx(c, 0.4, 0.43, 1.9, 0.35, 0.04, '#ffb300'), bx(c, 0.4, -0.43, 1.9, 0.35, 0.04, '#ffb300'),
    bx(c, 0.62, 0, 1.6, 0.06, 0.34, '#8d6e63'), bx(c, 0.68, -0.15, 1.6, 0.3, 0.05, '#8d6e63'), disc(r2(c - 0.6), 0.24, 0.46, 0.18, BLACK), disc(r2(c + 0.6), 0.24, 0.46, 0.18, BLACK)];
  return [bx(1.95, 0.18, 0, 1.9, 0.17, 0.8, BLACK), bx(1.4, 0.35, 0, 0.7, 1.55, 0.95, RED), bx(1.4, 1.9, 0, 0.9, 0.08, 1.05, '#3e2723'),
    wheel(2.35, 0.82, 0, 0.36, 1.2, RED), cy(2.7, 1.15, 0, 0.1, 0.5, BLACK), cy(2.7, 1.65, 0, 0.15, 0.08, BLACK), bx(1.4, 1.2, 0.478, 0.7, 0.06, 0.006, '#e8c15a'),
    sp(2.97, 0.85, 0, 0.08, '#fff3c4', { glow: true }), disc(1.4, 0.24, 0.46, 0.2, BLACK), disc(2.5, 0.24, 0.46, 0.2, BLACK), ...car(-0.05), ...car(-2.05)];
}
/**
 * 木头站房（在自己的坐标里正面朝 +z）：石头台基、三面木墙，正面中间开一个售票窗（窗台伸出来一点），窗上一块深底金条的小牌，
 * 两片斜屋面（斜着的不查共面）和一条屋脊。售票员站在屋里，从窗口看得见
 */
function stationHut(): Part[] {
  const WOOD = '#8d5a34', ROOF = '#4a4f55';
  return [bx(0, 0, 0, 2.7, 0.15, 1.9, '#8c8478'), bx(0, 0.15, -0.86, 2.6, 2.2, 0.08, WOOD), bx(-1.26, 0.15, 0, 0.08, 2.2, 1.64, WOOD), bx(1.26, 0.15, 0, 0.08, 2.2, 1.64, WOOD),
    bx(-0.88, 0.15, 0.86, 0.76, 2.2, 0.08, WOOD), bx(0.88, 0.15, 0.86, 0.76, 2.2, 0.08, WOOD), bx(0, 0.15, 0.86, 1.0, 0.85, 0.08, WOOD), bx(0, 1.8, 0.86, 1.0, 0.55, 0.08, WOOD),
    bx(0, 1.0, 0.95, 1.1, 0.05, 0.26, '#6d4c41'), bx(0, 1.98, 0.93, 0.9, 0.26, 0.03, '#3b2418'), bx(0, 2.05, 0.948, 0.6, 0.12, 0.006, '#e8c15a'),
    { g: 'box', p: [0, 2.6, -0.55], s: [3.0, 0.08, 1.3], c: ROOF, rx: -0.5 }, { g: 'box', p: [0, 2.6, 0.55], s: [3.0, 0.08, 1.3], c: ROOF, rx: 0.5 }, bx(0, 2.86, 0, 3.0, 0.08, 0.14, '#3a3f45')];
}
/** 村墙上的一扇花窗：深色木框、浅色窗纸、横竖各两根窗棂（比窗纸短一点，边不共面） */
function latticeWindow(r: Rm, x: number, y: number): void {
  const z = r.B, bar = (dx: number, dy: number, w: number, h: number): Part => ({ g: 'box', p: [x + dx, y + dy, z + 0.045], s: [w, h, 0.09], c: '#5d4037' });
  r.items.push({ n: 'lattice window', layer: 'wall', parts: [{ g: 'box', p: [x, y, z + 0.025], s: [0.9, 0.9, 0.05], c: '#5d4037' }, { g: 'box', p: [x, y, z + 0.035], s: [0.74, 0.74, 0.07], c: '#e8dcc0' },
    bar(-0.12, 0, 0.04, 0.7), bar(0.12, 0, 0.04, 0.7), bar(0, -0.12, 0.7, 0.04), bar(0, 0.12, 0.7, 0.04)] });
}

/** 于人村 · 小火车站（hall/minitrain）：15 × 8 × 4.5，露天，只有后面一堵村墙 */
export function miniTrain(): Rm {
  const r = new Rm(15, 8, 4.5); r.own = true; r.walls = 'back'; r.lamp = false; r.wall = '#cdb894'; r.floor = '#a89c8a'; r.light = { amb: 1.25, point: 6, tint: '#fff6e0' };
  /* 村墙：下面一截石墙裙，上面一道白灰线和一排瓦檐（一条条瓦楞），两边各一丛竹子，中间一块深底金边的站名牌（四个金方块像字，不写字），两扇花窗 */
  r.back('wainscot', 0, 0.5, 15, 1.0, '#8c8478', {}, 0.03).back('whitewash line', 0, 3.8, 15, 0.1, '#f2efe6', {}, 0.05).back('tiled eave', 0, 4.1, 15, 0.4, '#4a4f55', {}, 0.12);
  r.items.push({ n: 'roof tile ridges', layer: 'wall', parts: Array.from({ length: 25 }, (_, k): Part => ({ g: 'box', p: [r2(-7.2 + k * 0.6), 4.12, r.B + 0.07], s: [0.05, 0.4, 0.14], c: '#3a3f45' })) });
  for (const xs of [[-6.9, -6.55, -6.2, -5.85], [5.85, 6.2, 6.55, 6.9]]) xs.forEach((x, k) => {
    const top = [3.7, 3.4, 3.65, 3.2][k], h = top - 0.9;
    r.items.push({ n: 'bamboo', layer: 'wall', parts: [{ g: 'box', p: [x, r2(0.9 + h / 2), r.B + 0.03], s: [0.08, r2(h), 0.06], c: '#6a9a3c' }, el(x + 0.15, r2(top - 0.2), r.B + 0.08, 0.28, 0.1, 0.02, '#4f8a2e'), el(x - 0.15, r2(top - 0.55), r.B + 0.08, 0.28, 0.1, 0.02, '#5b9a38')] });
  });
  r.back('station name sign', 0.4, 2.75, 3.6, 1.0, '#c9a04a', {}, 0.06).back('station name sign backing', 0.4, 2.75, 3.4, 0.8, '#3b2418', {}, 0.09);
  r.items.push({ n: 'station name lettering', layer: 'wall', parts: [-0.8, 0.0, 0.8, 1.6].map((x): Part => ({ g: 'box', p: [x, 2.75, r.B + 0.055], s: [0.42, 0.42, 0.11], c: '#e8c15a' })) });
  latticeWindow(r, -4.2, 2.8); latticeWindow(r, 4.4, 2.8);
  /* 铁轨（贴地）：一条道砟、一根根枕木、两根钢轨，横穿全宽；前面一条黄色的安全线 */
  r.items.push({ n: 'railway track', layer: 'flat', parts: [{ g: 'box', p: [0, 0.012, TRACK_Z], s: [15, 0.02, 1.5], c: '#8d877d' },
    ...Array.from({ length: 25 }, (_, k): Part => ({ g: 'box', p: [r2(-7.2 + k * 0.6), 0.032, TRACK_Z], s: [0.2, 0.02, 1.2], c: '#6d5a44' })),
    ...RAILS_Z.map((z): Part => ({ g: 'box', p: [0, 0.052, z], s: [15, 0.02, 0.07], c: '#9aa0a8' }))] });
  r.flat('safety line', 0, -1.62, 15, 0.12, YELLOW, 0.015);
  r.move(touristTrain(), [MINI_RUN.a, MINI_RUN.y, TRACK_Z], [MINI_RUN.b, MINI_RUN.y, TRACK_Z], 24, { mode: 'stop' });
  /* 月台雨棚：三根木柱撑着一片棚顶，前沿一道深色的檐板和一条金边，檐下挂一排红灯笼 */
  for (const x of CANOPY.posts) r.put('canopy post', [bx(0, 0, 0, 0.26, 0.12, 0.26, '#8c8478'), bx(0, 0.12, 0, 0.16, CANOPY.y - 0.12, 0.16, '#5d3a1f')], x, CANOPY.z);
  r.ceil('platform canopy', [bx(0, CANOPY.y, CANOPY.z, 10.4, 0.08, 2.3, '#7a4a2a'), bx(0, 3.08, 0.575, 10.6, 0.28, 0.05, '#5d3a1f'), bx(0, 3.18, 0.605, 10.2, 0.06, 0.01, '#c9a04a')]);
  r.ceil('lantern', [-4.6, -2.76, -0.92, 0.92, 2.76, 4.6].flatMap((x) => [cy(x, 2.93, 0.575, 0.01, 0.15, '#3e2723'), cy(x, 2.88, 0.575, 0.06, 0.05, '#ffb300'), sp(x, 2.7, 0.575, 0.18, '#e53935', { glow: true }), cy(x, 2.42, 0.575, 0.02, 0.1, '#ffb300')]));
  /* 左前的木头站房；雨棚下三条面朝铁轨的长椅；前面两个花箱 */
  r.put('station house', stationHut(), HUT.x, HUT.z);
  for (const x of [-2.2, 2.2, 5.3]) r.put('seating bench', benchBack(2.0, '#8d6e63'), x, 0.25, P);
  r.put('planter box', planter(), -2.2, 3.35).put('planter box', planter(), 1.0, 3.35);
  /* 人：上班的两个——站房里的售票员（从窗口看得见），站在铁轨边的列车员；客人：拿手机拍小火车的、坐在长椅上等车的两个、窗口买票的 */
  r.who(HUT.x, 1.3, { staff: true, on: true, ry: 0, wear: 6 }).who(5.0, -1.25, { staff: true, ry: -P / 2, wear: 4, hat: 'cap:#c62828' });
  r.who(-1.2, -1.25, { ry: P, hold: 'phone' }).sit(-2.7, 0.25, P).sit(2.7, 0.25, P).who(HUT.x, 3.15, { ry: P, hold: 'bag' });
  /* 背景人：另一个拍小火车的、看站名牌的、坐着等车的三个、沿着月台走过去的 */
  r.ex(2.2, -1.3, { ry: P, hold: 'phone' }).ex(-0.4, -1.3, { ry: P }).exs(-1.7, 0.25, P).exs(1.7, 0.25, P).exs(5.8, 0.25, P).ex(-2.8, 1.6, { walk: [2.6, 1.6], hold: 'bag' });
  return r;
}

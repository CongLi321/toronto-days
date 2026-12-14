// 湖滨大厦、梅尔拉斯特曼广场两座塔楼的大堂，和枫叶花园里的物业服务中心（spec-match.md 3.2 的 M4 三行）。原来这三处进去都是街上背景写字楼那一间 12 米的小大堂，只差沙发的颜色。
// lobby/tencent「湖滨大厦 · 大堂」：后墙一整面落地窗，窗里一高一矮两栋楼、三条连廊（地标卡上就写着“三条连廊”）；一排六台刷卡闸机，员工从中间的通道进出；骑手在外卖柜前取餐，送餐机器人来回跑。
// lobby/skycity「梅尔拉斯特曼广场 · 大堂」：窗里两栋一块块错开的塔楼，半空一座连桥；左墙一面亮着的无人机产品墙，三座无人机展台，右边一个试飞展示笼，笼里一架在悬停，大堂上空还飞着一架。
// lobby/estate「物业服务中心」：公告栏、3 × 2 的监控屏、绿色快递柜、L 形物业前台、报修登记台、访客登记机、两道通往小区里面的门禁闸。
// 三间都挂在现成的 lobby 种类下，不加新种类：行当表一变长，全城每家店的店员都会换人。上班的位置照样留两个（大堂用的是楼里那一批前台、保安）。
// 屋里不放带字的东西，颜色和形状说明是什么地方，所以不添新的真实世界说法。纯数据，只引 roomKit。规矩由 app/parkLobbies.test.ts 查，接线以后 venues.test.ts 也查。
import { P, Rm, at, barstool, bx, counter, cy, egate, kiosk, lift, monitor, plant, round, sofa, sp, table, waitRow, type Part } from '../roomKit';

/** 两点之间的朝向：站在 (x, z) 的人面朝 (tx, tz) */
const face = (x: number, z: number, tx: number, tz: number): number => Math.round(Math.atan2(tx - x, tz - z) * 1000) / 1000;
/** 外卖骑手：黄衣服、黄头盔 */
const RIDER = { wear: 2, hat: 'helmet:#fdd835' };

/**
 * 一架无人机（在自己的坐标里，机身底在 y，中心在原点上方）：机身、斜着交叉的两根机臂、四个桨盘。k 是大小（1 的时候桨盘外沿 0.4 米）。
 * 机臂斜 45 度：转过的方块不算进“两个面贴在一起”的检查，四个桨盘是圆柱，所以几架摆在一起也不会闪。
 */
export function drone(y: number, body: string, k = 1): Part[] {
  const a = 0.28 * k, arm = (ry: number): Part => ({ g: 'box', p: [0, y + 0.05 * k, 0], s: [0.85 * k, 0.025 * k, 0.04 * k], c: '#3a3d45', ry });
  return [bx(0, y, 0, 0.2 * k, 0.07 * k, 0.2 * k, body), arm(P / 4), arm(-P / 4), ...[[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([i, j]) => cy(i * a, y + 0.065 * k, j * a, 0.12 * k, 0.01, '#9aa0a6'))];
}

// ── 湖滨大厦 · 大堂 ──

/** 刷卡闸机（在自己的坐标里 1.0 宽、1.4 深，人顺着 z 走）：两边两个不锈钢闸箱，箱顶前半截一条亮灯、后半截一块刷卡板，中间两扇玻璃翼 */
const speedGate = (): Part[] => [bx(-0.42, 0, 0, 0.16, 1.0, 1.4, '#d5d9de'), bx(0.42, 0, 0, 0.16, 1.0, 1.4, '#d5d9de'),
  bx(-0.42, 1.0, 0.3, 0.1, 0.015, 0.6, '#4fc3f7', { glow: true }), bx(0.42, 1.0, 0.3, 0.1, 0.015, 0.6, '#4fc3f7', { glow: true }),
  bx(-0.42, 1.0, -0.4, 0.12, 0.04, 0.18, '#22252b'), bx(0.42, 1.0, -0.4, 0.12, 0.04, 0.18, '#22252b'),
  bx(-0.2, 0.35, 0, 0.26, 0.6, 0.02, '#cfe8f5'), bx(0.2, 0.35, 0, 0.26, 0.6, 0.02, '#cfe8f5')];
/** 外卖柜（在自己的坐标里 1.4 宽、1.9 高、0.5 深，正面朝 +z）：白柜身，三列四排黄、橙两色的格子门，中间一格是一块亮着的屏，顶上一条黄色的灯牌 */
function mealLocker(): Part[] {
  const out: Part[] = [bx(0, 0, 0, 1.4, 1.9, 0.5, '#eceff1'), bx(0, 1.9, 0, 1.4, 0.06, 0.5, '#ffb300')];
  for (let c = 0; c < 3; c++) for (let k = 0; k < 4; k++) out.push(c === 1 && k === 2 ? bx(0, 0.94, 0.253, 0.36, 0.3, 0.006, '#3fd0ff', { glow: true }) : bx(-0.46 + c * 0.46, 0.1 + k * 0.42, 0.253, 0.42, 0.38, 0.006, (c + k) % 2 ? '#ffca28' : '#ffa726'));
  return out;
}
/** 高脚桌：一张高圆桌，左右各一把吧凳 */
const highTable = (): Part[] => [...round(0.4, 1.05, '#a0714a'), ...at(barstool('#3a3d45'), -0.62, 0), ...at(barstool('#3a3d45'), 0.62, 0)];
/** 闸机那一排的中心 z，六台的中心 x：左三台、右三台，中间留 1.6 米的通道 */
export const TENCENT_GATE_Z = -1.2;
export const TENCENT_GATES = [-3.3, -2.3, -1.3, 1.3, 2.3, 3.3];

/** lobby/tencent：16 × 10 × 6 米。门在右墙 z = 3 */
export function tencentLobby(): Rm {
  const r = new Rm(16, 10, 6); r.own = true; r.lamp = false; r.wall = '#f2f1ec'; r.floor = '#d9d3c7'; r.light = { amb: 1.15, point: 8, tint: '#fff6e8' };
  /* 后墙：一整面落地窗（窗外是天），窗里一高一矮两栋深色的楼，三条连廊横着把它们扣在一起；楼身上一道道浅色的窗带；白色的窗框压在最前面 */
  r.back('floor-to-ceiling window', 0, 2.95, 15.2, 5.4, '@sky', { glow: true }, 0.04);
  r.back('tower silhouette', -2.3, 2.85, 2.6, 5.2, '#2f3a48', {}, 0.06).back('tower silhouette', 2.3, 2.25, 2.6, 4.0, '#3a4656', {}, 0.06);
  for (let i = 0; i < 8; i++) r.back('window band', -2.3, 0.7 + i * 0.6, 2.2, 0.12, '#5b6b80', {}, 0.07);
  for (let i = 0; i < 6; i++) r.back('window band', 2.3, 0.7 + i * 0.6, 2.2, 0.12, '#5b6b80', {}, 0.07);
  for (const y of [1.4, 2.6, 3.8]) r.back('skybridge', 0, y, 2.4, 0.42, '#c9d3dc', {}, 0.08);
  r.back('window frame', 0, 0.2, 15.3, 0.1, '#f4f4f1', {}, 0.09).back('window frame', 0, 5.7, 15.3, 0.1, '#f4f4f1', {}, 0.09);
  for (const x of [-7.58, -5.04, -2.52, 0, 2.52, 5.04, 7.58]) r.back('window frame', x, 2.95, 0.07, 5.6, '#f4f4f1', {}, 0.09); /* 两头的竖框压过玻璃的边：两条边对齐在同一个平面上会闪 */
  /* 左墙高处一块大屏（下沿 2 米，墙根空着给装扮），右墙高处一块木饰面 */
  r.left('big screen frame', -1.6, 3.2, 4.2, 2.4, '#1b1f27', {}, 0.04).left('big screen', -1.6, 3.2, 4.0, 2.2, '#2a6fd6', { glow: true }, 0.06);
  r.left('big screen image', -2.6, 3.5, 1.4, 0.9, '#e3f2fd', { glow: true }, 0.08).left('big screen image', -0.65, 3.75, 1.7, 0.3, '#ffffff', { glow: true }, 0.08).left('big screen image', -0.9, 2.95, 1.2, 0.5, '#7ee2b8', { glow: true }, 0.08);
  r.right('wood panelling', 0.3, 3.4, 2.6, 2.4, '#b08455', {}, 0.05);
  /* 中间一排六台刷卡闸机，中间的通道留给员工进出 */
  for (const x of TENCENT_GATES) r.put('card turnstile', speedGate(), x, TENCENT_GATE_Z);
  /* 左前：长木前台（正面一条亮的灯带，台上两台朝里的显示器）；右前：两台访客机 */
  r.put('front desk', [...counter(4.4, 0.8, 1.1, '#a0714a', '#f4f4f1'), bx(0, 0.4, 0.403, 2.2, 0.28, 0.006, '#4fc3f7', { glow: true }), ...at(lift(monitor('#9fd8ff'), 1.15), -1.0, -0.15, P), ...at(lift(monitor('#c8f7d8'), 1.15), 1.0, -0.15, P)], -4.6, 1.6);
  r.put('visitor kiosk', kiosk('#1e88e5'), 2.0, 1.4).put('visitor kiosk', kiosk('#1e88e5'), 2.8, 1.4);
  /* 右墙后半截：两组外卖柜，正面朝屋里（离门口远远的） */
  r.put('delivery locker', mealLocker(), 7.75, -3.45, -P / 2).put('delivery locker', mealLocker(), 7.75, -2.0, -P / 2);
  /* 右前的咖啡角：一条木吧台（台上一台咖啡机、一摞纸杯，正面朝屋里），两张高脚桌 */
  r.put('coffee corner', [...counter(1.8, 0.5, 1.0, '#a0714a', '#f4f4f1'), bx(-0.45, 1.05, -0.05, 0.4, 0.45, 0.3, '#3a3d45'), bx(-0.45, 1.3, 0.103, 0.2, 0.1, 0.006, '#ffb74d', { glow: true }), cy(0.25, 1.05, 0, 0.05, 0.16, '#ffffff'), cy(0.45, 1.05, 0, 0.05, 0.12, '#ffffff')], 4.6, 4.35, P);
  r.put('high table', highTable(), 3.3, 2.8).put('high table', highTable(), 5.6, 2.3);
  r.put('Potted plant', plant(1.0), -7.2, -4.3).put('Potted plant', plant(1.0), -1.7, -4.25);
  r.ceil('LED strip', [-3.0, 0, 3.0].map((z) => bx(0, 5.8, z, 12, 0.05, 0.12, '#fff7e0', { glow: true })));
  /* 人：前台两位排在最前面；客人：前台办事的、访客机前登记的、外卖柜前取餐的骑手、坐在咖啡角的、在窗前拍连廊的 */
  r.who(-5.6, 0.75, { staff: true, ry: 0 }).who(-3.6, 0.75, { staff: true, ry: 0 });
  r.who(-4.6, 2.5, { ry: P }).who(2.0, 2.0, { ry: P }).who(7.0, -3.6, { ry: P / 2, ...RIDER, hold: 'box' }).sit(2.68, 2.8, P / 2, { y: 0.3 }).who(3.6, -4.1, { ry: P, hold: 'phone' });
  r.ex(2.85, 1.95, { ry: P, hold: 'phone' }).exs(6.22, 2.3, -P / 2, { y: 0.3 });
  /* 员工四个刷卡过闸：进去的两个走通道左边那一道，出来的两个走右边那一道，前后隔开 1.2 米 */
  r.ex(-0.3, 3.6, { walk: [-0.3, -2.8], hold: 'cup' }).ex(-0.3, 2.4, { walk: [-0.3, -4.0] }).ex(0.3, -3.8, { walk: [0.3, 2.4], hold: 'bag' }).ex(0.3, -2.6, { walk: [0.3, 3.6] });
  /* 送餐机器人：在外卖柜和闸机之间来回，到了一头停一会儿 */
  r.move([cy(0, 0, 0, 0.2, 0.05, '#22252b'), bx(0, 0.05, 0, 0.5, 0.55, 0.45, '#f4f4f1'), bx(0, 0.6, 0, 0.42, 0.25, 0.4, '#3a3d45'), bx(0, 0.66, 0.203, 0.3, 0.12, 0.006, '#4fc3f7', { glow: true })], [6.85, 0, -2.5], [4.45, 0, -2.5], 12, { mode: 'stop' });
  return r;
}

// ── 梅尔拉斯特曼广场 · 大堂 ──

/** 无人机产品墙（在自己的坐标里 4.0 宽、2.4 高、0.44 深，正面朝 +z）：亮着的背板、两根立柱、一条踢脚、三层白隔板，每层四架小无人机模型 */
function productWall(): Part[] {
  const white = '#f4f6f8', out: Part[] = [bx(0, 0, -0.17, 3.9, 2.3, 0.04, '#e3f2fd', { glow: true }), bx(-1.98, 0, 0.02, 0.04, 2.4, 0.38, white), bx(1.98, 0, 0.02, 0.04, 2.4, 0.38, white), bx(0, 0, 0.035, 3.92, 0.12, 0.34, white)];
  const tones = [white, '#3a3d45', '#ff7043', '#90a4ae'];
  [0.62, 1.22, 1.82].forEach((y, i) => { out.push(bx(0, y, 0.035, 3.92, 0.03, 0.34, white)); [-1.38, -0.46, 0.46, 1.38].forEach((x, k) => out.push(...at(drone(y + 0.03, tones[(i + k) % 4], 0.5), x, 0.05))); });
  return out;
}
/** 无人机展台：一圈亮边的白色圆台，上面一架大一点的无人机模型，机身底下吊一个小相机 */
const droneStand = (body: string): Part[] => [cy(0, 0, 0, 0.55, 0.08, '#b0b6bd'), cy(0, 0.08, 0, 0.42, 0.8, '#f4f6f8'), cy(0, 0.88, 0, 0.5, 0.05, '#3fd0ff', { glow: true }), cy(0, 0.93, 0, 0.12, 0.06, '#8a9099'),
  ...drone(0.99, body), sp(0, 0.97, 0.06, 0.04, '#15171c')];
/** 试飞展示笼（2.4 见方、2.8 高）：深色底板上一个黄圈当起降点，四角细柱，半腰和顶上各一圈细边框 */
function flightCage(): Part[] {
  const c = '#3a3d45', out: Part[] = [bx(0, 0, 0, 2.3, 0.04, 2.3, '#2b2f36'), cy(0, 0.04, 0, 0.5, 0.006, '#f2c200')];
  for (const [i, k] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) out.push(bx(i * 1.17, 0, k * 1.17, 0.06, 2.8, 0.06, c));
  for (const y of [1.4, 2.75]) out.push(bx(0, y, -1.17, 2.28, 0.05, 0.04, c), bx(0, y, 1.17, 2.28, 0.05, 0.04, c), bx(-1.17, y, 0, 0.04, 0.05, 2.28, c), bx(1.17, y, 0, 0.04, 0.05, 2.28, c));
  return out;
}
/** 试飞展示笼的中心 */
export const SKY_CAGE: [number, number] = [5.0, -1.6];

/** lobby/skycity：16 × 10 × 6.5 米。门在右墙 z = 3 */
export function skycityLobby(): Rm {
  const r = new Rm(16, 10, 6.5); r.own = true; r.lamp = false; r.wall = '#eef1f3'; r.floor = '#c9ced3'; r.light = { amb: 1.15, point: 8, tint: '#eef6ff' };
  /* 后墙中段一扇大落地窗：窗里两栋一块块错开的塔楼（像悬在外面的），半空一座连桥把两栋楼连起来，桥底一条亮灯 */
  r.back('floor-to-ceiling window', 0, 3.1, 10, 5.6, '@sky', { glow: true }, 0.04);
  for (const [x, y, w, h] of [[-2.4, 1.35, 2.0, 2.1], [-2.7, 3.2, 2.0, 1.6], [-2.2, 4.8, 2.0, 1.6], [2.4, 1.15, 2.0, 1.7], [2.7, 2.9, 2.0, 1.8], [2.2, 4.55, 2.0, 1.5]]) r.back('tower silhouette', x, y, w, h, '#56626d', {}, 0.06);
  r.back('suspended bridge', 0, 4.55, 2.8, 0.3, '#d8dee3', {}, 0.08).back('bridge light', 0, 4.38, 2.4, 0.04, '#9fe3ff', { glow: true }, 0.07);
  r.back('window frame', 0, 0.25, 10.1, 0.1, '#e9edf0', {}, 0.09).back('window frame', 0, 5.95, 10.1, 0.1, '#e9edf0', {}, 0.09);
  for (const x of [-5.0, -2.5, 0, 2.5, 5.0]) r.back('window frame', x, 3.1, 0.08, 5.8, '#e9edf0', {}, 0.09);
  /* 左墙：亮着的无人机产品墙；左前：前台（正面朝门，台上一台显示器、一架小无人机模型） */
  r.put('product wall', productWall(), -7.8, -1.6, P / 2);
  r.put('front desk', [...counter(3.0, 0.8, 1.1, '#f4f6f8', '#2b2f36'), bx(0, 0.5, 0.403, 2.6, 0.06, 0.006, '#3fd0ff', { glow: true }), ...at(lift(monitor('#9fd8ff'), 1.15), 0.6, -0.15, P), ...drone(1.15, '#f4f6f8', 0.6).map((x) => ({ ...x, p: [x.p[0] - 0.8, x.p[1], x.p[2]] as [number, number, number] }))], -5.6, 2.2, P / 2);
  /* 后面靠窗：三台闸机；中间：三座无人机展台；右边：试飞展示笼 */
  for (const x of [-4.6, -3.5, -2.4]) r.put('turnstile', egate(), x, -3.4);
  r.put('drone display', droneStand('#f4f6f8'), -4.2, -1.0).put('drone display', droneStand('#3a3d45'), -1.4, -0.2).put('drone display', droneStand('#ff7043'), 1.4, -1.0);
  r.put('flight demo cage', flightCage(), SKY_CAGE[0], SKY_CAGE[1]);
  /* 前面：两张面对面的沙发，中间一张茶几；两个角落各一盆绿植 */
  r.put('Sofa', sofa(2.0, '#5b8fd0'), -3.0, 3.6, P / 2).put('tea table', table(0.8, 1.4, 0.42, '#e9edf0'), -1.7, 3.6).put('Sofa', sofa(2.0, '#5b8fd0'), -0.4, 3.6, -P / 2);
  r.put('Potted plant', plant(1.0), 6.9, -4.2).put('Potted plant', plant(1.0), -6.9, -4.3);
  r.ceil('light ring', [cy(-3.2, 6.2, -0.6, 1.1, 0.05, '#e3f2fd', { glow: true }), cy(1.4, 6.2, -0.6, 1.1, 0.05, '#e3f2fd', { glow: true }), cy(-1.7, 6.2, 3.6, 0.8, 0.05, '#e3f2fd', { glow: true })]);
  /* 人：前台两位排在最前面；拿手机当遥控器的人站在笼子前面演示，四五个人围着笼子看；还有前台办事的、坐沙发的 */
  const [cx, cz] = SKY_CAGE;
  r.who(-6.6, 1.5, { staff: true, ry: P / 2 }).who(-6.6, 2.9, { staff: true, ry: P / 2 });
  r.who(5.0, 0.15, { ry: face(5.0, 0.15, cx, cz), hold: 'phone' }).who(4.1, 0.45, { ry: face(4.1, 0.45, cx, cz) }).who(5.9, 0.45, { ry: face(5.9, 0.45, cx, cz), hold: 'phone' }).who(3.25, -0.9, { ry: face(3.25, -0.9, cx, cz) });
  r.sit(-2.95, 3.1, P / 2).who(-4.5, 2.2, { ry: -P / 2 });
  r.ex(6.75, -1.2, { ry: face(6.75, -1.2, cx, cz) }).ex(4.9, 0.95, { ry: face(4.9, 0.95, cx, cz) }).exs(-0.45, 4.0, -P / 2).ex(-6.9, -1.0, { ry: -P / 2 }).ex(-1.4, 0.75, { ry: P, hold: 'phone' });
  /* 员工抱着纸箱从前台那头走到展示笼那头 */
  r.ex(-4.4, 1.4, { walk: [3.0, 1.4], hold: 'box' });
  /* 会动的：笼里那架上下悬停；另一架在大堂上空来回飞 */
  r.move(drone(0, '#f4f6f8', 0.8), [cx, 0.6, cz], [cx, 2.2, cz], 3, { mode: 'swing' });
  r.move(drone(0, '#ff7043', 0.9), [-3.6, 4.6, -1.0], [2.6, 4.6, -1.0], 10, { mode: 'swing' });
  return r;
}

// ── 物业服务中心 ──

/** 快递柜（在自己的坐标里 2.4 宽、1.9 高、0.5 深，正面朝 +z）：绿色柜身，五列四排浅绿、深绿两色的格子门，正中一格是一块亮着的取件屏 */
function parcelLocker(): Part[] {
  const out: Part[] = [bx(0, 0, 0, 2.4, 1.9, 0.5, '#2e7d32'), bx(0, 1.9, 0, 2.4, 0.08, 0.5, '#1b5e20')];
  for (let c = 0; c < 5; c++) for (let k = 0; k < 4; k++) out.push(c === 2 && k === 2 ? bx(0, 0.94, 0.253, 0.36, 0.3, 0.006, '#3fd0ff', { glow: true }) : bx(-0.92 + c * 0.46, 0.1 + k * 0.42, 0.253, 0.42, 0.38, 0.006, (c + k) % 2 ? '#66bb6a' : '#43a047'));
  return out;
}
/**
 * L 形的物业前台（在自己的坐标里：长的一段 3.2 × 0.7 顺着 x，右头往前拐出一段 0.7 × 1.1）：米白的柜身、深绿的台面，正面一条绿色的灯带；
 * 台上一台朝里的显示器、一个服务铃、一摞单子
 */
function estateDesk(): Part[] {
  const body = '#e8e2d6', top = '#56705a';
  return [bx(0, 0, 0, 3.2, 1.05, 0.7, body), bx(1.6, 0, 0.9, 0.7, 1.05, 1.1, body), bx(0, 1.05, 0, 3.28, 0.04, 0.78, top), bx(1.6, 1.05, 0.94, 0.78, 0.04, 1.1, top),
    bx(-0.2, 0.3, 0.353, 2.6, 0.12, 0.006, '#43a047', { glow: true }), ...at(lift(monitor('#9fd8ff'), 1.09), -0.6, -0.1, P), cy(0.4, 1.09, 0.15, 0.05, 0.04, '#c9a04a'), bx(1.0, 1.09, 0.05, 0.3, 0.05, 0.22, '#fafafa')];
}
/** 门禁闸（在自己的坐标里 1.04 宽、0.5 深）：两根灰色闸柱，中间一扇玻璃摆门，右边柱顶一块亮着的刷卡板 */
const accessGate = (): Part[] => [bx(-0.45, 0, 0, 0.14, 1.0, 0.5, '#8a9099'), bx(0.45, 0, 0, 0.14, 1.0, 0.5, '#8a9099'), bx(0, 0.25, 0, 0.7, 0.72, 0.03, '#cfe8f5'), bx(0.45, 1.0, 0.08, 0.1, 0.03, 0.16, '#39e58c', { glow: true })];
/** 报修登记台：一张齐腰高的小桌，台面上一摞报修单、一支笔，后沿立着一块绿色的小牌子 */
const repairDesk = (): Part[] => [...table(1.0, 0.55, 1.0, '#e8e2d6', '#8a9099'), bx(-0.2, 1.0, 0.02, 0.3, 0.06, 0.22, '#fafafa'), { g: 'cyl', p: [0.1, 1.012, 0.05], s: [0.008, 0.16, 0.008], c: '#1e88e5', rz: P / 2 }, bx(0.3, 1.0, -0.2, 0.3, 0.22, 0.03, '#43a047')];

/** lobby/estate：12 × 8.4 × 3.4 米。门在右墙 z = 2.2 */
export function estateOffice(): Rm {
  const r = new Rm(12, 8.4, 3.4); r.own = true; r.wall = '#eef0ea'; r.floor = '#cdc8bc'; r.light = { amb: 1.15, point: 7, tint: '#fff4e0' };
  /* 后墙：左边公告栏（八张通知，白的和浅黄的），中间一组 3 × 2 的监控屏，右边一扇通往小区里面的玻璃门 */
  r.items.push({ n: 'bulletin board', layer: 'wall', parts: [{ g: 'box', p: [-3.2, 1.7, r.B + 0.025], s: [2.4, 1.2, 0.05], c: '#4a6a8a' },
    ...[-4.1, -3.5, -2.9, -2.3].flatMap((x, k) => [1.45, 1.95].map((y, j): Part => ({ g: 'box', p: [x, y, r.B + 0.04], s: [0.4, 0.42, 0.08], c: (k + j) % 3 ? '#fafafa' : '#fff3c4' })))] });
  const tv = ['#7fb3a0', '#8fa8c8', '#a0b89a', '#9aa8b8', '#88b0a8', '#b0b8c4'];
  r.items.push({ n: 'security monitor', layer: 'wall', parts: [{ g: 'box', p: [0.6, 2.25, r.B + 0.025], s: [2.1, 1.0, 0.05], c: '#22252b' },
    ...[2.02, 2.48].flatMap((y, j) => [-0.68, 0, 0.68].map((dx, i): Part => ({ g: 'box', p: [0.6 + dx, y, r.B + 0.04], s: [0.62, 0.42, 0.08], c: tv[j * 3 + i], glow: true })))] });
  r.back('inner door', 4.0, 1.15, 1.7, 2.3, '#5d6b74', {}, 0.05).back('inner door glass', 4.0, 1.1, 1.5, 2.05, '@sky', { glow: true }, 0.08);
  /* 左墙：绿色快递柜，正面朝屋里 */
  r.put('parcel locker', parcelLocker(), -5.75, -1.7, P / 2);
  /* 中间靠后：L 形物业前台；右后：两道门禁闸挡在玻璃门前；右边：访客登记机 */
  r.put('management desk', estateDesk(), -0.2, -2.0);
  r.put('access gate', accessGate(), 3.6, -2.9).put('access gate', accessGate(), 4.7, -2.9);
  r.put('visitor sign-in kiosk', kiosk('#43a047'), 2.9, -1.0);
  /* 前面：报修登记台、一排等候椅、一盆绿植 */
  r.put('maintenance request desk', repairDesk(), -3.4, 1.5).put('waiting chair', waitRow(4, '#5b8fd0'), 0.6, 3.3).put('Potted plant', plant(1.0), -5.3, 3.5);
  /* 人：保安站在门禁闸旁、前台文员在台后，两位上班的排在最前面；住户在快递柜前取件、老人看公告、有人在报修台填单、访客在登记机前、等候椅上坐着一位 */
  r.who(5.55, -2.3, { staff: true, ry: -P / 2, wear: 4, hat: 'cap:#1e3a5f' }).who(-0.6, -3.0, { staff: true, ry: 0 });
  r.who(-4.9, -1.7, { ry: -P / 2, hold: 'box' }).who(-3.2, -3.55, { ry: P }).who(-3.4, 2.1, { ry: P }).who(2.9, -0.35, { ry: P }).sit(-0.24, 3.32, 0);
  /* 快递员抱着箱子从门口那头走到快递柜前；等候椅上再坐一位；一位住户正要刷卡进小区 */
  r.ex(2.6, 1.0, { walk: [-4.6, 0.3, -P / 2], hold: 'box', wear: 4 }).exs(0.88, 3.32, 0).ex(4.15, -1.9, { ry: P });
  return r;
}

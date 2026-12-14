// 搭屋子用的“积木”：几何体的写法（方块、圆柱、球）、常用的家具（椅子、桌子、柜台、货架……）、一间屋子的草稿（Rm：往里摆东西、安排人站哪）。
// 2026-11-27 从 venueRooms.ts 里拆出来的：这样每间屋子可以写在自己的文件里（app/rooms/*.ts），几个人同时写也不会改到同一个文件。
// 纯数据和纯算术，不碰 three、不碰浏览器。规矩（家具不互相插、人不站进家具、两个颜色不一样的面不贴在同一个平面上）由 venues.test.ts 查。
import type { RoomKind, RoomRef } from './venues';

export type V3 = [number, number, number];
/** 一个几何体：box 方块（s 是长宽高）、cyl 圆柱（s 是半径、高、半径）、sph 球（s 是三个方向的半径）。转动的顺序：先 rz、再 rx，最后 ry（在地上转） */
export interface Part { g: 'box' | 'cyl' | 'sph'; p: V3; s: V3; c: string; rx?: number; ry?: number; rz?: number; /** which object of the surroundings this part belongs to (rooms/around.ts settle): a whole object is kept or taken away together */ o?: number; /** 自己发亮（屏幕、灯、灯箱）。颜色写 '@sky' 的是窗外：白天是天光，晚上是夜色 */ glow?: boolean }
/** std 占地的家具；flat 贴在地上的（地毯、黄线），不挡路；wall 贴在墙上的；ceil 挂在高处的（灯、二楼的楼板），不挡路 */
export type Layer = 'std' | 'flat' | 'wall' | 'ceil';
export interface Item { n: string; layer: Layer; parts: Part[] }
export type Pose = 'Idle' | 'Sitting' | 'Run' | 'Clapping' | 'Jump' | /** 扛着杠铃一蹲一起（画的时候是站着的人加一根跟着上下动的杠铃） */ 'Squat';
/** 一个人的位置。staff：留给在这儿上班的人；on：就在家具上（坐在椅子上、站在柜台围成的圈里、跑步机上），不查“人有没有站进家具” */
/** 手里拿的东西（挂在手的骨头上，跟着动作走）：哑铃、话筒、购物袋、菜篮、球拍、扳手、手机、杯子、抱着的纸箱 */
export type Hold = 'dumbbell' | 'mic' | 'bag' | 'basket' | 'racket' | 'wrench' | 'phone' | 'cup' | 'box';
export interface Stand { x: number; z: number; y?: number; ry?: number; a?: Pose; staff?: boolean; on?: boolean; /** 举铁的人：杠铃在多高（肩上 1.42，硬拉提在手里 0.82） */ bar?: number;
  /** 沿着一条线来回走：走到 (x2, z2) 站一会儿（面朝 ry2，不写就是走过来的方向），再走回来。巡线的线长、理货的、逛的 */ walk?: [number, number, number?];
  /** 工服：上衣换成这个颜色（Person.tsx 上衣色表里的第几个：0 红 1 橙 2 黄 3 绿 4 蓝 5 紫 6 白 7 黑 8 粉 9 青） */ wear?: number;
  /** 帽子：'helmet:#f2c200' 安全帽、'cap:#1e88e5' 工帽、'chef' 厨师帽、'nurse' 护士帽 */ hat?: string; hold?: Hold }
/** 屋里会动的东西：parts 在 a、b 两点之间走，t 秒一趟。mode：loop 走到头从头再来（流水线上的货），swing 来回荡，stop 走到头停一会儿再回去（进站的车、叉车）；n：同样的东西隔开排几个；spin：自己转（吊扇，弧度每秒） */
export interface Mover { parts: Part[]; a: V3; b: V3; t: number; mode?: 'loop' | 'swing' | 'stop'; n?: number; spin?: number; /** 错开多少（0–1 格）：两组东西走同一条线的时候用 */ off?: number }
export interface RoomPlan { kind: RoomKind; v: string; w: number; d: number; h: number; wall: string; floor: string; /** 门在右墙上的哪个位置（z） */ door: number; items: Item[]; stand: Stand[];
  /** 屋里的“背景人”：不认识的客人，正在干这个地方该干的事（打游戏、跑步、排队、吃饭）。有名有姓、能聊天的人站 stand 里的位置 */ extras: Stand[]; light: { amb: number; point: number; tint: string }; movers: Mover[];
  /** 墙：all 固定后墙和左墙（屋里）；back 只有后面一面（露天的夜市：后面是街上的楼）；none 一面都没有 */ walls: 'all' | 'back' | 'none';
  /** Optional visual hooks (lighting preset, floor / wall textures, lamps, shadow casters): see the header of roomLook.ts */ look?: import('./roomLook').RoomLook;
  /** What lies beyond the part you can walk in (2026-11-28, owner: "your area is limited, but the scene has no ending"): scenery outside the room's floor —
   *  more floor, the next rooms, the street, the city below a tower — drawn but never walked on, never hidden, and fading into the distance (fog = [where it starts, where everything is gone]).
   *  Not in `items`, so none of the furniture rules (inside the room, on the floor, under the ceiling) apply to it. RoomBeyond.tsx draws it. */
  beyond?: { parts: Part[]; fog?: [number, number] } }

export const P = Math.PI;
export const bx = (x: number, y: number, z: number, w: number, h: number, d: number, c: string, o: Partial<Part> = {}): Part => ({ g: 'box', p: [x, y + h / 2, z], s: [w, h, d], c, ...o });
export const cy = (x: number, y: number, z: number, r: number, h: number, c: string, o: Partial<Part> = {}): Part => ({ g: 'cyl', p: [x, y + h / 2, z], s: [r, h, r], c, ...o });
export const sp = (x: number, y: number, z: number, r: number, c: string, o: Partial<Part> = {}): Part => ({ g: 'sph', p: [x, y, z], s: [r, r, r], c, ...o });
export const el = (x: number, y: number, z: number, rx: number, ry: number, rz: number, c: string): Part => ({ g: 'sph', p: [x, y, z], s: [rx, ry, rz], c });
/** 躺着的圆柱（轮子、鼓）：轴沿 x 方向，圆心在 (x, y, z) */
export const wheel = (x: number, y: number, z: number, r: number, t: number, c: string): Part => ({ g: 'cyl', p: [x, y, z], s: [r, t, r], c, rz: P / 2 });
/** 贴在墙上的圆盘（钟、徽牌）：面朝 +z */
export const disc = (x: number, y: number, z: number, r: number, c: string, o: Partial<Part> = {}): Part => ({ g: 'cyl', p: [x, y, z], s: [r, 0.04, r], c, rx: P / 2, ...o });
/** 把一组几何体挪到 (x, z)、在地上转 ry */
export const at = (parts: Part[], x: number, z: number, ry = 0): Part[] => parts.map((p) => { const c = Math.cos(ry), s = Math.sin(ry), [lx, ly, lz] = p.p; return { ...p, p: [x + lx * c + lz * s, ly, z - lx * s + lz * c], ry: (p.ry || 0) + ry }; });
export const lift = (parts: Part[], dy: number): Part[] => parts.map((p) => ({ ...p, p: [p.p[0], p.p[1] + dy, p.p[2]] }));

// ── 常用的家具（都在自己的坐标里，正面朝 +z） ──
export const chair = (c: string, leg = '#6b7078'): Part[] => [bx(0, 0.41, 0, 0.46, 0.07, 0.46, c), bx(0, 0.48, -0.205, 0.46, 0.5, 0.05, c), cy(0, 0, 0, 0.045, 0.41, leg), cy(0, 0, 0, 0.21, 0.03, leg)];
export const gchair = (c: string): Part[] => [bx(0, 0.42, 0, 0.5, 0.1, 0.5, '#1b1d22'), bx(0, 0.52, -0.22, 0.48, 0.72, 0.08, c), bx(0, 1.24, -0.22, 0.3, 0.16, 0.09, '#1b1d22'), cy(0, 0, 0, 0.05, 0.42, '#3a3d45'), cy(0, 0, 0, 0.24, 0.03, '#3a3d45')];
export const stool = (c: string): Part[] => [cy(0, 0, 0, 0.18, 0.45, c)];
export const barstool = (c: string): Part[] => [cy(0, 0, 0, 0.21, 0.03, '#8a9099'), cy(0, 0.03, 0, 0.04, 0.69, '#8a9099'), cy(0, 0.72, 0, 0.19, 0.06, c)];
export const table = (w: number, d: number, h: number, top: string, leg = '#6b7078'): Part[] => [bx(0, h - 0.05, 0, w, 0.05, d, top),
  ...[[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([i, k]) => bx(i * (w / 2 - 0.07), 0, k * (d / 2 - 0.07), 0.05, h - 0.05, 0.05, leg))];
export const round = (r: number, h: number, top: string): Part[] => [cy(0, h - 0.05, 0, r, 0.05, top), cy(0, 0.03, 0, 0.05, h - 0.08, '#6b7078'), cy(0, 0, 0, r * 0.55, 0.03, '#6b7078')];
export const counter = (w: number, d: number, h: number, body: string, top: string): Part[] => [bx(0, 0, 0, w, h, d, body), bx(0, h, 0, w + 0.08, 0.05, d + 0.08, top)];
/** 显示器：底在 y=0，屏幕朝 +z */
export const monitor = (screen: string): Part[] => [cy(0, 0, 0, 0.1, 0.02, '#22252b'), cy(0, 0.02, 0, 0.025, 0.12, '#22252b'), bx(0, 0.14, 0, 0.6, 0.38, 0.03, '#15171c'), bx(0, 0.165, 0.019, 0.54, 0.33, 0.008, screen, { glow: true })];
export const sofa = (w: number, c: string): Part[] => [bx(0, 0, 0.05, w, 0.42, 0.75, c), bx(0, 0.42, -0.3, w, 0.4, 0.2, c), bx(-(w / 2 - 0.09), 0.42, 0.15, 0.18, 0.18, 0.55, c), bx(w / 2 - 0.09, 0.42, 0.15, 0.18, 0.18, 0.55, c)];
export const plant = (k = 1): Part[] => [cy(0, 0, 0, 0.2 * k, 0.38 * k, '#b5714a'), sp(0, 0.9 * k, 0, 0.46 * k, '#3f9a45'), sp(0.16 * k, 1.2 * k, 0.04, 0.28 * k, '#4caf50')];
/** 靠墙的货架：一层层隔板，每层摆一排东西。lit：背板自己亮（酒架） */
export function shelf(w: number, h: number, d: number, frame: string, goods: string[], levels = 4, lit = false): Part[] {
  const out: Part[] = [bx(0, 0, -d / 2 + 0.02, w, h, 0.04, lit ? '#ffe2b0' : frame, lit ? { glow: true } : {}), bx(-(w / 2 - 0.02), 0, 0.02, 0.04, h, d - 0.04, frame), bx(w / 2 - 0.02, 0, 0.02, 0.04, h, d - 0.04, frame)];
  const step = (h - 0.14) / levels, n = Math.max(1, Math.floor((w - 0.16) / 0.38));
  for (let i = 0; i < levels; i++) { const y = 0.1 + i * step; out.push(bx(0, y, 0.03, w - 0.08, 0.03, d - 0.08, frame));
    for (let k = 0; k < n; k++) out.push(bx(-(n - 1) * 0.19 + k * 0.38, y + 0.03, 0.03, 0.3, Math.min(0.34, step - 0.12) * (0.7 + ((i * 3 + k * 5) % 4) * 0.1), d - 0.16, goods[(i * 3 + k) % goods.length])); }
  return out;
}
/** 店中间的矮货架：两面都摆东西 */
export function gondola(w: number, goods: string[]): Part[] {
  const out: Part[] = [bx(0, 0, 0, w, 0.1, 0.7, '#cfc9bd'), bx(0, 0.1, 0, w - 0.04, 1.2, 0.06, '#e8e4dc')], n = Math.max(1, Math.floor((w - 0.1) / 0.38));
  for (const k of [-1, 1]) for (let i = 0; i < 3; i++) { const y = 0.16 + i * 0.38; out.push(bx(0, y, k * 0.19, w - 0.06, 0.03, 0.3, '#e8e4dc'));
    for (let j = 0; j < n; j++) out.push(bx(-(n - 1) * 0.19 + j * 0.38, y + 0.03, k * 0.19, 0.3, 0.2 + ((i + j) % 3) * 0.04, 0.24, goods[(i * 2 + j + (k > 0 ? 3 : 0)) % goods.length])); }
  return out;
}
export const fridge = (): Part[] => [bx(0, 0, 0, 0.9, 1.95, 0.6, '#dfe3e8'), bx(0, 0.28, 0.303, 0.78, 1.5, 0.006, '#d9f3ff', { glow: true }),
  ...['#e53935', '#43a047', '#fb8c00', '#1e88e5'].map((c, i) => bx(0, 0.4 + i * 0.36, 0.31, 0.68, 0.2, 0.006, c, { glow: true })), bx(0, 1.8, 0.303, 0.78, 0.1, 0.006, '#e53935')];
export const bed = (w: number, l: number, sheet: string): Part[] => [bx(0, 0, 0, w, 0.28, l, '#8a6442'), bx(0, 0.28, 0, w - 0.08, 0.16, l - 0.08, '#f4f4f1'), bx(0, 0.44, -l / 2 + 0.32, w * 0.62, 0.09, 0.3, '#ffffff'),
  bx(0, 0.44, 0.3, w - 0.1, 0.07, l * 0.5, sheet), bx(0, 0, -l / 2 - 0.04, w, 0.9, 0.08, '#6d4c41')];
/** 一排连在一起的等候椅：n 个座，朝 +z。第 k 个座的中心在 x = (k - (n-1)/2) × 0.56 */
export function waitRow(n: number, c: string): Part[] {
  const out: Part[] = [bx(0, 0.28, 0, n * 0.56, 0.05, 0.08, '#8a9099'), bx(-(n * 0.28 - 0.1), 0, 0, 0.05, 0.28, 0.4, '#8a9099'), bx(n * 0.28 - 0.1, 0, 0, 0.05, 0.28, 0.4, '#8a9099')];
  for (let k = 0; k < n; k++) { const x = (k - (n - 1) / 2) * 0.56; out.push(bx(x, 0.35, 0.02, 0.48, 0.06, 0.44, c), bx(x, 0.41, -0.2, 0.48, 0.42, 0.05, c)); }
  return out;
}
/** 一个电脑位（网吧、控制室）：人朝后墙坐，屏幕朝镜头。椅子在 (0, 0.48) */
export const pcDesk = (chairC: string, screen: string, more: Part[] = []): Part[] => [...at(table(1.3, 0.65, 0.74, '#3a3f4a', '#22252b'), 0, -0.2), ...at(lift(monitor(screen), 0.74), 0, -0.36),
  bx(0, 0.74, -0.08, 0.42, 0.02, 0.13, '#22252b'), bx(0.33, 0.74, -0.08, 0.07, 0.025, 0.11, '#22252b'), bx(0.46, 0, -0.3, 0.2, 0.44, 0.4, '#15171c'), bx(0.46, 0.1, -0.096, 0.02, 0.24, 0.008, screen, { glow: true }),
  ...at(gchair(chairC), 0, 0.48, P), ...more];
/** 一个工位（写字楼）：隔板、显示器、椅子。椅子在 (0, 0.48) */
export const workDesk = (acc: string, k: number): Part[] => [...at(table(1.4, 0.65, 0.74, '#e9e4da', '#9aa0a8'), 0, -0.2), bx(0, 0.74, -0.49, 1.4, 0.36, 0.03, acc), ...at(lift(monitor(['#9fd8ff', '#e8f0ff', '#c8f7d8'][k % 3]), 0.74), -0.12, -0.34),
  bx(-0.12, 0.74, -0.06, 0.4, 0.02, 0.13, '#3b3f4a'), cy(0.45, 0.74, -0.08, 0.04, 0.09, ['#ff7043', '#ffffff', '#26a69a'][k % 3]), bx(0.5, 0, -0.2, 0.34, 0.55, 0.5, '#b8bec6'), ...at(chair('#3b3f4a'), 0, 0.48, P)];
export const kiosk = (c: string): Part[] => [bx(0, 0, 0, 0.5, 1.25, 0.4, '#e9edf0'), bx(0, 0.75, 0.203, 0.36, 0.3, 0.006, '#3fd0ff', { glow: true }), bx(0, 0.22, 0.203, 0.4, 0.12, 0.006, c)];
export const atm = (): Part[] => [bx(0, 0, 0, 0.7, 1.75, 0.5, '#d8dde2'), bx(0, 1.0, 0.253, 0.4, 0.3, 0.006, '#3fd0ff', { glow: true }), bx(0, 0.8, 0.3, 0.4, 0.04, 0.1, '#8a9099'), bx(0, 1.48, 0.253, 0.6, 0.18, 0.006, '#c62828')];
export const lockers = (w: number): Part[] => { const n = Math.round(w / 0.45), out: Part[] = [bx(0, 0, 0, w, 1.9, 0.5, '#5d7fa3')];
  for (let k = 0; k < n; k++) for (const y of [0.05, 0.98]) out.push(bx(-w / 2 + (k + 0.5) * (w / n), y, 0.253, w / n - 0.06, 0.86, 0.006, '#7396bb'));
  return out; };
export const treadmill = (): Part[] => [bx(0, 0, 0, 0.75, 0.18, 1.7, '#2b2f36'), bx(0, 0.18, 0.12, 0.55, 0.02, 1.3, '#111317'), bx(-0.33, 0.18, -0.7, 0.06, 1.1, 0.06, '#8a9099'), bx(0.33, 0.18, -0.7, 0.06, 1.1, 0.06, '#8a9099'),
  bx(0, 1.2, -0.735, 0.78, 0.3, 0.1, '#22252b'), bx(0, 1.24, -0.679, 0.4, 0.2, 0.008, '#39e58c', { glow: true })];
export const bike = (): Part[] => [bx(0, 0, 0, 0.5, 0.06, 1.1, '#2b2f36'), cy(0, 0.06, 0.25, 0.035, 0.8, '#8a9099'), bx(0, 0.86, 0.25, 0.22, 0.06, 0.28, '#111317'), cy(0, 0.06, -0.3, 0.035, 0.95, '#8a9099'),
  bx(0, 1.01, -0.33, 0.46, 0.04, 0.04, '#111317'), wheel(0, 0.36, -0.22, 0.26, 0.05, '#c62828')];
export const dumbbells = (): Part[] => [bx(0, 0.3, 0, 1.8, 0.05, 0.45, '#30343a'), bx(0, 0.7, 0, 1.8, 0.05, 0.4, '#30343a'), bx(-0.86, 0, 0, 0.06, 0.75, 0.45, '#30343a'), bx(0.86, 0, 0, 0.06, 0.75, 0.45, '#30343a'),
  ...[0, 1, 2, 3, 4].flatMap((k) => [bx(-0.64 + k * 0.32, 0.35, 0, 0.2, 0.14, 0.34, ['#15171c', '#3d85c6', '#c62828'][k % 3]), bx(-0.64 + k * 0.32, 0.75, 0, 0.18, 0.12, 0.3, ['#c62828', '#15171c', '#f2c200'][k % 3])])];
export const benchPress = (): Part[] => [bx(0, 0.38, 0.1, 0.34, 0.1, 1.25, '#1f2227'), bx(0, 0, 0.55, 0.3, 0.38, 0.06, '#6b7078'), bx(0, 0, -0.35, 0.3, 0.38, 0.06, '#6b7078'), bx(-0.52, 0, -0.5, 0.06, 1.05, 0.06, '#8a9099'), bx(0.52, 0, -0.5, 0.06, 1.05, 0.06, '#8a9099'),
  bx(0, 1.05, -0.5, 1.9, 0.04, 0.04, '#cfd3d8'), bx(-0.8, 0.87, -0.5, 0.05, 0.4, 0.4, '#15171c'), bx(0.8, 0.87, -0.5, 0.05, 0.4, 0.4, '#15171c'), bx(-0.87, 0.92, -0.5, 0.04, 0.3, 0.3, '#c62828'), bx(0.87, 0.92, -0.5, 0.04, 0.3, 0.3, '#c62828')];
export const mannequin = (c: string): Part[] => [cy(0, 0, 0, 0.24, 0.03, '#9aa0a8'), cy(0, 0.03, 0, 0.11, 0.85, '#e8e2d5'), bx(0, 0.88, 0, 0.4, 0.6, 0.22, c), sp(0, 1.64, 0, 0.13, '#e8e2d5')];
export const car = (c: string): Part[] => [bx(0, 0.28, 0, 1.75, 0.48, 4.1, c), bx(0, 0.76, -0.15, 1.55, 0.42, 2.1, '#1c2530'), ...[[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([i, k]) => wheel(i * 0.84, 0.33, k * 1.3, 0.33, 0.2, '#15171c')),
  bx(-0.6, 0.5, 2.053, 0.3, 0.12, 0.008, '#fff7d6', { glow: true }), bx(0.6, 0.5, 2.053, 0.3, 0.12, 0.008, '#fff7d6', { glow: true }), bx(-0.6, 0.5, -2.053, 0.3, 0.1, 0.008, '#ff5a4d', { glow: true }), bx(0.6, 0.5, -2.053, 0.3, 0.1, 0.008, '#ff5a4d', { glow: true })];
export const scooter = (c: string): Part[] => [bx(0, 0.2, 0.05, 0.28, 0.1, 1.0, '#22252b'), bx(0, 0.3, -0.25, 0.3, 0.3, 0.5, c), bx(0, 0.6, -0.25, 0.3, 0.1, 0.55, '#1b1d22'), bx(0, 0.3, 0.5, 0.34, 0.6, 0.08, c), cy(0, 0.9, 0.5, 0.03, 0.14, '#555b63'),
  bx(0, 1.04, 0.5, 0.56, 0.04, 0.04, '#22252b'), wheel(0, 0.2, 0.62, 0.2, 0.1, '#15171c'), wheel(0, 0.2, -0.55, 0.2, 0.1, '#15171c')];
export const easel = (c: string): Part[] => [bx(-0.28, 0, 0, 0.05, 1.55, 0.05, '#8a6442'), bx(0.28, 0, 0, 0.05, 1.55, 0.05, '#8a6442'), bx(0, 0, -0.32, 0.05, 1.45, 0.05, '#8a6442', { rx: -0.2 }), bx(0, 0.68, 0.06, 0.8, 0.04, 0.1, '#8a6442'),
  bx(0, 0.72, 0.07, 0.7, 0.9, 0.03, '#fafafa'), bx(0, 0.77, 0.09, 0.6, 0.8, 0.008, c)];
export const benchSeat = (w: number, c = '#a67c52'): Part[] => [bx(0, 0.4, 0, w, 0.07, 0.45, c), bx(-(w / 2 - 0.12), 0, 0, 0.08, 0.4, 0.4, '#6b7078'), bx(w / 2 - 0.12, 0, 0, 0.08, 0.4, 0.4, '#6b7078')];
export const benchBack = (w: number, c: string): Part[] => [...benchSeat(w, c), bx(0, 0.47, -0.2, w, 0.45, 0.05, c)];
export const planter = (): Part[] => [bx(0, 0, 0, 1.2, 0.5, 0.5, '#8d8f94'), sp(-0.35, 0.75, 0, 0.3, '#3f9a45'), sp(0.05, 0.85, 0, 0.36, '#4caf50'), sp(0.4, 0.72, 0, 0.28, '#3f9a45')];
/** 一格格的零件柜 */
export const drawers = (): Part[] => [bx(0, 0, 0, 1.8, 1.9, 0.5, '#b8bec6'), ...[0, 1, 2, 3, 4].flatMap((i) => [0, 1, 2, 3, 4, 5].map((k) => bx(-0.75 + k * 0.3, 0.12 + i * 0.35, 0.253, 0.26, 0.29, 0.006, ['#f2c200', '#3d85c6', '#e9edf0', '#c62828'][(i + k * 3) % 4])))];
/** 玻璃柜台（档口、珠宝柜）：上半截是亮着灯的玻璃柜 */
export const glassCase = (w: number, lit: string): Part[] => [bx(0, 0, 0, w, 0.55, 0.6, '#e9edf0'), bx(0, 0.55, 0, w - 0.04, 0.4, 0.56, lit, { glow: true }), bx(0, 0.95, 0, w, 0.03, 0.6, '#8a9099')];
export const cartons = (): Part[] => [bx(0, 0, 0, 0.7, 0.5, 0.6, '#b98f62'), bx(0.02, 0.5, 0.02, 0.6, 0.45, 0.5, '#c9a36b'), bx(0.75, 0, 0.05, 0.6, 0.4, 0.5, '#c9a36b'), bx(-0.05, 0.95, 0, 0.5, 0.35, 0.45, '#b98f62')];
/** 展柜：一个台子，上面四根细柱撑着顶，里面摆一件东西 */
export const showcase = (thing: Part[]): Part[] => [bx(0, 0, 0, 0.9, 0.9, 0.9, '#e6e1d8'), ...lift(thing, 0.9), ...[[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([i, k]) => bx(i * 0.38, 0.9, k * 0.38, 0.03, 0.62, 0.03, '#8a9099')),
  bx(0, 1.52, 0, 0.82, 0.03, 0.82, '#8a9099'), bx(0, 1.49, 0, 0.5, 0.02, 0.5, '#fff3c4', { glow: true })];
/** 自助通道（口岸、检票口）：两根矮柱子中间一道闸 */
export const egate = (): Part[] => [bx(-0.4, 0, 0, 0.22, 1.0, 1.3, '#cfd3d8'), bx(0.4, 0, 0, 0.22, 1.0, 1.3, '#cfd3d8'), bx(-0.4, 1.0, 0.4, 0.16, 0.02, 0.3, '#39e58c', { glow: true }), bx(0.4, 1.0, 0.4, 0.16, 0.02, 0.3, '#39e58c', { glow: true }),
  bx(0, 0.45, -0.2, 0.56, 0.4, 0.04, '#bfe3f7')];
/** 一段排队用的栏杆：几根柱子拉一条带子 */
export const ropeLine = (len: number, c = '#c62828'): Part[] => { const n = Math.max(2, Math.round(len / 1.6) + 1), out: Part[] = [bx(0, 0.86, 0, len, 0.05, 0.03, c)];
  for (let k = 0; k < n; k++) { const x = -len / 2 + k * (len / (n - 1)); out.push(cy(x, 0, 0, 0.14, 0.03, '#8a9099'), cy(x, 0.03, 0, 0.03, 0.92, '#c9a04a')); }
  return out; };
export const robotArm = (): Part[] => [cy(0, 0, 0, 0.35, 0.3, '#3a3d45'), cy(0, 0.3, 0, 0.16, 0.9, '#ff7043'), bx(0, 1.25, 0.45, 0.2, 0.2, 1.2, '#ff7043', { rx: -0.45 }), sp(0, 1.2, 0, 0.2, '#3a3d45'), sp(0, 1.72, 0.98, 0.14, '#3a3d45')];
export const waterCooler = (): Part[] => [bx(0, 0, 0, 0.36, 1.0, 0.36, '#f4f4f1'), cy(0, 1.0, 0, 0.14, 0.36, '#8fd3f4')];
export const speaker = (): Part[] => [bx(0, 0, 0, 0.5, 1.1, 0.45, '#15171c'), disc(0, 0.75, 0.23, 0.16, '#3a3d45'), disc(0, 0.32, 0.23, 0.2, '#3a3d45')];
export const nightstand = (): Part[] => [bx(0, 0, 0, 0.5, 0.5, 0.45, '#8a6442'), cy(0, 0.5, 0, 0.03, 0.22, '#6b7078'), sp(0, 0.8, 0, 0.12, '#ffe9b8', { glow: true })];

/** An extra walking margin on the longest side. Shorter sides open out to match it. */
export const squareSide = (width: number, depth: number) => Math.ceil(Math.max(width, depth) * 1.08);

export class Rm {
  items: Item[] = []; stand: Stand[] = []; extras: Stand[] = []; movers: Mover[] = []; walls: 'all' | 'back' | 'none' = 'all'; wall = '#f3ead9'; floor = '#c9a678'; door: number;
  light = { amb: 1.15, point: 7, tint: '#fff1d6' };
  /** 天花上那盏普通的长条灯要不要（网吧、KTV 这种暗的屋子不要，它们有自己的灯带） */ lamp = true;
  /** 这间屋子自己把背景人都安排好了（2026-11-29 以后新搭的屋子）：不再走 EXTRA 那一套 */ own = false;
  /** Scenery beyond the walkable floor (see RoomPlan.beyond) and how far you can see before it fades */ beyond: Part[] = []; fog?: [number, number];
  /** Put scenery beyond the floor: anywhere, any height (below the floor too: the city under a tower) */
  far(parts: Part[], x = 0, z = 0, ry = 0) { this.beyond.push(...at(parts, x, z, ry)); return this; }
  constructor(public w: number, public d: number, public h = 3.3) { this.door = d / 2 - 2; }
  get side() { return squareSide(this.w, this.d); }
  get L() { return -this.w / 2; } get R() { return this.w / 2; } get B() { return -this.d / 2; } get F() { return this.d / 2; }
  put(n: string, parts: Part[], x = 0, z = 0, ry = 0, layer: Layer = 'std') { this.items.push({ n, layer, parts: at(parts, x, z, ry) }); return this; }
  ceil(n: string, parts: Part[]) { this.items.push({ n, layer: 'ceil', parts }); return this; }
  /** 贴在地上的一块（地毯、黄线） */
  flat(n: string, x: number, z: number, w: number, d: number, c: string, y = 0.012) { this.items.push({ n, layer: 'flat', parts: [{ g: 'box', p: [x, y, z], s: [w, 0.02, d], c }] }); return this; }
  /** 贴在后墙上的一块：中心在 (x, y)，宽 w 高 h，从墙面凸出 t */
  back(n: string, x: number, y: number, w: number, h: number, c: string, o: Partial<Part> = {}, t = 0.06) { this.items.push({ n, layer: 'wall', parts: [{ g: 'box', p: [x, y, this.B + t / 2], s: [w, h, t], c, ...o }] }); return this; }
  left(n: string, z: number, y: number, len: number, h: number, c: string, o: Partial<Part> = {}, t = 0.06) { this.items.push({ n, layer: 'wall', parts: [{ g: 'box', p: [this.L + t / 2, y, z], s: [t, h, len], c, ...o }] }); return this; }
  right(n: string, z: number, y: number, len: number, h: number, c: string, o: Partial<Part> = {}, t = 0.06) { this.items.push({ n, layer: 'wall', parts: [{ g: 'box', p: [this.R - t / 2, y, z], s: [t, h, len], c, ...o }] }); return this; }
  /** 后墙上的一扇窗：玻璃外面是天，白色的窗框 */
  window(x: number, y: number, w: number, h: number) { this.back('window', x, y, w, h, '@sky', { glow: true }, 0.04); this.back('window frame', x, y, w + 0.14, 0.07, '#f4f4f1', {}, 0.09); this.back('window frame', x, y, 0.07, h + 0.14, '#f4f4f1', {}, 0.09); return this; }
  /** 后墙上一幅带框的画 */
  picture(x: number, y: number, w: number, h: number, c: string, frame = '#5d4037') { this.back('picture frame', x, y, w + 0.12, h + 0.12, frame, {}, 0.05); this.back('picture', x, y, w, h, c, {}, 0.08); return this; }
  /** 会动的东西（见 Mover） */
  move(parts: Part[], a: V3, b: V3, t: number, o: Partial<Mover> = {}) { this.movers.push({ parts, a, b, t, ...o }); return this; }
  who(x: number, z: number, o: Partial<Stand> = {}) { this.stand.push({ x, z, ...o }); return this; }
  sit(x: number, z: number, ry = P, o: Partial<Stand> = {}) { this.stand.push({ x, z, ry, a: 'Sitting', on: true, ...o }); return this; }
  /** 背景人：站着的 */
  ex(x: number, z: number, o: Partial<Stand> = {}) { this.extras.push({ x, z, ...o }); return this; }
  /** 背景人：坐着的（在椅子、凳子、沙发上） */
  exs(x: number, z: number, ry = P, o: Partial<Stand> = {}) { this.extras.push({ x, z, ry, a: 'Sitting', on: true, ...o }); return this; }
}
export type Pick = <T>(list: T[], salt: number) => T;
export const SOFT = ['#5b8fd0', '#d0735b', '#5bb08a', '#b08a5b'], WALLS = ['#f3ead9', '#e9eef2', '#f1e4dc', '#e6efe4', '#efe9f4'];
export const SNACKS = ['#e53935', '#fb8c00', '#fdd835', '#43a047', '#1e88e5', '#8e24aa', '#f4f4f1', '#6d4c41'];
export const ART = ['#e07a5f', '#3d85c6', '#81b29a', '#f2cc8f', '#8e6cc9', '#d1495b', '#2a9d8f'];

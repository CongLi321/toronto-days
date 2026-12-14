// 每栋楼自己的“装扮”：全城八十来间屋子要撑起几百栋能进的楼（街上的店、地标、大地图上的写字楼和居民楼、买下的小楼），
// 所以在原来的屋子外面再加一层——左右对调、多一件贴墙的大摆设、多一件地上的小摆设、门里面一块地垫、墙和地板各换一个色调。
// 用哪一样由这栋楼的编号定（buildings.ts 的 serialOf：同一种摆法里不重复），所以同一栋楼每次进去都一样，格局相同的两栋楼一定不一样。
// 原来的图纸（venueRooms.ts 的 roomPlan，带缓存）一个字都不改：对调、换色、加东西都是另出一份。
// 编号怎么拆成拨盘、空位怎么找、为什么不会重样，证明在 roomDress.test.ts。纯算术：不碰 three、不碰浏览器。
import { addressOf, refKey, serialOf, shapeTotal, whereKey } from './buildings';
import { hashKey, type Inside } from './households';
import { BESPOKE } from './roomBespoke';
import { gapTo, itemFoot, partBox, type Box6, type Foot4 } from './roomChecks';
import { DOOR_MATS, PROP_LIMIT, bigPropsFor, propById, propItem, smallPropsFor, type RoomProp } from './roomProps';
import { squareSide, type V3 } from './roomKit';
import { roomPlan, type Item, type Mover, type Part, type RoomPlan, type Stand } from './venueRooms';
import type { RoomRef } from './venues';

/** 装扮好的图纸：原来的图纸加三样 */
export interface DressedPlan extends RoomPlan {
  /** 整间屋子左右对调了：门翻到了左墙（检查的时候要对着左墙查，画门口的东西也要看它） */ flip: boolean;
  /** 这栋楼的编号（装扮就是照它挑的）；出了错、退回原装图纸的时候是 -1 */ code: number;
  /** 一句话：这家屋里多了什么。「有一缸风水鱼，放着一个雨伞桶」 */ note: string;
}

// ── 左右对调 ──
/* 取反的时候不留“负零”：两次对调要回到和原来一模一样的数 */
const neg = (n: number): number => (n ? -n : 0);
/* 零件：位置的 x 取反；在地上转的角度（ry）和往左右倒的角度（rz）取反，往前后倒的（rx）不变 */
const mirrorPart = (x: Part): Part => { const o: Part = { ...x, p: [neg(x.p[0]), x.p[1], x.p[2]] }; if (x.ry) o.ry = -x.ry; if (x.rz) o.rz = -x.rz; return o; };
/* 人：位置和朝向取反，路线的终点和到了以后的朝向也取反 */
const mirrorStand = (s: Stand): Stand => { const o: Stand = { ...s, x: neg(s.x) }; if (s.ry) o.ry = -s.ry; if (s.walk) o.walk = s.walk[2] === undefined ? [neg(s.walk[0]), s.walk[1]] : [neg(s.walk[0]), s.walk[1], neg(s.walk[2])]; return o; };
/* 会动的东西：零件同上，两头的 x 取反，自己转的方向也反过来 */
const mirrorMover = (m: Mover): Mover => { const o: Mover = { ...m, parts: m.parts.map(mirrorPart), a: [neg(m.a[0]), m.a[1], m.a[2]], b: [neg(m.b[0]), m.b[1], m.b[2]] }; if (m.spin) o.spin = -m.spin; return o; };
/**
 * 整间屋子左右对调，另出一份（原来那份不动）。原来在右墙上的门跟着翻到左墙；door 记的是门在墙上的前后位置，不用变。
 * 屋里没有带字的贴图，对调不会出反字。对调两次回到原样。
 */
export function mirrorPlan<T extends RoomPlan>(p: T): T {
  return { ...p, items: p.items.map((it): Item => ({ ...it, parts: it.parts.map(mirrorPart) })), stand: p.stand.map(mirrorStand), extras: p.extras.map(mirrorStand), movers: p.movers.map(mirrorMover) };
}

// ── 色调 ──
/** 墙的六个色调（都是浅色）：原来的墙色往其中一个里混 15%。两两至少有一路颜色差 15 以上，所以不管原来是什么墙色，混出来的六个都不一样 */
export const WALL_TINTS: readonly string[] = ['#fff4d6', '#dcecff', '#e3f5df', '#ffe1e1', '#ece2ff', '#f2f2f2'];
/** 地板的五个色调：原来的地板色往其中一个里混 12%。两两至少有一路颜色差 17 以上 */
export const FLOOR_TINTS: readonly string[] = ['#d9b98a', '#b9c2c9', '#c9b3a3', '#b7c4a6', '#e0d8c8'];
export const WALL_MIX = 0.15, FLOOR_MIX = 0.12;
const rgbOf = (c: string): [number, number, number] | null => {
  const m = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(c); if (!m) return null;
  const h = m[1].length === 3 ? m[1].split('').map((ch) => ch + ch).join('') : m[1], n = parseInt(h, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
};
/** 把颜色 c 往 to 里混 t（0–1），出来是 '#rrggbb'。认不出来的颜色（不是 # 开头的十六进制）原样返回 */
export function tint(c: string, to: string, t: number): string {
  const a = rgbOf(c), b = rgbOf(to); if (!a || !b) return c;
  return '#' + a.map((v, i) => Math.round(v + (b[i] - v) * t).toString(16).padStart(2, '0')).join('');
}
/**
 * 给一份图纸换墙色和地板色，另出一份。和墙同色的零件（隔断、柱子、和墙一个颜色的柜子）跟着墙一起换，和地板同色的跟着地板换——
 * 不然原来融在墙里的东西会突然显出一圈色差。墙和地板碰巧同色的时候，那些零件跟墙走。没被换到的家具还是原来那个对象。
 */
export function tintPlan(plan: RoomPlan, wall: string, floor: string): RoomPlan {
  const w0 = plan.wall, f0 = plan.floor, swap = (x: Part): Part => (x.c === w0 ? { ...x, c: wall } : x.c === f0 ? { ...x, c: floor } : x);
  const fix = (parts: Part[]): Part[] => (parts.some((x) => x.c === w0 || x.c === f0) ? parts.map(swap) : parts);
  return { ...plan, wall, floor, items: plan.items.map((it) => { const parts = fix(it.parts); return parts === it.parts ? it : { ...it, parts }; }), movers: plan.movers.map((m) => { const parts = fix(m.parts); return parts === m.parts ? m : { ...m, parts }; }) };
}

// ── 找空位 ──
/** 一个能摆东西的位置：中心在 (x, z)，摆上去的东西在地上转 ry（正面朝屋里）；side 是它靠着哪一边（floor：地面上的空位，不靠墙也行） */
export interface Spot { x: number; z: number; ry: number; side: 'back' | 'left' | 'right' | 'floor'; /** 贴墙的空位：身后那截墙是不是空的（墙上没东西、墙根没有薄家具）。地面的空位都是 true */ open: boolean }

/** 间距的规矩，都比 venues.test.ts 的严，留了余量（那边：人离家具 0.24 米，家具不许相插） */
export const SPOT_RULES = {
  /** 大件的盒子离墙多远 */ wallGap: 0.24,
  /** 大件离敞开的正面至少多远 */ front: 0.5,
  /** 门口：门两侧各 1 米、进深 1.3 米以内什么都不摆 */ doorSide: 1.0, doorIn: 1.3,
  /** 大件：离家具、离人和路线、离会动的东西扫过的范围、空位之间 */ bigFurn: 0.14, bigPeople: 0.42, sweep: 0.14, bigApart: 1.2,
  /** 小件：留出来的空地多大（0.8 米见方里放 0.5 米的东西）、离家具、离人和路线、离贴地的东西、空位之间、离每个大件的位置 */ clear: 0.8, smallFurn: 0.12, smallPeople: 0.34, flat: 0.03, smallApart: 1.4, fromBig: 1.2,
  /** 每个拨盘最多用几个位置 */ use: 4,
} as const;

const r2 = (n: number): number => Math.round(n * 100) / 100;
const rectGap = (a: readonly number[], b: readonly number[]): number => Math.hypot(Math.max(b[0] - a[2], 0, a[0] - b[2]), Math.max(b[1] - a[3], 0, a[1] - b[3]));
const steps = (from: number, to: number, step: number): number[] => { const out: number[] = []; for (let i = 0; from + i * step <= to + 1e-9; i++) out.push(r2(from + i * step)); return out; };

/* 找空位要量的东西，一份图纸只收一次：占地的家具、人站的点和路线上的点、会动的东西扫过的范围、贴墙和挂高处的零件、贴地的东西 */
interface Scene { X: number; Z: number; door: number; std: Foot4[]; pts: [number, number][]; sweep: { f: Foot4; y: number }[]; high: Box6[]; flat: Foot4[] }
function sceneOf(p: RoomPlan): Scene {
  const pts: [number, number][] = [];
  for (const s of [...p.stand, ...p.extras]) {
    pts.push([s.x, s.z]); if (!s.walk) continue;
    /* 路线每 0.2 米取一个点，和检查函数取的是同一批点，终点再补一个 */
    const [x2, z2] = s.walk, len = Math.hypot(x2 - s.x, z2 - s.z); for (let d = 0.2; d < len; d += 0.2) pts.push([s.x + ((x2 - s.x) * d) / len, s.z + ((z2 - s.z) * d) / len]); pts.push([x2, z2]);
  }
  const sweep: { f: Foot4; y: number }[] = [];
  for (const m of p.movers) for (const part of m.parts) {
    const b = partBox(part), y = b[1] + Math.min(m.a[1], m.b[1]);
    /* 自己会转的（吊扇）：扫过的是一个圆，按它转起来最远够得到的地方算 */
    const r = m.spin ? Math.max(Math.hypot(b[0], b[2]), Math.hypot(b[0], b[5]), Math.hypot(b[3], b[2]), Math.hypot(b[3], b[5])) : 0, q: Foot4 = m.spin ? [-r, -r, r, r] : [b[0], b[2], b[3], b[5]];
    sweep.push({ f: [q[0] + Math.min(m.a[0], m.b[0]), q[1] + Math.min(m.a[2], m.b[2]), q[2] + Math.max(m.a[0], m.b[0]), q[3] + Math.max(m.a[2], m.b[2])], y });
  }
  return { X: p.w / 2, Z: p.d / 2, door: p.door, std: p.items.filter((it) => it.layer === 'std').map(itemFoot), pts, sweep,
    high: p.items.filter((it) => it.layer === 'wall' || it.layer === 'ceil').flatMap((it) => it.parts.map(partBox)), flat: p.items.filter((it) => it.layer === 'flat').map(itemFoot) };
}
/* 这块地 f、高 h 的一个盒子摆不摆得下：不在门口，离家具、会动的东西、人和路线都够远，不碰贴墙的和挂高处的零件；noFlat：也不压贴地的东西 */
function clear(s: Scene, f: Foot4, h: number, furn: number, people: number, noFlat: boolean): boolean {
  const R = SPOT_RULES;
  if (f[2] > s.X - R.doorIn && f[1] < s.door + R.doorSide && f[3] > s.door - R.doorSide) return false;
  for (const o of s.std) if (rectGap(f, o) < furn) return false;
  for (const m of s.sweep) if (m.y < h + R.sweep && rectGap(f, m.f) < R.sweep) return false;
  for (const [x, z] of s.pts) if (gapTo(x, z, f) < people) return false;
  for (const b of s.high) if (b[1] < h && b[0] < f[2] && b[3] > f[0] && b[2] < f[3] && b[5] > f[1]) return false;
  if (noFlat) for (const o of s.flat) if (rectGap(f, o) < R.flat) return false;
  return true;
}
/**
 * 从一批候选位置里挑出互相隔开至少 gap 的一组，而且排在前面的几个尽量散开：先拿第一个，以后每次拿“离已经挑中的最远”的那个。
 * 为什么不按顺序挨个挑：拨盘只用前四个位置，挨个挑的话四个会挤在同一面墙的同一头，各家的摆设就都堆在一个角上。
 * taken：已经占了的位置（也要隔开 gap）。一样远的时候拿排在前面的，所以结果只由图纸决定。
 */
function spread(cands: Spot[], gap: number, taken: readonly Spot[]): Spot[] {
  const near = cands.map((c) => taken.reduce((m, t) => Math.min(m, Math.hypot(c.x - t.x, c.z - t.z)), Infinity)), out: Spot[] = [];
  for (;;) {
    let best = -1; for (let i = 0; i < cands.length; i++) if (near[i] >= gap && (best < 0 || near[i] > near[best] + 1e-9)) best = i;
    if (best < 0) return out;
    const c = cands[best]; out.push(c); for (let i = 0; i < cands.length; i++) near[i] = Math.min(near[i], Math.hypot(cands[i].x - c.x, cands[i].z - c.z));
  }
}

/**
 * 贴墙的空位（放大件）：贴着后墙、左墙、右墙，盒子（0.72 米见方、高 1.85）离墙 0.24 米，正面朝屋里；空位之间隔开不少于 1.2 米。
 * 先挑“身后那截墙是空的”（open）：墙上没有窗、画、牌子，墙根没有薄薄的家具（落地窗、屏风）——摆设不该挡住它们。这样的不够再用其余的。
 * 露天的地方（夜市、钓台）两边没有墙，就贴着场地的左右两条边找。排在前面的四个是散开的（拨盘只用前四个）。
 * 找的是没对调的图纸：摆上去以后再整间对调，门口照样是空的。
 */
export function wallSpots(plan: RoomPlan): Spot[] {
  const R = SPOT_RULES, L = PROP_LIMIT.big, s = sceneOf(plan), half = L.w / 2, off = R.wallGap + half, open: Spot[] = [], rest: Spot[] = [];
  /* behind：盒子连同它和墙之间那条缝一起占的地。缝里有东西的排到后一批 */
  const add = (x: number, z: number, ry: number, side: Spot['side'], behind: Foot4) => {
    if (!clear(s, [x - half, z - half, x + half, z + half], L.h, R.bigFurn, R.bigPeople, false)) return;
    const free = clear(s, behind, L.h, R.bigFurn, 0, false); (free ? open : rest).push({ x, z, ry, side, open: free });
  };
  for (const x of steps(-s.X + off, s.X - off, 0.1)) { const z = r2(-s.Z + off); add(x, z, 0, 'back', [x - half, -s.Z, x + half, z + half]); }
  for (const side of [-1, 1]) for (const z of steps(-s.Z + off, s.Z - R.front - half, 0.1)) { const x = r2(side * (s.X - off)); add(x, z, side < 0 ? Math.PI / 2 : -Math.PI / 2, side < 0 ? 'left' : 'right', side < 0 ? [-s.X, z - half, x + half, z + half] : [x - half, z - half, s.X, z + half]); }
  const first = spread(open, R.bigApart, []);
  return [...first, ...spread(rest, R.bigApart, first)];
}

/**
 * 地面上的空位（放小件）：0.8 米见方的空地，不压贴地的东西，互相隔开不少于 1.4 米，离每个大件的位置（big，默认是前四个贴墙空位）不少于 1.2 米。
 * 先挑靠墙和靠前沿的（屋子中间留给人走），不够再往里找。大件和小件隔着 1.2 米，所以两件东西谁也碰不到谁，可以分开检查。
 */
export function floorSpots(plan: RoomPlan, big: readonly Spot[] = wallSpots(plan).slice(0, SPOT_RULES.use)): Spot[] {
  const R = SPOT_RULES, s = sceneOf(plan), half = R.clear / 2, edge: Spot[] = [], inner: Spot[] = [], rim = half + 0.02;
  for (const x of steps(-s.X + rim, s.X - rim, 0.2)) for (const z of steps(-s.Z + rim, s.Z - rim, 0.2)) {
    if (big.some((b) => Math.hypot(b.x - x, b.z - z) < R.fromBig) || !clear(s, [x - half, z - half, x + half, z + half], PROP_LIMIT.small.h, R.smallFurn, R.smallPeople, true)) continue;
    (Math.abs(x) > s.X - rim - 0.21 || Math.abs(z) > s.Z - rim - 0.21 ? edge : inner).push({ x, z, ry: 0, side: 'floor', open: true });
  }
  const first = spread(edge, R.smallApart, []);
  return [...first, ...spread(inner, R.smallApart, first)];
}

/* 门里面的地垫放哪：贴着右墙里面一点，长边顺着墙。屋子没有门（露天的）、或者那块地上已经有贴地的东西：不铺 */
function matSpot(plan: RoomPlan): Spot | null {
  if (plan.walls !== 'all') return null;
  const M = PROP_LIMIT.mat, x = r2(plan.w / 2 - 0.3 - M.d / 2), z = plan.door, f: Foot4 = [x - M.d / 2, z - M.w / 2, x + M.d / 2, z + M.w / 2];
  return plan.items.some((it) => it.layer === 'flat' && rectGap(f, itemFoot(it)) < 0.05) ? null : { x, z, ry: Math.PI / 2, side: 'floor', open: true };
}

// ── 拨盘 ──
/** 每个拨盘有几档。shapes 是“形状”那五个拨盘（对调、大件、大件放哪、小件、小件放哪）乘起来的数，cap 是全部拨盘乘起来的数 */
export interface DialSizes { flip: 2; big: number; bigAt: number; small: number; smallAt: number; mat: number; wall: number; floor: number; shapes: number; cap: number }
/** 一个编号拆出来的拨盘：big / small 是这种屋子合适的那几件里的第几件，bigAt / smallAt 是第几个空位，mat 是第几种地垫，wall / floor 是第几个色调 */
export interface Dials { /** 编号（取整、取正以后的） */ n: number; /** 打散以后的数，在 0 到 cap-1 之间 */ c: number; flip: boolean; big: number; bigAt: number; small: number; smallAt: number; mat: number; wall: number; floor: number }

interface Layout { wall: Spot[]; floor: Spot[]; mat: Spot | null; bigs: RoomProp[]; smalls: RoomProp[]; sizes: DialSizes }
const LAID = new Map<string, Layout>();
/* 一间屋子的空位和拨盘档数，认一次就记着。同一间屋子换配色不换摆法，所以只看第 0 种配色（测试里查着十二种配色找出来的空位一样） */
function layoutOf(ref: RoomRef): Layout {
  const key = refKey(ref), hit = LAID.get(key); if (hit) return hit;
  const plan = roomPlan(ref, 0), wall = wallSpots(plan).slice(0, SPOT_RULES.use), floor = floorSpots(plan, wall).slice(0, SPOT_RULES.use), mat = matSpot(plan), bigs = bigPropsFor(ref.kind), smalls = smallPropsFor(ref.kind);
  /* 一个空位都没有的屋子，那一件就不摆：两个拨盘都只剩一档 */
  const big = wall.length ? Math.max(1, bigs.length) : 1, bigAt = Math.max(1, wall.length), small = floor.length ? Math.max(1, smalls.length) : 1, smallAt = Math.max(1, floor.length), mats = mat ? DOOR_MATS.length : 1;
  const shapes = 2 * big * bigAt * small * smallAt, L: Layout = { wall, floor, mat, bigs, smalls, sizes: { flip: 2, big, bigAt, small, smallAt, mat: mats, wall: WALL_TINTS.length, floor: FLOOR_TINTS.length, shapes, cap: shapes * mats * WALL_TINTS.length * FLOOR_TINTS.length } };
  LAID.set(key, L); return L;
}
/** 这间屋子每个拨盘有几档 */
export const dialSizes = (ref: RoomRef): DialSizes => layoutOf(ref).sizes;
/** 这间屋子用得到的空位：贴墙的（大件）和地面的（小件）各最多四个，还有地垫的位置（不铺地垫的是 null）。给的是抄件 */
export const dressSpots = (ref: RoomRef): { wall: Spot[]; floor: Spot[]; mat: Spot | null } => { const L = layoutOf(ref); return { wall: [...L.wall], floor: [...L.floor], mat: L.mat }; };

/** 打散用的乘数：一个质数。它和 cap 没有公因数（cap 的因数都很小），所以 cap 以内的编号拆出来的拨盘一一对应 */
export const DIAL_PRIME = 7919, DIAL_SHIFT = 101;
/**
 * 把编号拆成拨盘：先打散 c = (n × 7919 + 101) mod cap，再从低位到高位依次拆：对调、大件、大件放哪、小件、小件放哪、地垫、墙色、地板色。
 * 前五个是“形状”，排在低位，所以编号相差不到 shapes 的两栋楼形状一定不同（不用靠颜色）；编号挨着的两栋楼，对调、摆设、位置、颜色会一起变。
 */
export function dialsOf(ref: RoomRef, n: number): Dials {
  const z = dialSizes(ref), k = Math.abs(Math.floor(n)) || 0, code = (k * DIAL_PRIME + DIAL_SHIFT) % z.cap; let c = code;
  const take = (m: number): number => { const v = c % m; c = (c - v) / m; return v; };
  const flip = take(2) === 1, big = take(z.big), bigAt = take(z.bigAt), small = take(z.small), smallAt = take(z.smallAt), mat = take(z.mat), wall = take(z.wall), floor = take(z.floor);
  return { n: k, c: code, flip, big, bigAt, small, smallAt, mat, wall, floor };
}

// ── 装扮 ──
/**
 * 这间屋子的第 n 种装扮：底子是 roomPlan(这间屋子, n)，所以整张图纸只由“哪间屋子 + 编号”决定。
 * 顺序：换墙色和地板色 → 摆大件、小件、地垫（都摆在没对调的屋子里，位置是事先找好的空位）→ 最后整间对调。
 * sign：点了名的地方用它顶替大件（招牌件，尺寸上限和大件一样，所以摆在同一个空位上）。
 * still：只此一栋的屋子（buildings.ts 的 shapeTotal 是 1）不左右对调，别的拨盘照旧。
 */
export function dressPlan(ref: RoomRef, n: number, sign?: RoomProp, still = false): DressedPlan {
  const L = layoutOf(ref), d = dialsOf(ref, n), base = roomPlan(ref, d.n), more: Item[] = [], said: string[] = [];
  const big = sign && sign.size === 'sign' ? sign : L.bigs[d.big], at = L.wall[d.bigAt], small = L.smalls[d.small], on = L.floor[d.smallAt];
  if (big && at) { more.push(propItem(big, at.x, at.z, at.ry)); said.push(big.note); }
  if (small && on) { more.push(propItem(small, on.x, on.z, on.ry)); said.push(small.note); }
  if (L.mat) more.push(propItem(DOOR_MATS[d.mat], L.mat.x, L.mat.z, L.mat.ry));
  const tinted = tintPlan(base, tint(base.wall, WALL_TINTS[d.wall], WALL_MIX), tint(base.floor, FLOOR_TINTS[d.floor], FLOOR_MIX)), plan: RoomPlan = { ...tinted, items: [...tinted.items, ...more] };
  const turn = d.flip && !still; return { ...(turn ? mirrorPlan(plan) : plan), flip: turn, code: d.n, note: said.join(', ') };
}

const OPEN_FLOORS = new WeakMap<RoomPlan, RoomPlan>();

/** Add floor in front of the furnished area. Seats, props and both ends of walking routes move as a unit. */
export function openFloor(plan: DressedPlan): RoomPlan {
  const cached = OPEN_FLOORS.get(plan);
  if (cached) return cached;
  const side = squareSide(plan.w, plan.d);
  const dx = (plan.flip ? -1 : 1) * (side - plan.w) / 2, dz = -(side - plan.d) / 2;
  const move = ([x, y, z]: V3): V3 => [x + dx, y, z + dz];
  const stand = (s: Stand): Stand => ({ ...s, x: s.x + dx, z: s.z + dz,
    ...(s.walk ? { walk: [s.walk[0] + dx, s.walk[1] + dz, s.walk[2]] as Stand['walk'] } : {}) });
  const items = plan.items.map((item) => ({ ...item, parts: item.parts.map((part) => {
    const p = move(part.p);
    if (item.layer === 'wall') {
      const [x, , z] = part.p, ex = plan.w / 2 - Math.abs(x), ez = plan.d / 2 - Math.abs(z);
      if (ex < .65 && ex < ez) p[0] = x + Math.sign(x) * Math.abs(dx);
      else if (ez < .65) p[2] = z + Math.sign(z) * Math.abs(dz);
    }
    // A wall-wide mural or trim still ends flush against both side walls.
    if (item.layer === 'wall' && part.g === 'box' && !part.ry && !part.rz &&
        Math.abs(part.s[0] - plan.w) < 0.01 && Math.abs(part.p[0]) < 0.01) {
      p[0] = 0;
      return { ...part, p, s: [side, part.s[1], part.s[2]] as V3 };
    }
    return { ...part, p };
  }) }));
  const expanded = { ...plan, w: side, d: side, door: plan.walls === 'none' ? side / 2 - 2 : plan.door + dz, items,
    stand: plan.stand.map(stand), extras: plan.extras.map(stand), movers: plan.movers.map((m) => ({ ...m, a: move(m.a), b: move(m.b) })) };
  OPEN_FLOORS.set(plan, expanded);
  return expanded;
}

/** 最近用过的装扮留几份：进出同一栋楼、屋里的几个零件各问一次，都拿到同一份；再多就把最久没用的丢掉 */
export const DRESS_KEEP = 16;
const RECENT = new Map<string, DressedPlan>();
const own = <T>(o: Record<string, T>, k: string): T | undefined => (Object.prototype.hasOwnProperty.call(o, k) ? o[k] : undefined);
/**
 * 这栋楼进去是什么样：原来的屋子加上这栋楼自己的装扮。同一栋楼每次都是同一份。
 * 点了名的地方（roomBespoke.ts）大件换成它的招牌件。出了任何错就退回原装的图纸（和没有装扮的时候一模一样），开发的时候在控制台说一声。
 */
export function dressOf(v: Inside): DressedPlan {
  try {
    const n = serialOf(v), at = whereKey(v), named = at ? own(BESPOKE, at) : undefined, prop = named ? propById(named.big) : undefined, sign = prop && prop.size === 'sign' ? prop : undefined, still = shapeTotal(v) === 1; /* 只此一栋的屋子不左右对调（buildings.ts 的 shapeTotal 上面那句） */
    const key = `${refKey(v)}:${n}:${sign ? sign.id : ''}`, hit = RECENT.get(key);
    if (hit) { RECENT.delete(key); RECENT.set(key, hit); return hit; } /* 重新放到最后：最后的是最近用过的 */
    const made = dressPlan(v, n, sign, still); RECENT.set(key, made);
    if (RECENT.size > DRESS_KEEP) for (const old of RECENT.keys()) { RECENT.delete(old); break; }
    return made;
  } catch (e) {
    if (process.env.NODE_ENV !== 'production') console.warn(`[roomDress] could not build the dress-up for ${v.id} (${refKey(v)}); using the stock plan for now:`, e);
    return { ...roomPlan(v, hashKey(String(v.id))), flip: false, code: -1, note: '' };
  }
}

/**
 * 屋里顶上那一条的副标题：「圣劳伦斯市场 · 第 18 家 · 有一缸风水鱼，放着一个雨伞桶」——地址（游戏里的排号，不是真的门牌号）加这家屋里多了什么。
 * 一件摆设在手机上只有二十来个像素，所以不同之处要用字说出来。上班进来的保持原样（「上班 · 外贸业务员」）：那一行说的是来干什么。
 */
export function roomLine(v: Inside): string {
  if (v.sub.startsWith('Work · ')) return v.sub;
  return [addressOf(v) || v.sub, dressOf(v).note].filter((s) => !!s).join(' · ');
}

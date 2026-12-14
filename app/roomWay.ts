// 自己的小人在屋里走的路（2026-11-27）：从平常站的空位走到要用的那件家具跟前，绕开落地的家具和站着的人。
// 为什么要有：原来是一条直线走过去，网吧里从坐满人的沙发上穿过去，图书馆、菜市场、健身房里从书桌、档口、器械里穿过去（看画面时量的：六间屋子五间穿）。
// 纯算术，不碰浏览器和存档：直线走得通就走直线（和原来一样）；走不通就在屋里 0.2 米一格找最短的格子路（八个方向，斜着走不切家具的角），再拉直成几段直线。
// 被围住了找不到路，就还是直线。只读图纸里落地的家具（layer 'std'）的占地和这会儿站着的人，不改图纸。RoomSpots.tsx 在开始做的那一刻算一次，roomUi.ts 的 meAt 照着走。
import { footOf, type RoomPlan, type Stand } from './venueRooms';

export type P2 = readonly [number, number];
interface RoomActor { name: string; position: { x: number; z: number } }
/** Use live positions for passing people. Someone already beside another person can always step away. */
export function clearOfPeople(actors: readonly RoomActor[], self: RoomActor, x: number, z: number): boolean {
  for (const other of actors) {
    if (other === self || !(other.name === 'me' || other.name === 'extra' || other.name.startsWith('in:') || other.name.startsWith('mate:'))) continue;
    const p = other.position, next = (p.x - x) ** 2 + (p.z - z) ** 2;
    if (next < 0.62 ** 2 && next < (p.x - self.position.x) ** 2 + (p.z - self.position.z) ** 2) return false;
  }
  return true;
}
/** 身子离家具的占地至少多远（米），离站着的人至少多远；离墙至少多远 */
export const BODY = 0.22, NEAR_MAN = 0.45, WALL_GAP = 0.3;
/** 两头这么近的地方不查：用家具时站的点本来就离家具只有 0.24 米，坐上去的那一步本来就要进家具 */
export const END_FREE = 0.25;
const STEP = 0.2, LOOK = 0.05;
const gap = (x: number, z: number, f: readonly number[]) => Math.hypot(Math.max(f[0] - x, 0, x - f[2]), Math.max(f[1] - z, 0, z - f[3]));

/** 窄的过道（课桌之间、货架之间）身子侧着也要挤过去：照 BODY 找不到路时，先不躲人，再把离家具的距离收到这么多 */
export const BODY_TIGHT = 0.1;
/** 一间屋里哪儿站得下人：在屋里、离每件落地家具 body、离每个站着的人 NEAR_MAN（坐着的、站在家具上的人在家具的占地里，已经算过了） */
export function freeOf(plan: RoomPlan, people: readonly Stand[] = [], body = BODY): (x: number, z: number) => boolean {
  const feet = plan.items.filter((it) => it.layer === 'std').map(footOf), men = people.filter((s) => !s.on), X = plan.w / 2 - WALL_GAP, Z = plan.d / 2 - WALL_GAP;
  return (x, z) => Math.abs(x) <= X && Math.abs(z) <= Z && feet.every((f) => gap(x, z, f) >= body) && men.every((s) => Math.hypot(s.x - x, s.z - z) >= NEAR_MAN);
}
/** p → q 这一段走得通没有：每 5 公分看一眼，离两头 END_FREE 以内的不看 */
function clearOf(free: (x: number, z: number) => boolean, a: P2, b: P2) {
  return (p: P2, q: P2): boolean => {
    const L = Math.hypot(q[0] - p[0], q[1] - p[1]), n = Math.max(1, Math.ceil(L / LOOK));
    for (let i = 0; i <= n; i++) {
      const x = p[0] + ((q[0] - p[0]) * i) / n, z = p[1] + ((q[1] - p[1]) * i) / n;
      if (Math.hypot(x - a[0], z - a[1]) < END_FREE || Math.hypot(x - b[0], z - b[1]) < END_FREE) continue;
      if (!free(x, z)) return false;
    }
    return true;
  };
}

/**
 * 从 a 走到 b 的路：一串点，头一个是 a、最后一个是 b，中间是拐弯的地方。直线走得通就是 [a, b]。
 * people：这会儿屋里画出来的人各站在哪（Interior.tsx 给 RoomExtras 的 taken）。
 * 先照规矩找（躲家具 BODY、躲人）；人把过道堵死了就不躲人（人一会儿就走开，从人身边擦过去总比从柜台里穿过去好）；过道比身子还窄就侧着挤（BODY_TIGHT）；都不行才走直线。
 */
export function wayOf(plan: RoomPlan, a: P2, b: P2, people: readonly Stand[] = []): [number, number][] {
  return tryWay(plan, a, b, people, BODY) || tryWay(plan, a, b, [], BODY) || tryWay(plan, a, b, [], BODY_TIGHT) || [[a[0], a[1]], [b[0], b[1]]];
}
function tryWay(plan: RoomPlan, a: P2, b: P2, people: readonly Stand[], body: number): [number, number][] | null {
  const straight: [number, number][] = [[a[0], a[1]], [b[0], b[1]]];
  const free = freeOf(plan, people, body), clear = clearOf(free, a, b);
  if (clear(a, b)) return straight;
  const X = plan.w / 2 - WALL_GAP, Z = plan.d / 2 - WALL_GAP, nx = Math.floor((2 * X) / STEP) + 1, nz = Math.floor((2 * Z) / STEP) + 1;
  if (nx < 1 || nz < 1 || nx * nz > 40000) return null;
  const px = (i: number) => -X + i * STEP, pz = (k: number) => -Z + k * STEP;
  const ok = new Uint8Array(nx * nz); for (let i = 0; i < nx; i++) for (let k = 0; k < nz; k++) ok[i * nz + k] = free(px(i), pz(k)) ? 1 : 0;
  /* 起点、终点各接到离它最近、直着走得过去的一格（0.6 米以内） */
  const near = (p: P2): number => {
    let best = -1, bd = Infinity;
    for (let i = Math.max(0, Math.floor((p[0] + X - 0.6) / STEP)); i <= Math.min(nx - 1, Math.ceil((p[0] + X + 0.6) / STEP)); i++)
      for (let k = Math.max(0, Math.floor((p[1] + Z - 0.6) / STEP)); k <= Math.min(nz - 1, Math.ceil((p[1] + Z + 0.6) / STEP)); k++) {
        const d = Math.hypot(px(i) - p[0], pz(k) - p[1]); if (!ok[i * nz + k] || d >= bd || d > 0.6) continue;
        if (clear(p, [px(i), pz(k)])) { bd = d; best = i * nz + k; }
      }
    return best;
  };
  const s = near(a), t = near(b); if (s < 0 || t < 0) return null;
  /* 最短的格子路（Dijkstra，八个方向；斜着走要两边的格子都空着，不切家具的角） */
  const dist = new Float64Array(nx * nz).fill(Infinity), from = new Int32Array(nx * nz).fill(-1), heap: [number, number][] = [];
  const push = (d: number, n: number) => { heap.push([d, n]); let c = heap.length - 1; while (c > 0) { const up = (c - 1) >> 1; if (heap[up][0] <= heap[c][0]) break; [heap[up], heap[c]] = [heap[c], heap[up]]; c = up; } };
  const pop = (): [number, number] => { const top = heap[0], last = heap.pop()!; if (heap.length) { heap[0] = last; let c = 0; for (;;) { const l = 2 * c + 1, r = l + 1; let m = c; if (l < heap.length && heap[l][0] < heap[m][0]) m = l; if (r < heap.length && heap[r][0] < heap[m][0]) m = r; if (m === c) break; [heap[m], heap[c]] = [heap[c], heap[m]]; c = m; } } return top; };
  dist[s] = 0; push(0, s);
  while (heap.length) {
    const [d, n] = pop(); if (d > dist[n]) continue; if (n === t) break;
    const i = Math.floor(n / nz), k = n % nz;
    for (let di = -1; di <= 1; di++) for (let dk = -1; dk <= 1; dk++) {
      if (!di && !dk) continue; const ii = i + di, kk = k + dk; if (ii < 0 || kk < 0 || ii >= nx || kk >= nz) continue;
      const m = ii * nz + kk; if (!ok[m] || (di && dk && (!ok[ii * nz + k] || !ok[i * nz + kk]))) continue;
      const nd = d + (di && dk ? Math.SQRT2 : 1); if (nd < dist[m]) { dist[m] = nd; from[m] = n; push(nd, m); }
    }
  }
  if (!Number.isFinite(dist[t])) return null;
  const cells: [number, number][] = []; for (let n = t; n >= 0; n = from[n]) cells.push([px(Math.floor(n / nz)), pz(n % nz)]);
  const pts: [number, number][] = [[a[0], a[1]], ...cells.reverse(), [b[0], b[1]]];
  /* 拉直：从当前的点往后找最远的、直着走得过去的点，中间的都省掉 */
  const out: [number, number][] = [pts[0]];
  for (let i = 0; i < pts.length - 1;) { let j = pts.length - 1; while (j > i + 1 && !clear(pts[i], pts[j])) j--; out.push(pts[j]); i = j; }
  return out;
}

/** 一条路有多长（米） */
export const wayLen = (w: readonly P2[]): number => { let L = 0; for (let i = 1; i < w.length; i++) L += Math.hypot(w[i][0] - w[i - 1][0], w[i][1] - w[i - 1][1]); return L; };
/** 走到全程的 u（0–1）时在哪，和脚下这一段往哪个方向（dx、dz，没有长度的段不算） */
export function alongWay(w: readonly P2[], u: number): { x: number; z: number; dx: number; dz: number } {
  const L = wayLen(w); let s = Math.max(0, Math.min(1, u)) * L;
  for (let i = 1; i < w.length; i++) {
    const dx = w[i][0] - w[i - 1][0], dz = w[i][1] - w[i - 1][1], l = Math.hypot(dx, dz);
    if (l < 1e-9) continue;
    if (s <= l || i === w.length - 1) { const f = Math.min(1, s / l); return { x: w[i - 1][0] + dx * f, z: w[i - 1][1] + dz * f, dx, dz }; }
    s -= l;
  }
  const e = w[w.length - 1] || [0, 0]; return { x: e[0], z: e[1], dx: 0, dz: 1 };
}

/**
 * Where you stand on entering (2026-11-28): a free spot about three metres in from the front, near the middle, so the camera behind you
 * has room and looks into the room instead of being pressed against a side wall. Scored on a half-metre grid; the door-side spot (home)
 * if nothing fits. The spot must be free with a little elbow room (four points 0.35 m around it).
 */
export function startOf(plan: Pick<RoomPlan, 'w' | 'd'>, home: readonly [number, number], free: (x: number, z: number) => boolean): [number, number] {
  let best: [number, number] = [home[0], home[1]], score = Infinity;
  const zFront = plan.d / 2, aimX = home[0] * 0.3, aimZ = zFront - Math.min(3, plan.d * 0.35);
  for (let x = -plan.w / 2 + 0.8; x <= plan.w / 2 - 0.8; x += 0.5) for (let z = Math.max(-plan.d / 2 + 0.8, zFront - 4.5); z <= zFront - 0.8; z += 0.5) {
    const s = Math.abs(x - aimX) + 1.5 * Math.abs(z - aimZ); if (s >= score) continue;
    if (free(x, z) && free(x + 0.35, z) && free(x - 0.35, z) && free(x, z + 0.35) && free(x, z - 0.35)) { score = s; best = [x, z]; }
  }
  return best;
}

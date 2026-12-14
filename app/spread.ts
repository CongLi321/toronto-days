// 大地图“拉开”。原来的地图太挤，现在的做法是：
//   · 底图（湖岸线、海、道路、路上的车、高架、大桥、对岸）整体放大 MAP_K 倍；
//   · 街区里的东西（楼、地标、公园）大小不变。挨在一起的东西算“一个整体”，整块一起平移；
//     每个整体平移到“它的中心放大 MAP_K 倍”的位置，所以整体之间拉开了，整体里面一点没变；
//   · 把“拉开”想成一个慢慢挪的过程（每个整体从原地匀速挪到新位置）：要是有两个整体在半路上会碰到一起，就把它们并成一个整体
//     （并了以后它俩的相对位置和原来一样）。只看终点不够：院子里的小屋可能“穿墙”跑到院子外面去，终点上倒是不挨着。
// 所以：原来挨着的东西不会被拆散，原来不挨着的东西不会撞到一起，谁在谁里面、谁在谁左边也都不会变。
//
// 所有摆放的代码（CityMap 里的每个地标）照旧按拉开之前的坐标写，只在最后落位的时候才过这里。
// 别的文件里单独建模的东西（地标模型、广告牌、路人）用 rigid(x, z) 问“这个位置上的东西挪了多少”，跟着脚下那个整体走。

export const MAP_K = 1.5; /* 2026-11-27 从 1.35 加到 1.5：主人说地图不够大、地标挤，再拉开一点 */
export type XZ = [number, number];
/** 一样东西占的地方（拉开之前）：平面上一个矩形，加上高度范围。r 有值 = 它其实是圆的（山、圆塔、湖），圆心在矩形中间 */
export type Foot = { x0: number; x1: number; z0: number; z1: number; y0: number; y1: number; r?: number };
/** 挨得这么近就算一个整体（老公寓之间的巷子、一排小铺之间的缝都比这个窄） */
export const TOUCH = 2;

const gap1 = (a0: number, a1: number, b0: number, b1: number) => Math.max(a0 - b1, b0 - a1);
/** 两样东西在平面上隔多远（0 或负数 = 叠着）。s、t 是它们各自挪了多少 */
export function gapXZ(a: Foot, b: Foot, s: XZ = [0, 0], t: XZ = [0, 0]): number {
  const ax0 = a.x0 + s[0], ax1 = a.x1 + s[0], az0 = a.z0 + s[1], az1 = a.z1 + s[1], bx0 = b.x0 + t[0], bx1 = b.x1 + t[0], bz0 = b.z0 + t[1], bz1 = b.z1 + t[1];
  const gx = gap1(ax0, ax1, bx0, bx1), gz = gap1(az0, az1, bz0, bz1), rect = gx > 0 && gz > 0 ? Math.hypot(gx, gz) : Math.max(gx, gz);
  if ((!a.r && !b.r) || rect > 0 && rect > Math.max(a.r || 0, b.r || 0)) return rect;
  const acx = (ax0 + ax1) / 2, acz = (az0 + az1) / 2, bcx = (bx0 + bx1) / 2, bcz = (bz0 + bz1) / 2;
  if (a.r && b.r) return Math.hypot(acx - bcx, acz - bcz) - a.r - b.r;
  /* 一个圆一个矩形：圆心到矩形最近的那一点有多远 */
  const [cx, cz, r, x0, x1, z0, z1] = a.r ? [acx, acz, a.r, bx0, bx1, bz0, bz1] : [bcx, bcz, b.r as number, ax0, ax1, az0, az1];
  const px = Math.max(x0, Math.min(x1, cx)), pz = Math.max(z0, Math.min(z1, cz));
  return Math.hypot(cx - px, cz - pz) - r;
}
/** 两样东西是不是挨着（平面上和高度上都在 eps 以内） */
export const near = (a: Foot, b: Foot, eps: number, s?: XZ, t?: XZ) => gap1(a.y0, a.y1, b.y0, b.y1) <= eps && gapXZ(a, b, s, t) <= eps;

/** 挪的过程中有没有挨上过：a 挪 s、b 挪 t，都是从原地匀速挪过去。高度不变，所以高度上不挨着的直接不算 */
export function sweptNear(a: Foot, b: Foot, eps: number, s: XZ, t: XZ): boolean {
  if (gap1(a.y0, a.y1, b.y0, b.y1) > eps) return false;
  const dx = t[0] - s[0], dz = t[1] - s[1]; let t0 = 0, t1 = 1;
  /* 外接方框（放宽 eps）在哪一段时间里是叠着的：两个方向各解一个区间，取交集 */
  for (const [d, lo, hi] of [[dx, a.x0 - eps - b.x1, a.x1 + eps - b.x0], [dz, a.z0 - eps - b.z1, a.z1 + eps - b.z0]]) {
    if (d === 0) { if (lo > 0 || hi < 0) return false; continue; }
    const p = lo / d, q = hi / d; t0 = Math.max(t0, Math.min(p, q)); t1 = Math.min(t1, Math.max(p, q)); if (t0 > t1) return false;
  }
  if (!a.r && !b.r) return true;
  /* 有圆的：方框叠着的那一段里细看十几个位置 */
  for (let i = 0; i <= 12; i++) { const k = t0 + ((t1 - t0) * i) / 12; if (gapXZ(a, b, [s[0] * k, s[1] * k], [t[0] * k, t[1] * k]) <= eps) return true; }
  return false;
}

export type Solved = { of: number[]; shift: XZ[]; box: { x0: number; x1: number; z0: number; z1: number }[]; merged: number };
/**
 * 把一堆东西分成一个个整体，算出每个整体挪多少。
 * ties：摆的时候就说好“这几样是一起的”（下标成组），不管挨不挨着都算一个整体。
 * 返回：of[i] = 第 i 样东西属于哪个整体；shift[b] = 那个整体挪多少；merged = 因为拉开以后会撞而并掉的次数。
 */
export function solveBodies(feet: Foot[], ties: number[][] = [], k = MAP_K, eps = TOUCH): Solved {
  const n = feet.length, par = Array.from({ length: n }, (_, i) => i);
  const find = (i: number) => { while (par[i] !== i) { par[i] = par[par[i]]; i = par[i]; } return i; };
  const join = (a: number, b: number) => { a = find(a); b = find(b); if (a === b) return false; par[b] = a; return true; };
  for (const t of ties) for (let i = 1; i < t.length; i++) join(t[0], t[i]);
  /* 按 x 排好往后扫：只和 x 方向上够得着的比 */
  const sweep = (shiftOf: ((i: number) => XZ) | null) => {
    /* 挪的过程中 x 方向上扫过的范围 */
    const lo = (i: number) => feet[i].x0 + (shiftOf ? Math.min(0, shiftOf(i)[0]) : 0), hi = (i: number) => feet[i].x1 + (shiftOf ? Math.max(0, shiftOf(i)[0]) : 0);
    const ord = Array.from({ length: n }, (_, i) => i).sort((a, b) => lo(a) - lo(b)); let joins = 0;
    for (let p = 0; p < n; p++) {
      const i = ord[p], end = hi(i) + eps;
      for (let q = p + 1; q < n && lo(ord[q]) <= end; q++) {
        const j = ord[q]; if (find(i) === find(j)) continue;
        if ((shiftOf ? sweptNear(feet[i], feet[j], eps, shiftOf(i), shiftOf(j)) : near(feet[i], feet[j], eps)) && join(i, j)) joins++;
      }
    }
    return joins;
  };
  sweep(null);
  let merged = 0, shiftByRoot = new Map<number, XZ>(), boxByRoot = new Map<number, { x0: number; x1: number; z0: number; z1: number }>();
  const measure = () => {
    boxByRoot = new Map(); shiftByRoot = new Map();
    for (let i = 0; i < n; i++) { const r = find(i), f = feet[i], b = boxByRoot.get(r); if (!b) boxByRoot.set(r, { x0: f.x0, x1: f.x1, z0: f.z0, z1: f.z1 }); else { b.x0 = Math.min(b.x0, f.x0); b.x1 = Math.max(b.x1, f.x1); b.z0 = Math.min(b.z0, f.z0); b.z1 = Math.max(b.z1, f.z1); } }
    for (const [r, b] of boxByRoot) shiftByRoot.set(r, [(k - 1) * (b.x0 + b.x1) / 2, (k - 1) * (b.z0 + b.z1) / 2]);
  };
  /* 挪的过程中会挨上（或者撞上、穿过去）的两个整体并成一个，再重新算，直到没有为止 */
  for (let round = 0; round < 60; round++) { measure(); const j = sweep((i) => shiftByRoot.get(find(i)) as XZ); merged += j; if (!j) break; }
  measure();
  const roots = [...boxByRoot.keys()], idx = new Map(roots.map((r, i) => [r, i]));
  return { of: feet.map((_, i) => idx.get(find(i)) as number), shift: roots.map((r) => shiftByRoot.get(r) as XZ), box: roots.map((r) => boxByRoot.get(r) as { x0: number; x1: number; z0: number; z1: number }), merged };
}

/* ── 大地图摆好以后登记在这里：每样东西原来占哪块地、挪了多少。别的文件用 rigid() 来问 ── */
type Member = { f: Foot; d: XZ; a: number };
let MEMBERS: Member[] = [];
export function setMembers(feet: Foot[], shiftOf: (i: number) => XZ) { MEMBERS = feet.map((f, i) => ({ f, d: shiftOf(i), a: (f.x1 - f.x0) * (f.z1 - f.z0) })); }
export const memberCount = () => MEMBERS.length;
/** Every registered thing where it ends up after the spread: [x0, x1, z0, z1, y0, y1, r] (r = 0 unless it is round). MapWalk.tsx builds its collision and ground-height grids from this */
export const memberBoxes = (): [number, number, number, number, number, number, number][] => MEMBERS.map(({ f, d }) => [f.x0 + d[0], f.x1 + d[0], f.z0 + d[1], f.z1 + d[1], f.y0, f.y1, f.r || 0]);
/** 拉开之前在 (x, z) 的东西要平移多少：脚下有登记过的东西就跟着它走（取占地最小的那个），没有就按自己的位置放大 */
export function rigid(x: number, z: number): XZ {
  let best: Member | null = null;
  for (const m of MEMBERS) {
    const f = m.f; if (x < f.x0 - 1 || x > f.x1 + 1 || z < f.z0 - 1 || z > f.z1 + 1) continue;
    if (f.r && Math.hypot(x - (f.x0 + f.x1) / 2, z - (f.z0 + f.z1) / 2) > f.r + 1) continue;
    if (!best || m.a < best.a) best = m;
  }
  return best ? best.d : [(MAP_K - 1) * x, (MAP_K - 1) * z];
}
/** 街区里的一样东西拉开以后在哪 */
export const spreadXZ = (x: number, z: number): XZ => { const [dx, dz] = rigid(x, z); return [x + dx, z + dz]; };
/** 底图上的一个点（路、湖岸、海上）拉开以后在哪 */
export const scaleXZ = (x: number, z: number): XZ => [x * MAP_K, z * MAP_K];
/** 拉开以后的地图上，(x, z) 周围 half 这么大的一块地是不是空的（不压着任何登记过的东西，留 margin 的余量） */
export function freeAt(x: number, z: number, half: number, margin = 2): boolean {
  const me: Foot = { x0: x - half, x1: x + half, z0: z - half, z1: z + half, y0: 0, y1: 1 };
  for (const m of MEMBERS) if (gapXZ(me, m.f, [0, 0], m.d) < margin) return false;
  return true;
}

// 居民在一条街上“走哪一段”。他们在街上来回踱步，脚下那一段路上不能有任何不动的东西（站着的路人、摊位、树、路灯、停着的电鸡、
// 招聘栏、场所的牌子、画架、界碑），最好也不和穿梭的外卖电鸡、双层巴士走同一条道。
// 这里按一条街的布局，把街分成一条条顺着街走的线，每条线上被东西隔开的空段就是能走的地方；同一条街上的几位居民各占一段，
// 谁也不穿过东西、不穿过谁。纯计算，不碰界面。
import type { Layout } from './layouts';
import { NEIGHBORS } from './neighbors';
import { h01 } from './residents';
import { pullers } from './hqbLook';

/** 一个人占的宽度的一半 */
const BODY = 0.32;
/** 线和线之间隔多远（两个人并排走不碰肩膀） */
export const LANE_GAP = 0.75;
/** 一段至少这么长才值得走（米） */
export const MIN_SEG = 12;
/** 能走的一段：在 z 这条线上，从 x0 到 x1。road = 这条线和电鸡 / 巴士同道 */
export interface Seg { z: number; x0: number; x1: number; road: boolean }

/** 不动的东西：[x, z, 半径] */
export function obstaclesOf(L: Layout, district: string): [number, number, number][] {
  const out: [number, number, number][] = [];
  for (const [x, z] of L.people) out.push([x, z, 0.4]);
  for (const [x, z] of L.stalls) out.push([x, z, 1.25]);
  for (const [x, z, sc] of L.trees) out.push([x, z, 0.3 + sc * 0.12]); /* 树干；树冠在头顶上，从底下走过去不碍事 */
  for (const [x, z] of L.lamps) out.push([x, z, 0.3]);
  for (const [x, z] of L.scooters) out.push([x, z, 0.7]);
  if (L.board) out.push([L.board[0], L.board[1], 1.7]);
  for (const [x, z] of Object.values(L.placeAt || {})) out.push([x, z, 0.9]);
  /* 有名字的街坊站的位置（和 Street.tsx 里摆他们的算法一样） */
  Object.values(NEIGHBORS).filter((n) => n.where === district).forEach((_, k) => out.push([L.bounds[0] + (L.bounds[1] - L.bounds[0]) * (0.3 + k * 0.28), (k % 2 ? 1 : -1) * (L.half - 1.6), 0.45]));
  return out;
}
/** 会动的东西占的道：[z, 半宽]。外卖电鸡左右晃 0.25；水牛城的双层巴士车身宽 2.34 */
export function trafficOf(L: Layout): [number, number][] {
  if (L.beach || L.plain) return [];
  if (L.bays) return pullers(L, false).map((w): [number, number] => [w.z, 0.6]); /* 太古广场禁电动车，街上没有电鸡的道；来回走的是拖箱子、推车的那两个人（hqbLook.ts），居民让开他们那两条线，不从人和车身上穿过去 */
  const lane = L.road ? L.half * 0.42 : Math.min(2.2, L.half * 0.3);
  return ([[-lane, 0.6], [lane, 0.6], [lane * 0.55, 0.6], [-lane * 0.5, 0.6]] as [number, number][]).slice(0, L.road ? 4 : 3);
}
/** 街两边贴着店面、摆满东西的那一带有多宽（见 segmentsOf 里的说明） */
export const edgeOf = (L: Layout): number => 3.75 * Math.min(1, Math.max(0.42, L.half / 8.5)) + 0.35;
/** 居民能走到的 x 范围（街两头各留 4 米） */
export const walkSpan = (L: Layout): [number, number] => [L.bounds[0] + 4, L.bounds[1] - 4];

const cache = new WeakMap<Layout, Seg[]>();
/** 这条街上所有能走的段。排在前面的更好：不在车道上的在前，长的在前 */
export function segmentsOf(L: Layout, district: string): Seg[] {
  const hit = cache.get(L); if (hit) return hit;
  const [X0, X1] = walkSpan(L), obs = obstaclesOf(L, district), traffic = trafficOf(L);
  /* 主街是 z = 0 两边各 half 宽的那一条（能走的范围 bounds 可能还包括伸出去的巷子，那里不算）。
     两边贴着店面的那一带不走：店门口摆出来的折叠桌、塑料凳、货筐、A 字招牌、共享单车、垃圾桶（StreetDeco.tsx）最远伸到离墙 3.65 × k 米，
     k 是那边按街宽算的缩放。地标场景（plain）没有这些东西，只留一个身位 */
  const edge = L.plain ? 1.3 : edgeOf(L);
  const lo = Math.max(-(L.half - edge), L.bounds[2] + 1.3), hi = Math.min(L.half - edge, L.bounds[3] - 1.3);
  const out: Seg[] = [];
  for (let z = lo; z <= hi + 1e-9; z += LANE_GAP) {
    const road = traffic.some(([tz, half]) => Math.abs(z - tz) < half + BODY);
    /* 这条线上挡路的东西，各自挡掉一截 x */
    const cuts = obs.filter(([, oz, r]) => Math.abs(z - oz) < r + BODY).map(([ox, , r]) => [ox - r - BODY - 0.3, ox + r + BODY + 0.3] as [number, number]).sort((a, b) => a[0] - b[0]);
    let from = X0;
    for (const [a, b] of [...cuts, [X1, Infinity] as [number, number]]) {
      const to = Math.min(a, X1); if (to - from >= MIN_SEG) out.push({ z: Math.round(z * 100) / 100, x0: Math.round(from * 100) / 100, x1: Math.round(to * 100) / 100, road });
      from = Math.max(from, b); if (from >= X1) break;
    }
  }
  out.sort((p, q) => Number(p.road) - Number(q.road) || (q.x1 - q.x0) - (p.x1 - p.x0) || p.z - q.z || p.x0 - q.x0);
  cache.set(L, out); return out;
}
/**
 * 给这条街上此刻在的几位居民各分一段：每个人有自己偏爱的一段（按编号定，不变），被前面的人占了就挪到下一段空着的。
 * 不在车道上的段够用就不用车道上的。ids 的顺序大家算出来都一样，所以分出来的也一样。人比段多的时候，后面的人不上街（返回里没有他）。
 */
export function assignSegs(ids: readonly number[], segs: readonly Seg[]): Map<number, Seg> {
  const out = new Map<number, Seg>(), taken = new Set<number>(); if (!segs.length) return out;
  const clear = segs.filter((s) => !s.road).length, pool = clear >= ids.length ? clear : segs.length; /* 只在需要的时候才用车道上的段 */
  for (const i of ids) {
    if (taken.size >= pool) break;
    let pick = Math.floor(h01(i, 51) * pool); while (taken.has(pick)) pick = (pick + 1) % pool;
    taken.add(pick); out.set(i, segs[pick]);
  }
  return out;
}

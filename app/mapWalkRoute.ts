// Plan a walk once, stopping at a reachable point inside the destination marker.
import type { P2 } from './roomWay';

type Node = { x: number; z: number; cost: number; score: number; previous?: Node };
const CELL = 8;
const directions = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1], [1, -1], [-1, 1]] as const;

export function* mapWalkSearch(start: P2, dest: P2, radius: number, free: (x: number, z: number) => boolean): Generator<void,P2[] | null> {
  const gap = (p: P2) => Math.hypot(dest[0] - p[0], dest[1] - p[1]);
  function clear(a: P2, b: P2) {
    const samples = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 2);
    for (let i = 1; i <= samples; i++) {
      const u = i / samples;
      if (!free(a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u)) return false;
    }
    return true;
  }
  if (!free(...start)) return null;
  const distance = gap(start);
  if (distance <= radius) return [start];
  const end: P2 = [dest[0] + (start[0] - dest[0]) * radius / distance, dest[1] + (start[1] - dest[1]) * radius / distance];
  if (clear(start, end)) return [start, end];

  // Search outward only as needed. The overview can still represent the trip when the detailed route is unavailable.
  const first: Node = { x: 0, z: 0, cost: 0, score: distance };
  const open = [first], best = new Map<string, number>([['0,0', 0]]);
  const point = (x: number, z: number): P2 => [start[0] + x * CELL, start[1] + z * CELL];
  for (let visits = 0; open.length && visits < 2200; visits++) {
    // Leave scheduling to the caller so a long search cannot freeze the travel UI.
    yield;
    let pick = 0;
    for (let i = 1; i < open.length; i++) if (open[i].score < open[pick].score) pick = i;
    const current = open[pick];
    open[pick] = open[open.length - 1]; open.pop();
    if (current.cost !== best.get(`${current.x},${current.z}`)) continue;
    const p = point(current.x, current.z);
    if (gap(p) <= radius) {
      const points: P2[] = [];
      for (let n: Node | undefined = current; n; n = n.previous) points.push(point(n.x, n.z));
      points.reverse();
      const route = [start];
      for (let i = 1; i < points.length;) {
        let j = i;
        while (j + 1 < points.length && clear(route[route.length - 1], points[j + 1])) j++;
        route.push(points[j]); i = j + 1;
      }
      return route;
    }
    for (const [dx, dz] of directions) {
      const x = current.x + dx, z = current.z + dz, key = `${x},${z}`;
      const cost = current.cost + CELL * (dx && dz ? Math.SQRT2 : 1);
      if (cost >= (best.get(key) ?? Infinity)) continue;
      const next = point(x, z);
      if (!clear(p, next)) continue;
      best.set(key, cost);
      open.push({ x, z, cost, score: cost + gap(next) * 1.25, previous: current });
    }
  }
  return null;
}

export function mapWalkRoute(...args: Parameters<typeof mapWalkSearch>): P2[] | null {
  const search = mapWalkSearch(...args);
  let result = search.next();
  while (!result.done) result = search.next();
  return result.value;
}

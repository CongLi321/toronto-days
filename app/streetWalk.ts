type Point = [number, number];
type Bounds = readonly [number, number, number, number];
type Solid = readonly [number, number, number, number, number];
const clearance = 0.55;
export function streetBlocked(x: number, z: number, solids: readonly Solid[], pad = clearance): boolean {
  return solids.some(([left,right,back,front]) => x > left-pad && x < right+pad && z > back-pad && z < front+pad);
}
/** Keep a returning player on walkable pavement, including old positions inside a building. */
export function streetSpawn(point: Point, start: Point, bounds: Bounds, solids: readonly Solid[]): Point {
  const [left,right,back,front] = bounds;
  const x = Math.max(left, Math.min(right, Number.isFinite(point[0]) ? point[0] : start[0]));
  const z = Math.max(back, Math.min(front, Number.isFinite(point[1]) ? point[1] : start[1]));
  if (!streetBlocked(x,z,solids)) return [x,z];
  let best: Point = start, distance = Infinity;
  for (let a = Math.ceil(left); a <= right; a++) for (let b = Math.ceil(back); b <= front; b++) {
    const d = (x-a)**2 + (z-b)**2;
    if (d < distance && !streetBlocked(a,b,solids)) { best = [a,b]; distance = d; }
  }
  return best;
}

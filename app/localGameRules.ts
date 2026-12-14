export function shuffled<T>(items: readonly T[], random = Math.random): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export function adjacent(a: number, b: number, width: number) {
  return Math.abs(a % width - b % width) + Math.abs(Math.floor(a / width) - Math.floor(b / width)) === 1;
}

export function trailRound(random = Math.random) {
  const paths = new Set([0]);
  function carve(cell: number) {
    for (const [dx,dy] of shuffled([[0,2],[0,-2],[2,0],[-2,0]],random)) {
      const x = cell % 5 + dx, y = Math.floor(cell / 5) + dy, next = y * 5 + x;
      if (x < 0 || x >= 5 || y < 0 || y >= 5 || paths.has(next)) continue;
      paths.add((cell + next) / 2); paths.add(next); carve(next);
    }
  }
  carve(0);
  const distances = (from: number) => {
    const dist = new Map([[from,0]]), queue = [from];
    for (const cell of queue) for (const next of paths) {
      if (dist.has(next) || !adjacent(cell,next,5)) continue;
      dist.set(next,dist.get(cell)! + 1); queue.push(next);
    }
    return dist;
  };
  const start = distances(0);
  const pickup = shuffled([...paths].filter(n => n !== 24 && start.get(n)! >= 4),random)[0];
  return { paths, pickup, shortest: start.get(pickup)! + distances(pickup).get(24)! };
}

export function timingPoint(elapsed: number, period: number) {
  const phase = (elapsed % period) / period;
  return 1 - Math.abs(2 * phase - 1);
}
export function measureRound(random = Math.random) {
  const tiles = shuffled([1,2,3,4,5,6,7,8,9],random).slice(0,6);
  return { tiles, target: tiles[0] + tiles[1] + tiles[2], order: shuffled(tiles,random) };
}

// 街景两头的门洞：街上来回跑的电鸡（水牛城那条街是双层巴士）以前直接穿进街尽头那栋楼的墙里，再从墙里冒出来。
// 现在在那面墙上开一个过街楼那样的门洞：车开进门洞，整辆进去了就不画，再从另一头的门洞出来。
// 纯算术，不碰 three，能单独测（streetEnds.test.ts）；画在 StreetDeco.tsx。
import type { Layout } from './layouts';
import { trafficOf } from './residentLanes';

/** 街两头堵着的那栋楼朝街的那一面在哪（x）。[西头, 东头]；那一头是敞开的（湖边、公园）就是 null */
export function endWalls(L: Layout): [number | null, number | null] {
  const find = (side: 1 | -1): number | null => {
    const edge = side > 0 ? L.bounds[1] : L.bounds[0]; let best: number | null = null;
    for (const b of L.blds) {
      if (b.face !== 0 || Math.abs(b.z) >= b.d / 2) continue; /* 只算横在街尽头、正对着街心的楼 */
      const f = b.x - (side * b.w) / 2; if (side * f < side * edge - 0.01) continue; /* 那一面要在人走得到的范围以外 */
      if (best === null || side * f < side * best) best = f;
    }
    return best;
  };
  return [find(-1), find(1)];
}
/** 门洞多宽（横着量）、多高。街上没有车就是 null */
export function mouthOf(L: Layout): { w: number; h: number } | null {
  const lanes = trafficOf(L); if (!lanes.length) return null;
  return { w: 2 * (Math.max(...lanes.map(([z, hw]) => Math.abs(z) + hw)) + 0.8), h: 3.4 };
}
/** 电鸡、双层巴士从中心到车头多长 */
export const STREET_HALF = { scooter: 1.2, bus: 4.6 } as const;
/** 一辆车（中心在 x，半长 half）此刻该不该画：整个进了某一头的门洞就不画 */
export const shownAt = (walls: readonly [number | null, number | null], x: number, half: number): boolean =>
  (walls[0] === null || x + half > walls[0]) && (walls[1] === null || x - half < walls[1]);

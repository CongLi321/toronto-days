import { AT_RE, cellXZ } from './buildings';

// Room occupancy is used internally for multiplayer discovery.
export const ROOM_ASK_MS = 12000;

/** 在这栋楼里的人，服务器把他算在哪个场景：大地图上的楼是 map，街上的楼是 street:片区（和 net.ts 的 sceneKey 一个写法）。不是门牌就是空的 */
export function sceneOfAt(at: string): string {
  if (!AT_RE.test(at)) return '';
  const [tag, district] = at.split('.');
  return tag === 't' ? 'map' : `street:${district}`;
}
/** 大地图上的门牌（t.格子x.格子z）那一格的正中间在地图上的哪：[x, z]；别的门牌是 null */
export function atXZ(at: string): [number, number] | null {
  if (!AT_RE.test(at)) return null;
  const [tag, a, b] = at.split('.');
  return tag === 't' ? cellXZ(+a, +b) : null;
}

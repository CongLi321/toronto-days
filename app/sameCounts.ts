// 两张「场景 → 人数」的表是不是一模一样。
// 大地图每 12 秒问一次服务器各个场景有几个人。以前不管数变没变，每次都换一张新表，
// 读这张表的整张大地图就跟着重画一遍（电脑上一顿 160 毫秒，手机上更久）。
// 数没变就不换表，地图就不动；真有人进出了才画。

export type Counts = Readonly<Record<string, number>>;

const has = (o: Counts, k: string) => Object.prototype.hasOwnProperty.call(o, k);

/** 键一样多、每个键在另一张表里也有、值也相等，才算一样。键的先后顺序不算。 */
export function sameCounts(a: Counts, b: Counts): boolean {
  if (a === b) return true;
  const keys = Object.keys(a);
  if (keys.length !== Object.keys(b).length) return false;
  for (const k of keys) if (!has(b, k) || a[k] !== b[k]) return false;
  return true;
}

/* 省电模式下大地图少画的几样东西（手机上大地图一帧画近千次，是唯一不及格的画面，见 spec-mobile 第 3 项）。
   这里只放能单独测的纯算术，不碰 three，也不碰浏览器 */

/**
 * 每一组隔一个留一个：组里的第 1、3、5… 个留下。所以每组留一半（向上取整），只有一个的组也留着它；留下来的保持原来的先后顺序。
 * 为什么要分组：车流 VEH 里相邻两辆正好一去一回，按总序号隔一个拿掉，会把一个方向的车整排拿空。
 */
export function thinHalf<T>(list: readonly T[], groupOf: (item: T) => string): T[] {
  const seen = new Map<string, number>();
  return list.filter((it) => { const k = groupOf(it), n = seen.get(k) ?? 0; seen.set(k, n + 1); return n % 2 === 0; });
}

/** 车流的分组：同一条路、同一个方向、同一种车算一组。中间加分隔符，免得两样拼起来以后撞成同一个字符串 */
export const vehGroup = (v: { run: string; dir: number; kind: string }): string => `${v.run}|${v.dir}|${v.kind}`;

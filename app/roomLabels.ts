// 屋里谁头上挂名字牌。为什么要有这个文件：1280 宽的屏幕上，一间屋里六到八块「名字 · 工作」的牌子叠成一摞，盖住柜台和档口（look-3-hqb、带队的看太古广场时都记了）。
// 主人定的默认是少挂：在这儿上班的（前台、保安、店员……）挂；其余的人只给离自己的小人最近的三位挂；别的人不挂牌，照样点得到，顶上那一排照样列着名字。
// 一秒看三次谁离得近；新来的人得比挂着牌的人近出一截才换，两个人差不多远的时候牌子不来回跳。
// 纯算术：不碰 three、不碰浏览器。Interior.tsx 用它，测试见 roomLabels.test.ts。

/** 最多给几位离得最近的客人挂牌（在这儿上班的人另算，不占名额） */
export const NEAR_TAGS = 3;
/** 多久重看一次谁离得近（秒） */
export const TAG_EVERY = 0.3;
/** 新的人要比已经挂着牌的人近出多少米才换牌：差不多远的时候不换，牌子不闪 */
export const KEEP_M = 0.8;

/** 屋里的一个人：编号、这会儿站在哪（米，屋子自己的坐标）、是不是在这儿上班的 */
export interface Tagee { i: number; x: number; z: number; staff: boolean }

/**
 * 这会儿谁头上挂牌（编号从小到大，不重复）。
 * 在这儿上班的人全挂。keep 是正在和玩家聊天的那位：不管多远都挂，占一个名额。其余的人按离 me 多远排，挂前 near 位（算上 keep）。
 * prev 是上一次挂着牌的人：算距离的时候给他们少算 KEEP_M 米，别人得明显更近才挤得掉。
 */
export function tagsFor(list: readonly Tagee[], me: { x: number; z: number }, prev: readonly number[] = [], near: number = NEAR_TAGS, keep: number | null = null): number[] {
  const had = new Set(prev), out = new Set<number>(), rest: { i: number; d: number }[] = [];
  let left = Math.max(0, Math.floor(near) || 0);
  for (const p of list) {
    if (p.staff) out.add(p.i);
    else if (p.i === keep) { if (!out.has(p.i)) left--; out.add(p.i); }
    else { const d = Math.hypot(p.x - me.x, p.z - me.z); rest.push({ i: p.i, d: (Number.isFinite(d) ? d : Infinity) - (had.has(p.i) ? KEEP_M : 0) }); }
  }
  rest.sort((a, b) => a.d - b.d || a.i - b.i); /* 一样远的时候编号小的在前：每台设备挑出来的都一样 */
  for (const r of rest) { if (left <= 0) break; if (!out.has(r.i)) { out.add(r.i); left--; } }
  return [...out].sort((a, b) => a - b);
}

/** 两份挂牌的名单是不是同一份（都是 tagsFor 排好序的） */
export const sameTags = (a: readonly number[], b: readonly number[]): boolean => a.length === b.length && a.every((x, k) => x === b[k]);

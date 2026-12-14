// 出身签的规矩（服务器和网页共用同一份；不引任何 node: 模块，网页断线时也要靠它在本机抽）。
// 签由服务器抽、服务器记。一个账号记一支：{ id, at, n, took } = 抽到什么、什么时候抽的、这个账号的第几支、玩家最后按什么开的局。
//
// 规矩只有三条：
// 1. 出新签要同时满足两件事：上一支签满 24 小时（REDRAW_MS）；这个账号在云端没有存档（上一段人生已经清掉）。
//    第二件是为了挡住“带着现在的人生每天偷偷预抽一次，抽到好的再重开”。24 小时内重开，拿到的还是同一支。
// 2. 任何签都可以放下，改按白手起家开始。放下以后，这支签的 24 小时里接不回来。
// 3. 给别人看的出身只可能是“服务器抽出的那支”或者“白手起家”：玩家报上来的出身只用来对账，从不照抄。
//
// 比例和 app/origins.ts 里的 ORIGIN_ORDER、ORIGINS[*].weight 是同一份数。服务器是纯 node 跑的，引不了 .ts，
// 所以这里再写一遍，由 app/originLot.test.ts 盯着两边一样：改比例时两处一起改，测试会提醒。

/** @typedef {'rich' | 'wealthy' | 'grad' | 'debt' | 'poor'} LotId 五种出身 */
/** @typedef {{ id: string, at: number, n: number, took: string }} Lot 一支签：took 是 ''（还没开局，或者对不上）、id（接下了）或 'poor'（放下了） */

/** 抽签的顺序和比例：一个 0 到 1 的数从头往后数，落在谁的那一段就是谁（和 origins.ts 的 drawOrigin 一样） @type {[LotId, number][]} */
export const LOT_W = [['rich', 10], ['wealthy', 2], ['grad', 29], ['debt', 12], ['poor', 47]];
/** 多久出一支新签（毫秒）。要改成 72 小时或者一辈子一支，只改这一个数；界面上的“24 小时”是照它算出来的 */
export const REDRAW_MS = 24 * 3600e3;

const TOTAL = LOT_W.reduce((a, [, w]) => a + w, 0);
/** 放下一支签以后按它开局的那一种 */
const PLAIN = 'poor';
const known = (id) => typeof id === 'string' && LOT_W.some(([k]) => k === id);
/** 认得出的签：是个东西，出身是五种之一，抽的时刻是个正常的数。存档坏了、本机记录被改过的都当成没有签 */
const isLot = (lot) => !!lot && typeof lot === 'object' && known(lot.id) && Number.isFinite(lot.at);
/** 这支签现在记的是什么：只认“接下了”和“放下了”两种，别的一律当成没记 */
const tookOf = (lot) => (lot.took === lot.id || lot.took === PLAIN ? lot.took : '');

/**
 * 按一个 0 到 1 的数抽一支。夹法和 drawOrigin 一样：坏掉的数（NaN、无穷大）和 1 以上的算最后一段（白手起家），负数算第一段。
 * @param {number} r
 * @returns {LotId}
 */
export function pickLot(r) {
  const x = (Number.isFinite(r) ? Math.min(Math.max(r, 0), 0.999999) : 0.999999) * TOTAL; let acc = 0;
  for (const [id, w] of LOT_W) { acc += w; if (x < acc) return id; }
  return PLAIN;
}

/**
 * 这个账号现在该拿哪支签。
 * - 有存档（hasLife）：永远不出新签。有旧签回旧签，没有旧签回 null（老玩家没有签的记录，由客户端按本机规则处理）。
 * - 没存档：旧签不满 24 小时回旧签；满了（或者从没抽过）就新抽一支，n 加一，took 清空。
 * - 时钟倒退（now 比旧签的时刻还早）按没满算；钟坏了（now 不是个正常的数）不出新签。
 * 回的旧签就是传进来的那个对象，不复制也不改；新签是一个新对象，要调用的人自己存起来。
 * @template {{ id: string, at: number }} T
 * @param {T | null | undefined} prev 上一支签（服务器上是 u.lot；网页上是本机那条记录，只要有 id 和 at 就行）
 * @param {number} now 现在的时刻（毫秒）
 * @param {number} r 0 到 1 的随机数，只在真的新抽时用到
 * @param {boolean} hasLife 这个账号在云端有没有存档
 * @returns {{ lot: T | Lot | null, fresh: boolean }}
 */
export function nextLot(prev, now, r, hasLife) {
  const old = isLot(prev) ? prev : null;
  if (hasLife || !Number.isFinite(now)) return { lot: old, fresh: false };
  if (old && now - old.at < REDRAW_MS) return { lot: old, fresh: false };
  const n = old && Number.isFinite(old.n) && old.n > 0 ? Math.floor(old.n) : 0;
  return { lot: { id: pickLot(r), at: now, n: n + 1, took: '' }, fresh: true };
}

/**
 * 玩家报上来“这一世按什么开的局”（want），照三条规则改 lot.took：
 * 1. 报的是白手起家：记成放下。
 * 2. 报的正是抽出的那支：记成接下；但放下过的接不回来。
 * 3. 对不上的（别的出身、乱七八糟的东西）：放下过的保持放下，其余清掉标记。
 * 所以放下以后不管再报什么都回不去，直到出下一支新签。
 * @param {Lot | null | undefined} lot 直接改这个对象；没有签就什么都不做
 * @param {unknown} want
 * @returns {boolean} took 有没有变（变了服务器才需要存盘）
 */
export function takeLot(lot, want) {
  if (!isLot(lot)) return false;
  const was = tookOf(lot), down = was === PLAIN && lot.id !== PLAIN;
  const took = want === PLAIN ? PLAIN : down ? PLAIN : want === lot.id ? lot.id : '';
  const changed = lot.took !== took; lot.took = took; return changed;
}

/**
 * 给别人看的出身：接下了就是抽出的那支，放下了就是白手起家，别的情况是 ''（不显示）。
 * @param {Lot | null | undefined} lot
 * @returns {string}
 */
export function lotMark(lot) { return isLot(lot) ? tookOf(lot) : ''; }

/**
 * 回给客户端的样子。next 是下一支新签最早什么时候出（at + 24 小时）；down 只在“抽出的不是白手起家、记的是放下”时为真。
 * wait 是按调用的人自己的钟算，离 next 还有多少毫秒（到了就是 0）：客户端的钟和服务器的不一定对得上，要显示“还要等多久”时用它比用 next 准。
 * 没有签时全是空的（id 是 ''）。
 * @param {Lot | null | undefined} lot
 * @param {number} now 现在的时刻（毫秒）
 * @returns {{ id: string, at: number, next: number, down: boolean, wait: number }}
 */
export function lotView(lot, now) {
  if (!isLot(lot)) return { id: '', at: 0, next: 0, down: false, wait: 0 };
  const next = lot.at + REDRAW_MS;
  return { id: lot.id, at: lot.at, next, down: lot.id !== PLAIN && tookOf(lot) === PLAIN, wait: Number.isFinite(now) ? Math.max(0, next - now) : REDRAW_MS };
}

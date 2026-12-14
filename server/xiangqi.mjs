// 中国象棋的规则（服务器和网页共用，纯函数，不依赖任何环境）。
// 棋盘 9 列 × 10 行，下标 = 行 × 9 + 列；第 0 行在上面（黑方底线），第 9 行在下面（红方底线）。
// 棋子：红方大写 K 帅 A 仕 B 相 N 马 R 车 C 炮 P 兵；黑方小写。空位是 ''。
// 胜负：吃掉对方的将 / 帅就赢（不做“将死”判定，被将军不应是玩家自己的事）。

export const COLS = 9, ROWS = 10;
const START = ['rnbakabnr', '.........', '.c.....c.', 'p.p.p.p.p', '.........', '.........', 'P.P.P.P.P', '.C.....C.', '.........', 'RNBAKABNR'];
/** 开局棋盘 */
export function initBoard() { return START.join('').split('').map((c) => (c === '.' ? '' : c)); }
/** 这个棋子是哪一方的：1 红，2 黑，0 空 */
export function sideOf(p) { return !p ? 0 : p === p.toUpperCase() ? 1 : 2; }
export const NAMES = { K: 'G', A: 'A', B: 'E', N: 'H', R: 'R', C: 'C', P: 'S', k: 'G', a: 'A', b: 'E', n: 'H', r: 'R', c: 'C', p: 'S' };
export const VALUE = { k: 10000, r: 90, c: 45, n: 40, b: 20, a: 20, p: 10 };

const at = (b, r, c) => b[r * COLS + c];
/** 两点之间（同一行或同一列）隔着几个子 */
function between(b, r1, c1, r2, c2) {
  let n = 0;
  if (r1 === r2) { for (let c = Math.min(c1, c2) + 1; c < Math.max(c1, c2); c++) if (at(b, r1, c)) n++; }
  else if (c1 === c2) { for (let r = Math.min(r1, r2) + 1; r < Math.max(r1, r2); r++) if (at(b, r, c1)) n++; }
  else return -1;
  return n;
}
/** 将帅是否照面（同一列、中间没有子） */
export function facing(b) {
  const K = b.indexOf('K'), k = b.indexOf('k'); if (K < 0 || k < 0) return false;
  return K % COLS === k % COLS && between(b, Math.floor(K / COLS), K % COLS, Math.floor(k / COLS), k % COLS) === 0;
}
/** 只看走法本身对不对（不看走完之后将帅是否照面） */
function shape(b, from, to, side) {
  const p = b[from], t = b[to]; if (!p || sideOf(p) !== side || sideOf(t) === side || from === to) return false;
  const r1 = Math.floor(from / COLS), c1 = from % COLS, r2 = Math.floor(to / COLS), c2 = to % COLS, dr = r2 - r1, dc = c2 - c1, ar = Math.abs(dr), ac = Math.abs(dc);
  const palace = c2 >= 3 && c2 <= 5 && (side === 1 ? r2 >= 7 : r2 <= 2);
  switch (p.toLowerCase()) {
    case 'k': return (palace && ar + ac === 1) || (t && t.toLowerCase() === 'k' && c1 === c2 && between(b, r1, c1, r2, c2) === 0); // 最后一种是“飞将”
    case 'a': return palace && ar === 1 && ac === 1;
    case 'b': return ar === 2 && ac === 2 && !at(b, r1 + dr / 2, c1 + dc / 2) && (side === 1 ? r2 >= 5 : r2 <= 4); // 塞象眼、不过河
    case 'n': return ((ar === 2 && ac === 1) || (ar === 1 && ac === 2)) && !at(b, r1 + (ar === 2 ? dr / 2 : 0), c1 + (ac === 2 ? dc / 2 : 0)); // 蹩马腿
    case 'r': return between(b, r1, c1, r2, c2) === 0;
    case 'c': { const n = between(b, r1, c1, r2, c2); return t ? n === 1 : n === 0; }
    case 'p': { const fwd = side === 1 ? -1 : 1, crossed = side === 1 ? r1 <= 4 : r1 >= 5; return (dr === fwd && dc === 0) || (crossed && dr === 0 && ac === 1); }
    default: return false;
  }
}
/** 走完之后的棋盘（不检查合法性） */
export function apply(b, from, to) { const n = b.slice(); n[to] = n[from]; n[from] = ''; return n; }
/** 这一步是否合法 */
export function legal(b, from, to, side) {
  if (!Number.isInteger(from) || !Number.isInteger(to) || from < 0 || to < 0 || from >= COLS * ROWS || to >= COLS * ROWS) return false;
  if (!shape(b, from, to, side)) return false;
  if (b[to] && b[to].toLowerCase() === 'k') return true; // 吃将直接赢
  return !facing(apply(b, from, to));
}
/** 一方所有能走的步 */
export function moves(b, side) {
  const out = [];
  for (let from = 0; from < b.length; from++) { if (sideOf(b[from]) !== side) continue; for (let to = 0; to < b.length; to++) if (legal(b, from, to, side)) out.push([from, to]); }
  return out;
}
/** 谁赢了：0 还没分出胜负，1 红，2 黑 */
export function winnerOf(b) { return !b.includes('k') ? 1 : !b.includes('K') ? 2 : 0; }
/** 电脑走哪一步：看两层——自己能吃到多少，减去走完后对方能吃回多少。rnd 是 0–1 的随机数，用来打破平局 */
export function aiMove(b, side, rnd = Math.random) {
  const foe = side === 1 ? 2 : 1; let best = null, bestScore = -Infinity;
  for (const [from, to] of moves(b, side)) {
    const gain = b[to] ? VALUE[b[to].toLowerCase()] : 0; const nb = apply(b, from, to);
    let loss = 0; if (gain < 10000) for (const [, t2] of moves(nb, foe)) if (nb[t2]) loss = Math.max(loss, VALUE[nb[t2].toLowerCase()]);
    // 兵往前拱、子往中间靠，有一点点加分
    const r = Math.floor(to / COLS), c = to % COLS; const pos = (b[from].toLowerCase() === 'p' ? (side === 1 ? 9 - r : r) * 0.6 : 0) + (4 - Math.abs(c - 4)) * 0.15;
    const score = gain - loss * 0.95 + pos + rnd() * 0.5;
    if (score > bestScore) { bestScore = score; best = [from, to]; }
  }
  return best;
}

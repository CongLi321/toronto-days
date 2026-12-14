// 黑白棋（翻转棋）的规则。服务器和浏览器共用同一份：服务器用它判定每一步合不合法，浏览器用它画可落子的位置和人机对战。
// 棋盘是长度 64 的数组，0 空、1 黑、2 白。黑先走。

export const RN = 8;
const DIRS = [[-1, -1], [0, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [0, 1], [1, 1]];

/** 开局：中间四个子 */
export function initBoard() { const b = Array(RN * RN).fill(0); b[27] = 2; b[28] = 1; b[35] = 1; b[36] = 2; return b; }

/** who 在第 i 格落子会翻掉哪些子（一个都翻不了就不能下） */
export function flips(b, i, who) {
  if (!Number.isInteger(i) || i < 0 || i >= RN * RN || b[i] !== 0 || (who !== 1 && who !== 2)) return [];
  const foe = who === 1 ? 2 : 1, x0 = i % RN, y0 = Math.floor(i / RN), out = [];
  for (const [dx, dy] of DIRS) {
    const line = []; let x = x0 + dx, y = y0 + dy;
    while (x >= 0 && x < RN && y >= 0 && y < RN && b[y * RN + x] === foe) { line.push(y * RN + x); x += dx; y += dy; }
    if (line.length && x >= 0 && x < RN && y >= 0 && y < RN && b[y * RN + x] === who) out.push(...line);
  }
  return out;
}
/** who 现在能下的所有位置 */
export function legalMoves(b, who) { const out = []; for (let i = 0; i < RN * RN; i++) if (b[i] === 0 && flips(b, i, who).length) out.push(i); return out; }
/** 落子并翻子，返回新棋盘；不合法就原样返回 */
export function apply(b, i, who) { const f = flips(b, i, who); if (!f.length) return b; const n = b.slice(); n[i] = who; for (const k of f) n[k] = who; return n; }
/** 黑子、白子各多少 */
export function count(b) { let a = 0, c = 0; for (const v of b) { if (v === 1) a++; else if (v === 2) c++; } return [a, c]; }
/** 下完一步之后轮到谁：对方有棋可走就是对方；对方没棋而自己有，就自己接着走；都没棋返回 0（结束） */
export function nextTurn(b, who) { const foe = who === 1 ? 2 : 1; if (legalMoves(b, foe).length) return foe; if (legalMoves(b, who).length) return who; return 0; }
/** 终局谁赢：1 黑、2 白、3 平；没结束返回 0 */
export function winnerOf(b) { if (legalMoves(b, 1).length || legalMoves(b, 2).length) return 0; const [a, c] = count(b); return a > c ? 1 : c > a ? 2 : 3; }

// 位置的价值：角最好，角旁边最差，边还行
const W = [
  100, -20, 10, 5, 5, 10, -20, 100,
  -20, -40, -2, -2, -2, -2, -40, -20,
  10, -2, 3, 1, 1, 3, -2, 10,
  5, -2, 1, 0, 0, 1, -2, 5,
  5, -2, 1, 0, 0, 1, -2, 5,
  10, -2, 3, 1, 1, 3, -2, 10,
  -20, -40, -2, -2, -2, -2, -40, -20,
  100, -20, 10, 5, 5, 10, -20, 100,
];
/** 电脑走哪一步：看位置价值、能翻几个，再看这步之后对手最好的回应。没棋可走返回 -1 */
export function aiMove(b, who) {
  const foe = who === 1 ? 2 : 1; let best = -1, bestScore = -Infinity;
  for (const i of legalMoves(b, who)) {
    const n = apply(b, i, who);
    let reply = 0; for (const j of legalMoves(n, foe)) reply = Math.max(reply, W[j] + flips(n, j, foe).length);
    const score = W[i] + flips(b, i, who).length - reply * 0.6 - legalMoves(n, foe).length * 1.5;
    if (score > bestScore) { bestScore = score; best = i; }
  }
  return best;
}

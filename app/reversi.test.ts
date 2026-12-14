// 黑白棋规则的测试。运行：npm test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { RN, aiMove, apply, count, flips, initBoard, legalMoves, nextTurn, winnerOf } from '../server/reversi.mjs';

test('开局：中间四个子，黑先走有四个位置可下', () => {
  const b = initBoard(); assert.equal(b.length, RN * RN); assert.deepEqual(count(b), [2, 2]);
  assert.deepEqual(legalMoves(b, 1).sort((x: number, y: number) => x - y), [19, 26, 37, 44]);
  assert.deepEqual(legalMoves(b, 2).sort((x: number, y: number) => x - y), [20, 29, 34, 43]);
  assert.equal(winnerOf(b), 0);
});

test('落子：夹住的子翻过来；翻不了子的地方不能下；乱传的格子不算', () => {
  const b = initBoard();
  assert.deepEqual(flips(b, 19, 1), [27]);
  const n = apply(b, 19, 1); assert.equal(n[19], 1); assert.equal(n[27], 1); assert.deepEqual(count(n), [4, 1]);
  assert.equal(apply(b, 0, 1), b, '角上现在翻不了子'); assert.equal(apply(b, 27, 1), b, '有子的地方不能下');
  for (const bad of [-1, 64, 1.5, NaN]) assert.deepEqual(flips(b, bad, 1), []);
  assert.deepEqual(flips(b, 19, 3), []); assert.equal(b[27], 2, '原棋盘没被改');
});

test('一条线上能翻多个；多个方向一起翻', () => {
  const b = Array(64).fill(0); b[0] = 1; b[1] = 2; b[2] = 2; b[3] = 2; // 黑 白 白 白 _
  assert.deepEqual(flips(b, 4, 1).sort((x: number, y: number) => x - y), [1, 2, 3]);
  b[12] = 2; b[20] = 1; // 第 4 列往下：白、黑
  assert.deepEqual(flips(b, 4, 1).sort((x: number, y: number) => x - y), [1, 2, 3, 12]);
  // 中间隔着空格就夹不住
  const c = Array(64).fill(0); c[0] = 1; c[1] = 2; c[3] = 2; assert.deepEqual(flips(c, 4, 1), []);
});

test('没棋可走就让对方接着走；双方都没棋就结束，子多的赢', () => {
  // 只剩一个空格，下完就结束
  const b = Array(64).fill(1); b[0] = 0; b[1] = 2; // 黑下 0，夹住 1
  assert.deepEqual(legalMoves(b, 2), []); assert.deepEqual(legalMoves(b, 1), [0]);
  const n = apply(b, 0, 1); assert.equal(nextTurn(n, 1), 0); assert.equal(winnerOf(n), 1);
  // 白没棋、黑还有：黑接着走
  const p = Array(64).fill(0); p[0] = 1; p[1] = 2; p[8] = 2; p[16] = 0; // 黑能下 2 或 16
  assert.equal(nextTurn(p, 1), 1);
  const even = Array(64).fill(1).map((_, i) => (i < 32 ? 1 : 2)); assert.equal(winnerOf(even), 3);
});

test('电脑走的一定是合法的一步；让两个电脑下完一整盘，总会结束', () => {
  for (let game = 0; game < 5; game++) {
    let b = initBoard(), who = 1, steps = 0;
    // 开头随机走几步，让每盘不一样
    let seed = game * 97 + 13; const rnd = () => (seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff;
    while (who && steps < 80) {
      const moves = legalMoves(b, who); assert.ok(moves.length > 0, '轮到的人一定有棋可走');
      const i = steps < 6 ? moves[Math.floor(rnd() * moves.length)] : aiMove(b, who);
      assert.ok(moves.includes(i), '电脑选的是合法位置');
      const before = count(b); b = apply(b, i, who); const after = count(b);
      assert.equal(after[0] + after[1], before[0] + before[1] + 1, '每步只多一个子');
      who = nextTurn(b, who); steps++;
    }
    assert.equal(who, 0, '一盘棋最多六十步就该结束'); assert.ok([1, 2, 3].includes(winnerOf(b)));
  }
  assert.equal(aiMove(Array(64).fill(1), 2), -1, '没地方下返回 -1');
});

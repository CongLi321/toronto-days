// 五子棋规则和电脑走法的测试。运行：npm test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { N, aiMove, wins } from './phone/Gomoku';

const empty = () => Array(N * N).fill(0);
const put = (b: number[], who: number, cells: [number, number][]) => { for (const [x, y] of cells) b[y * N + x] = who; return b; };

test('横、竖、两条斜线五连都算赢，四连不算', () => {
  assert.ok(wins(put(empty(), 1, [[3, 7], [4, 7], [5, 7], [6, 7], [7, 7]]), 5, 7, 1));
  assert.ok(wins(put(empty(), 2, [[7, 2], [7, 3], [7, 4], [7, 5], [7, 6]]), 7, 4, 2));
  assert.ok(wins(put(empty(), 1, [[1, 1], [2, 2], [3, 3], [4, 4], [5, 5]]), 3, 3, 1));
  assert.ok(wins(put(empty(), 1, [[10, 2], [9, 3], [8, 4], [7, 5], [6, 6]]), 6, 6, 1));
  assert.ok(!wins(put(empty(), 1, [[3, 7], [4, 7], [5, 7], [6, 7]]), 4, 7, 1));
});

test('中间隔着对方的子不算连', () => {
  const b = put(empty(), 1, [[3, 7], [4, 7], [6, 7], [7, 7], [8, 7]]); b[7 * N + 5] = 2;
  assert.ok(!wins(b, 6, 7, 1));
});

test('电脑：自己四连时直接赢', () => {
  const b = put(empty(), 2, [[3, 7], [4, 7], [5, 7], [6, 7]]);
  const i = aiMove(b, 2); assert.ok(i === 7 * N + 2 || i === 7 * N + 7);
});

test('电脑：对方四连时会去堵', () => {
  const b = put(empty(), 1, [[3, 7], [4, 7], [5, 7], [6, 7]]); b[7 * N + 2] = 2;
  assert.equal(aiMove(b, 2), 7 * N + 7);
});

test('电脑：空棋盘先走中间附近，棋盘满了返回 -1', () => {
  const i = aiMove(empty(), 2); assert.ok(Math.abs((i % N) - 7) <= 1 && Math.abs(Math.floor(i / N) - 7) <= 1);
  assert.equal(aiMove(Array(N * N).fill(1), 2), -1);
});

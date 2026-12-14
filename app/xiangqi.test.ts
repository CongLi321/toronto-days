// 中国象棋规则的测试。运行：npm test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { COLS, aiMove, apply, facing, initBoard, legal, moves, sideOf, winnerOf } from '../server/xiangqi.mjs';

const at = (r: number, c: number) => r * COLS + c;
const empty = (): string[] => Array(90).fill('');
const put = (pieces: Record<string, [number, number]>) => { const b = empty(); for (const [k, [r, c]] of Object.entries(pieces)) b[at(r, c)] = k[0]; return b; };

test('开局：32 个子，红方 44 种走法', () => {
  const b = initBoard(); assert.equal(b.filter(Boolean).length, 32); assert.equal(b[at(9, 4)], 'K'); assert.equal(b[at(0, 4)], 'k');
  assert.equal(moves(b, 1).length, 44); assert.equal(moves(b, 2).length, 44);
});

test('车：直线走，不能越子', () => {
  const b = initBoard();
  assert.ok(legal(b, at(9, 0), at(8, 0), 1)); assert.ok(legal(b, at(9, 0), at(7, 0), 1));
  assert.ok(!legal(b, at(9, 0), at(5, 0), 1), '隔着兵'); assert.ok(!legal(b, at(9, 0), at(9, 1), 1), '吃自己的马');
});

test('马：走日，蹩马腿不能走', () => {
  const b = initBoard();
  assert.ok(legal(b, at(9, 1), at(7, 2), 1)); assert.ok(legal(b, at(9, 1), at(7, 0), 1));
  assert.ok(!legal(b, at(9, 1), at(8, 3), 1), '被相蹩住');
});

test('炮：平移不能越子；吃子必须隔一个', () => {
  const b = initBoard();
  assert.ok(legal(b, at(7, 1), at(7, 4), 1)); assert.ok(legal(b, at(7, 1), at(0, 1), 1), '隔着对方的炮吃马');
  assert.ok(!legal(b, at(7, 1), at(2, 1), 1), '直接吃炮，中间没有炮架');
  assert.ok(!legal(b, at(7, 1), at(1, 1), 1), '平移不能越过对方的炮');
});

test('相：走田、塞象眼不能走、不能过河', () => {
  const b = initBoard(); assert.ok(legal(b, at(9, 2), at(7, 4), 1)); assert.ok(legal(b, at(9, 2), at(7, 0), 1));
  const c = put({ B: [5, 2], K: [9, 4], k: [0, 3] }); assert.ok(!legal(c, at(5, 2), at(3, 4), 1), '过河'); assert.ok(legal(c, at(5, 2), at(7, 4), 1));
  c[at(6, 3)] = 'P'; assert.ok(!legal(c, at(5, 2), at(7, 4), 1), '象眼被塞');
});

test('仕和帅：只能在九宫里', () => {
  const b = initBoard(); assert.ok(legal(b, at(9, 3), at(8, 4), 1)); assert.ok(!legal(b, at(9, 3), at(8, 2), 1), '出九宫');
  assert.ok(legal(b, at(9, 4), at(8, 4), 1)); assert.ok(!legal(b, at(9, 4), at(8, 3), 1), '帅不能斜走');
});

test('兵：过河前只能往前，过河后可以横走，永远不能后退', () => {
  const b = initBoard(); assert.ok(legal(b, at(6, 0), at(5, 0), 1)); assert.ok(!legal(b, at(6, 0), at(6, 1), 1), '没过河不能横走'); assert.ok(!legal(b, at(6, 0), at(7, 0), 1));
  const c = put({ P: [4, 4], K: [9, 3], k: [0, 5] }); assert.ok(legal(c, at(4, 4), at(4, 3), 1)); assert.ok(legal(c, at(4, 4), at(3, 4), 1)); assert.ok(!legal(c, at(4, 4), at(5, 4), 1), '不能后退');
  const d = put({ p: [3, 0], K: [9, 3], k: [0, 5] }); assert.ok(legal(d, at(3, 0), at(4, 0), 2)); assert.ok(!legal(d, at(3, 0), at(3, 1), 2));
});

test('将帅不能照面：挡在中间的子不能走开；但可以飞将吃掉对方', () => {
  const b = put({ K: [9, 4], k: [0, 4], R: [5, 4] });
  assert.ok(!facing(b)); assert.ok(!legal(b, at(5, 4), at(5, 0), 1), '车走开就照面了'); assert.ok(legal(b, at(5, 4), at(3, 4), 1), '沿着这条线走可以');
  const c = put({ K: [9, 4], k: [0, 4] }); assert.ok(facing(c)); assert.ok(legal(c, at(9, 4), at(0, 4), 1), '飞将');
});

test('不能动对方的子；下标越界不合法', () => {
  const b = initBoard(); assert.ok(!legal(b, at(3, 0), at(4, 0), 1)); assert.ok(!legal(b, -1, 5, 1)); assert.ok(!legal(b, 0, 90, 2)); assert.ok(!legal(b, 1.5, 2, 1));
});

test('吃掉将就赢', () => {
  const b = put({ K: [9, 3], k: [0, 4], R: [5, 4] }); assert.equal(winnerOf(b), 0);
  assert.ok(legal(b, at(5, 4), at(0, 4), 1)); assert.equal(winnerOf(apply(b, at(5, 4), at(0, 4))), 1);
});

test('电脑：能吃将就吃将；有白吃的车就吃；走的一定是合法的一步', () => {
  const b = put({ K: [9, 3], k: [0, 4], r: [5, 3], P: [6, 0] }); assert.deepEqual(aiMove(b, 2, () => 0), [at(5, 3), at(9, 3)]);
  const c = put({ K: [9, 4], k: [0, 3], R: [5, 0], r: [5, 8] }); assert.deepEqual(aiMove(c, 1, () => 0), [at(5, 0), at(5, 8)]);
  const d = initBoard(); const m = aiMove(d, 2)!; assert.ok(legal(d, m[0], m[1], 2)); assert.equal(sideOf(d[m[0]]), 2);
});

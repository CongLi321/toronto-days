// 屋里谁挂名字牌：在这儿上班的全挂，其余只挂离自己最近的三位；正在聊的那位一直挂着；差不多远的时候牌子不来回跳。
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { KEEP_M, NEAR_TAGS, TAG_EVERY, sameTags, tagsFor, type Tagee } from './roomLabels';

const me = { x: 0, z: 0 };
/* 一屋子人：两位上班的站得远远的，六位客人从近到远排开（编号故意和远近对不上） */
const room: Tagee[] = [
  { i: 1500, x: -8, z: -3, staff: true }, { i: 1700, x: 8, z: -3, staff: true },
  { i: 40, x: 1, z: 0, staff: false }, { i: 7, x: 0, z: 2, staff: false }, { i: 99, x: 3, z: 0, staff: false },
  { i: 12, x: 0, z: -4, staff: false }, { i: 3, x: 5, z: 0, staff: false }, { i: 250, x: 6, z: 1, staff: false },
];

test('数字：最近三位、一秒三次、近出 0.8 米才换', () => {
  assert.equal(NEAR_TAGS, 3); assert.equal(TAG_EVERY, 0.3); assert.equal(KEEP_M, 0.8);
});

test('在这儿上班的全挂，客人只挂最近的三位；其余的人不挂', () => {
  const t = tagsFor(room, me);
  assert.deepEqual(t, [7, 40, 99, 1500, 1700], '两位上班的 + 最近的三位客人（1 米、2 米、3 米）');
  assert.equal(t.length, 2 + NEAR_TAGS, '一屋子八个人只挂五块牌');
  for (const far of [12, 3, 250]) assert.ok(!t.includes(far), `第 ${far} 位离得远，不挂`);
  /* 自己的小人走到屋子另一头：挂牌的换成那一头的三位，上班的照旧挂 */
  assert.deepEqual(tagsFor(room, { x: 5, z: 0 }), [3, 99, 250, 1500, 1700]);
});

test('人少的时候全挂；名额是 0 的时候只挂上班的；屋里没人就是空的', () => {
  assert.deepEqual(tagsFor(room.slice(0, 4), me), [7, 40, 1500, 1700]);
  assert.deepEqual(tagsFor(room, me, [], 0), [1500, 1700]);
  assert.deepEqual(tagsFor([], me), []);
  assert.deepEqual(tagsFor(room.filter((p) => !p.staff), me, [], 1), [40]);
});

test('正在聊的那位不管多远都挂着，占一个名额；聊的是上班的人就不占', () => {
  assert.deepEqual(tagsFor(room, me, [], NEAR_TAGS, 250), [7, 40, 250, 1500, 1700], '最远的 250 号在聊：挂上，最近的三位里第三近的 99 号让出来');
  assert.deepEqual(tagsFor(room, me, [], NEAR_TAGS, 1500), [7, 40, 99, 1500, 1700]);
  assert.deepEqual(tagsFor(room, me, [], NEAR_TAGS, 123456), [7, 40, 99, 1500, 1700], '聊的人不在这间屋里：不算');
});

test('差不多远的时候不换牌：新来的人要近出 0.8 米才挤得掉挂着牌的', () => {
  const two = (bx: number): Tagee[] => [{ i: 1, x: 2, z: 0, staff: false }, { i: 2, x: bx, z: 0, staff: false }];
  assert.deepEqual(tagsFor(two(1.5), me, [1], 1), [1], '2 号近了半米：不换');
  assert.deepEqual(tagsFor(two(1.1), me, [1], 1), [2], '2 号近了 0.9 米：换');
  assert.deepEqual(tagsFor(two(1.5), me, [], 1), [2], '上一次谁都没挂：就挑最近的');
  /* 2 号在 1 号身边来回踱步（1.6 米到 2.4 米之间），一秒看三次看一分钟：牌子一次都不跳 */
  let prev = tagsFor(two(2.4), me, [], 1), flips = 0;
  for (let k = 0; k < 200; k++) { const next = tagsFor(two(2 + 0.4 * Math.sin(k * 0.7)), me, prev, 1); if (!sameTags(next, prev)) flips++; prev = next; }
  assert.equal(flips, 0);
});

test('结果从小到大、不重复；位置坏了的人排到最后，不出错', () => {
  const t = tagsFor([...room, { i: 7, x: 0, z: 2, staff: false }], me);
  assert.deepEqual(t, [...new Set(t)].sort((a, b) => a - b));
  assert.deepEqual(tagsFor([{ i: 5, x: NaN, z: 0, staff: false }, { i: 6, x: 9, z: 9, staff: false }], me, [], 1), [6]);
  assert.ok(sameTags([1, 2], [1, 2]) && !sameTags([1, 2], [1]) && !sameTags([1, 3], [1, 2]) && sameTags([], []));
});

// 「人数没变就不换表」靠的就是这一个比较：比错了，要么地图上的人数不更新，要么每 12 秒照旧卡一下。
import test from 'node:test';
import assert from 'node:assert/strict';
import { sameCounts } from './sameCounts';

test('一样的两张表：是', () => {
  assert.equal(sameCounts({ map: 5, 'street:hqb': 3 }, { map: 5, 'street:hqb': 3 }), true);
  assert.equal(sameCounts({ map: 5, 'street:hqb': 3 }, { 'street:hqb': 3, map: 5 }), true, '键的先后顺序不算');
  const one = { map: 1 };
  assert.equal(sameCounts(one, one), true, '同一张表');
});

test('两张空表：是', () => {
  assert.equal(sameCounts({}, {}), true);
});

test('多一个键、少一个键：不是', () => {
  assert.equal(sameCounts({ map: 5, 'street:hqb': 3 }, { map: 5 }), false, '新来的那张少了一条街');
  assert.equal(sameCounts({ map: 5 }, { map: 5, 'street:hqb': 3 }), false, '新来的那张多了一条街');
  assert.equal(sameCounts({}, { map: 1 }), false);
  assert.equal(sameCounts({ map: 1 }, {}), false);
});

test('值不同：不是', () => {
  assert.equal(sameCounts({ map: 5 }, { map: 6 }), false);
  assert.equal(sameCounts({ map: 5, 'street:hqb': 3 }, { map: 5, 'street:hqb': 4 }), false, '只有最后一个键变了也要认出来');
});

test('键一样多但名字不同：不是', () => {
  assert.equal(sameCounts({ 'street:hqb': 2 }, { 'street:dongmen': 2 }), false);
  assert.equal(sameCounts({ a: 1, b: 2 }, { a: 1, c: 2 }), false);
});

test('表里本来没有的键不会被当成有（比如每个对象都带着的 toString）', () => {
  // 只比 a[k] 和 b[k] 的话，这一对会被当成一样：右边那张表没有 toString 这个键，可是每个对象身上都读得到同一个 toString
  const odd = { toString: Object.prototype.toString } as unknown as Record<string, number>;
  assert.equal(sameCounts(odd, { map: 1 }), false);
  assert.equal(sameCounts({ map: 1 }, odd), false);
  // 同理：左边有一个值是空的键，右边根本没有这个键
  assert.equal(sameCounts({ x: undefined } as unknown as Record<string, number>, { y: 1 }), false);
});

test('照 net.ts 里那一行的用法：数没变，留着的还是原来那张表', () => {
  // 大地图是按「是不是同一张表」决定重不重画的，所以这里比的是同一个对象，不是内容
  let kept: Record<string, number> = { map: 2, 'street:village': 1 };
  const first = kept;
  const take = (fresh: Record<string, number>) => { if (!sameCounts(fresh, kept)) kept = fresh; };
  take({ map: 2, 'street:village': 1 });
  assert.equal(kept, first, '12 秒后来了一样的数：不换');
  const changed = { map: 3, 'street:village': 1 };
  take(changed);
  assert.equal(kept, changed, '有人进了大地图：换成新的');
  take({ map: 3 });
  assert.deepEqual(kept, { map: 3 }, '老街区的人走光了，那一条从表里消失：也要换');
});

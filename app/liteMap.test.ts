// 省电模式大地图瘦身的纯算术（liteMap.ts）：车流按组隔一个留一个，每组留一半（向上取整），哪一组都不会被拿空，顺序不变。
import test from 'node:test';
import assert from 'node:assert/strict';
import { thinHalf, vehGroup } from './liteMap';

type V = { kind: 'car' | 'bus' | 'scooter'; run: string; dir: 1 | -1; off: number };
const byLetter = (s: string) => s[0];

test('每组留一半，向上取整；只有一个的组也留着', () => {
  /* 七组，各有 1 到 7 个，交错排在一起 */
  const list: string[] = [];
  for (let round = 0; round < 7; round++) for (const g of 'abcdefg') if ('abcdefg'.indexOf(g) >= round) list.push(g + round);
  const out = thinHalf(list, byLetter);
  for (const [i, g] of [...'abcdefg'].entries()) {
    const n = i + 1, kept = out.filter((x) => x[0] === g).length;
    assert.equal(kept, Math.ceil(n / 2), `组 ${g} 有 ${n} 个，应留 ${Math.ceil(n / 2)} 个`);
    assert.ok(kept >= 1, `组 ${g} 被拿空了`);
  }
  assert.equal(out.length, [1, 2, 3, 4, 5, 6, 7].reduce((s, n) => s + Math.ceil(n / 2), 0));
});

test('留下的是每组的第 1、3、5… 个，先后顺序和原来一样', () => {
  const list = ['a0', 'b0', 'a1', 'a2', 'b1', 'c0', 'a3', 'b2', 'a4'];
  assert.deepEqual(thinHalf(list, byLetter), ['a0', 'b0', 'a2', 'c0', 'b2', 'a4']);
  const out = thinHalf(list, byLetter), at = out.map((x) => list.indexOf(x));
  assert.deepEqual(at, [...at].sort((p, q) => p - q), '顺序被打乱了');
});

test('空列表还是空的；不改原来的列表', () => {
  assert.deepEqual(thinHalf([], byLetter), []);
  const list = Object.freeze(['a0', 'a1', 'a2']);
  assert.deepEqual(thinHalf(list, byLetter), ['a0', 'a2']);
  assert.deepEqual(list, ['a0', 'a1', 'a2']);
});

test('布鲁尔街上一去一回交错的车：按总序号隔一个拿会拿空一个方向，按组拿两个方向各留一半', () => {
  /* 和 CityExtras.tsx 里 VEH 的头 12 辆一个排法：每一轮先放一辆往东的，再放一辆往西的 */
  const ave: V[] = [];
  for (let i = 0; i < 6; i++) { ave.push({ kind: 'car', run: 'ave', dir: 1, off: i * 197 + (i % 2) * 46 }); ave.push({ kind: 'car', run: 'ave', dir: -1, off: i * 197 + 96 + (i % 3) * 20 }); }
  const byIndex = ave.filter((_, i) => i % 2 === 0);
  assert.equal(byIndex.filter((v) => v.dir === -1).length, 0, '按总序号隔一个拿，往西的车一辆不剩（这就是不能这样拿的原因）');
  const out = thinHalf(ave, vehGroup);
  assert.equal(out.filter((v) => v.dir === 1).length, 3);
  assert.equal(out.filter((v) => v.dir === -1).length, 3);
  /* 留下来的还是均匀地撒在路上：往东的是第 1、3、5 辆 */
  assert.deepEqual(out.filter((v) => v.dir === 1).map((v) => v.off), [0, 394, 788]);
});

test('照今天 VEH 的样子：38 辆车留 24 辆，每条路、每个方向都还有车，竖向路上只有一辆的全留着', () => {
  /* 2026-11-27: the 401 ('ring') is no longer in VEH — its traffic is instanced in MapHighways.tsx (highways.ts HWY_LANES, halved there in lite mode) */
  /* 只抄了分组用得到的三样（哪条路、往哪开、什么车）和条数，排法照 CityExtras.tsx */
  const veh: V[] = [];
  for (let i = 0; i < 6; i++) { veh.push({ kind: 'car', run: 'ave', dir: 1, off: i }); veh.push({ kind: 'car', run: 'ave', dir: -1, off: i }); }
  for (const dir of [1, -1] as const) { for (const o of [0, 600]) veh.push({ kind: 'bus', run: 'ave', dir, off: o }); for (const o of [130, 205, 420, 520, 800, 980]) veh.push({ kind: 'scooter', run: 'ave', dir, off: o }); }
  for (let i = 0; i < 5; i++) { veh.push({ kind: i % 2 ? 'scooter' : 'car', run: 'v' + i, dir: 1, off: i }); veh.push({ kind: 'car', run: 'v' + i, dir: -1, off: i }); }
  assert.equal(veh.length, 38);
  const out = thinHalf(veh, vehGroup);
  assert.equal(out.length, 24);
  for (const run of new Set(veh.map((v) => v.run))) for (const dir of [1, -1]) assert.ok(out.some((v) => v.run === run && v.dir === dir), `${run} 往 ${dir} 的车被拿空了`);
  assert.equal(out.filter((v) => v.run.startsWith('v')).length, 10);
  assert.equal(out.filter((v) => v.kind === 'bus').length, 2);
  assert.deepEqual(out.filter((v) => v.kind === 'scooter' && v.run === 'ave' && v.dir === 1).map((v) => v.off), [130, 420, 800]);
});

test('分组的键：路、方向、车种有一样不同就是不同的组', () => {
  const a = { run: 'v1', dir: 1, kind: 'car' };
  assert.equal(vehGroup(a), vehGroup({ ...a }));
  assert.notEqual(vehGroup(a), vehGroup({ ...a, dir: -1 }));
  assert.notEqual(vehGroup(a), vehGroup({ ...a, kind: 'scooter' }));
  assert.notEqual(vehGroup(a), vehGroup({ ...a, run: 'v11' }));
  assert.notEqual(vehGroup({ run: 'v1', dir: 1, kind: '1car' }), vehGroup({ run: 'v11', dir: 1, kind: 'car' }));
});

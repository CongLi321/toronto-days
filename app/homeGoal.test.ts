// 买房计划的算术（homeGoal.ts）：盯哪一套、首付多少、攒到哪了、什么时候算“够了”、里程碑怎么数、挣得更快的路怎么挑。
import test from 'node:test';
import assert from 'node:assert/strict';
import { DOWN_RATE, HOMES, JOBS, homePrice } from './data';
import { BUYABLE, MILESTONES, betterJobs, goalHome, goalView, milestoneLine, milestoneSms, newMilestone, shiftPay, shiftsLeft } from './homeGoal';

const w = (over: Partial<Parameters<typeof goalView>[0]> = {}) => ({ money: 0, bank: 0, gjj: 0, owns: [] as string[], loan: 0, owed: 0, goal: null as string | null, ...over });

test('能买的房从便宜到贵排；床位和政府廉租房不在里面', () => {
  assert.ok(BUYABLE.length >= 4); assert.ok(!BUYABLE.includes('bunk')); assert.ok(!BUYABLE.includes('gongzu'));
  for (let i = 1; i < BUYABLE.length; i++) assert.ok(homePrice(BUYABLE[i]) >= homePrice(BUYABLE[i - 1]));
  for (const id of BUYABLE) assert.ok(HOMES[id] && homePrice(id) > 0);
});

test('盯哪一套：没选就盯还没买的里面最便宜的；选过听选的；选的那套买下了就自动换下一套', () => {
  assert.equal(goalHome(w()), BUYABLE[0]);
  assert.equal(goalHome(w({ goal: BUYABLE[2] })), BUYABLE[2]);
  assert.equal(goalHome(w({ goal: BUYABLE[2], owns: [BUYABLE[2]] })), BUYABLE[0]);
  assert.equal(goalHome(w({ owns: [BUYABLE[0]] })), BUYABLE[1]);
  assert.equal(goalHome(w({ goal: 'bunk' })), BUYABLE[0], '不卖的房不能当目标');
  assert.equal(goalHome(w({ goal: '__proto__' })), BUYABLE[0]);
  assert.equal(goalHome(w({ owns: [...BUYABLE] })), null); assert.equal(goalView(w({ owns: [...BUYABLE] })), null);
});

test('首付是房价的三成；进度只看账上真的有的钱（现金 + 存款 + RRSP），封顶 100', () => {
  const id = BUYABLE[0], down = Math.round(homePrice(id) * DOWN_RATE);
  const v = goalView(w({ money: 1000, bank: 500, gjj: 300 }))!;
  assert.equal(v.id, id); assert.equal(v.down, down); assert.equal(v.saved, 1800); assert.equal(v.left, down - 1800); assert.equal(v.pct, Math.floor((1800 / down) * 100));
  assert.equal(v.ready, false); assert.equal(v.blocked, '');
  const full = goalView(w({ money: down * 3 }))!; assert.equal(full.pct, 100); assert.equal(full.left, 0); assert.equal(full.ready, true);
  assert.equal(goalView(w({ money: -500 }))!.saved, 0, '欠着钱的时候进度是 0，不是负数');
});

test('钱够了也不一定能签：有房贷、有欠款、钱还在存款里，都要先处理（和 buyHome 的规矩一样）', () => {
  const down = Math.round(homePrice(BUYABLE[0]) * DOWN_RATE);
  assert.match(goalView(w({ money: down, loan: 100 }))!.blocked, /mortgage/); assert.equal(goalView(w({ money: down, loan: 100 }))!.ready, false);
  assert.match(goalView(w({ money: down, owed: 50 }))!.blocked, /owe/);
  assert.match(goalView(w({ bank: down }))!.blocked, /Withdraw/);
  /* RRSP可以直接付首付：现金加RRSP够了就行 */
  assert.equal(goalView(w({ money: down - 400, gjj: 400 }))!.ready, true);
});

test('里程碑：只庆祝新跨过的、最高的那一个；没跨过就是 0', () => {
  assert.deepEqual([...MILESTONES], [10, 25, 50, 75, 100]);
  assert.equal(newMilestone(34, 0), 25); assert.equal(newMilestone(34, 25), 0); assert.equal(newMilestone(9, 0), 0);
  assert.equal(newMilestone(100, 25), 100); assert.equal(newMilestone(100, 100), 0); assert.equal(newMilestone(60, 75), 0);
  for (const m of MILESTONES) { const line = milestoneLine(m, 'Sheppard Basement Room'); assert.ok(line.includes('Sheppard Basement Room') && line.length > 12); }
  assert.equal(new Set(MILESTONES.map((m) => milestoneLine(m, 'x'))).size, MILESTONES.length, '每个里程碑说的话不一样');
  assert.equal(milestoneSms(10, 'x'), ''); assert.equal(milestoneSms(75, 'x').length > 0, true); assert.ok(milestoneSms(25, 'x') && milestoneSms(50, 'x') && milestoneSms(100, 'x'));
});

test('还要上多少个班：按基础工资算；没工作、或者已经够了是 0', () => {
  assert.equal(shiftPay('daily'), JOBS.daily.wage * 4); assert.equal(shiftPay(null), 0); assert.equal(shiftPay('__proto__'), 0);
  assert.equal(shiftsLeft(1000, 'daily'), Math.ceil(1000 / (JOBS.daily.wage * 4))); assert.equal(shiftsLeft(0, 'daily'), 0); assert.equal(shiftsLeft(1000, null), 0);
});

test('挣得更快的路：先说现在就能去的里面最高的，再说差一点就够得着的；不会推荐工资不比现在高的', () => {
  const all = betterJobs(null, () => true); assert.equal(all.length, 1);
  assert.equal(JOBS[all[0]].wage, Math.max(...Object.values(JOBS).map((j) => j.wage)), '什么都能干的时候，只说工资最高的那个');
  const none = betterJobs('daily', () => false); assert.equal(none.length, 3);
  for (const id of none) assert.ok(JOBS[id].wage > JOBS.daily.wage);
  assert.ok(JOBS[none[0]].wage <= JOBS[none[1]].wage && JOBS[none[1]].wage <= JOBS[none[2]].wage);
  const mixed = betterJobs('daily', (id) => id === 'line' || id === 'waiter'); assert.equal(mixed[0], 'line', 'the assembly line offers the higher available rate');
  for (const id of mixed.slice(1)) assert.ok(JOBS[id].wage > JOBS.line.wage);
  const top = Object.keys(JOBS).sort((a, b) => JOBS[b].wage - JOBS[a].wage)[0]; assert.deepEqual(betterJobs(top, () => true), []);
});

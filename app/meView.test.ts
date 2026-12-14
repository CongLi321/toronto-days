// “我的资料”的算术（meView.ts）：心情的来源拆出来要和 moodOf 一分不差；梦想进度和达成条件一个口径；大事记只写真的发生过的事。
import test from 'node:test';
import assert from 'node:assert/strict';
import { CARS, DREAMS, HOMES, NEEDS, type Need } from './data';
import { ME_TABS } from './meUi';
import { dreamView, feelings, moments, moodFrom, needsAvg, NEED_LIST } from './meView';
import { dayOf, get, moodOf, resetGame, set } from './store';

let seed = 20261127; const rnd = () => (seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff;
const pick = <T,>(a: readonly T[]): T => a[Math.floor(rnd() * a.length)];

test('心情的来源：六项的平均加上列出来的每一条，正好等于游戏算的心情（随机试四百种情况）', () => {
  resetGame(); set({ created: true });
  const homes = Object.keys(HOMES), cars = [null, ...Object.keys(CARS)], sick = [null, null, 'heat', 'cold', 'stomach'] as const;
  for (let n = 0; n < 400; n++) {
    const needs = Object.fromEntries(NEED_LIST.map((k) => [k, Math.round(rnd() * 100)])) as Record<Need, number>;
    set({ ...needs, money: pick([0, 20, 49, 50, 800, 30000]), bank: pick([0, 500, 25000]), owed: pick([0, 0, 300]), home: pick(homes), car: pick(cars), sick: pick(sick),
      furn: Array.from({ length: Math.floor(rnd() * 14) }, (_, i) => ({ id: i + 1, t: 'chair', x: 0, z: 0, r: 0 })),
      pet: rnd() < 0.4 ? { kind: 'cat', name: 'Coal', fed: dayOf(get().mins) - pick([0, 1, 2, 5]), played: 0, love: Math.round(rnd() * 100) } : null });
    const s = get(), day = dayOf(s.mins);
    assert.ok(Math.abs(moodFrom(s, day) - moodOf(s)) < 1e-9, `第 ${n} 种：拆出来是 ${moodFrom(s, day)}，游戏算的是 ${moodOf(s)}`);
    for (const f of feelings(s, day)) { assert.ok(f.v !== 0 && Number.isFinite(f.v), f.name); assert.ok(f.icon && f.name && f.line.length >= 4); }
  }
  assert.equal(NEED_LIST.length, Object.keys(NEEDS).length);
  resetGame();
});

test('心情的来源：该有的才有——没欠钱不写欠钱，哪一项见底就写哪一项', () => {
  resetGame(); set({ created: true, money: 1000, bank: 0, owed: 0, car: null, pet: null, sick: null, home: 'qinghu', furn: [], hunger: 80, energy: 80, fun: 80, social: 80, hygiene: 80, bladder: 80 });
  assert.deepEqual(feelings(get(), 0), [], '雪柏单间舒适度是 0，什么都不欠、什么都不缺：没有加减');
  assert.equal(needsAvg(get()), 80);
  set({ hunger: 5, owed: 100 }); const f = feelings(get(), 0).map((x) => x.name); assert.ok(f.includes('In debt') && f.includes('Starving')); assert.equal(f.length, 2);
  set({ money: 10 }); assert.ok(feelings(get(), 0).some((x) => x.name === 'Short on cash' && x.v === -8));
  resetGame();
});

test('梦想走到哪了：每个梦想都算得出进度，在 0 到 100 之间；达成了就是 100；不认原型链上的名字', () => {
  const base = { dreamDone: false, owns: [] as string[], job: null as string | null, xp: 0, skills: { fit: 0, talk: 0, code: 0, cook: 0, biz: 0 }, furn: [] as never[], hukou: false };
  for (const id of Object.keys(DREAMS)) { const v = dreamView({ ...base, dream: id }, 0, 0, 0)!; assert.ok(v && v.pct === 0 && !v.done && v.now.length > 2, id); assert.equal(v.name, DREAMS[id].name); }
  assert.equal(dreamView({ ...base, dream: 'house' }, 50000, 0, 0)!.pct, 50); assert.equal(dreamView({ ...base, dream: 'house', owns: ['qinghu'] }, 0, 0, 0)!.pct, 100);
  assert.equal(dreamView({ ...base, dream: 'friends' }, 0, 3, 0)!.pct, 60); assert.equal(dreamView({ ...base, dream: 'friends' }, 0, 9, 0)!.pct, 100);
  assert.equal(dreamView({ ...base, dream: 'hukou' }, 0, 0, 50)!.pct, 50); assert.equal(dreamView({ ...base, dream: 'hukou', hukou: true }, 0, 0, 0)!.pct, 100);
  assert.equal(dreamView({ ...base, dream: 'coder', job: 'dev' }, 0, 0, 0)!.pct, 100);
  const half = dreamView({ ...base, dream: 'coder', xp: 30, skills: { ...base.skills, code: 5 } }, 0, 0, 0)!; assert.equal(half.pct, 50, '经验够一半、技术够了：按差得多的那一头算');
  assert.equal(dreamView({ ...base, dream: 'cozy', dreamDone: true }, 0, 0, 0)!.pct, 100);
  assert.equal(dreamView({ ...base, dream: '__proto__' }, 0, 0, 0), null); assert.equal(dreamView({ ...base, dream: 'nope' }, 0, 0, 0), null);
});

test('大事记：刚来的人只有“来多伦多第 1 天”一条；发生过的事才写，一件不编', () => {
  const none = { friends: 0, partner: '', married: false, company: false };
  const fresh = { mins: 0, job: null, xp: 0, owns: [], car: null, pet: null, hukou: false, permit: false, dreamsDone: [], ach: [], edu: 0, loan: 0, stamps: [] };
  assert.deepEqual(moments(fresh, none), [{ icon: '🧳', text: 'Day 1 in Toronto' }]);
  const rich = moments({ ...fresh, mins: 1440 * 30, job: 'dev', xp: 80, owns: ['qinghu'], car: 'bmw', pet: { kind: 'cat', name: 'Coal', fed: 0, played: 0, love: 1 }, hukou: true, permit: true, dreamsDone: ['house'], ach: ['a', 'b'], edu: 2, stamps: ['x', 'y', 'z'] },
    { friends: 4, partner: 'Xiao Pan', married: true, company: true }).map((m) => m.text);
  for (const must of ['Day 31 in Toronto', `Bought "${HOMES.qinghu.name}"`, 'Paid off the mortgage', 'Got PR status', 'Got a US visa', 'Started my own company', 'Married Xiao Pan', 'Made 4 friends', 'Dream achieved: ' + DREAMS.house.name, 'Earned 2 achievements', 'Checked in at 3 places']) assert.ok(rich.includes(must), '少了：' + must);
  assert.ok(rich.some((t) => t.includes(CARS.bmw.name)) && rich.some((t) => t.includes('Coal')));
  assert.ok(!moments({ ...fresh, owns: ['qinghu'], loan: 500 }, none).some((m) => /paid off/i.test(m.text)), '房贷没还完不写“还清了”');
  assert.ok(!moments({ ...fresh, owns: ['__nope__'], car: '__proto__', dreamsDone: ['constructor'] }, none).some((m) => /undefined/.test(m.text)));
});

test('单子有六页：资料、状态、目标、技能、人际、职业', () => {
  assert.deepEqual(ME_TABS.map((t) => t[1]), ['Profile', 'Needs', 'Goals', 'Skills', 'People', 'Career']); assert.equal(new Set(ME_TABS.map((t) => t[0])).size, 6);
});

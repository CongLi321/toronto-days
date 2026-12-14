// 21 张新成就卡（achNew.ts）和称号表（achTitles.ts）的测试。运行：npx tsx --test app/achNew.test.ts
// 这里不靠 store.ts 已经接好：每个存档都自己补上 tally，新卡直接从 newCards() 拿。接进存档以后的事在 achStore.test.ts。
import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { ACHIEVEMENTS, createCharacter, get, resetGame, worthOf, type State } from './store';
import { BIZ, CARS, DISTRICTS, DREAMS, FOODS, FURN, JOBS, PLACE_DEFS, SHIFTS_PER_MONTH, STARTER, TITLES } from './data';
import { BUYABLE } from './homeGoal';
import { NB_PERK_AT, NEIGHBORS } from './neighbors';
import { TALLY0, TALLY_CAP, TALLY_KEY_LEN, type Tally } from './tally';
import { ACH_TITLES, achTitle } from './achTitles';
import { DOOR_GOALS, doorsOf, eatenOf, fishOf, newCards, shiftsOf } from './achNew';
import { CATCHES } from './fishing';

/** 新卡的张数和称号的个数：今晚的 21 张、26 个，加上钓鱼的两张（开竿送鱼缸，钓鱼佬给称号）。以后再加卡只改这两个数和下面那两张表 */
const NEW_N = 23, TITLE_N = 27;
/** 老的成就表有多少张：它们排在 ACHIEVEMENTS 的最前面，新卡接在后面 */
const OLD_N = 34;
const OLD = ACHIEVEMENTS.slice(0, OLD_N);

type S = State & { tally: Tally };
const realRandom = Math.random;
beforeEach(() => { resetGame(); Math.random = () => 0.9; createCharacter({ name: '测试', look: 0, traits: [], dream: 'house', start: 'baishizhou' }); Math.random = realRandom; });
/** 现在这个新角色的存档，补上空的累计数，再盖上要试的那几样 */
const st = (p: Partial<S> = {}): S => ({ ...get(), tally: TALLY0(), ...p });
/** 累计数是 n 的存档 */
const withN = (n: Record<string, number>, p: Partial<S> = {}): S => st({ ...p, tally: { n, at: {}, wear: '' } });
const CARDS = newCards({ worthOf });
const ok = (id: string, s: State): boolean => { const c = CARDS.find((x) => x.id === id); if (!c) throw new Error(`没有 ${id} 这张卡`); return c.ok(s, 0, {}); };
/** n 个不同的键，每个记 1 次 */
const kinds = (head: string, n: number): Record<string, number> => Object.fromEntries(Array.from({ length: n }, (_, i) => [head + i, 1]));
const REAL_FOODS = Object.keys(FOODS).filter((id) => id !== 'med');
const ate = (n: number, more: Record<string, number> = {}): Record<string, number> => ({ ...Object.fromEntries(REAL_FOODS.slice(0, n).map((id) => ['eat:' + id, 1])), ...more });

/** 新卡：id、图标、名字、玩家看到的条件、奖励（称号的字，或者 gift: 加家具的编号）。字照规格的表抄（钓鱼的两张照「给隔壁专题的三句话」），改一个字这里就叫 */
const WANT: [string, string, string, string, string][] = [
  ['wage1', '💵', 'First Paycheque', 'Finish your first shift', 'Working Stiff'],
  ['shift30', '🔩', 'Thirty Shifts', 'Work 30 shifts in total', 'Shift Veteran'],
  ['shift100', '🐂', 'A Hundred Shifts', 'Work 100 shifts in total', 'Workhorse'],
  ['topjob', '🎖️', 'Top of the Ladder', 'Land a top-tier job (base pay from $130.00/hr)', 'Top-Paid Worker'],
  ['million', '💎', 'Millionaire', 'Reach a net worth of $1,000,000', 'Millionaire'],
  ['biz6', '🏪', 'Six Businesses', 'Get all six businesses up and running', 'Big Boss'],
  ['plot', '🏡', 'My House on the Map', 'Buy a home on the city map', 'House Owner'],
  ['homes5', '🏘️', 'Five Homes', 'All five homes you can buy are in your name', 'Toronto Landlord'],
  ['quota', '🟢', 'Green Plates', 'Register a car at the dealership', 'Registered Driver'],
  ['topcar', '🏎️', 'Top-Trim Ride', 'Drive the priciest car at the dealership', 'ON Big Shot'],
  ['nb12', '🏮', 'Twelve Neighbours', 'Get to know all twelve neighbours well', 'Friend of the Block'],
  ['door10', '🚪', 'Every Open Door', 'Visit 10 different shops and venues', 'gift:plant'],
  /* 2026-11-27 "the sixty places": the door goals are DOOR_GOALS = 10 / 20 / 36 (were 10 / 40 / 100); the ids stay for old saves */
  ['door40', '🗝️', 'Street Explorer', 'Visit 20 different shops and venues', 'Street Wanderer'],
  ['door100', '🗺️', 'No Door Unopened', 'Visit 36 different shops and venues', 'Walking Map'],
  ['albumall', '📮', 'Stamp Book Complete', 'Collect every stamp in the check-in stamp book', 'Check-in Champ'],
  ['eat10', '🍜', 'Peckish', 'Try 10 different foods and drinks', 'Big Eater'],
  ['eat30', '🥢', 'Taste of Toronto', 'Try 30 different foods and drinks', 'gift:teatable'],
  ['starter', '🎒', 'Finding Your Feet', 'Finish all twenty starter tasks', 'gift:moneytree'],
  ['clear7', '✅', 'Done for the Day', 'Clear all three daily tasks on 7 days in total (any days count)', 'Reliable'],
  ['dream1', '🌠', 'First Dream', 'Achieve your first dream', 'Dream Chaser'],
  ['dream6', '🏆', 'Six Dreams', 'Achieve all six dreams', 'Made It'],
  ['fish1', '🎣', 'First Cast', 'Catch your first fish', 'gift:fishtank'],
  ['fish20', '🐟', 'Fishing Nut', 'Catch 20 fish in total', 'Fishing Nut'],
];
/** 老的 34 张里顺手配上称号的 8 张 */
const OLD_TITLES: Record<string, string> = { rich: '$100K Club', home: 'Homeowner', landlord: 'Rent Collector', debtfree: 'Debt-Free', iron: 'Steady Job', nb6: 'Familiar Face', team: 'Team Lead', hukou: 'New Torontonian' };

test(`${NEW_N} 张卡的 id、图标、名字、条件、奖励，和规格的表一字不差；钓鱼的两张接在最后`, () => {
  assert.equal(WANT.length, NEW_N); assert.equal(CARDS.length, NEW_N);
  assert.deepEqual(CARDS.map((c) => [c.id, c.icon, c.name, c.desc, c.gift ? 'gift:' + c.gift : achTitle(c.id)]), WANT);
  assert.deepEqual(CARDS.slice(-2).map((c) => c.id), ['fish1', 'fish20'], '后加的卡接在最后：老存档里已经拿到的卡排第几张不变');
});

test('id 不重复、合规矩，和老的 34 张不撞', () => {
  const ids = CARDS.map((c) => c.id), old = OLD.map((a) => a.id);
  assert.equal(new Set(ids).size, NEW_N); assert.equal(OLD.length, OLD_N); assert.ok(OLD.every((a) => a.reward > 0), '排在前面的 34 张是老卡（都有奖金）');
  for (const id of ids) { assert.match(id, /^[a-z0-9]{2,12}$/); assert.ok(!old.includes(id), `${id} 和老卡重名`); }
  for (const id of old) assert.match(id, /^[a-z0-9]{2,12}$/, `老卡 ${id} 的 id 不合规矩：拿到的日期会记不上，称号也戴不了`);
  assert.notEqual(newCards({ worthOf }), newCards({ worthOf }), '每次调用给一份新的');
});

test('新卡一分钱不发；每张要么送一件家具、要么给一个称号，正好一样', () => {
  for (const c of CARDS) { assert.equal(c.reward, 0, `${c.id} 不该有奖金`); assert.equal(!!c.gift !== !!achTitle(c.id), true, `${c.id} 应该正好有一样奖励`); }
  assert.equal(CARDS.reduce((a, c) => a + c.reward, 0), 0); assert.equal(OLD.reduce((a, c) => a + c.reward, 0), 15370, '老的 34 张奖金一分不动');
  assert.equal(CARDS.filter((c) => c.gift).length, 4); assert.equal(CARDS.filter((c) => achTitle(c.id)).length, 19);
});

test('送的摆设都是店里有的家具：单件不超过 $450，加起来不超过 $1,000（今晚的三件 $515，加上开竿的鱼缸 $935）', () => {
  const gifts = CARDS.filter((c) => c.gift).map((c) => c.gift as string);
  for (const g of gifts) { assert.ok(FURN[g], `${g} 不在家具表里`); assert.ok(FURN[g].price <= 450, `${g} 太贵`); }
  const sum = gifts.reduce((a, g) => a + FURN[g].price, 0); assert.ok(sum <= 1000); assert.equal(sum, 935); assert.equal(FURN.fishtank.price, 420);
  assert.deepEqual(Object.fromEntries(CARDS.filter((c) => c.gift).map((c) => [c.id, c.gift])), { door10: 'plant', eat30: 'teatable', starter: 'moneytree', fish1: 'fishtank' });
});

test(`新角色（白手起家）手里放 $12,000：${NEW_N} 张全是假；不传对象、存档里没有累计数也不抛错`, () => {
  assert.equal(get().origin, 'poor');
  const s = st({ money: 12000 });
  for (const c of CARDS) { assert.equal(c.ok(s, 0, {}), false, `${c.id} 不该对新角色成立`); assert.equal(c.ok(s, 0, null as never), false, c.id); assert.equal(c.ok(s, 99, { partner: true, married: true }), false, `${c.id} 不该看好友和对象`); }
  /* 这一版以前的存档对象、别的测试里手搭的存档：根本没有 tally 这个字段 */
  const old = { ...get(), money: 12000 } as unknown as Record<string, unknown>; delete old.tally;
  for (const c of CARDS) assert.equal(c.ok(old as unknown as State, 0, {}), false, `${c.id} 碰到没有累计数的存档`);
  assert.equal(shiftsOf(old as unknown as State), 0); assert.equal(doorsOf(old as unknown as State), 0); assert.equal(eatenOf(old as unknown as State), 0); assert.equal(fishOf(old as unknown as State), 0);
  assert.equal(doorsOf({ ...st(), tally: 'x' } as unknown as State), 0, '累计数坏了也只当是空的');
});

test('上班的三张：累计数、现在这份工的班数、交过CPP的班，三个里取最大的', () => {
  assert.equal(shiftsOf(st()), 0); assert.equal(ok('wage1', st()), false);
  assert.equal(ok('wage1', withN({ shift: 1 })), true); assert.equal(ok('wage1', st({ jobShifts: 1 })), true); assert.equal(ok('wage1', st({ shebaoWork: 1 })), true);
  assert.equal(ok('shift30', withN({ shift: 29 })), false); assert.equal(ok('shift30', withN({ shift: 30 })), true);
  assert.equal(ok('shift30', st({ jobShifts: 29 })), false); assert.equal(ok('shift30', st({ jobShifts: 30 })), true, '老存档：现在这份工已经上了 30 个班');
  assert.equal(SHIFTS_PER_MONTH, 6); assert.equal(ok('shift30', st({ shebao: 5 })), true, '老存档：交了 5 个月CPP就是 30 个班'); assert.equal(ok('shift30', st({ shebao: 4, shebaoWork: 5 })), false);
  assert.equal(ok('shift100', withN({ shift: 99 })), false); assert.equal(ok('shift100', withN({ shift: 100 })), true); assert.equal(ok('shift100', st({ shebao: 16, shebaoWork: 4 })), true);
  assert.equal(shiftsOf(withN({ shift: 12 }, { jobShifts: 7, shebao: 1, shebaoWork: 2 })), 12); assert.equal(shiftsOf(withN({ shift: 3 }, { jobShifts: 7, shebao: 1, shebaoWork: 2 })), 8); assert.equal(shiftsOf(withN({ shift: 3 }, { jobShifts: 9, shebao: 1 })), 9);
});

test('做到顶：只认最顶上那一档的工作，一个班底薪正好从 $520 起', () => {
  const top = Object.keys(JOBS).filter((id) => JOBS[id].tier === 'Top');
  assert.ok(top.length >= 1); assert.equal(Math.min(...top.map((id) => JOBS[id].wage * 4)), 520, '卡上写的“$520 起”要和职业表对得上');
  assert.equal(Math.min(...top.map((id) => JOBS[id].wage)), 130, 'the card says "from $130.00/hr": it has to match the job table');
  for (const id of Object.keys(JOBS)) assert.equal(ok('topjob', st({ job: id })), top.includes(id), `${id}(${JOBS[id].name})`);
  assert.equal(ok('topjob', st({ job: 'boss' })), true); assert.equal(ok('topjob', st({ job: 'dev' })), false, '程序员是高层，不是顶层'); assert.equal(ok('topjob', st({ job: 'pm' })), false);
  assert.equal(ok('topjob', st({ job: null })), false); assert.equal(ok('topjob', st({ job: 'constructor' })), false); assert.equal(ok('topjob', st({ job: '没有这份工' })), false);
});

test('百万身家：用的是传进来的身家算法，差一块钱都不算', () => {
  const rest = worthOf(st({ money: 0 }));
  assert.equal(ok('million', st({ money: 999999 - rest })), false); assert.equal(ok('million', st({ money: 1000000 - rest })), true);
  const fake = (w: number) => newCards({ worthOf: () => w }).find((c) => c.id === 'million')!.ok(st(), 0, {});
  assert.equal(fake(999999), false); assert.equal(fake(1000000), true);
});

test('六门生意、小楼、五套房、指标、顶配车', () => {
  const biz = Object.keys(BIZ), all = Object.fromEntries(biz.map((id) => [id, 1]));
  assert.equal(ok('biz6', st({ biz: Object.fromEntries(biz.slice(0, 5).map((id) => [id, 1])) })), false, '5 门不算'); assert.equal(ok('biz6', st({ biz: all })), true); assert.equal(ok('biz6', st({ biz: { ...all, [biz[0]]: 0 } })), false);
  assert.equal(ok('plot', st({ plots: [] })), false); assert.equal(ok('plot', st({ plots: [{ key: '1,2', paid: 90000 }] })), true);
  assert.equal(ok('homes5', st({ owns: BUYABLE.slice(0, 4) })), false, '4 套不算'); assert.equal(ok('homes5', st({ owns: [...BUYABLE] })), true); assert.equal(ok('homes5', st({ owns: [...BUYABLE.slice(1), 'gongzu'] })), false);
  assert.equal(ok('quota', st({ quota: false })), false); assert.ok(ok('quota', st({ car: 'mini', quota: false }))); assert.equal(ok('quota', st({ quota: true })), true);
  assert.equal(ok('topcar', st({ car: null })), false); assert.equal(ok('topcar', st({ car: 'bmw' })), false, '第二贵的不算'); assert.equal(ok('topcar', st({ car: 'lux' })), true);
});

test('十二位街坊：十二位都处熟才算', () => {
  const ids = Object.keys(NEIGHBORS), nb = (n: number) => Object.fromEntries(ids.slice(0, n).map((id) => [id, { v: NB_PERK_AT, talk: -1, gift: -1 }]));
  assert.equal(ok('nb12', st({ nb: nb(11) })), false, '11 位不算'); assert.equal(ok('nb12', st({ nb: nb(12) })), true);
  assert.equal(ok('nb12', st({ nb: { ...nb(12), [ids[3]]: { v: NB_PERK_AT - 1, talk: -1, gift: -1 } } })), false, '有一位只差一点也不算');
});

test('进门的三张：同一扇门进多少次都只算一次', () => {
  assert.equal(doorsOf(withN({ 'in:village:store': 10 })), 1); assert.equal(ok('door10', withN({ 'in:village:store': 10 })), false, '同一扇门进 10 次不算');
  assert.equal(ok('door10', withN(kinds('in:village:p', 9))), false); assert.equal(ok('door10', withN(kinds('in:village:p', 10))), true);
  assert.equal(doorsOf(withN({ 'in:village:store': 1, 'in:hqb:store': 1 })), 2, '两个片区的同一种店是两家');
  assert.deepEqual([...DOOR_GOALS], [10, 20, 36]);
  assert.equal(ok('door40', withN(kinds('in:hqb:p', 19))), false); assert.equal(ok('door40', withN(kinds('in:hqb:p', 20))), true);
  assert.equal(ok('door100', withN(kinds('in:cbd:p', 35))), false); assert.equal(ok('door100', withN(kinds('in:cbd:p', 36))), true);
  assert.equal(doorsOf(withN({ ...kinds('eat:f', 30), shift: 50, 'in:village:store': 0 })), 0, '吃的、上班的数、记成 0 的门都不算进门');
});

test('吃喝的两张：只认食物表里有的，感冒药不算', () => {
  assert.equal(eatenOf(withN(ate(9))), 9); assert.equal(ok('eat10', withN(ate(9))), false);
  assert.equal(ok('eat10', withN(ate(9, { 'eat:med': 3 }))), false, '9 种加感冒药不算'); assert.equal(ok('eat10', withN(ate(9, { 'eat:不存在的东西': 1 }))), false, '9 种加一个表里没有的不算'); assert.equal(ok('eat10', withN(ate(9, { 'eat:constructor': 1 }))), false);
  assert.equal(ok('eat10', withN(ate(10))), true); assert.equal(ok('eat10', withN({ 'eat:rice': 10 })), false, '同一样吃 10 次不算');
  assert.equal(ok('eat30', withN(ate(29, { 'eat:med': 1 }))), false); assert.equal(ok('eat30', withN(ate(30))), true);
});

test('集邮册、新手任务、今日任务、梦想', () => {
  assert.equal(ok('albumall', st({ stampSets: [] })), false); assert.equal(ok('albumall', st({ stampSets: ['hqb', 'village'] })), false); assert.equal(ok('albumall', st({ stampSets: ['hqb', 'all'] })), true);
  assert.equal(ok('starter', st({ starter: { step: 19, ready: true } })), false, '第 20 步做完了还没领也不算'); assert.equal(ok('starter', st({ starter: { step: 20, ready: false } })), true);
  assert.equal(ok('clear7', withN({ clear: 6 })), false); assert.equal(ok('clear7', withN({ clear: 7 })), true); assert.equal(ok('clear7', withN({ shift: 99 })), false);
  const dreams = Object.keys(DREAMS);
  assert.equal(ok('dream1', st({ dreamsDone: [] })), false); assert.equal(ok('dream1', st({ dreamsDone: ['cozy'] })), true);
  assert.equal(ok('dream6', st({ dreamsDone: dreams.slice(0, 5) })), false, '5 个不算'); assert.equal(ok('dream6', st({ dreamsDone: dreams })), true);
});

test('钓鱼的两张：只数钓上岸的鱼（累计数 fish），杂物、每种鱼各自的数都不另算', () => {
  assert.equal(fishOf(st()), 0); assert.equal(ok('fish1', st()), false); assert.equal(ok('fish20', st()), false);
  assert.equal(ok('fish1', withN({ fish: 1 })), true); assert.equal(ok('fish20', withN({ fish: 1 })), false);
  assert.equal(ok('fish20', withN({ fish: 19 })), false, '19 条不算'); assert.equal(ok('fish20', withN({ fish: 20 })), true);
  assert.equal(ok('fish1', withN({ trash: 30 })), false, '钓上来的旧拖鞋、塑料袋不算鱼');
  /* 面板每上岸一条记两笔：总数 fish 和这一种的 fish:<编号>。卡只看总数，同一条鱼不会算两次 */
  assert.equal(fishOf(withN({ fish: 7, 'fish:palm': 3, 'fish:jin': 4, trash: 9 })), 7);
  assert.equal(ok('fish20', withN({ fish: 19, 'fish:palm': 19, trash: 5 })), false);
  assert.equal(fishOf(withN({ fish: 0 })), 0); assert.equal(ok('fish1', withN({ fish: 0 })), false, '记成 0 的不算');
});

test('卡上的数和游戏里的表对得上，每张卡都够得着', () => {
  const priciest = Object.keys(CARS).reduce((a, b) => (CARS[b].price > CARS[a].price ? b : a));
  assert.equal(priciest, 'lux', '最贵的车'); assert.equal(BUYABLE.length, 5); assert.equal(Object.keys(BIZ).length, 6); assert.equal(Object.keys(NEIGHBORS).length, 12);
  assert.equal(STARTER.length, 20); assert.equal(Object.keys(DREAMS).length, 6); assert.ok(FOODS.med, '感冒药还在食物表里'); assert.ok(REAL_FOODS.length >= 30);
  assert.ok(Object.keys(JOBS).some((id) => JOBS[id].wage * 4 >= 520), '至少有一份工一个班底薪到 $520');
  assert.ok(PLACE_DEFS.fishing, '钓台是进得去的场所'); assert.ok(CATCHES.filter((c) => c.len).length >= 1, '钓得上来的除了杂物还有鱼'); assert.ok(TALLY_CAP.fish >= CATCHES.length, '每种鱼各自的数都记得下');
});

test('存档那一头要记的键都记得下：不超过 40 个字符，吃的种类不超过上限', () => {
  for (const d of Object.keys(DISTRICTS)) for (const p of Object.keys(PLACE_DEFS)) assert.ok(('in:' + d + ':' + p).length <= TALLY_KEY_LEN, `in:${d}:${p} 太长，这扇门会记不上`);
  for (const id of Object.keys(FOODS)) assert.ok(('eat:' + id).length <= TALLY_KEY_LEN, `eat:${id} 太长`);
  assert.ok(Object.keys(FOODS).length <= TALLY_CAP.eat, '食物比上限多了：后吃到的会记不上，把 TALLY_CAP.eat 调大'); assert.ok(TALLY_CAP.in >= 100, '门的上限要够“进过 100 家”那张卡');
});

test(`称号表：${TITLE_N} 个，字和规格一样；不超过 5 个字、互不重复、不和经验称号重名；每个称号都对着一张真的卡`, () => {
  const want: Record<string, string> = { ...Object.fromEntries(WANT.filter((w) => !w[4].startsWith('gift:')).map((w) => [w[0], w[4]])), ...OLD_TITLES };
  assert.deepEqual({ ...ACH_TITLES }, want); assert.equal(Object.keys(ACH_TITLES).length, TITLE_N);
  const names = Object.values(ACH_TITLES), xp = TITLES.map((t) => t[1]);
  assert.equal(new Set(names).size, TITLE_N, '称号互不重复');
  for (const n of names) { assert.ok([...n].length >= 3 && [...n].length <= 20 && n.split(' ').length <= 4, `"${n}" is not a short title (3-20 characters, at most 4 words)`); assert.ok(!xp.includes(n), `"${n}」和经验称号重名`); }
  const real = [...OLD.map((a) => a.id), ...CARDS.map((c) => c.id)];
  for (const id of Object.keys(ACH_TITLES)) { assert.ok(real.includes(id), `称号表里的 ${id} 不是一张卡`); assert.equal(achTitle(id), ACH_TITLES[id]); }
  for (const id of Object.keys(OLD_TITLES)) assert.ok(OLD.some((a) => a.id === id), `${id} 应该是一张老卡`);
});

test('achTitle：别人发来的怪 id 一律查不到', () => {
  assert.equal(Object.getPrototypeOf(ACH_TITLES), null, '称号表没有原型');
  for (const id of ['constructor', '__proto__', 'toString', 'HOMES5', 'Homes5', ' homes5', 'homes5 ', '', 'a', 'thirteenchars', 'gold', 'door10', 'Toronto Landlord']) assert.equal(achTitle(id), '', `id = ${id}`);
  for (const id of [12, null, undefined, {}, [], ['homes5'], true] as never[]) assert.equal(achTitle(id), '');
  assert.equal(achTitle('homes5'), 'Toronto Landlord'); assert.equal(achTitle('wage1'), 'Working Stiff'); assert.equal(achTitle('hukou'), 'New Torontonian'); assert.equal(achTitle('fish20'), 'Fishing Nut'); assert.equal(achTitle('fish1'), '', '开竿送的是鱼缸，不给称号');
});

test('新卡的名字、条件、称号里没有分享、签到、连续这类字眼', () => {
  const banned = ['分享', '转发', 'Daily check-in', '连续', '邀请', '点赞', '登录'];
  const texts = [...CARDS.flatMap((c) => [c.name, c.desc]), ...Object.values(ACH_TITLES)];
  for (const t of texts) for (const w of banned) assert.ok(!t.includes(w), `"${t}」里有「${w}"`);
});

test(`文件的规矩：称号表零 import；新卡的文件只引 store.ts 的类型；stats.mjs 按行首的写法数得出 ${NEW_N} 张`, () => {
  const titles = readFileSync(join(import.meta.dirname, 'achTitles.ts'), 'utf8'), cards = readFileSync(join(import.meta.dirname, 'achNew.ts'), 'utf8');
  assert.equal(/^\s*import\s/m.test(titles), false, 'achTitles.ts 不能有 import');
  const fromStore = cards.split('\n').filter((l) => /from '\.\/store'/.test(l));
  assert.equal(fromStore.length, 1); assert.match(fromStore[0], /^import type /, 'achNew.ts 只能引 store.ts 的类型，不然两个文件互相引');
  assert.equal((cards.match(/\{ id: '/g) || []).length, NEW_N, 'tools/stats.mjs 是这样数张数的');
});

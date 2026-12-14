// 第二批职业、收租、定期存款、个税、兴趣班的测试。运行：npm test
import { workCalendar } from './workdayFixture';
import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { advance, buyHome, canTake, createCharacter, doAct, finishShift, get, openFixed, payLoan, resetGame, set, takeJob, work, worthOf } from './store';
import { ACTS, FIXED_DAYS, FIXED_MAX, FIXED_MIN, FIXED_RATE, GJJ_RATE, HOMES, JOBS, LET_RATE, PLACE_DEFS, SHEBAO_RATE, TAX_FREE, TAX_RATE } from './data';

const realRandom = Math.random;
beforeEach(() => { resetGame(); Math.random = () => 0.9; createCharacter({ name: '测试', look: 0, traits: [], dream: 'house', start: 'baishizhou' }); Math.random = realRandom; });
const fed = () => set({ hunger: 95, energy: 95, fun: 30, social: 30, hygiene: 30, bladder: 95, sick: null, event: { day: 0, id: null } });
const days = (n: number) => { for (let i = 0; i < n * 4; i++) { fed(); advance(360, { rest: true }); } };
const maxed = () => set({ xp: 999, skills: { fit: 10, talk: 10, code: 10, cook: 10, biz: 10 } });

test('每个招聘点列的职位都存在；每个职业至少有一个地方或者手机直聘能找到', () => {
  for (const p of Object.values(PLACE_DEFS)) for (const id of p.jobs || []) assert.ok(JOBS[id], `${p.name} 列了不存在的职位 ${id}`);
  for (const p of Object.values(PLACE_DEFS)) for (const id of p.acts || []) assert.ok(ACTS[id], `${p.name} 列了不存在的活动 ${id}`);
  assert.ok(Object.keys(JOBS).length >= 26);
});

test('学历门槛：没读到要求的学历不能入职，读到了可以', () => {
  maxed(); assert.match(canTake('nurse') || '', /College diploma/); assert.match(canTake('analyst') || '', /Bachelor's degree/);
  set({ edu: 1 }); assert.equal(canTake('nurse'), null); assert.match(canTake('teacher') || '', /Bachelor's degree/);
  set({ edu: 2 }); assert.equal(canTake('teacher'), null); assert.equal(canTake('analyst'), null);
  takeJob('analyst'); assert.equal(get().job, 'analyst');
});

test('车和电动车门槛：网约车司机要有车，快递员要有电鸡', () => {
  maxed(); assert.match(canTake('driver') || '', /a car/); assert.match(canTake('courier') || '', /a motorcycle/);
  set({ car: 'mini', ebike: 2 }); assert.equal(canTake('driver'), null); assert.equal(canTake('courier'), null);
});

test('个税：应发超过起征点的部分交一成；没超过不交；零工不交', t => {
  const nextDay = workCalendar(t);
  const pays = () => get().ledger.filter((l) => l.note.startsWith('Wages'));
  maxed(); set({ edu: 2 }); takeJob('analyst'); fed(); work(); finishShift(null);
  const gross = Math.round(JOBS.analyst.wage * 4 * (1 + 0.08 * 2)); assert.ok(gross > TAX_FREE); // 本科学历工资 +16%
  const tax = Math.round((gross - TAX_FREE) * TAX_RATE);
  assert.equal(pays()[0].amt, gross - Math.round(gross * SHEBAO_RATE) - Math.round(gross * GJJ_RATE) - tax);
  assert.ok(get().sms.some((m) => m.text.includes('income tax')));
  nextDay(); takeJob('tea'); fed(); work(); finishShift(null); const g2 = Math.round(JOBS.tea.wage * 4 * (1 + 0.08 * 2)); assert.ok(g2 < TAX_FREE);
  assert.equal(pays()[0].amt, g2 - Math.round(g2 * SHEBAO_RATE) - Math.round(g2 * GJJ_RATE));
});

test('收租：名下没在住的房子每周收一次租；自己住的那套不收', () => {
  set({ money: 900000 }); buyHome('qinghu'); payLoan(); buyHome('baishizhou'); payLoan();
  assert.equal(get().home, 'baishizhou'); assert.deepEqual(get().owns, ['qinghu', 'baishizhou']);
  days(8);
  const rents = get().ledger.filter((l) => l.note.startsWith('Rental income'));
  assert.equal(rents.length, 1); assert.equal(rents[0].amt, Math.round(HOMES.qinghu.rent * LET_RATE)); assert.match(rents[0].note, /Sheppard/);
});

test('定期存款：从活期划出、到期连本带息回到活期；金额和笔数有限制；算进身家', () => {
  set({ money: 0, bank: 50000, rent: 0 }); const w0 = worthOf(); /* 不交房租：现在房租会自动从存款里扣，会搅乱这里的账 */
  openFixed(FIXED_MIN - 1); assert.equal(get().fixed.length, 0);
  openFixed(60000); assert.equal(get().fixed.length, 0, '活期不够');
  openFixed(NaN); openFixed(Infinity); assert.equal(get().fixed.length, 0);
  openFixed(10000); assert.equal(get().bank, 40000); assert.equal(get().fixed.length, 1); assert.equal(worthOf(), w0, '存定期不改变身家');
  days(FIXED_DAYS - 2); assert.equal(get().fixed.length, 1, '没到期取不出来');
  days(3); assert.equal(get().fixed.length, 0);
  assert.ok(get().bank >= 40000 + Math.round(10000 * (1 + FIXED_RATE)), '本息回到活期（活期自己也有一点利息）');
  assert.ok(get().sms.some((m) => m.text.includes('term deposit has matured')));
  set({ bank: 999999 }); for (let i = 0; i < FIXED_MAX + 2; i++) openFixed(FIXED_MIN); assert.equal(get().fixed.length, FIXED_MAX);
});

test('兴趣班：交学费、涨对应的技能', () => {
  set({ money: 1000, energy: 90 }); const s0 = { ...get().skills };
  doAct('c_yue'); doAct('c_code'); doAct('c_cook'); doAct('c_biz');
  const s = get().skills; assert.ok(s.talk > s0.talk && s.code > s0.code && s.cook > s0.cook && s.biz > s0.biz);
  assert.equal(get().money, 1000 - ACTS.c_yue.cost - ACTS.c_code.cost - ACTS.c_cook.cost - ACTS.c_biz.cost);
  assert.ok((PLACE_DEFS.school.acts || []).includes('c_yue'));
});

test('成就：达成时发一次奖并记下来；没达成的不发；好友数由外面传进来', async () => {
  const { ACHIEVEMENTS, checkAchievements } = await import('./store');
  assert.equal(new Set(ACHIEVEMENTS.map((a) => a.id)).size, ACHIEVEMENTS.length, '成就 id 不能重复');
  assert.deepEqual(checkAchievements(0), [], '新角色什么成就都没有');
  set({ money: 12000 }); const m = get().money;
  assert.deepEqual(checkAchievements(0), ['gold']); assert.equal(get().money, m + ACHIEVEMENTS.find((a) => a.id === 'gold')!.reward);
  assert.deepEqual(checkAchievements(0), [], '同一个成就不会发第二次');
  assert.ok(checkAchievements(5).includes('friends'));
  set({ hukou: true, edu: 2, shebao: 12, permit: true, ebike: 2 });
  const got = checkAchievements(5); for (const id of ['hukou', 'degree', 'iron', 'permit', 'ebike']) assert.ok(got.includes(id), id);
  assert.ok(get().ledger.some((l) => l.note === 'Achievement: New Torontonian'));
});

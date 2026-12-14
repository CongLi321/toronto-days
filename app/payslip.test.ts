// 工资条、RRSP、升职的测试。运行：npm test
import { workCalendar } from './workdayFixture';
import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { buyHome, createCharacter, finishShift, get, quitJob, resetGame, set, takeJob, withdrawGjj, work, worthOf } from './store';
import { DOWN_RATE, GJJ_RATE, JOBS, PROMOTE_AT, SHEBAO_RATE, homePrice } from './data';

const realRandom = Math.random;
beforeEach(() => { resetGame(); Math.random = () => 0.9; createCharacter({ name: '测试', look: 0, traits: [], dream: 'house', start: 'baishizhou' }); Math.random = realRandom; });
const rested = () => set({ energy: 95, hunger: 95, fun: 30, social: 30, hygiene: 30, bladder: 95, sick: null, event: { day: 0, id: null } });
const shift = () => { rested(); work(); finishShift(null); };
const wages = () => get().ledger.filter((l) => l.note.startsWith('Wages'));

test('零工没有工资条：多少就是多少，RRSP不涨', () => {
  takeJob('flyer'); shift();
  assert.equal(wages()[0].amt, JOBS.flyer.wage * 4); assert.equal(get().gjj, 0);
});

test('正规工作：扣CPP和RRSP，RRSP账户进两份（自己 + 公司）', () => {
  takeJob('tea'); shift();
  const gross = JOBS.tea.wage * 4, sb = Math.round(gross * SHEBAO_RATE), gj = Math.round(gross * GJJ_RATE);
  assert.equal(wages()[0].amt, gross - sb - gj); assert.equal(get().gjj, gj * 2);
  assert.ok(get().sms.some((m) => m.text.includes('Pay stub')));
});

test('升职：上够班数升一级，工资多一成；换工作、辞职后级别清零', t => {
  const nextDay = workCalendar(t);
  takeJob('tea'); for (let i = 0; i < PROMOTE_AT[0]; i++) { nextDay(); shift(); }
  assert.equal(get().jobLv, 1); assert.ok(get().sms.some((m) => m.from === 'The boss'));
  nextDay(); shift(); const gross = Math.round(JOBS.tea.wage * 4 * 1.1);
  assert.equal(wages()[0].amt, gross - Math.round(gross * SHEBAO_RATE) - Math.round(gross * GJJ_RATE));
  takeJob('flyer'); assert.equal(get().jobLv, 0); assert.equal(get().jobShifts, 0);
  takeJob('tea'); set({ jobLv: 2 }); quitJob(); assert.equal(get().jobLv, 0);
});

test('最高升到主管，不会再往上', t => {
  const nextDay = workCalendar(t);
  takeJob('tea'); for (let i = 0; i < PROMOTE_AT[1] + 3; i++) { nextDay(); shift(); }
  assert.equal(get().jobLv, 2);
});

test('租房提取：最多提一周房租，7 天一次；住自己的房不能提', () => {
  set({ gjj: 5000, money: 0 }); const rent = get().rent;
  withdrawGjj(); assert.equal(get().money, rent); assert.equal(get().gjj, 5000 - rent);
  withdrawGjj(); assert.equal(get().money, rent, '7 天内不能再提');
  set({ rent: 0, gjjDay: -99 }); withdrawGjj(); assert.equal(get().money, rent);
  set({ rent: 500, gjj: 0 }); withdrawGjj(); assert.equal(get().money, rent);
});

test('买房：首付先用RRSP，不够的再掏现金；RRSP算进身家', () => {
  const price = homePrice('qinghu'), down = Math.round(price * DOWN_RATE);
  set({ gjj: 3000, money: down - 3000 }); assert.equal(worthOf(), down);
  buyHome('qinghu'); assert.deepEqual(get().owns, ['qinghu']); assert.equal(get().gjj, 0); assert.equal(get().money, 0);
  resetGame(); createCharacter({ name: '测试', look: 0, traits: [], dream: 'house', start: 'baishizhou' });
  set({ gjj: down + 500, money: 0 }); buyHome('qinghu'); assert.deepEqual(get().owns, ['qinghu']); assert.equal(get().gjj, 500);
});

test('骑手跑单：上班不答题而是上街跑单；取餐 + 送达算一单；按单数结算，封顶 1.8 倍，零单只有底薪', async (t) => {
  const nextDay = workCalendar(t);
  const { buyEbike, go, rideHit, rideTarget, finishRide } = await import('./store'); const { RIDE_PAR, RIDE_MAX_X } = await import('./data');
  const net = (gross: number) => gross - Math.round(gross * SHEBAO_RATE) - Math.round(gross * GJJ_RATE);
  set({ money: 5000, xp: 50, skills: { ...get().skills, fit: 3 }, stamps: ['d:village', 'd:hqb'] }); buyEbike(); takeJob('rider'); assert.equal(get().job, 'rider');
  const one = () => { rideTarget(1, 1); rideHit(); rideTarget(2, 2); rideHit(); };
  // 正常发挥：送满 RIDE_PAR 单拿一整班的工资
  rested(); go('street', 'village'); work(); assert.ok(get().ride, '应该开始跑单'); assert.equal(get().shift, null, '骑手不答题');
  rideHit(); assert.equal(get().ride!.n, 0, '还没定目标点时碰不到');
  rideTarget(1, 1); rideHit(); assert.equal(get().ride!.kind, 'drop'); assert.equal(get().ride!.n, 0, '只取了餐不算一单');
  rideTarget(2, 2); rideHit(); assert.equal(get().ride!.n, 1);
  for (let i = 1; i < RIDE_PAR; i++) one();
  const startedAt = get().mins; set({ride:{...get().ride!,end:performance.now()}}); finishRide(); assert.equal(get().ride, null); assert.equal(get().mins, startedAt + 240);
  assert.equal(wages()[0].amt, net(JOBS.rider.wage * 4));
  // 超额：封顶
  nextDay(); rested(); work(); for (let i = 0; i < 40; i++) one(); set({ride:{...get().ride!,end:performance.now()}}); finishRide();
  assert.equal(wages()[0].amt, net(Math.round(JOBS.rider.wage * 4 * RIDE_MAX_X)));
  // 一单没送
  nextDay(); rested(); work(); set({ride:{...get().ride!,end:performance.now()}}); finishRide(); assert.equal(wages()[0].amt, net(Math.round(JOBS.rider.wage * 4 * 0.35)));
  // 跑到一半离开这条街：就地收工
  nextDay(); rested(); work(); one(); const before = wages().length; set({ride:{...get().ride!,end:performance.now()}}); go('map'); assert.equal(get().ride, null); assert.equal(wages().length, before + 1);
  // 不是骑手时这些函数什么都不做
  takeJob('flyer'); nextDay(); rested(); work(); assert.equal(get().ride, null); assert.ok(get().shift);
});

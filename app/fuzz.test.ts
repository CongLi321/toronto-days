// 随机压力测试：用固定的随机种子乱点几千次所有玩法函数，每一步都检查状态没有坏掉。运行：npm test
import { workCalendar } from './workdayFixture';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as S from './store';
import { ACTS, BIZ, CARS, DISTRICTS, FLOORS, FOODS, FURN, HOMES, JOBS, PETS, PLACE_DEFS, WALLS } from './data';
import { STOCKS } from './stocks';
import { STAMPS } from './album';

const NEEDS = ['hunger', 'energy', 'fun', 'social', 'hygiene', 'bladder'] as const;
const NUMS = ['mins', 'money', 'bank', 'mood', 'xp', 'rent', 'rentDay', 'owed', 'heat', 'ebike', 'edu', 'study', 'shebao', 'shebaoWork', 'loan', 'loanPay', 'gjj', 'jobLv', 'jobShifts'] as const;

/** 检查状态：数字都是有限的，需求在 0–100，不会出现负的存款、负的贷款之类 */
function check(step: number, what: string) {
  const s = S.get(); const at = `第 ${step} 步（${what}）之后`;
  for (const k of NUMS) assert.ok(Number.isFinite(s[k]), `${at} ${k} 不是有限数字：${s[k]}`);
  for (const k of NEEDS) assert.ok(s[k] >= 0 && s[k] <= 100, `${at} ${k} 越界：${s[k]}`);
  assert.ok(s.mood >= 0 && s.mood <= 100, `${at} 心情越界：${s.mood}`);
  for (const f of s.fixed) assert.ok(f.amt > 0 && Number.isFinite(f.amt) && Number.isInteger(f.due), `${at} 定期存款不对：${JSON.stringify(f)}`);
  assert.ok(s.fixed.length <= 5, `${at} 定期笔数超了`);
  for (const k of ['bank', 'owed', 'loan', 'loanPay', 'gjj', 'xp', 'shebao', 'study'] as const) assert.ok(s[k] >= 0, `${at} ${k} 变成负数：${s[k]}`);
  assert.ok(s.money > -1, `${at} 现金变成负数：${s.money} 最近流水：${JSON.stringify(s.ledger.slice(0, 5))}`);
  for (const v of Object.values(s.skills)) assert.ok(v >= 0 && v <= 10, `${at} 技能越界：${v}`);
  for (const [id, h] of Object.entries(s.stocks)) assert.ok(h.n > 0 && h.n % 100 === 0 && h.cost >= 0, `${at} 持仓不对：${id} ${JSON.stringify(h)}`);
  for (const [t, n] of Object.entries(s.owned)) assert.ok(n >= 0 && Number.isInteger(n), `${at} 家具库存不对：${t} ${n}`);
  assert.ok(Number.isInteger(s.gold) && s.gold >= 0 && s.gold <= 999, `${at} 金豆数不对：${s.gold}`); assert.ok(Object.keys(s.tally.n).length <= 440 && Object.values(s.tally.n).every((v) => Number.isInteger(v) && v >= 0) && s.tally.wear.length <= 12, `${at} 累计数不对：${Object.keys(s.tally.n).length} 个键，戴着「${s.tally.wear}"`);
  assert.ok(HOMES[s.home], `${at} 住在一个不存在的地方：${s.home}`);
  assert.ok(DISTRICTS[s.district], `${at} 人在一个不存在的片区：${s.district}`);
  if (s.job) assert.ok(JOBS[s.job], `${at} 工作不存在：${s.job}`);
  if (s.car) assert.ok(CARS[s.car], `${at} 车不存在：${s.car}`);
  assert.ok(s.edu >= 0 && s.edu <= 2 && s.jobLv >= 0 && s.jobLv <= 2, `${at} 学历或职级越界`);
  assert.ok(Number.isFinite(S.worthOf()) && Number.isFinite(S.moodOf(s)), `${at} 身家或心情算不出来`);
  assert.ok(s.ledger.length <= 200 && s.sms.length <= 200, `${at} 流水或短信无限增长：${s.ledger.length} / ${s.sms.length}`);
}

/** 跑的过程中到过的最高职级（升了职又换工作的话，最后的状态里看不出来） */
let peakLv = 0;
function run(seed: number, steps: number, nextDay: () => void) {
  let x = seed; const rnd = () => (x = (x * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff;
  const pick = <T,>(a: readonly T[]): T => a[Math.floor(rnd() * a.length)];
  const keys = <T extends object>(o: T) => Object.keys(o) as (keyof T & string)[];
  const real = Math.random; Math.random = rnd;
  try {
    S.resetGame(); S.createCharacter({ name: '乱点的人', look: Math.floor(rnd() * 20000), traits: ['hustle', 'foodie'], dream: pick(['house', 'hukou', 'coder']), start: pick(['bunk', 'qinghu', 'baishizhou']) });
    check(0, '建角色');
    const acts: [string, () => void][] = [
      ['advance', () => S.advance(Math.floor(rnd() * 600), { rest: rnd() < 0.3 })],
      ['eat', () => S.eat(pick(keys(FOODS)))], ['order', () => S.order(pick(keys(FOODS)))],
      ['sleep', () => S.sleep()], ['homeDo', () => S.homeDo(pick(['shower', 'toilet', 'tv', 'cook', 'study'] as const))],
      ['doAct', () => S.doAct(pick(keys(ACTS)))], ['publicToilet', () => S.publicToilet()],
      ['takeJob', () => { if (rnd() < 0.25) S.takeJob(pick(keys(JOBS))); }],
      ['吃饱睡好连上几个班', () => { for (let n = 0; n < 4; n++) { nextDay(); S.set({ energy: 90, hunger: 90, sick: null }); S.work(); S.finishShift(null); } }], ['quitJob', () => { if (rnd() < 0.2) S.quitJob(); }],
      ['work', () => { S.work(); S.finishShift(rnd() < 0.5 ? Math.floor(rnd() * 3) : null); }],
      ['finishShift 没上班', () => S.finishShift(1)],
      ['travel', () => S.travel(pick(keys(DISTRICTS)))], ['go', () => S.go(pick(['map', 'street', 'room'] as const), pick(keys(DISTRICTS)))],
      ['enterPlace', () => S.enterPlace(pick(keys(PLACE_DEFS)))], ['stamp', () => S.stamp(pick(keys(STAMPS)))],
      ['crossBorder', () => S.crossBorder(pick(['hk', 'back'] as const))], ['getPermit', () => S.getPermit()],
      ['buyFurn', () => S.buyFurn(pick(keys(FURN)))], ['placeFurn', () => { const o = keys(S.get().owned).filter((t) => S.get().owned[t] > 0); if (o.length) S.placeFurn(pick(o), (rnd() - 0.5) * 10, (rnd() - 0.5) * 8); }],
      ['rotate/store', () => { const f = S.get().furn; if (f.length) { const id = pick(f).id; if (rnd() < 0.5) S.rotateFurn(id); else S.storeFurn(id); } }],
      ['activateFurn', () => S.activateFurn(pick(keys(FURN)))], ['setSkin', () => (rnd() < 0.5 ? S.setSkin('wall', pick(keys(WALLS))) : S.setSkin('floor', pick(keys(FLOORS))))],
      ['buyGold', () => S.buyGold(pick([1, 1, 2, 5, 0, -1, 1.5]))], ['sellGold', () => S.sellGold(pick([1, 1, 3, 0, -2, 1e9]))],
      ['deposit', () => S.deposit(Math.floor(rnd() * 3000) - 100)], ['withdraw', () => S.withdraw(Math.floor(rnd() * 3000) - 100)],
      ['moveHome', () => S.moveHome(pick(keys(HOMES)))], ['buyHome', () => S.buyHome(pick(keys(HOMES)))], ['payLoan', () => S.payLoan()], ['payOwed', () => S.payOwed()],
      ['withdrawGjj', () => S.withdrawGjj()], ['attendClass', () => S.attendClass()], ['applyHukou', () => S.applyHukou()],
      ['buyCar', () => S.buyCar(pick(keys(CARS)))], ['sellCar', () => { if (rnd() < 0.3) S.sellCar(); }],
      ['buyEbike', () => S.buyEbike()], ['plateEbike', () => S.plateEbike()], ['buyBiz', () => S.buyBiz(pick(keys(BIZ)))],
      ['adoptPet', () => S.adoptPet(pick(keys(PETS)))], ['feedPet', () => S.feedPet()], ['playPet', () => S.playPet()], ['rehomePet', () => { if (rnd() < 0.1) S.rehomePet(); }],
      ['buyStock', () => S.buyStock(pick(keys(STOCKS)), 1 + Math.floor(rnd() * 3))], ['sellStock', () => S.sellStock(pick(keys(STOCKS)), 1 + Math.floor(rnd() * 3))],
      ['跑腿', () => { if (rnd() < 0.5) S.offerErrand(); else if (rnd() < 0.2) S.dropErrand(); }], ['动作', () => S.emote(pick([3, 4, 5] as const))],
      ['跑单', () => { const r = rnd(); if (r < 0.4) { S.rideTarget(rnd() * 10, rnd() * 4); S.rideHit(); } else if (r < 0.6) S.finishRide(); }],
      ['定期', () => S.openFixed(Math.floor(rnd() * 20000) - 500)],
      ['Achievements', () => S.checkAchievements(Math.floor(rnd() * 8))],
      ['天赋', () => S.learnPerk(['thrift', 'tough', 'raise', 'quick', 'trade', 'green', 'x'][Math.floor(rnd() * 7)])],
      ['种菜', () => S.plant(Math.floor(rnd() * 6) - 1, ['cong', 'baicai', 'lajiao', 'tomato', 'x'][Math.floor(rnd() * 5)])],
      ['Harvest', () => S.harvest(Math.floor(rnd() * 6) - 1)],
      ['开公司', () => S.openCo(rnd() < 0.5 ? '6ix Tech' : '')],
      ['Hire', () => (rnd() < 0.7 ? S.hire() : S.fire())],
      ['Neighbours', () => { const id = ['chen', 'shu', 'li', 'mei', 'qiang', 'zhou', 'x'][Math.floor(rnd() * 7)]; if (rnd() < 0.5) S.talkNeighbor(id); else S.giftNeighbor(id, ['tea', 'rice', 'cake', 'x'][Math.floor(rnd() * 4)]); }],
      ['Taxi', () => S.taxi((['village', 'hqb', 'tech', 'cbd', 'oct', 'hk'] as const)[Math.floor(rnd() * 6)])],
      ['干法', () => S.setStyle((['slack', 'normal', 'grind'] as const)[Math.floor(rnd() * 3)])],
      ['保险', () => S.buyInsurance()],
      ['借钱', () => (rnd() < 0.6 ? S.borrow([500, 1000, 3000, 5000, 7][Math.floor(rnd() * 5)]) : S.repayDebt())],
      ['checkin', () => S.checkin()], ['claimBonus', () => S.claimBonus()], ['claimStarter', () => S.claimStarter()], ['claimMission', () => { const d = S.get().daily; if (d.ids.length) S.claimMission(pick(d.ids)); }],
      ['getSick', () => { if (rnd() < 0.2) S.getSick(pick(['heat', 'cold', 'stomach'] as const)); }], ['checkDream', () => S.checkDream(Math.floor(rnd() * 8))],
      ['catchUp', () => S.catchUp(rnd() * 3600 * 1000)], ['存档读档', () => { const j = S.exportSave(); assert.ok(S.importSave(j)); }],
      ['给一笔钱', () => { if (rnd() < 0.15) S.pay(Math.floor(rnd() * 200000), '压力测试发钱'); }],
      ['乱传参数', () => { S.eat('不存在'); S.takeJob('不存在'); S.doAct('不存在'); S.buyFurn('不存在'); S.moveHome('不存在'); S.buyHome('不存在'); S.buyCar('不存在'); S.buyStock('不存在', 1); S.sellStock('不存在', 1); S.buyBiz('不存在'); S.activateFurn('不存在'); S.deposit(NaN); S.withdraw(Infinity); S.buyStock('pckj', -1); S.buyStock('pckj', 0); S.stamp('不存在'); }],
    ];
    for (let i = 1; i <= steps; i++) { const [name, fn] = pick(acts); fn(); check(i, name); peakLv = Math.max(peakLv, S.get().jobLv); }
  } finally { Math.random = real; }
}

for (const seed of [1, 7, 42, 2025, 31337]) test(`乱点 2500 步，状态始终合法（种子 ${seed})`, t => run(seed, 2500, workCalendar(t)));

test('乱点能走到深层状态（不是全程没钱空转）', t => {
  const nextDay = workCalendar(t);
  const seen = { day: 0, owns: 0, car: 0, hukou: 0, pet: 0, stocks: 0, edu: 0, jobLv: 0, permit: 0, loanPaid: 0, stamps: 0, sick: 0 };
  for (const seed of [1, 7, 42, 2025, 31337]) {
    run(seed, 2500, nextDay); const s = S.get();
    seen.day = Math.max(seen.day, Math.floor(s.mins / 1440)); seen.owns += s.owns.length ? 1 : 0; seen.car += s.car ? 1 : 0; seen.hukou += s.hukou ? 1 : 0; seen.pet += s.pet ? 1 : 0;
    seen.stocks += Object.keys(s.stocks).length ? 1 : 0; seen.edu = Math.max(seen.edu, s.edu); seen.jobLv = Math.max(seen.jobLv, s.jobLv); seen.permit += s.permit ? 1 : 0; seen.stamps = Math.max(seen.stamps, s.stamps.length);
  }
  console.log('深层状态覆盖：', JSON.stringify(seen));
  assert.ok(seen.day > 30, '应该过了一个多月'); assert.ok(peakLv > 0, '至少有一局升过职'); assert.ok(seen.owns > 0, '至少有一局买了房'); assert.ok(seen.car > 0, '至少有一局买了车');
  assert.ok(seen.edu === 2, '至少有一局读到本科'); assert.ok(seen.permit > 0, '至少有一局办了签证'); assert.ok(seen.stamps > 20, '盖了不少章');
});

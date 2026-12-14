// 游戏内核的自动化测试。运行：npm test
import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import {
  advance, buyFurn, checkin, claimMission, claimStarter, createCharacter, dayOf, deposit, doAct, eat, finishShift, get, homeDo, mark, moodOf, moveHome, order,
  placeFurn, resetGame, set, storeFurn, takeJob, withdraw, work, canTake,
} from './store';
import { FOODS, FURN, HOMES, JOBS, MISSIONS, QUIZ, STARTER } from './data';

const realRandom = Math.random;
/** 建一个“白手起家”的角色（把出身抽签固定下来） */
function newGame(traits: string[] = [], start = 'baishizhou') {
  resetGame(); Math.random = () => 0.9;
  createCharacter({ name: '测试', look: 0, traits, dream: 'house', start });
  Math.random = realRandom;
}
beforeEach(() => newGame());

test('新档：没建角色前是初始状态', () => {
  resetGame();
  assert.equal(get().created, false); assert.equal(get().money, 1100); assert.equal(get().job, null);
});

test('建角色：落脚点决定现金、住处和房租；出身抽签', () => {
  newGame([], 'bunk');
  assert.equal(get().money, 3000); assert.equal(get().home, 'bunk'); assert.equal(get().rent, HOMES.bunk.rent); assert.equal(get().origin, 'poor');
  resetGame(); Math.random = () => 0.05; createCharacter({ name: '富', look: 0, traits: [], dream: 'house', start: 'bunk' }); Math.random = realRandom;
  assert.equal(get().origin, 'rich'); assert.equal(get().money, 16000); assert.equal(get().home, 'shangsha');
  /* 其余几种剧本的抽签和开局，见 origins.test.ts */
});

test('时间流逝：六项需求按各自速度下降', () => {
  set({ hunger: 80, energy: 80, fun: 80, social: 80, hygiene: 80, bladder: 80 });
  advance(60);
  assert.ok(Math.abs(get().hunger - 74.5) < 0.01, `饱腹 ${get().hunger}`);
  assert.ok(Math.abs(get().energy - 76) < 0.01); assert.ok(Math.abs(get().bladder - 73) < 0.01);
  assert.equal(get().mins % 1440, (8 * 60 + 20 + 60) % 1440);
});

test('吃饭：扣钱、加饱腹、记流水', () => {
  set({ hunger: 20 }); const before = get().money;
  eat('rice');
  assert.equal(get().money, before - FOODS.rice.price);
  assert.ok(get().hunger > 60); assert.equal(get().ledger[0].note, FOODS.rice.name); assert.equal(get().ledger[0].amt, -FOODS.rice.price);
});

test('钱不够时吃不了', () => {
  set({ money: 5, hunger: 20 }); eat('rice');
  assert.equal(get().money, 5); assert.equal(get().hunger, 20);
});

test('性格“吃货”：同一份饭更顶饱', () => {
  set({ hunger: 10 }); eat('changfen'); const plain = get().hunger;
  newGame(['foodie', 'clean']); set({ hunger: 10 }); eat('changfen');
  assert.ok(get().hunger > plain, `吃货 ${get().hunger} 应大于普通 ${plain}`);
});

test('找工作：经验或技能不够不能入职', () => {
  assert.equal(canTake('flyer'), null); assert.ok(canTake('dev'));
  takeJob('dev'); assert.equal(get().job, null);
  takeJob('flyer'); assert.equal(get().job, 'flyer');
  set({ xp: 60, skills: { ...get().skills, code: 5 } }); assert.equal(canTake('dev'), null);
});

test('上班：弹出测验，答对多拿 15%，时间过 4 小时，涨经验和技能，银行发短信', () => {
  takeJob('flyer'); set({ energy: 90, hunger: 90, fun: 30, social: 30, hygiene: 30, bladder: 30 }); // 心情压低，避开心情加成
  const m0 = get().mins, money0 = get().money, talk0 = get().skills.talk;
  work(); assert.ok(get().shift, '应进入上班状态'); assert.equal(get().money, money0);
  finishShift(QUIZ[get().shift!.q].ok);
  const base = JOBS.flyer.wage * 4;
  assert.equal(get().money - money0, Math.round(base * 1.15));
  assert.equal(get().mins - m0, 240); assert.equal(get().xp, 4); assert.ok(get().skills.talk > talk0);
  const stub = get().sms[0].text; assert.equal(get().shift, null);
  for (const part of ['Pay stub, Flyer Distributor: 4.0 h × $25.00/hr = $100.00.', 'Performance bonus +$15.00.', 'Gross $115.00.', 'Take-home $115.00. Paid by direct deposit to your account ending in 8848.']) assert.ok(stub.includes(part), `${part} is missing from: ${stub}`);
  assert.ok(!stub.includes('CPP'), 'a cash gig has no payroll deductions'); assert.ok(get().toast.includes('4.0 h × $25.00/hr'), get().toast);
});

test('上班：答错或不答拿基础工资', () => {
  takeJob('flyer'); set({ energy: 90, hunger: 90, fun: 30, social: 30, hygiene: 30, bladder: 30 }); const money0 = get().money;
  work(); finishShift(null);
  assert.equal(get().money - money0, JOBS.flyer.wage * 4);
});

test('上班：太累、太饿、暴风雪天都上不了', () => {
  takeJob('flyer'); set({ energy: 10, hunger: 90 }); work(); assert.equal(get().shift, null);
  set({ energy: 90, hunger: 5 }); work(); assert.equal(get().shift, null);
  set({ energy: 90, hunger: 90, event: { day: dayOf(get().mins), id: 'typhoon' } }); work(); assert.equal(get().shift, null);
});

test('房租：到期自动扣；钱不够就记欠款，补交后清零', () => {
  set({ money: 5000, hunger: 100 }); const rent = get().rent; const due = get().rentDay;
  set({ mins: due * 1440 - 10, event: { day: due - 1, id: null }, daily: { ...get().daily, day: due - 1 } });
  advance(20);
  assert.ok(get().ledger.some((l) => l.note.startsWith('Rent (') && l.amt === -rent), '应有房租流水'); assert.equal(get().rentDay, due + 7); assert.equal(get().owed, 0);
  set({ money: 10, mins: get().rentDay * 1440 - 10 }); advance(20);
  assert.equal(get().owed, get().rent); assert.ok(get().sms.some((m) => m.from === 'Mrs. Kowalski (Landlord)'));
});

test('每日任务：每天 3 个，完成后才能领奖，只能领一次', () => {
  const d = get().daily; assert.equal(d.ids.length, 3); assert.equal(new Set(d.ids).size, 3);
  const id = d.ids[0]; const money0 = get().money;
  claimMission(id); assert.equal(get().money, money0, '没完成不能领');
  mark(id); claimMission(id); const got = get().money - money0;
  assert.ok(got >= MISSIONS[id].reward, `应至少拿到任务奖励，实际 ${got}`);
  const after = get().money; claimMission(id); assert.equal(get().money, after, '不能重复领');
});

test('签到：连续签到递增，同一天不能签两次', () => {
  const m0 = get().money; checkin(); const first = get().money - m0; assert.equal(first, 50);
  checkin(); assert.equal(get().money - m0, 50);
  set({ mins: get().mins + 1440 }); checkin(); assert.equal(get().checkin.streak, 2); assert.equal(get().money - m0, 110);
  set({ mins: get().mins + 1440 * 3 }); checkin(); assert.equal(get().checkin.streak, 1, '断签后从头算');
});

test('银行：存取款，金额不对会被拒绝', () => {
  const m0 = get().money; deposit(500); assert.equal(get().bank, 500); assert.equal(get().money, m0 - 500);
  deposit(99999); assert.equal(get().bank, 500);
  withdraw(200); assert.equal(get().bank, 300); assert.equal(get().money, m0 - 300);
  withdraw(9999); assert.equal(get().bank, 300);
});

test('家具：买了进库存，摆出来、收回去数量守恒', () => {
  set({ money: 5000 }); const n0 = get().furn.length;
  buyFurn('sofa'); assert.equal(get().owned.sofa, 1); assert.equal(get().money, 5000 - FURN.sofa.price);
  placeFurn('sofa', 1, 1); assert.equal(get().owned.sofa, 0); assert.equal(get().furn.length, n0 + 1);
  placeFurn('sofa', 2, 2); assert.equal(get().furn.length, n0 + 1, '库存没有就不能再摆');
  storeFurn(get().furn[get().furn.length - 1].id); assert.equal(get().owned.sofa, 1); assert.equal(get().furn.length, n0);
});

test('搬家：付一周房租，房租和到期日更新；欠着钱不能往贵的地方搬，但能搬去更便宜的', () => {
  set({ money: 5000 }); moveHome('shangsha');
  assert.equal(get().home, 'shangsha'); assert.equal(get().rent, HOMES.shangsha.rent); assert.equal(get().money, 5000 - HOMES.shangsha.rent);
  const dearer = Object.keys(HOMES).find((k) => HOMES[k].rent > HOMES.shangsha.rent && !HOMES[k].pub)!;
  set({ owed: 100, money: 50000 }); moveHome(dearer); assert.equal(get().home, 'shangsha', '欠着钱不能搬去更贵的');
  moveHome('bunk'); assert.equal(get().home, 'bunk', '可以搬去更便宜的，不然租不起又搬不走');
});

test('场所动作：健身花钱花时间、涨体力；太累做不了', () => {
  set({ energy: 90 }); const m0 = get().money, t0 = get().mins, fit0 = get().skills.fit;
  doAct('gym'); assert.equal(get().money, m0 - 15); assert.equal(get().mins - t0, 60); assert.ok(get().skills.fit > fit0);
  set({ energy: 5 }); const m1 = get().money; doAct('gym'); assert.equal(get().money, m1);
});

test('小生意：帮同事带手信先垫钱，回来有跑腿费', () => {
  set({ money: 1000, energy: 90 }); doAct('hk');
  assert.ok(get().ledger.some((l) => l.note === 'Souvenir errand fee' && l.amt >= 250), '应有回款'); assert.ok(get().money > 1000, '正常情况应该赚');
});

test('外卖：下单扣钱，20 分钟后送到并加饱腹', () => {
  set({ hunger: 30 }); const m0 = get().money; order('rice');
  assert.equal(get().money, m0 - FOODS.rice.price - 4); assert.equal(get().orders.length, 1);
  advance(10); assert.equal(get().orders.length, 1);
  advance(15); assert.equal(get().orders.length, 0); assert.ok(get().hunger > 60);
});

test('在家：冲凉回满清洁，做饭要钱', () => {
  set({ hygiene: 10 }); homeDo('shower'); assert.equal(get().hygiene, 100);
  set({ money: 3, hunger: 20 }); homeDo('cook'); assert.ok(get().hunger <= 20);
});

test('新手任务：按顺序推进，完成后领奖进入下一步', () => {
  assert.equal(get().starter.step, 0); assert.equal(STARTER[0].id, 'eat');
  mark('shower'); assert.equal(get().starter.ready, false, '不是当前这一步不算');
  eat('rice'); assert.equal(get().starter.ready, true);
  const m0 = get().money; claimStarter(); assert.equal(get().money, m0 + STARTER[0].reward); assert.equal(get().starter.step, 1);
});

test('心情始终在 0–100 之间', () => {
  set({ hunger: 0, energy: 0, fun: 0, social: 0, hygiene: 0, bladder: 0, money: 0, owed: 999 }); assert.ok(moodOf(get()) >= 0);
  set({ hunger: 100, energy: 100, fun: 100, social: 100, hygiene: 100, bladder: 100, money: 99999, owed: 0 }); assert.ok(moodOf(get()) <= 100);
});

test('精力耗尽会累倒，憋不住会出糗', () => {
  set({ energy: 1, bladder: 80 }); advance(60); assert.ok(get().energy >= 10 && get().energy < 25, '累倒后只恢复一点点精力：不够直接再上班，得回去睡');
  set({ bladder: 1, hygiene: 90, energy: 90 }); advance(30); assert.equal(get().bladder, 60); assert.ok(get().hygiene < 50);
});

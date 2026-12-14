// 健康、电动车、生意、家具互动的测试。运行：npm test
import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { advance, buyBiz, buyEbike, canTake, createCharacter, doAct, eat, finishShift, get, getSick, plateEbike, resetGame, set, sleep, takeJob, travel, activateFurn, work } from './store';
import { BIZ, EBIKE_PRICE, JOBS, PLATE_PRICE, QUIZ } from './data';

const realRandom = Math.random;
beforeEach(() => { resetGame(); Math.random = () => 0.9; createCharacter({ name: '测试', look: 0, traits: [], dream: 'house', start: 'baishizhou' }); Math.random = realRandom; });

test('上火：重口味吃到第三次就上火，一杯凉茶下火', () => {
  set({ money: 500, hygiene: 90 });
  eat('luosifen'); eat('shenghao'); assert.equal(get().sick, null);
  eat('luosifen'); assert.equal(get().sick, 'heat');
  eat('liangcha'); assert.equal(get().sick, null); assert.equal(get().heat, 0);
});

test('感冒：上班只拿八成；吃药能好', () => {
  takeJob('flyer'); set({ energy: 90, hunger: 90, fun: 30, social: 30, hygiene: 30, bladder: 30 }); getSick('cold'); const m0 = get().money;
  work(); finishShift(null);
  assert.equal(get().money - m0, Math.round(JOBS.flyer.wage * 4 * 0.8));
  eat('med'); assert.equal(get().sick, null);
});

test('肠胃炎：上不了班，去家庭诊所能治好并清掉上火值', () => {
  takeJob('flyer'); set({ energy: 90, hunger: 90, heat: 2 }); getSick('stomach');
  work(); assert.equal(get().shift, null);
  doAct('clinic'); assert.equal(get().sick, null); assert.equal(get().heat, 0);
});

test('不讲卫生吃东西可能闹肚子；干净时不会', () => {
  set({ money: 500, hygiene: 5 }); Math.random = () => 0.01; eat('rice'); Math.random = realRandom;
  assert.equal(get().sick, 'stomach');
  set({ sick: null, hygiene: 90 }); Math.random = () => 0.01; eat('rice'); Math.random = realRandom;
  assert.equal(get().sick, null);
});

test('睡觉有一半机会治好感冒', () => {
  getSick('cold'); Math.random = () => 0.1; sleep(); Math.random = realRandom; assert.equal(get().sick, null);
  getSick('cold'); Math.random = () => 0.9; sleep(); Math.random = realRandom; assert.equal(get().sick, 'cold');
});

test('电鸡：买了才能当骑手；骑车出行不花地铁钱；没上牌可能被罚', () => {
  // 这两个片区的打卡章先盖上，免得第一次去的打卡奖励混进金额里
  set({ money: 5000, xp: 20, skills: { ...get().skills, fit: 2 }, stamps: ['d:hqb', 'd:tech'] });
  assert.ok(canTake('rider')?.includes('motorcycle'));
  buyEbike(); assert.equal(get().ebike, 1); assert.match(get().toast, /motorcycle.*M2 licence/); assert.ok(get().ledger.some((l) => l.note === 'Motorcycle purchase' && l.amt === -EBIKE_PRICE)); assert.equal(get().money, 5000 - EBIKE_PRICE); assert.equal(canTake('rider'), null);
  Math.random = () => 0.01; const m0 = get().money; travel('hqb'); Math.random = realRandom;
  assert.equal(get().money, m0 - 50, '没上牌被拦罚 50'); assert.equal(get().district, 'hqb');
  assert.match(get().toast, /Police pulled over your motorcycle/);
  plateEbike(); assert.equal(get().ebike, 2); assert.ok(get().ledger.some((l) => l.note === 'M2 licence and motorcycle plate')); const m1 = get().money;
  Math.random = () => 0.01; travel('tech'); Math.random = realRandom; assert.equal(get().money, m1, '上牌后不罚，也不花地铁钱');
  assert.equal(m1, m0 - 50 - PLATE_PRICE);
});

test('没有电鸡时坐地铁要 3 块', () => {
  set({ stamps: ['d:hqb'] }); const m0 = get().money; travel('hqb'); assert.equal(get().money, m0 - 3); assert.equal(get().mode, 'street');
});

test('生意：等级不够或本钱不够不能盘；盘下后每天早上有进账', () => {
  set({ money: 100 }); buyBiz('stall'); assert.equal(get().biz.stall, undefined);
  set({ money: 10000 }); buyBiz('counter'); assert.equal(get().biz.counter, undefined, '生意等级不够');
  buyBiz('stall'); assert.equal(get().biz.stall, 1); assert.equal(get().money, 10000 - BIZ.stall.price);
  buyBiz('stall'); assert.equal(get().money, 10000 - BIZ.stall.price, '不能重复盘');
  set({ hunger: 100, energy: 100 }); const n0 = get().ledger.filter((l) => l.note === 'Business income').length;
  advance(1440);
  const inc = get().ledger.filter((l) => l.note === 'Business income');
  assert.equal(inc.length, n0 + 1); assert.ok(inc[0].amt >= BIZ.stall.min && inc[0].amt <= BIZ.stall.max * 2);
});

test('在家用家具：沙发回精力，冰箱花钱加饱腹，床等于睡觉', () => {
  set({ energy: 50, fun: 50 }); activateFurn('sofa'); assert.ok(get().energy > 50 && get().energy < 58, '沙发能歇，但比不上床');
  set({ hunger: 30 }); const m0 = get().money; activateFurn('fridge'); assert.equal(get().money, m0 - 5); assert.ok(get().hunger > 45);
  set({ energy: 20 }); const d0 = get().mins; activateFurn('bed'); assert.ok(get().mins > d0 + 60); assert.ok(get().energy > 60);
});

test('小测验题库：每题三个选项，答案下标有效', () => {
  for (const q of QUIZ) { assert.equal(q.a.length, 3); assert.ok(q.ok >= 0 && q.ok < 3); assert.ok(q.q.length > 4); }
});

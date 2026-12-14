// 夜校、CPP、移民的测试。运行：npm test
import { workCalendar } from './workdayFixture';
import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { applyHukou, attendClass, checkDream, createCharacter, exportSave, finishShift, get, hukouPoints, importSave, resetGame, set, takeJob, work } from './store';
import { COURSES, HUKOU_NEED, JOBS, SHIFTS_PER_MONTH } from './data';

const realRandom = Math.random;
beforeEach(() => { resetGame(); Math.random = () => 0.9; createCharacter({ name: '测试', look: 0, traits: [], dream: 'hukou', start: 'baishizhou' }); Math.random = realRandom; });
const rested = () => set({ energy: 95, hunger: 95, fun: 30, social: 30, hygiene: 30, bladder: 95 });

test('夜校：交学费、上满课时升一级学历', () => {
  set({ money: 5000 });
  for (let i = 0; i < COURSES[0].lessons; i++) { rested(); attendClass(); }
  assert.equal(get().edu, 1); assert.equal(get().study, 0);
  // 中间可能碰上当天的随机事件（罚款、红包），所以只数学费这一项
  const fees = get().ledger.filter((l) => l.amt === -COURSES[0].fee).length;
  assert.equal(fees, COURSES[0].lessons);
  assert.ok(get().sms.some((m) => m.from === 'Toronto Night School'));
});

test('夜校：没钱或者太累上不了课；读到本科就没有课了', () => {
  set({ money: 10 }); rested(); attendClass(); assert.equal(get().study, 0);
  set({ money: 5000, energy: 5 }); attendClass(); assert.equal(get().study, 0);
  set({ edu: 2, energy: 90 }); attendClass(); assert.equal(get().study, 0); assert.equal(get().money, 5000);
});

test('学历让工资多 8%', t => {
  const nextDay = workCalendar(t);
  takeJob('flyer'); rested(); const m0 = get().money; work(); finishShift(null); const base = get().money - m0;
  nextDay(); set({ edu: 1 }); rested(); const m1 = get().money; work(); finishShift(null);
  assert.equal(base, JOBS.flyer.wage * 4); assert.equal(get().money - m1, Math.round(JOBS.flyer.wage * 4 * 1.08));
});

test('CPP：正规工作上满几个班算一个月，零工不算', t => {
  const nextDay = workCalendar(t);
  takeJob('flyer'); for (let i = 0; i < SHIFTS_PER_MONTH; i++) { nextDay(); rested(); work(); finishShift(null); }
  assert.equal(get().shebao, 0);
  takeJob('tea'); for (let i = 0; i < SHIFTS_PER_MONTH; i++) { nextDay(); rested(); work(); finishShift(null); }
  assert.equal(get().shebao, 1); assert.equal(get().shebaoWork, 0);
  assert.ok(get().sms.some((m) => m.from === 'Toronto CPP'));
});

test('移民：积分不够办不了；够了拿到枫叶卡和礼包，梦想达成', () => {
  applyHukou(); assert.equal(get().hukou, false);
  set({ edu: 1, shebao: 8 }); assert.equal(hukouPoints().total, 60 + 40 + hukouPoints().skill); assert.ok(hukouPoints().total >= HUKOU_NEED);
  const m0 = get().money; applyHukou();
  assert.equal(get().hukou, true); assert.equal(get().money, m0 + 2000 + 800, '安家礼包加大专的人才补贴');
  checkDream(0); assert.equal(get().dreamDone, true);
  const m1 = get().money; applyHukou(); assert.equal(get().money, m1);
});

test('存档里带着学历、CPP和身份', () => {
  set({ edu: 2, shebao: 5, hukou: true, study: 3 }); const json = exportSave();
  resetGame(); assert.equal(get().edu, 0);
  assert.ok(importSave(json)); assert.equal(get().edu, 2); assert.equal(get().shebao, 5); assert.equal(get().hukou, true); assert.equal(get().study, 3);
});

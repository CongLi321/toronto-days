// “活路”测试：从最惨的几种开局出发，用最朴素的办法过日子，十天内一定能重新挣到钱。
// 以后再出现“没钱 + 某个条件 = 永远翻不了身”的情况，这里会先挂。运行：npm test
import { workCalendar } from './workdayFixture';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { FOODS } from './data';
import * as S from './store';

const { get, set } = S;
/** 最便宜的一样堂食 */
const CHEAP = Object.keys(FOODS).filter((k) => FOODS[k].at === 'eat').sort((a, b) => FOODS[a].price - FOODS[b].price)[0];

/** 一个只会“饿了吃、困了睡、醒了上班”的人过一天。不作弊：不直接改需求值，只调用玩家能用的操作 */
function liveOneDay(): number {
  let shifts = 0;
  for (let step = 0; step < 12; step++) {
    const s = get();
    if (!s.job) S.takeJob('daily');
    if (s.bladder < 35) S.homeDo('toilet');
    if (s.hygiene < 25) S.homeDo('shower');
    if (s.hunger < 45) {
      if (s.money >= FOODS[CHEAP].price) S.eat(CHEAP);
      else if (s.money >= 8) S.homeDo('cook');
      else S.doAct('freefood'); // 身无分文：爱心驿站
    }
    if (get().energy < 30) { S.sleep(); continue; }
    const before = get().ledger.length; S.work();
    if (get().shift) { S.finishShift(null); if (get().ledger.length > before) shifts++; }
    else { S.sleep(); if (get().mins % 1440 === 7 * 60) break; } /* 上不了班（暴风雪、生病、饿着又没钱吃）：躺下把时间熬过去，睡到第二天早上算过完这一天 */
    if (shifts >= 1) { S.sleep(); break; }
  }
  return shifts;
}

const START: Record<string, Partial<S.State>> = {
  '身无分文又饿着': { money: 0, bank: 0, hunger: 2, energy: 60 },
  '身无分文还闹肚子': { money: 0, bank: 0, hunger: 30, energy: 60, sick: 'stomach' },
  '没钱、欠租、还背着小额贷': { money: 0, bank: 0, hunger: 20, energy: 40, owed: 1600, debt: { amt: 5300, due: 1 } },
  '累到极点又憋着': { money: 3, bank: 0, hunger: 15, energy: 1, bladder: 1, hygiene: 5 },
  '感冒加上火': { money: 0, bank: 0, hunger: 10, energy: 50, sick: 'cold', heat: 4 },
  '没工作没经验': { money: 0, bank: 0, hunger: 5, energy: 70, job: null, xp: 0 },
};

for (const [name, patch] of Object.entries(START)) {
  test(`活路：${name}，十天内能重新挣到钱`, t => {
    const nextDay = workCalendar(t);
    S.resetGame(); set({ created: true, fun: 50, social: 50, bladder: 70, hygiene: 60, event: { day: 0, id: null }, ...patch });
    let shifts = 0;
    for (let d = 0; d < 10; d++) { nextDay(); shifts += liveOneDay(); }
    const s = get();
    assert.ok(shifts >= 3, `十天里只上了 ${shifts} 个班（钱 ${s.money}，病 ${s.sick}，饿 ${Math.round(s.hunger)}，精力 ${Math.round(s.energy)})`);
    assert.ok(s.ledger.some((l) => l.note.startsWith('Wages') && l.amt > 0), '流水里有工资');
    assert.ok(s.money >= 0 && Number.isFinite(s.money));
    for (const k of ['hunger', 'energy', 'fun', 'social', 'hygiene', 'bladder'] as const) assert.ok(s[k] >= 0 && s[k] <= 100, k);
  });
}

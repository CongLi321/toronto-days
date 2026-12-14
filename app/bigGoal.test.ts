// 梯子的算术（bigGoal.ts）：眼下这一步是哪一档、数字怎么算、什么时候算「够了」、界面上的原话。
// 最要紧的两条：没有房贷、还有房没买时，和买房计划（homeGoal.ts）一个数都不差；说「够了」的时候，store 里真的购买函数就得办得成。
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { CARS, DISTRICTS, DOWN_RATE, HOMES, JOBS, LOAN_INTEREST, LOAN_WEEKS, PLACE_DEFS, homePrice } from './data';
import { BUYABLE, goalHome, goalView } from './homeGoal';
import { CAR_STEPS, LADDER_END, WHILE_LOAN, nextRung, rungBold, rungChip, rungFlash, rungTip, type Rung, type RungWallet } from './bigGoal';
import { PLOT_MIN, plotPrice } from './plots';
import { MAP_K } from './spread';
import { rungNow, useRung } from './rungUi';
import { buyCar, buyHome, buyPlot, get, payLoan, resetGame, set } from './store';

const w = (over: Partial<RungWallet> = {}): RungWallet => ({ money: 0, bank: 0, gjj: 0, owns: [], loan: 0, loanPay: 0, owed: 0, goal: null, car: null, plots: [], job: null, ...over });
/** 买下这套房时背上的房贷（和 buyHome 一个算法） */
const loanOf = (id: string) => { const p = homePrice(id), d = Math.round(p * DOWN_RATE); return Math.round((p - d) * (1 + LOAN_INTEREST)); };
/** 刚买下雪柏单间的人：房贷 $24,150，每周扣 $604 */
const first = (over: Partial<RungWallet> = {}) => w({ owns: ['qinghu'], loan: 24150, loanPay: 604, ...over });
const rung = (x: RungWallet): Rung => { const r = nextRung(x); if (!r) throw new Error('这里应该还有下一步，却说走完了'); return r; };
const MINI = CARS.mini.name, SUV = CARS.suv.name;

test('这份测试靠的几个价钱没变：五套房从便宜到贵、五档车、房贷的数', () => {
  assert.deepEqual(BUYABLE, ['qinghu', 'baishizhou', 'shangsha', 'keji', 'bay']);
  assert.deepEqual(CAR_STEPS, ['mini', 'suv', 'audi', 'bmw', 'lux']);
  assert.deepEqual(BUYABLE.map(loanOf), [24150, 38640, 72450, 125580, 289800]);
  assert.equal(Math.ceil(24150 / LOAN_WEEKS), 604); assert.equal(PLOT_MIN, 80000);
});

test('新角色：盯的是雪柏单间，price / saved / left / pct 和买房计划逐项相等；点过「盯这套」照旧', () => {
  const cases: Partial<RungWallet>[] = [{}, { money: 1100 }, { money: 1000, bank: 500, gjj: 300 }, { money: 9000 }, { bank: 9000 }, { money: 8600, gjj: 400 }, { money: 9000, owed: 50 }, { money: -500 }, { money: 99999999 },
    { goal: 'shangsha', money: 4000 }, { goal: 'shangsha', owns: ['shangsha'], money: 4000 }, { goal: 'bunk' }, { goal: '__proto__' }, { owns: ['qinghu'], money: 20000 }, { owns: ['qinghu', 'baishizhou', 'shangsha', 'keji'], bank: 5 }];
  for (const over of cases) {
    const r = rung(w(over)), v = goalView(w(over))!, why = JSON.stringify(over);
    assert.equal(r.kind, 'home', why); assert.equal(r.id, v.id, why); assert.equal(r.name, v.name, why);
    assert.equal(r.price, v.price, why); assert.equal(r.saved, v.saved, why); assert.equal(r.left, v.left, why); assert.equal(r.pct, v.pct, why);
    assert.equal(r.need, v.down, why); assert.equal(r.ready, v.ready, why); assert.equal(r.blocked, v.blocked, why);
  }
  const r = rung(w({ money: 1100 }));
  assert.deepEqual([r.id, r.icon, r.title, r.price, r.need, r.saved, r.left, r.pct, r.ready, r.readyText, r.blocked], ['qinghu', '🏡', 'Save the down payment for "Sheppard Basement Room"', 30000, 9000, 1100, 7900, 12, false, 'Ready to buy', '']);
  assert.equal(rung(w({ goal: 'shangsha' })).id, 'shangsha'); assert.equal(rung(w({ goal: 'shangsha' })).title, 'Save the down payment for "Spadina One-Bedroom"');
  assert.equal(rung(w({ goal: 'shangsha', owns: ['shangsha'] })).id, 'qinghu', '盯的那套买下了，自动换回最便宜的');
});

test('房这一档的原话：粗体带着还差多少；小字说首付和大约几个班；顶栏的字和原来的目标条一字不差', () => {
  const n = Math.ceil(6200 / (JOBS.daily.wage * 4)), r = rung(w({ money: 2800, job: 'daily' }));
  assert.equal(rungBold(r), '🎯 Next: Save the down payment for "Sheppard Basement Room" · $6,200 to go');
  assert.equal(r.how, `Down payment $9,000 · about ${n} more shifts at your current pay · tap to see the plan`);
  assert.equal(rung(w({ money: 2800 })).how, 'Down payment $9,000 · tap to see the plan', '没有工作就不编「还要几个班」');
  assert.equal(rungFlash(rung(w({ money: 3112 })), 312), '+$312 · $5,888 to go');
  /* 原来 GoalChip 上的两处字：按钮上的、悬停说明里的 */
  for (const over of [{ money: 2800 }, { money: 9000 }, { bank: 9000 }, { money: 123456 }, { goal: 'keji', money: 30000, gjj: 5000 }] as Partial<RungWallet>[]) {
    const x = rung(w(over)), v = goalView(w(over))!;
    assert.equal(rungChip(x), v.left > 0 ? v.pct + '%' : 'Ready to buy');
    assert.equal(rungTip(x), `Home Plan: ${v.name}, down payment $${v.down.toLocaleString('en-US')}, ${v.left > 0 ? `$${v.left.toLocaleString('en-US')} to go` : 'down payment covered'}`);
  }
  assert.equal(rungChip(r), '31%'); assert.equal(rungTip(r), 'Home Plan: Sheppard Basement Room, down payment $9,000, $6,200 to go');
  const ok = rung(w({ money: 9000 }));
  assert.equal(ok.ready, true); assert.equal(rungBold(ok), '🎯 You have the money: Save the down payment for "Sheppard Basement Room"'); assert.equal(ok.how, 'In the phone\'s "Home Plan", tap "Buy it now"'); assert.equal(rungTip(ok), 'Home Plan: Sheppard Basement Room, down payment $9,000, down payment covered');
  const inBank = rung(w({ bank: 9000 }));
  assert.equal(inBank.ready, false); assert.equal(inBank.blocked, 'The money is in your savings. Withdraw it at the bank first'); assert.equal(rungBold(inBank), '🎯 Next: Save the down payment for "Sheppard Basement Room" · The money is in your savings. Withdraw it at the bank first');
  assert.equal(rungBold(rung(w({ money: 9000, owed: 50 }))), '🎯 Next: Save the down payment for "Sheppard Basement Room" · You still owe money. Pay off your debt first');
});

test('有房贷、没车 → 提第一辆车（最便宜的那档，$18,000 加上税、牌照、第一周保险是 $20,507）：只收现金，钱在存款里办不了', () => {
  const r = rung(first({ money: 11800, gjj: 99999 }));
  assert.deepEqual([r.kind, r.id, r.name, r.icon, r.title, r.price, r.need, r.saved, r.left, r.pct, r.ready, r.readyText, r.blocked], ['car', 'mini', MINI, '🚗', `Pick up your first car, "${MINI}"`, 20507, 20507, 11800, 8707, 57, false, 'Ready to pick up', '']);
  assert.equal(rungBold(r), `🎯 Next: Pick up your first car, "${MINI}" · $8,707 to go`); assert.equal(r.how, '$20,507 with tax and plates, cash only', 'RRSP买不了车，不算进去');
  assert.equal(rung(first({ money: 11800, job: 'dev' })).how, `$20,507 with tax and plates, cash only · about ${Math.ceil(8707 / (JOBS.dev.wage * 4))} more shifts`);
  assert.equal(rungFlash(rung(first({ money: 12112 })), 312), '+$312 · $8,395 to go');
  /* 钱全在存款里：数是够的，可是 buyCar 只认现金 */
  for (const over of [{ bank: 20507 }, { money: 10000, bank: 10507 }, { money: 20506, bank: 500000 }] as Partial<RungWallet>[]) {
    const x = rung(first({ ...over }));
    assert.equal(x.left, 0); assert.equal(x.pct, 100); assert.equal(x.ready, false); assert.equal(x.blocked, 'The money is in your savings. Withdraw it at the bank first');
    assert.equal(rungBold(x), `🎯 Next: Pick up your first car, "${MINI}" · The money is in your savings. Withdraw it at the bank first`); assert.equal(rungChip(x), 'Ready to pick up');
  }
  assert.equal(rung(first({ money: 20506 })).left, 1);
  const ok = rung(first({ money: 20507 }));
  assert.equal(ok.ready, true); assert.equal(ok.blocked, ''); assert.equal(rungBold(ok), `🎯 You have the money: Pick up your first car, "${MINI}"`); assert.equal(ok.how, 'Pick up your car at the Downtown Auto Mall, cash only');
  assert.equal(rungFlash(ok, 312), '+$312 · Ready to pick up'); assert.equal(rungTip(ok), `Next: Pick up your first car, "${MINI}", Ready to pick up`); assert.equal(rungTip(r), `Next: Pick up your first car, "${MINI}", $8,707 to go`);
  assert.equal(rung(first({ car: '__proto__' })).id, 'mini', '不认识的车当没车');
});

test('有房贷、有车：下一档车的差价比剩下的房贷少就指车，否则指还清房贷；车到顶也是还清房贷', () => {
  const r = rung(first({ car: 'mini', money: 5000, bank: 90000, gjj: 90000 }));
  assert.deepEqual([r.kind, r.id, r.icon, r.title, r.price, r.need, r.saved, r.left, r.pct, r.ready, r.readyText, r.blocked], ['loan', '', '🏦', 'Pay off the mortgage', 24150, 24150, 5000, 19150, 20, false, 'Ready to pay off', '']);
  assert.equal(rungBold(r), '🎯 Next: Pay off the mortgage · $24,150 left');
  assert.equal(r.how, '$604 is taken automatically every week. With enough cash you can pay it off in full in the phone\'s "Find a Home"; the bank approves the next one only after this is paid off');
  assert.equal(rungFlash(r, 312), '+$312 · Mortgage: $24,150 left'); assert.equal(rungChip(r), '20%'); assert.equal(rungTip(r), 'Next: Pay off the mortgage, $24,150 left');
  const ok = rung(first({ car: 'mini', money: 24150 }));
  assert.equal(ok.ready, true); assert.equal(rungBold(ok), '🎯 You have the money: Pay off the mortgage'); assert.equal(ok.how, 'In the phone\'s "Find a Home", tap "Pay off in full" on the top row'); assert.equal(rungChip(ok), 'Ready to pay off');
  assert.equal(rung(first({ car: 'mini', money: 24149 })).ready, false);
  /* 士巴丹拿那套的房贷 $72,450：换 SUV 只要补 $62,829（差价 $55,400 加税、牌照、保险），先换车 */
  const up = rung(w({ owns: ['qinghu', 'baishizhou', 'shangsha'], loan: 72450, loanPay: 1812, car: 'mini', money: 20000, bank: 10000 }));
  assert.deepEqual([up.kind, up.id, up.name, up.title, up.price, up.saved, up.left, up.pct, up.ready, up.readyText], ['car', 'suv', SUV, `Trade up to a "${SUV}"`, 62829, 30000, 32829, 47, false, 'Ready to pick up']);
  assert.equal(rungBold(up), `🎯 Next: Trade up to a "${SUV}" · $32,829 to go`); assert.equal(up.how, 'Pay the difference, $62,829 with tax and plates (old car counts for 70%)');
  assert.equal(rung(w({ owns: ['qinghu'], loan: 72450, car: 'mini', money: 62829 })).how, 'Trade up at the Downtown Auto Mall: your old car counts for 70%, cash only');
  /* 正好相等不算「少」 */
  assert.equal(rung(first({ loan: 62829, car: 'mini' })).kind, 'loan'); assert.equal(rung(first({ loan: 62830, car: 'mini' })).kind, 'car');
  assert.equal(rung(first({ loan: 289800, car: 'lux' })).kind, 'loan', '顶配了，没有车可换');
  /* 五套都买了、最后一笔房贷还在：没有「下一套」，那半句不说；月供的数坏了也不写出来 */
  assert.equal(rung(w({ owns: [...BUYABLE], loan: 289800, loanPay: 7245, car: 'lux' })).how, '$7,245 is taken automatically every week. With enough cash you can pay it off in full in the phone\'s "Find a Home"');
  assert.equal(rung(first({ car: 'mini', loanPay: NaN })).how, 'With enough cash you can pay it off in full in the phone\'s "Find a Home"; the bank approves the next one only after this is paid off');
});

test('五套买齐、没有房贷：车一档一档换到顶 → 一栋小楼 → 走完（null）；买房计划那头仍然是 null', () => {
  const all = (over: Partial<RungWallet> = {}) => w({ owns: [...BUYABLE], ...over });
  assert.equal(goalHome(all()), null); assert.equal(goalView(all()), null);
  assert.equal(rung(all()).kind, 'car'); assert.equal(rung(all()).ready, false);
  assert.equal(rung(all({ money: 9999999 })).ready, true);
  /* 四次换车要付的：旧车七折抵，抵完再加 HST、牌照、第一周保险 */
  const steps = [null, ...CAR_STEPS].map((car) => nextRung(all({ car })));
  assert.deepEqual(steps.slice(0, 5).map((r) => [r!.kind, r!.id, r!.price]), [['car', 'mini', 20507], ['car', 'suv', 62829], ['car', 'audi', 91151], ['car', 'bmw', 77627], ['car', 'lux', 99145]]);
  assert.equal(steps[0]!.title, `Pick up your first car, "${MINI}"`); assert.equal(steps[4]!.title, `Trade up to a "${CARS.lux.name}"`);
  const p = steps[5]!;
  assert.deepEqual([p.kind, p.id, p.icon, p.title, p.price, p.need, p.saved, p.left, p.pct, p.ready, p.readyText], ['plot', '', '🏘️', 'Buy a home on the map', 80000, 80000, 0, 80000, 0, false, 'Ready to buy']);
  const half = rung(all({ car: 'lux', money: 30000, bank: 20000, gjj: 70000 }));
  assert.deepEqual([half.saved, half.left, half.pct], [50000, 30000, 62]); assert.equal(rungBold(half), '🎯 Next: Buy a home on the map · $30,000 to go');
  assert.equal(half.how, 'From $80,000, paid in full. Tap a listed house on the city map to see its price');
  assert.equal(rung(all({ car: 'lux', bank: 80000 })).blocked, 'The money is in your savings. Withdraw it at the bank first');
  const ok = rung(all({ car: 'lux', money: 80000 }));
  assert.equal(ok.ready, true); assert.equal(rungBold(ok), '🎯 You have the money: Buy a home on the map'); assert.equal(ok.how, 'Zoom in on the city map and tap a small house with a "🏷️ Vacant" sign to buy it, from $80,000, paid in full');
  /* 再有一栋小楼就走完了 */
  assert.equal(nextRung(all({ car: 'lux', plots: [{ key: 'p:1:2', paid: 80000 }] })), null);
  assert.equal(nextRung(all({ car: 'lux', plots: [{}], money: -5, bank: NaN })), null);
  assert.equal(goalHome(all({ car: 'lux', plots: [{}] })), null);
  assert.equal(LADDER_END, 'You\'ve bought everything Toronto has for sale. What comes next isn\'t about price: show a new friend around your place, throw a party.');
  assert.equal(WHILE_LOAN, 'The bank won\'t approve another home while you have a mortgage. For now, work on this:');
});

test('随机一千个钱包（里面有负数、小数、NaN、无穷大、不认识的编号）：不抛错，数字守规矩，话里没有 NaN', () => {
  let seed = 20261127; const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
  const pick = <T>(a: readonly T[]): T => a[Math.floor(rnd() * a.length)];
  const cash = [-5000, 0, 0.5, 999, 8999, 9000, 17999, 18000, 24150, 55400, 79999.9, 80000, 1e6, 1e12, 1e308, NaN, Infinity, -Infinity];
  const seen = new Set<string>();
  for (let i = 0; i < 1000; i++) {
    const owns = rnd() < 0.3 ? [...BUYABLE] : [...BUYABLE, 'bunk', 'nope', '__proto__'].filter(() => rnd() < 0.4);
    const x = w({ money: pick(cash), bank: pick(cash), gjj: pick(cash), owns, loan: pick([0, 0, 0, -1, 1, 600, 24150, 72450, 289800, NaN, Infinity]), loanPay: pick([0, 604, 7245, NaN, -3]), owed: pick([0, 0, 50, NaN]),
      goal: pick([null, 'keji', 'bunk', 'constructor']), car: pick([null, null, ...CAR_STEPS, 'tank', '__proto__']), plots: pick([[], [], [{}], [1, 2, 3]]), job: pick([null, 'daily', 'dev', 'nope', undefined]) });
    const r = nextRung(x), why = JSON.stringify({ ...x, money: String(x.money), bank: String(x.bank), loan: String(x.loan) });
    if (!r) { assert.ok(BUYABLE.every((id) => x.owns.includes(id)) && x.car === 'lux' && x.plots.length > 0 && !(x.loan > 0 && Number.isFinite(x.loan)), '只有全买齐了才算走完：' + why); seen.add('end'); continue; }
    seen.add(r.kind);
    for (const k of ['price', 'need', 'saved', 'left', 'pct'] as const) assert.ok(Number.isFinite(r[k]) && r[k] >= 0, `${k} = ${r[k]}:${why}`);
    assert.ok(r.pct <= 100 && Number.isInteger(r.pct), why); assert.ok(r.price > 0 && r.need > 0, why);
    if (r.ready) { assert.equal(r.left, 0, why); assert.equal(r.blocked, '', why); assert.equal(r.pct, 100, why); }
    if (r.left > 0) { assert.equal(r.ready, false, why); assert.equal(r.blocked, '', '还没够的时候不说卡在哪：' + why); assert.ok(r.pct < 100, why); }
    assert.equal(r.kind === 'home' || r.kind === 'car', r.id !== '', why); assert.equal(r.id !== '', r.name !== '', why);
    if (r.kind === 'home') assert.ok(BUYABLE.includes(r.id) && !x.owns.includes(r.id) && !(x.loan > 0 && Number.isFinite(x.loan)), '有房贷时不指房，也不指已经买下的：' + why);
    if (r.kind === 'car') assert.ok(r.id !== x.car && CARS[r.id], why);
    if (r.kind === 'loan') assert.ok(x.loan > 0, why);
    for (const line of [r.icon, r.title, r.readyText, r.how, rungBold(r), rungFlash(r, 312), rungChip(r), rungTip(r)]) { assert.ok(line.length > 0 && !/NaN|undefined|null|Infinity|∞|\$-/.test(line), `${line}:${why}`); assert.ok(!/[　-〿㐀-鿿＀-￯]/.test(line) && !/[.!?][A-Z]/.test(line), `Chinese, full-width punctuation or two sentences glued together: ${line}`); }
    assert.ok(rungBold(r).startsWith('🎯 ') && rungFlash(r, 312).startsWith('+$312 · '), why);
  }
  assert.deepEqual([...seen].sort(), ['car', 'end', 'home', 'loan', 'plot'], '一千个里五种结果都碰到过');
});

test('照着梯子一档一档真的去办（store 里真的购买函数）：说「够了」就办得成，钱正好少掉说的那个数，一直走到头', () => {
  resetGame(); set({ created: true, money: 2000000 });
  const seen: string[] = [], far: [number, number] = [-450 * MAP_K, -900 * MAP_K];
  assert.equal(plotPrice(far[0], far[1]), PLOT_MIN, '远郊有 $80,000 的小楼，「$80,000 起」不是编的');
  for (let i = 0; i < 40; i++) {
    const r = nextRung(get()); if (!r) break;
    seen.push(r.id ? `${r.kind}:${r.id}` : r.kind);
    assert.equal(r.ready, true, `${r.title} 钱是够的`);
    const before = get().money;
    if (r.kind === 'home') { buyHome(r.id); assert.ok(get().owns.includes(r.id)); assert.equal(get().money, before - r.need); assert.equal(get().loan, loanOf(r.id)); }
    else if (r.kind === 'car') { buyCar(r.id); assert.equal(get().car, r.id); assert.equal(get().money, before - r.price); }
    else if (r.kind === 'loan') { payLoan(); assert.equal(get().loan, 0); assert.equal(get().money, before - r.price); }
    else { assert.equal(buyPlot(far[0], far[1]), true); assert.equal(get().money, before - r.price); }
  }
  assert.deepEqual(seen, ['home:qinghu', 'car:mini', 'loan', 'home:baishizhou', 'loan', 'home:shangsha', 'car:suv', 'loan', 'home:keji', 'car:audi', 'car:bmw', 'car:lux', 'loan', 'home:bay', 'loan', 'plot']);
  assert.equal(nextRung(get()), null); assert.equal(goalHome(get()), null); assert.equal(get().money, 2000000 - 1187079, '一路走完一共花掉 $1,187,079');
  resetGame();
});

test('差一块钱、钱在存款里：梯子说办不了的，真的购买函数也不办；补上就办得成', () => {
  /* 车：只收现金 */
  resetGame(); set({ created: true, money: 20506 });
  assert.equal(rung(get()).kind, 'home', '没有房贷时先指房'); set({ owns: ['qinghu'], home: 'qinghu', loan: 24150, loanPay: 604 });
  let r = rung(get()); assert.equal(r.kind, 'car'); assert.equal(r.left, 1); assert.equal(r.ready, false); buyCar(r.id); assert.equal(get().car, null);
  set({ money: 0, bank: 20507 }); r = rung(get()); assert.equal(r.blocked, 'The money is in your savings. Withdraw it at the bank first'); buyCar(r.id); assert.equal(get().car, null);
  set({ money: 20507, bank: 0 }); r = rung(get()); assert.equal(r.ready, true); buyCar(r.id); assert.equal(get().car, 'mini'); assert.equal(get().money, 0);
  /* 一次还清房贷：只认现金，存款不算 */
  set({ money: 24149, bank: 500000 }); r = rung(get()); assert.equal(r.kind, 'loan'); assert.equal(r.ready, false); assert.equal(r.left, 1); payLoan(); assert.equal(get().loan, 24150);
  set({ money: 24150 }); assert.equal(rung(get()).ready, true); payLoan(); assert.equal(get().loan, 0); assert.equal(get().money, 0);
  /* 房：RRSP能顶首付；存款不能 */
  set({ bank: 0, money: 14000, gjj: 400.9 }); r = rung(get()); assert.equal(r.id, 'baishizhou'); assert.equal(r.ready, true); buyHome(r.id); assert.deepEqual(get().owns, ['qinghu', 'baishizhou']);
  /* 小楼：只收现金 */
  resetGame(); set({ created: true, owns: [...BUYABLE], car: 'lux', money: 79999, bank: 500000 });
  r = rung(get()); assert.equal(r.kind, 'plot'); assert.equal(r.ready, false); assert.equal(r.blocked, 'The money is in your savings. Withdraw it at the bank first'); assert.equal(buyPlot(-450 * MAP_K, -900 * MAP_K), false); assert.deepEqual(get().plots, []);
  set({ money: 80000 }); assert.equal(rung(get()).ready, true); assert.equal(buyPlot(-450 * MAP_K, -900 * MAP_K), true); assert.equal(nextRung(get()), null);
  resetGame();
});

test('小钩子 useRung：在 React 里拿到的就是眼下存档的那一档，各项购置目标按当前资产更新', () => {
  const text = (r: Rung | null) => (r ? `${r.icon}${rungChip(r)}|${rungBold(r)}|${r.how}` : 'end');
  const Probe = () => createElement('i', null, text(useRung()));
  const shown = () => renderToStaticMarkup(createElement(Probe)).replace(/^<i>|<\/i>$/g, '').replace(/&quot;/g, '"').replace(/&#x27;/g, "'").replace(/&amp;/g, '&'); /* English titles carry straight quotes, which React writes as &quot; */
  const n = Math.ceil(6200 / (JOBS.daily.wage * 4));
  resetGame(); set({ created: true, money: 2800, job: 'daily' });
  assert.equal(shown(), `🏡31%|🎯 Next: Save the down payment for "Sheppard Basement Room" · $6,200 to go|Down payment $9,000 · about ${n} more shifts at your current pay · tap to see the plan`);
  /* 一样一样地改存档：每改一样，钩子给的都得和直接算的一样，而且确实变了 */
  const steps: Parameters<typeof set>[0][] = [{ bank: 100 }, { gjj: 200 }, { goal: 'keji' }, { money: 999999 }, { owed: 50 }, { owed: 0, goal: null }, { owns: ['qinghu'] }, { loan: 24150 }, { money: 11800 }, { job: 'dev' }, { car: 'mini' }, { loanPay: 604 },
    { loan: 0, owns: [...BUYABLE] }, { car: 'lux' }, { bank: 70000 }, { plots: [{ key: 'p:1:2', paid: 80000 }] }];
  const seen = new Set<string>([shown()]);
  for (const s of steps) { set(s); const now = shown(); assert.equal(now, text(rungNow()), JSON.stringify(s)); assert.equal(now, text(nextRung(get())), JSON.stringify(s)); assert.ok(!seen.has(now), `改了 ${JSON.stringify(s)}，条上的字没跟着变：${now}`); seen.add(now); }
  assert.equal(shown(), 'end');
  resetGame();
});

test('原话里指的地方是真的：一次还清在手机「找房」里；「现在就买下」在「买房计划」里；4S 店在市中心；空房在地图上挂着牌子', () => {
  const src = (p: string) => readFileSync(join(import.meta.dirname, p), 'utf8');
  const screens = src('phone/Screens.tsx'), at = screens.indexOf('onClick={payLoan}');
  assert.ok(at > 0, '手机里得有一个还清房贷的按钮');
  const titles = [...screens.slice(0, at).matchAll(/<App title="([^"]+)"/g)];
  assert.equal(titles[titles.length - 1]?.[1], 'Find a Home', '还清房贷的按钮挪了地方的话，bigGoal.ts 里 loanRung 那两句话要跟着改');
  assert.ok(screens.slice(at, at + 40).includes('Pay off in full'));
  const plan = src('phone/PlanApp.tsx'); assert.ok(plan.includes('title="Home Plan"') && plan.includes('Buy it now'));
  assert.equal(PLACE_DEFS.cars.name, 'Auto Mall'); assert.ok(DISTRICTS.cbd.name.startsWith('Financial District'));
  assert.ok(src('MapHomes.tsx').includes('For sale'));
  assert.ok(HOMES.qinghu && JOBS.daily && JOBS.dev, '上面几条用到的编号还在');
});

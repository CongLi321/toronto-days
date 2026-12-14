// Hourly pay (pay.ts). Run: npx tsx --test app/pay.test.ts
import { workCalendar } from './workdayFixture';
import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { JOBS, NO_SHEBAO, PROMOTE_AT, SHIFTS_PER_MONTH, STYLES, TAX_FREE } from './data';
import {
  MIN_WAGE, OT_AFTER, OT_RATE, SHIFT_HOURS, STD_HOURS, TIER_LABEL, TIPPED_JOBS, annual, basePay, deductions, energyNeed, floorWage, fmtAnnual, fmtHours, fmtMoney, fmtWage,
  hourly, hoursRefusal, isSalaried, normHours, paidHours, payStub, shiftCost, shiftPay, shiftQuote, shiftUnits, splitHours, takeHome, tierLabel, wageLine, wageText,
} from './pay';
import { createCharacter, finishShift, get, resetGame, set, setWorkHours, takeJob, work } from './store';

const IDS = Object.keys(JOBS);

test('minimum wage: the game rate is the floor and every job in the table is at or above it', () => {
  assert.equal(MIN_WAGE, 25);
  for (const base of [15, 17.6, 23, NaN, -4, 25]) assert.equal(floorWage(base), 25); assert.equal(floorWage(30), 30);
  for (const id of IDS) { assert.ok(JOBS[id].wage >= MIN_WAGE, `${id} pays $${JOBS[id].wage}/hr, under minimum wage`); assert.equal(hourly(id), JOBS[id].wage, id); }
  assert.equal(hourly(null), 0); assert.equal(hourly('no-such-job'), 0); assert.equal(hourly('__proto__'), 0); assert.equal(hourly('toString'), 0);
});

test('formatting: $X.XX/hr, hours with one decimal, money with cents and thousands separators', () => {
  assert.equal(fmtWage(23), '$23.00/hr'); assert.equal(fmtWage(17.6), '$17.60/hr'); assert.equal(fmtWage(160), '$160.00/hr'); assert.equal(fmtWage(34.5), '$34.50/hr');
  assert.equal(fmtMoney(184), '$184.00'); assert.equal(fmtMoney(1234.5), '$1,234.50'); assert.equal(fmtMoney(-12.3), '-$12.30'); assert.equal(fmtMoney(NaN), '$0.00');
  assert.equal(fmtHours(8), '8.0 h'); assert.equal(fmtHours(4), '4.0 h'); assert.equal(fmtHours(12), '12.0 h');
  assert.equal(wageText('waiter'), '$25.00/hr'); assert.equal(wageText('flyer'), '$25.00/hr');
  for (const id of IDS) assert.match(wageText(id), /^\$\d{2,3}\.\d{2}\/hr$/, id);
});

test('salaried-style jobs: still hourly, with a yearly figure at 2,080 hours as a hint', () => {
  assert.equal(annual('dev'), 95 * 2080); assert.equal(fmtAnnual('dev'), '≈ $198k/yr'); assert.equal(wageLine('dev'), '$95.00/hr (≈ $198k/yr)');
  assert.equal(isSalaried('dev'), true); assert.equal(isSalaried('boss'), true); assert.equal(isSalaried('waiter'), false); assert.equal(isSalaried(null), false);
  assert.equal(wageLine('waiter'), '$25.00/hr', 'hourly jobs show no yearly figure');
  for (const id of IDS) assert.equal(isSalaried(id), JOBS[id].tier === 'Senior' || JOBS[id].tier === 'Top', id);
});

test('tiers: every stored tier has a North American label', () => {
  for (const id of IDS) assert.ok(TIER_LABEL[JOBS[id].tier], `${id}: tier "${JOBS[id].tier}" has no label`);
  assert.equal(tierLabel('Bottom'), 'Entry-level'); assert.equal(tierLabel('Entry'), 'Skilled'); assert.equal(tierLabel('Mid-level'), 'Professional'); assert.equal(tierLabel('Top'), 'Management'); assert.equal(tierLabel('Other'), 'Other');
});

test('hours: 4, 8 or 12; overtime is time and a half past 8 hours in the shift', () => {
  assert.deepEqual([...SHIFT_HOURS], [4, 8, 12]); assert.equal(STD_HOURS, 4); assert.equal(OT_AFTER, 8); assert.equal(OT_RATE, 1.5);
  assert.deepEqual(splitHours(4), { reg: 4, ot: 0 }); assert.deepEqual(splitHours(8), { reg: 8, ot: 0 }); assert.deepEqual(splitHours(12), { reg: 8, ot: 4 });
  assert.equal(paidHours(4), 4); assert.equal(paidHours(8), 8); assert.equal(paidHours(12), 14);
  assert.equal(basePay('waiter', 4), 100); assert.equal(basePay('waiter', 8), 200); assert.equal(basePay('waiter', 12), 200 + 4 * 37.5); assert.equal(basePay(null, 8), 0);
  for (const bad of [undefined, null, 0, 6, 24, '8', NaN, -4]) assert.equal(normHours(bad), 4, String(bad));
  for (const h of SHIFT_HOURS) assert.equal(normHours(h), h);
});

test('a 4-hour shift pays exactly what a shift paid before: wage × 4 × the same multipliers, rounded to the dollar', () => {
  for (const id of IDS) {
    assert.equal(shiftPay(id).gross, JOBS[id].wage * 4, id); assert.equal(shiftPay(id, 4).base, JOBS[id].wage * 4, id);
    assert.equal(shiftPay(id, 8).gross, JOBS[id].wage * 8, `${id}: 8 hours is two 4-hour shifts`); assert.equal(shiftPay(id, 12).gross, JOBS[id].wage * 14, `${id}: 12 hours pays 8 + 4 × 1.5`);
    const s = { traits: ['hustle'], jobLv: 2, edu: 1, mood: 70, sick: 'cold', style: 'grind' }, x = { quizX: 1.15, rideX: 1.3, perkX: 1.08, nbX: 1.05, eventX: 1.2 };
    const old = Math.round(STYLES.grind.pay * x.quizX * 0.8 * JOBS[id].wage * 4 * x.rideX * x.perkX * x.nbX * (1 + 0.1 * 2) * (1 + 0.08 * 1) * x.eventX * 1.1 * 1.1 * 1);
    assert.equal(shiftPay(id, 4, s, x).gross, old, `${id}: every multiplier at once`);
  }
});

test('traits: Hustler +10%, Laid-back -10%, each on its own stub line', () => {
  const plain = shiftPay('waiter', 8), hustle = shiftPay('waiter', 8, { traits: ['hustle'] }), chill = shiftPay('waiter', 8, { traits: ['chill'] });
  assert.equal(plain.gross, 200); assert.equal(plain.trait, 0); assert.deepEqual(plain.traitNotes, []);
  assert.equal(hustle.gross, 220); assert.equal(hustle.trait, 20); assert.deepEqual(hustle.traitNotes, ['Hustler +10%']); assert.equal(hustle.rounding, 0);
  assert.equal(chill.gross, 180); assert.equal(chill.trait, -20); assert.deepEqual(chill.traitNotes, ['Laid-back -10%']);
});

test('the breakdown always adds up to the gross', () => {
  const states = [{}, { traits: ['hustle'] }, { traits: ['hustle', 'chill'], jobLv: 1 }, { style: 'slack', mood: 80 }, { style: 'grind', edu: 2, sick: 'cold' }];
  const extras = [{}, { quizX: 1.15 }, { quizX: 0.85 }, { rideX: 0.35 }, { rideX: 1.8, eventX: 2 }, { perkX: 1.12, nbX: 1.05 }];
  for (const id of IDS) for (const h of SHIFT_HOURS) for (const s of states) for (const x of extras) {
    const b = shiftPay(id, h, s, x), sum = b.base + b.perf + b.adjust + b.trait + b.rounding;
    assert.ok(Math.abs(sum - b.gross) < 0.005, `${id} ${h}h: ${sum} vs ${b.gross}`); assert.ok(Math.abs(b.rounding) <= 0.52, `${id} ${h}h rounding ${b.rounding}`);
    assert.equal(b.base, b.regular + b.overtime); assert.equal(b.otHours, h > 8 ? h - 8 : 0); assert.ok(Number.isInteger(b.gross));
  }
});

test('tips: tipped jobs show their existing performance bonus as tips; nothing new is paid', () => {
  for (const id of TIPPED_JOBS) assert.ok(JOBS[id], id);
  const tipped = shiftPay('waiter', 8, {}, { quizX: 1.15 }), plain = shiftPay('guard', 8, {}, { quizX: 1.15 });
  assert.equal(tipped.tipped, true); assert.equal(tipped.perf, 30); assert.equal(tipped.gross, Math.round(25 * 8 * 1.15));
  assert.equal(plain.tipped, false); assert.equal(plain.gross, Math.round(25 * 8 * 1.15), 'same 15% whether it is called tips or a bonus');
  assert.ok(payStub(tipped).includes('Tips +$30.00')); assert.ok(payStub(plain).includes('Performance bonus +$30.00'));
  assert.equal(shiftPay('waiter', 8).perf, 0, 'no bonus earned, no tips line'); assert.ok(!payStub(shiftPay('waiter', 8)).some((l) => l.startsWith('Tips')));
  assert.ok(payStub(shiftPay('rider', 4, {}, { rideX: 0.35 })).some((l) => l.startsWith('Slow shift -$')), 'a bad delivery run shows as a shortfall, not as tips');
});

test('deductions are the ones the game already had; the tax exemption scales with hours', () => {
  assert.deepEqual(deductions('flyer', 72), { formal: false, cpp: 0, rrsp: 0, tax: 0, net: 72 });
  assert.deepEqual(deductions('tea', 96), { formal: true, cpp: 5, rrsp: 5, tax: 0, net: 86 });
  assert.equal(deductions('analyst', 540).tax, Math.round((540 - TAX_FREE) * 0.1)); assert.equal(deductions('analyst', 1080, 8).tax, Math.round((1080 - TAX_FREE * 2) * 0.1));
  for (const id of IDS) {
    const one = deductions(id, shiftPay(id, 4).gross, 4), two = deductions(id, shiftPay(id, 8).gross, 8);
    assert.ok(Math.abs(two.net - one.net * 2) <= 3, `${id}: an 8-hour shift nets two 4-hour shifts (${two.net} vs ${one.net * 2})`); assert.equal(one.formal, !NO_SHEBAO.includes(id));
    assert.equal(takeHome(id, 4), one.net);
  }
});

test('pay stub: hours × rate, overtime, tips, trait bonus, take-home, direct deposit', () => {
  assert.deepEqual(payStub(shiftPay('waiter', 8)), ['8.0 h × $25.00/hr = $200.00', 'Gross $200.00', 'CPP -$10.00, RRSP -$10.00', 'Take-home $180.00', 'Paid by direct deposit']);
  assert.deepEqual(payStub(shiftPay('waiter', 12, { traits: ['hustle'] }, { quizX: 1.15 })), [
    '8.0 h × $25.00/hr = $200.00', 'Overtime 4.0 h × $37.50/hr = $150.00', 'Tips +$52.50', 'Hustler +10%: +$40.25', 'Rounding +$0.25', 'Gross $443.00', 'CPP -$22.00, RRSP -$22.00', 'Take-home $399.00', 'Paid by direct deposit',
  ]);
  assert.deepEqual(payStub(shiftPay('flyer', 4)), ['4.0 h × $25.00/hr = $100.00', 'Gross $100.00', 'Take-home $100.00', 'Paid by direct deposit'], 'cash gigs: no deductions');
  assert.ok(payStub(shiftPay('dev', 8, { style: 'grind', jobLv: 1 })).includes('Adjustments (Grind +20%, job level +10%): +$243.20'));
  assert.ok(payStub(shiftPay('analyst', 8)).some((l) => l.includes('income tax -$48.00')));
});

test('what a shift costs scales with hours from the 4-hour numbers', () => {
  assert.deepEqual(shiftCost(4), { mins: 240, energy: 22, fun: 10, hygiene: 10, xp: 4, skill: 0.25, units: 1 });
  assert.deepEqual(shiftCost(8), { mins: 480, energy: 44, fun: 20, hygiene: 20, xp: 8, skill: 0.5, units: 2 });
  assert.deepEqual(shiftCost(12, 'grind'), { mins: 720, energy: 90, fun: 54, hygiene: 30, xp: 18, skill: 0.75, units: 3 });
  assert.equal(shiftCost(4, 'slack', 4).energy, 4, 'the "tough" perk floors at 4, as before'); assert.equal(shiftCost(8, 'normal', 2).energy, 32);
  assert.equal(shiftCost(4, 'no-such-style').energy, 22); assert.equal(shiftUnits(12), 3);
  assert.equal(energyNeed(4), 25); assert.equal(energyNeed(8), 50); assert.equal(energyNeed(12), 75);
  assert.equal(hoursRefusal(4, 0), null, 'the 4-hour refusal is worded elsewhere'); assert.equal(hoursRefusal(8, 50), null); assert.equal(hoursRefusal(12, 80), null);
  assert.equal(hoursRefusal(8, 49), 'Too tired for a 8-hour shift (needs Energy 50). Pick a shorter shift or sleep first'); assert.ok(hoursRefusal(12, 74));
  assert.equal(shiftQuote('waiter', 8), '8-hour shift · $25.00/hr · take-home about $180 · Energy -44');
  assert.equal(shiftQuote('waiter', 12, { style: 'grind' }), '12-hour shift · $25.00/hr (4.0 h at 1.5×) · take-home about $378 · Energy -90');
});

// ── through the store ──
const realRandom = Math.random;
beforeEach(() => { resetGame(); Math.random = () => 0.9; createCharacter({ name: 'Test', look: 0, traits: [], dream: 'house', start: 'baishizhou' }); Math.random = realRandom; set({ hours: undefined }); });
const rested = () => set({ energy: 95, hunger: 95, fun: 30, social: 30, hygiene: 30, bladder: 95, sick: null, event: { day: 0, id: null } });
const wages = () => get().ledger.filter((l) => l.note.startsWith('Wages'));

test('store: with no hours picked a shift is the same 4 hours and the same money as before', () => {
  takeJob('flyer'); rested(); const t = get().mins, m = get().money; work(); assert.equal(get().shift!.h, undefined); finishShift(null);
  assert.equal(get().money - m, JOBS.flyer.wage * 4); assert.equal(get().mins - t, 240); assert.equal(get().jobShifts, 1); assert.equal(get().xp, 4); assert.equal(get().tally.n.shift, 1);
});

test('store: an 8-hour shift is two 4-hour shifts in pay, clock, XP and counters', () => {
  takeJob('tea'); rested(); setWorkHours(8); assert.equal(get().hours, 8); const t = get().mins, e = get().energy; work(); assert.equal(get().shift!.h, 8); finishShift(null);
  const b = shiftPay('tea', 8), d = deductions('tea', b.gross, 8);
  assert.equal(b.gross, JOBS.tea.wage * 8); assert.equal(wages()[0].amt, d.net); assert.equal(get().gjj, d.rrsp * 2);
  assert.equal(get().mins - t, 480); assert.equal(get().jobShifts, 2); assert.equal(get().shebaoWork, 2); assert.equal(get().xp, 8); assert.equal(get().tally.n.shift, 2);
  assert.ok(get().energy < e - 44 + 0.001, 'costs at least twice the 4-hour energy');
  const sms = get().sms.find((x) => x.text.includes('Pay stub'))!.text;
  assert.ok(sms.includes(`8.0 h × $25.00/hr = $200.00`), sms); assert.ok(sms.includes('Paid by direct deposit'), sms); assert.ok(!sms.includes('Overtime'), sms);
});

test('store: a 12-hour shift pays 4 hours of overtime at time and a half', () => {
  takeJob('flyer'); rested(); setWorkHours(12); const t = get().mins, m = get().money; work(); finishShift(null);
  assert.equal(get().money - m, 25 * 8 + 37.5 * 4); assert.equal(get().mins - t, 720); assert.equal(get().jobShifts, 3);
  const sms = get().sms.find((x) => x.text.includes('Pay stub'))!.text; assert.ok(sms.includes('Overtime 4.0 h × $37.50/hr = $150.00'), sms); assert.ok(get().toast.includes('4.0 h overtime at 1.5×'), get().toast);
});

test('store: long shifts need the energy for them; the choice is ignored when it is not 4, 8 or 12', () => {
  takeJob('flyer'); rested(); setWorkHours(12); set({ energy: 60 }); work(); assert.equal(get().shift, null); assert.match(get().toast, /Too tired for a 12-hour shift/);
  setWorkHours(8); work(); assert.ok(get().shift, '60 energy is enough for 8 hours'); setWorkHours(4); assert.equal(get().hours, 8, 'no changing hours mid-shift'); finishShift(null);
  setWorkHours(6); assert.equal(get().hours, 8); setWorkHours(4); assert.equal(get().hours, 4);
});

test('store: promotion and the CPP month counter carry over when a long shift overshoots', t => {
  const nextDay = workCalendar(t);
  takeJob('tea'); for (let i = 0; i < 3; i++) { nextDay(); rested(); setWorkHours(12); work(); finishShift(null); }
  assert.equal(get().jobShifts, 9); assert.ok(PROMOTE_AT[0] <= 9); assert.equal(get().jobLv, 1); assert.equal(get().shebao, 1); assert.equal(get().shebaoWork, 9 - SHIFTS_PER_MONTH);
});

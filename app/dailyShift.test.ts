import test from 'node:test';
import assert from 'node:assert/strict';
import { cityDayNumber } from './realClock';
import { shiftDurationMs } from './pay';
import { goWork } from './commute';
import { onDuty, pauseShift, pausedWork, rideWaitMs, finishRide, settleWorkedShift, submitShiftTask, setWorkHours, createCharacter, exportSave, finishShift, get, importSave, quitJob, quitShift, resetGame, set, shiftComplete, takeJob, work } from './store';

test('one paid shift per Toronto date survives a job change and restore, including a shift across midnight', t => {
  let now = Date.parse('2026-11-01T03:59:50Z');
  t.mock.method(Date, 'now', () => now);
  resetGame(); createCharacter({ name: 'Tester', look: 1, traits: [], dream: 'house', start: 'bunk' });
  const rested = () => set({ hunger: 95, energy: 95, sick: null, event: { day: 0, id: null } });
  takeJob('flyer'); rested(); work(); quitShift();
  assert.equal(shiftComplete(get()), false);
  work(); const firstDay = cityDayNumber(now);
  now += 20_000; finishShift(null);
  assert.equal(get().lastShiftDay, firstDay); assert.equal(shiftComplete(get()), false);
  rested(); work(); finishShift(null); const cash = get().money;
  finishShift(null); assert.equal(get().money, cash);
  quitJob(); takeJob('tea'); rested(); work(); assert.equal(get().shift, null);
  const saved = exportSave(); resetGame(); assert.equal(importSave(saved), true);
  for (const sameDay of ['2026-11-01T05:30:00Z', '2026-11-01T06:30:00Z', '2026-11-02T04:59:59Z']) {
    now = Date.parse(sameDay); assert.equal(shiftComplete(get()), true);
    work(); assert.equal(get().shift, null);
  }
  now = Date.parse('2026-11-02T05:00:00Z'); rested(); work(); assert.ok(get().shift);
  const legacy = JSON.parse(saved); delete legacy.lastShiftDay;
  resetGame(); assert.ok(importSave(JSON.stringify(legacy))); assert.equal(shiftComplete(get()), false);
});

test('an eight-hour shift waits for payday, issues one itemized cheque, and keeps it on restore', t => {
  let now = Date.parse('2026-11-30T15:00:00Z');
  t.mock.method(Date, 'now', () => now);
  resetGame(); createCharacter({ name: 'Tester', look: 0, traits: [], dream: 'house', start: 'bunk' });
  takeJob('flyer'); set({ hunger: 90, energy: 95, sick: null }); setWorkHours(8);
  work(); const cancelled = get().shift!; quitShift(); work(); const active = get().shift!;
  submitShiftTask(cancelled, null); assert.equal(get().shift?.result, undefined);
  const balance = get().money;
  submitShiftTask(active, null); now += shiftDurationMs(8) - 1; settleWorkedShift();
  assert.equal(get().money, balance); assert.deepEqual(get().paycheques, []);
  now++; settleWorkedShift(); settleWorkedShift();
  const [cheque] = get().paycheques; assert.equal(get().paycheques.length, 1);
  assert.equal(cheque.job, 'flyer'); assert.equal(cheque.hours, 8);
  assert.equal(get().money - balance, cheque.takeHome); assert.ok(cheque.lines.some(line => line.includes('$25.00/hr')));
  const saved = exportSave(); resetGame(); assert.ok(importSave(saved)); assert.deepEqual(get().paycheques, [cheque]);
});

test('normal clock-in uses eight hours and resumes only the remaining work on the same Toronto date', t=>{
  let now=Date.parse('2026-11-30T15:00:00Z');
  t.mock.method(Date,'now',()=>now);
  resetGame();createCharacter({name:'Rina',look:1,traits:[],dream:'house',start:'bunk'});
  takeJob('flyer');set({mode:'street',energy:95,hunger:95,sick:null});
  setWorkHours(4);goWork();assert.equal(get().shift?.h,8);
  assert.equal(get().shift?.until,now+1200000);
  now+=300000;const saved=exportSave();
  resetGame();assert.ok(importSave(saved));now+=600000;
  set({mode:'street',energy:95,hunger:95,sick:null});goWork();
  assert.equal(get().shift?.until,now+900000);
  submitShiftTask(get().shift!,null);now+=899999;settleWorkedShift();assert.equal(get().paycheques.length,0);
  now++;settleWorkedShift();assert.equal(get().paycheques[0].hours,8);assert.equal(get().workProgress,null);
});

test('a meetup break and reload keep only worked minutes and the completed task, with one payday', t => {
  let now = Date.parse('2026-12-07T15:00Z');
  t.mock.method(Date,'now',()=>now);
  resetGame(); createCharacter({name:'Pat',look:0,traits:[],dream:'house',start:'bunk'});
  takeJob('flyer'); set({energy:95,hunger:95,sick:null,mode:'street'});
  const balance = get().money;
  assert.equal(onDuty(get()),false);
  goWork(); const first = get().shift!;
  assert.equal(onDuty(get()),true);
  submitShiftTask(first,1);
  now += 300000; pauseShift();
  assert.equal(onDuty(get()),false);
  assert.equal(pausedWork(get())?.remaining,900000);
  assert.equal(get().money,balance);
  const saved = exportSave(); resetGame(); assert.ok(importSave(saved));
  now += 3600000; settleWorkedShift();
  assert.equal(get().paycheques.length,0);
  goWork();
  assert.deepEqual(get().shift?.result?.answer,1);
  assert.equal(get().shift?.q,first.q);
  assert.equal(get().shift?.until,now+900000);
  now += 899999; settleWorkedShift(); assert.equal(get().paycheques.length,0);
  now++; settleWorkedShift(); settleWorkedShift();
  assert.equal(get().paycheques.length,1);
  assert.equal(get().paycheques[0].hours,8);
  // Returning to a district can also earn a discovery stamp.
  const wages = get().ledger.filter(line=>line.note.startsWith('Wages ('));
  assert.equal(wages.length,1);
  assert.equal(wages[0].amt,get().paycheques[0].takeHome);
});

test('paused work expires at Toronto midnight without wages or penalties', t=>{
  let now = Date.parse('2026-12-08T04:50Z');
  t.mock.method(Date,'now',()=>now);
  resetGame(); createCharacter({name:'Pat',look:0,traits:[],dream:'house',start:'bunk'});
  takeJob('flyer'); set({energy:95,hunger:95,sick:null,mode:'street'});
  const balance = get().money;
  goWork(); submitShiftTask(get().shift!,null); now+=180000; pauseShift();
  now = Date.parse('2026-12-08T05:00Z');
  assert.equal(pausedWork(get()),null); assert.equal(onDuty(get()),false);
  goWork(); assert.equal(get().shift?.until,now+1200000);
  assert.equal(get().money,balance); assert.equal(get().paycheques.length,0);
});

test('delivery breaks retain completed orders and do not pay for time on a visit',t=>{
  let elapsed=0;
  t.mock.method(performance,'now',()=>elapsed);
  resetGame(); createCharacter({name:'Pat',look:0,traits:[],dream:'house',start:'bunk'});
  set({job:'rider',energy:95,hunger:95,sick:null,mode:'street'});
  work(8); set({ride:{...get().ride!,n:3}});
  elapsed+=240000; pauseShift();
  assert.equal(onDuty(get()),false);
  elapsed+=2000000; finishRide();
  assert.equal(get().paycheques.length,0);
  work(8); assert.equal(get().ride?.n,3); assert.equal(rideWaitMs(),960000);
  elapsed+=960000; finishRide(); assert.equal(get().paycheques.length,1);
});

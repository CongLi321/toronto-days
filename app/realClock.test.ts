// 现实里的钟：多伦多时间（冬令时 UTC−5，夏令时 UTC−4）的钟点、星期算得对；测试里（没有浏览器）钟点还是游戏自己的，规则的测试才不看墙上的钟。
// The city's clock is Toronto time with daylight saving, computed without Intl (server/cityClock.mjs), so every machine agrees.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { CLOCK_ZONE, cityDayNumber, cityHour, cityMinuteOfDay, cityWeekday, realClockOn, todOf, torontoOffsetMin, weekName, worldMins } from './realClock';
import { cityDate, cityDay, torontoOffsetMin as serverOffset } from '../server/cityClock.mjs';
import { cityDow, cityHour as residentsHour, cityWeekend } from './residents';
import { cityYmd } from './tally';
import { monthDay } from './phone/ui';

test('winter: Toronto is UTC−5 — noon EST is 17:00 UTC in November; midnight, the minute before it, far-away instants', () => {
  assert.equal(torontoOffsetMin(Date.UTC(2026, 10, 26, 17, 0)), -300);
  assert.equal(cityMinuteOfDay(Date.UTC(2026, 10, 26, 17, 0, 0)), 12 * 60, '17:00 UTC = noon in Toronto');
  assert.equal(cityMinuteOfDay(Date.UTC(2026, 10, 27, 5, 0, 0)), 0, '05:00 UTC = midnight in Toronto');
  assert.equal(cityMinuteOfDay(Date.UTC(2026, 10, 27, 4, 59, 30)), 23 * 60 + 59.5);
  assert.equal(cityMinuteOfDay(0), 19 * 60, '1970-01-01 00:00 UTC was 7 p.m. the evening before'); assert.equal(cityMinuteOfDay(-3600000), 18 * 60);
  assert.equal(cityHour(Date.UTC(2026, 0, 15, 13, 30)), 8.5); assert.equal(cityHour(Date.UTC(2026, 11, 31, 23, 0)), 18);
});

test('summer: Toronto is UTC−4 — a July noon EDT is 16:00 UTC', () => {
  assert.equal(torontoOffsetMin(Date.UTC(2026, 6, 15, 16, 0)), -240);
  assert.equal(cityMinuteOfDay(Date.UTC(2026, 6, 15, 16, 0)), 12 * 60); assert.equal(cityMinuteOfDay(Date.UTC(2026, 6, 15, 4, 0)), 0, 'midnight EDT is 04:00 UTC');
  assert.equal(cityHour(Date.UTC(2026, 6, 15, 23, 30)), 19.5);
  assert.equal(cityDay(Date.UTC(2026, 6, 15, 3, 59)), '2026-07-14'); assert.equal(cityDay(Date.UTC(2026, 6, 15, 4, 0)), '2026-07-15');
  assert.equal(cityYmd(Date.UTC(2026, 6, 15, 3, 59)), 20260714); assert.equal(cityYmd(Date.UTC(2026, 6, 15, 4, 0)), 20260715);
});

test('the two switches: second Sunday of March at 02:00 (→ 03:00), first Sunday of November at 02:00 (→ 01:00)', () => {
  /* 2026: March 8 and November 1. Spring forward at 07:00 UTC: 01:59:59 EST, then 03:00:00 EDT */
  const spring = Date.UTC(2026, 2, 8, 7, 0, 0);
  assert.equal(torontoOffsetMin(spring - 1), -300); assert.equal(torontoOffsetMin(spring), -240);
  assert.equal(cityMinuteOfDay(spring - 60000), 60 + 59, '01:59 EST'); assert.equal(cityMinuteOfDay(spring), 3 * 60, 'the next minute is 03:00 EDT: 02:xx does not exist that night');
  /* Fall back at 06:00 UTC: 01:59:59 EDT, then 01:00:00 EST (the hour from 1 to 2 happens twice) */
  const fall = Date.UTC(2026, 10, 1, 6, 0, 0);
  assert.equal(torontoOffsetMin(fall - 1), -240); assert.equal(torontoOffsetMin(fall), -300);
  assert.equal(cityMinuteOfDay(fall - 60000), 60 + 59, '01:59 EDT'); assert.equal(cityMinuteOfDay(fall), 60, 'then 01:00 EST again');
  /* other years: the Sundays move, the rule does not */
  for (const [y, mar, nov] of [[2024, 10, 3], [2025, 9, 2], [2027, 14, 7], [2028, 12, 5], [2030, 10, 3]] as const) {
    assert.equal(new Date(Date.UTC(y, 2, mar)).getUTCDay(), 0); assert.equal(new Date(Date.UTC(y, 10, nov)).getUTCDay(), 0);
    assert.equal(torontoOffsetMin(Date.UTC(y, 2, mar, 6, 59, 59)), -300, `${y}-03-${mar}`); assert.equal(torontoOffsetMin(Date.UTC(y, 2, mar, 7, 0, 0)), -240);
    assert.equal(torontoOffsetMin(Date.UTC(y, 10, nov, 5, 59, 59)), -240, `${y}-11-${nov}`); assert.equal(torontoOffsetMin(Date.UTC(y, 10, nov, 6, 0, 0)), -300);
    assert.equal(torontoOffsetMin(Date.UTC(y, 0, 1)), -300); assert.equal(torontoOffsetMin(Date.UTC(y, 5, 21)), -240); assert.equal(torontoOffsetMin(Date.UTC(y, 11, 31, 23, 59)), -300);
  }
  /* every instant of a year gets one of the two offsets, and the clock never jumps except at the two switches */
  let jumps = 0; for (let t = Date.UTC(2026, 0, 1), prev = torontoOffsetMin(t); t < Date.UTC(2027, 0, 1); t += 3600000) { const o = torontoOffsetMin(t); assert.ok(o === -300 || o === -240); if (o !== prev) jumps++; prev = o; }
  assert.equal(jumps, 2);
  for (const bad of [NaN, Infinity, -Infinity]) assert.equal(torontoOffsetMin(bad), -300);
});

test('weekday: 26 November 2026 is a Thursday; the day turns over at Toronto midnight, winter and summer', () => {
  assert.equal(cityWeekday(Date.UTC(2026, 10, 26, 17, 0, 0)), 3, 'Thursday noon');
  assert.equal(cityWeekday(Date.UTC(2026, 10, 27, 4, 59, 0)), 3, 'Thursday 23:59 is still Thursday');
  assert.equal(cityWeekday(Date.UTC(2026, 10, 27, 5, 0, 0)), 4, 'Friday 00:00');
  assert.equal(cityWeekday(Date.UTC(2026, 10, 23, 5, 0, 0)), 0, 'Monday 00:00'); assert.equal(cityWeekday(Date.UTC(2026, 10, 23, 4, 59, 0)), 6, 'a minute earlier it is still Sunday');
  assert.equal(cityWeekday(Date.UTC(2026, 6, 15, 3, 59)), 1, 'summer: Tuesday 23:59 EDT'); assert.equal(cityWeekday(Date.UTC(2026, 6, 15, 4, 0)), 2, 'Wednesday 00:00 EDT');
  assert.equal(cityWeekday(0), 2, '1970-01-01 00:00 UTC was still Wednesday evening in Toronto'); assert.equal(cityWeekday(5 * 3600000), 3, 'Thursday from 05:00 UTC');
  for (let d = 0; d < 14; d++) assert.equal(cityWeekday(Date.UTC(2026, 10, 23 + d, 17)), d % 7);
  assert.equal(cityDayNumber(Date.UTC(2026, 10, 27, 5, 0)) - cityDayNumber(Date.UTC(2026, 10, 27, 4, 59)), 1);
  /* the day of the fall switch is 25 hours long, the day of the spring switch 23: still exactly one day number each */
  assert.equal(cityDayNumber(Date.UTC(2026, 10, 2, 5, 0)) - cityDayNumber(Date.UTC(2026, 10, 1, 4, 0)), 1); assert.equal(cityDayNumber(Date.UTC(2026, 2, 9, 4, 0)) - cityDayNumber(Date.UTC(2026, 2, 8, 5, 0)), 1);
});

test('one clock everywhere: residents, the phone\'s date, the achievement date and the server all read the city clock', () => {
  for (const ms of [0, 1e12, Date.UTC(2030, 0, 1), Date.UTC(2026, 10, 26, 13, 37), Date.UTC(2026, 6, 4, 2, 15), Date.UTC(2026, 2, 8, 7, 0), Date.UTC(2026, 10, 1, 5, 59)]) {
    const m = cityMinuteOfDay(ms); assert.ok(m >= 0 && m < 1440);
    assert.equal(residentsHour(ms), cityHour(ms), 'the residents\' routine runs on the same clock'); assert.ok(Math.abs(m / 60 - residentsHour(ms)) < 1e-9);
    assert.equal(cityDow(ms), (cityWeekday(ms) + 1) % 7, 'residents count Sunday as 0'); assert.equal(cityWeekend(ms), cityWeekday(ms) >= 5);
    assert.equal(serverOffset(ms), torontoOffsetMin(ms)); assert.equal(+cityDay(ms).replace(/-/g, ''), cityYmd(ms)); assert.equal(cityDate(ms).getTime(), ms + torontoOffsetMin(ms) * 60000);
  }
  assert.equal(monthDay(Date.UTC(2026, 10, 27, 4, 59)), 'Nov 26'); assert.equal(monthDay(Date.UTC(2026, 10, 27, 5, 0)), 'Nov 27'); assert.equal(monthDay(Date.UTC(2026, 6, 1, 3, 59)), 'Jun 30');
  /* the server's daily keys (stats, ad cooldown day, mail cap, backup file names) use the same helper: they roll over at Toronto midnight. Nothing adds eight hours any more */
  const read = (f: string) => readFileSync(join(import.meta.dirname, f), 'utf8');
  for (const f of ['../server/index.mjs', '../server/mailer.mjs', '../server/adminops.mjs']) { const src = read(f); assert.match(src, /from '\.\/cityClock\.mjs'/, f); assert.ok(!/\+ 8 \* 3600e3/.test(src), f + ' still adds eight hours'); }
  for (const f of ['realClock.ts', 'residents.ts', 'tally.ts', 'phone/ui.tsx', 'residentChat.ts']) assert.ok(!/BJ_OFFSET|bjHour|bjMinuteOfDay|bjWeekday|bjYmd|'beijing'|\+ 8\) \/ 24|\+ 8 \* 3600/.test(read(f)), f + ' still has the old clock');
});

test('测试里不看墙上的钟：钟点就是游戏时间的钟点，天数不动', () => {
  assert.equal(realClockOn(), false);
  assert.equal(CLOCK_ZONE, 'toronto', 'the default is the city\'s own clock (Toronto time): the same one the residents live by');
  for (const ms of [0, Date.now(), Date.UTC(2026, 10, 26, 16)]) {
    assert.equal(todOf(3 * 1440 + 615, ms), 615); assert.equal(todOf(0, ms), 0); assert.equal(todOf(1439.5, ms), 1439.5); assert.equal(todOf(-30, ms), 1410);
    assert.equal(worldMins(3 * 1440 + 615, ms), 3 * 1440 + 615); assert.equal(weekName('Tue', ms), 'Tue');
  }
  assert.equal(worldMins(5 * 1440 + 23 * 60), 5 * 1440 + 23 * 60);
});

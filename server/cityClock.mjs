// The city's clock: Toronto time (America/Toronto), with daylight saving, computed by plain arithmetic.
// One copy for both sides: the web page imports it through app/realClock.ts, the ws server imports it directly.
// No Intl and no system time zone: the browser, the server and the tests always agree, whatever machine they run on.
// Rule (in force since 2007): UTC−5 in winter (EST); UTC−4 (EDT) from the second Sunday of March, 02:00 local, to the first Sunday of November, 02:00 local.

/** Day of the month of the n-th Sunday of a month (month: 0 = January) */
const nthSunday = (year, month, n) => 1 + ((7 - new Date(Date.UTC(year, month, 1)).getUTCDay()) % 7) + (n - 1) * 7;
/**
 * How many minutes Toronto's clock is ahead of UTC at this instant (ms since 1970): −300 in winter, −240 during daylight saving.
 * The clocks change at 02:00 local: 07:00 UTC in March (02:00 EST becomes 03:00 EDT), 06:00 UTC in November (02:00 EDT becomes 01:00 EST).
 * @param {number} ms
 * @returns {number}
 */
export function torontoOffsetMin(ms) {
  if (!Number.isFinite(ms)) return -300;
  const y = new Date(ms).getUTCFullYear();
  return ms >= Date.UTC(y, 2, nthSunday(y, 2, 2), 7) && ms < Date.UTC(y, 10, nthSunday(y, 10, 1), 6) ? -240 : -300;
}
/**
 * This instant on Toronto's wall clock, as a Date whose UTC fields read the local time (use getUTC* / toISOString on it).
 * @param {number} ms
 * @returns {Date}
 */
export const cityDate = (ms) => new Date(ms + torontoOffsetMin(ms) * 60000);
/**
 * The date in Toronto, like "2026-11-27": the key the server's daily counters roll over on (at Toronto midnight).
 * @param {number} ms
 * @returns {string}
 */
export const cityDay = (ms) => cityDate(ms).toISOString().slice(0, 10);

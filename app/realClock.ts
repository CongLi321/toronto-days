// Toronto time drives the HUD, venue hours and residents' schedules. Lighting stays in daylight.
// Elapsed game days control needs and rent. Tests can switch the clock to simulation time.
// The offset itself lives in server/cityClock.mjs (plain arithmetic, no Intl), so the web page, the ws server and the tests share one copy.
import { torontoOffsetMin } from '../server/cityClock.mjs';

export { torontoOffsetMin };
const WEEK = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
/** The city's wall clock at this instant, in minutes since 1970 (local): UTC minutes plus Toronto's offset (−300 in winter, −240 in summer) */
export const cityMinutes = (ms: number): number => ms / 60000 + torontoOffsetMin(ms);
/** 这个时刻（毫秒）是多伦多时间一天里的第几分钟（0 到 1440，带小数） */
export const cityMinuteOfDay = (ms: number): number => ((cityMinutes(ms) % 1440) + 1440) % 1440;
/** The hour on the city's clock, 0–24 with a fraction (19.5 = half past seven in the evening) */
export const cityHour = (ms: number): number => cityMinuteOfDay(ms) / 60;
/** How many whole days since 1970-01-01 on the city's calendar: changes at Toronto midnight */
export const cityDayNumber = (ms: number): number => Math.floor(cityMinutes(ms) / 1440);
/** 这个时刻是多伦多时间星期几：0 = 周一 … 6 = 周日（1970-01-01 是周四） */
export const cityWeekday = (ms: number): number => (((cityDayNumber(ms) + 3) % 7) + 7) % 7;

/** 按哪里的钟：'toronto' = the city's own clock (Toronto time)，全世界的玩家看到同一个钟点，和居民的作息对得上；'local' = 玩家自己设备上的钟。
    改成 'local' 的话，不在多伦多时区的玩家看到的钟点和居民的作息会对不上（居民一直按多伦多时间过日子） */
export const CLOCK_ZONE = 'toronto' as 'toronto' | 'local';
const realTod = (ms: number): number => { if (CLOCK_ZONE === 'toronto') return cityMinuteOfDay(ms); const d = new Date(ms); return d.getHours() * 60 + d.getMinutes() + d.getSeconds() / 60; };
const realWeekday = (ms: number): number => (CLOCK_ZONE === 'toronto' ? cityWeekday(ms) : (new Date(ms).getDay() + 6) % 7);
/** 现在是不是按现实的钟走 */
export function realClockOn(): boolean {
  if (typeof window === 'undefined') return false;
  return !(process.env.NODE_ENV !== 'production' && (window as unknown as { __simClock?: boolean }).__simClock);
}
/** “现在是一天里的第几分钟”：按现实的钟；不按现实的钟的时候（测试里），就是游戏时间的钟点。simMins 是游戏时间（分钟） */
export const todOf = (simMins: number, ms: number = Date.now()): number => (realClockOn() ? realTod(ms) : ((simMins % 1440) + 1440) % 1440);
/** 给只认“游戏分钟”的函数用（算钟点和营业时间）：天数还是游戏的，钟点换成现实的 */
export const worldMins = (simMins: number, ms: number = Date.now()): number => Math.floor(simMins / 1440) * 1440 + todOf(simMins, ms);
/** 屏幕上显示的星期：按现实的钟就是今天真的星期几；不然用游戏里算的那个 */
export const weekName = (simWeek: string, ms: number = Date.now()): string => (realClockOn() ? WEEK[realWeekday(ms)] : simWeek);

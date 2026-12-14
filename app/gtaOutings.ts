/** A lap is scored on the same clock on fast and slow devices. A pedal stroke adds
 * three metres over the following beat, with at most one stroke per beat. */
export const LAP_METRES = 250;
export const BEAT_MS = 800;
export const strokeBeat = (ms: number) => Math.round(ms / BEAT_MS);
export const inCadence = (ms: number) => ms >= 0 && Math.abs(ms - strokeBeat(ms) * BEAT_MS) <= 150;
export const metresAt = (ms: number, strokes: readonly number[]) =>
  Math.max(0, ms) / 80 + strokes.reduce((extra, at) => extra + 3 * Math.min(1, Math.max(0, ms - at) / BEAT_MS), 0);
export function finishTime(strokes: readonly number[]) {
  let low = 0, high = 20000;
  while (high - low > 1) {
    const mid = Math.floor((low + high) / 2);
    if (metresAt(mid, strokes) >= LAP_METRES) high = mid;
    else low = mid;
  }
  return high;
}
export function challengeTime(raw: string | null) {
  if (!raw || !/^\d{5}$/.test(raw)) return null;
  const ms = Number(raw);
  return ms >= 14000 && ms <= 20000 ? ms : null;
}
export const seconds = (ms:number) => (ms / 1000).toFixed(2) + ' s';
const torontoMonth = new Intl.DateTimeFormat('en-CA',{timeZone:'America/Toronto',month:'numeric'});
export function rinkSeason(date = new Date()) {
  const month = Number(torontoMonth.format(date));
  return month === 12 || month <= 3;
}
// The museum's collection catalogue: https://www.canadianautomotivemuseum.com/canadian-cars
export const exhibits = [
  {id:'galt', name:'Galt Gas-Electric', year:1914, colour:'#263e65', clue:'A tall brass radiator and carriage wheels hide an early gasoline-electric drive.'},
  {id:'special', name:'McLaughlin Special', year:1922, colour:'#b83834', clue:'A long red bonnet, a low windscreen and two seats built for speed.'},
  {id:'bricklin', name:'Bricklin SV-1', year:1975, colour:'#f69041', clue:'A wedge-shaped body, black bumpers and gull-wing doors from New Brunswick.'},
] as const;
export type Exhibit = (typeof exhibits)[number];
export const decadeOf = (year:number) => Math.floor(year / 10) * 10;


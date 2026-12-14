// The words of the "Who runs Toronto" sheet (GovSheet.tsx): the seats by level, and two small lines. No React, no styles: gov.test.ts reads it.
import type { GovSeat } from './net';

/** The seats, by level. The ids are the server's (gov.mjs SEATS) */
export const LEVELS: { title: string; seats: [id: string, icon: string, name: string, what: string][] }[] = [
  { title: 'The city', seats: [
    ['mayor', '🏙️', 'Mayor of Toronto', 'Represent Toronto from City Hall on Queen Street West.'],
    ['council', '🪑', 'City councillors', 'One for each of the 25 wards. They vote on transit, housing, parks and the city budget.'],
    ['trustee', '📚', 'School board trustees', 'Elected by ward to run the public schools.'],
  ] },
];
/** "3 d 4 h", "5 h 20 min", "12 min": how long until the week's race is counted */
export function untilText(ms: number): string {
  const m = Math.max(0, Math.round(ms / 60000)), d = Math.floor(m / 1440), h = Math.floor((m % 1440) / 60);
  return d > 0 ? `${d} d ${h} h` : h > 0 ? `${h} h ${m % 60} min` : `${m} min`;
}
/** The pill on the right of a seat: who holds it (one name, or how many of how many seats are filled), or "Open seat" */
export function holderText(s: GovSeat | undefined): string {
  if (!s || !s.holders.length) return 'Open seat';
  return s.n === 1 ? s.holders[0].name : `${s.holders.length} of ${s.n} seats filled`;
}

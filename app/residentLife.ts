// The residents' own game (2026-11-28, owner's request: the 300 should play like players, not stand around like NPCs).
// Each of the 300 started their Toronto Days on a day of their own, plays some days and not others, earns by their job, and climbs the same ladder a player
// climbs (bigGoal.ts nextRung: first home → car → pay off the mortgage → next home … → a house with a yard), paying exactly what the store charges.
// What comes out is what other players can see of a player: day count, net worth, homes, car, a "Show" (showOff.ts) and the good news they posted.
//
// Pure arithmetic, like residents.ts: everything is worked out from the resident's number and the city's calendar day, so every device gets the same answer;
// nothing is stored, nothing goes to the server. They stay residents: the Rich List and the feed mark their rows as residents in code (no server id, no "Add friend"),
// and the online count never includes them.
import { CARS, DOWN_RATE, LOAN_INTEREST, LOAN_WEEKS, homePrice } from './data';
import { bragLine, BRAG_TAG } from './brag';
import { nextRung, type RungWallet } from './bigGoal';
import { PLOT_MIN } from './plots';
import { cityDayNumber } from './realClock';
import { RESIDENT_COUNT, h01, residents, type Resident } from './residents';
import type { Show } from './showOff';

/** The calendar day (city day number) the town's clock counts from: 2026-11-28. Everyone had started before it, some months before */
export const LIFE_EPOCH = 20785;
/** How far back the earliest started (calendar days before the epoch) */
const FIRST_START = 120;
/** The longest a resident's game can be simulated (game days); nobody gets there for years */
const MAX_DAYS = 2400;

export type LifeKind = 'home' | 'car' | 'loan' | 'plot';
export interface LifeEvent { kind: LifeKind; id: string; /** the game day it happened */ day: number; /** the real moment it happened (ms), for the feed */ t: number; /** a trade-up, not the first car */ swap?: boolean }
export interface Life {
  /** Day N in Toronto (the game day count, like a player's) */ day: number;
  worth: number; money: number; owns: string[]; home: string; car: string | null; loan: number; plots: number;
  /** what they did, oldest first (only up to now) */ events: LifeEvent[];
}

/** Rough hourly pay of a real-life job, in the game's money: what a shift of theirs is worth */
export function wageOf(job: string): number {
  if (/developer|engineer|analyst|product manager|devops/i.test(job)) return 95;
  if (/accountant|realtor|nurse|teacher|designer|mechanic|GO train operator|bus driver|financial|hr |sales rep|tutor/i.test(job)) return 52;
  if (/student|new grad|retired|nanny/i.test(job)) return 20;
  return 28;
}
/** Their pace: how often they play (share of calendar days) and how many game days a session covers */
const paceOf = (i: number) => ({ often: 0.18 + h01(i, 801) * 0.72, per: 1 + Math.floor(h01(i, 802) * 4) });
/** The calendar day they started (before the epoch) */
export const startOf = (i: number): number => LIFE_EPOCH - 1 - Math.floor(Math.pow(h01(i, 800), 0.8) * FIRST_START);

/** How many game days resident i had played by the end of calendar day `cal` (0 before they started), and on which calendar day each game day was reached */
function playedBy(i: number, cal: number, at?: number[]): number {
  const s = startOf(i), { often, per } = paceOf(i); let n = 0;
  for (let c = s; c <= cal && n < MAX_DAYS; c++) {
    if (c !== s && h01(i * 37 + 5, c) >= often) continue; /* they always play on the first day */
    const got = c === s ? 1 + per : 1 + Math.floor(h01(i * 41 + 7, c) * per);
    for (let k = 0; k < got && n < MAX_DAYS; k++) { n++; if (at) at[n] = c; }
  }
  return n;
}

interface Run { w: RungWallet; events: { kind: LifeKind; id: string; day: number; swap?: boolean }[] }
/** Play resident r's game from day 1 to game day `days`, the way a player would: work, save, and do the next thing on the ladder as soon as it is affordable */
function play(r: Resident, days: number): Run {
  const wage = wageOf(r.job) * (0.85 + h01(r.i, 803) * 0.3), save = 0.42 + h01(r.i, 804) * 0.2; /* some spend more of their pay than others */
  const daily = Math.round(wage * 8 * save);
  const w: RungWallet = { money: 400 + Math.floor(h01(r.i, 805) * 1600), bank: 0, gjj: 0, owns: [], loan: 0, loanPay: 0, owed: 0, goal: null, car: null, plots: [] };
  const events: Run['events'] = [];
  for (let d = 1; d <= days; d++) {
    w.money += daily;
    if (d % 7 === 0 && w.loan > 0) { const p = Math.min(w.loanPay, w.loan); w.money -= p; w.loan -= p; if (w.loan <= 0) { w.loan = 0; w.loanPay = 0; } }
    for (let k = 0; k < 3; k++) { /* at most a few things a day, as a player would */
      const g = nextRung(w); if (!g || !g.ready) break;
      if (g.kind === 'home') {
        const price = homePrice(g.id), down = Math.round(price * DOWN_RATE), loan = Math.round((price - down) * (1 + LOAN_INTEREST));
        w.money -= down; w.owns = [...w.owns, g.id]; w.loan = loan; w.loanPay = Math.ceil(loan / LOAN_WEEKS);
      } else if (g.kind === 'car') { events.push({ kind: 'car', id: g.id, day: d, swap: !!w.car }); w.money -= g.price; w.car = g.id; continue; }
      else if (g.kind === 'loan') { w.money -= w.loan; w.loan = 0; w.loanPay = 0; }
      else { w.money -= PLOT_MIN; w.plots = [1]; }
      events.push({ kind: g.kind, id: g.id, day: d });
    }
  }
  return { w, events };
}

const CACHE = new Map<string, Life>();
/** Resident i's game as of this moment (ms). Same moment, same answer on every device; kept per calendar day */
export function lifeOf(i: number, ms: number): Life | null {
  const r = residents()[i]; if (!r || !Number.isInteger(i) || i >= RESIDENT_COUNT) return null;
  const cal = cityDayNumber(ms), key = i + ':' + cal, hit = CACHE.get(key); if (hit) return hit;
  const at: number[] = [], days = Math.max(1, playedBy(i, cal, at)), { w, events } = play(r, days);
  /* the real moment of each event: on the calendar day that game day was reached, at an hour of their own in the afternoon or evening */
  const when = (day: number, n: number) => (at[day] ?? cal) * 86400000 + Math.floor((13 + h01(i * 13 + n, day) * 10) * 3600000);
  const homes = w.owns, home = homes[homes.length - 1] || '';
  /* the same sum as worthOf in store.ts: cash + homes at their price + the car at 70% + the yard house at what it cost − the mortgage */
  const worth = Math.round(w.money + homes.reduce((a, id) => a + homePrice(id), 0) + carWorth(w.car) + w.plots.length * PLOT_MIN - w.loan);
  const life: Life = { day: days, worth: Math.max(0, worth), money: Math.round(w.money), owns: homes, home, car: w.car, loan: w.loan, plots: w.plots.length,
    events: events.map((e, n) => ({ ...e, t: offsetMs(when(e.day, n)) })).filter((e) => e.t <= ms) };
  if (CACHE.size > 2000) CACHE.clear();
  CACHE.set(key, life); return life;
}
/* worthOf in store.ts counts a car at 70% of its list price */
const carWorth = (car: string | null) => (car && CARS[car] ? Math.round(CARS[car].price * 0.7) : 0);
/** The city's calendar days start at Toronto midnight: cityDayNumber counts minutes in Toronto time, so a day × 86400000 is that day's Toronto midnight shifted by the UTC offset.
 *  Close enough for "posted this afternoon": shift by five hours (EST) so the hours read as Toronto hours. */
const offsetMs = (t: number) => t + 5 * 3600000;

/** What other players see of them (showOff.ts Show), the same nine keys a player reports */
export function showOfLife(l: Life): Show {
  return { home: l.home, own: l.home ? 1 : 0, homes: l.owns.length, plots: l.plots, car: l.car || '', eb: 0, tl: Math.min(6, Math.floor(l.day / 40)), ach: Math.min(57, Math.floor(l.day / 6) + l.events.length * 2), tid: '' };
}

/** A resident row of the Rich List, in the shape of the server's rows (net.ts Rank). The id is the resident id (r7), never a player id */
export interface ResidentRank { id: string; name: string; worth: number; day: number; job: string; on: boolean; show: Show; resident: number }
export function residentRanks(ms: number): ResidentRank[] {
  const out: ResidentRank[] = [];
  for (const r of residents()) { const l = lifeOf(r.i, ms); if (l) out.push({ id: r.id, name: r.name, worth: l.worth, day: l.day, job: r.job.slice(0, 16), on: false, show: showOfLife(l), resident: r.i }); }
  return out.sort((a, b) => b.worth - a.worth || a.resident - b.resident);
}

// ── Their posts on Chirp (the public feed) ──
/** What a resident posts besides good news: the small stuff of a day in the game, like a player's posts. Original lines, no prices stated as real facts */
const DAILY: [string, string][] = [
  ['Commute', 'Lakeshore West was packed again this morning. Made it to work with one minute to spare.'], ['Food & Drink', 'Found a new shawarma spot two blocks from my place. Extra garlic sauce, no regrets.'],
  ['Weekend', 'Walked the boardwalk at Woodbine Beach today. The lake was flat as glass.'], ['Rants', 'Who keeps parking their e-bike right in front of the door downstairs?'],
  ['Money', 'Payday. Moved half of it straight into savings before I could spend it.'], ['Renting', 'Landlord finally fixed the heat. Only took three emails and a phone call.'],
  ['Food & Drink', 'Tried the dumplings in Chinatown everyone keeps talking about. They were right.'], ['Commute', 'Streetcar short-turned again. Walked the rest of the way in the slush.'],
  ['Weekend', 'Sunset from Sugar Beach, CN Tower lit up purple. Worth the walk.'], ['Money', 'Picked up an extra shift this week. Tired, but the savings bar finally moved.'],
  ['Rants', 'Freezing rain, again. My boots have given up.'], ['Food & Drink', 'Bubble tea, half sugar, less ice. The only way to get through a long shift.'],
  ['Weekend', 'Pacific Mall on a Saturday: lost two hours and found a phone case I did not need.'], ['Renting', 'Viewed a basement place today. "Bright and spacious" was doing a lot of work.'],
  ['Commute', 'Missed my bus by ten seconds and watched it pull away. Classic.'], ['Weekend', 'Hiked up from Bluffer\'s Park. Legs will be sore for days, views were worth it.'],
  ['Money', 'Saving for a down payment is a slow game. Still on track though.'], ['Food & Drink', 'Peameal bacon sandwich at St. Lawrence Market. Should have come here months ago.'],
  ['Rants', 'The guy upstairs has started learning the drums. At 11 p.m.'], ['Weekend', 'Ferry to the Islands and back. Felt like a holiday for the price of a ticket.'],
];
export interface ResidentPost { id: string; uid: string; name: string; app: 'red'; text: string; tag: string; t: number; img: ''; likes: number; liked: boolean; comments: never[]; official: false; resident: number }
/** How many likes a resident post has by now: a few in the first hours, then it levels off */
const likesAt = (seed: number, t: number, ms: number, good: boolean) => { const h = Math.max(0, (ms - t) / 3600000), top = (good ? 6 : 2) + Math.floor(h01(seed, 7) * (good ? 18 : 9)); return Math.min(top, Math.floor(top * (1 - Math.exp(-h / 3)))); };
/** The residents' public posts from the last `days` calendar days, newest first. Good news comes from their game (lifeOf events), the rest from DAILY */
export function residentPosts(ms: number, days = 3, max = 40): ResidentPost[] {
  const cal = cityDayNumber(ms), out: ResidentPost[] = [];
  for (const r of residents()) {
    const l = lifeOf(r.i, ms); if (!l) continue;
    for (const e of l.events) if (e.t > ms - days * 86400000) {
      const text = e.kind === 'plot' ? bragLine('plot', '', e.day) : bragLine(e.kind, e.id, e.day, !!e.swap); if (!text) continue;
      const id = `rp:${r.i}:${e.kind}:${e.day}`, seed = r.i * 97 + e.day;
      out.push({ id, uid: r.id, name: r.name, app: 'red', text, tag: BRAG_TAG, t: e.t, img: '', likes: likesAt(seed, e.t, ms, true), liked: false, comments: [], official: false, resident: r.i });
    }
    /* about one everyday post every eight days each, on a day they played */
    for (let c = cal - days + 1; c <= cal; c++) {
      if (c < startOf(r.i) || h01(r.i * 59 + 3, c) >= 0.12) continue;
      const t = offsetMs(c * 86400000 + Math.floor((8 + h01(r.i * 61, c) * 15) * 3600000)); if (t > ms) continue;
      const [tag, text] = DAILY[Math.floor(h01(r.i * 67, c) * DAILY.length)];
      out.push({ id: `rp:${r.i}:d:${c}`, uid: r.id, name: r.name, app: 'red', text, tag, t, img: '', likes: likesAt(r.i * 13 + c, t, ms, false), liked: false, comments: [], official: false, resident: r.i });
    }
  }
  return out.sort((a, b) => b.t - a.t).slice(0, max);
}

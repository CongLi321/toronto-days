// What a car costs at the Auto Mall (2026-11-28): the checkout breakdown, the weekly running costs, the compare table and the spec lines on the inspection card.
// Pure maths and words, no store, no browser: store.ts buyCar charges exactly carQuote(...).total, bigGoal.ts counts towards the same total, and carShop.test.ts pins the numbers.
//
// The rules (all amounts in dollars, rounded to the cent):
//   trade-in       your current car is bought back at 70% of its list price (as it always was), and comes off the price before tax, as in Ontario;
//   HST            13% of (price − trade-in), never below zero;
//   licence        LICENCE_FEE flat: Ontario plates, registration and the permit sticker;
//   insurance      the first week's premium, paid at the counter; after that the same premium comes off every week with the rent (store.ts);
//   total today    price − trade-in + HST + licence + first week of insurance. A cheaper car than your trade-in can make it negative: you get money back.
// Financing: none. The game's only loans are the home mortgage (homes only, one at a time) and the 7-day small loan (at most $5,000), so cars are cash only (FINANCE_NOTE).
import { CARS, PARKING_FEE } from './data';
import { CAR_MODELS } from './carModels';

export const HST_RATE = 0.13, LICENCE_FEE = 120, TRADE_IN_RATE = 0.7;
/** Weeks per month, for "per month" figures */
export const WEEKS_PER_MONTH = 52 / 12;
export const FINANCING = false;
export const FINANCE_NOTE = 'Cash only. Bay Street Bank\'s mortgages are for homes and its small loans stop at $5,000 for a week, so there is no car loan: you pay the total today in full.';

const has = (id: unknown): id is string => typeof id === 'string' && Object.hasOwn(CARS, id);
/** Round to the cent */
export const cents = (n: number): number => Math.round((Number.isFinite(n) ? n : 0) * 100) / 100;
/** $12,345.67 (negative: −$12.00) */
export const fmtMoney = (n: number): string => { const v = cents(n); return (v < 0 ? '−' : '') + '$' + Math.abs(v).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }); };

/** Weekly insurance premium for a model: a base plus a slice of the price, to the dollar */
export const insWeek = (id: string): number => (has(id) ? Math.round(25 + CARS[id].price * 0.0012) : 0);
/** What your current car is worth as a trade-in (the same 70% the dealer pays when you just sell it) */
export const tradeInOf = (have: string | null | undefined): number => (has(have) ? Math.round(CARS[have].price * TRADE_IN_RATE) : 0);

export const USED_CARS: Readonly<Record<string, { year: number; km: number; price: number }>> = {
  mini: { year: 2020, km: 87400, price: 13750 },
  ev: { year: 2022, km: 56100, price: 31900 },
  minivan: { year: 2021, km: 94500, price: 38500 },
  suv: { year: 2023, km: 42800, price: 51900 },
  pickup: { year: 2021, km: 73500, price: 65800 },
  audi: { year: 2022, km: 68800, price: 94700 },
  bmw: { year: 2021, km: 54900, price: 116800 },
  lux: { year: 2023, km: 43200, price: 149500 },
};

export interface Quote {
  id: string; price: number; tradeIn: number; /** price − trade-in (can be negative) */ net: number; hst: number; licence: number;
  /** the first week's premium, paid today */ insurance: number; total: number;
  /** after today: insurance every week, parking every time you drive somewhere */ weekly: number; parking: number;
}
/** The checkout sheet for model id, when you currently drive `have` (null: your first car) */
export function carQuote(id: string, have: string | null | undefined = null, used = false): Quote | null {
  if (!has(id) || (used && !Object.hasOwn(USED_CARS, id))) return null;
  const price = used ? USED_CARS[id].price : CARS[id].price, tradeIn = have && have !== id ? tradeInOf(have) : 0, net = price - tradeIn;
  const hst = cents(Math.max(0, net) * HST_RATE), licence = LICENCE_FEE, insurance = insWeek(id);
  return { id, price, tradeIn, net, hst, licence, insurance, total: cents(net + hst + licence + insurance), weekly: insWeek(id), parking: PARKING_FEE };
}

// ── the inspection card ──
/** The spec list on the card: [label, value] */
export function specRows(id: string): [string, string][] {
  const m = CAR_MODELS[id]; if (!m) return [];
  return [['Body', m.bodyName], ['Seats', String(m.seats)], ['Range', `${m.rangeKm} km`], ['Energy use', `${m.kwh.toFixed(1)} kWh/100 km`], ['0–100 km/h', `${m.zeroTo100.toFixed(1)} s`], ['Cargo', `${m.cargoL.toLocaleString('en-US')} L`], ['Safety rating', `${'★'.repeat(m.safety)}${'☆'.repeat(5 - m.safety)}`]];
}
/** What it does in the game: [label, value]. Drive times are the same for every model (transit.ts); what changes is mood, comfort and status */
export function gameRows(id: string): [string, string][] {
  if (!has(id)) return [];
  const c = CARS[id];
  return [['Mood', `+${c.mood} every day you own it`], ['Every drive', `Fastest way across town · Fun +${3 + c.mood}, Energy +3`], ['Status', `${c.mood}/10${c.mood >= 9 ? ' · turns heads' : c.mood >= 6 ? ' · looks sharp' : ''}`],
    ['Parking', `${fmtMoney(PARKING_FEE)} every drive`], ['Insurance', `${fmtMoney(insWeek(id))} a week`], ['Resale', `${fmtMoney(Math.round(c.price * TRADE_IN_RATE))} (70%)`]];
}

// ── the compare table ──
export const COMPARE_MAX = 3;
export interface CompareRow { label: string; cells: string[]; /** which cells are the best value in this row (ties all win; nothing is marked with fewer than two cars) */ best: boolean[] }
/** The rows: what is shown, the number behind it, and whether lower or higher is better */
const ROWS: { label: string; val: (id: string, have: string | null) => number; show: (v: number) => string; good: 'low' | 'high' }[] = [
  { label: 'Price', val: (id) => CARS[id].price, show: fmtMoney, good: 'low' },
  { label: 'Total today', val: (id, have) => carQuote(id, have)?.total ?? 0, show: fmtMoney, good: 'low' },
  { label: 'Insurance / week', val: (id) => insWeek(id), show: fmtMoney, good: 'low' },
  { label: 'Running cost / month', val: (id) => cents(insWeek(id) * WEEKS_PER_MONTH), show: fmtMoney, good: 'low' },
  { label: 'Mood', val: (id) => CARS[id].mood, show: (v) => `+${v}`, good: 'high' },
  { label: '0–100 km/h', val: (id) => CAR_MODELS[id]?.zeroTo100 ?? 0, show: (v) => `${v.toFixed(1)} s`, good: 'low' },
  { label: 'Seats', val: (id) => CAR_MODELS[id]?.seats ?? 0, show: String, good: 'high' },
  { label: 'Range', val: (id) => CAR_MODELS[id]?.rangeKm ?? 0, show: (v) => `${v} km`, good: 'high' },
  { label: 'Cargo', val: (id) => CAR_MODELS[id]?.cargoL ?? 0, show: (v) => `${v.toLocaleString('en-US')} L`, good: 'high' },
];
export function compareRows(ids: readonly string[], have: string | null = null): CompareRow[] {
  const list = ids.filter(has).slice(0, COMPARE_MAX);
  return ROWS.map((r) => {
    const vals = list.map((id) => r.val(id, have)), top = r.good === 'low' ? Math.min(...vals) : Math.max(...vals);
    return { label: r.label, cells: vals.map(r.show), best: vals.map((v) => list.length >= 2 && v === top) };
  });
}
/** Add or remove a model from the compare list (at most COMPARE_MAX; adding a fourth drops the oldest) */
export function toggleCompare(list: readonly string[], id: string): string[] {
  if (!has(id)) return [...list];
  if (list.includes(id)) return list.filter((x) => x !== id);
  return [...list, id].slice(-COMPARE_MAX);
}

// ── can you buy it ──
export interface Ready { ok: boolean; /** what stops you, with the way round it (empty when ok) */ lines: { why: string; how: string }[] }
export function readyToBuy(q: Quote, s: { money: number; bank: number }): Ready {
  const lines: Ready['lines'] = [];
  const cash = s.money;
  if (q.total > cash) {
    const short = cents(q.total - cash);
    lines.push({ why: `${fmtMoney(short)} short in cash`, how: cash + s.bank >= q.total ? 'The rest is in your savings: withdraw it in Bay Street Bank on your phone' : 'Keep working: the dealer only takes cash' });
  }
  return { ok: lines.length === 0, lines };
}

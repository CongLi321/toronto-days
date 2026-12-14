// Hourly pay, North American style. One place for every pay number the game shows or pays out:
// job cards, the job board, the phone Jobs app, the shift picker and the pay stub all read from here.
//
// `JobDef.wage` (data.ts) is the job's hourly rate in dollars per game hour. A shift is 4, 8 or 12 hours.
// The 4-hour shift is the game's original shift and stays the reference: its pay, energy cost and
// clock time are unchanged, and longer shifts scale from it hour for hour.
import { JOBS, STYLES, TAX_FREE, TAX_RATE, SHEBAO_RATE, GJJ_RATE, NO_SHEBAO, type WorkStyle } from './data';

/** Minimum base pay per game hour, in game CAD. */
export const MIN_WAGE = 25;
/** The reference shift: every per-shift number in data.ts (STYLES energy / fun / xp) is for this many hours. */
export const STD_HOURS = 4;
/** Shift lengths the player can pick when starting work. */
export const SHIFT_HOURS = [4, 8, 12] as const;
export type ShiftHours = (typeof SHIFT_HOURS)[number];
export const SHIFT_LABEL: Record<ShiftHours, string> = { 4: 'Part-time', 8: 'Full shift', 12: 'Overtime' };
/**
 * Overtime: hours past 8 in one shift pay time and a half.
 * Game simplification: Ontario's real rule is weekly (1.5× after 44 hours in a work week), not per shift.
 */
export const OT_AFTER = 8, OT_RATE = 1.5;
/** Full-time hours in a year (40 h × 52 weeks), for the "≈ $NNk/yr" hint. */
export const YEAR_HOURS = 2080;
/** Energy needed to start the reference shift (store.work); longer shifts need proportionally more. */
export const ENERGY_PER_STD = 25;
/** Jobs where the performance bonus (quiz, mini-game, delivery count) shows on the stub as tips. */
export const TIPPED_JOBS: readonly string[] = ['waiter', 'barista', 'tea', 'rider', 'driver'];
/** North American names for the tiers stored in JobDef.tier (the stored ids stay as they are). */
export const TIER_LABEL: Record<string, string> = { Bottom: 'Entry-level', Entry: 'Skilled', 'Mid-level': 'Professional', Senior: 'Senior professional', Top: 'Management' };
export const tierLabel = (tier: string): string => TIER_LABEL[tier] || tier;

const has = (id: string | null | undefined): id is string => !!id && Object.prototype.hasOwnProperty.call(JOBS, id);
const cents = (n: number): number => Math.round(n * 100) / 100;

/** A rate lifted to the game minimum. */
export const floorWage = (n: number): number => (Number.isFinite(n) && n > MIN_WAGE ? n : MIN_WAGE);
/** The job's hourly rate in dollars, never under MIN_WAGE; 0 for no job / unknown job. */
export const hourly = (jobId: string | null | undefined): number => (has(jobId) ? floorWage(JOBS[jobId].wage) : 0);
/** "$1,234.50" */
export const fmtMoney = (n: number): string => (n < 0 ? '-$' : '$') + Math.abs(Number.isFinite(n) ? n : 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
/** "$23.00/hr" */
export const fmtWage = (n: number): string => `${fmtMoney(n)}/hr`;
/** "8.0 h" */
export const fmtHours = (h: number): string => `${h.toFixed(1)} h`;
/** The job's rate as text: "$23.00/hr". */
export const wageText = (jobId: string | null | undefined): string => fmtWage(hourly(jobId));
/** What the rate comes to over a full-time year (2,080 h). */
export const annual = (jobId: string | null | undefined): number => hourly(jobId) * YEAR_HOURS;
/** "≈ $198k/yr" */
export const fmtAnnual = (jobId: string | null | undefined): string => `≈ $${Math.round(annual(jobId) / 1000)}k/yr`;
/** Senior and top-tier jobs read as salaried: they are still paid per hour worked, the yearly figure is only a hint. */
export const isSalaried = (jobId: string | null | undefined): boolean => has(jobId) && (JOBS[jobId].tier === 'Senior' || JOBS[jobId].tier === 'Top');
/** "$95.00/hr" or, for salaried-style jobs, "$95.00/hr (≈ $198k/yr)". */
export const wageLine = (jobId: string | null | undefined): string => wageText(jobId) + (isSalaried(jobId) ? ` (${fmtAnnual(jobId)})` : '');

/** Any value → one of SHIFT_HOURS (default: the 4-hour reference shift). */
export const normHours = (h: unknown): ShiftHours => ((SHIFT_HOURS as readonly unknown[]).includes(h) ? (h as ShiftHours) : STD_HOURS);
/** Hours paid at the regular rate and at the overtime rate. */
export const splitHours = (hours: number): { reg: number; ot: number } => ({ reg: Math.min(hours, OT_AFTER), ot: Math.max(0, hours - OT_AFTER) });
/** Hours expressed in regular-rate hours: 12 h worked = 8 + 4 × 1.5 = 14. */
export const paidHours = (hours: number): number => { const { reg, ot } = splitHours(hours); return reg + ot * OT_RATE; };
/** How many reference (4-hour) shifts this is: scales energy, needs, XP, promotion and CPP counters. */
export const shiftUnits = (hours: number): number => hours / STD_HOURS;
/** Base pay before any bonus: regular hours × rate + overtime hours × rate × 1.5. */
export const basePay = (jobId: string | null | undefined, hours: number = STD_HOURS): number => cents(hourly(jobId) * paidHours(hours));

/** What a shift of this length takes out of you, scaled from the 4-hour numbers in STYLES. `tough` = level of the "tough" perk. */
export function shiftCost(hours: number, style: string = 'normal', tough = 0) {
  const st = STYLES[style as WorkStyle] || STYLES.normal, u = shiftUnits(hours);
  return { mins: hours * 60, energy: Math.max(4, st.energy - 3 * tough) * u, fun: st.fun * u, hygiene: 10 * u, xp: st.xp * u, skill: 0.25 * u, units: u };
}
/** Energy needed to start a shift of this length. */
export const energyNeed = (hours: number): number => ENERGY_PER_STD * shiftUnits(hours);
/** Why a shift of this length can't start (null = fine). The 4-hour case is worded by moveRule.workRefusal / store.work. */
export const hoursRefusal = (hours: number, energy: number): string | null =>
  (hours > STD_HOURS && energy < energyNeed(hours) ? `Too tired for a ${hours}-hour shift (needs Energy ${energyNeed(hours)}). Pick a shorter shift or sleep first` : null);

/** The parts of the save that change pay. Any State fits. */
export interface PayState { traits?: readonly string[]; jobLv?: number; edu?: number; mood?: number; sick?: string | null; style?: string }
/** Multipliers only store.ts knows at pay time. All default to 1. */
export interface PayExtra { /** quiz / mini-game / "moment" result */ quizX?: number; /** delivery run result */ rideX?: number; /** "raise" perk */ perkX?: number; /** neighbour bonus */ nbX?: number; /** today's event (rain, holidays) */ eventX?: number }
export interface PayBreakdown {
  job: string; hours: number; rate: number;
  regHours: number; regular: number; otHours: number; otRate: number; overtime: number;
  /** regular + overtime */ base: number;
  /** performance part (quiz, mini-game, deliveries): shown as tips for tipped jobs; can be negative */ perf: number; tipped: boolean;
  /** work pace, job level, education, mood, illness, event, perks */ adjust: number; adjustNotes: string[];
  /** personality traits (Hustler +10%, Laid-back -10%) */ trait: number; traitNotes: string[];
  /** what is left after rounding gross to whole dollars */ rounding: number;
  /** gross pay in whole dollars: what the old `wage × 4 × multipliers` formula gives for a 4-hour shift */ gross: number;
}
const pct = (x: number): string => `${x >= 1 ? '+' : '-'}${Math.round(Math.abs(x - 1) * 100)}%`;

/**
 * Gross pay for one shift and how it breaks down.
 * For hours = 4 the gross is exactly the game's original per-shift pay; 8 hours pays double; 12 hours pays 8 + 4 × 1.5 = 14 hours' worth.
 */
export function shiftPay(jobId: string | null | undefined, hours: number = STD_HOURS, s: PayState = {}, x: PayExtra = {}): PayBreakdown {
  const rate = hourly(jobId), { reg, ot } = splitHours(hours), T = s.traits || [];
  const st = STYLES[(s.style || 'normal') as WorkStyle] || STYLES.normal;
  const quizX = x.quizX ?? 1, rideX = x.rideX ?? 1, perkX = x.perkX ?? 1, nbX = x.nbX ?? 1, eventX = x.eventX ?? 1;
  const sickX = s.sick === 'cold' ? 0.8 : 1, lvX = 1 + 0.1 * (s.jobLv || 0), eduX = 1 + 0.08 * (s.edu || 0), moodX = (s.mood ?? 0) >= 62 ? 1.1 : 1;
  const hustleX = T.includes('hustle') ? 1.1 : 1, chillX = T.includes('chill') ? 0.9 : 1;
  // Same factors in the same order as the original formula, with paidHours() where the fixed 4 used to be.
  const gross = Math.round(st.pay * quizX * sickX * rate * paidHours(hours) * rideX * perkX * nbX * lvX * eduX * eventX * moodX * hustleX * chillX);
  const regular = cents(rate * reg), overtime = cents(rate * OT_RATE * ot), base = cents(regular + overtime);
  const perfX = quizX * rideX, adjX = st.pay * sickX * perkX * nbX * lvX * eduX * eventX * moodX, traitX = hustleX * chillX;
  const perf = cents(base * perfX - base), adjust = cents(base * perfX * adjX - base * perfX), trait = cents(base * perfX * adjX * traitX - base * perfX * adjX);
  const adjustNotes: string[] = [], traitNotes: string[] = [];
  if (st.pay !== 1) adjustNotes.push(`${st.name} ${pct(st.pay)}`);
  if (lvX !== 1) adjustNotes.push(`job level ${pct(lvX)}`);
  if (eduX !== 1) adjustNotes.push(`education ${pct(eduX)}`);
  if (moodX !== 1) adjustNotes.push(`good mood ${pct(moodX)}`);
  if (sickX !== 1) adjustNotes.push(`working sick ${pct(sickX)}`);
  if (eventX !== 1) adjustNotes.push(`today's premium ${pct(eventX)}`);
  if (perkX !== 1) adjustNotes.push(`raise ${pct(perkX)}`);
  if (nbX !== 1) adjustNotes.push(`referral ${pct(nbX)}`);
  if (hustleX !== 1) traitNotes.push(`Hustler ${pct(hustleX)}`);
  if (chillX !== 1) traitNotes.push(`Laid-back ${pct(chillX)}`);
  return {
    job: has(jobId) ? jobId : '', hours, rate, regHours: reg, regular, otHours: ot, otRate: cents(rate * OT_RATE), overtime, base,
    perf, tipped: has(jobId) && TIPPED_JOBS.includes(jobId), adjust, adjustNotes, trait, traitNotes,
    rounding: cents(gross - base - perf - adjust - trait), gross,
  };
}

export interface Deductions { formal: boolean; cpp: number; rrsp: number; tax: number; net: number }
/**
 * Payroll deductions, exactly as the game has always taken them: jobs on a payroll pay CPP and RRSP (5% each) and
 * 10% income tax on gross above the per-shift exemption; cash jobs (NO_SHEBAO) keep everything.
 * The exemption is per 4-hour shift, so it scales with hours: an 8-hour shift is taxed like two 4-hour shifts.
 */
export function deductions(jobId: string | null | undefined, gross: number, hours: number = STD_HOURS): Deductions {
  const formal = has(jobId) && !NO_SHEBAO.includes(jobId), free = TAX_FREE * shiftUnits(hours);
  const cpp = formal ? Math.round(gross * SHEBAO_RATE) : 0, rrsp = formal ? Math.round(gross * GJJ_RATE) : 0;
  const tax = formal && gross > free ? Math.round((gross - free) * TAX_RATE) : 0;
  return { formal, cpp, rrsp, tax, net: gross - cpp - rrsp - tax };
}
/** Take-home for a plain shift (no quiz bonus, no event): what the "about $N" hints show. */
export const takeHome = (jobId: string | null | undefined, hours: number = STD_HOURS, s: PayState = {}, x: PayExtra = {}): number =>
  deductions(jobId, shiftPay(jobId, hours, s, x).gross, hours).net;

export interface Paycheque {
  day: number; job: string; hours: number; gross: number; takeHome: number; lines: string[];
}
export const DAILY_SHIFT_HOURS = 8;
export const shiftDurationMs = (hours: number | undefined) => normHours(hours) * 150_000;
export function validPaycheques(value: unknown): boolean {
  return Array.isArray(value) && value.length <= 30 && value.every(p => p && typeof p === 'object' &&
    Number.isSafeInteger(p.day) && p.day >= 0 && p.day < 100000 && has(p.job) && SHIFT_HOURS.includes(p.hours) &&
    Number.isFinite(p.gross) && Number.isFinite(p.takeHome) && Array.isArray(p.lines) && p.lines.length <= 16 &&
    p.lines.every((line: unknown) => typeof line === 'string' && line.length <= 500));
}

/**
 * The pay stub, one line per entry:
 *   8.0 h × $23.00/hr = $184.00
 *   Overtime 4.0 h × $34.50/hr = $138.00
 *   Tips +$27.60
 *   Hustler +10%: +$18.40
 *   Gross $…  /  CPP, RRSP, income tax  /  Take-home $…
 *   Paid by direct deposit
 */
export function payStub(b: PayBreakdown, d: Deductions = deductions(b.job, b.gross, b.hours)): string[] {
  const sign = (n: number): string => (n < 0 ? '-' : '+') + fmtMoney(Math.abs(n));
  const out = [`${fmtHours(b.regHours)} × ${fmtWage(b.rate)} = ${fmtMoney(b.regular)}`];
  if (b.otHours > 0) out.push(`Overtime ${fmtHours(b.otHours)} × ${fmtWage(b.otRate)} = ${fmtMoney(b.overtime)}`);
  if (b.perf) out.push(`${b.perf < 0 ? 'Slow shift' : b.tipped ? 'Tips' : 'Performance bonus'} ${sign(b.perf)}`);
  if (b.adjust) out.push(`Adjustments${b.adjustNotes.length ? ` (${b.adjustNotes.join(', ')})` : ''}: ${sign(b.adjust)}`);
  if (b.trait) out.push(`${b.traitNotes.join(', ') || 'Personality'}: ${sign(b.trait)}`);
  if (b.rounding) out.push(`Rounding ${sign(b.rounding)}`);
  out.push(`Gross ${fmtMoney(b.gross)}`);
  if (d.formal) out.push(`CPP -${fmtMoney(d.cpp)}, RRSP -${fmtMoney(d.rrsp)}${d.tax ? `, income tax -${fmtMoney(d.tax)}` : ''}`);
  out.push(`Take-home ${fmtMoney(d.net)}`, 'Paid by direct deposit');
  return out;
}
/** One line for a "Go to work" button: "8-hour shift · $23.00/hr · take-home about $166 · Energy -44". */
export function shiftQuote(jobId: string | null | undefined, hours: number, s: PayState = {}, tough = 0): string {
  const c = shiftCost(hours, s.style, tough), b = shiftPay(jobId, hours, { style: s.style });
  return `${hours}-hour shift · ${fmtWage(b.rate)}${b.otHours ? ` (${fmtHours(b.otHours)} at ${OT_RATE}×)` : ''} · take-home about $${deductions(jobId, b.gross, hours).net} · Energy -${c.energy}`;
}

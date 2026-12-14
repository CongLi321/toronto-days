import { CARS, homePrice } from './data';
import { goldPrice } from './gold';
import { plotsWorth, type Plot } from './plots';
import { priceAt, STOCKS } from './stocks';

export interface Wealth {
  money: number; bank: number; mins: number; gold: number; owns: string[]; car: string | null;
  gjj: number; plots: Plot[]; fixed: { amt: number }[]; stocks: Record<string, { n: number }>;
  loan: number; owed: number; debt: { amt: number } | null;
}
export function portfolioValue(s: Pick<Wealth, 'stocks' | 'mins'>) {
  return Object.entries(s.stocks).reduce((sum, [id, h]) => sum + (Object.hasOwn(STOCKS, id) ? priceAt(id, s.mins) * h.n : 0), 0);
}
export function netWorth(s: Wealth) {
  const property = s.owns.reduce((sum, id) => sum + homePrice(id), 0) + plotsWorth(s.plots);
  const car = s.car ? Math.round((CARS[s.car]?.price || 0) * 0.7) : 0;
  const deposits = s.fixed.reduce((sum, f) => sum + f.amt, 0);
  return Math.round(s.money + s.bank + portfolioValue(s) + s.gold * goldPrice(Math.floor(s.mins / 1440))
    + property + car + s.gjj + deposits - s.loan - s.owed - (s.debt?.amt || 0));
}

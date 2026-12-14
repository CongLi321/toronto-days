// 游戏里的虚拟股市。公司全是虚构的，价格是由“天数 + 时段”算出来的伪随机游走：
// 同一时刻每个玩家看到的价格都一样，不用服务器，也不用存历史。
// 规则照着 A 股的味道来：一手 100 股、工作日 9:30–11:30 和 13:00–15:00 开市、涨跌停 ±10%、T+1。

export interface StockDef { name: string; code: string; base: number; vol: number; drift: number; desc: string }
export const STOCKS: Record<string, StockDef> = {
  pckj: { name: '6ix Tech', code: '300755', base: 42, vol: 0.022, drift: 0.00025, desc: 'A Liberty Village software giant. Volatile.' },
  hqdz: { name: 'Pacific Electronics', code: '000062', base: 18, vol: 0.018, drift: 0.0001, desc: 'A parts distributor that started out as a booth at Pacific Mall.' },
  wqdc: { name: 'GTA Condo Corp', code: '000002', base: 9.6, vol: 0.016, drift: -0.00015, desc: 'The developer behind half the cranes on the skyline. The last few years have been rough.' },
  snyh: { name: 'Lakeshore Bank', code: '000001', base: 11.2, vol: 0.008, drift: 0.0001, desc: 'A Bay Street bank. Steady, pays good dividends, climbs slowly.' },
  xdl: { name: 'Maple E-Bike', code: '301088', base: 26, vol: 0.026, drift: 0.0002, desc: 'A new company making e-bikes and winter-proof batteries.' },
  nmc: { name: 'Double Double Coffee Co.', code: '002991', base: 33, vol: 0.02, drift: 0.00015, desc: 'A coffee-and-doughnut chain with a shop at every highway exit in the country.' },
  kjt: { name: 'Northern Pipe & Potash', code: '002640', base: 6.8, vol: 0.03, drift: 0.00005, desc: 'A resource company that lives on commodity prices. Swings hard.' },
};
export const LOT = 100, LIMIT = Math.log(1.1), TICKS = 9, INDEX_BASE = 3000;

/** 0–1 的确定性伪随机数 */
function rnd(id: string, n: number): number {
  let h = 2166136261 ^ n; for (let i = 0; i < id.length; i++) { h ^= id.charCodeAt(i); h = Math.imul(h, 16777619); }
  h ^= h >>> 13; h = Math.imul(h, 0x5bd1e995); h ^= h >>> 15; return (h >>> 0) / 4294967296;
}
export const isWeekend = (day: number) => ((day % 7) + 7) % 7 >= 5;
/** 某一天之前（不含当天）最近的一个交易日 */
export function lastTradingDay(day: number): number { let d = day - 1; while (d > 0 && isWeekend(d)) d--; return d; }
const clampLim = (v: number) => Math.max(-LIMIT, Math.min(LIMIT, v));
/** 某一天开盘后前 k 个时段累计的对数涨幅（已按涨跌停截断） */
function dayMove(id: string, day: number, k: number): number {
  const s = STOCKS[id]; let sum = 0;
  for (let i = 0; i < k; i++) sum = clampLim(sum + (rnd(id, day * 16 + i) - 0.5) * 2 * s.vol + s.drift);
  return sum;
}
const closes = new Map<string, number[]>();
/** 某一天的收盘价（day = -1 是发行价） */
export function closeOf(id: string, day: number): number {
  const s = STOCKS[id]; if (day < 0) return s.base;
  let arr = closes.get(id); if (!arr) { arr = []; closes.set(id, arr); }
  for (let d = arr.length; d <= day; d++) { const prev = d ? arr[d - 1] : s.base; arr.push(isWeekend(d) ? prev : prev * Math.exp(dayMove(id, d, TICKS))); }
  return arr[day];
}
/** 今天已经走完几个半小时时段：9:30 开盘算第 1 个，11:30 为第 5 个，13:30–15:00 为第 6–9 个 */
export function ticksAt(mins: number): number {
  const m = ((mins % 1440) + 1440) % 1440;
  if (m < 570) return 0; if (m <= 690) return 1 + Math.floor((m - 570) / 30); if (m < 810) return 5;
  return Math.min(TICKS, 6 + Math.floor((m - 810) / 30));
}
/** 现在是否开市 */
export function isOpen(mins: number): boolean {
  const day = Math.floor(mins / 1440), m = ((mins % 1440) + 1440) % 1440;
  return !isWeekend(day) && ((m >= 570 && m <= 690) || (m >= 780 && m <= 900));
}
/** 某一时刻的价格（保留两位小数） */
export function priceAt(id: string, mins: number): number {
  const day = Math.floor(mins / 1440), open = closeOf(id, day - 1);
  return +(isWeekend(day) ? open : open * Math.exp(dayMove(id, day, ticksAt(mins)))).toFixed(2);
}
/** 今天相对昨收的涨跌幅（%） */
export function changeAt(id: string, mins: number): number { const prev = closeOf(id, Math.floor(mins / 1440) - 1); return +(((priceAt(id, mins) - prev) / prev) * 100).toFixed(2); }
/** 大盘指数：各股相对发行价的平均涨幅 × 3000 点 */
export function indexAt(mins: number): number { const ids = Object.keys(STOCKS); return +(INDEX_BASE * (ids.reduce((a, id) => a + priceAt(id, mins) / STOCKS[id].base, 0) / ids.length)).toFixed(2); }
/** 最近 n 天的收盘价（画走势用），最后一个是现价 */
export function history(id: string, mins: number, n = 10): number[] { const day = Math.floor(mins / 1440); const out: number[] = []; for (let d = day - n; d < day; d++) out.push(closeOf(id, d)); out.push(priceAt(id, mins)); return out; }

// 小印度的金价：门口大屏上的“今日克价”。
// 价钱只由“第几天”算出来（不存、不联网）：两层平滑的随机起伏，加一点每天不一样的小抖动。
// 这是游戏里的数字，不是现实的金价。

/** 买一颗金豆（一克）另收的工费 */
export const GOLD_FEE = 12;
/** 卖回给柜台时每克扣的回收折价 */
export const GOLD_BACK = 6;
/** 最多攒多少颗 */
export const GOLD_MAX = 999;

/** 把一个整数搅成 0–1 之间的数（同一天永远一样） */
function noise(n: number): number {
  let x = (Math.imul(n | 0, 374761393) + 668265263) | 0;
  x = Math.imul(x ^ (x >>> 13), 1274126177); x ^= x >>> 16;
  return (x >>> 0) / 4294967296;
}

/** 每 span 天取一个随机点，中间平滑过渡 */
function smooth(d: number, span: number, salt: number): number {
  const i = Math.floor(d / span), t = (d % span) / span, e = t * t * (3 - 2 * t);
  return noise(i * 131 + salt) * (1 - e) + noise((i + 1) * 131 + salt) * e;
}
/** 某一天的克价（元 / 克），落在 620–820 之间 */
export function goldPrice(day: number): number {
  const d = Math.max(0, Math.floor(Number.isFinite(day) ? day : 0));
  /* 两层平滑的随机起伏（十六天一段、五天一段）加每天的小抖动：有行情，但猜不出明天 */
  const wave = (smooth(d, 16, 11) - 0.5) * 150 + (smooth(d, 5, 29) - 0.5) * 50;
  const jitter = (noise(d + 7919) - 0.5) * 24;
  return Math.round(Math.min(820, Math.max(620, 720 + wave + jitter)));
}
/** 今天比昨天涨了多少（元 / 克，跌是负数）；第 0 天算 0 */
export function goldMove(day: number): number { return day <= 0 ? 0 : goldPrice(day) - goldPrice(day - 1); }

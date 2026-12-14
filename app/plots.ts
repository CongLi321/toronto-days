// 大地图上那些带院子的小楼是谁的（主人 2026-11-27 定的）：
//   头 300 栋：一位街坊一栋，开局就分好了（第 k 栋 = 第 k 位居民的家）；
//   再多出来的：空房，挂牌出售，玩家可以买。买下以后是你的：进得去，算进身家，每个礼拜有一笔租金。
// 这里只做算术（哪栋是谁的、卖多少钱、在哪个区）。真的扣钱在 store.ts 的 buyPlot；点房子弹出来的那张卡在 HouseCard.tsx。
import { RESIDENT_COUNT } from './residents';
import { MAP_K } from './spread';
import { HOUSE_MAX, HOUSE_MIN, housePrice } from './housePrice';

export interface Plot { /** 哪一栋（按位置记，见 plotKey） */ key: string; /** 当时花了多少钱 */ paid: number }
/** 一栋小楼的记号：按它在地图上的位置（拉开以后的坐标，取整）。不用“第几栋”，因为地图一改，编号会变 */
export const plotKey = (x: number, z: number): string => `p:${Math.round(x)}:${Math.round(z)}`;
/** 第 k 栋是不是街坊的家（头 300 栋） */
export const isResidentHome = (k: number): boolean => Number.isInteger(k) && k >= 0 && k < RESIDENT_COUNT;
/** 第 k 栋现在算谁的：街坊的 / 你买下的 / 空着在卖 */
export function plotState(k: number, x: number, z: number, plots: readonly Plot[]): 'resident' | 'mine' | 'sale' {
  if (isResidentHome(k)) return 'resident';
  return plots.some((p) => p.key === plotKey(x, z)) ? 'mine' : 'sale';
}

export function homesLit(spots: readonly (readonly [number,number])[], plots: readonly Plot[], owners: Readonly<Record<string,unknown>>): number[] {
  const deeds = new Set(plots.map(plot => plot.key));
  return spots.flatMap(([x,z],k) => {
    const key = plotKey(x,z);
    return isResidentHome(k) || deeds.has(key) || Object.hasOwn(owners,key) ? [k] : [];
  });
}

/** 各区的中心（拉开之前的坐标）：算房价、写“在哪个区”用 */
const AREAS: [string, number, number][] = [['Downtown', -95, 30], ['East York', 270, 0], ['Etobicoke', -400, -60], ['Mississauga', -620, -200], ['North York', 40, -330], ['Markham', 450, -470], ['Vaughan', -450, -650], ['Oshawa', 640, -470], ['Scarborough', 480, 130], ['Pickering', 1000, 200]];
/** 这个位置（拉开以后的坐标）在哪个区 */
export function plotArea(x: number, z: number): string {
  const u = x / MAP_K, v = z / MAP_K; let best = AREAS[0], bd = Infinity;
  for (const a of AREAS) { const d = Math.hypot(u - a[1], v - a[2]); if (d < bd) { bd = d; best = a; } }
  return best[0];
}
/** The cheapest and the dearest a house can be (housePrice.ts: base price × 0.55 … × 2.2) */
export const PLOT_MIN = HOUSE_MIN, PLOT_MAX = HOUSE_MAX;
/** What this house sells for: the base price × its neighbourhood's level × small extras for the lake, parks, transit and highways (housePrice.ts), rounded to the thousand.
 *  x, z are after-spread map coordinates. Until 2026-11 this was a plain distance-from-downtown curve ($80K … $500K); the average over the map's lots is unchanged. */
export const plotPrice = (x: number, z: number): number => housePrice(x, z);
/** 买下以后每个礼拜收多少租金（房价的千分之四） */
export const plotRent = (paid: number): number => Math.max(0, Math.round(paid * 0.004));
/** 名下的小楼算多少身家（按九折算：真要出手得让点价） */
export const plotsWorth = (plots: readonly Plot[]): number => plots.reduce((a, p) => a + Math.round((Number.isFinite(p.paid) ? p.paid : 0) * 0.9), 0);

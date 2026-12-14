// Getting around: walk, ride your motorcycle, take the GO train (the GO Train for long trips), take an Uber, or drive your own car. The bus was removed (2026-11-27).
// 这里只做算术：两地多远、每种走法多少钱、多久、路上是什么滋味（对精力、心情的影响）。真的扣钱、过时间在 store.ts 的 travelBy。
// Each has its own character: walking is free but the slowest and most tiring, and builds Fitness; the GO train is the easiest and packed at rush hour
// (long trips run on the GO Train); an Uber is door to door, pricey, and slow in rush hour; the motorcycle costs a dollar or two of gas and slips past
// the jams; your own car is the most comfortable and the classiest, and you pay for parking everywhere.
import { CARS, PARKING_FEE } from './data';
import { PLACE_XZ } from './placeXZ';

/** 'ebike' is the motorcycle: the id stays so saves (store ebike 0/1/2) keep working */
export type Way = 'walk' | 'metro' | 'taxi' | 'ebike' | 'car';
/** In the order the travel sheet lists them: Walk · Motorcycle · GO Train / GO Train · Uber · Drive */
export const WAYS: Way[] = ['walk', 'ebike', 'metro', 'taxi', 'car'];
/** A way id from older code or data: the removed bus becomes the GO train; anything unknown is walking */
export const normWay = (w: string): Way => (w === 'bus' ? 'metro' : (WAYS as string[]).includes(w) ? (w as Way) : 'walk');
/** The motorcycle: gas per trip is this much per km (at least $1; a fraction of a parking fee) and it moves 1.5 min per km plus a minute to park */
export const MOTO = { gasPerKm: 0.12, minPerKm: 1.5, park: 1 } as const;
/** Gas for a motorcycle trip of km kilometres */
export const motoGas = (km: number): number => Math.max(1, Math.round(km * MOTO.gasPerKm));
/** 地图上一个单位（拉开之前）算多少公里：帕克代尔到太古广场大约 14 公里，和真的差不多 */
export const KM_PER_UNIT = 0.03;
/** 位置表里查不到的地方（比如还没画上地图的新地方）按这么远算 */
export const KM_UNKNOWN = 8;
/** 两地多远（公里，最少 1）。同一个地方是 0 */
export function kmBetween(a: string, b: string): number {
  if (a === b) return 0;
  const p = Object.hasOwn(PLACE_XZ, a) ? PLACE_XZ[a] : null, q = Object.hasOwn(PLACE_XZ, b) ? PLACE_XZ[b] : null; if (!p || !q) return KM_UNKNOWN;
  return Math.max(1, Math.round(Math.hypot(p[0] - q[0], p[1] - q[1]) * KM_PER_UNIT * 10) / 10);
}
/** 早晚高峰：早上七点到九点半，傍晚五点半到八点 */
export const isRush = (hour: number) => (hour >= 7 && hour < 9.5) || (hour >= 17.5 && hour < 20);
/** Rail trips this long or longer leave the GO map: they run on the GO Train (regional rail out of Union Station) instead. Same way id ('metro'), same fare and time arithmetic; only the name, icon and wording change */
export const GO_KM = 15;
/** Is a rail trip of this many minutes a GO Train ride? 2026-11-28 (owner: "replace the subway with the GO Train, all of it"): every rail trip is, however short;
 *  the carriage is the green and white one on the surface, never the red one in a tunnel. (It used to be only trips of GO_KM and more: 6 + km × 1.7 minutes.) */
export const isGoRide = (mins: number) => Number.isFinite(mins);

export interface Rider { money: number; /** 电动车：0 没有，1 没上牌，2 上了牌 */ ebike: number; /** 开的什么车（没有是 null） */ car: string | null; /** 和的哥混熟了，打车八折 */ taxiOff?: boolean }
export interface Trip {
  way: Way; name: string; icon: string; /** 花多少钱 */ fare: number; /** 路上多少分钟 */ mins: number;
  /** 现在能不能这么走；不能的话 why 是原因 */ ok: boolean; why: string;
  /** 一句话：这种走法是什么滋味 */ note: string;
  /** 路上对精力、心情、卫生的影响 */ fx: { energy?: number; fun?: number; hygiene?: number };
  /** 体力技能涨多少（只有走路） */ fit?: number; /** 这一趟正赶上挤 */ crowded?: boolean; /** 有多体面（只有开车：车越好越高） */ lux?: number;
}
export const NAMES: Record<Way, [string, string]> = { walk: ['Walk', '🚶'], metro: ['GO Train', '🚆'], taxi: ['Uber', '🚙'], ebike: ['Motorcycle', '🏍️'], car: ['Drive', '🚗'] };

/** 一种走法走 km 公里：多少钱、多久、能不能走。hour 是出发的时候几点（0–24） */
export function tripOf(way: Way, km: number, hour: number, r: Rider): Trip {
  const rush = isRush(hour), [name, icon] = NAMES[way]; km = Math.max(0, Number.isFinite(km) ? km : KM_UNKNOWN);
  const t: Trip = { way, name, icon, fare: 0, mins: 1, ok: true, why: '', note: '', fx: {} };
  if (way === 'walk') {
    t.mins = Math.round(km * 13.5); t.fx = { energy: -Math.max(2, Math.round(km * 1.6)), fun: 1 }; /* 主人说步行要再久一点：一公里十三分半（以前十二分钟） */ t.fit = Math.min(0.3, Math.round(km * 2) / 100);
    t.note = 'Free. Your character walks to the destination automatically and gains a little Fitness.';
  } else if (way === 'metro') {
    t.fare = Math.min(14, 2 + Math.ceil(km / 5)); t.mins = Math.round(6 + km * 1.7); t.crowded = rush;
    t.fx = rush ? { fun: -6, hygiene: -3, energy: -2 } : { fun: -1 };
    t.note = rush ? 'Easiest, no traffic; it\'s packed at this hour, and the crowd carries you onto the train' : 'Easiest: on time, no traffic';
    if (km >= GO_KM) { t.name = 'GO Train'; t.icon = '🚆'; t.note = rush ? 'Regional rail from Union Station: no traffic, but standing room only at rush hour' : 'Regional rail from Union Station: a seat upstairs, on time, no traffic'; }
  } else if (way === 'taxi') {
    t.fare = Math.round((10 + km * 2.6) * (r.taxiOff ? 0.8 : 1)); t.mins = Math.round((2 + km * 1.1) * (rush ? 1.25 : 1)); t.fx = { energy: 2, fun: 2 }; /* 主人说打车要再快一点 */
    t.note = (rush ? 'Door to door and comfortable; slow in rush-hour traffic' : 'Door to door, comfortable, fast') + (r.taxiOff ? '. Mr. Deng\'s price for friends: 20% off' : '');
  } else if (way === 'ebike') {
    /* the motorcycle: faster than the old e-bike, a little slower than a car door to door, a dollar or two of gas, and rush hour does not slow it down */
    t.fare = motoGas(km); t.mins = Math.round(MOTO.park + km * MOTO.minPerKm); t.fx = { energy: -Math.max(1, Math.round(km * 0.15)), fun: 2 };
    t.note = r.ebike === 1 ? 'Quick and cheap on gas, slips past the jams; no M2 licence and plate yet, so the police may pull you over' : 'Quick and cheap on gas, slips past the jams, but you\'re out in the weather';
    if (r.ebike <= 0) { t.ok = false; t.why = 'You don\'t have a motorcycle yet (the Auto Mall downtown sells them)'; }
  } else {
    const car = r.car && Object.hasOwn(CARS, r.car) ? CARS[r.car] : null;
    t.fare = PARKING_FEE; t.mins = Math.round((2 + km * 1.05) * (rush ? 1.25 : 1)); /* 打车快了一点，自己开车还是最快的 */ t.lux = car ? car.mood : 0; t.fx = { energy: 3, fun: 3 + (car ? car.mood : 0) };
    t.note = car ? `Drive your own ${car.name}: the most comfortable and the classiest, but you pay for parking everywhere` : 'The most comfortable and the classiest';
    if (!car) { t.ok = false; t.why = 'You don\'t have a car yet (shop for new or used cars at the Downtown Auto Mall)'; }
  }
  t.mins = Math.max(1, t.mins);
  if (t.ok && t.fare > 0 && t.fare > r.money) { t.ok = false; t.why = `Costs $${t.fare}; you don't have enough`; }
  return t;
}
/** 从 from 到 to 的所有走法（走不了的也列出来，带着原因） */
export function travelKm(from: string, to: string, home = false): number {
  // District pins stand for a neighbourhood. A trip from that pin to the front door is a short local journey.
  return home && from === to ? 0.3 : kmBetween(from, to);
}
export function trips(from: string, to: string, hour: number, r: Rider, home = false): Trip[] { const km = travelKm(from, to, home); return WAYS.map((w) => tripOf(w, km, hour, r)); }
/** Which one is picked first: your car, else your motorcycle, else the GO train; else the first one that works */
export function defaultWay(list: Trip[]): Way {
  for (const w of ['car', 'ebike', 'metro'] as Way[]) { const t = list.find((x) => x.way === w); if (t?.ok) return w; }
  return (list.find((x) => x.ok) || list[0]).way;
}
/** 自己打方向的走法（别的是坐别人开的车，司机自己会绕） */
export const DRIVES: Way[] = ['ebike', 'car']; /* 2026-11-29: not 'walk' any more — on foot the character goes by itself (RideScene.tsx weaves round people for you) */
/** 上路之前等多久（毫秒）：公交等得最久，打车要等司机来接，地铁等车进站，自己的车要去取，电鸡开个锁，走路说走就走 */
export const WAIT_MS: Record<Way, number> = { walk: 0, ebike: 800, car: 1200, metro: 2400, taxi: 2600 };
/** 等的时候界面上写什么 */
export const WAIT_TEXT: Record<Way, string> = { walk: '', ebike: 'Helmet on, starting the engine', car: 'Getting the car', metro: 'Waiting for the train', taxi: 'Your driver is on the way' };
const RIDE_K: Record<Way, number> = { walk: 62, metro: 140, ebike: 190, taxi: 150, car: 220 }; /* 路上那一段：走路再久一点，打车再短一点 */
/** 路上那一段（RideScene）放多久（毫秒）：路越远越久；同样一段路，走路放得最久。5 秒到 15 秒，随时可以跳过 */
export const rideMs = (way: Way, mins: number): number => (way === 'walk' ? Math.round(Math.max(WALK_MS[0], Math.min(WALK_MS[1], 2500 + Math.max(0, Number.isFinite(mins) ? mins : 0) * 45))) /* on foot the character goes by itself, briskly: 3 to 7 seconds */
  : Math.round(Math.max(5000, Math.min(15000, 3500 + Math.max(0, Number.isFinite(mins) ? mins : 0) * RIDE_K[way]))));
/** How long the walk on screen lasts, shortest and longest (ms): nothing to steer, so it is kept short */
export const WALK_MS: [number, number] = [3000, 7000];
/** 路上看起来跑多快（场景里每秒多少米）：走路最慢，地铁最快 */
export const RIDE_SPEED: Record<Way, number> = { walk: 7.5 /* a brisk jog: the walk plays out by itself now */, ebike: 21, taxi: 23, car: 25, metro: 42 };

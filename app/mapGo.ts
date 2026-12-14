'use client';
// 大地图上点一栋楼的模型（不是旁边那几个字）：去那条街，到了以后直接进某个场所。皮尔逊机场的航站楼（Landmarks.tsx）点了进 T3 出发大厅；手机「找地方」、地图上的店牌、梯子的「去办」也用后半截这张小条（armArrive，见 placeGo.ts）。
// 前半截照 CityMap.tsx 地名牌的写法：盖章；人就在那条街上（或者人在水牛城、要去水牛城）直接 go，不然弹“怎么去”的单子。
// 后半截是“到了就进门”：记一张不存档的小条（去哪条街、进哪个场所），useArriveInto 在 InsideExtras.tsx 的钩子里一直看着，
// 人到了那条街、不在路上、没在上班跑单摆摊、没开着卡、也没在别的屋里，就替人进门。中途改了主意（关了单子、去了别处、开了别的卡）小条就作废。
// 能算的部分是纯函数（routeOf、arriveInto、doorFront），测试见 airport.test.ts。
import { useEffect, useSyncExternalStore } from 'react';
import { doorsOf } from './buildings';
import { ABROAD, type DistrictId } from './data';
import { clearStreetSpot, enterInside, insideNow, saveStreetSpot, useInside } from './inside';
import { insideOfPlace } from './placeInside';
import { enterPlace, get, go, stamp, useGame } from './store';
import { mapWalkNow, useMapWalk } from './walkMap';
import { openTrip, rideNow, tripTo, useRide, useTrip } from './trip';

/** 到了以后要进的门：哪条街、哪个场所、什么时候点的（现实里的毫秒） */
export interface Pending { district: string; place: string; t: number }
/** 小条最多留多久：路上那一段按现实里的秒算，十五分钟早该到了；留得更久的多半是界面卡在了哪儿，不替人进门 */
export const ARRIVE_MS = 15 * 60 * 1000;
/** 回到街上的时候站在门前多远（米）：门画在楼的正面，人站在门口外面一点 */
export const DOOR_STEP = 2.2; /* 不是 1.2：楼正面 3.25 米高有一块伸出来 1.4 米的檐（Street.tsx 的 Building），站在檐下面，跟在身后的镜头隔着檐往下看，小人整个被挡住（机场落地出到达大厅就是这样） */

let pending: Pending | null = null;
const subs = new Set<() => void>();
const setPending = (p: Pending | null) => { if (pending === p) return; pending = p; subs.forEach((f) => f()); };
export const pendingNow = (): Pending | null => pending;
/** 不去了：把小条撕掉（别处要取消“到了就进门”时用） */
export function dropArrive(): void { setPending(null); }
/** 记一张“到了就进门”的小条，不经过地图上的楼：手机「找地方」、地图上的店牌、梯子的「去办」（placeGo.ts 的 goPlace）。单子没开出来、不去了，用 dropArrive 撕掉 */
export function armArrive(district: string, place: string): void { setPending({ district, place, t: Date.now() }); }
const usePending = (): Pending | null => useSyncExternalStore((f) => { subs.add(f); return () => { subs.delete(f); }; }, () => pending, () => null);

/** 怎么去：人就在那条街上、人在水牛城、要去水牛城，都直接换场景（过境的事 store.ts 的 go 自己管）；别的弹“怎么去”的单子 */
export function routeOf(to: DistrictId, here: DistrictId): 'go' | 'trip' {
  return to === here || ABROAD.includes(to) || ABROAD.includes(here) ? 'go' : 'trip';
}

/**
 * 在大地图上点了一栋楼。name 是集邮册里那个地图章的名字（`m:${name}`）；into 是到了以后直接进的场所，不给就只到街上。
 * 返回这一次做了什么：'go' 直接去了，'trip' 弹了“怎么去”，'stay' 没动（人在水牛城，第一下只提醒过境的事）。
 */
export function goFromMap(to: DistrictId, name: string, into?: string): 'go' | 'trip' | 'stay' {
  stamp(`m:${name}`);
  const way = routeOf(to, get().district);
  setPending(into ? { district: to, place: into, t: Date.now() } : null); /* 先记下再走：直接 go 的话，换场景以后钩子马上就要看这张小条 */
  if (way === 'go') { if (!go('street', to)) { setPending(null); return 'stay'; } }
  else openTrip(to);
  return way;
}

/** 钩子要看的那几样，抽成一张快照：纯函数只看它，测试也只给它 */
export interface ArriveSnap {
  mode: string; district: string; panel: string | null;
  /** 在上班（答题）、在跑单、在摆摊 */ busy: boolean;
  /** 已经在某间屋里了 */ inside: boolean;
  /** “怎么去”的单子开着；已经在路上了 */ tripOpen: boolean; riding: boolean;
  now: number;
}
export function arriveSnap(now: number = Date.now()): ArriveSnap {
  const s = get();
  return { mode: s.mode, district: s.district, panel: s.panel, busy: !!s.shift || !!s.ride || !!s.mini, inside: !!insideNow(), tripOpen: tripTo() !== null, riding: rideNow() !== null || mapWalkNow() !== null, now };
}

/**
 * 这张小条现在怎么办：'enter' 进门，'wait' 接着等（单子还开着、人还在路上），'drop' 作废。
 * 进门的条件照 InsideBar.tsx 自动进地标楼的那一句：人在那条街上，没在路上、没在上班跑单摆摊，没开着卡。
 * 到了别处、关了单子没出发、开了别的卡、已经进了别的屋、留得太久：都作废，不替人做主。
 */
export function arriveInto(p: Pending, s: ArriveSnap): 'enter' | 'wait' | 'drop' {
  if (!(s.now - p.t <= ARRIVE_MS)) return 'drop';
  if (s.tripOpen || s.riding) return 'wait';
  if (s.mode !== 'street' || s.district !== p.district) return 'drop';
  if (s.inside || s.panel || s.busy) return 'drop';
  return 'enter';
}

/** 这个场所在这条街上的门前一步（第一个门）。没有门的（机场的安检口、登机口在街上没有楼）返回 null */
export function doorFront(district: string, place: string): [number, number] | null {
  const d = doorsOf(district).find((x) => x.place === place);
  return d ? [d.x, d.z + d.face * DOOR_STEP] : null;
}

/**
 * 进这条街上这个场所的屋（不用人先走到门口）。spot：出门的时候站在这个场所的门前（不给的话保留原来记着的位置，
 * 比如过了安检进登机口，出门还是回到当初进出发大厅的那个门口）；这个场所在街上没有门的话，出门在街口。
 * 先进屋再开卡：反过来的话，InsideBar 会按人这会儿站的位置（刚到的时候还是上一条街的坐标）找门、记门口。
 */
export function enterInto(district: string, place: string, spot = true): boolean {
  const into = insideOfPlace(district, place); if (!into) return false;
  if (spot) { const f = doorFront(district, place); if (f) saveStreetSpot(district, f[0], f[1]); else clearStreetSpot(); }
  enterInside({ ...into, entry: 'venue' }); enterPlace(place); return true;
}

/**
 * 到了那条街就进门的钩子。挂在 InsideExtras.tsx 的 useInsideExtras 里（在不在屋里都会跑）。
 * 进门推到这一轮的效果都跑完以后：InsideBar 里“换了片区就算出了门”的那个效果和这里在同一轮、排在后面，
 * 先进门的话它会拿着旧的快照把人又请出来。
 */
export function useArriveInto(): void {
  const p = usePending();
  const mode = useGame((s) => s.mode), district = useGame((s) => s.district), panel = useGame((s) => s.panel), busy = useGame((s) => !!s.shift || !!s.ride || !!s.mini);
  const trip = useTrip(), ride = useRide(), walk = useMapWalk(), at = useInside((s) => s.at);
  useEffect(() => {
    if (!p) return;
    const now = arriveInto(p, arriveSnap());
    if (now === 'drop') { if (pending === p) setPending(null); return; }
    if (now === 'wait') return;
    const h = setTimeout(() => { if (pending !== p || arriveInto(p, arriveSnap()) !== 'enter') return; setPending(null); enterInto(p.district, p.place); }, 0);
    return () => clearTimeout(h);
  }, [p, mode, district, panel, busy, trip, ride, walk, at]);
}

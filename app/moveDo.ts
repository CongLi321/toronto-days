'use client';
import { NEXT_SHIFT, shiftComplete } from './store';
// 「人在哪就是在哪」的接线：底栏的家 / 街上 / 地图、键盘 H M、去上班、地图上的地名和楼、屋里的“✓ 出门”，都叫这里的函数。
// 判断全在 moveRule.ts（纯的）；这里只把存档、屋里、串门、路上拼成一张快照交给它，再照它说的去做：直接去、弹“怎么去”、或者说一句不行。
// 两样东西一直看着：在自己屋里的时候地址是家那一片（不然从家出门、从家坐车，都从上一条街算起）；上班的时候人换了地方，这一班就作废。
// 规格见草稿目录的 spec-move.md 四 W1。
import { useEffect } from 'react';
import { afterCommute, goWork } from './commute';
import { ABROAD, BORDER_FEE, type DistrictId } from './data';
import type { Inside } from './households';
import { clearStreetSpot, enterInside, insideNow, leaveInside, useInside } from './inside';
import { mapWalkNow } from './walkMap';
import { LINES, busyLine, normalDistrict, placeKey, placeName, plotDistrict, standsIn, verdict, workRefusal, type Where } from './moveRule';
import { getNet, leaveVisit, useNet } from './net';
import { hoursRefusal, normHours } from './pay';
import * as Store from './store';
import { get, go, homeDo, set, sleep, toast, todayEvent, useGame } from './store';
import { openTrip, rideNow, setTripGuard, tripTo, type TripWhy } from './trip';
import { HOME_AT } from './workplaces';

/* 模块里记的三样，都不存档（刷新以后路上那一趟、那一班本来就没了）：
   回家以后接着做什么（顶上“困了 · 回屋睡觉”点来的）；坐车去一栋楼，到了进哪间；这一班是在哪、几点开工的 */
let homeThen: 'sleep' | 'shower' | null = null;
let pendingInto: { d: DistrictId; v: Inside } | null = null;
let shiftFrom: Where['from'] = null;
/* 在水牛城点了去别处：过境那一下的提示（「过境回多伦多：-$45」）会被紧跟着弹出来的“怎么去”单子整个盖住，所以单子上也写一行。
   记着是去哪儿的那一张；下一次开单子之前清掉（guard 第一句），不存档 */
let crossed: { to: DistrictId; line: string } | null = null;

/** 中途作废一班。store.ts 的 quitShift 是总装前置 P1 加的（还会清掉“关键时刻”记的倍数）；还没加的时候退一步只清掉这一班。
 *  名字放在变量里取，不写成 Store.quitShift：没加之前打包工具不会因为“没有这个导出”报错 */
const QUIT = 'quitShift';
function quitShiftNow(): void {
  const f = (Store as unknown as Record<string, unknown>)[QUIT];
  if (typeof f === 'function') (f as () => void)(); else set({ shift: null });
}

/** 现在的样子拼成一张快照（moveRule.ts 只看它） */
export function whereNow(now: number = Date.now()): Where {
  const s = get(), v = insideNow();
  return {
    mode: s.mode, district: s.district, home: s.home, job: s.job,
    inside: v ? { id: v.id, place: v.place, title: v.title } : null, visit: !!getNet().visit,
    shift: !!s.shift, rideJob: !!s.ride, stall: s.mini === 'stall', riding: rideNow() !== null || mapWalkNow() !== null /* walking across the city map (walkMap.ts) is being on the way too */,
    from: shiftFrom, now, shiftUntil:s.shift?.until,
  };
}

/** 这会儿走不开就说那一句、返回 true（上班、跑单、摆摊、在路上）；走得开返回 false */
export function stayPut(): boolean {
  const say = busyLine(whereNow()); if (!say) return false;
  toast(say); return true;
}
/** 人就站在家那一片（老街区那扇“我的出租屋”门的卡用：住帕克代尔的人才是“进屋”，别人是“回家 · 怎么去”） */
export function homeHere(): boolean {
  const w = whereNow(), d = standsIn(w);
  return !ABROAD.includes(d) && d === HOME_AT[w.home];
}

/**
 * 点了“家”（底栏、键盘 H、地图上的“我的出租屋”、顶上的提示、老街区那扇门）。
 * 在自己屋里：原地不动；在其他地方（包括同一片区）：选出行方式，到家后进屋；上班、跑单、摆摊、在路上：说一句，不动。
 * then：到家以后接着睡觉 / 冲凉（顶上提示点来的）。返回 true = 人现在就在自己屋里（提示接着当场睡 / 冲凉）。
 * 界面上一律写 onClick={() => tapHome()}，别把点击事件当成 then 传进来。
 */
export function tapHome(then?: 'sleep' | 'shower'): boolean {
  const w = whereNow(), v = verdict(w, { t: 'home' });
  if (v.k === 'no') { toast(v.say); return false; }
  if (v.k === 'ok') {
    if (w.mode === 'room' && !w.visit) return true;
    if (!go('room')) return false;
    leaveInside(); return true; /* 在家那一片的某栋楼里：出楼、进屋 */
  }
  homeThen = then ?? null; openTrip(v.to, 'home');
  if (tripTo() !== v.to) homeThen = null; /* 单子没开出来（在水牛城第一下只提醒过境）：到家以后要做的事也不记 */
  return false;
}
/** 底栏“街上”：上自己站的那一片的街（在家就是家那一片），不花钱 */
export function tapStreet(): void {
  if (stayPut()) return; const w = whereNow();
  if (w.visit) leaveVisit();
  go('street', standsIn(w));
}
/** 底栏“地图”、键盘 M、手机里的“地图”：打开大地图，人不动（在水牛城的过境提醒照旧由 store.ts 的 go 管） */
export function tapMap(): void {
  if (stayPut()) return;
  if (getNet().visit) leaveVisit();
  go('map');
}
/** 屋里的“✓ 出门”：出到家那一片的街上（以前一律是老街区） */
export function outOfHome(): void {
  if (stayPut()) return; const w = whereNow();
  if (w.visit) leaveVisit();
  go('street', standsIn(w));
}
/**
 * 点了“去上班”（工作面板、我的资料、手机直聘）：正忙就说一句；上不了班（没工作、暴风雪天、太累、太饿、肠胃炎）出发前就说，不开单子；
 * 在串门先告辞；开着的工作面板、手机先关上（不然会一直盖在路上的画面上）；然后照旧 goWork（不在公司那一片就弹“怎么去”，到了自动打卡）。
 */
export function tapWork(): void {
  if (shiftComplete(get())) { toast(NEXT_SHIFT); return; }
  const w = whereNow(), v = verdict(w, { t: 'work' });
  if (v.k === 'no') { toast(v.say); return; }
  const s = get(), why = workRefusal({ job: s.job, energy: s.energy, hunger: s.hunger, sick: s.sick, typhoon: !!todayEvent()?.noWork });
  if (why) { toast(why); return; }
  if (w.visit) leaveVisit();
  if (s.panel === 'work' || s.panel === 'phone') set({ panel: null });
  goWork();
}
/** 大地图上点了一个地名：就是自己站的那一片，直接上街；别的从这儿坐车；水牛城要从圣劳伦斯过境 */
export function goStreet(d: DistrictId): void {
  const v = verdict(whereNow(), { t: 'street', d });
  if (v.k === 'no') toast(v.say); else if (v.k === 'ok') go('street', d); else openTrip(v.to, v.why);
}
/**
 * 大地图上的一栋楼（我的小楼、写字楼、居民楼……），x、z 是它在地图上的位置：先算它归哪条街（moveRule.ts 的 plotDistrict）。
 * 人就站在那一片：马上进去（和以前一样）；不在：弹“怎么去”，到站直接进那间屋，出门回到那条街上。进了楼就是人在里面，所以远处的楼要先去一趟。
 */
export function goInto(x: number, z: number, room: Inside): void {
  const v = verdict(whereNow(), { t: 'into', d: plotDistrict(x, z) });
  if (v.k === 'no') { toast(v.say); return; }
  if (v.k === 'ok') { enterInside(room); return; }
  pendingInto = { d: v.to, v: room }; openTrip(v.to, 'into');
  if (tripTo() !== v.to) pendingInto = null;
}

/** “怎么去”的单子到站的时候（TravelSheet.tsx 叫它）。arrived = travelBy 真的走成了；没走成只清掉记着的事 */
export function afterTrip(why: TripWhy, arrived: boolean): void {
  const then = homeThen, into = pendingInto; homeThen = null; pendingInto = null;
  if (!arrived) return;
  if (why === 'work') { afterCommute(); return; }
  if (why === 'home') {
    const s = get(); if (s.mode !== 'street' || s.district !== (HOME_AT[s.home] ?? HOME_AT.baishizhou)) return;
    const line = s.toast; if (!go('room')) return;
    leaveInside(); toast((line ? line + ' ' : '') + LINES.home); /* 提示只有一个位置：坐车那句后面接上“到家了。”，不再另弹一句 */
    if (then === 'sleep') sleep(); else if (then === 'shower') homeDo('shower'); /* 它们自己的那句会盖掉上面那句：最后发生的是睡觉、冲凉 */
    return;
  }
  if (why === 'into' && into) { const s = get(); if (s.mode === 'street' && s.district === into.d) { clearStreetSpot(); enterInside({ ...into.v, from: 'street' }); } }
}

/**
 * 一直看着的两件事（useMove 在效果里调，测试直接调）：
 * ① 人在自己屋里而地址不是家那一片：改成家那一片（老路 go('room')、试玩、水牛城两下、搬家，进屋以后地址都补对）；
 * ② 上班：开工那一刻记下人在哪；之后人换了地方、班还没下，这一班当场作废（不发钱、不过时间、什么都不扣）。漏掉哪条路也拿不到“人在别处的工资”。
 */
export function settle(now: number = Date.now()): void {
  const w = whereNow(now), nd = normalDistrict(w);
  if (nd && nd !== w.district) set({ district: nd });
  if (!get().shift) { shiftFrom = null; return; }
  const w2 = whereNow(now), key = placeKey(w2);
  if (!shiftFrom) { shiftFrom = { key, name: placeName(w2.inside, w2.district), t: now }; return; }
  if (key !== shiftFrom.key) { shiftFrom = null; quitShiftNow(); toast(LINES.left); }
}
/**
 * 挂在 InsideExtras.tsx 的 useInsideExtras 里（在不在屋里都跑）。用效果、不用订阅：串门进门那一下（net.ts）先改 mode 再写 visit，
 * 订阅会在两句之间看到“人在自己屋里”，把一次串门变成免费回家；效果只看到两句都改完的样子。
 */
export function useMove(): void {
  const mode = useGame((s) => s.mode), district = useGame((s) => s.district), home = useGame((s) => s.home), shift = useGame((s) => !!s.shift);
  const visit = useNet((s) => !!s.visit), at = useInside((s) => s.at?.id);
  useEffect(() => { settle(); }, [mode, district, home, shift, visit, at]);
}

/** 过境那一下写在“怎么去”单子上的那一行，和那句提示说的是同一件事。paid：钱是自己付的；不然是口岸的义工垫的 */
export function borderLine(paid: boolean, fee: number): string { return paid ? `🛂 Crossed the border back to Toronto: -$${fee}` : '🛂 A border volunteer covered your crossing fee'; }
/** TravelSheet.tsx 读：这张去 to 的单子是刚在水牛城过了关才弹出来的，就回那一行；别的单子回空的 */
export function borderNote(to: DistrictId | null): string { return crossed && crossed.to === to ? crossed.line : ''; }

/* 每一次开“怎么去”的单子之前先过这道门：上班、跑单、摆摊、在路上的时候不开（说那一句）；人在水牛城先过境
   （第一下只提醒，十秒内第二下付钱过境、站到圣劳伦斯，再开单子）。多伦多通、邻居、站牌、去上班、回家、地图地名、地图上的楼，全从这里过 */
function guard(dest: DistrictId): boolean {
  crossed = null;
  const say = busyLine(whereNow()); if (say) { toast(say); return true; }
  if (ABROAD.includes(get().district)) {
    if (getNet().visit) leaveVisit(); /* 在水牛城串门：先告辞回到水牛城街上，过境的钱照收 */
    const s = get(), paid = s.money + s.bank >= BORDER_FEE; /* 和 store.ts 的 go 同一个口径：现金加存款够就自己付，不够由口岸的义工垫 */
    if (!go('street', 'dongmen')) return true;
    if (dest !== 'dongmen') crossed = { to: dest, line: borderLine(paid, BORDER_FEE) }; /* 要去的就是圣劳伦斯：不开单子，那句提示看得见 */
    return dest === 'dongmen';
  }
  return false;
}
setTripGuard(guard);

/* 开发时挂一个口子，自动化检查用它看判断（正式构建不暴露） */
if (typeof window !== 'undefined' && process.env.NODE_ENV !== 'production') (window as unknown as Record<string, unknown>).__move = { where: whereNow, verdict, settle };

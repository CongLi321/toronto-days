'use client';
// 去「找地方」里的一个地方：手机「找地方」、地图上的店牌、梯子的「去办」、「我的人生」那几行，都叫 goPlace。
// 规矩全照「人在哪就是在哪」（moveRule.ts 的 verdict，和回家、去上班同一个判断）：上班、跑单、摆摊、在路上走不开，说那一句；
// 人就站在那一片，直接走进去；不在，弹“怎么去”坐一段真的车，到了由 mapGo.ts 的“到了就进门”小条替人进门、开它的卡。没有瞬移。
// 为什么不用 moveDo.ts 的 goInto：它认地图上的坐标、只认街（银行、医院是地标），进的是不开卡的屋（场所的屋没开卡，InsideBar 会马上把人请出去）。
import { PLACE_DEFS, type DistrictId } from './data';
import { findRow, pickAt } from './findPlaces';
import { SPOT_OF_PLACE } from './spots';
import { insideNow, leaveInside } from './inside';
import { armArrive, dropArrive, enterInto, pendingNow } from './mapGo';
import { afterTrip, whereNow } from './moveDo';
import { standsIn, verdict, type TripWhy } from './moveRule';
import { leaveVisit } from './net';
import { enterPlace, get, go, set, toast } from './store';
import { openTrip, tripTo } from './trip';

/** 这一下做了什么：'no' 走不开（说了那一句）；'here' 本来就在这家店里；'go' 就在那一片，走进去了（或者下一拍进；在水牛城第二下过了关、要去的就在圣劳伦斯，也是这个）；'trip' 弹了“怎么去”；'stay' 没动（在水牛城第一下只提醒过境、认不出的编号） */
export type GoKind = 'no' | 'here' | 'go' | 'trip' | 'stay';

/**
 * 去这家店（FIND 里的编号）。几处都有的挑离人最近的那一家（人在水牛城按圣劳伦斯算）。
 * 走不开：说那一句，人不动、单子不开、手机不收。就在那一片：直接进门，不花钱、不过时间。在别处：记一张“到了就进门”的小条，弹“怎么去”。
 */
export function goPlace(place: string): GoKind {
  const r=findRow(place), spot=SPOT_OF_PLACE[place];
  if(!r&&!spot)return 'stay';
  const w=whereNow(), d=r?pickAt(r,standsIn(w)):spot.id as DistrictId;
  const destination=r?.place||place, v=verdict(w,{t:'into',d});
  if(v.k==='no'){toast(v.say);return 'no';}
  const s = get();
  if (v.k === 'ok' && s.mode === 'street' && s.district === d && insideNow()?.place === destination) { if (s.panel !== destination) enterPlace(destination); return 'here'; }
  if (w.visit) leaveVisit(); /* 串门不挪人：告辞以后照串门前站的那一片算（判断本来就是按那一片做的） */
  afterTrip(null, false); /* 上一张没走成的单子记着的事（到家接着睡、到了进哪栋楼）一起忘掉：这一趟只为进这家店 */
  if (v.k === 'ok') {
    if (get().panel) set({ panel: null }); /* 手机、别的卡先收起来：开着卡的时候“到了就进门”不替人做主 */
    if (get().mode === 'street' && get().district === d) return enterInto(d, destination) ? 'go' : 'stay';
    leaveInside(); armArrive(d, destination);
    if (!go('street', d)) { dropArrive(); return 'stay'; }
    return 'go';
  }
  armArrive(v.to, destination); openTrip(v.to, 'into');
  if (tripTo() !== v.to) {
    dropArrive();
    /* 在水牛城第二下、要去的就在圣劳伦斯（联合车站、圣劳伦斯那家理发店）：守门已经收了过境钱、把人放在圣劳伦斯街上，单子不用开，直接走进去 */
    if (v.border && get().mode === 'street' && get().district === v.to) return enterInto(v.to, destination) ? 'go' : 'stay';
    return 'stay'; /* 单子没开出来（在水牛城第一下只提醒过境）：手机不收，提醒那句留在手机上看得见 */
  }
  if (get().panel) set({ panel: null });
  leaveInside(); /* 出发前先出楼：到站那一拍“到了就进门”看见人还在旧楼里会作废（InsideBar 出楼的那个效果排在它后面） */
  return 'trip';
}

/** “怎么去”单子上那一行：记着小条、小条去的就是这一片、这一趟不是去上班或回家，就写到了进哪一家；不然 ''（照旧用 whyLine） */
export function placeLine(to: DistrictId | null, why: TripWhy): string {
  if (why === 'work' || why === 'home') return '';
  const p = pendingNow(); if (!p || !to || p.district !== to) return '';
  const def = PLACE_DEFS[p.place];
  return def ? `🚪 Walk right into "${def.name}" on arrival` : '';
}

/* 开发时挂一个口子，自动化检查用它直接点「去」、看单子上那一行（正式构建不暴露） */
if (typeof window !== 'undefined' && process.env.NODE_ENV !== 'production') (window as unknown as Record<string, unknown>).__find = { go: goPlace, line: placeLine };

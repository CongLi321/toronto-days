'use client';
// “要去哪”这张单子现在开没开着：大地图上点了一个地名、手机「多伦多通」里点了一站，都是把目的地交到这里，
// 再由 TravelSheet.tsx 弹出“怎么去”的单子。单独放一个小文件，画地图的代码不用去引用界面组件。
import { useSyncExternalStore } from 'react';
import type { DistrictId } from './data';
import type { Way } from './transit';

let to: DistrictId | null = null; const subs = new Set<() => void>();
/** 这一趟是为了什么：'work' = 去上班（到了自动打卡，见 commute.ts）；'home' = 回家（到了直接进屋）；'into' = 去地图上的某栋楼（到了直接进去）。后两样见 moveDo.ts。单子一关就清掉 */
export type TripWhy = 'work' | 'home' | 'into' | null; let why: TripWhy = null;
let guard: ((dest: DistrictId, reason: TripWhy) => boolean) | null = null; /* moveDo.ts 登记：上班中、在路上、在水牛城要先过境时，不开单子 */
export function setTripGuard(f: ((dest: DistrictId, reason: TripWhy) => boolean) | null) { guard = f; }
const emit = () => subs.forEach((f) => f());
/** 打开“怎么去”的单子 */
export function openTrip(dest: DistrictId, reason: TripWhy = null) { if (guard?.(dest, reason)) return; to = dest; why = reason; emit(); }
export function closeTrip() { if (to === null) return; to = null; why = null; emit(); }
export const tripWhy = () => why;
export const tripTo = () => to;
export function useTrip(): DistrictId | null { return useSyncExternalStore((f) => { subs.add(f); return () => { subs.delete(f); }; }, () => to, () => null); }

// ── 路上：选好了走法、点了出发以后的那一段（画面在 RideScene.tsx，按钮在 RideHud.tsx） ──
export interface Ride { way: Way; to: DistrictId; fromName: string; toName: string; /** 这一趟算多少分钟、多少钱（transit.ts 算的） */ mins: number; fare: number; /** 地铁正赶上高峰 */ crowded: boolean; /** 开的什么车 */ car: string | null; /** 路上那一段放多久（毫秒，一路没被压着的话）；上路之前等多久 */ ms: number; waitMs: number }
/** 路上每一帧都在变的数：走了多少（0–1）、在等还是在走、在第几条道（0 左 1 中 2 右）、现在的快慢（0–1）、是不是被前面的慢车压住了、视角（0 车后 1 第一人称） */
/* On the two-way road (twoWay.ts) there are two lanes: 0 = the oncoming lane (left), 1 = yours (right). The walking fallback has three sidewalk lanes */
export const rideLive = { progress: 0, phase: 'wait' as 'wait' | 'go', lane: 1, speed: 0, blocked: false, cam: 0, /** 油门：1 加速、-1 刹车、0 不踩（只有自己开车、骑摩托的时候管用） */ gas: 0,
  /** the oncoming lane is clear far enough ahead to pass; an oncoming car is close while you are over the centre line */ clear: true, danger: false,
  /** bumps with oncoming cars on this trip, and the scene time of the last one (for the shake and the HUD line) */ crashes: 0, crashAt: -99, t: 0 };
/** How many lanes the ride has: three sidewalk lanes on foot, two on the road */
const lanesOf = (w: Way) => (w === 'walk' ? 3 : 2);
let ride: Ride | null = null, onArrive: (() => void) | null = null;
/** 上路。arrive：到了以后要做的事（扣车费、过时间、换到那条街——store 的 travelBy） */
export function startRide(r: Ride, arrive: () => void) { ride = r; onArrive = arrive; Object.assign(rideLive, { progress: 0, phase: r.waitMs > 0 ? 'wait' : 'go', lane: 1, speed: 0, blocked: false, cam: 0, gas: 0, clear: true, danger: false, crashes: 0, crashAt: -99, t: 0 }); emit(); }
/** 到了（走完了，或者点了跳过）：先办到了以后的事（换好场景），再把路上的画面收起来 */
export function arriveRide() { if (!ride) return; const f = onArrive; onArrive = null; try { if (f) f(); } finally { ride = null; emit(); } }
export const rideNow = () => ride;
export function useRide(): Ride | null { return useSyncExternalStore((f) => { subs.add(f); return () => { subs.delete(f); }; }, () => ride, () => null); }
/** Steer one lane left (-1) or right (1). On the road, left of your lane is the oncoming lane: you may go there to pass */
export function steer(dir: -1 | 1) { if (ride && rideLive.phase === 'go') rideLive.lane = Math.max(0, Math.min(lanesOf(ride.way) - 1, rideLive.lane + dir)); }
/** 踩油门（1）、踩刹车（-1）、松开（0） */
export function setGas(v: -1 | 0 | 1) { rideLive.gas = ride && rideLive.phase === 'go' ? v : 0; }
/** 换视角：车后 / 第一人称 */
export function toggleCam() { rideLive.cam = rideLive.cam ? 0 : 1; }

/* 开发时挂一个口子，自动化检查用它直接打开“怎么去”的单子（正式构建不暴露） */
if (typeof window !== 'undefined' && process.env.NODE_ENV !== 'production') (window as unknown as { __trip?: unknown }).__trip = { open: openTrip, close: closeTrip, to: tripTo, ride: rideNow, live: rideLive, steer, arrive: arriveRide };

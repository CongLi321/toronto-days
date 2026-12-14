'use client';
// 屋里能做的事的“小状态”：这间屋里有哪些能用的点、选中了第几个、左下角的列表开没开、自己正在做什么做到几时、试衣服换的上衣颜色到几时。
// 照 inside.ts 的写法单独放，不进 store.ts 的存档：出了门、刷新以后都不用记得；store.ts 是 CRLF 的共用文件，也不为这点事去碰它。
// 屋里 3D 的那一半（RoomSpots.tsx）把算好的点交到这里，屏幕上的那一半（RoomUseBar.tsx）从这里读：两边说的“第 2 个点”永远是同一个。
// 后半截是几个纯函数（自己的小人走到哪、按钮上写什么），不碰浏览器，好单独核对。
import { useSyncExternalStore } from 'react';
import { busyLine, type Spot, type Thing } from './roomUse';
import { alongWay, wayLen, type P2 } from './roomWay';
import type { Pose, Stand } from './venueRooms';

/** 小人在家具那儿做一件事要多久（毫秒）。这几秒里按钮是灰的 */
export const DO_MS = 6000;
/** 一直做着的那件事（钓鱼：面板开着就一直坐在钓位上）最长挂多久：六个钟头，只是一个“到头”的数，关面板就停。不用 Infinity：左下角那一条拿 until 减现在去 setTimeout，放不下的数浏览器会马上就响 */
export const STAY_MS = 6 * 60 * 60 * 1000;
/** 试衣服：自己的上衣换一个颜色，看多久（毫秒） */
export const TRY_MS = 30000;
/** 小人走路多快（米每秒）。屋子是个玩具屋，走一趟最多 1.8 秒，免得 6 秒都花在路上 */
export const WALK = 1.6;

/** 自己正在做的那件事：第几个点、从什么时候做到什么时候（Date.now 的毫秒） */
export interface Doing { i: number; start: number; until: number }
/** 同屋的别的玩家（规格 N7 用；今晚不画别的玩家，这一栏一直是空的） */
export interface RoomPeer { id: string; name: string; look: number; use: number }
export interface RoomUi {
  /** 这些点是哪间屋的（Inside.id）；不在屋里是 null */ id: string | null;
  spots: Spot[];
  /** 选中了第几个点，没选是 -1 */ sel: number;
  /** 左下角「🖐」点开的那一列开着没有 */ list: boolean;
  doing: Doing | null;
  /** 试衣服换上的颜色（Person.tsx 上衣色表里的第几个）和换到几时 */ wear: { c: number; until: number } | null;
  peers: RoomPeer[];
}
const EMPTY: RoomUi = { id: null, spots: [], sel: -1, list: false, doing: null, wear: null, peers: [] };
let state: RoomUi = EMPTY;
const subs = new Set<() => void>();
const put = (p: Partial<RoomUi>) => { state = { ...state, ...p }; subs.forEach((f) => f()); };
export const useRoomUi = <T,>(sel: (s: RoomUi) => T): T => useSyncExternalStore((f) => { subs.add(f); return () => { subs.delete(f); }; }, () => sel(state), () => sel(EMPTY));
export const roomUiNow = (): RoomUi => state;

/** 进了一间屋（或者出了门：id 传 null）。换了屋子就从头来：选中的、列表、正在做的、试穿的都清掉 */
export function setRoomSpots(id: string | null, spots: Spot[]) {
  if (id === state.id) { if (spots !== state.spots) put({ spots, sel: state.sel < spots.length ? state.sel : -1 }); return; }
  put({ ...EMPTY, id, spots });
}
/** 选中第 i 个点（点屋里的小标、点列表里的一行）；i 不对就是取消选中。选中以后列表收起来，左下角换成那一条 */
export function pickSpot(i: number) { put({ sel: Number.isInteger(i) && i >= 0 && i < state.spots.length ? i : -1, list: false }); }
/** 开关左下角的列表；不传就是反过来 */
export function toggleList(open?: boolean) { put({ list: open ?? !state.list }); }
/** 正在做着一件事（6 秒还没到） */
export const isDoing = (now = Date.now(), s: RoomUi = state): boolean => !!s.doing && s.doing.until > now;
/** 开始做第 i 个点上的事：小人走过去、做 6 秒、再走回来 */
export function startDoing(i: number, now = Date.now()) { put({ doing: { i, start: now, until: now + DO_MS } }); }
/**
 * 一直做着一件事，做多久由那件事自己的面板说了算（钓鱼：抛竿那一页开着多久，小人就在钓位上坐多久）。
 * 用哪个点：正在做的就是这件事就接着（不从门口重走一趟）；不然用选中的那个（点的是第二个钓位就去第二个）；都不是就用这间屋里第一个写着这件 run 的点。这间屋没有这件事：什么都不做。
 * 左下角那一条跟着选中它，按钮灰着写「正在钓鱼……」；这时候别的事点不了（isDoing 是真的），要先关面板——一个人一次只做一件事。
 */
export function holdThing(run: string, now = Date.now()) {
  const is = (k: number) => k >= 0 && state.spots[k]?.thing.run === run, live = state.doing && state.doing.until > now ? state.doing : null;
  const i = live && is(live.i) ? live.i : is(state.sel) ? state.sel : state.spots.findIndex((s) => s.thing.run === run); if (i < 0) return;
  put({ doing: { i, start: live && live.i === i ? live.start : now, until: now + STAY_MS }, sel: i, list: false });
}
/** 面板关了：holdThing 开的那件事到此为止，小人沿原路走回平常站的地方。6 秒的那种不碰（它自己会结束） */
export function letGo(now = Date.now()) { const d = state.doing; if (d && d.until - d.start > DO_MS && d.until > now) put({ doing: { ...d, until: now } }); }
/** 试衣服：上衣换成第 c 种颜色 30 秒 */
export function tryOnColor(c: number, now = Date.now()) { put({ wear: { c, until: now + TRY_MS } }); }

// ── 下面是纯函数 ──

/** 左下角列表里的一行一件事：同一件事（按钮上的字一样）只列一行，用排在最前面的那个点 */
export function menuOf(spots: readonly Spot[]): Spot[] {
  const seen = new Set<string>(), out: Spot[] = [];
  for (const s of spots) if (!seen.has(s.thing.label)) { seen.add(s.thing.label); out.push(s); }
  return out;
}
/**
 * 选中一件以后那一条上的按钮：写什么、灰不灰。
 * 正在做（这件，或者别的哪件）：灰的，写「正在跑……」这样的字（是别的那件就写那件的）；做不了（why：钱不够、太累了、没开门）：灰的，写原因；都没有：亮的，写按钮上的字。
 */
export function buttonOf(t: Thing, why: string, doingThing: Thing | null): { text: string; off: boolean } {
  if (doingThing) return { text: busyLine(doingThing), off: true };
  if (why) return { text: why, off: true };
  return { text: t.label, off: false };
}
/** 试衣服换哪种颜色：不和现在身上的一样，每试一次换一种（look 的十位是上衣颜色，见 Interior.tsx 的 wearing） */
export const tryColorOf = (look: number, k: number): number => { const now = Math.floor(look / 10) % 10; return (now + 1 + (((Math.floor(k) % 9) + 9) % 9)) % 10; };

/** 小人做这件事的时候在哪：x z y、面朝哪、摆什么姿势、是不是真的坐上去 / 站上去了 */
export interface Goal { x: number; z: number; y: number; ry: number; a?: Pose; on: boolean }
/** 站着的时候摆不出来的姿势：坐、跑（没有椅子、没站上跑步机，就站着） */
const NEEDS_SEAT: ReadonlySet<Pose> = new Set<Pose>(['Sitting', 'Run']);
/**
 * 做这件事的时候小人去哪：这件家具有能坐 / 能站上去的位置、而且这会儿没人占着（taken 是屋里画出来的人各占的位置），就上去，用那个位置现成的朝向和高度；
 * 被占了或者没有，就站到 at，面朝家具，坐、跑这两种姿势换成站着。
 */
export function meGoal(sp: Spot, taken: readonly Stand[]): Goal {
  const seat = sp.seat, pose = sp.thing.pose;
  if (seat && !taken.some((t) => t === seat || Math.hypot(t.x - seat.x, t.z - seat.z) < 0.3)) return { x: seat.x, z: seat.z, y: seat.y || 0, ry: seat.ry ?? Math.atan2(-seat.x * 0.12, 1), a: pose ?? seat.a, on: true };
  return { x: sp.at[0], z: sp.at[1], y: 0, ry: sp.ry, a: pose && NEEDS_SEAT.has(pose) ? 'Idle' : pose, on: false };
}
/** 平常站的地方面朝哪：和屋里的街坊一样，微微朝屋子中间转一点（看得见脸） */
export const homeRy = (x: number): number => Math.atan2(-x * 0.12, 1);
/** 走一趟要几秒：最少 0.3、最多 1.8；几乎不用挪的就不走 */
export const walkSecs = (dx: number, dz: number): number => { const d = Math.hypot(dx, dz); return d < 0.05 ? 0 : Math.min(1.8, Math.max(0.3, d / WALK)); };
export type MePhase = 'home' | 'walk' | 'do' | 'back';
/** 绕着家具走的路（roomWay.ts 的 wayOf）最多走几秒：比直线长，给多一点，6 秒里还剩一半多在那儿做 */
export const WAY_MAX = 2.6;
/**
 * 这一刻小人在哪、在干什么：走过去 → 在那儿做（做到 until）→ 走回来 → 站在自己的空位上。
 * home 是平常站的空位；goal 是 meGoal 给的；start / until 是 Doing 里的两个时刻；now 是现在（都是毫秒）。
 * way：绕开家具的那条路（头是 home、尾是 goal，RoomSpots.tsx 用 roomWay.ts 算好传进来）；不给就是直线，和原来一样。回来照原路倒着走。
 */
export function meAt(home: readonly [number, number], goal: Goal | null, start: number, until: number, now: number, way?: readonly P2[]): { x: number; z: number; y: number; ry: number; phase: MePhase } {
  const rest = { x: home[0], z: home[1], y: 0, ry: homeRy(home[0]), phase: 'home' as MePhase };
  if (!goal || !(now >= start)) return rest;
  const bent = !!way && way.length > 2, path: readonly P2[] = way && way.length > 1 ? way : [home, [goal.x, goal.z]];
  const L = wayLen(path), w = (bent ? Math.min(WAY_MAX, Math.max(0.3, L / WALK)) : walkSecs(goal.x - home[0], goal.z - home[1])) * 1000, t = now - start, end = until - start;
  if (t < w) { const p = alongWay(path, t / w); return { x: p.x, z: p.z, y: 0, ry: Math.atan2(p.dx, p.dz), phase: 'walk' }; }
  if (t < end) return { x: goal.x, z: goal.z, y: goal.y, ry: goal.ry, phase: 'do' };
  if (t < end + w) { const p = alongWay(path, 1 - (t - end) / w); return { x: p.x, z: p.z, y: 0, ry: Math.atan2(-p.dx, -p.dz), phase: 'back' }; }
  return rest;
}

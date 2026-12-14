'use client';
import { recordPlay } from './activityPlay';
// 钓鱼面板的小状态和几个动作：面板开没开、走到第几步、这一竿咬钩的是什么、抛了几竿、上了几条。不存档：刷新以后面板是关着的，这一竿作废。
// 写法照 inside.ts：一个模块变量、一张订阅表。算术全在 fishing.ts（纯的），画面在 FishGame.tsx；这个文件在两者中间，碰 store.ts 的只有这里。
// 这里永远不写 mini、不碰 panel：Hud.tsx 把任何小游戏当成“正忙”；在场所的屋里，谁把 panel 改掉或清掉，人就被弹出屋（见 InsideBar.tsx）。
// 时间都由调用的人传进来（界面传 performance.now()），随机数也可以传进来：这样测试能一步一步走，结果每次一样。
import { useSyncExternalStore } from 'react';
import { CAST, CATCHES, FISH_SPOT, FISH_TEXT, FREE_FUN, LAND_FUN, TRASH_FUN, caughtLine, fightProgress, fightShare, hookAt, isEvening, junkLine, junkOf, landedLine, lengthOf, newCast, newFight, oddsLine, pickCatch, priceOf, sellLabel, sizeText, skunkLine, soldLine, stepFight, type Cast, type Catch, type CatchId, type Fight } from './fishing';
import { insideNow } from './inside';
import { todOf } from './realClock';
import { thingsOf } from './roomUse';
import { advance, bump, get, moodOf, pay, set, toast, vegMax } from './store';
import { tallyN, tallyUp, type Tally } from './tally';

/** off 面板关着；info 只看鱼讯（占比那一页）；ready 等着抛竿；wait 等口（浮漂沉下去以后也还是这一步，直到提竿或者过了窗口）；fight 遛鱼；landed 上岸了，等着选去处 */
export type FishStep = 'off' | 'info' | 'ready' | 'wait' | 'fight' | 'landed';
/** 浮漂这会儿的样子：still 静着；nudge 假动，轻轻点一下；sunk 整个沉下去了（真咬钩） */
export type Bob = 'still' | 'nudge' | 'sunk';
/**
 * 面板的状态。at：这一竿抛下去的时刻（毫秒，和传进来的 now 同一个口径）；cast：等几秒、假动在哪几秒；c：这一竿咬钩的是哪一种（抛竿那一刻就定了）；
 * fight / last：遛鱼的状态和上一帧的时刻；cm / price / thing：上岸以后多长、渔具摊收多少、钓上来的杂物是什么；
 * casts / fish：这次打开面板以后抛了几竿、上了几条鱼（杂物不算鱼）；msg：面板上加粗的那一句（上一竿怎么样了、卖了、放了……）
 */
export interface FishUi { spot: string; step: FishStep; at: number; cast: Cast | null; c: Catch | null; bob: Bob; fight: Fight | null; last: number; cm: number; price: number; thing: string; casts: number; fish: number; msg: string }
export const FISH0: FishUi = { spot: FISH_SPOT, step: 'off', at: 0, cast: null, c: null, bob: 'still', fight: null, last: 0, cm: 0, price: 0, thing: '', casts: 0, fish: 0, msg: '' };
/** 假动的那一下画多久（秒）：fishing.ts 让两次假动、假动和真咬钩之间至少隔 0.8 秒，0.35 秒的一下不会和下一下连在一起 */
export const NUDGE_SECS = 0.35;

let ui: FishUi = FISH0;
const subs = new Set<() => void>();
const put = (p: Partial<FishUi>) => { ui = { ...ui, ...p }; subs.forEach((f) => f()); };
/* 这一竿结束了（没上来、卖了、放了……）：回到等着抛竿，只留下那一句话和两个计数 */
const toReady = (msg: string) => put({ step: 'ready', cast: null, c: null, bob: 'still', fight: null, cm: 0, price: 0, thing: '', msg });
export const fishNow = (): FishUi => ui;
export const useFish = <T,>(sel: (s: FishUi) => T): T => useSyncExternalStore((f) => { subs.add(f); return () => { subs.delete(f); }; }, () => sel(ui), () => sel(FISH0));

/** 现在是不是傍晚到夜里：钟点和屋里、街上的天色用同一个钟（realClock.ts 的 todOf；测试里没有浏览器，用的是游戏的钟） */
export const eveningNow = (mins: number = get().mins, ms: number = Date.now()): boolean => isEvening(todOf(mins, ms) / 60);
/** 浮漂在抛下去以后第 secs 秒是什么样子 */
export function bobAt(cast: Cast, secs: number): Bob {
  if (secs >= cast.wait) return 'sunk';
  return cast.fakes.some((f) => secs >= f && secs < f + NUDGE_SECS) ? 'nudge' : 'still';
}
/** 从累计数里读出每种鱼钓到过几条（给鱼讯牌下面那一行「你钓到过：…」） */
export function caughtOf(t: Tally): Partial<Record<CatchId, number>> {
  const n: Partial<Record<CatchId, number>> = {};
  for (const c of CATCHES) { const k = tallyN(t, 'fish:' + c.id); if (k > 0) n[c.id] = k; }
  return n;
}
/** 渔获卡上的三样字（分享专题画那张竖版的卡）。只有上岸的是一条鱼才有；杂物、还没上岸都是 null */
export function fishCard(u: FishUi = ui): { name: string; size: string; spot: string } | null {
  return u.step === 'landed' && u.c?.len ? { name: u.c.name, size: sizeText(u.cm), spot: u.spot } : null;
}

/**
 * 打开面板。page 是 'info' 的时候只开占比那一页（点鱼讯牌）；'fish' 是能抛竿的那一页。
 * 已经开着的：从占比那一页换到抛竿那一页可以；正在等口、遛鱼、刚上岸的，不打断这一竿。
 * 打开抛竿那一页时小人去钓位坐下（seat.hold），只看鱼讯不动（那是 6 秒的“看一眼”）。
 */
export function openFish(page: 'fish' | 'info' = 'fish'): void {
  if (page === 'fish' && (ui.step === 'off' || ui.step === 'info')) recordPlay('sport:fishing', 'selected');
  if (ui.step === 'off') { put({ ...FISH0, spot: insideNow()?.v === 'pinelake' ? 'Pine Ridge Lake' : FISH_SPOT, step: page === 'info' ? 'info' : 'ready' }); if (page === 'fish') seat?.hold('fish'); return; }
  if (ui.step === 'info' && page === 'fish') { put({ step: 'ready', msg: '' }); seat?.hold('fish'); } /* 鱼讯牌那一页点〔🎣 开钓〕：小人也去钓位坐下 */
}
/**
 * 关面板（点 ✕、出了门、换了屋子都走这里）。正在等口、遛鱼的这一竿作废，只损失已经付的饵钱。
 * 这次抛了三竿以上、一条鱼没上：屏幕上方出「空军」那一句。返回那一句（没有就是 null）。小人从钓位走回来（seat.free）。
 */
export function closeFish(): string | null {
  if (ui.step === 'off') return null;
  const line = skunkLine(ui.casts, ui.fish);
  ui = FISH0; subs.forEach((f) => f()); seat?.free();
  if (line) toast(line);
  return line;
}

/**
 * 抛竿：扣 $3 的饵、游戏里过半个钟头、娱乐 +8 社交 +2，这一刻按白天黑夜的占比定下咬钩的是哪一种（和钱、和之前钓到什么都没关系）。
 * 做不了（不在抛竿那一页、钱不够、在上班答题 / 摆摊 / 跑单）返回 false，什么都不动。
 */
export function castLine(now: number, rnd: () => number = Math.random): boolean {
  if (ui.step !== 'ready') return false;
  const s = get(); if (s.money < CAST.cost || s.shift || s.mini || s.ride) return false;
  const c = pickCatch(rnd(), eveningNow(s.mins)), cast = newCast(rnd);
  recordPlay('sport:fishing', 'start');
  pay(-CAST.cost, 'Fishing deck bait'); advance(CAST.mins); bump('fun', CAST.fun); bump('social', CAST.social); set({ mood: moodOf(get()) });
  put({ step: 'wait', at: now, cast, c, bob: 'still', fight: null, last: now, cm: 0, price: 0, thing: '', casts: ui.casts + 1, msg: '' });
  return true;
}

/* 上岸：是鱼就量长度、定价钱、娱乐 +4、记累计数；是杂物就说钓上来一件什么（杂物不算鱼，带走的时候才记） */
function land(c: Catch, f: Fight, rnd: () => number): void {
  recordPlay('sport:fishing', 'finish');
  if (!c.len) { const thing = junkOf(rnd()); put({ step: 'landed', fight: f, cm: 0, price: 0, thing, msg: junkLine(thing) }); return; }
  const share = fightShare(f), cm = lengthOf(c, share), price = priceOf(c, share);
  bump('fun', LAND_FUN); set({ tally: tallyUp(tallyUp(get().tally, 'fish'), 'fish:' + c.id) }); set({ mood: moodOf(get()) });
  put({ step: 'landed', fight: f, cm, price, thing: '', fish: ui.fish + 1, msg: landedLine(c, cm) });
}

/**
 * 点〔提竿〕：浮漂沉下去以后、在这种鱼的窗口里点才算数。返回这一下算什么（不在等口这一步是 null）。
 * 点早了、点晚了这一竿就结束；杂物不用遛，一提就上来。
 */
export function strike(now: number, rnd: () => number = Math.random): 'early' | 'ok' | 'late' | null {
  if (ui.step !== 'wait' || !ui.cast || !ui.c) return null;
  const r = hookAt(ui.c, (now - ui.at) / 1000 - ui.cast.wait);
  if (r !== 'ok') { recordPlay('sport:fishing', 'finish'); toReady(r === 'early' ? FISH_TEXT.early : FISH_TEXT.late); return r; }
  const f = newFight(ui.c, rnd);
  if (f.out === 'land') land(ui.c, f, rnd); else put({ step: 'fight', fight: f, last: now, bob: 'sunk' });
  return 'ok';
}

/**
 * 每一帧调一次（界面用 requestAnimationFrame）。held：这会儿按没按住〔按住收线〕。
 * 等口：浮漂的样子变了才通知界面；过了提竿的窗口还没点，就是「慢了」。遛鱼：往前走一步，断线、脱钩、上岸各有各的去处。
 */
export function tickFish(now: number, held: boolean, rnd: () => number = Math.random): void {
  if (ui.step === 'wait' && ui.cast && ui.c) {
    const t = (now - ui.at) / 1000;
    if (hookAt(ui.c, t - ui.cast.wait) === 'late') { recordPlay('sport:fishing', 'finish'); toReady(FISH_TEXT.late); return; }
    const bob = bobAt(ui.cast, t); if (bob !== ui.bob) put({ bob });
    return;
  }
  if (ui.step === 'fight' && ui.fight && ui.c) {
    const f = stepFight(ui.fight, (now - ui.last) / 1000, held, rnd);
    if (f.out === 'snap' || f.out === 'slip') { recordPlay('sport:fishing', 'finish'); toReady(FISH_TEXT[f.out]); return; }
    if (f.out === 'land') { land(ui.c, f, rnd); return; }
    put({ fight: f, last: now });
  }
}

/** 〔卖给渔具摊 $N〕：按上岸时量好的长度定的价钱到手 */
export function sellFish(): boolean {
  if (ui.step !== 'landed' || !ui.c?.len) return false;
  const price = ui.price; pay(price, 'Fish sold: ' + ui.c.name); toReady(soldLine(price));
  return true;
}
/** 〔带回家做菜〕：只有一斤货、大货有；屋里的菜 +1（现成的 veg，回屋点「做饭」时用掉）。放满了不做 */
export function cookFish(): boolean {
  if (ui.step !== 'landed' || !ui.c?.cook) return false;
  const s = get(); if (s.veg >= vegMax(s)) return false;
  set({ veg: s.veg + 1 }); toReady(FISH_TEXT.cooked);
  return true;
}
/** 〔放回海里〕：娱乐 +2 */
export function freeFish(): boolean {
  if (ui.step !== 'landed' || !ui.c?.len) return false;
  bump('fun', FREE_FUN); set({ mood: moodOf(get()) }); toReady(FISH_TEXT.freed);
  return true;
}
/** 〔带走扔垃圾桶〕：钓上来的杂物带走，娱乐 +2，累计数记一件 'trash' */
export function binJunk(): boolean {
  if (ui.step !== 'landed' || !ui.c || ui.c.len) return false;
  bump('fun', TRASH_FUN); set({ tally: tallyUp(get().tally, 'trash') }); set({ mood: moodOf(get()) }); toReady(FISH_TEXT.binned);
  return true;
}

/* 屋里能做的事（roomDo.ts）有没有接上钓鱼：接上了，钓位、鱼讯牌点了就开面板，面板自己的〔🎣 开钓〕按钮就不用出 */
let routed = false;
/** 钓鱼的时候自己的小人坐到钓位上：屋里能做的事那一套（roomUi.ts 的 holdThing / letGo）由登记的人传进来。hold('fish')：走到钓位、一直待着；free()：走回来。没人给就不管小人 */
export interface FishSeat { hold: (run: string) => void; free: () => void }
let seat: FishSeat | null = null;
/**
 * 把钓位、鱼讯牌交给这里：总装的人在 InsideExtras.tsx 里调一次 registerFish(onRun)。
 * 'fish'（钓位）开抛竿那一页，'fishinfo'（鱼讯牌）只开占比那一页。这里不引 roomDo.ts，登记的函数由调用的人传进来。
 * s：让小人坐到钓位上的两个函数（总装的人传 roomUi.ts 的 holdThing、letGo）。不传就不管小人；再登记一次不带 s 的，原来的也作废。
 */
export function registerFish(on: (name: string, fn: () => void) => unknown, s?: FishSeat): void {
  on('fish', () => openFish('fish')); on('fishinfo', () => openFish('info'));
  routed = true; seat = s ?? null; subs.forEach((f) => f());
}
/** 钓台上要不要出面板自己的〔🎣 开钓〕：没人登记过、或者屋里能做的事的表里钓台还没有“开钓”那一行，就要出 */
export const needOwnButton = (): boolean => !(routed && thingsOf('pier').some((t) => t.run === 'fish'));

/** 面板上的一个按钮。big：拇指按的那一个（抛竿、提竿、收线），不小于 64 像素 */
export interface FishBtn { id: 'cast' | 'hook' | 'reel' | 'sell' | 'cook' | 'free' | 'bin' | 'save' | 'go'; text: string; off?: boolean; big?: boolean }
/** 画面要的东西：msg 加粗的那一句；lines 小字；bob 浮漂（只在等口时有）；gauge 张力条和进度（只在遛鱼时有） */
export interface FishView { title: string; msg: string; lines: string[]; btns: FishBtn[]; bob: Bob | null; gauge: { tension: number; progress: number } | null }
/** 画面以外要知道的：身上的钱、屋里的菜和能放几份、是不是傍晚到夜里、每种鱼钓到过几条 */
export interface FishEnv { money: number; veg: number; vegMax: number; evening: boolean; caught: Partial<Record<CatchId, number>> }
/** 第一竿之前多说的两句（价钱、怎么才上得来）。抛过以后就不再占地方：价钱在按钮上，占比那一句一直摆着 */
const firstOnly = (u: FishUi, t: string): string => (u.casts ? '' : t);

/** 面板这一刻该写什么、出哪几个按钮（设计 2.3–2.6 的原话都从 fishing.ts 的 FISH_TEXT 来）。面板关着是 null */
export function fishView(u: FishUi, e: FishEnv): FishView | null {
  const title = u.spot === FISH_SPOT ? FISH_TEXT.title : '🎣 ' + u.spot + ' · Shore fishing', odds = oddsLine(e.evening), got = caughtLine(e.caught);
  const base = { title, msg: '', lines: [] as string[], btns: [] as FishBtn[], bob: null, gauge: null };
  switch (u.step) {
    case 'off': return null;
    case 'info': return { ...base, lines: [odds, FISH_TEXT.tips, got].filter(Boolean), btns: [{ id: 'go', text: '🎣 Start fishing' }] };
    case 'ready': {
      const broke = e.money < CAST.cost;
      return { ...base, msg: u.msg, lines: [firstOnly(u, FISH_TEXT.before), odds, firstOnly(u, FISH_TEXT.tips), got].filter(Boolean), btns: [{ id: 'cast', text: broke ? FISH_TEXT.broke : FISH_TEXT.cast, off: broke, big: true }] };
    }
    case 'wait': return { ...base, msg: u.bob === 'sunk' ? FISH_TEXT.bite : FISH_TEXT.wait, bob: u.bob, btns: [{ id: 'hook', text: FISH_TEXT.hook, big: true }] };
    case 'fight': return { ...base, msg: FISH_TEXT.fight, gauge: u.fight ? { tension: u.fight.tension, progress: fightProgress(u.fight) } : null, btns: [{ id: 'reel', text: 'Hold to reel', big: true }] };
    case 'landed': {
      if (!u.c?.len) return { ...base, msg: u.msg, btns: [{ id: 'bin', text: FISH_TEXT.bin }] };
      const full = e.veg >= e.vegMax;
      const cook: FishBtn[] = u.c.cook ? [{ id: 'cook', text: full ? FISH_TEXT.full : FISH_TEXT.cook, off: full }] : [];
      return { ...base, msg: u.msg, btns: [{ id: 'sell', text: sellLabel(u.price) }, ...cook, { id: 'free', text: FISH_TEXT.free }, { id: 'save', text: FISH_TEXT.save }] };
    }
  }
}

/* 开发时在浏览器控制台里可用 __fish（正式构建不暴露）：无头工具在钓台上抛竿、提竿、看状态用它 */
if (typeof window !== 'undefined' && process.env.NODE_ENV !== 'production') (window as unknown as Record<string, unknown>).__fish = { now: fishNow, open: openFish, close: closeFish, cast: (rnd?: () => number) => castLine(performance.now(), rnd), strike: () => strike(performance.now()) };

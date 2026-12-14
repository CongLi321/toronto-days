'use client';
// 机场照真的顺序走一遍：办登机牌（不收钱）→ 过安检 → 登机口 → 登机回老家 → 落地在到达大厅（规格 indoors 3.4）。
// 三个按钮长在屋里的家具上（值机柜台 / 自助值机机、安检门、登机口柜台；roomUse.ts 里机场那几行写着 run: 'pass' / 'security' / 'board'），
// 点了以后屋里那一套（roomDo.ts 的 doThing）按名字把事交到这里，钱、时间、那句话都是这里自己管。
// 这里不引 roomDo.ts：登记函数当参数传进来，registerAirport(onRun) 由总装的人在 InsideExtras.tsx 里调一次。
// 登机牌只记在这一次游戏里（不存档）：离开机场这条街就作废（useAirportPass），登了机也就没了。
// 判断都在纯函数 flowStep / afterBoard 里；测试见 airport.test.ts。
import { useEffect } from 'react';
import { insideNow } from './inside';
import { enterInto } from './mapGo';
import { advance, doAct, get, toast, useGame } from './store';

export const AIRPORT = 'airport';
/** 机场这几句话（规格 3.4 的原话；最后一句是给“长着登机口样子、却不是登机口那个场所”的屋子的） */
export const FLOW_TEXT = {
  pass: 'Boarding pass in hand: Toronto → home. You pay for the ticket at boarding. Head through security first.',
  noPass: 'Get your boarding pass at the check-in counter first (it\'s free; you pay for the ticket at boarding).',
  through: 'Bag through the scanner, you through the gate. Beep. You\'re clear.',
  lookOnly: 'You can only watch the planes from here. To board, get a boarding pass in the departures hall and go through security.',
} as const;
/** 家具那一行没递过来分钟数时用的：值机柜台 10 分钟（自助值机机是 2 分钟，表里写着），安检 5 分钟 */
export const PASS_MINS = 10, SECURITY_MINS = 5;

export type FlowAct = 'pass' | 'security' | 'board';
/** 人这会儿在哪：是不是在街上那一层（mode 是 street）、哪条街、在哪间屋（场所、屋子的种类和变体） */
export interface Where { street: boolean; district: string; place?: string; kind?: string; v?: string }
/** 做一步的结果：ok 办成没有；pass 之后手上有没有登机牌；say 屏幕上方那句话（空的就不说）；into 接着进哪个场所；fly 该去真的登机了（交给 doAct('flyhome')） */
export interface FlowOut { ok: boolean; pass: boolean; say: string; into: 'gate' | null; fly: boolean }

/**
 * 机场的一步。不在机场这条街上：什么都不做（这三件家具只在机场的屋里）。
 * pass：拿到登机牌，不收钱；已经有了就再打一张，还是那一张。
 * security：没牌过不去；有牌就过，人直接进登机口。安检口场所、长着安检口样子的背景楼都能过。
 * board：只有登机口这个场所能登机（长着登机口样子的别的屋子只能看）；没牌不让登；有牌就去登机，成没成看 afterBoard。
 */
export function flowStep(pass: boolean, act: FlowAct, w: Where): FlowOut {
  const no = (say = ''): FlowOut => ({ ok: false, pass, say, into: null, fly: false });
  if (!w.street || w.district !== AIRPORT) return no();
  if (act === 'pass') return { ok: true, pass: true, say: FLOW_TEXT.pass, into: null, fly: false };
  if (act === 'security') return pass ? { ok: true, pass: true, say: FLOW_TEXT.through, into: 'gate', fly: false } : no(FLOW_TEXT.noPass);
  if (w.place !== 'gate') return no(FLOW_TEXT.lookOnly);
  return pass ? { ok: true, pass: true, say: '', into: null, fly: true } : no(FLOW_TEXT.noPass);
}
/** 登机以后：飞成了，登机牌用掉，人落在到达大厅；没飞成（钱不够、太累，doAct 自己说了为什么），牌还在手上，人留在登机口 */
export function afterBoard(flew: boolean): { pass: boolean; into: 'arrivals' | null } { return flew ? { pass: false, into: 'arrivals' } : { pass: true, into: null }; }

/**
 * 家具那一行写的分钟数。roomDo.ts 递过来的是点了的那个点（Spot，分钟在 thing.mins 里）；也认直接递家具那一行（Thing，分钟在 mins 里）。
 * 认不出来、或者不像话（负的、超过两个钟），用 d。
 */
export function minsOf(x: unknown, d: number): number {
  const o = x && typeof x === 'object' ? (x as { mins?: unknown; thing?: unknown }) : null;
  const t = o && o.thing && typeof o.thing === 'object' ? (o.thing as { mins?: unknown }).mins : undefined, own = o ? o.mins : undefined;
  const m = typeof own === 'number' ? own : typeof t === 'number' ? t : NaN;
  return Number.isFinite(m) && m >= 0 && m <= 120 ? m : d;
}

/* 登机牌：只在这一次打开游戏里，不存档 */
let pass = false;
export const hasPass = (): boolean => pass;
export function dropPass(): void { pass = false; }
/** 什么时候登机牌还算数：人在机场这条街上（屋里屋外都算，在屋里的时候 mode 也还是 street）。去了大地图、回了出租屋、换了一条街，都作废 */
export const passKept = (mode: string, district: string): boolean => mode === 'street' && district === AIRPORT;

const whereNow = (): Where => { const s = get(), at = insideNow(); return { street: s.mode === 'street', district: s.district, place: at?.place, kind: at?.kind, v: at?.v }; };

/** 办登机牌（值机柜台、自助值机机）。办成了返回 true */
export function runPass(arg?: unknown): boolean {
  const out = flowStep(pass, 'pass', whereNow()); if (!out.ok) return false;
  advance(minsOf(arg, PASS_MINS)); pass = out.pass; toast(out.say); return true;
}
/** 过安检（安检门）。过了就直接进登机口那个场所；出门还是回到当初进出发大厅的门口 */
export function runSecurity(arg?: unknown): boolean {
  const out = flowStep(pass, 'security', whereNow()); if (!out.ok) { if (out.say) toast(out.say); return false; }
  advance(minsOf(arg, SECURITY_MINS)); toast(out.say);
  if (out.into) enterInto(AIRPORT, out.into, false);
  return true;
}
/** 登机 · 回老家（登机口柜台）：就是现成的 flyhome，钱和时间都由 doAct 管。用“做之前和做之后的游戏时间变没变”认成没成 */
export function runBoard(): boolean {
  const out = flowStep(pass, 'board', whereNow()); if (!out.ok) { if (out.say) toast(out.say); return false; }
  const before = get().mins; doAct('flyhome'); const next = afterBoard(get().mins !== before);
  pass = next.pass; if (next.into) enterInto(AIRPORT, next.into, true); /* 出到达大厅的门，站在到达大厅门口 */
  return !next.pass;
}

/** 一件机场的事：拿到的参数是点了的那个点（不用也行），办成了返回 true */
export type AirportRun = (arg?: unknown) => boolean;
export const AIRPORT_RUNS: Record<FlowAct, AirportRun> = { pass: runPass, security: runSecurity, board: runBoard };
/** 把三件事登记到屋里那一套去：总装的人调一次 registerAirport(onRun)（onRun 是 roomDo.ts 的） */
export function registerAirport(onRun: (name: string, fn: AirportRun) => void): void {
  for (const [name, fn] of Object.entries(AIRPORT_RUNS)) onRun(name, fn);
}

/** 离开机场这条街，登机牌作废。挂在 InsideExtras.tsx 的 useInsideExtras 里（在不在屋里都会跑） */
export function useAirportPass(): void {
  const keep = useGame((s) => passKept(s.mode, s.district));
  useEffect(() => { if (!keep) dropPass(); }, [keep]);
}

/* 开发时在浏览器控制台里可用 __airport（正式构建不暴露）：pass() 看手上有没有登机牌，run.pass() / run.security() / run.board() 直接办；无头工具走机场用它 */
if (typeof window !== 'undefined' && process.env.NODE_ENV !== 'production') (window as unknown as { __airport?: unknown }).__airport = { pass: hasPass, run: AIRPORT_RUNS, flowStep };

'use client';
// 出身签在网页这一头（2026-11-27）：本机记着的那一支、向服务器要签、要不到就按同一套规矩在本机抽、放下。
// 规矩本身在 server/originLot.mjs（服务器和网页共用一份），签面上的字在 originCard.ts；这里只管“问谁、记在哪”。
//
// 本机记一条 localStorage['szlife3d_lot'] = { id, at, by, down }：抽到什么、哪一刻抽的（按这台设备的钟）、谁抽的（'server' / 'local'）、放下过没有。
// 「重新开始」只清存档（szlife3d_v1），不动这一条，所以断着网重开也重抽不了。
//
// 服务器的回话（origin）登记在 net.ts 的 onMsg 上，net.ts 的 switch 里不用加 case。
// 服务器还是老版本时不认识 origin.draw，一个字都不回：等到点了就在本机抽，游戏照常能开局，只是别人看不到出身标记。
import { onMsg, send } from './net';
import { originOf, type OriginId } from './origins';
import { REDRAW_MS, nextLot, pickLot } from '../server/originLot.mjs';

/** 本机那条记录的名字 */
export const LOT_KEY = 'szlife3d_lot';
/** 等服务器回话最多等多久（毫秒）。到点没回音就在本机抽 */
export const ASK_MS = 3000;
/** 放下一支签以后按它开局的那一种 */
const PLAIN: OriginId = 'poor';

/** 本机记的那支签。at 是这台设备的钟；by 是谁抽的；down 是放下过（抽到的本来就是白手起家时没有放下这回事，永远是 false） */
export interface LotRec { id: OriginId; at: number; by: 'server' | 'local'; down: boolean }
/** 抽签页拿到的答复：那支签，加上下一支新签最早什么时候出（本机的钟）、这一次是不是新抽的 */
export interface LotAnswer extends LotRec { next: number; fresh: boolean }

/** 把读出来的东西认成一条记录。出身不是五种之一、时刻不是正常的数，都当成没有签（和服务器的认法一样）；by 认不出按本机抽的算，不替服务器打包票 */
export function readLot(raw: unknown): LotRec | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as { id?: unknown; at?: unknown; by?: unknown; down?: unknown };
  const o = typeof r.id === 'string' ? originOf(r.id) : null;
  if (!o || typeof r.at !== 'number' || !Number.isFinite(r.at)) return null;
  return { id: o.id, at: r.at, by: r.by === 'server' ? 'server' : 'local', down: r.down === true && o.id !== PLAIN };
}

/**
 * 在本机抽：和服务器同一个函数（nextLot）。旧签不满 24 小时回旧签（连同它是谁抽的、放下过没有），满了或者从没抽过才新抽一支。
 * 最后一个参数永远是 false：网页只在建角色那一页抽签，这时本机没有人生。
 */
export function drawLocal(prev: LotRec | null, now: number, r: number): LotAnswer {
  const { lot, fresh } = nextLot(prev, now, r, false);
  if (prev && !fresh && lot === prev) return { ...prev, next: prev.at + REDRAW_MS, fresh: false };
  const id = (lot ? originOf(lot.id)?.id : null) || pickLot(r), at = lot && Number.isFinite(lot.at) ? lot.at : 0; /* lot 是空的只有一种情况：钟坏了又没有旧签。照样给一支，时刻记 0，下次钟好了会重抽 */
  return { id, at, by: 'local', down: false, next: at + REDRAW_MS, fresh: true };
}

/**
 * 把服务器的回话认成答复。给不出签（id 是空的：账号在云端有存档却没有签的记录）或者回的东西认不出，回 null，调用的人改在本机抽。
 * - 时刻换成本机的钟：服务器回了 wait（离下一支新签还有多少毫秒），就用“现在 + wait − 24 小时”当抽签的时刻，手机的钟不准也不会把“还要等多久”说错。
 * - 放下：服务器说放下了就是放下了。服务器没说、但本机记着同一支签放下过（放下以后还没来得及报上去），也算放下——放下不能反悔。新抽的签没有放下这回事。
 */
export function fromServer(m: Record<string, unknown>, prev: LotRec | null, now: number): LotAnswer | null {
  const o = typeof m.id === 'string' ? originOf(m.id) : null; if (!o) return null;
  const num = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? v : null);
  const wait = num(m.wait), next = num(m.next), sat = num(m.at);
  const at = wait !== null ? now + Math.min(Math.max(wait, 0), REDRAW_MS) - REDRAW_MS : next !== null ? next - REDRAW_MS : sat !== null ? sat : now;
  const fresh = m.fresh === true;
  const down = o.id !== PLAIN && (m.down === true || (!fresh && !!prev && prev.down && prev.id === o.id));
  return { id: o.id, at, by: 'server', down, next: at + REDRAW_MS, fresh };
}

/* 存不进本机（无痕模式、空间满了）时，这一页自己先记着 */
let mem: LotRec | null = null, offDisk = false;
function keep(a: LotRec): LotRec {
  const rec: LotRec = { id: a.id, at: a.at, by: a.by, down: a.down }; mem = rec;
  try { localStorage.setItem(LOT_KEY, JSON.stringify(rec)); offDisk = false; } catch { offDisk = true; }
  return rec;
}
/**
 * 本机记着的那支签；没抽过、记录坏了都是 null。过了 24 小时的也照样回（这一世就是按它开的局），要不要出新签由 nextLot 和 restartText 自己看时刻。
 * 以本机存的那一条为准；只有存不进去、读不出来的时候才用这一页自己记着的。
 */
export function lotNow(): LotRec | null {
  if (offDisk) return mem;
  let j: string | null; try { j = localStorage.getItem(LOT_KEY); } catch { return mem; }
  if (j === null) return null;
  try { return readLot(JSON.parse(j)); } catch { return null; }
}

/* 正在等的那一次（同时只问一次）、等回话的那个函数（回话晚到时它已经是空的，晚到的就没人理）、这一次建角色已经亮出来的签 */
let pending: Promise<LotAnswer> | null = null, waiting: ((m: Record<string, unknown>) => void) | null = null, seen: LotAnswer | null = null;

/**
 * 抽签：向服务器发 origin.draw 并等回话。没连上就马上在本机抽；ms 毫秒没回音也在本机抽；服务器给不出签也在本机抽。
 * 到点以后才到的回话不理（那支签留在服务器上，下次重开会拿到它）。结果记进本机那条记录。
 * 正在等的时候再调一次，拿到的是同一次的结果，不会问两遍。
 */
export function askLot(ms: number = ASK_MS): Promise<LotAnswer> {
  if (pending) return pending;
  const p = new Promise<LotAnswer>((resolve) => {
    let over = false;
    const end = (a: LotAnswer) => { if (over) return; over = true; clearTimeout(timer); waiting = null; keep(a); seen = a; resolve(a); };
    const local = () => end(drawLocal(lotNow(), Date.now(), Math.random()));
    const timer = setTimeout(local, Math.max(0, ms));
    waiting = (m) => { const a = fromServer(m, lotNow(), Date.now()); if (a) end(a); else local(); };
    if (!send({ t: 'origin.draw' })) local();
  });
  pending = p; void p.then(() => { if (pending === p) pending = null; });
  return p;
}
onMsg.set('origin', (m) => { waiting?.(m); });

/**
 * 这一次建角色已经亮出来的签（没有就是 null）。抽签页点「上一步」回去改名字和长相、再回来时用它，签不会变，也不用再晃一遍。
 * 只在这支签的 24 小时里算数：过了就得重新问（那时服务器该出新签了）。
 */
export function lotSeen(): LotAnswer | null { return seen && Date.now() < seen.next ? seen : null; }
/** 这支签已经拿去开局了：下一次建角色要重新问服务器 */
export function lotUsed(): void { seen = null; }

/**
 * 放下本机记着的那支签：这一世改按白手起家开始。记在本机；服务器那一头在建好角色、报上出身（profile 里的 origin）时记下。
 * 抽到的本来就是白手起家、或者根本没有签，什么都不做，回 false。
 */
export function putDown(): boolean {
  const rec = lotNow(); if (!rec || rec.id === PLAIN) return false;
  keep({ ...rec, down: true });
  if (seen && seen.id === rec.id) seen = { ...seen, down: true };
  return true;
}

/* 开发时挂一个口子：看本机那条记录、直接问一次、把某一支签摆上抽签页（截图用：先 show('wealthy')，再走到第 4 步）、清掉记录。正式构建不暴露 */
if (typeof window !== 'undefined' && process.env.NODE_ENV !== 'production') (window as unknown as { __origin?: unknown }).__origin = {
  now: lotNow, ask: askLot, seen: lotSeen, down: putDown,
  show: (id: string, by: string = 'local', down: boolean = false, fresh: boolean = true) => { const r = readLot({ id, at: Date.now(), by, down }); if (r) { keep(r); seen = { ...r, next: r.at + REDRAW_MS, fresh }; } return seen; },
  clear: () => { seen = null; mem = null; try { localStorage.removeItem(LOT_KEY); } catch { /* 忽略 */ } },
};

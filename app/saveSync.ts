// 云存档的版本号：两台设备登同一个账号时，不再悄悄互相盖掉进度（规格 accounts 3.6）。
// 服务器给每份云存档记一个版本号（它收下这份存档的时刻，没有存档是 0）。这台设备在 localStorage 的 szlife3d_saveat 里记着
// 「我最后一次和云端对上的是哪个版本」，上传时带上它（base）；云端已经不是这个版本了（别的设备传过、清过），服务器就不收，
// 这台设备停止上传，让玩家到账号页自己选用哪一份。不挡着玩。
// 这个文件不引 ./net：以后 net.ts 会引它，反过来就成环了。localStorage 读写都包在 try 里：无痕模式、Node 里跑测试，没有也不报错。
import { useSyncExternalStore } from 'react';

/** 登录时该做什么：pull 从云端拉下来、push 照常上传、ask 停止上传并问玩家、idle 什么都不用做（还没建角色，云端也没有） */
export type SaveAct = 'pull' | 'push' | 'ask' | 'idle';
/** 云端那份「另一份进度」：版本号、游戏分钟数、来多伦多第几天（给账号页那一行用） */
export type Stale = { at: number; mins: number; day: number };
/** 登录时要知道的几件事：本机有没有角色、本机的游戏分钟数，和服务器 welcome 里带的 hasSave、saveAt、saveMins */
export type SaveWelcome = { created: boolean; mins: number; hasSave: boolean; saveAt?: unknown; saveMins?: unknown };

/** localStorage 里记版本号的键 */
export const SAVE_AT_KEY = 'szlife3d_saveat';
/** 停止上传时弹的那句提示 */
export const STALE_TIP = 'The cloud has a different save, so this device won\'t upload for now. Go to Phone → Settings → Account to choose which one to keep';

/* 服务器发来的版本号、分钟数：有限的非负数才认 */
const num = (v: unknown): number | null => (typeof v === 'number' && Number.isFinite(v) && v >= 0 ? v : null);
const dayOfMins = (mins: number) => Math.floor(mins / 1440) + 1;

/**
 * 纯规则：登录时按 3.6 那张表决定做什么，以及这台设备从此记着哪个版本号（null 是「没记过」）。
 * token 是本机记着的版本号；saveAt 不是数字说明服务器是老版本（不懂版本号），那就照老办法：有角色就传，没角色、云端有就拉，什么都不记。
 */
export function decide(f: SaveWelcome & { token: number | null }): { act: SaveAct; token: number | null } {
  const at = num(f.saveAt), token = f.token;
  if (at === null) return { act: f.created ? 'push' : f.hasSave ? 'pull' : 'idle', token };
  if (!f.created) return f.hasSave ? { act: 'pull', token: at } : { act: 'idle', token: 0 };
  if (token === null) {
    /* 升级前的老玩家：第一次只能按游戏分钟数猜那份是不是自己传的（规格的风险第 8 条） */
    if (!f.hasSave) return { act: 'push', token: 0 };
    const mine = num(f.mins) ?? 0, cloud = num(f.saveMins) ?? 0;
    return mine >= cloud ? { act: 'push', token: at } : { act: 'ask', token: null };
  }
  /* 和云端一样就照常传；不一样（别的设备传过、清过）就问，哪怕本机的分钟数更大：另一台可能点过「重新开始」 */
  return token === at ? { act: 'push', token } : { act: 'ask', token };
}

/* 这一页的状态。版本号每次都从 localStorage 读（同一台设备的几个标签页看到的一样）；存不进去时才只记在内存里 */
let mem: number | null = null, memOnly = false, blocked = false, stale: Stale | null = null, force = false;
const subs = new Set<() => void>();
const notify = () => subs.forEach((f) => f());

function readToken(): number | null {
  if (memOnly) return mem;
  try {
    const v = localStorage.getItem(SAVE_AT_KEY);
    return typeof v === 'string' && /^[0-9]{1,16}$/.test(v) ? Number(v) : null;
  } catch { return mem; }
}
function writeToken(t: number | null) {
  mem = t;
  try {
    if (t === null) localStorage.removeItem(SAVE_AT_KEY); else localStorage.setItem(SAVE_AT_KEY, String(t));
    memOnly = false;
  } catch { memOnly = true; /* 存不进去（无痕模式满了、没有 localStorage）：这一页照样对，刷新以后按「没记过」处理 */ }
}
function setStale(s: Stale | null) { blocked = !!s; stale = s; notify(); }

/**
 * 收到 welcome 时调一次：读出本机记着的版本号，按 decide 决定做什么，记下新的版本号。
 * 回 'pull' 就发 save.get；回 'ask' 就弹 STALE_TIP（上传已经停了）。点过「重新开始」要清云端的那一条路不要调它，等 save.clear 回来的 save.ok。
 */
export function saveWelcome(w: SaveWelcome): SaveAct {
  const old = readToken(), r = decide({ ...w, token: old });
  if (r.token !== old) writeToken(r.token);
  force = false;
  if (r.act === 'ask') { const mins = num(w.saveMins) ?? 0; setStale({ at: num(w.saveAt) ?? 0, mins, day: dayOfMins(mins) }); }
  else setStale(null);
  return r.act;
}

/**
 * 收到 save.ok { at }、save.stale { at, mins }、save.data { at } 时调。回 true 表示该弹 STALE_TIP（刚刚停的；已经停着的不重复弹）。
 * save.ok：云端收下了，记下新版本号，不再拦。save.data：拉下来的那份导入成功以后调，本机和云端对上了。
 * save.stale：云端不是本机记着的那份了，停止上传，账号页出现「用云端的 / 用这台的」。
 */
export function gotSave(m: unknown): boolean {
  if (!m || typeof m !== 'object') return false;
  const o = m as { t?: unknown; at?: unknown; mins?: unknown }, at = num(o.at);
  if (at === null) return false;
  if (o.t === 'save.ok' || o.t === 'save.data') { writeToken(at); force = false; if (blocked) setStale(null); return false; }
  if (o.t === 'save.stale') {
    const was = blocked, mins = num(o.mins) ?? 0;
    force = false; setStale({ at, mins, day: dayOfMins(mins) });
    return !was;
  }
  return false;
}

/** save.put 里要摊开的那一段：记着版本号就带 base；玩家点了「用这台的」，下一次再带 force: true（只带一次） */
export function saveBase(): { base?: number; force?: true } {
  const t = readToken();
  if (t === null) return {};
  if (force) { force = false; return { base: t, force: true }; }
  return { base: t };
}

/** 现在是不是停着不上传（云端有另一份进度，等玩家选） */
export const saveBlocked = (): boolean => blocked;
/** 云端那份另一份进度（没有是 null） */
export const staleNow = (): Stale | null => stale;
/** 给账号页用：云端那份另一份进度，变了会重画（照 app/inside.ts 的写法） */
export const useStale = (): Stale | null => useSyncExternalStore((f) => { subs.add(f); return () => { subs.delete(f); }; }, () => stale, () => null);

/** 玩家点了「用这台的」（确认过）：不再拦，下一次上传带 force: true 盖掉云端那份。调完马上传一次云存档 */
export function pushAnyway() { force = true; setStale(null); }

/** 忘掉本机记着的版本号（换账号、回到开头之前），并且不再拦 */
export function clearToken() { writeToken(null); memOnly = false; force = false; setStale(null); }

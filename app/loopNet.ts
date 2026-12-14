'use client';
// 闭环专题自己的一小块联网状态（2026-11-27）：「谁能看我的家当」现在是几，和服务器刚送来的「你不在的时候」。
// 两种新消息（show.ok、back）在这里登记到 net.ts 的 onMsg 上，net.ts 的 switch 里不用再加 case。
// 家当怎么算、回来卡上的字怎么拼都在 showOff.ts；这里只管发和收。
import { useSyncExternalStore } from 'react';
import { act, onMsg, send } from './net';
import { asHide, backEmpty, readBack, type Back, type Show } from './showOff';

export interface LoopState {
  /** 谁能看我的家当：0 所有人 / 1 只给好友 / 2 不公开（以服务器回的 show.ok 为准，换了设备也对得上） */ hide: 0 | 1 | 2;
  /** 服务器回过 show.ok 没有。没回过 = 还没连上，或者服务器是不认识家当的老版本：这时「谁能看」那一行点了也没用，界面可以先不显示 */ ready: boolean;
  /** 你不在的时候谁来过、谁道了喜、好友报了什么喜。回来卡看过就清；没有就是 null */ back: Back | null;
}
let state: LoopState = { hide: 0, ready: false, back: null };
const subs = new Set<() => void>();
const setLoop = (p: Partial<LoopState>) => { state = { ...state, ...p }; subs.forEach((f) => f()); };
/** 不在组件里的时候读一下 */
export const getLoop = (): LoopState => state;
export function useLoop<T>(sel: (s: LoopState) => T): T { return useSyncExternalStore((f) => { subs.add(f); return () => { subs.delete(f); }; }, () => sel(state), () => sel(state)); }

/** 最近一次发出去的家当：改「谁能看」的时候顺手再带一遍，两样在服务器上是同一刻的 */
let lastShow: Show | null = null;
/** 把家当报给服务器。ask 为真时让服务器回一条 show.ok（刚连上时用，好知道「谁能看」现在是几）。没连上返回 false，什么都不提示 */
export function sendShow(show: Show, ask = false): boolean {
  const ok = send(ask ? { t: 'show.put', show, ask: 1 } : { t: 'show.put', show });
  if (ok) lastShow = show; return ok;
}
/** 改「谁能看我的家当」。没连上会提示一句；界面上的字等服务器回了 show.ok 才变（没改成就不会显示成改了） */
export function setHide(v: number): boolean {
  const hide = asHide(v);
  return act(lastShow ? { t: 'show.put', show: lastShow, hide } : { t: 'show.put', hide });
}
/** 回来卡看过了 */
export function clearBack() { if (state.back) setLoop({ back: null }); }

const gotShowOk = (m: Record<string, unknown>) => setLoop({ hide: asHide(m.hide), ready: true });
/** 三张单子都空（或者发来的是垃圾）就当没收到：什么都没发生，就什么都不弹。还没建角色时显不显示由回来卡自己看存档决定 */
const gotBack = (m: Record<string, unknown>) => { const b = readBack(m); if (!backEmpty(b)) setLoop({ back: b }); };
onMsg.set('show.ok', gotShowOk);
onMsg.set('back', gotBack);

/* 开发时挂一个口子：不用等服务器，直接塞一张回来卡、或者假装服务器回了话（正式构建不暴露） */
if (typeof window !== 'undefined' && process.env.NODE_ENV !== 'production') (window as unknown as { __loop?: unknown }).__loop = { state: getLoop, back: gotBack, ok: gotShowOk, clear: clearBack };

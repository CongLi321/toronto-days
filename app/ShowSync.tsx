'use client';
// 把自己的「家当」报给服务器（2026-11-27）。不画东西，只在后面干活。
// 连上而且建好了角色：先报一次，顺便问一声「谁能看」现在是几（换了设备也对得上）；之后家当真的变了才再报，最快三秒一次。
// 家当怎么算在 showOff.ts，怎么发在 loopNet.ts；这里只管「什么时候发」。没连上就不发，也不提示：连上以后会自己补报。
import { useEffect, useState } from 'react';
import { sendShow } from './loopNet';
import { useNet } from './net';
import { showOf, type Show } from './showOff';
import { get, savingStopped, useGame } from './store';

/** 两次上报之间最少隔多久（毫秒）。连着办几件事（搬家、提车、领成就）只发最后那一份，服务器那头不会被刷 */
export const SHOW_GAP = 3000;
/** 九样拼成一行字：一样都没变，这行字就一样，不用再发 */
export const showKey = (s: Show): string => [s.home, s.own, s.homes, s.plots, s.car, s.eb, s.tl, s.ach, s.tid].join('|');
/** 现在该怎么办：-1 = 和发出去的那一份一样，不用发；0 = 现在就发；正数 = 离上一次还不到三秒，等这么多毫秒再发。
 *  sent 是这次连上以后发出去的那一份（还没发过是 null：第一份不用等）；钟被往回拨了也最多等三秒 */
export function showWait(now: number, sentAt: number, sent: string | null, key: string): number {
  if (sent === key) return -1;
  if (sent === null) return 0;
  const left = sentAt + SHOW_GAP - now;
  return left > 0 ? Math.min(SHOW_GAP, Math.ceil(left)) : 0;
}

/** 这几样从外面给，测试里就能换成假的钟和假的发送：现在的家当、发出去（ask = 要服务器回一句「谁能看」）、现在几点、过一会儿再做（返回「不做了」） */
export interface ShowSyncIo { read: () => Show; send: (s: Show, ask: boolean) => boolean; now: () => number; later: (f: () => void, ms: number) => () => void }
/** 「什么时候发」的那点记性，和 React 无关：
 *  up()   —— 连着线、有角色，家当可能变了：该发就发，该等就等（等的时候又变了，到点发的是最新的那一份）；
 *  down() —— 断了线、没角色了：算没发过，下次 up() 重新报一次，再问一声「谁能看」；
 *  hold() —— 只把还没发的那一下撤掉（组件卸下时用），发过什么照旧记着。
 *  没发出去（send 返回 false）不算发过，下一次 up() 再试。 */
export function showSyncer(io: ShowSyncIo): { up: () => void; down: () => void; hold: () => void } {
  let sent: string | null = null, at = 0, undo: (() => void) | null = null;
  const hold = () => { if (undo) undo(); undo = null; };
  const put = () => { undo = null; const s = io.read(); if (io.send(s, sent === null)) { sent = showKey(s); at = io.now(); } };
  return {
    up() { hold(); const wait = showWait(io.now(), at, sent, showKey(io.read())); if (wait === 0) put(); else if (wait > 0) undo = io.later(put, wait); },
    down() { hold(); sent = null; at = 0; },
    hold,
  };
}

/* 这一页已经不存档了（同一个游戏在另一个标签页里开着）：它后面过的日子存不下来，也就不拿它的家当去盖掉那一页报的 */
const IO: ShowSyncIo = { read: () => showOf(get()), send: (s, ask) => !savingStopped() && sendShow(s, ask), now: () => Date.now(), later: (f, ms) => { const h = setTimeout(f, ms); return () => clearTimeout(h); } };

export default function ShowSync() {
  const on = useNet((s) => s.status === 'on'), created = useGame((s) => s.created);
  /* 订的是拼好的那一行字：经验涨了但称号没变、钱变了，这行字都不变，下面的 effect 就不会跑 */
  const key = useGame((s) => (s.created ? showKey(showOf(s)) : ''));
  const [sync] = useState(() => showSyncer(IO));
  useEffect(() => { if (on && created) sync.up(); else sync.down(); return sync.hold; }, [sync, on, created, key]);
  return null;
}

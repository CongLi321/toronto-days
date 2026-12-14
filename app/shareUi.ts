'use client';
// 「存成图片」这张面板开没开着、要做的是哪一种分享卡。开场白、结局卡、我的资料、相机、成就卡、渔获卡，都是来这里说一声“打开”。
// 写法照 meUi.ts：一个模块变量、一张订阅表、一个开发口子。面板本身在 ShareSheet.tsx，卡上的字在 shareCard.ts。
// 发图不给钱、不给东西、不算任务：这里只开面板、往服务器记一次“次数”，别的什么都不动。
import { useSyncExternalStore } from 'react';
import { insideNow } from './inside'; import { lotNow } from './lotClient';
import { getNet, send } from './net';
import { cardOf, frameOk, type ShareArg, type ShareCard, type ShareKind, type ShareWho } from './shareCard';
import { bare, shot } from './shot';
import { get } from './store';
import { rideNow } from './trip';

/** 面板现在开着的那一张：哪种卡、带的参数、点开那一刻拍的街景（没带街景是 null）、为什么没带（'' = 带了） */
export interface ShareNow { link: string; kind: ShareKind; arg: ShareArg; photo: string | null; why: '' | 'peers' | 'visit' | 'none' }
let now: ShareNow | null = null; const subs = new Set<() => void>();
const emit = () => subs.forEach((f) => f());

/* 放下过出身签没有：放下的人，出身签那张卡上不写机会、不写“抽到”。放没放下看本机记的那支签（lotClient.ts） */
const laidDown = (): boolean => !!lotNow()?.down;

/** 现在这张卡的内容（出不来就是 null）。打开面板之前问一次，面板里画图再问一次，读的都是这一处 */
export function shareCardOf(kind: ShareKind, arg: ShareArg = {}): ShareCard | null {
  const n = getNet(), x: ShareWho = { ...arg, friends: n.friends.length, partner: !!n.love.partner, married: !!n.love.married, down: laidDown(), visiting: !!n.visit };
  return cardOf(kind, get(), x);
}

/** 打开「存成图片」。出不来卡（比如成就还没拿到、梦想还没达成）就什么也不做 */
export function openShare(kind: ShareKind, arg: ShareArg = {}): void {
  if (!shareCardOf(kind, arg)) return;
  const s = get(), n = getNet(), visiting = !!n.visit;
  /* 街上有别的玩家时，街景里会拍到他们头顶的名字和气泡；在朋友家串门时拍到的是别人的家：这两种都不带街景。
     peerIds 离开街以后不会清空，所以要连“现在是不是在街上”一起看（frameOk 里看 mode） */
  const ok = frameOk({ mode: s.mode, inside: !!insideNow(), riding: !!rideNow(), peers: n.peerIds ? n.peerIds.split(',').length : 0, visiting });
  let photo: string | null = null;
  /* 拍的时候不带头顶带绿灯的名字牌（shot.ts 的 bare）：图离开了游戏，绿灯会被当成“这些人在线”，可他们多半是游戏里的居民 */
  if (ok) { try { photo = bare(() => (kind==='photo' && arg.id && s.district==='motormuseum' ? shot.exhibit?.(arg.id) : null) || shot.take?.() || null); } catch { photo = null; } }
  const room = insideNow();
  const street = s.mode === 'street' && !visiting && (!room || (room.from === 'street' && room.kind !== 'home'));
  let link = 'https://torontodays.com/';
  if (kind==='photo' && !visiting && (street || room?.place==='sp_baoan' || room?.place==='sp_motormuseum')) {
    const destination = new URL('https://app.torontodays.com/');
    destination.searchParams.set('visit',s.district);
    if (room?.place==='sp_motormuseum' && arg.id) destination.searchParams.set('exhibit',arg.id);
    link=destination.href;
  }
  now = { link, kind, arg, photo, why: photo ? '' : !ok ? (visiting ? 'visit' : 'peers') : 'none' };
  emit(); logShare('open');
}
export function closeShare(): void { if (now === null) return; now = null; emit(); }
export const shareNow = (): ShareNow | null => now;
export function useShare(): ShareNow | null { return useSyncExternalStore((f) => { subs.add(f); return () => { subs.delete(f); }; }, () => now, () => null); }

/** 往服务器记一次（只有次数：不记是谁、不记发到哪、不存图）。没连上、或者服务器还不认识这条消息，就算了 */
export function logShare(how: 'open' | 'save' | 'hold' | 'sys' | 'copy'): void { if (now) send({ t: 'share.log', how, kind: now.kind }); }

/* 开发时挂一个口子，自动化检查用它直接打开某一种卡（正式构建不暴露） */
if (typeof window !== 'undefined' && process.env.NODE_ENV !== 'production') (window as unknown as { __share?: unknown }).__share = { open: openShare, close: closeShare, now: shareNow };

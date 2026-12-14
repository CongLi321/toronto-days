'use client';
// 人物头像：把游戏里那个 3D 小人的上半身拍成一张小图，头像就用它（主人 2026-11-27：“我的 profile 应该是人物，不是文字”）。
// 这里只管排队和存图：界面上谁要某个长相（look）的头像，就来登记；PortraitMaker.tsx 在主画面的画布里一个一个拍，拍好了交回来。
// 图存在内存里（最多六十张），刷新以后再拍。没拍好之前，界面上先显示名字的头一个字。
import { useEffect, useSyncExternalStore } from 'react';

const cache = new Map<number, string>(), queue: number[] = []; let job: number | null = null; const subs = new Set<() => void>();
const emit = () => subs.forEach((f) => f());
const sub = (f: () => void) => { subs.add(f); return () => { subs.delete(f); }; };
const next = () => { if (job !== null) return; const n = queue.shift(); if (n === undefined) return; job = n; emit(); };
/** 登记：要这个长相的头像 */
export function requestPortrait(look: number) {
  if (!Number.isFinite(look) || cache.has(look) || job === look || queue.includes(look)) return;
  queue.push(look); if (queue.length > 30) queue.shift(); next();
}
/** 拍好了（url 是空的 = 这张没拍成，跳过） */
export function donePortrait(look: number, url: string) {
  if (url) { cache.set(look, url); if (cache.size > 60) cache.delete(cache.keys().next().value as number); }
  if (job === look) job = null; emit(); next();
}
/** 现在正在拍哪个长相（没有就是 null） */
export function usePortraitJob(): number | null { return useSyncExternalStore(sub, () => job, () => null); }
/** 这个长相的头像（一张图的地址）；还没拍好是 null，同时会去排队 */
export function usePortrait(look: number): string | null {
  const url = useSyncExternalStore(sub, () => cache.get(look) ?? null, () => null);
  useEffect(() => { if (!url) requestPortrait(look); }, [look, url]);
  return url;
}
/* 开发时挂一个口子，自动化检查用它看头像拍出来没有（正式构建不暴露） */
if (typeof window !== 'undefined' && process.env.NODE_ENV !== 'production') (window as unknown as { __portrait?: unknown }).__portrait = { get: (look: number) => cache.get(look) || '', request: requestPortrait, size: () => cache.size, job: () => job };

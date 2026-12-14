'use client';
// “我的资料”这张单子开没开着、停在哪一页。点自己、点顶栏的心情、点底栏的头像，都是来这里说一声“打开”。
import { useSyncExternalStore } from 'react';
import { loadResidentChat } from './residentChat';

export type MeTab = 'profile' | 'needs' | 'goals' | 'skills' | 'people' | 'career';
export const ME_TABS: [MeTab, string][] = [['profile', 'Profile'], ['needs', 'Needs'], ['goals', 'Goals'], ['skills', 'Skills'], ['people', 'People'], ['career', 'Career']];
let tab: MeTab | null = null; const subs = new Set<() => void>();
const emit = () => subs.forEach((f) => f());
/** 打开“我的资料”（默认停在“状态”那一页） */
export function openMe(t: MeTab = 'needs') { loadResidentChat(); tab = t; emit(); }
export function closeMe() { if (tab === null) return; tab = null; emit(); }
export const meTab = () => tab;
export function useMe(): MeTab | null { return useSyncExternalStore((f) => { subs.add(f); return () => { subs.delete(f); }; }, () => tab, () => null); }

/* 开发时挂一个口子，自动化检查用它直接打开某一页（正式构建不暴露） */
if (typeof window !== 'undefined' && process.env.NODE_ENV !== 'production') (window as unknown as { __me?: unknown }).__me = { open: openMe, close: closeMe, tab: meTab };

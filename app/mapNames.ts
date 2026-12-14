'use client';
// 大地图上的名字牌开不开（右上角的“名字”按钮）。关掉以后地图上只剩楼，想看清街区的样子、想截图的时候用。记在本机。
import { useSyncExternalStore } from 'react';

/* 2026-11-28: the markers are icon bubbles by default (the name shows on hover); this switch keeps the names up. A new key, so everyone starts on the new default */
const KEY = 'szlife3d_names2';
let on = false, loaded = false;
const subs = new Set<() => void>();
const load = () => { if (loaded || typeof localStorage === 'undefined') return; loaded = true; try { on = localStorage.getItem(KEY) === '1'; } catch { /* 忽略 */ } };
/** 名字牌现在开着没有 */
export const useMapNames = (): boolean => useSyncExternalStore((f) => { subs.add(f); return () => { subs.delete(f); }; }, () => { load(); return on; }, () => false);
export function toggleMapNames() { load(); on = !on; try { localStorage.setItem(KEY, on ? '1' : '0'); } catch { /* 忽略 */ } subs.forEach((f) => f()); }
/** 镜头离看着的那个点这么近，小地标（白底的名字牌）才显示。默认的远景是 714，所以一打开地图只看到街（黄色）和大地标（深色） */
export const MINOR_LABEL_DIST = 620;

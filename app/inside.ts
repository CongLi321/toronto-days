'use client';
// “进了哪栋楼”的状态。不存档：刷新以后人在楼外面。和主存档（store.ts）分开放，免得动那个文件。
import { useSyncExternalStore } from 'react';
import type { Inside } from './households';

type State = { at: Inside | null };
let state: State = { at: null };
const subs = new Set<() => void>();
const set = (p: Partial<State>) => { state = { ...state, ...p }; subs.forEach((f) => f()); };
export const useInside = <T,>(sel: (s: State) => T): T => useSyncExternalStore((f) => { subs.add(f); return () => { subs.delete(f); }; }, () => sel(state), () => sel({ at: null }));
export const insideNow = (): Inside | null => state.at;

/** 进楼之前镜头、人站在哪：出门的时候回到原地（不然地图会跳回默认的位置，街上的人会回到街口） */
let mapView: { pos: [number, number, number]; target: [number, number, number] } | null = null;
let streetSpot: { district: string; x: number; z: number } | null = null;
export const saveMapView = (pos: [number, number, number], target: [number, number, number]) => { mapView = { pos, target }; };
/** 看一眼存着的地图镜头（不取走：开发模式下组件会装两次，取走了第二次就没有了） */
export const peekMapView = () => mapView;
export const clearMapView = () => { mapView = null; };
/** 取走存着的地图镜头（只用一次） */
export const takeMapView = () => { const v = mapView; mapView = null; return v; };
export const saveStreetSpot = (district: string, x: number, z: number) => { streetSpot = { district, x, z }; };
export const peekStreetSpot = (district: string) => (streetSpot && streetSpot.district === district ? streetSpot : null);
export const clearStreetSpot = () => { streetSpot = null; };
/** 取走存着的街上位置（只用一次；不是这条街的不给） */
export const takeStreetSpot = (district: string) => { const v = streetSpot; if (!v || v.district !== district) return null; streetSpot = null; return v; };

export function enterInside(v: Inside) { set({ at: v }); }
export function leaveInside() { if (state.at) set({ at: null }); }

// 开发时在浏览器控制台里可用 __inside 调试（正式构建不暴露）：tools/headless/inside-shot.mjs 用它进屋、出门
if (typeof window !== 'undefined' && process.env.NODE_ENV !== 'production') (window as unknown as Record<string, unknown>).__inside = { enter: enterInside, leave: leaveInside, now: insideNow };

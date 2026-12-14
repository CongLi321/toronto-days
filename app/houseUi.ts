'use client';
// 大地图上点了哪一栋小楼：点房子（或者门牌）不再直接进屋，先弹一张卡（HouseCard.tsx）——这是谁家、人在不在、空房多少钱。
// 画地图的代码把“哪一栋、在哪、怎么进去”交到这里；卡片上点“进去”的时候再调那个进屋的办法（它会记住镜头，出门的时候回到原处）。
import { useSyncExternalStore } from 'react';

export interface HouseAt { /** 第几栋（households.ts 的编号） */ k: number; /** 在地图上的位置（拉开以后的坐标） */ x: number; z: number; /** 进屋 */ enter: () => void }
let cur: HouseAt | null = null; const subs = new Set<() => void>();
const emit = () => subs.forEach((f) => f());
export function openHouse(h: HouseAt) { cur = h; emit(); }
export function closeHouse() { if (!cur) return; cur = null; emit(); }
export const houseNow = () => cur;
export function useHouse(): HouseAt | null { return useSyncExternalStore((f) => { subs.add(f); return () => { subs.delete(f); }; }, () => cur, () => null); }
/* 开发时挂一个口子，自动化检查用（正式构建不暴露） */
if (typeof window !== 'undefined' && process.env.NODE_ENV !== 'production') (window as unknown as { __house?: unknown }).__house = { now: houseNow, close: closeHouse, open: (k: number, x: number, z: number) => openHouse({ k, x, z, enter: () => {} }) };

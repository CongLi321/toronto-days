'use client';
// 「眼下这件喜事」：一个小开关，存着刚发生的那一件（买房、提车、小楼、还清房贷、移民、本科毕业），没有就是空的。
// 谁往里放：useBragWatch() 盯着存档，认出喜事（算术在 brag.ts）就放进来。谁来读：底栏上方那条「告诉大家？」（BragAsk.tsx），
// 还有分享面板的「存成图片」——它只读 kind 和 id，图上的字自己另写（图会出游戏，天数的写法不一样）。
// 这里不发任何东西：发不发、发到哪，都等玩家自己点。
import { useEffect, useRef, useSyncExternalStore } from 'react';
import { bragKey, bragStep, type Brag, type BragSeen } from './brag';
import { get, useGame } from './store';

let now: Brag | null = null; const subs = new Set<() => void>();
const emit = () => subs.forEach((f) => f());
/** 放进一件喜事（盖掉上一件：只留最新的）；传 null 就是收起 */
export function setBrag(b: Brag | null) { if (now === b) return; now = b; emit(); }
/** 收起：玩家点了「不用」、发出去了、或者到时间了 */
export function clearBrag() { setBrag(null); }
export const bragNow = (): Brag | null => now;
export function useBrag(): Brag | null { return useSyncExternalStore((f) => { subs.add(f); return () => { subs.delete(f); }; }, () => now, () => null); }

/**
 * 盯着存档认喜事。整个游戏里只挂一处（BragAsk.tsx 里调一次）。
 * 订阅的是 brag.ts 的那个短记号，所以平时时间一分一分地走不会让组件重画；记号变了才拿前后两份比一次。
 * 头一回只记下样子不比——刚打开页面读出来的存档不是喜事。
 */
export function useBragWatch(): void {
  const key = useGame((s) => bragKey(s));
  const seen = useRef<BragSeen | null>(null);
  useEffect(() => { const r = bragStep(seen.current, get()); seen.current = r.seen; if (r.brag) setBrag(r.brag); }, [key]);
}

/* 开发时挂一个口子，自动化检查用它直接摆出一件喜事（正式构建不暴露） */
if (typeof window !== 'undefined' && process.env.NODE_ENV !== 'production') (window as unknown as { __brag?: unknown }).__brag = { now: bragNow, set: setBrag, clear: clearBrag };

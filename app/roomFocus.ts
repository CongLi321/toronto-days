// A request for the indoor camera to look closely at one spot in the room (2026-11-28, for the Auto Mall's car inspection).
// The showroom only ASKS: it sets a focus point when you open a car's card and clears it when you close the card. Whoever owns the indoor camera
// (Interior.tsx / the orbit camera) can subscribe with useRoomFocus() or onRoomFocus() and fly there; nothing in this file moves a camera.
// Until a camera hooks in, a request simply does nothing and the card opens without a close-up.
// Coordinates are the room's own (the same as RoomPlan: origin at the room centre, y up, metres).
import { useSyncExternalStore } from 'react';

export interface RoomFocus {
  /** what asked: 'car:<id>' for the showroom */ key: string;
  /** the point to look at */ x: number; y: number; z: number;
  /** roughly how big the thing is (metres): a camera can back off far enough to see all of it */ r: number;
}
let now: RoomFocus | null = null;
const subs = new Set<() => void>();
const emit = () => { for (const f of [...subs]) f(); };

export function requestRoomFocus(f: RoomFocus): void { now = { ...f }; emit(); }
/** Clear the request (only if it is still the one with this key, when a key is given) */
export function clearRoomFocus(key?: string): void { if (!now || (key && now.key !== key)) return; now = null; emit(); }
export const roomFocusNow = (): RoomFocus | null => now;
/** Subscribe outside React; returns the unsubscribe */
export function onRoomFocus(fn: (f: RoomFocus | null) => void): () => void { const h = () => fn(now); subs.add(h); return () => { subs.delete(h); }; }
export function useRoomFocus(): RoomFocus | null { return useSyncExternalStore((f) => { subs.add(f); return () => { subs.delete(f); }; }, () => now, () => null); }

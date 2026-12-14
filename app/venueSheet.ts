'use client';
// The room interaction menu can open venue activities without leaving the scene.
import { useSyncExternalStore } from 'react';

let open = false;
const subs = new Set<() => void>();
const put = (v: boolean) => { if (v === open) return; open = v; subs.forEach((f) => f()); };
export const useVenueOpen = (): boolean => useSyncExternalStore((f) => { subs.add(f); return () => { subs.delete(f); }; }, () => open, () => false);
export const venueOpenNow = (): boolean => open;
export const expandVenue = () => put(true);
export const collapseVenue = () => put(false);

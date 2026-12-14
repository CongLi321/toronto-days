'use client';
// The Auto Mall's sheets, not saved (2026-11-28): which one is open (the model list, a car's inspection card, the compare table, the checkout, the key handover),
// the compare list, and the delivery that rolls out of the bay after you buy. AutoMallSheets.tsx draws the sheets, ShowroomBits.tsx the 3D side.
// Nothing here touches the game's panel: inside a venue, changing the panel throws you out of the room (InsideBar.tsx), so these sheets sit on top of it.
import { useSyncExternalStore } from 'react';
import { MOTORCYCLE_IDS, isMotorcycle, type MotorcycleId } from './motorcycles';
import { CARS } from './data';
import { HERO_CAR, PLINTH_CARS } from './carModels';
import { USED_CARS, toggleCompare } from './carShop';
import { clearRoomFocus, requestRoomFocus } from './roomFocus';
import { boxOf, footOf, type RoomPlan } from './venueRooms';

export type CarView = { k: 'list' } | { k: 'used'; bikes?: boolean } | { k: 'bike'; id: MotorcycleId } | { k: 'inspect'; id: string } | { k: 'compare' } | { k: 'checkout'; id: string; used?: boolean } | { k: 'done'; id: string; first: boolean };
export interface CarUi { view: CarView | null; compare: string[]; /** the car rolling out of the delivery bay: which model, when (ms) */ delivery: { id: string; at: number } | null }

let now: CarUi = { view: null, compare: [], delivery: null };
const subs = new Set<() => void>();
const put = (p: Partial<CarUi>) => { now = { ...now, ...p }; for (const f of [...subs]) f(); };
export const carUiNow = (): CarUi => now;
export function useCarUi<T>(pick: (s: CarUi) => T): T { return useSyncExternalStore((f) => { subs.add(f); return () => { subs.delete(f); }; }, () => pick(now), () => pick(now)); }

/** Where each model stands in the showroom plan this room was drawn from (after any dress-up mirroring): centre and roof height */
export interface CarSlot { id: string; x: number; z: number; top: number; hero: boolean; /** the floor it takes: the plinth's [x0, z0, x1, z1], or the turntable's square */ f: [number, number, number, number] }
/** How far a point is from a car's plinth (0 inside it); the hero's turntable is round */
export const gapTo = (s: CarSlot, x: number, z: number): number => s.hero ? Math.max(0, Math.hypot(x - s.x, z - s.z) - (s.f[2] - s.f[0]) / 2)
  : Math.hypot(Math.max(s.f[0] - x, 0, x - s.f[2]), Math.max(s.f[1] - z, 0, z - s.f[3]));
const SLOTS = new WeakMap<RoomPlan, CarSlot[]>();
export function carSlotsOf(plan: RoomPlan): CarSlot[] {
  const hit = SLOTS.get(plan); if (hit) return hit;
  const out: CarSlot[] = [];
  if (plan.kind === 'showroom' && !plan.v) {
    const shows = plan.items.filter((it) => it.n === 'Show car');
    shows.forEach((it, i) => { const id = PLINTH_CARS[i]; if (!id) return; const f = footOf(it); out.push({ id, x: (f[0] + f[2]) / 2, z: (f[1] + f[3]) / 2, top: Math.max(...it.parts.map((p) => boxOf(p)[4])), hero: false, f }); });
    for (const id of MOTORCYCLE_IDS) {
      const it = plan.items.find((item) => item.n === 'Motorcycle ' + id);
      if (!it) continue;
      const f = footOf(it);
      out.push({ id, x: (f[0] + f[2]) / 2, z: (f[1] + f[3]) / 2, top: Math.max(...it.parts.map((p) => boxOf(p)[4])), hero: false, f });
    }
    const tt = plan.items.find((it) => it.n === 'Turntable'), m = plan.movers[0];
    if (tt) { const f = footOf(tt); out.push({ id: HERO_CAR, x: (f[0] + f[2]) / 2, z: (f[1] + f[3]) / 2, top: m ? Math.max(...m.parts.map((p) => boxOf(p)[4])) : 1.5, hero: true, f }); }
  }
  SLOTS.set(plan, out); return out;
}
/** The model standing nearest a point (the "Inspect" spot's furniture centre) */
export function carNear(plan: RoomPlan, x: number, z: number): string | null {
  let best: CarSlot | null = null, d = Infinity;
  for (const s of carSlotsOf(plan)) { const e = Math.hypot(s.x - x, s.z - z); if (e < d) { d = e; best = s; } }
  return best ? best.id : null;
}

/** The plan of the showroom you are standing in (set by ShowroomBits.tsx while it is mounted): the inspection card asks the camera to look at the car there */
let hall: RoomPlan | null = null;
export function setShowroomPlan(p: RoomPlan | null): void { hall = p; }
export const showroomPlan = (): RoomPlan | null => hall;

const focusOn = (id: string) => {
  const s = hall ? carSlotsOf(hall).find((c) => c.id === id) : undefined;
  if (s) requestRoomFocus({ key: 'car:' + id, x: s.x, y: s.top * 0.55, z: s.z, r: 3.2 }); else clearRoomFocus();
};
const has = (id: string) => Object.hasOwn(CARS, id);

export function openCarList(): void { clearRoomFocus(); put({ view: { k: 'list' } }); }
export function inspectCar(id: string): void {
  if (isMotorcycle(id)) { focusOn(id); put({ view: { k: 'bike', id } }); return; }
  if (!has(id)) return; focusOn(id); put({ view: { k: 'inspect', id } }); }
export function openCompare(): void { clearRoomFocus(); put({ view: { k: 'compare' } }); }
export function openUsedCars(): void { clearRoomFocus(); put({ view: { k: 'used' } }); }
export function openUsedBikes(): void { clearRoomFocus(); put({ view: { k: 'used', bikes: true } }); }
export function openCheckout(id: string, used = false): void { if (!has(id) || (used && !Object.hasOwn(USED_CARS, id))) return; put({ view: { k: 'checkout', id, ...(used && { used }) } }); }
export function closeCarShop(): void { clearRoomFocus(); put({ view: null }); }
export function toggleCmp(id: string): void { put({ compare: toggleCompare(now.compare, id) }); }
/** After buyCar succeeded: the key handover card, and the car rolls out of the delivery bay */
export function celebrate(id: string, first: boolean, at = Date.now()): void { clearRoomFocus(); put({ view: { k: 'done', id, first }, delivery: { id, at } }); }
export function clearDelivery(): void { if (now.delivery) put({ delivery: null }); }
/** The models in showroom order (cheapest first): what the list and the arrows on the card step through */
export const SHOW_ORDER: string[] = Object.keys(CARS).sort((a, b) => CARS[a].price - CARS[b].price);

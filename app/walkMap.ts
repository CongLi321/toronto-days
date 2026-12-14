'use client';
// Automatic travel across the city map, from a district or a home to the destination marker.
import { useSyncExternalStore } from 'react';
import type { DistrictId } from './data';
import { AVE_Z, OUTER_Z, RING_Z, ROADS_X, inIslands, inRiverAt, onLand, streetGap } from './geo';
import { enterInside, insideNow, leaveInside } from './inside';
import type { Inside } from './households';
import { getNet } from './net';
import { PLACE_XZ } from './placeXZ';
import { MAP_K } from './spread';
import { get, go, set } from './store';
import { inTerrain } from './terrain';
import { KM_PER_UNIT } from './transit';

/** The numbers of a walk, in map units after the spread (what the scene is drawn in).
 *  scale: Person scale (streets use 0.4; at 1.6 the walker is big enough to read among the map's 9-unit houses and 20-unit roads);
 *  speed: brisk map units per second, with the on-screen trip capped for long routes.
 *  arrive: how close to the destination pin counts as being there. */
export const WALK = { scale: 1.6, speed: 48, arrive: 18 } as const;
export const mapWalkSeconds = (length: number): number => Math.min(6, Math.max(2, length / WALK.speed));

export interface MapWalk { to: DistrictId; toName: string; /** the district the player stands in (and stays in on Cancel) */ from: DistrictId; /** the screen the walk was started from */ back: 'map' | 'street' | 'room';
  /** Walking out of your own front door: 'rent' = from your home (the green "My Place" marker of MyPlaces.tsx), a number = from the house you bought (the k-th little house of the map).
   *  Absent = from the district's pin */
  goingHome?: boolean; home?: 'rent' | number; interior?: Inside }
/** MyPlaces.tsx hangs the green home marker this far (+x and +z, map units) from the district's name pin */
export const HOME_MARK = 12;
/** Where a walk from home starts on the map: beside the home marker, or at the bought house; null = not from home (start at the district's pin) */
export function homeStart(home: MapWalk['home'], homePin: { x: number; z: number } | undefined, homes: readonly (readonly [number, number])[]): [number, number] | null {
  if (home === 'rent') return homePin ? [homePin.x + HOME_MARK, homePin.z + HOME_MARK] : null;
  if (typeof home === 'number' && home >= 0 && home < homes.length) return [homes[home][0], homes[home][1]];
  return null;
}
/** Changes every frame (MapWalk.tsx writes, MapWalkHud.tsx reads on a timer; never React state): distance left in map units */
export const walkLive = { dist: 0 };
let walk: MapWalk | null = null, onArrive: (() => void) | null = null; const subs = new Set<() => void>();
const emit = () => subs.forEach((f) => f());
export const mapWalkNow = () => walk;
export function useMapWalk(): MapWalk | null { return useSyncExternalStore((f) => { subs.add(f); return () => { subs.delete(f); }; }, () => walk, () => null); }
/** Start a walk. arrive: what the ride scene would have called on arrival (TravelSheet.tsx) */
export function startMapWalk(w: MapWalk, arrive: () => void) { walk = w; onArrive = arrive; walkLive.dist = 0; emit(); }
/** There (walked into the circle, or tapped Skip): do the arrival first, then take the walk down. Runs the callback at most once */
export function arriveMapWalk() { if (!walk) return; const f = onArrive; onArrive = null; try { if (f) f(); } finally { walk = null; emit(); } }
/** Cancel: nothing is charged, no time passes, the player is still in the district they started from. Back on the street if that is where they picked "Walk" */
export function cancelMapWalk() { if (!walk) return; const w = walk; walk = null; onArrive = null; emit(); if (get().mode === 'map' && get().district === w.from) {
    if (w.back !== 'map') set({ mode: w.back, near: null });
    if (w.interior) enterInside(w.interior);
  } }
/** The map went away under a walk (an invitation accepted, a forced move): drop it without touching anything else */
export function dropMapWalk() { if (!walk) return; walk = null; onArrive = null; emit(); }

/**
 * TravelSheet.tsx calls this when "Walk" is picked. Returns true when the walk on the map was started (the map is opened if needed);
 * Returns false when travel cannot start.
 */
export function walkOnMap(to: DistrictId, toName: string, arrive: () => void, goingHome = false): boolean {
  const s = get(), from = s.district, v = insideNow();
  /* inside the house you bought ("My house", entered from the map): walk out of its front door. Other interiors use their district pin */
  const plot = v && v.kind === 'home' && v.from === 'map' && /^h:\d+$/.test(v.id) ? +v.id.slice(2) : -1;
  if (walk || getNet().visit || (!goingHome && from === to) || !Object.hasOwn(PLACE_XZ, from) || !Object.hasOwn(PLACE_XZ, to)) return false;
  const back = v?.from ?? s.mode;
  if (s.mode !== 'map' && !go('map')) return false;
  if (v) leaveInside();
  /* at home (in your own room): the walk starts at your front door, not at the district's pin */
  const home = plot >= 0 ? plot : back === 'room' ? 'rent' as const : undefined;
  startMapWalk({ to, toName, from, back, ...(goingHome && { goingHome }), ...(home !== undefined && { home }), ...(v && { interior: v }) }, arrive); return true;
}

/** Metres shown in the pill for a distance on the map (one unit before the spread is 30 m, transit.ts), rounded to 10 m */
export const walkMetres = (dist: number): number => Math.max(0, Math.round((dist / MAP_K) * KM_PER_UNIT * 100) * 10);
/** Within the arrival circle of the destination? Only the destination counts: other districts' pins on the way are just scenery */
export const arrivedAt = (x: number, z: number, dest: readonly [number, number]): boolean => Math.hypot(x - dest[0], z - dest[1]) <= WALK.arrive;

/* ── Where one may walk. u, v are coordinates before the spread (geo.ts); the base map (land, water, roads) is drawn at u·MAP_K.
   Everything is asked of geo.ts (the shoreline, the winding rivers, the streets), so the rules follow the map when the map is redrawn ── */
/** On one of the seven straight main roads (Bloor St, the 401, the 407, the five north–south roads), or within pad of an expressway or arterial of geo.ts STREETS */
export function onRoad(u: number, v: number, pad = 0): boolean {
  if ((Math.abs(v - AVE_Z) < 13 && u > -596 && u < 607) || (Math.abs(v - RING_Z) < 11 && u > -472 && u < 514) || (Math.abs(v - OUTER_Z) < 5 && u > -650 && u < 730) || (v > -190 && v < 196 && ROADS_X.some((rx) => Math.abs(u - rx) < 10))) return true;
  return streetGap(u, v) < pad;
}
/** In Lake Ontario? (not on the mainland, with a little margin from the water's edge, and not on the Toronto Islands) */
export const inLakeWater = (u: number, v: number): boolean => !onLand(u, v, 1.5) && !inIslands(u, v);
/** In a river or channel and not where a road crosses it? Every road that crosses the water is a bridge */
export const inRiverWater = (u: number, v: number): boolean => inRiverAt(u, v, 0) && !onRoad(u, v, 1.5);
/** The walk stays inside what the map camera can look at (CityMap.tsx MAP_BOX) */
const offMap = (u: number, v: number) => u < -1080 || u > 1230 || v < -1110 || v > 540;
export interface WalkRules { /** keep out of the lake and the rivers */ water: boolean; /** keep off the hills and out of the reservoirs */ hills: boolean }
/** What stops a step onto (x, z) (map units after the spread): '' = nothing */
export function blockedAt(x: number, z: number, rules: WalkRules = { water: true, hills: true }): '' | 'edge' | 'lake' | 'river' | 'hill' {
  const u = x / MAP_K, v = z / MAP_K;
  if (offMap(u, v)) return 'edge';
  if (rules.water) { if (inLakeWater(u, v)) return 'lake'; if (inRiverWater(u, v)) return 'river'; }
  if (rules.hills && inTerrain(u, v, 0)) return 'hill';
  return '';
}
/** A walk whose start or destination itself stands in water (an island) or on a hill (the Bluffs) switches that rule off for the whole walk, otherwise it could never be finished on foot */
export function rulesFor(a: readonly [number, number], b: readonly [number, number]): WalkRules {
  const wet = [a, b].some(([x, z]) => { const k = blockedAt(x, z, { water: true, hills: false }); return k === 'lake' || k === 'river'; });
  const high = [a, b].some(([x, z]) => blockedAt(x, z, { water: false, hills: true }) === 'hill');
  return { water: !wet, hills: !high };
}
/** One step with sliding: try both axes, then each axis alone (so a walker pressed against a shore or a wall slides along it). ok(x, z) says whether a spot may be stood on */
export function slide(x: number, z: number, dx: number, dz: number, ok: (x: number, z: number) => boolean): [number, number] {
  if (ok(x + dx, z + dz)) return [x + dx, z + dz];
  if (dx && ok(x + dx, z)) return [x + dx, z];
  if (dz && ok(x, z + dz)) return [x, z + dz];
  return [x, z];
}
/** How high the base map is under (x, z): 1 on the main roads, 0.9 on the other streets, 0 on grass (district pads and building lots are added by MapWalk.tsx) */
export function roadY(x: number, z: number): number {
  const u = x / MAP_K, v = z / MAP_K;
  return onRoad(u, v, -1e9) ? 1 : streetGap(u, v) < 0 ? 0.9 : 0;
}
/* ── A coarse grid of boxes, for "is there a building here" and "how high is the pad under my feet" without looking at thousands of boxes every frame ── */
/** [x0, x1, z0, z1, value, r]: value is whatever the caller wants back (a top height); r > 0 = round, centred in the box */
export type GridBox = readonly [number, number, number, number, number, number];
export interface Grid { cell: number; at: Map<number, GridBox[]> }
const keyOf = (i: number, j: number) => (i + 2000) * 4096 + (j + 2000);
export function makeGrid(boxes: readonly GridBox[], cell = 48): Grid {
  const at = new Map<number, GridBox[]>();
  for (const b of boxes) for (let i = Math.floor(b[0] / cell); i <= Math.floor(b[1] / cell); i++) for (let j = Math.floor(b[2] / cell); j <= Math.floor(b[3] / cell); j++) { const k = keyOf(i, j), l = at.get(k); if (l) l.push(b); else at.set(k, [b]); }
  return { cell, at };
}
/** The largest value among the boxes that contain (x, z) grown by pad; -Infinity when none does. pad must be smaller than the cell */
export function gridMax(g: Grid, x: number, z: number, pad = 0): number {
  let best = -Infinity; const i0 = Math.floor((x - pad) / g.cell), i1 = Math.floor((x + pad) / g.cell), j0 = Math.floor((z - pad) / g.cell), j1 = Math.floor((z + pad) / g.cell);
  for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) for (const b of g.at.get(keyOf(i, j)) || []) {
    if (x < b[0] - pad || x > b[1] + pad || z < b[2] - pad || z > b[3] + pad || b[4] <= best) continue;
    if (b[5] && Math.hypot(x - (b[0] + b[1]) / 2, z - (b[2] + b[3]) / 2) > b[5] + pad) continue;
    best = b[4];
  }
  return best;
}

/* A hook for the automated checks during development (not exposed in production builds) */
if (typeof window !== 'undefined' && process.env.NODE_ENV !== 'production') (window as unknown as { __walk?: unknown }).__walk = { now: mapWalkNow, live: walkLive, arrive: arriveMapWalk, cancel: cancelMapWalk };

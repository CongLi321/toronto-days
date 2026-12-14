// Billboards that are plain scenery: the boards on poles beside the highways and on rooftops on the city map, and the rooftop boards,
// wall posters and bus-shelter ads on the walkable streets. Pure data and arithmetic (tested in billboards.test.ts); BillboardsView.tsx draws it.
//
// 2026-11-28: these became bookable ad slots too (server/adslots.mjs: map.bb.<id>, street.<d>.board, street.<d>.shelter). With nothing booked they show the house ads below;
// with a booking they show it, marked as an ad, and a tap opens it. They are still not places: no name pill.
// The boards that can be booked — the five roadside screens and the big screen at Yonge-Dundas Square, the banner over each street — are in Promos.tsx / AdBoard.tsx.
import { POSTERS } from './billboardPosters';
import { decoSeed, type Bld, type Layout } from './layouts';
import { bannerSpot } from './promoSpot';

const AD_INDEX = new Map(POSTERS.map((poster, index) => [poster.id,index]));
export const adIndex = (id: string): number => AD_INDEX.get(id) ?? 0;

// ── The city map ──
/** A board on the map. p = where its mast stands, in map coordinates before the spread (like MAP_BOARDS in Promos.tsx).
 *  roof = it stands on a rooftop this high (the mast runs down through the building, so if the building is ever gone it is simply a taller pole).
 *  core = kept in power-saving mode (the others are left out there) */
export interface MapBillboard { id: string; where: string; p: [number, number]; ad: string; roof?: number; core?: boolean }
/* Where real ones stand: facing the traffic along the 401, the Gardiner, the DVP, the 427 and the QEW, on the roofs around Yonge-Dundas Square
   and along Yonge, Bloor, Queen and Spadina, by Pearson and Pacific Mall, and one in each town out along the lake.
   The spots were picked by looking straight down at the finished map (bare grass beside the road, nothing tall under or in front of the board; a flat roof for the rooftop ones)
   and checked with tools/headless/map-check.mjs — run it again after moving any of these or changing the map under them.
   A mast on open ground must not sit inside the old (before-spread) footprint of a block, or spreadXZ() carries it off with that block.
   app/mapScenery.ts reads this list to keep new houses and landmarks out from under the boards */
export const MAP_BILLBOARDS: MapBillboard[] = [
  { id: 'hw401.ny', where: 'Highway 401, North York', p: [58, -134], ad: 'blue-mountain', core: true },
  { id: 'hw401.sc', where: 'Highway 401, Scarborough', p: [420, -142], ad: 'hotpot' },
  { id: 'gard.w', where: 'Gardiner Expy, by Exhibition Place', p: [-210, 128], ad: 'bell', core: true },
  { id: 'gard.e', where: 'Gardiner Expy, East Bayfront', p: [136, 140], ad: 'blue-mountain' },
  { id: 'dvp', where: 'Don Valley Pkwy, south of the Bloor Viaduct', p: [232, 36], ad: 'hotpot', core: true },
  { id: 'hw427', where: 'Highway 427, on the way to Pearson', p: [-398, -202], ad: 'blue-mountain', core: true },
  { id: 'qew', where: 'QEW, Mississauga', p: [-720, 104], ad: 'blue-mountain' },
  { id: 'oakville', where: 'QEW, Oakville', p: [-858, 122], ad: 'bell', core: true },
  { id: 'mississauga', where: 'Mississauga', p: [-640, 40], ad: 'hotpot' },
  { id: 'oshawa', where: 'Highway 401, Oshawa', p: [1010, 20], ad: 'blue-mountain', core: true },
  { id: 'pacific', where: 'by Pacific Mall', p: [318, -274], ad: 'hotpot', core: true },
  { id: 'yonge', where: 'Yonge St at the 401', p: [-58, -145], ad: 'bell' },
  { id: 'hw401.w', where: 'West Toronto, Highway 401', p: [-324, -149], ad: 'blue-mountain' },
  { id: 'scarborough.n', where: 'North Scarborough', p: [457, -186], ad: 'hotpot', core: true },
  { id: 'gard.park', where: 'West Gardiner', p: [-308, 90], ad: 'bell', core: true },
  { id: 'markham.e', where: 'East Markham', p: [343, -296], ad: 'hotpot' },
  { id: 'miss.n', where: 'North Mississauga', p: [-688, -62], ad: 'bell' },
  { id: 'durham.w', where: 'Durham, west approach', p: [856, 36], ad: 'blue-mountain' },
  /* on rooftops (roof = the highest roof under the board, read off the finished map) */
  { id: 'yds.e', where: 'Yonge-Dundas Square, east side', p: [70, 54], roof: 16.3, ad: 'bell', core: true },
  { id: 'yds.s', where: 'Yonge-Dundas Square, south-east corner', p: [68, 86], roof: 14.7, ad: 'hotpot' },
  { id: 'bloor', where: 'Bloor St E', p: [90, -30], roof: 9.7, ad: 'bell' },
  { id: 'queen', where: 'Queen St E', p: [132, 80], roof: 14.1, ad: 'hotpot' },
];
/** A highway board: face width and height, and how high its lower edge is (above the houses and the roadside trees) */
export const BB_W = 50, BB_H = 21, BB_CLEAR = 21;
/** A rooftop board: smaller, on a short frame above the roof */
export const BB_ROOF_W = 26, BB_ROOF_H = 10.9, BB_ROOF_CLEAR = 3;
/** The boards that are drawn: all of them, or only the core ones in power-saving mode */
export const mapBillboards = (lite: boolean): MapBillboard[] => (lite ? MAP_BILLBOARDS.filter((b) => b.core) : MAP_BILLBOARDS);

// ── The walkable streets ──
/** A board on a street. x, y, z = the centre of its face; ry = which way the face looks (rotation about the vertical; 0 = towards +z);
 *  roof boards stand on a frame that starts at `from` (the roof); a shelter's face is the ad panel at its end, and x, z of the shelter itself are in `at` */
export interface StreetBoard { kind: 'roof' | 'wall' | 'shelter'; x: number; y: number; z: number; w: number; h: number; ry: number; ad: number; from?: number; at?: [number, number]; side?: 1 | -1; /** the ad slot it sells (server/adslots.mjs), or none */ slot?: string }
/** Height of a landscape board as a share of its width (the map boards and the street boards share one texture per ad) */
export const BOARD_RATIO = 0.42;
/** The ad panel of a bus shelter (portrait) */
export const PANEL_W = 1.0, PANEL_H = 1.9;
/** A bus shelter: length along the street, depth, height of its roof */
export const SHELTER = { len: 2.6, depth: 1.0, top: 2.35 };
/** The commercial streets get twice as many boards on their buildings */
export const BUSY_STREETS = ['cbd', 'hqb', 'longhua', 'zhongying', 'airport', 'hk'];
/** Shop signs end 4.93 m up (6.1 m on Pacific Mall's wings): wall posters start above this */
const SIGN_TOP = 5.5;
/** How wide the sidewalk is (same rule as sidewalkOf in StreetTO.tsx, which draws it and the TTC stop) */
export const sidewalkWidth = (L: Layout): number => (L.spot || L.beach ? 0 : L.sidewalk ?? (L.road ? Math.min(2.6, L.half * 0.3) : 0));
/** The z of a building's street front */
const frontZ = (b: Bld) => b.z + b.face * (b.d / 2);

/** Which ads a street shows, in order: districts vary their starting poster and reading order */
export function adOrder(district: string): number[] {
  const seed = decoSeed(district), count = POSTERS.length, start = seed % count;
  const step = seed % 2 ? 1 : count - 1;
  return POSTERS.map((_, i) => (start + i * step) % count);
}

/**
 * The boards of one street: rooftop boards on the low scenery buildings (turned a little towards the people walking up the street),
 * posters high on the wall of the taller ones, and a bus shelter with an ad panel on the north sidewalk where the street has one.
 * Only buildings without a door (no `place`) carry a board, so no name tag is near one; wall posters hang above the shop signs;
 * the shelter stands at the curb at the joint between two buildings, clear of doors, patio tables, trees and lamps, and off the side people walk in on.
 * The first two entries are the ones kept in power-saving mode.
 */
export function streetBoards(L: Layout, district: string): StreetBoard[] {
  if (L.spot) return [];
  const [x0, x1] = L.bounds, want = BUSY_STREETS.includes(district) ? 4 : 3, ads = adOrder(district), banner = bannerSpot(L, district);
  const onStreet = (b: Bld) => b.face !== 0 && Math.abs(frontZ(b) + b.face * L.half) < 1.5;
  const cands = L.blds.filter((b, i) => onStreet(b) && !b.place && !L.bays?.includes(i) && b.roof !== 'gable' && b.tex !== 'tan' && b.sign !== 'Old City Hall'
    /* not right over the heads of people walking in (they would never see it) */
    && b.w >= 8 && b.d >= 6 && b.x > Math.max(x0 + 4, L.start[0] + 8) && b.x < x1 - 4 && (b.h <= 12.5 || b.h >= 13)
    /* the building the street banner is tied to (wall anchor or roof mast) keeps its wall and roof clear */
    && !(banner && Math.abs(b.x - banner.x) < b.w / 2 + 1));
  const lo = Math.max(x0 + 10, L.start[0] + 14), hi = x1 - 12, picked: Bld[] = [], boards: StreetBoard[] = [];
  for (let k = 0; k < want; k++) {
    const slot = lo + ((hi - lo) * k) / (want - 1), face = k % 2 ? -1 : 1; /* north side first (its buildings face +z) */
    let best: Bld | null = null, cost = Infinity;
    for (const b of cands) {
      if (picked.includes(b)) continue;
      const c = Math.abs(b.x - slot) + (b.face === face ? 0 : 12) + (picked.some((q) => Math.abs(q.x - b.x) < 12) ? 200 : 0);
      if (c < cost) { cost = c; best = b; }
    }
    if (!best) break; picked.push(best);
    const b = best, zf = frontZ(b), ad = ads[boards.length % ads.length];
    if (b.h >= 13) {
      const w = Math.min(b.w - 2, 9), h = w * BOARD_RATIO, y = Math.max(SIGN_TOP + h / 2 + 1, Math.min(9, b.h - h / 2 - 1.2));
      boards.push({ kind: 'wall', x: b.x, y, z: zf + b.face * 0.2, w, h, ry: b.face > 0 ? 0 : Math.PI, ad, side: b.face as 1 | -1 });
    } else {
      const w = Math.min(b.w - 1.6, 7.6), h = w * BOARD_RATIO, from = b.h + (b.roof === 'cornice' ? 0.6 : b.roof === 'mansard' ? 2 : 0);
      /* turned towards the west end, where people walk in; every third one looks the other way, for the walk back */
      const turn = -b.face * 0.4 * (k % 3 === 2 ? -1 : 1);
      boards.push({ kind: 'roof', x: b.x, y: from + 1 + h / 2, z: zf - b.face * 1.9, w, h, ry: (b.face > 0 ? 0 : Math.PI) + turn, ad, from, side: b.face as 1 | -1 });
    }
  }
  const shelter = shelterSpot(L);
  if (shelter) boards.splice(Math.min(1, boards.length), 0, { kind: 'shelter', x: shelter[0] - SHELTER.len / 2, y: 1.3, z: shelter[1], w: PANEL_W, h: PANEL_H, ry: -Math.PI / 2, ad: ads[boards.length % ads.length], at: shelter, side: 1 });
  /* the bookable ones: the first board on a building (always kept in power-saving mode) and the shelter */
  const first = boards.find((b) => b.kind !== 'shelter'); if (first) first.slot = 'street.' + district + '.board';
  for (const b of boards) if (b.kind === 'shelter') b.slot = 'street.' + district + '.shelter';
  return boards;
}
/** The ad slot of a board on the city map */
export const mapBoardSlot = (id: string): string => 'map.bb.' + id;
/** In power-saving mode: the first two (one board on a building and the shelter, or two boards) */
export const liteBoards = (all: StreetBoard[]): StreetBoard[] => all.slice(0, 2);

/** Where the bus shelter stands ([x, z] of its centre), or null on streets without a sidewalk. North sidewalk, at the curb, at a joint between two buildings */
export function shelterSpot(L: Layout): [number, number] | null {
  const sw = sidewalkWidth(L); if (!sw) return null;
  const [x0, x1] = L.bounds, z = -(L.half - sw + 0.15 + SHELTER.depth / 2), half = SHELTER.len / 2 + 0.5;
  const row = L.blds.filter((b) => b.face === 1 && Math.abs(frontZ(b) + L.half) < 1.5).sort((a, b) => a.x - b.x);
  const joints: { x: number; door: boolean }[] = [];
  for (let i = 1; i < row.length; i++) { const a = row[i - 1], b = row[i], e0 = a.x + a.w / 2, e1 = b.x - b.w / 2; if (e1 - e0 <= 3 && e1 - e0 > -0.5) joints.push({ x: (e0 + e1) / 2, door: !!a.place || !!b.place }); }
  const clear = (x: number) => x > x0 + 12 && x < x1 - 8
    && !L.trees.some(([tx, tz, sc]) => tz < 0 && Math.abs(tx - x) < half + 0.8 * sc && Math.abs(tz - z) < 2.2 * sc + 1)
    && !L.lamps.some(([lx, lz]) => lz < 0 && Math.abs(lx - x) < half + 0.4)
    && !L.stalls.some(([sx, sz]) => Math.abs(sx - x) < half + 1.4 && Math.abs(sz - z) < 2.2)
    && !L.scooters.some(([sx, sz]) => Math.abs(sx - x) < half + 0.6 && Math.abs(sz - z) < 1.6)
    && !L.people.some(([px, pz]) => Math.abs(px - x) < half + 0.3 && Math.abs(pz - z) < 1.2)
    && !Object.values(L.placeAt || {}).some(([px, pz]) => Math.abs(px - x) < half + 1.6 && Math.abs(pz - z) < 2.6)
    && !(L.board && Math.abs(L.board[0] - x) < half + 1.8 && Math.abs(L.board[1] - z) < 2);
  /* a third of the way up the street from where people walk in: near enough to be seen, not in the first view of the street */
  const aim = L.start[0] + (x1 - L.start[0]) * 0.36;
  const ok = joints.filter((j) => clear(j.x)).sort((a, b) => (a.door ? 30 : 0) + Math.abs(a.x - aim) - (b.door ? 30 : 0) - Math.abs(b.x - aim));
  return ok.length ? [ok[0].x, z] : null;
}

// ── The places you enter (2026-11-29, owner: "more billboards") ──
/** A board beside a place: `mast` stands on a pole (x, y, z = the centre of its face), `panel` is the two-sided ad panel of a bus shelter standing on the pad. slot: the one that can be booked */
export interface SceneBoard { kind: 'mast' | 'panel'; x: number; y: number; z: number; w: number; h: number; ry: number; ad: number; slot?: string }
/** Scenes that stand on the usual pad and so get boards: every district that opens into a scene and every landmark but the CN Tower deck (server/adslots.mjs SCENE_SLOTS lists the same ids) */
export const sceneSlot = (district: string): string => 'scene.' + district;
/**
 * The billboards round a place whose floor is w by d: two big ones on masts at the back corners of the pad, turned in towards the place (the left one is the bookable slot),
 * one more on a tall mast across the street on each side, and a bus-shelter panel at the front left corner. They carry the district's own run of house ads (adOrder),
 * so the featured campaign varies by location. Nothing stands on the floor or on the strip behind it (that is the real place's backdrop, rooms/settings.ts).
 */
export function sceneBoards(w: number, d: number, district: string): SceneBoard[] {
  const hx = w / 2 + 6, hz = d / 2 + 6, ads = adOrder(district), ad = (k: number) => ads[k % ads.length], BW = 9, BH = BW * BOARD_RATIO, SW = 8, SH = SW * BOARD_RATIO;
  return [
    { kind: 'mast', x: -(hx + 1.2), y: 4.6 + BH / 2, z: -(hz - 1.0), w: BW, h: BH, ry: 0.5, ad: ad(0), slot: sceneSlot(district) },
    { kind: 'mast', x: hx + 1.2, y: 4.6 + BH / 2, z: -(hz - 1.0), w: BW, h: BH, ry: -0.5, ad: ad(1) },
    { kind: 'mast', x: -(hx + 10.5), y: 7.4 + SH / 2, z: 1.5, w: SW, h: SH, ry: Math.PI / 2 - 0.25, ad: ad(2) },
    { kind: 'mast', x: hx + 10.5, y: 7.4 + SH / 2, z: 1.5, w: SW, h: SH, ry: -Math.PI / 2 + 0.25, ad: ad(3) },
    { kind: 'panel', x: -(hx - 2.2), y: 1.3, z: hz - 2.6, w: PANEL_W, h: PANEL_H, ry: Math.PI / 4, ad: ad(4) },
  ];
}
/** The space a scene board takes, as two boxes (its face with the frame, and its mast or posts): what the surroundings have to stay clear of, and what must itself be clear of the real-place backdrop */
export function boardSpace(b: SceneBoard): { g: 'box' | 'cyl'; p: [number, number, number]; s: [number, number, number]; c: string; ry?: number }[] {
  const bottom = b.y - b.h / 2;
  return [{ g: 'box', p: [b.x, b.y, b.z], s: [b.w + 0.4, b.h + 0.4, 1.2], c: '#000000', ry: b.ry }, { g: 'cyl', p: [b.x, bottom / 2, b.z], s: [0.4, bottom, 0.4], c: '#000000' }];
}
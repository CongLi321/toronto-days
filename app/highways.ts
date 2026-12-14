// Highway 401 and Highway 407 on the city map (2026-11-27): the owner wanted them unmistakable. Pure data and arithmetic (tested in highways.test.ts);
// MapHighways.tsx draws it on top of the roads CityMap.tsx already lays — the road geometry itself (geo.ts, the road() calls in CityMap.tsx) is not changed.
//
// Everything here is in map coordinates before the spread (like geo.ts); the drawing multiplies x and z by MAP_K.
//   · the 401: collector and express lanes — four bands of dark asphalt, a concrete barrier between them and down the median, bright concrete shoulders;
//   · the 407 ETR: two clean carriageways, a concrete median, pale shoulders;
//   · where another road crosses, it goes over on a low overpass deck (the cars on the five north–south roads climb it: overpassLift);
//   · ramps: a sloped slip ramp in each corner of an interchange (a diamond), and a loop wherever the map has free ground for one (solveRamps);
//   · route shields along every expressway, green guide signs over the 401 and the 407 at the main interchanges;
//   · several lanes of moving cars and trucks (HWY_LANES), all of them one instanced mesh per kind.
import { DVP_PATH, OUTER_Z, RAIL_Z, RING_Z, ROADS_X, STREETS, inRiverAt, onLand, type Pt } from './geo';
import { runOf } from './portals';
import { MAP_K } from './spread';
import { inTerrain } from './terrain';

/** The two straight highways exactly as CityMap.tsx lays them: road(21, RING_Z, 986, 22, true) and road(40, OUTER_Z, 1380, 10, true). half = half the asphalt; the concrete shoulder reaches 1.3 further */
export const H401 = { z: RING_Z, x0: 21 - 986 / 2, x1: 21 + 986 / 2, half: 11 } as const;
export const H407 = { z: OUTER_Z, x0: 40 - 1380 / 2, x1: 40 + 1380 / 2, half: 5 } as const;
export const SHOULDER = 1.3;
/** How far from its centre line each highway is drawn. The 401: its asphalt and the concrete shoulder CityMap.tsx lays (the lots beside it start 1.2 further out, so it cannot grow).
 *  The 407 is drawn wider than it is laid: a grass median, two carriageways and wide pale shoulders (nothing stands within 8 of its centre line) */
export const EDGE_401 = H401.half + SHOULDER, EDGE_407 = 7.8;
/** Across the 407, from the centre out (one side): the grass median, the carriageway, the shoulder */
export const X407 = { median: 1.5, road: [1.5, 6.1], edge: [6.1, EDGE_407] } as const;
/** The 401 east of the Rouge (geo.ts STREETS, a curved ribbon 10 wide): Pickering, Ajax, Whitby, Oshawa */
export const H401_EAST: Pt[] = STREETS.find((s) => s.name === 'Highway 401')?.path || [];
/** The 401 between its two tunnel mouths (portals.ts): the part of it that carries traffic */
const RING = runOf('ring');
export const H401_RUN: [number, number] = [RING.a, RING.b];

/** Across the 401, from the median out (one side; the other is the mirror image): where each band of asphalt and each barrier lies */
export const X401 = {
  median: 0.35,            /* half the concrete median barrier */
  express: [0.35, 4.85],   /* the express lanes */
  divider: [4.85, 5.45],   /* the barrier between express and collector */
  collector: [5.45, 10.5], /* the collector lanes */
  edge: [10.5, 11],        /* the outer barrier */
} as const;
/** The lanes that carry traffic, as a distance from the centre line: two express and two collector each way on the 401, two each way on the 407 and on the 401 east */
export const LANES_401 = [1.5, 3.7, 6.6, 8.6] as const, LANES_407 = [2.7, 4.9] as const, LANES_EAST = [1.4, 3.4] as const;
/** A car on the highways (final units: the drawing does not scale them): width, length, height; and a truck */
export const CAR = { w: 2.7, l: 6.6, h: 1.9 } as const, TRUCK = { w: 3, l: 13.5, h: 3 } as const;
/** Height of the asphalt the highway traffic drives on, and of the top of an overpass deck (final units; trucks pass under the deck slab's top, so nothing pokes through) */
export const ASPHALT_Y = 1.22, DECK_Y = 4.5;

export interface HwyLane { /** which road */ road: '401' | '407' | '401e'; path: Pt[]; /** to the right of the direction of travel, from the centre line */ lat: number; dir: 1 | -1; speed: number; /** distance between two vehicles */ gap: number; /** every n-th one is a truck */ truck: number }
/** Every lane of moving traffic. Eastbound is on the south side (to the right of the path's direction, which runs west to east) */
export const HWY_LANES: HwyLane[] = [];
for (const dir of [1, -1] as const) {
  LANES_401.forEach((lat, i) => HWY_LANES.push({ road: '401', path: [[H401_RUN[0], H401.z], [H401_RUN[1], H401.z]], lat, dir, speed: [27, 24, 20, 17][i], gap: [42, 36, 34, 40][i], truck: [0, 9, 5, 4][i] }));
  LANES_407.forEach((lat, i) => HWY_LANES.push({ road: '407', path: [[H407.x0 + 6, H407.z], [H407.x1 - 6, H407.z]], lat, dir, speed: [28, 23][i], gap: [66, 54][i], truck: [0, 6][i] }));
  if (H401_EAST.length > 1) LANES_EAST.forEach((lat, i) => HWY_LANES.push({ road: '401e', path: H401_EAST, lat, dir, speed: [25, 21][i], gap: [70, 58][i], truck: [0, 5][i] }));
}
/** Length of a path, and the point and direction a distance s along it */
const LENGTHS = new Map<Pt[], number>();
export const pathLength = (path: Pt[]): number => { let L = LENGTHS.get(path); if (L === undefined) { L = 0; for (let i = 1; i < path.length; i++) L += Math.hypot(path[i][0] - path[i - 1][0], path[i][1] - path[i - 1][1]); LENGTHS.set(path, L); } return L; };
export function pathAt(path: Pt[], s: number): { x: number; z: number; tx: number; tz: number } {
  for (let i = 1; i < path.length; i++) {
    const [ax, az] = path[i - 1], [bx, bz] = path[i], d = Math.hypot(bx - ax, bz - az);
    if (s <= d || i === path.length - 1) { const t = d ? Math.max(0, Math.min(1, s / d)) : 0; return { x: ax + (bx - ax) * t, z: az + (bz - az) * t, tx: d ? (bx - ax) / d : 1, tz: d ? (bz - az) / d : 0 }; }
    s -= d;
  }
  return { x: path[0][0], z: path[0][1], tx: 1, tz: 0 };
}
/** How many vehicles a lane carries (lite mode: half), and where the i-th one is at time t: position, heading, and how much of it shows (it shrinks away over the last stretch before the road ends) */
export const laneCount = (l: HwyLane, lite: boolean): number => Math.max(1, Math.floor(pathLength(l.path) / (l.gap * (lite ? 2 : 1))));
export function vehicleAt(l: HwyLane, i: number, n: number, t: number): { x: number; z: number; yaw: number; show: number } {
  const L = pathLength(l.path), jitter = (((i * 7919 + Math.round(l.lat * 10) * 131) % 97) / 97 - 0.5) * (L / n) * 0.5;
  const u = (((i * (L / n) + jitter + t * l.speed) % L) + L) % L, s = l.dir > 0 ? u : L - u, p = pathAt(l.path, s);
  /* to the right of where it is heading: heading (tx, tz)·dir, right = (-tz, tx)·dir */
  return { x: p.x - p.tz * l.dir * l.lat, z: p.z + p.tx * l.dir * l.lat, yaw: Math.atan2(p.tx * l.dir, p.tz * l.dir), show: Math.min(1, s / 10, (L - s) / 10) };
}

// ── Overpasses ──
/** A road that crosses a highway on a deck: from a to b along its own centre line (the flat part), half its width, what it is */
export interface Deck { a: Pt; b: Pt; half: number; kind: 'road' | 'art' | 'hwy'; over: '401' | '407' }
/** How far beyond the highway's shoulder the flat part of a deck reaches, and how long the slope down to the ground is at each end */
export const DECK_PAST = 2.2, DECK_SLOPE = 8;
const flat = (h: typeof H401 | typeof H407) => (h === H401 ? EDGE_401 : EDGE_407) + DECK_PAST;
/** The point where a north–south path crosses z, and the points a little before and after it */
const crossing = (path: Pt[], z: number, reach: number): [Pt, Pt] | null => {
  const at = (zz: number): Pt | null => { for (let i = 1; i < path.length; i++) { const [ax, az] = path[i - 1], [bx, bz] = path[i]; if ((az - zz) * (bz - zz) <= 0 && az !== bz) return [ax + ((bx - ax) * (zz - az)) / (bz - az), zz]; } return null; };
  const a = at(z - reach), b = at(z + reach); return a && b ? [a, b] : null;
};
export const DECKS: Deck[] = [];
/* over the 401: the five north–south roads, every straight arterial that crosses between the tunnel mouths, and the Don Valley Parkway / 404 */
ROADS_X.forEach((rx, i) => DECKS.push({ a: [rx, H401.z - flat(H401)], b: [rx, H401.z + flat(H401)], half: i === 0 ? 10 + SHOULDER : 10, kind: 'road', over: '401' }));
for (const s of STREETS) {
  if (s.kind !== 'art' || s.path.length !== 2 || s.path[0][0] !== s.path[1][0]) continue;
  const x = s.path[0][0], z0 = Math.min(s.path[0][1], s.path[1][1]), z1 = Math.max(s.path[0][1], s.path[1][1]);
  if (ROADS_X.some((rx) => Math.abs(rx - x) < 14)) { if (z0 < H407.z - 12 && z1 > H407.z + 12) DECKS.push({ a: [x, H407.z - flat(H407)], b: [x, H407.z + flat(H407)], half: s.w / 2, kind: 'art', over: '407' }); continue; }
  if (z0 < H401.z - 24 && z1 > H401.z + 24 && x > H401_RUN[0] + 12 && x < H401_RUN[1] - 12) DECKS.push({ a: [x, H401.z - flat(H401)], b: [x, H401.z + flat(H401)], half: s.w / 2, kind: 'art', over: '401' });
  if (z0 < H407.z - 12 && z1 > H407.z + 12 && x > H407.x0 + 12 && x < H407.x1 - 12) DECKS.push({ a: [x, H407.z - flat(H407)], b: [x, H407.z + flat(H407)], half: s.w / 2, kind: 'art', over: '407' });
}
for (const [path, w, over] of [[DVP_PATH, 9, '401'], [DVP_PATH, 9, '407'], [STREETS.find((s) => s.name === 'Highway 400')?.path || [], 8, '407']] as [Pt[], number, '401' | '407'][]) {
  const h = over === '401' ? H401 : H407, c = crossing(path, h.z, flat(h)); if (c) DECKS.push({ a: c[0], b: c[1], half: w / 2 + SHOULDER, kind: 'hwy', over });
}
/**
 * How much a car on one of the five north–south roads is lifted where it climbs over the 401, in the units of CityExtras.tsx's road group
 * (which is scaled by MAP_K as a whole): full on the flat part of the deck, sloping to nothing over DECK_SLOPE at each end. z = where the car is along the road.
 */
export function overpassLift(z: number): number {
  const d = Math.abs(z - H401.z) - flat(H401), full = (DECK_Y + 0.02) / MAP_K - 1.05;
  return d <= 0 ? full : d >= DECK_SLOPE ? 0 : full * (1 - d / DECK_SLOPE);
}

// ── Interchanges and ramps ──
/** Where a highway meets another one or a main road: the crossing point, half the width of the highway (a, with its shoulder) and of the crossing road (b), which corners can have a ramp ([east/west, north/south] as ±1; north is -1) */
export interface Interchange { name: string; x: number; z: number; a: number; b: number; corners: [number, number][]; over: '401' | '407' }
const ALL: [number, number][] = [[-1, -1], [1, -1], [-1, 1], [1, 1]], NORTH: [number, number][] = [[-1, -1], [1, -1]];
const xAt = (path: Pt[], z: number) => { const c = crossing(path, z, 0.5); return c ? (c[0][0] + c[1][0]) / 2 : 0; };
export const INTERCHANGES: Interchange[] = [
  { name: '401 / 427', x: ROADS_X[0], z: H401.z, a: H401.half + SHOULDER, b: 10 + SHOULDER, corners: ALL, over: '401' },
  { name: '401 / 400', x: -287.5, z: H401.z, a: H401.half + SHOULDER, b: 4 + SHOULDER, corners: NORTH, over: '401' },
  { name: '401 / Allen Rd', x: ROADS_X[1], z: H401.z, a: H401.half + SHOULDER, b: 10, corners: ALL, over: '401' },
  { name: '401 / Yonge St', x: ROADS_X[2], z: H401.z, a: H401.half + SHOULDER, b: 10, corners: ALL, over: '401' },
  { name: '401 / Bayview Ave', x: ROADS_X[3], z: H401.z, a: H401.half + SHOULDER, b: 10, corners: ALL, over: '401' },
  { name: '401 / DVP · 404', x: xAt(DVP_PATH, H401.z), z: H401.z, a: H401.half + SHOULDER, b: 4.5 + SHOULDER, corners: ALL, over: '401' },
  { name: '401 / Kennedy Rd', x: ROADS_X[4], z: H401.z, a: H401.half + SHOULDER, b: 10, corners: ALL, over: '401' },
  { name: '407 / 400', x: -287.5, z: H407.z, a: EDGE_407, b: 4 + SHOULDER, corners: ALL, over: '407' },
  { name: '407 / 404', x: xAt(DVP_PATH, H407.z), z: H407.z, a: EDGE_407, b: 4.5 + SHOULDER, corners: ALL, over: '407' },
];
/** A slip ramp beside the highway (the diamond): it runs along the highway's edge from x0 (at the deck, DECK_Y up) to x1 (down on the asphalt), its centre at z, w wide */
export interface Slip { x0: number; x1: number; z: number; w: number }
export const SLIP_LEN = 30, SLIP_W = 2.4;
export function slips(): Slip[] {
  const out: Slip[] = [];
  for (const it of INTERCHANGES) {
    if (it.name === '401 / 400') continue; /* the 400 ends at the 401: no deck to climb to, its ramps are the loops */
    for (const [sx, sz] of it.corners) {
      const x0 = it.x + sx * (it.b + 0.9); let x1 = x0 + sx * SLIP_LEN;
      if (it.over === '401') x1 = Math.max(H401_RUN[0] + 2, Math.min(H401_RUN[1] - 2, x1)); /* not into a tunnel mouth */
      if (Math.abs(x1 - x0) < 12) continue;
      out.push({ x0, x1, z: it.z + sz * (it.a - (it.over === '401' ? 1.4 : 2) + SLIP_W / 2), w: SLIP_W }); /* on the outer barrier and the shoulder, 1 past the shoulder at most: the lots beside the 401 start 1.2 out */
    }
  }
  return out;
}
/** A ramp that curves: an arc of a circle (centre, radius, from angle a0 to a1; the point at angle t is centre + r·(cos t, sin t) in (x, z)). loop = the 270° leaf of a cloverleaf, otherwise the 90° turn */
export interface Arc { name: string; cx: number; cz: number; r: number; a0: number; a1: number; loop: boolean }
export const ARC_W = 2.2, ARC_RADII = [9, 7, 5.5, 4.2] as const;
/** What solveRamps needs from the map: the occupancy grid of CityMap.tsx (final coordinates) and the boxes kept clear */
export interface RampApi { occAt: (X: number, Z: number, half: number, mask: number) => boolean; occMark: (x0: number, z0: number, x1: number, z1: number, bit: number) => void; keepOut: (X: number, Z: number, hx: number, hz: number) => boolean }
let ARCS: Arc[] = [];
/** The curved ramps that found room on the map (solveRamps has to run first — CityMap.tsx calls it while it builds the city) */
export const rampArcs = (): Arc[] => ARCS;
/**
 * In every corner of every interchange, the largest ramp circle that fits on ground nothing uses (no district, lot, home, arterial, river or hill): a cloverleaf loop when there is room
 * for a big one, a tight 90° turn when not, nothing when the corner is built up. The ground it takes is marked, so the local streets, the scenery houses and the trees stay off it.
 */
export function solveRamps(api: RampApi): Arc[] {
  ARCS = [];
  for (const it of INTERCHANGES) for (const [sx, sz] of it.corners) for (const r of ARC_RADII) {
    const cx = it.x + sx * (it.b + 0.8 + r), cz = it.z + sz * (it.a + 0.8 + r), h = r + ARC_W / 2 + 0.6; let ok = !api.keepOut(cx * MAP_K, cz * MAP_K, h * MAP_K, h * MAP_K);
    for (let i = -3; i <= 3 && ok; i++) for (let j = -3; j <= 3 && ok; j++) { const u = cx + (i / 3) * h, v = cz + (j / 3) * h; ok = !api.occAt(u * MAP_K, v * MAP_K, 1.6, 1 | 4 | 8) && onLand(u, v, 2) && !inRiverAt(u, v, 1) && !inTerrain(u, v, 1); }
    if (!ok) continue;
    /* the ramp touches the highway's edge at angle ah (straight towards the highway) and the crossing road's edge at ac; the short way between them is the turn, the long way round is the loop */
    const ah = Math.atan2(-sz, 0), ac = Math.atan2(0, -sx), loop = r >= 5.5; let d = ac - ah; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI;
    ARCS.push({ name: it.name, cx, cz, r, a0: ah, a1: loop ? ah + d - Math.sign(d) * 2 * Math.PI : ah + d, loop });
    api.occMark((cx - h) * MAP_K, (cz - h) * MAP_K, (cx + h) * MAP_K, (cz + h) * MAP_K, 1);
    break;
  }
  return ARCS;
}

// ── Shields and signs ──
export type ShieldKind = '401' | '400' | '427' | '404' | '407' | 'DVP' | 'QEW' | 'GARDINER';
/** The route shields standing along the expressways (they replace the plain-text road names for these roads): the King's Highway crown shield for the 400-series, the blue-and-white 407 ETR marker, text shields for the rest */
export const SHIELDS: [ShieldKind, number, number][] = [
  ['401', -345, RING_Z], ['401', -135, RING_Z], ['401', 10, RING_Z], ['401', 245, RING_Z], ['401', 385, RING_Z], ['401', 640, -98], ['401', 850, -30], ['401', 1160, 65],
  ['407', -560, OUTER_Z], ['407', -170, OUTER_Z], ['407', 80, OUTER_Z], ['407', 420, OUTER_Z], ['407', 650, OUTER_Z],
  ['400', -287.5, -250], ['400', -287.5, -500], ['427', ROADS_X[0], -60], ['427', ROADS_X[0], -300], ['404', 212, -260], ['404', 212, -480],
  ['DVP', 222, -40], ['DVP', 212, 56], ['QEW', -720, 118], ['QEW', -900, 142], ['GARDINER', 60, RAIL_Z], ['GARDINER', -300, RAIL_Z],
];
/** The green guide signs over the two highways: which highway, where along it, the two lines of text. core = kept in lite mode */
export interface Gantry { over: '401' | '407'; x: number; top: string; sub: string; core?: boolean }
export const GANTRIES: Gantry[] = [
  { over: '401', x: -396, top: '427', sub: 'Pearson Airport' },
  { over: '401', x: -330, top: '400 NORTH', sub: 'Barrie', core: true },
  { over: '401', x: -192, top: 'Allen Rd', sub: 'Downsview' },
  { over: '401', x: -62, top: 'Yonge St', sub: 'North York Centre', core: true },
  { over: '401', x: 104, top: '401 WEST', sub: 'London', core: true },
  { over: '401', x: 180, top: 'Don Valley Pkwy / 404', sub: 'Downtown · Markham' },
  { over: '401', x: 306, top: '401 EAST', sub: 'Kingston / Oshawa', core: true },
  { over: '407', x: -330, top: '400', sub: 'Barrie · Toronto' },
  { over: '407', x: -120, top: '407 ETR', sub: 'Express Toll Route', core: true },
  { over: '407', x: 170, top: '404', sub: 'Don Valley Pkwy' },
  { over: '407', x: 470, top: '407 ETR', sub: 'Express Toll Route', core: true },
];
/** Lamp masts along both highways: [x, z] of each (staggered, one side then the other), clear of the overpasses */
export function lampMasts(lite: boolean): Pt[] {
  const out: Pt[] = [], clear = (x: number, over: '401' | '407') => !DECKS.some((d) => d.over === over && Math.abs((d.a[0] + d.b[0]) / 2 - x) < d.half + 6) && !GANTRIES.some((g) => g.over === over && Math.abs(g.x - x) < 5);
  let k = 0;
  for (let x = H401_RUN[0] + 20; x < H401_RUN[1] - 20; x += lite ? 96 : 48, k++) if (clear(x, '401')) out.push([x, H401.z + (k % 2 ? 1 : -1) * (H401.half + 0.6)]);
  for (let x = H407.x0 + 24; x < H407.x1 - 24; x += lite ? 150 : 75, k++) if (clear(x, '407')) out.push([x, H407.z + (k % 2 ? 1 : -1) * (EDGE_407 - 0.7)]);
  return out;
}

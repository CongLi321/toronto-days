// Scenery on the city map that nobody can enter (2026-11-27, subdivisions 2026-11-28): suburban subdivisions on the outskirts, and one recognisable block-art landmark
// for every municipality that had none. Pure arithmetic — no three, no browser: CityMap.tsx hands in its instancing buckets (put), its occupancy
// grid (occAt / occMark) and its road test (onMain), and calls the two functions here once the lots, the homes and the arterials are placed.
//
// Rules:
//   · nothing here is a pin, a lot or a home: it never enters the tables players can tap, visit or buy. It only takes ground nobody uses;
//   · positions are final ("after spread") coordinates; a wanted site is given in map coordinates (before spread) and multiplied by MAP_K;
//   · a landmark that finds something standing on its site looks for the nearest free spot (up to `reach` away); if there is none it is left out
//     and listed in sceneryLog() — it never pushes anything else aside.
import { AVE_Z, WATERWAYS, inPark, inRiverAt, inTown, inValley, onLand, streetGap } from './geo';
import { MAP_K } from './spread';
import { inTerrain } from './terrain';
import { MAP_BILLBOARDS } from './billboards';

export type SItem = { p: [number, number, number]; s: [number, number, number]; r?: number; c?: string };
export interface SceneryApi {
  houseLot?: (x: number,z: number) => void;
  /** add one instance to a bucket of CityMap.tsx: 'box', 'roof' (4-sided cone), 'treeR', 'shadow', the window towers ('g2', 'kb0'…) and the three round ones below */
  put: (key: string, it: SItem) => void;
  /** is any cell of the occupancy grid within `half` of (X, Z) taken by one of the bits in mask? (1 district / landmark, 4 lot or home, 8 street, 16 infill or tree) */
  occAt: (X: number, Z: number, half: number, mask: number) => boolean;
  occMark: (x0: number, z0: number, x1: number, z1: number, bit: number) => void;
  /** on one of the straight main roads, or within pad of its edge (map coordinates) */
  onMain: (u: number, v: number, pad: number) => boolean;
  /** inside one of the boxes kept clear on the finished map (separately modelled landmarks, screens, tunnel mouths, spurs) */
  keepOut: (X: number, Z: number, hx: number, hz: number) => boolean;
  /** the centres (final coordinates) of the filler lots that have nothing built on them: a parkette or bare paving, 25 × 25 */
  flatLots: [number, number][];
  lite: boolean;
}
/** The round buckets this file adds (unit shapes 1 wide, 1 tall; CityMap.tsx draws each once): an upright cylinder, a cone, a dome (upper half of a sphere, 0.5 tall) */
export const ROUND_KEYS = ['sCyl', 'sCone', 'sDome'] as const;

const K = MAP_K, PI = Math.PI;
const hash = (a: number, b: number) => { const q = Math.sin(a * 12.9898 + b * 78.233) * 43758.5453; return q - Math.floor(q); };

// ── Suburban subdivisions on the outskirts ──
const WALLS = ['#f0e6d2', '#ead7bf', '#f2ead6', '#e6dccb', '#f4efe4', '#e9e2d2', '#dfe6ea'];
const BRICKS = ['#b5654a', '#a8553e', '#c98d6b', '#9c5a48', '#c7a27c'];
/** roof colours come in tract palettes: one subdivision is all browns and greys, the next has blue and green roofs, like a builder's colour scheme */
const ROOF_SETS = [['#7d5a50', '#6d4c41', '#8a6a5a', '#5d5a58'], ['#5f7d8c', '#4f6f80', '#7a8a96', '#3f5f6f'], ['#c0714a', '#b5654a', '#a85a48', '#c9533f'],
  ['#4f8a6a', '#3f7a5a', '#6a8a5a', '#5f7d8c'], ['#8a6fa8', '#6d6a8a', '#7d5a50', '#5d5a58'], ['#d08a3a', '#c0714a', '#8a6a5a', '#6d4c41'], ['#3f7fc2', '#5f7d8c', '#4f6f80', '#7a8a96']];
const LEAVES = ['#2f7d3a', '#3c8f47', '#4a9e4e', '#3a8a43', '#57a85a'];
const C_SIDEWALK = '#dcd9d0', C_DRIVE = '#c4c0b6', C_PATH = '#e6dcc6', C_FENCE = '#d2c3a4', C_LANE = '#a3a0aa', C_PARK = '#93cf73';
/** The outer parts of the map (map coordinates): Etobicoke west of the Humber and Mississauga, Scarborough east of Kennedy Rd and Durham, everything north of Finch */
export const isOutskirt = (u: number, v: number) => u < -330 || u > 330 || v < -250;
export type HouseStyle = 'bungalow' | 'twoStorey' | 'semi' | 'townhouse';
export interface HoodStats { buildings: number; dwellings: number; byStyle: Record<HouseStyle, number>; turned: number; parks: number; culs: number; sidewalks: number; cells: number }
let STATS: HoodStats = { buildings: 0, dwellings: 0, byStyle: { bungalow: 0, twoStorey: 0, semi: 0, townhouse: 0 }, turned: 0, parks: 0, culs: 0, sidewalks: 0, cells: 0 };
/** What the last outskirtHouses() call built (for the tests and the console) */
export const hoodStats = (): HoodStats => STATS;
/** Layout of one cell of the street grid (final units, from the cell centre): street edge, sidewalk, front-yard line */
export const HOOD = { slot: 11.5, edge: 15.3, walk: 1.2, front: 11.4 } as const;

/**
 * Neat suburban subdivisions on the outskirts, like a top-down game map: on every cell of the local street grid that nothing uses,
 * two back-to-back rows of houses facing the streets on either side (three lots each, evenly spaced), each with a driveway or a front path
 * to the street, a front lawn, a back yard with a fence line and often a tree; the corner lots at a cross street are turned to face it;
 * a sidewalk along every street edge with a street tree at every lot line. A tract of a few blocks shares one house style
 * (bungalow, two-storey with a garage, semi-detached pair, townhouse row) and one roof palette. Every few blocks one cell is a small park
 * with a playground, and here and there a cell is a cul-de-sac: a stub street off the cross street ending in a round turning circle with
 * seven houses around it. They come in tracts — a few cells built, a few left as fields — thicker in the suburbs and around Oakville and Oshawa,
 * thinner in the country north of the 407. Everything goes into the map's existing instanced buckets, so it adds no draw calls.
 * Call it after the local streets are laid and before the trees are grown. Lite mode builds a third of the cells. Returns how many buildings went up.
 */
export function outskirtHouses(api: SceneryApi, CELL: number, X0: number, Z0: number): number {
  const S = CELL * K, H = S / 2, { slot: SLOT, edge: E, walk: W, front: FRONT } = HOOD, rich = !api.lite;
  STATS = { buildings: 0, dwellings: 0, byStyle: { bungalow: 0, twoStorey: 0, semi: 0, townhouse: 0 }, turned: 0, parks: 0, culs: 0, sidewalks: 0, cells: 0 };
  /* what this builds is marked on the occupancy grid only at the end: the grid is 6 units coarse, and marking as we go would make neighbouring lots 11.5 apart refuse each other */
  const later: [number, number, number, number][] = [];
  const ground = (X: number, Z: number, pad: number) => { const u = X / K, v = Z / K;
    return onLand(u, v, 5) && !inRiverAt(u, v, 4) && !inValley(u, v, 2) && !inPark(u, v, 2) && !api.onMain(u, v, pad) && streetGap(u, v) > 3.2 && !inTerrain(u, v, 4); };
  const free = (X: number, Z: number) => !(api.occAt(X, Z, 3.6, 1 | 4 | 16) || api.keepOut(X, Z, 4, 4) || MAP_BILLBOARDS.some(({ p }) => Math.abs(p[0] * K - X) < 7 && Math.abs(p[1] * K - Z) < 7)) && ground(X, Z, 5);
  /** the whole cell inside its streets is untouched dry ground (a lawn can cover it, a park or a cul-de-sac can go in) */
  const cellFree = (X: number, Z: number) => !api.occAt(X, Z, H - 2.2, 1 | 4 | 16) && !api.keepOut(X, Z, H - 2, H - 2) && [[0, 0], [-1, -1], [1, -1], [-1, 1], [1, 1], [0, -1], [0, 1], [-1, 0], [1, 0]].every(([a, b]) => ground(X + a * (H - 3), Z + b * (H - 3), 3));
  /** a strip (sidewalk, lane) along a street edge only goes where the ground is clear of lots, landmarks and arterials */
  const stripOk = (X: number, Z: number, half: number, alongX: boolean) => [-1, -0.5, 0, 0.5, 1].every((t) => { const x = X + (alongX ? t * half : 0), z = Z + (alongX ? 0 : t * half), u = x / K, v = z / K;
    return !api.occAt(x, z, 0.6, 1 | 4) && !api.keepOut(x, z, 0.6, 0.6) && onLand(u, v, 3) && !inRiverAt(u, v, 2) && !api.onMain(u, v, 1) && streetGap(u, v) > 1.6; });
  const box = (x: number, y0: number, z: number, sx: number, h: number, sz: number, c: string, r = 0) => api.put('box', r ? { p: [x, y0 + h / 2, z], s: [sx, h, sz], c, r } : { p: [x, y0 + h / 2, z], s: [sx, h, sz], c });
  const roof = (x: number, y0: number, z: number, side: number, h: number, c: string, r = 0) => api.put('roof', { p: [x, y0 + h / 2, z], s: [side * 0.707, h, side * 0.707], r: PI / 4 + r, c });
  const tree = (x: number, z: number, r: number, seed: number) => { if (api.occAt(x, z, 0.5, 1 | 4)) return; api.put('treeR', { p: [x, 0.5 + r * 0.9, z], s: [r, r * 1.05, r], r: seed * 6, c: LEAVES[(seed * 97 % 1 * LEAVES.length) | 0] }); later.push([x - 1, z - 1, x + 1, z + 1]); };

  /** One row of lots facing the street on side n of the cell (n = [nx, nz], a unit vector pointing at the street).
   *  a = position along the row, q = distance from the cell centre towards the street. Returns a placer for houses on that row. */
  const rowFrame = (X: number, Z: number, n: [number, number]) => {
    const t: [number, number] = [Math.abs(n[1]), Math.abs(n[0])], alongX = t[0] === 1;
    const at = (a: number, q: number): [number, number] => [X + n[0] * q + t[0] * a, Z + n[1] * q + t[1] * a];
    /** a box w along the row, d deep, h tall, its centre at (a, q) */
    const blk = (a: number, q: number, w: number, d: number, y0: number, h: number, c: string) => { const [x, z] = at(a, q); box(x, y0, z, alongX ? w : d, h, alongX ? d : w, c); };
    return { at, blk, alongX };
  };
  type Built = { a: number; style: HouseStyle };
  /** Put one house (or semi pair / townhouse block) on a row at a; d = its depth. Returns false if the ground is not free. */
  const house = (X: number, Z: number, n: [number, number], a: number, style: HouseStyle, roofs: string[]): boolean => {
    const f = rowFrame(X, Z, n), d = style === 'townhouse' ? 7 : 6.2, q = FRONT - d / 2, w = style === 'bungalow' ? 7.6 : style === 'twoStorey' ? 9.6 : style === 'semi' ? 9.6 : 10.8;
    const probes = style === 'townhouse' ? [-3.6, 0, 3.6] : style === 'bungalow' ? [0] : [-2.4, 2.4];
    if (!probes.every((da) => { const [x, z] = f.at(a + da, q); return free(x, z); })) return false;
    const r1 = hash(X * 0.37 + a, Z * 0.29), r2 = hash(Z * 0.41 + 3 + a, X * 0.23), wall = WALLS[(r2 * WALLS.length) | 0], rc = roofs[(r1 * roofs.length) | 0];
    const drive = (da: number, wd: number, c = C_DRIVE) => f.blk(a + da, (FRONT + E - W) / 2, wd, E - W - FRONT, 0.5, 0.38, c);
    if (style === 'bungalow') {
      f.blk(a, q, w, d, 0.5, 3.4, wall); { const [x, z] = f.at(a, q); roof(x, 3.9, z, 7.2, 2.3, rc); }
      drive(4.6, 2.2); f.blk(a - 1.2, (FRONT + E - W) / 2, 1.0, E - W - FRONT, 0.5, 0.36, C_PATH);
    } else if (style === 'twoStorey') {
      f.blk(a - 1.6, q, 6.4, d, 0.5, 5.8, wall); { const [x, z] = f.at(a - 1.6, q); roof(x, 6.3, z, 7.0, 2.6, rc); }
      f.blk(a + 3.2, q + 0.2, 3.4, d - 0.4, 0.5, 3.0, wall); f.blk(a + 3.2, q + 0.2, 3.6, d - 0.2, 3.5, 0.3, '#6f6a66');
      drive(3.2, 3.0);
    } else if (style === 'semi') {
      f.blk(a, q, w, d, 0.5, 5.4, wall); f.blk(a, q, 0.2, d + 0.1, 0.5, 5.6, '#cfc6b4');
      for (const s of [-1, 1]) { const [x, z] = f.at(a + s * 2.4, q); roof(x, 5.9, z, 5.4, 2.2, rc); drive(s * 2.6, 2.0); }
    } else {
      const brick = BRICKS[(r2 * BRICKS.length) | 0];
      f.blk(a, q, w, d, 0.5, 5.8, brick);
      for (const s of [-1, 0, 1]) { const [x, z] = f.at(a + s * 3.6, q); roof(x, 6.3, z, 3.9, 1.7, s ? rc : roofs[((r1 * 7 + 1) % roofs.length) | 0]); drive(s * 3.6, 1.5); if (s < 1) f.blk(a + s * 3.6 + 1.8, q, 0.16, d + 0.1, 0.5, 6.0, '#8d6e63'); }
    }
    { const [x, z] = f.at(a, q); api.put('shadow', { p: [x - 1.3, 0.78, z - 1.3], s: [(f.alongX ? w : d) + 2.6, 1, (f.alongX ? d : w) + 2.6] }); }
    /* the back yard: the fence on the back lot line (just off the cell's centre line) and a divider on one side; maybe a tree */
    f.blk(a, 0.15, SLOT - 0.2, 0.22, 0.5, 1.0, C_FENCE); f.blk(a - SLOT / 2, (q - d / 2) / 2 + 0.1, 0.22, q - d / 2, 0.5, 1.0, C_FENCE);
    if (r1 < 0.6) { const [x, z] = f.at(a + (r2 - 0.5) * 5, (q - d / 2) / 2); tree(x, z, 1.6 + r2 * 0.7, r1); }
    { const [x0, z0] = f.at(a - w / 2, 0), [x1, z1] = f.at(a + w / 2, FRONT); later.push([Math.min(x0, x1), Math.min(z0, z1), Math.max(x0, x1), Math.max(z0, z1)]); }
    api.houseLot?.(...f.at(a,q));
    STATS.buildings++; STATS.dwellings += style === 'semi' ? 2 : style === 'townhouse' ? 3 : 1; STATS.byStyle[style]++;
    return true;
  };
  /** a sidewalk along the street on side n, from -half to +half along it; a street tree at every lot line */
  const sidewalk = (X: number, Z: number, n: [number, number], lo0: number, hi0: number) => {
    const f = rowFrame(X, Z, n), on = (a: number) => { const [x, z] = f.at(a, H); return api.occAt(x, z, 0.6, 8); };
    /* only as far as the street itself runs (a local street can stop part-way along a cell) */
    let lo = lo0, hi = hi0; const N = 8, step = (hi0 - lo0) / N;
    while (lo < hi && !on(lo + step / 2)) lo += step; while (hi > lo && !on(hi - step / 2)) hi -= step; if (hi - lo < 4) return;
    const [cx, cz] = f.at((lo + hi) / 2, E - W / 2); if (!stripOk(cx, cz, (hi - lo) / 2, f.alongX)) return;
    f.blk((lo + hi) / 2, E - W / 2, hi - lo, W, 0.12, 0.83, C_SIDEWALK); STATS.sidewalks++;
    if (rich) for (const a of [-SLOT * 1.5, -SLOT / 2, SLOT / 2, SLOT * 1.5]) if (a > lo + 1 && a < hi - 1) { const [x, z] = f.at(a, E - W - 0.9); tree(x, z, 1.25 + hash(x, z) * 0.4, hash(z, x)); }
  };

  /** A small park on the whole cell: lawn, a cross of paths, a playground (slide tower, swings, climbing dome, sandbox), benches and trees */
  const park = (X: number, Z: number, st: Record<'W' | 'E' | 'N' | 'S', boolean>) => {
    box(X, 0.1, Z, S - 4, 0.5, S - 4, C_PARK);
    box(X, 0.1, Z, S - 4, 0.56, 1.6, C_PATH); box(X, 0.1, Z, 1.6, 0.56, S - 4, C_PATH);
    const px = X + 7.5, pz = Z - 7.5; box(px, 0.1, pz, 10, 0.6, 10, '#ead9a6');
    box(px - 2.6, 0.6, pz - 2.4, 1.8, 2.6, 1.8, '#e53935'); api.put('sCone', { p: [px - 2.6, 3.2 + 0.8, pz - 2.4], s: [2.6, 1.6, 2.6], c: '#fdd835' });
    for (let k = 0; k < 3; k++) box(px - 2.6 + 1.3 + k * 1.1, 0.6, pz - 2.4, 1.1, 2.0 - k * 0.6, 0.9, '#29b6f6');
    for (const s of [-1, 1]) box(px + 2.6 + s * 2.2, 0.6, pz + 2.4, 0.3, 2.8, 0.3, '#5d4037');
    box(px + 2.6, 3.4, pz + 2.4, 4.7, 0.3, 0.3, '#5d4037'); for (const s of [-1, 1]) box(px + 2.6 + s * 1.0, 1.4, pz + 2.4, 0.7, 0.12, 0.5, '#424242');
    api.put('sDome', { p: [px - 2.4, 0.6, pz + 2.6], s: [3.2, 3.2, 3.2], c: '#ff9800' }); box(px + 2.8, 0.6, pz - 2.8, 2.6, 0.3, 2.6, '#a1887f');
    for (const [dx, dz] of [[-6, 6], [6, 6], [-6, -6]]) box(X + dx, 0.66, Z + dz + (dz > 0 ? -2.2 : 2.2), 2.4, 0.5, 0.6, '#8d6e63');
    api.put('sCyl', { p: [X - 7.5, 0.7, Z + 7.5], s: [5, 0.12, 5], c: '#4fc3f7' });
    for (const [dx, dz] of [[-12, -12], [-12, -3], [-4, -12], [12, 12], [12, 3], [4, 12], [-12, 12], [12, -12]]) tree(X + dx, Z + dz, 2.4 + hash(X + dx, Z + dz), hash(Z + dz, X + dx));
    for (const [k, n] of [['W', [-1, 0]], ['E', [1, 0]], ['N', [0, -1]], ['S', [0, 1]]] as ['W' | 'E' | 'N' | 'S', [number, number]][]) if (st[k]) sidewalk(X, Z, n, -E, E);
    later.push([X - H + 2, Z - H + 2, X + H - 2, Z + H - 2]); STATS.parks++;
  };

  /** A cul-de-sac: a stub street off the cross street on side m (-1 north, 1 south) into the cell, ending in a turning circle; seven houses around it */
  const culDeSac = (X: number, Z: number, m: number, style: HouseStyle, roofs: string[], st: Record<'W' | 'E' | 'N' | 'S', boolean>): boolean => {
    const L = (lx: number, lz: number): [number, number] => [X + lx, Z + lz * -m]; /* local frame: the cross street is at lz = -H */
    /* [x, z, which way the front faces, how far behind the house the back fence is] */
    const bulb = 3, sites: [number, number, number, number][] = [[-7.9, -9.6, PI / 2, 6.2], [7.9, -9.6, -PI / 2, 6.2], [-7.9, -1.6, PI / 2, 6.2], [7.9, -1.6, -PI / 2, 6.2]];
    for (const ang of [-0.96, 0, 0.96]) sites.push([Math.sin(ang) * 9.8, bulb + Math.cos(ang) * 9.8, ang + PI, ang ? 6.0 : 4.0]);
    if (!sites.every(([lx, lz]) => free(...L(lx, lz))) || !free(...L(0, -8)) || !free(...L(0, bulb))) return false;
    box(X, 0.1, Z, S - 4, 0.4, S - 4, (hash(X, Z) > 0.5 ? '#b9dea2' : '#c3e4ac'));
    { const [x, z] = L(0, (-E + bulb) / 2); box(x, 0.12, z, 3.4, 0.8, E + bulb, C_LANE); for (const s of [-1, 1]) { const [sx, sz] = L(s * 2.3, (-E + bulb - 5.8) / 2); box(sx, 0.12, sz, W, 0.83, E - 5.8 + bulb, C_SIDEWALK); } }
    { const [x, z] = L(0, bulb); api.put('sCyl', { p: [x, 0.52, z], s: [11.6, 0.8, 11.6], c: C_SIDEWALK }); api.put('sCyl', { p: [x, 0.54, z], s: [9.2, 0.84, 9.2], c: C_LANE }); api.put('sCyl', { p: [x, 0.6, z], s: [3, 0.9, 3], c: '#9ccf7e' }); }
    const wall = WALLS[(hash(X, Z * 3) * WALLS.length) | 0];
    for (const [lx, lz, face, back] of sites) {
      const [x, z] = L(lx, lz), r = m === 1 ? -face + PI : face, rr = r; /* world rotation of the house (its front faces the lane) */
      const h = style === 'bungalow' ? 3.4 : 5.6, rc = roofs[(hash(x * 0.3, z * 0.7) * roofs.length) | 0], dir: [number, number] = [Math.sin(rr), Math.cos(rr)];
      box(x, 0.5, z, 6.8, h, 6.2, wall, rr); roof(x, 0.5 + h, z, 7.0, 2.4, rc, rr);
      box(x + dir[0] * 4.4, 0.5, z + dir[1] * 4.4, 2.6, 0.38, 2.8, C_DRIVE, rr);
      box(x - dir[0] * back, 0.5, z - dir[1] * back, 7.0, 1.0, 0.22, C_FENCE, rr);
      api.put('shadow', { p: [x - 1.3, 0.78, z - 1.3], s: [8.8, 1, 8.8] }); later.push([x - 4, z - 4, x + 4, z + 4]);
      if (back > 5 && hash(x, z) < 0.55) tree(x - dir[0] * 8.6 + dir[1] * 2, z - dir[1] * 8.6 - dir[0] * 2, 2 + hash(z, x), hash(x * 2, z));
      api.houseLot?.(x,z);
      STATS.buildings++; STATS.dwellings++; STATS.byStyle[style === 'bungalow' ? 'bungalow' : 'twoStorey']++;
    }
    for (const [k, n] of [['W', [-1, 0]], ['E', [1, 0]], ['N', [0, -1]], ['S', [0, 1]]] as ['W' | 'E' | 'N' | 'S', [number, number]][]) if (st[k]) {
      /* the sidewalk along the cross street stops at the stub */
      if ((k === 'N' && m === -1) || (k === 'S' && m === 1)) { sidewalk(X, Z, n, st.W ? -E : -H, -2.9); sidewalk(X, Z, n, 2.9, st.E ? E : H); } else sidewalk(X, Z, n, (n[0] ? st.N : st.W) ? -E : -H, (n[0] ? st.S : st.E) ? E : H);
    }
    later.push([X - H + 2, Z - H + 2, X + H - 2, Z + H - 2]); STATS.culs++; return true;
  };

  for (let i = -19; i <= 80; i++) for (let j = -27; j <= 24; j++) {
    const u = X0 + CELL * i, v = Z0 + CELL * j; if (!isOutskirt(u, v)) continue;
    /* the suburbs and the two lake towns are built up; the country north of the 407 and at the far ends is hamlets among fields; beyond the street grid only a few */
    const wild = v < -575 || u < -900 || u > 1190, dens = inTown(u, v) ? 0.92 : wild ? 0.36 : v < -480 || u < -700 || u > 880 ? 0.66 : 0.84;
    if (hash(Math.floor(i / 3) + 31, Math.floor(j / 3) + 17) > dens || hash(i + 5, j + 9) > 0.92) continue;
    if (api.lite && (((i + j) % 3) + 3) % 3) continue;
    const X = u * K, Z = v * K, street = (dx: number, dz: number) => api.occAt(X + dx * H, Z + dz * H, 0.6, 8);
    const st = { W: street(-1, 0), E: street(1, 0), N: street(0, -1), S: street(0, 1) };
    /* no street on any side (the country grid is sparse): the cell brings its own short lane along the north side, if that strip is clear */
    if (!st.W && !st.E && !st.N && !st.S) { let ok = true; for (let q = -2; q <= 2 && ok; q++) { const lx = X + q * H * 0.48, lz = Z - H; ok = !api.occAt(lx, lz, 2.2, 1 | 4 | 16) && free(lx, lz); }
      if (!ok) continue;
      api.put('box', { p: [X, 0.485, Z - H], s: [S, 0.73, 3.9], c: C_LANE }); api.occMark(X - H, Z - H - 1.95, X + H, Z - H + 1.95, 8); st.N = true; }
    /* the tract: a few blocks share a house style and a roof palette */
    const tr = hash(Math.floor(i / 3) * 1.7 + 3, Math.floor(j / 4) * 2.3 + 11), town = inTown(u, v);
    const style: HouseStyle = tr < 0.34 ? 'twoStorey' : tr < 0.6 ? 'bungalow' : tr < (town ? 0.86 : 0.82) ? 'semi' : 'townhouse';
    const roofs = ROOF_SETS[(hash(Math.floor(i / 3) + 7, Math.floor(j / 4) + 5) * ROOF_SETS.length) | 0];
    const whole = cellFree(X, Z); STATS.cells++;
    /* every few blocks a park with a playground (not out in the country) */
    if (whole && !wild && ((i % 5) + 5) % 5 === 2 && ((j % 4) + 4) % 4 === 1) { park(X, Z, st); continue; }
    /* here and there a cul-de-sac off a cross street (the other end of the cell is the back yards of the next cell) */
    if (whole && style !== 'townhouse' && st.N !== st.S && hash(i * 3 + 1, j * 7 + 2) < 0.16 && culDeSac(X, Z, st.N ? -1 : 1, style, roofs, st)) continue;
    /* the rows: back to back, facing the streets on the two long sides; with no street on either of those, facing the cross streets instead */
    const rows: ['W' | 'E' | 'N' | 'S', [number, number]][] = st.W || st.E ? [['W', [-1, 0]], ['E', [1, 0]]] : [['N', [0, -1]], ['S', [0, 1]]];
    const built: Record<string, Built[]> = {}; let any = 0;
    if (whole) { const x0 = st.W ? -(E - W) : -H, x1 = st.E ? E - W : H, z0 = st.N ? -(E - W) : -H, z1 = st.S ? E - W : H; box(X + (x0 + x1) / 2, 0.1, Z + (z0 + z1) / 2, x1 - x0, 0.4, z1 - z0, (i + j) % 2 ? '#b9dea2' : '#c3e4ac'); }
    for (const [k, n] of rows) {
      if (!st[k]) continue; built[k] = [];
      const crossLo = n[0] ? st.N : st.W, crossHi = n[0] ? st.S : st.E, crossLoN: [number, number] = n[0] ? [0, -1] : [-1, 0], crossHiN: [number, number] = n[0] ? [0, 1] : [1, 0];
      const put1 = (a: number) => { if (house(X, Z, n, a, style, roofs)) { built[k].push({ a, style }); any++; if (!whole) { const f = rowFrame(X, Z, n); f.blk(a, (E - W) / 2, SLOT, E - W, 0.1, 0.4, '#c3e4ac'); } } };
      if (style === 'townhouse') { for (const a of [-8.2, 8.2]) put1(a); continue; }
      /* corner lots at a cross street turn to face it (they stand on that street's row, on this side of the cell) */
      const turn = (cn: [number, number]) => { const a = (n[0] || n[1]) * 8.4; if (house(X, Z, cn, a, style === 'semi' ? 'bungalow' : style, roofs)) { STATS.turned++; any++; } };
      if (crossLo) turn(crossLoN); else put1(-SLOT);
      put1(0);
      if (crossHi) turn(crossHiN); else put1(SLOT);
    }
    if (!any) continue;
    for (const [k, n] of [['W', [-1, 0]], ['E', [1, 0]], ['N', [0, -1]], ['S', [0, 1]]] as ['W' | 'E' | 'N' | 'S', [number, number]][]) if (st[k]) {
      const lo = (n[0] ? st.N : st.W) ? -E : -H, hi = (n[0] ? st.S : st.E) ? E : H; sidewalk(X, Z, n, lo, hi);
    }
  }
  for (const [x0, z0, x1, z1] of later) api.occMark(x0, z0, x1, z1, 16);
  if (typeof window !== 'undefined' && process.env.NODE_ENV !== 'production') (window as unknown as { __hood?: HoodStats }).__hood = STATS;
  return STATS.buildings;
}

// ── A landmark for every municipality ──
type Opt = { /** how far (final units) it may move to find free ground */ reach?: number; /** may stand in a ravine / in a park */ valley?: boolean; park?: boolean; /** how far from the lake it has to stay (map units) */ shore?: number;
  /** the whole model this many times larger */ size?: number; /** stands on an unbuilt lot instead of bare ground */ lot?: boolean; /** look along the shore before looking inland */ along?: boolean };
/** The scenery billboards on poles (billboards.ts, drawn by Billboards.tsx): a landmark keeps out from under and in front of their faces, a house keeps off the mast */
const underBoard = (X: number, Z: number, hx: number, hz: number) => MAP_BILLBOARDS.some(({ p }) => Math.abs(p[0] * K - X) < hx + 30 && Math.abs(p[1] * K - Z) < hz + 24);
export interface SceneryNote { name: string; /** where it stands (final coordinates), or null when no free ground was found */ at: [number, number] | null; /** how far from the wanted site */ moved: number }
let LOG: SceneryNote[] = [];
/** What cityLandmarks() built and where (for the health check and for a look in the console) */
export const sceneryLog = (): SceneryNote[] => LOG;

/** The drawing kit of one landmark: everything is relative to its centre (X, Z), in final units; the ground is at 0, paving ends at 0.6 */
/* q = the size of the whole model (every offset, width and height is multiplied by it); lift = how far above the ground it stands (a model built on a paved lot stands on the lot's slab) */
function kitAt(api: SceneryApi, X: number, Z: number, q = 1, lift = 0) {
  const box = (dx: number, dz: number, w: number, d: number, h: number, c: string, y0 = 0.6) => api.put('box', { p: [X + dx * q, lift + (y0 + h / 2) * q, Z + dz * q], s: [w * q, h * q, d * q], c });
  const cyl = (dx: number, dz: number, r: number, h: number, c: string, y0 = 0.6) => api.put('sCyl', { p: [X + dx * q, lift + (y0 + h / 2) * q, Z + dz * q], s: [r * 2 * q, h * q, r * 2 * q], c });
  const cone = (dx: number, dz: number, r: number, h: number, c: string, y0 = 0.6) => api.put('sCone', { p: [X + dx * q, lift + (y0 + h / 2) * q, Z + dz * q], s: [r * 2 * q, h * q, r * 2 * q], c });
  /** a dome rx × rz wide (half sizes) and h tall, sitting on y0 */
  const dome = (dx: number, dz: number, rx: number, h: number, rz: number, c: string, y0 = 0.6) => api.put('sDome', { p: [X + dx * q, lift + y0 * q, Z + dz * q], s: [rx * 2 * q, h * 2 * q, rz * 2 * q], c });
  /** a pyramid roof over a square w wide */
  const roof4 = (dx: number, dz: number, w: number, h: number, c: string, y0: number) => api.put('roof', { p: [X + dx * q, lift + (y0 + h / 2) * q, Z + dz * q], s: [w * 0.707 * q, h * q, w * 0.707 * q], r: PI / 4, c });
  const pad = (w: number, d: number, c = '#cfcabd') => api.put('box', { p: [X, lift + 0.35, Z], s: [w * q, 0.5, d * q], c });
  const shade = (dx: number, dz: number, w: number, d: number, h: number) => { const len = Math.min(14, h * q * 0.3); api.put('shadow', { p: [X + dx * q - len / 2, lift + 0.78, Z + dz * q - len / 2], s: [w * q + len, 1, d * q + len] }); };
  /** a low building with a flat coloured roof band */
  const low = (dx: number, dz: number, w: number, d: number, h: number, wall: string, roof: string) => { box(dx, dz, w, d, h, wall); box(dx, dz, w + 0.6, d + 0.6, 0.8, roof, 0.6 + h); shade(dx, dz, w, d, h); };
  /** a tower with windows that light up at night: key is one of CityMap's tower buckets ('g2' glass, 't2' tan, 'kb0' / 'kb1' blue glass, 'kw0' white) */
  const tower = (dx: number, dz: number, key: string, w: number, h: number, y0 = 0.6) => { api.put(key, { p: [X + dx * q, lift + (y0 + h / 2) * q, Z + dz * q], s: [w * q, h * q, w * q] }); box(dx, dz, w * 0.45, w * 0.45, 2.2, '#b7c3cc', y0 + h); shade(dx, dz, w, w, y0 + h); };
  const bush = (dx: number, dz: number, r = 2.6, c = '#3c8f47') => api.put('treeR', { p: [X + dx * q, lift + 0.6 + r * 0.9, Z + dz * q], s: [r, r, r], r: dx + dz, c });
  return { box, cyl, cone, dome, roof4, pad, low, tower, bush, shade };
}
type Kit = ReturnType<typeof kitAt>;

export function cityLandmarks(api: SceneryApi): SceneryNote[] {
  LOG = []; const used = new Set<string>();
  /* is the rectangle (X ± hx, Z ± hz) free: nothing placed on it, dry land, off the roads */
  const clear = (X: number, Z: number, hx: number, hz: number, o: Opt) => {
    if (api.keepOut(X, Z, hx, hz) || underBoard(X, Z, hx, hz)) return false;
    const nx = Math.max(1, Math.ceil(hx / 2.6)), nz = Math.max(1, Math.ceil(hz / 2.6));
    for (let a = -nx; a <= nx; a++) for (let b = -nz; b <= nz; b++) if (api.occAt(X + (a / nx) * hx, Z + (b / nz) * hz, 1.5, 1 | 4 | 8 | 16)) return false;
    for (let b = nz; b >= -nz; b--) for (let a = -nx; a <= nx; a++) { /* the south edge first: a site that reaches into the lake is thrown out on its first point */
      const u = (X + (a / nx) * hx) / K, v = (Z + (b / nz) * hz) / K;
      if (!onLand(u, v, o.shore ?? 3) || inRiverAt(u, v, 2) || api.onMain(u, v, 2) || streetGap(u, v) < 1.5 || inTerrain(u, v, 2) || (!o.valley && inValley(u, v, 0)) || (!o.park && inPark(u, v, 0))) return false;
    }
    return true;
  };
  /** Build `name` on the free ground nearest to (u, v) (map coordinates); hx, hz = half its footprint in final units */
  const site = (name: string, u: number, v: number, hx0: number, hz0: number, build: (k: Kit) => void, o: Opt = {}) => {
    const X0 = u * K, Z0 = v * K, reach = o.reach ?? 36, q = o.size ?? 1, hx = hx0 * q, hz = hz0 * q;
    if (o.lot) {
      /* inside the city every cell of the street grid carries a lot, so there is no bare ground: the model stands on the nearest lot that has nothing built on it
         (a parkette or an empty paved lot — the lot itself stays in the table, untouched), on top of its slab */
      let best: [number, number] | null = null, bd = reach;
      for (const [lx, lz] of api.flatLots) { const d = Math.hypot(lx - X0, lz - Z0); if (d < bd && !used.has(lx + ',' + lz) && !underBoard(lx, lz, hx, hz)) { bd = d; best = [lx, lz]; } }
      if (best) {
        used.add(best[0] + ',' + best[1]); build(kitAt(api, best[0], best[1], q, 1.0)); api.occMark(best[0] - hx, best[1] - hz, best[0] + hx, best[1] + hz, 1);
        LOG.push({ name, at: [Math.round(best[0]), Math.round(best[1])], moved: Math.round(bd) }); return;
      }
      /* no such lot in reach (lite mode builds every other lot, so there the ground between them is free): look for bare ground like everything else */
    }
    /* o.along: a place on the shore looks along the shore first (a step inland counts three times as far) */
    const tries: [number, number, number][] = [];
    for (let dx = -reach; dx <= reach; dx += 4) for (let dz = -reach; dz <= reach; dz += 4) { const d = Math.hypot(dx, dz * (o.along ? 3 : 1)); if (d <= reach) tries.push([d, dx, dz]); }
    tries.sort((a, b) => a[0] - b[0]);
    for (const [, dx, dz] of tries) {
      const X = X0 + dx, Z = Z0 + dz; if (!clear(X, Z, hx, hz, o)) continue;
      build(kitAt(api, X, Z, q)); api.occMark(X - hx, Z - hz, X + hx, Z + hz, 1); LOG.push({ name, at: [Math.round(X), Math.round(Z)], moved: Math.round(Math.hypot(dx, dz)) }); return;
    }
    LOG.push({ name, at: null, moved: 0 });
  };
  const rich = !api.lite; /* the small repeated details (parked cars, railings) are left out in lite mode */
  const CARS = ['#ffffff', '#263238', '#c62828', '#1e88e5', '#9e9e9e', '#43a047'];
  /** a little block of parked cars around (dx, dz) */
  const parked = (k: Kit, dx: number, dz: number, cols: number, rows: number) => { if (!rich) return; for (let c = 0; c < cols; c++) for (let r = 0; r < rows; r++) k.box(dx + (c - (cols - 1) / 2) * 2.4, dz + (r - (rows - 1) / 2) * 4.6, 1.6, 3.2, 1.1, CARS[(c * 3 + r * 5 + cols) % CARS.length]); };

  // Mississauga — Square One: the big cross-shaped mall with its skylights and four anchor stores, beside the Absolute towers; the clock tower of the Civic Centre at the corner
  site('Square One (Mississauga)', -646, 46, 26, 19, (k) => {
    k.pad(52, 38, '#c9c6bd');
    k.box(0, 0, 30, 10, 7, '#f1ede4'); k.box(0, 0, 10, 26, 7, '#f1ede4'); k.shade(0, 0, 30, 26, 7);
    k.box(0, 0, 27, 2.4, 0.8, '#9fd3e6', 7.6); k.box(0, 0, 2.4, 23, 0.8, '#9fd3e6', 7.6); k.dome(0, 0, 4, 2.6, 4, '#bfe3f2', 7.6);
    k.box(-18, 0, 8, 13, 9, '#e3d9c8'); k.box(18, 0, 8, 13, 9, '#d9e2e8'); k.box(0, -15, 13, 6, 9, '#e8d0c0'); k.box(0, 15, 13, 6, 9, '#dfe6ea');
    for (const [dx, dz] of [[-8, 5.3], [8, 5.3], [-8, -5.3], [8, -5.3]]) k.box(dx, dz, 5, 0.6, 2, '#c62828', 4.2);
    parked(k, -19, -13.5, 4, 2); parked(k, 19, 13.5, 4, 2); parked(k, -19, 13.5, 4, 2);
    k.box(21, -14, 3.6, 3.6, 21, '#e8dcc0'); k.box(21, -12, 2, 0.3, 2, '#fafafa', 17); k.roof4(21, -14, 4.6, 4, '#5f7a5c', 21.6); k.cyl(15.5, -15, 2.6, 6, '#e8dcc0');
  }, { reach: 110, size: 1.2 });
  // Vaughan — the Vaughan Metropolitan Centre: a cluster of new glass towers around the white shell of the GO station, north-east of the 400 / 407 interchange
  site('Vaughan Metropolitan Centre', -256, -438, 22, 17, (k) => {
    k.pad(44, 34);
    for (const [dx, dz, key, w, h] of [[-13, -8, 'kb0', 8.5, 62], [-2, -9, 'g2', 8, 46], [10, -8, 'kb0', 8.5, 55], [-11, 7, 'g2', 8, 40], [14, 8, 't2', 8, 44]] as [number, number, string, number, number][]) { k.box(dx, dz, w + 3, w + 3, 4, '#b9b2a4'); k.tower(dx, dz, key, w, h, 4.6); }
    k.dome(2, 7, 6, 3.4, 4.6, '#f4f6f7'); k.box(2, 11.4, 4, 0.6, 2.6, '#8fd3f4');
    k.box(2, 14.4, 18, 2.6, 0.5, '#eceff1', 4); if (rich) for (let i = 0; i < 4; i++) k.box(-6 + i * 5.4, 14.4, 0.5, 0.5, 3.4, '#9aa0a6');
  }, { reach: 130, size: 1.15 });
  // Markham — the Civic Centre: brown brick and glass under a pyramid skylight, on its lawn beside the big reflecting pond
  site('Markham Civic Centre', 300, -438, 22, 15, (k) => {
    k.pad(44, 30, '#8fd27a');
    k.cyl(9, 5, 8, 0.3, '#4db6e6'); k.box(9, 5, 1.4, 17, 0.5, '#e6dcc6', 0.9);
    k.low(-9, -6, 20, 9, 7, '#b58a6a', '#6d4c41'); k.box(-3.6, -6, 8, 10.4, 9.4, '#9fd3e6'); k.roof4(-3.6, -6, 8.4, 3.2, '#cfe9f5', 10); k.low(-15, 5, 9, 8, 5, '#b58a6a', '#6d4c41');
    k.box(-4, 2, 0.3, 0.3, 9, '#eceff1'); k.box(-3.2, 2, 1.6, 0.2, 1, '#d32f2f', 8.6);
    for (const [dx, dz] of [[-19, -12], [19, -11], [18, 12], [-3, 11]]) k.bush(dx, dz, 2.8);
  }, { reach: 80, size: 1.25 });
  // North York — Downsview: two of the old aircraft hangars on the apron of the former air base, in Downsview Park
  site('Downsview hangars (North York)', -252, -156, 10, 10.5, (k) => { /* in the north of the park: its south-east corner, beside the 401, is left for the ramp loop of the Allen Rd interchange */
    k.pad(20, 21, '#c9ccd1');
    for (const dz of [-5.2, 5.2]) { k.box(-1.4, dz, 15, 8.8, 4.8, '#e4e8ea'); k.dome(-1.4, dz, 7.5, 3.6, 4.4, '#b0bec5', 5.4); k.box(6.2, dz, 0.4, 6.8, 3.8, '#607d8b'); k.shade(-1.4, dz, 15, 8.8, 7); }
    if (rich) { k.box(8.3, 0.4, 1.1, 4.6, 1.1, '#f4f6f7', 1); k.box(8.3, 0, 5.4, 0.9, 0.3, '#f4f6f7', 1.4); k.box(8.3, 2.4, 1.1, 0.5, 2, '#c62828', 1.5); }
  }, { park: true, reach: 30 });
  // Midtown — Yonge & Eglinton: the two glass condo towers over the white podium of the Yonge Eglinton Centre
  site('Yonge–Eglinton towers (Midtown)', -40, -66, 12, 11, (k) => {
    k.pad(24, 22); k.box(0, 0, 20, 17, 6, '#e9e4da'); k.box(0, 0, 20.6, 17.6, 0.6, '#8d949b', 6.6);
    k.tower(-5, -3, 'kb0', 8.4, 70, 7.2); k.tower(5.4, 3.4, 'kb0', 7.8, 57, 7.2); k.box(6, -5.4, 6, 4.6, 10, '#eef1f3', 7.2);
  }, { lot: true, reach: 200 });
  // East York — the Evergreen Brick Works in the Don valley: the long kiln sheds, the tall brick chimney, the quarry pond
  site('Brick Works (East York)', 174, -26, 13, 10, (k) => {
    k.pad(26, 20, '#b7aea0');
    k.low(-5, -5, 14, 5, 5, '#a8553e', '#5d4037'); k.low(-5, 1.5, 14, 5, 5, '#b5654a', '#5d4037'); k.low(8, -2, 6, 12, 6, '#8d4a3a', '#3e2f2a');
    k.cyl(9.6, 7, 1.1, 21, '#8d4a3a'); k.cyl(9.6, 7, 1.25, 1.2, '#f1ede4', 17); k.cyl(-6, 7.2, 2.6, 0.3, '#4db6e6');
  }, { valley: true, reach: 40, size: 1.2 });
  // Scarborough — Scarborough Town Centre: the mall, two condo towers, and the white round Civic Centre on Albert Campbell Square
  site('Scarborough Town Centre', 440, -140, 12.2, 12.2, (k) => {
    k.pad(24.4, 24.4, '#c9c6bd');
    k.box(-2.6, 5, 17, 8, 6, '#f1ede4'); k.box(-2.6, 5, 5, 13, 6, '#f1ede4'); k.shade(-2.6, 5, 17, 13, 6); k.box(-2.6, 5, 15, 1.6, 0.7, '#9fd3e6', 6.6); k.box(-2.6, 5, 1.6, 11, 0.7, '#9fd3e6', 6.6);
    k.box(-10.2, 5, 3.2, 9.4, 7.6, '#d9e2e8'); k.box(5.2, 5, 3.2, 9.4, 7.6, '#e3d9c8');
    k.cyl(7.6, -6.4, 4, 7.4, '#f4f6f7'); k.cyl(7.6, -6.4, 2.6, 2.4, '#dfe6ea', 8); k.box(2.2, -7.6, 5, 3.4, 5.6, '#f4f6f7'); k.box(9, 0.2, 5, 2.6, 0.3, '#bfe3f2');
    k.tower(-8, -7, 'kb0', 6.6, 50); k.tower(-1.6, -9.4, 'g2', 5, 36);
  }, { lot: true, reach: 220 });
  // Pickering — the nuclear station on the lake: the row of reactor domes, the tall round vacuum building, the long turbine hall on the water side
  site('Pickering Nuclear Station', 948, 160, 24, 9, (k) => {
    k.pad(48, 18, '#c9ccd1');
    k.box(-3, 4.6, 40, 6, 7, '#e4e8ea'); k.box(-3, 4.6, 40.4, 6.4, 1, '#3f7fc2', 5.2); k.shade(-3, 4.6, 40, 6, 7);
    for (let i = 0; i < 7; i++) { const dx = -20.5 + i * 5; k.cyl(dx, -3.6, 2.1, 5.4, '#d8d4c8'); k.dome(dx, -3.6, 2.1, 2.1, 2.1, '#eceff1', 6); }
    k.cyl(18.5, -3.4, 3.4, 10.5, '#cfd8dc'); k.dome(18.5, -3.4, 3.4, 1.6, 3.4, '#eceff1', 11.1); k.cyl(22, 5, 0.5, 15, '#eceff1'); k.cyl(22, 5, 0.62, 1.4, '#e53935', 13);
  }, { shore: 1.5, reach: 110, size: 1.5, along: true });
  // Ajax — the waterfront: the lakeside pavilion in Rotary Park, a wooden lookout tower, the boardwalk
  site('Ajax waterfront lookout', 992, 156, 13, 8, (k) => {
    k.pad(26, 16, '#8fd27a'); k.box(0, 6, 24, 2.2, 0.4, '#c8a66a'); k.low(-6.5, -2, 9, 6, 4, '#f1ede4', '#3f6f9c');
    for (const [dx, dz] of [[-1.7, -1.7], [1.7, -1.7], [-1.7, 1.7], [1.7, 1.7]]) k.box(6 + dx, 0.6 + dz, 0.5, 0.5, 10.6, '#8d6e4a');
    k.box(6, 0.6, 5.4, 5.4, 0.5, '#b08a5a', 8); k.roof4(6, 0.6, 6.2, 2.4, '#c0563c', 11.2); if (rich) for (const s of [-1, 1]) { k.box(6, 0.6 + s * 2.6, 5.4, 0.2, 1, '#eceff1', 8.5); k.box(6 + s * 2.6, 0.6, 0.2, 5.4, 1, '#eceff1', 8.5); }
    k.bush(-11, -5.6, 2.4); k.bush(11, -5.6, 2.4);
  }, { shore: 1.5, reach: 90, size: 1.4, along: true });
  // Whitby — the harbour: the yacht club with its red roof, the marina slips full of white boats, the little pier light
  site('Whitby Harbour marina', 1026, 157, 15, 9, (k) => {
    k.pad(30, 18, '#d6d2c8'); k.box(3, 3.6, 22, 9.6, 0.3, '#4db6e6'); k.low(-9, -4.6, 10, 6, 5, '#f1ede4', '#c0563c');
    for (let i = 0; i < 5; i++) { k.box(-5 + i * 4.2, 3.6, 0.6, 9, 0.5, '#b08a5a', 0.8); k.box(-3 + i * 4.2, 3 + (i % 2) * 2, 2, 4.4, 1.1, '#fafafa', 0.9); if (rich) k.box(-3 + i * 4.2, 3 + (i % 2) * 2, 0.25, 0.25, 6, '#eceff1', 2); }
    k.cyl(12, -5.4, 1.2, 7, '#f5f7f8'); k.cone(12, -5.4, 1.5, 2.2, '#c62828', 7.6);
  }, { shore: 1.5, reach: 170, size: 1.4, along: true });
  // Whitby — Trafalgar Castle: the grey stone "castle" school north of the 401, two square towers with battlements, round turrets at the door
  site('Trafalgar Castle (Whitby)', 1004, -10, 14, 10, (k) => {
    k.pad(28, 20, '#8fd27a');
    k.box(0, -2, 18, 8, 10, '#b7b1a4'); k.shade(0, -2, 18, 8, 12); if (rich) for (let i = 0; i < 6; i++) { k.box(-6.4 + i * 2.56, 1.7, 1.3, 0.7, 1.3, '#b7b1a4', 10.6); k.box(-6.4 + i * 2.56, -5.7, 1.3, 0.7, 1.3, '#b7b1a4', 10.6); }
    for (const sx of [-1, 1]) { k.box(sx * 10, -2, 5, 6, 15, '#aaa497'); for (const [dx, dz] of [[-1.9, -2.4], [1.9, -2.4], [-1.9, 2.4], [1.9, 2.4]]) k.box(sx * 10 + dx, -2 + dz, 1.2, 1.2, 1.6, '#aaa497', 15.6); }
    k.box(0, 2.6, 5, 3, 12.6, '#aaa497'); for (const sx of [-1, 1]) { k.cyl(sx * 3.4, 4, 1.1, 13, '#b7b1a4'); k.cone(sx * 3.4, 4, 1.4, 3, '#6d7b84', 13.6); }
    k.bush(-11, 7, 2.6); k.bush(11, 7, 2.6);
  }, { reach: 70, size: 1.4 });
  // Oshawa — the downtown arena (home of the Generals): a grey bowl under a low white vault, a red band, the glass front on the south side
  site('Oshawa arena', 1146, 34, 15, 12, (k) => {
    k.pad(30, 24); k.box(0, -1, 24, 17, 8, '#b0b7bd'); k.box(0, -1, 24.4, 17.4, 1, '#c62828', 6.2); k.dome(0, -1, 11.4, 3.6, 7.8, '#eef1f4', 8.6); k.shade(0, -1, 24, 17, 10);
    k.box(0, 7.9, 12, 1.2, 6, '#8fd3f4'); parked(k, -10, 10.2, 3, 1); parked(k, 10, 10.2, 3, 1);
  }, { reach: 100, size: 1.3 });
  // Brampton — downtown: City Hall with its brick clock tower, the glass drum of the Rose Theatre, Garden Square between them
  site('Brampton City Hall and Rose Theatre', -742, -464, 22, 14, (k) => {
    k.pad(44, 28, '#d6d2c8');
    k.low(-11, -5, 18, 9, 8, '#b5654a', '#5d4037'); k.box(-1, -5, 4.2, 4.2, 22, '#b5654a'); k.shade(-1, -5, 4.2, 4.2, 22);
    k.box(-1, -2.8, 2.4, 0.3, 2.4, '#fafafa', 17.6); k.box(1.2, -5, 0.3, 2.4, 2.4, '#fafafa', 17.6); k.roof4(-1, -5, 5.2, 5, '#5f7a5c', 22.6);
    k.cyl(12, -3, 7, 9, '#9fd3e6'); k.cyl(12, -3, 7.4, 0.8, '#eceff1', 9.6); k.box(12, -8.6, 9, 5, 13, '#d9c7a6'); k.shade(12, -3, 14, 14, 10);
    k.box(3, 6, 15, 9, 0.3, '#8fd27a'); k.bush(-2, 6, 2.2); k.bush(8, 6, 2.2);
    if (rich) for (let i = 0; i < 5; i++) { k.box(-19 + i * 4.4, 9, 4, 6, 5 + (i % 3), ['#a8553e', '#c98d6b', '#d9c7a6', '#8d4a3a', '#b5654a'][i]); k.box(-19 + i * 4.4, 5.7, 4, 0.8, 0.4, ['#1565c0', '#2e7d32', '#c62828', '#f9a825', '#1565c0'][i], 3.6); }
  }, { reach: 80, size: 1.35 });
  // Richmond Hill — the David Dunlap Observatory: the big white telescope dome on its drum, and the stone administration building with three small domes
  site('David Dunlap Observatory (Richmond Hill)', 6, -458, 16, 12, (k) => {
    k.pad(32, 24, '#8fd27a');
    k.cyl(-6, -1, 6, 7, '#f4f6f7'); k.dome(-6, -1, 6, 6, 6, '#e8ecef', 7.6); k.box(-6, -1, 1.3, 6, 0.5, '#607d8b', 13.2); k.shade(-6, -1, 12, 12, 12);
    k.low(8, 3, 12, 7, 7, '#d6cfc0', '#8a8272'); for (const dx of [4, 8, 12]) { k.cyl(dx, 3, 1.3, 1.6, '#d6cfc0', 8.4); k.dome(dx, 3, 1.3, 1.3, 1.3, '#b8c0c8', 10); }
    k.box(1, 8, 20, 1.4, 0.3, '#e6dcc6'); for (const [dx, dz] of [[-13, 9], [13, -9], [2, -9]]) k.bush(dx, dz, 2.8);
  }, { reach: 80, size: 1.4 });

  // East York — the Prince Edward (Bloor) Viaduct: the deck itself is on the base map (CityMap.tsx); here the stone piers get their lamp standards and the
  // "Luminous Veil" — the row of thin steel rods along both parapets
  { const don = WATERWAYS.find((w) => w.name === 'Don River');
    if (don) { const at = [...don.path].sort((a, b) => Math.abs(a[1] - AVE_Z) - Math.abs(b[1] - AVE_Z))[0], len = (don.valley + 8) * K, cx = at[0] * K;
      for (const s of [-1, 1]) { const z = (AVE_Z + s * 19.6) * K;
        api.put('box', { p: [cx, 9.2, z], s: [len, 0.3, 0.3], c: '#b0bec5' });
        for (let i = 0, n = rich ? 24 : 8; i <= n; i++) api.put('box', { p: [cx - len / 2 + (len * i) / n, 5.9, z], s: [0.3, 6.6, 0.3], c: '#cfd8dc' });
        for (let i = -2; i <= 2; i++) { const x = cx + i * len * 0.22, zz = (AVE_Z + s * 21) * K; api.put('box', { p: [x, 5.4, zz], s: [2.6, 4.4, 3.2], c: '#e3dccb' }); api.put('roof', { p: [x, 8.5, zz], s: [2.4, 1.8, 2.4], r: PI / 4, c: '#8a8272' }); } }
      LOG.push({ name: 'Bloor Viaduct veil (East York)', at: [Math.round(cx), Math.round(AVE_Z * K)], moved: 0 }); } }
  return LOG;
}

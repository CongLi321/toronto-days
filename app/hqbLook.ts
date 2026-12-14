// Pacific Mall (Steeles Ave E at Kennedy Rd, Markham): where the extra street art stands, how big it is and what colour.
//  · the tiny booths along the front of the five mall wings (shelves, goods, a lit number sign over each booth) and a band above each wing's sign saying what it sells
//  · the glass atrium entrance: white pylons, a peaked glass roof, the red PACIFIC MALL letters
//  · the parking lot across the front drive: painted stalls, parked cars, light poles, a blue Parking sign
//  · shoppers standing at the wing doors with a box, a bag or a phone, and two who walk the sidewalks (one pulls a suitcase, one pushes a cart of boxes)
// Plain arithmetic: no three, no browser. HqbStreet.tsx draws exactly what this returns; hqbLayout.test.ts measures it.
// Coordinates as in the layouts: the street runs along x, z = 0 is the centre line, north-side buildings face +z. Boxes are axis-aligned: p = centre, s = size.
// Nothing here collides (like awnings and crates on other streets), so everything keeps clear of doors, standing people and lamp posts by itself.
// The file is not called hqbStreet.ts on purpose: Windows ignores case, and import './HqbStreet' would find it first.
import type { Bld, Layout } from './layouts';
import type { Hold } from './roomKit';
import { NEIGHBORS } from './neighbors';
import { seeded } from './streets/kit';

const P = Math.PI;
type V3 = [number, number, number];
/** An axis-aligned box in world coordinates: p centre, s size, c colour */
export type HBox = { p: [number, number, number]; s: [number, number, number]; c: string };
/** A sign: p centre, ry facing (0 = facing +z), w × h metres, the text, background and text colour */
export type HSign = { p: [number, number, number]; ry: number; w: number; h: number; text: string; bg: string; fg: string };
/** A shopper standing at a door: at (x, z), facing ry; hold = what is in the hands, wear / hat as for a Stand in a room */
export type Carrier = { x: number; z: number; ry: number; hold: Hold; wear?: number; hat?: string };
/** Someone walking back and forth along the line z from x0 to x1 at v m/s; off = how far into the round trip they start (0 … 2 × (x1 − x0)) */
export type Puller = { kind: 'case' | 'cart'; z: number; x0: number; x1: number; v: number; off: number };

/** A storefront: zf = the z of the front wall; f points from the front to the street (+1 for north-side buildings, −1 for south-side); door = the door's centre x (as Street.tsx draws it); ry = the facing of a sign on the front */
export const front = (b: Bld): { zf: number; f: 1 | -1; door: number; ry: number } => ({ zf: b.z + b.face * (b.d / 2), f: b.face < 0 ? -1 : 1, door: b.x + 0.3 * b.w, ry: b.face < 0 ? P : 0 });

/** The band above each wing's main sign: what the booths in that wing sell */
export const SUB_SIGNS: Record<string, string> = {
  'Used Phones': 'Buyback · Repair · Unlocking', 'Phone Cases': 'Cases · Chargers · Earbuds', 'PC & Gaming': 'PCs · Consoles · Games',
  'Toys & Gifts': 'Figures · Plush · Ginseng', 'RC & Drones': 'Drones · RC Cars · Parts',
};

/** The mall wings named by L.bays */
const baysOf = (L: Layout): Bld[] => (L.bays ?? []).map((i) => L.blds[i]).filter((b): b is Bld => !!b && b.face !== 0);
const signColor = (b: Bld) => b.signColor || '#c62828';
/** The glass atrium: the mall's main entrance (the building of the place `market`) */
export const atriumOf = (L: Layout): Bld | undefined => (L.bays?.length ? L.blds.find((b) => b.place === 'market' && b.face !== 0) : undefined);

/* A booth is 3 m wide; a booth whose centre is within 3.2 m of the door centre is left out (half a booth 1.5 + 1.6 clear beside the door + 0.1), so the doorway stays open */
const BAY = 3, BAY_DOOR = 3.2;
const LIGHTS = ['#e8f4ff', '#fff3d6', '#e3ffe9', '#ffe3ef', '#e8e3ff'];
const BAY_GOODS = ['#22252b', '#f4f4f1', '#1e88e5', '#fdd835', '#e53935', '#43a047', '#8e24aa', '#00bfa5'];
/** The two shelves on the lit back wall (underside heights), and the lit sign over each booth: size, height, how far out from the front wall (2 cm in front of the lit wall) */
export const BAY_SHELVES = [1.4, 1.9], BAY_SIGN = { w: 1.3, h: 0.32, y: 2.42, out: 0.26 };
/** What the booths of each wing sell (the words after the booth number). Typical Pacific Mall trades; no brand names */
export const BAY_TRADES: Record<string, string[]> = {
  'Used Phones': ['Buyback', 'Repair', 'Screen Fix', 'Unlocking', 'Used Phones', 'SIM Cards', 'Batteries', 'Trade-Ins', 'Tablets'],
  'Phone Cases': ['Phone Cases', 'Power Banks', 'Cables', 'Screen Guards', 'Earbuds', 'Chargers', 'Stands', 'Watch Bands', 'Pop Grips'],
  'PC & Gaming': ['PC Builds', 'GPUs', 'Keyboards', 'Consoles', 'Games', 'Monitors'],
  'Toys & Gifts': ['Anime Figures', 'Plush Toys', 'Tea Leaves', 'Ginseng & Herbs', 'Trading Cards', 'Blind Boxes'],
  'RC & Drones': ['Drones', 'RC Cars', 'Props', 'Batteries', 'Camera Gear'],
};
/** Which booths a wing has: the centre x of each, left to right (the index is the booth's number within the wing) */
function bayCells(b: Bld): number[] {
  const { door } = front(b), k0 = Math.floor((b.w - 0.4) / BAY), out: number[] = [];
  for (let k = 0; k < k0; k++) { const cx = b.x + (k - (k0 - 1) / 2) * BAY; if (Math.abs(cx - door) >= BAY_DOOR) out.push(cx); }
  return out;
}
/**
 * The booths along the mall front: each wing gets a row of 3 m booths, centred. One booth = a lit back wall, two shelves in front of it (five items each),
 * two side partitions, a white counter with a lit edge (three boxes at the back, four small flat items in front), and the roll-shutter housing overhead;
 * the number and the trade are on the lit sign from baySigns.
 * Everything sits 0.2–0.88 m out from the front wall and below 2.9 m: under the canopy (3.16 m up), in the strip the mall is set back from the sidewalk.
 * Street.tsx's pale window pane is 0.12 m out, so staying a little further out keeps two faces from flickering.
 * solid takes light, lit glows (the same by day and by night: after dark the mall front is one band of light); n = how many booths.
 */
export function bayBoxes(L: Layout): { solid: HBox[]; lit: HBox[]; n: number } {
  const solid: HBox[] = [], lit: HBox[] = []; let n = 0;
  for (const b of baysOf(L)) {
    const { zf, f } = front(b), main = signColor(b), goods = [main, ...BAY_GOODS];
    for (const cx of bayCells(b)) {
      /* u along the front, out from the front towards the street; sizes are [along, up, out], which is world [x, y, z] because fronts run along x */
      const at = (u: number, y: number, out: number, s: V3, c: string): HBox => ({ p: [cx + u, y, zf + f * out], s, c });
      lit.push(at(0, 1.55, 0.22, [2.7, 2.3, 0.04], LIGHTS[n % LIGHTS.length]), at(0, 0.97, 0.6, [2.5, 0.04, 0.46], '#dbeeff'));
      solid.push(at(-1.47, 1.35, 0.55, [0.06, 2.7, 0.66], '#cfd3d8'), at(1.47, 1.35, 0.55, [0.06, 2.7, 0.66], '#cfd3d8'), at(0, 0.475, 0.6, [2.6, 0.95, 0.5], '#e3e7ec'));
      /* two shelves in front of the lit wall, five items standing on each (tall and short in turn), colours starting from the wing's own */
      BAY_SHELVES.forEach((y, s) => { solid.push(at(0, y + 0.015, 0.36, [2.5, 0.03, 0.22], '#9aa0a8'));
        for (let j = 0; j < 5; j++) { const h = (j + s) % 2 ? 0.24 : 0.18; solid.push(at(-1.0 + j * 0.5, y + 0.03 + h / 2, 0.36, [0.3, h, 0.16], goods[(n + j * 3 + s) % goods.length])); } });
      /* on the counter: three boxes at the back, four small flat items in front (phones, cases, power banks) */
      [-0.8, 0, 0.8].forEach((u, j) => solid.push(at(u, 0.99 + 0.1, 0.5, [0.34, 0.2, 0.18], goods[(n + j) % goods.length])));
      [-0.9, -0.3, 0.3, 0.9].forEach((u, j) => solid.push(at(u, 0.99 + 0.015, 0.72, [0.22, 0.03, 0.13], goods[(n + j + 2) % goods.length])));
      solid.push(at(0, 2.8, 0.32, [2.8, 0.2, 0.24], '#9aa0a8'));
      n++;
    }
  }
  return { solid, lit, n };
}

/**
 * The lit sign over each booth: the booth number (wing + booth, e.g. "103") and the trade (e.g. "Screen Fix"), white on the wing's colour.
 * 2 cm in front of the lit wall, above the goods on the top shelf; HqbStreet packs them into one texture and one draw call.
 */
export function baySigns(L: Layout): HSign[] {
  return baysOf(L).flatMap((b, bi): HSign[] => {
    const { zf, f, ry } = front(b), trades = b.sign && Object.hasOwn(BAY_TRADES, b.sign) ? BAY_TRADES[b.sign] : ['Electronics'];
    return bayCells(b).map((cx, k): HSign => ({ p: [cx, BAY_SIGN.y, zf + f * BAY_SIGN.out], ry, w: BAY_SIGN.w, h: BAY_SIGN.h, text: `${bi + 1}${String(k + 1).padStart(2, '0')} ${trades[k % trades.length]}`, bg: signColor(b), fg: '#ffffff' }));
  });
}

/** The band above each wing's main sign (which is 3.58–4.93 m up): 5.4–6.1 m, on the same face, white on the wing's colour. Width by text length, never wider than the wing − 2 */
export function subSigns(L: Layout): HSign[] {
  return baysOf(L).flatMap((b): HSign[] => {
    if (!b.sign || !Object.hasOwn(SUB_SIGNS, b.sign)) return [];
    const text = SUB_SIGNS[b.sign], { zf, f, ry } = front(b);
    return [{ p: [b.x, 5.75, zf + f * 0.2], ry, w: Math.min(b.w - 2, [...text].length * 0.62 + 1), h: 0.7, text, bg: signColor(b), fg: '#ffffff' }];
  });
}

/** The big letters over the atrium doors, and the mall's colours */
export const MALL_SIGN = { text: 'PACIFIC MALL', w: 13, h: 2.1, y: 9.4, red: '#c8102e' };
/**
 * What makes the row of wings read as one mall: a tiled strip under the canopy along the whole front, a red band along the top of every wing,
 * and the atrium entrance: two white pylons, a white board carrying the red PACIFIC MALL letters, a peaked glass roof in three steps.
 */
export function mallArt(L: Layout): { solid: HBox[]; signs: HSign[] } {
  const solid: HBox[] = [], signs: HSign[] = [], a = atriumOf(L);
  for (const b of [...baysOf(L), ...(a ? [a] : [])]) {
    const { zf, f } = front(b), back = Math.abs(zf) - L.half; /* how far the front stands back from the sidewalk */
    if (back > 0.05) solid.push({ p: [b.x, 0.03, zf + (f * back) / 2], s: [b.w, 0.03, back], c: '#d8d0bf' });
    if (b !== a) solid.push({ p: [b.x, b.h - 0.5, zf + f * 0.06], s: [b.w, 0.6, 0.1], c: MALL_SIGN.red });
  }
  if (a) {
    const { zf, f, ry } = front(a);
    for (const s of [-1, 1]) solid.push({ p: [a.x + s * (a.w / 2 - 0.5), (a.h + 2) / 2, zf + f * 0.3], s: [1, a.h + 2, 0.6], c: '#f4f1e8' });
    solid.push({ p: [a.x, MALL_SIGN.y, zf + f * 0.3], s: [a.w - 2, MALL_SIGN.h + 0.9, 0.3], c: '#f4f1e8' });
    signs.push({ p: [a.x, MALL_SIGN.y, zf + f * 0.47], ry, w: MALL_SIGN.w, h: MALL_SIGN.h, text: MALL_SIGN.text, bg: '#f4f1e8', fg: MALL_SIGN.red });
    [[a.w - 2, 0], [a.w - 7, 1], [a.w - 12, 2]].forEach(([w, k]) => solid.push({ p: [a.x, a.h + 0.9 + k * 1.8, a.z], s: [w, 1.8, a.d - 1 - k * 2], c: ['#8fd0c8', '#a3dbd3', '#b8e6df'][k] }));
  }
  return { solid, signs };
}

/* the parking lot: a car is 4.3 m long and parks nose-in; rows of stalls 2.8 m wide, rows back to back with a 6.6 m aisle between pairs */
const SLOT = 2.8, CAR_LEN = 4.3;
const CAR_PAINT = ['#f4f4f1', '#22252b', '#9aa0a8', '#c62828', '#1e4f8f', '#5f6368', '#e8e2d0', '#2e5d46', '#b9bec4', '#7a1f1f'];
/** The z of each row of stalls in the lot, front (street side) to back */
export const lotRows = (L: Layout): number[] => { if (!L.lot) return []; const [, , z0, z1] = L.lot, out: number[] = []; for (let z = z0 + 3.2, k = 0; z + CAR_LEN / 2 <= z1; z += k % 2 ? 4.8 : 11, k++) out.push(z); return out; };
/**
 * The parking lot beside the street (L.lot): a darker asphalt slab, white stall lines, cars in about three stalls out of four (sedans and taller vans, colours and gaps
 * from a fixed seed so the lot looks the same every time), two light poles and a blue Parking sign at the entrance. n = how many cars.
 */
export function parkingLot(L: Layout): { solid: HBox[]; lit: HBox[]; signs: HSign[]; n: number } {
  const solid: HBox[] = [], lit: HBox[] = [], signs: HSign[] = []; if (!L.lot) return { solid, lit, signs, n: 0 };
  const [x0, x1, z0, z1] = L.lot, rnd = seeded(407); let n = 0;
  solid.push({ p: [(x0 + x1) / 2, 0.015, (z0 + z1) / 2], s: [x1 - x0, 0.03, z1 - z0], c: '#55545b' });
  const cols = Math.floor((x1 - x0 - 0.4) / SLOT), xa = (x0 + x1) / 2 - (cols * SLOT) / 2;
  lotRows(L).forEach((z, r) => {
    for (let k = 0; k <= cols; k++) solid.push({ p: [xa + k * SLOT, 0.04, z], s: [0.1, 0.02, CAR_LEN + 0.3], c: '#e8e6df' });
    for (let k = 0; k < cols; k++) {
      const paint = CAR_PAINT[Math.floor(rnd() * CAR_PAINT.length)], van = rnd() < 0.3, nose = r % 2 ? 1 : -1; if (rnd() > 0.76) continue;
      const cx = xa + (k + 0.5) * SLOT, bh = van ? 0.85 : 0.62, ch = van ? 0.62 : 0.5;
      /* tyres showing under the sills, the painted body, the glass of the cabin, and the painted roof on top */
      const cz = z - nose * (van ? 0.3 : 0.25), cl = van ? 2.9 : 2.2;
      solid.push({ p: [cx, 0.21, z], s: [1.84, 0.3, CAR_LEN - 0.9], c: '#1c1d21' }, { p: [cx, 0.3 + bh / 2, z], s: [1.8, bh, CAR_LEN], c: paint },
        { p: [cx, 0.3 + bh + ch / 2, cz], s: [1.62, ch, cl], c: '#5b6b7c' }, { p: [cx, 0.3 + bh + ch + 0.04, cz], s: [1.66, 0.08, cl - 0.3], c: paint });
      n++;
    }
  });
  for (const px of [x0 + (x1 - x0) * 0.28, x0 + (x1 - x0) * 0.72]) {
    const pz = z0 + (z1 - z0) * 0.5 + 0.9;
    solid.push({ p: [px, 4.5, pz], s: [0.2, 9, 0.2], c: '#8d9399' }, { p: [px, 9.05, pz], s: [2.2, 0.14, 0.5], c: '#6b7178' });
    lit.push({ p: [px - 0.8, 8.95, pz], s: [0.5, 0.08, 0.36], c: '#fff3d0' }, { p: [px + 0.8, 8.95, pz], s: [0.5, 0.08, 0.36], c: '#fff3d0' });
  }
  /* the blue Parking sign on two posts at the west corner of the entrance, facing the street */
  const sx = x0 + 2, sz = z0 + 0.6, f = z0 > 0 ? -1 : 1;
  for (const s of [-1, 1]) solid.push({ p: [sx + s * 1.1, 1.5, sz], s: [0.12, 3, 0.12], c: '#8d9399' });
  solid.push({ p: [sx, 3.1, sz], s: [2.6, 1.1, 0.1], c: '#123a73' });
  signs.push({ p: [sx, 3.1, sz + f * 0.06], ry: f < 0 ? P : 0, w: 2.4, h: 0.9, text: 'P  Free Parking', bg: '#1b4f9c', fg: '#ffffff' });
  return { solid, lit, signs, n };
}

const HOLDS = ['box', 'bag', 'phone'] as const;
/** How far from the mall front a shopper at a door stands: on the curb side of the sidewalk, out of the way of the two who walk along it */
export const CARRY_OUT = 3.2;
/**
 * One shopper at the door of each wing: 1.6 m left of the door, CARRY_OUT from the front, facing the mall. If that spot is within 1 m of a standing person,
 * 2 m of a stall, 1 m of a lamp post, 2 m of the job board, or outside the walkable area, try right of the door; if neither works the wing gets nobody.
 * Box, bag and phone take turns; whoever carries the box wears dark clothes and a cap (a courier). Lite mode keeps the first half.
 */
export function carriers(L: Layout, lite: boolean): Carrier[] {
  const [bx0, bx1, bz0, bz1] = L.bounds;
  const clear = (x: number, z: number) => x >= bx0 && x <= bx1 && z >= bz0 && z <= bz1 && L.people.every(([px, pz]) => Math.hypot(px - x, pz - z) >= 1.0) && L.stalls.every(([sx, sz]) => Math.hypot(sx - x, sz - z) >= 2.0)
    && L.lamps.every(([lx, lz]) => Math.hypot(lx - x, lz - z) >= 1.0) && (!L.board || Math.hypot(L.board[0] - x, L.board[1] - z) >= 2.0);
  const out: Carrier[] = [];
  for (const b of baysOf(L)) {
    const { zf, f, door } = front(b), z = zf + f * CARRY_OUT, x = [door - 1.6, door + 1.6].find((cx) => clear(cx, z)); if (x === undefined) continue;
    const hold = HOLDS[out.length % HOLDS.length], ry = f > 0 ? P : 0; /* the person model faces +z: north-side wings are towards −z, so turn half way round to face them */
    out.push(hold === 'box' ? { x, z, ry, hold, wear: 7, hat: 'cap:#37474f' } : { x, z, ry, hold });
  }
  return lite ? out.slice(0, Math.floor(out.length / 2)) : out;
}

/* how much room a walker and their gear take: 0.3 m each side; the cart sticks out 1.2 m in front, the suitcase 0.6 m behind — 1.2 both ways, since they walk back and forth */
const GEAR_SIDE = 0.3, GEAR_LONG = 1.2;
/** The walkers keep to the sidewalks: the line they want is 1.5 m from the storefronts, and they may shift between 1.2 and 1.9 m; a run shorter than 20 m is not worth walking */
export const WALK_IN = 1.5, WALK_BAND: [number, number] = [1.2, 1.9], MIN_RUN = 20;
/** Things that do not move: [x, z, radius], radii as in residentLanes.ts obstaclesOf (standing people 0.4, lamp posts 0.3 …), plus the cars parked at the curb */
const fixedOf = (L: Layout): [number, number, number][] => [
  ...L.people.map(([x, z]): [number, number, number] => [x, z, 0.4]), ...L.stalls.map(([x, z]): [number, number, number] => [x, z, 1.25]),
  ...L.trees.map(([x, z, sc]): [number, number, number] => [x, z, 0.3 + sc * 0.12]), ...L.lamps.map(([x, z]): [number, number, number] => [x, z, 0.3]),
  ...L.scooters.map(([x, z]): [number, number, number] => [x, z, 0.7]), ...(L.board ? [[L.board[0], L.board[1], 1.7] as [number, number, number]] : []),
  ...Object.values(L.placeAt || {}).map(([x, z]): [number, number, number] => [x, z, 0.9]),
  /* the named neighbours of this street stand on the sidewalk too (same spots as Street.tsx and residentLanes.ts give them) */
  ...Object.values(NEIGHBORS).filter((n) => n.where === 'hqb').map((_, k): [number, number, number] => [L.bounds[0] + (L.bounds[1] - L.bounds[0]) * (0.3 + k * 0.28), (k % 2 ? 1 : -1) * (L.half - 1.6), 0.45]),
  /* the cars Street.tsx parks at the curb of a street with a roadway: they stand half on the sidewalk */
  ...(L.road ? [-48, -22, 6, 34, 58].map((x, i): [number, number, number] => [x, (i % 2 ? -1 : 1) * (L.half - 2.3), 2.3]) : []),
];
/** The longest stretch of the line z between a and b on which nothing fixed touches the walker or their gear */
function freeRun(fixed: [number, number, number][], z: number, a: number, b: number): [number, number] {
  const cuts = fixed.filter(([, oz, r]) => Math.abs(oz - z) < r + GEAR_SIDE).map(([ox, , r]): [number, number] => [ox - r - GEAR_LONG, ox + r + GEAR_LONG]).sort((p, q) => p[0] - q[0]);
  let from = a, best: [number, number] = [a, a];
  for (const [c0, c1] of [...cuts, [b, Infinity] as [number, number]]) { const to = Math.min(c0, b); if (to - from > best[1] - best[0]) best = [from, to]; from = Math.max(from, c1); if (from >= b) break; }
  return best;
}
/**
 * The two who walk the sidewalks back and forth: one pulls a suitcase (a shopper stocking up; the south sidewalk, z positive), one pushes a cart of boxes
 * (a booth helper; the north sidewalk, along the mall). Lite mode keeps only the suitcase.
 * Each tries the line WALK_IN from the storefronts first, then shifts a decimetre at a time within WALK_BAND, and takes the longest stretch nothing stands in
 * (ties go to the line nearest WALK_IN). A stretch shorter than MIN_RUN means that walker does not appear.
 */
export function pullers(L: Layout, lite: boolean): Puller[] {
  if (!L.bays?.length) return []; /* only the street with mall wings (Pacific Mall) has these two */
  const a = L.bounds[0] + 4, b = L.bounds[1] - 4, fixed = fixedOf(L), want = L.half - WALK_IN, tries: number[] = [];
  for (let d = 0; d <= 8; d++) for (const m of [want - d / 10, want + d / 10]) { const v = Math.round(m * 10) / 10; if (v >= L.half - WALK_BAND[1] - 1e-9 && v <= L.half - WALK_BAND[0] + 1e-9 && !tries.includes(v)) tries.push(v); }
  const lane = (side: 1 | -1) => {
    let best = { z: side * want, x0: a, x1: a };
    for (const m of tries) { const z = side * m, [x0, x1] = freeRun(fixed, z, a, b); if (x1 - x0 > best.x1 - best.x0 + 0.05) best = { z, x0, x1 }; }
    /* round the ends inwards to the centimetre, so rounding never sends a walker into the blocked part */
    return { z: best.z, x0: Math.ceil(best.x0 * 100) / 100, x1: Math.floor(best.x1 * 100) / 100 };
  };
  const c = lane(1), k = lane(-1);
  /* the cart starts 65 % into its way back: the two do not both appear at an end at the same moment */
  const all: Puller[] = [{ kind: 'case', ...c, v: 1.0, off: 0 }, { kind: 'cart', ...k, v: 0.85, off: Math.round((k.x1 - k.x0) * 130) / 100 }];
  return all.filter((w) => (!lite || w.kind === 'case') && w.x1 - w.x0 >= MIN_RUN);
}

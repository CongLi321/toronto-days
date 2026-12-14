// What stands round every place you can enter (2026-11-28). The owner's rule, learned from the reference video: a place is a lit pad in the middle of the city —
// you can only walk on the pad, but the scene has no ending: paving round it, the street, parked cars, lamp posts and trees, and block after block of buildings
// (dimmer and bluer than the place itself, so the light stays on the pad) running out until they fade into the haze.
// Pure data like the other files in rooms/: parts for RoomPlan.beyond. A room that brings its own beyond (the CN Tower deck) does not get this.
//
// 2026-11-29, the owner's second rule: NOTHING MAY PASS THROUGH ANYTHING ELSE ("fewer props are fine, clipping is not").
// Everything here is built as whole objects (a building with its lit floors, a car, a table with its umbrella and its two people) and put down through `settle`:
// an object is only kept when its boxes are clear of everything already kept and of the `keep` parts the caller hands in (the real-place backdrop, the billboards).
// Earlier objects win, so the order below is the priority: lamps, the furniture of the pad, trees, cars, buildings, and people last. settings.test.ts checks the result.
import { bx, cy, sp, type Part } from '../roomKit';

const hsh = (a: number, b: number) => { const q = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return q - Math.floor(q); };
/** A colour moved towards the evening blue and darkened: what is not the place itself stays in the background */
export function dim(hex: string, k = 0.62): string {
  const n = parseInt(hex.slice(1), 16), mix = (c: number, to: number) => Math.round((c * 0.72 + to * 0.28) * k);
  const r = mix((n >> 16) & 255, 70), g = mix((n >> 8) & 255, 90), b = mix(n & 255, 140);
  return '#' + [r, g, b].map((v) => Math.max(0, Math.min(255, v)).toString(16).padStart(2, '0')).join('');
}
const WALLS = ['#d8cdb8', '#b5654a', '#c9a27c', '#8ea2b2', '#bfb6a6', '#9c5a48', '#a9b7c2', '#e3d9c8', '#6f8796', '#cfc4b0'];
const CARS = ['#c62828', '#f4f4f1', '#1565c0', '#22252b', '#8a9099', '#fdd835'];

// ── nothing passes through anything ──
/** The box a part fills: [x0, y0, z0, x1, y1, z1]. A box turned about the vertical gets the box round its turned footprint; a tilted part (rx / rz) gets a box big enough for any tilt */
export function boxOf(p: Part): [number, number, number, number, number, number] {
  const [x, y, z] = p.p;
  /* half extents before turning: a ball's radii, a cylinder's radius and half height, half a box's sides */
  let ex = Math.abs(p.s[0]), ey = Math.abs(p.s[1]), ez = Math.abs(p.s[2]);
  if (p.g === 'cyl') ey /= 2; else if (p.g === 'box') { ex /= 2; ey /= 2; ez /= 2; }
  /* turn it the way it is drawn (the tilt about z, then about x, then the turn about the vertical): each turn mixes two of the three extents.
     Exact for quarter turns (a cylinder lying on its side), a little generous in between: never too small */
  const mix = (a: number, u: number, v: number): [number, number] => { const c = Math.abs(Math.cos(a)), s = Math.abs(Math.sin(a)); return [c * u + s * v, s * u + c * v]; };
  if (p.rz) [ex, ey] = mix(p.rz, ex, ey);
  if (p.rx) [ey, ez] = mix(p.rx, ey, ez);
  if (p.ry) [ex, ez] = mix(p.ry, ex, ez);
  return [x - ex, y - ey, z - ez, x + ex, y + ey, z + ez];
}
type Box = ReturnType<typeof boxOf>;
/** Do two boxes share any space? Touching does not count (a car's wheels on the road, a cup on a table) */
export const hits = (a: Box, b: Box, gap = 0): boolean => a[0] < b[3] + gap && a[3] > b[0] - gap && a[1] < b[4] && a[4] > b[1] && a[2] < b[5] + gap && a[5] > b[2] - gap;
/** How far apart two objects have to stand (m): close enough for a street, never touching */
export const GAP = 0.12;
/**
 * Put objects down one after another; an object stays only when none of its boxes meets a box of an object already down, or of `keep`.
 * Returns the parts of the ones that stayed, each tagged with its object's number (Part.o), so a later pass (clearOf) can take a whole object away again.
 */
export function settle(objects: Part[][], keep: Part[] = []): Part[] {
  const taken: Box[] = keep.map(boxOf), out: Part[] = []; let id = 0;
  for (const parts of objects) {
    if (!parts.length) continue; const boxes = parts.map(boxOf);
    if (boxes.some((b) => taken.some((t) => hits(b, t, GAP)))) continue;
    id++; for (const p of parts) out.push({ ...p, o: id }); taken.push(...boxes);
  }
  return out;
}
/** Take away every object (all the parts with the same Part.o) that meets one of `keep`; parts without a number (the ground, the pad) always stay */
export function clearOf(parts: Part[], keep: Part[]): Part[] {
  if (!keep.length) return parts;
  const kb = keep.map(boxOf), gone = new Set<number>();
  for (const p of parts) if (p.o && !gone.has(p.o) && kb.some((k) => hits(boxOf(p), k, GAP))) gone.add(p.o);
  return gone.size ? parts.filter((p) => !p.o || !gone.has(p.o)) : parts;
}

export interface AroundOpts { apron?: boolean; /** the back half is open water (waterfront scenes): no buildings behind the place */ water?: boolean; /** a number that makes this place's surroundings its own */ seed?: number;
  /** the kind of room (venues.ts RoomKind): what goes on on the pad outside follows it — patio tables outside an eatery, a delivery truck outside a plant */ kind?: string;
  /** things the caller will draw in the same space (a landmark next door, a slope behind): nothing here is put where they are */ keep?: Part[] }
/** How far the surroundings fade: [where the haze starts, where everything is gone] */
export const AROUND_FOG: [number, number] = [48, 175];
/** How far the pad reaches beyond the floor, how wide the street round it is */
export const PAD = 6, ROAD = 9;

/** Everything round a place whose floor is w by d */
export function cityAround(w: number, d: number, o: AroundOpts = {}): Part[] {
  const ground: Part[] = [], objs: Part[][] = [], seed = o.seed || 0, hx = w / 2 + PAD, hz = d / 2 + PAD, R = 2.4, TOP = -0.03;
  /* the pad: paving round the place, with rounded corners; the ground of the city: asphalt (or the lake behind a waterfront place). These are the ground: they are never taken away */
  const pave = '#a9a399';
  ground.push(bx(0, TOP - 0.2, 0, hx * 2, 0.2, (hz - R) * 2, pave), bx(0, TOP - 0.2, 0, (hx - R) * 2, 0.2, hz * 2, pave));
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) ground.push(cy(sx * (hx - R), TOP - 0.2, sz * (hz - R), R, 0.2, pave));
  ground.push(bx(0, -0.6, 0, 520, 0.3, 520, dim('#5a5f6a', 0.7)));
  if (o.water) ground.push(bx(0, -0.45, -(hz + 132), 520, 0.2, 260, '#2c6f93'));
  /* 1. lamp posts at the corners of the pad (their bulbs glow) */
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) { const x = sx * (hx - 0.9), z = sz * (hz - 0.9); objs.push([cy(x, TOP, z, 0.07, 4.6, '#3a3d45'), bx(x - sx * 0.35, 4.5, z, 0.8, 0.08, 0.1, '#3a3d45'), sp(x - sx * 0.7, 4.42, z, 0.16, '#ffe9b8', { glow: true })]); }
  /* 2. what this kind of place puts outside (not the people yet) */
  const life = padLife(w, d, o.kind || '', seed); objs.push(...life.things);
  /* 3. trees along the front edge of the pad */
  for (let k = 0; k < 5; k++) { const x = -hx + 2.5 + ((hx * 2 - 5) * k) / 4 + (hsh(k, seed) - 0.5) * 1.2, z = hz - 1.4, s = 0.85 + hsh(k + 9, seed) * 0.5; if (Math.abs(x) < 1.6) continue; objs.push([cy(x, TOP, z, 0.12 * s, 1.5 * s, '#6d4c41'), sp(x, 2.5 * s, z, 1.15 * s, dim('#3f9a45', 0.85)), sp(x + 0.4 * s, 3.1 * s, z - 0.2, 0.75 * s, dim('#4caf50', 0.85))]); }
  /* 4. the street all the way round, with parked cars (their wheels are on the road, which lies lower than the pad) */
  const rx = hx + ROAD / 2, rz = hz + ROAD / 2;
  for (let k = 0; k < 9; k++) {
    const side = k % 4, u = hsh(k, seed + 3), c = dim(CARS[Math.floor(hsh(k, seed + 5) * CARS.length)], 0.8), along = (u - 0.5) * 2 * ((side < 2 ? hx : hz) - 3);
    const [x, z, ry] = side === 0 ? [along, rz - 2.6, Math.PI / 2] : side === 1 ? [along, -(rz - 2.6), Math.PI / 2] : side === 2 ? [rx - 2.6, along, 0] : [-(rx - 2.6), along, 0];
    if ((o.water || o.apron) && side === 1) continue;
    objs.push([{ g: 'box', p: [x, 0.0, z], s: [1.75, 0.6, 4.1], c, ry }, { g: 'box', p: [x, 0.51, z], s: [1.55, 0.42, 2.1], c: '#1c2530', ry }]);
  }
  /* 5. the blocks: buildings start right across the street and run out block after block, a few lit floors on the taller ones (part of the building: they go with it);
        nothing on the pad or the street round it, nothing on the water. Each lot is a cell of a grid; one building per lot, set back from its neighbours */
  const LOT = 13, N = 12, clearX = hx + ROAD, clearZ = hz + ROAD;
  for (let i = -N; i <= N; i++) for (let j = -N; j <= N; j++) {
    const u = hsh(i * 7 + seed, j * 5), v = hsh(i * 3, j * 11 + seed), bw = 7 + u * 4.5, bd = 7 + v * 4.5;
    if (((i % 4) + 4) % 4 === 2 || ((j % 4) + 4) % 4 === 2) continue; /* every fourth line of the grid is a cross street */
    const x = i * LOT + (u - 0.5) * 1.5, z = j * LOT + (v - 0.5) * 1.5;
    if (Math.abs(x) - bw / 2 < clearX + 0.5 && Math.abs(z) - bd / 2 < clearZ + 0.5) continue; /* the place and its street */
    if ((o.water || o.apron) && z < -(hz + 2)) continue;
    if (Math.hypot(x, z) > 165) continue;
    if (hsh(i + 31, j + seed) < 0.05) { objs.push([bx(x, -0.44, z, 10, 0.3, 10, dim('#5f9a5a', 0.85)), sp(x + 1.5, 2.2, z - 1, 2.0, dim('#3f9a45', 0.85)), sp(x - 2, 1.8, z + 2, 1.6, dim('#4caf50', 0.85))]); continue; }
    // From any side of the overview orbit, the nearest blocks must sit below
    // the sightline to the venue. Distant blocks still make the full skyline.
    const distanceFromFloor = Math.hypot(Math.max(0, Math.abs(x) - bw / 2 - w / 2), Math.max(0, Math.abs(z) - bd / 2 - d / 2));
    const skylineHeight = 5 + Math.pow(hsh(i * 13 + seed, j * 17), 2.2) * 30;
    const h = Math.min(skylineHeight, 1.8 + distanceFromFloor * .28), c = dim(WALLS[Math.floor(hsh(i * 17, j * 19 + seed) * WALLS.length)], 0.8), b: Part[] = [bx(x, -0.44, z, bw, h, bd, c)];
    /* lit floors: warm at night, pale glass by day (RoomBeyond.tsx reads '@lit:') */
    if (h > 8 && hsh(i, j * 23 + seed) < 0.75) { for (let f = 1; f * 3.3 < h - 1.5; f += 1 + Math.floor(hsh(f, i + j) * 2)) b.push(bx(x, f * 3.3, z, bw + 0.1, 0.9, bd + 0.1, '@lit:' + dim('#b9d3e4', 0.95), { glow: true })); }
    else b.push(bx(x, h - 0.44, z, bw * 0.5, 0.8, bd * 0.5, dim('#6b7078', 0.8)), bx(x, 1.2, z + bd / 2 + 0.03, bw * 0.7, 1.6, 0.06, '@lit:' + dim('#cfe3ef', 0.95), { glow: true }));
    objs.push(b);
  }
  /* 6. people last: they only stand where nothing else is */
  objs.push(...life.people);
  /* the floor of the place itself is `keep` too: nothing of the surroundings may reach onto it */
  const floor: Part = { g: 'box', p: [0, 3, 0], s: [w, 6.4, d], c: '#000000' };
  return [...ground, ...settle(objs, [floor, ...(o.keep || [])])];
}

const SHIRTS = ['#c62828', '#1565c0', '#fdd835', '#2e7d32', '#6a1b9a', '#f4f4f1', '#ef6c00', '#00838f', '#ad1457', '#37474f'], SKIN = ['#f1c9a5', '#c68e5f', '#8d5a3b', '#e8b890'];
/** A simple figure for the life outside a place: legs, a shirt, a head; sitting, the legs are the height of the seat. Not a person you can talk to: the ones inside the place are */
const figure = (x: number, z: number, k: number, sit = false): Part[] => { const leg = sit ? 0.46 : 0.86; return [bx(x, 0, z, 0.32, leg, 0.22, ['#3a3f4a', '#2b3038', '#5d4037', '#1e3765'][k % 4]), bx(x, leg, z, 0.42, 0.62, 0.26, SHIRTS[k % SHIRTS.length]), sp(x, leg + 0.79, z, 0.155, SKIN[k % SKIN.length])]; };
/** A café table with an umbrella and two people sitting beside it (each on the far side of their stool from the table, clear of its top) */
const patio = (x: number, z: number, k: number): Part[] => [cy(x, 0, z, 0.05, 0.72, '#6b7078'), cy(x, 0.72, z, 0.5, 0.05, '#e9e4da'), cy(x, 0.77, z, 0.035, 1.6, '#8a9099'), cy(x, 2.37, z, 1.25, 0.1, ['#c62828', '#f9a825', '#2e7d32', '#1565c0'][k % 4]),
  ...[-1, 1].flatMap((s) => figure(x + s * 0.95, z, k * 3 + s + 4, true))];
const bench = (x: number, z: number, ry = 0): Part[] => [{ g: 'box', p: [x, 0.42, z], s: [2.0, 0.08, 0.5], c: '#8a6442', ry }, { g: 'box', p: [x, 0.19, z], s: [1.7, 0.38, 0.1], c: '#5f6770', ry }];
const planter = (x: number, z: number): Part[] => [bx(x, 0, z, 1.4, 0.5, 0.6, '#8d8f94'), sp(x - 0.35, 0.82, z, 0.32, '#3f9a45'), sp(x + 0.3, 0.86, z, 0.36, '#4caf50')];
const bikes = (x: number, z: number): Part[] => [bx(x, 0.72, z, 2.4, 0.05, 0.05, '#8a9099'), bx(x - 1.15, 0, z, 0.05, 0.72, 0.05, '#8a9099'), bx(x + 1.15, 0, z, 0.05, 0.72, 0.05, '#8a9099'),
  ...[-1, 0, 1].flatMap((k) => [{ g: 'cyl', p: [x + k * 0.7, 0.33, z - 0.42], s: [0.33, 0.05, 0.33], c: '#22252b', rz: Math.PI / 2 } as Part, { g: 'cyl', p: [x + k * 0.7, 0.33, z + 0.42], s: [0.33, 0.05, 0.33], c: '#22252b', rz: Math.PI / 2 } as Part])];
const truck = (x: number, z: number, c: string): Part[] => [bx(x, 0.5, z, 2.3, 2.5, 5.2, '#f4f4f1'), bx(x, 0.5, z + 3.52, 2.2, 1.9, 1.8, c), ...[[-1, -1.6], [1, -1.6], [-1, 3.4], [1, 3.4]].map(([s, dz]): Part => ({ g: 'cyl', p: [x + s * 1.3, 0.45, z + dz], s: [0.45, 0.24, 0.45], c: '#151515', rz: Math.PI / 2 }))];
/** What kinds of place put what outside */
const LIFE: Record<string, 'eat' | 'shop' | 'work' | 'care' | 'stay' | 'sport'> = {
  eatery: 'eat', cafe: 'eat', bar: 'eat', nightmkt: 'eat', ktv: 'eat', mahjong: 'eat', shop: 'shop', market: 'shop', mall: 'shop', salon: 'shop', pet: 'shop', showroom: 'shop', studio: 'shop', cinema: 'shop',
  factory: 'work', depot: 'work', workshop: 'work', garage: 'work', control: 'work', clinic: 'care', hotel: 'stay', inn: 'stay', home: 'stay', dorm: 'stay', bath: 'stay', gym: 'sport', arena: 'sport',
};
/**
 * The life on the pad outside a place (2026-11-28): the pad used to be bare paving, which made the place in the middle of it look small.
 * By the kind of place: tables under umbrellas outside somewhere you eat, racks and a sandwich board outside a shop, a truck and pallets outside a plant, an ambulance outside a clinic,
 * a cab and luggage outside a hotel, bikes and benches outside a gym; benches, planters and a flag outside an office or a hall. And people about on every pad.
 * Returned as whole objects in two lists (things first, people after): cityAround puts them down through `settle`, so none of them stands in another or in anything else.
 * Everything is on the strips of pad beside and in front of the floor (the strip behind is the real place's backdrop, rooms/settings.ts).
 */
export function padLife(w: number, d: number, kind: string, seed = 0): { things: Part[][]; people: Part[][] } {
  const things: Part[][] = [], people: Part[][] = [], X = w / 2, Z = d / 2, life = LIFE[kind] || 'civic', sideX = (s: number, t: number) => s * (X + 1.6 + t * 2.6), frontZ = (t: number) => Z + 1.3 + t * 2.0;
  if (life === 'eat') { for (let k = 0; k < 4; k++) things.push(patio(sideX(k % 2 ? 1 : -1, 0.55), -Z + 1.8 + Math.floor(k / 2) * Math.max(3.2, d - 3.6), k + seed)); things.push([bx(X + 1.1, 0, Z + 1.2, 0.7, 1.0, 0.08, '#22252b')]); }
  else if (life === 'shop') { for (const s of [-1, 1]) things.push([bx(sideX(s, 0.3), 0, Z - 1.6, 0.6, 0.3, 1.8, '#6b7078'), ...[0, 1, 2].map((k) => bx(sideX(s, 0.3), 0.3 + k * 0.42, Z - 1.6, 0.66, 0.42, 1.6, SHIRTS[(k * 3 + seed + (s > 0 ? 1 : 0)) % SHIRTS.length]))]); things.push([bx(-X - 1.1, 0, Z + 1.2, 0.7, 1.0, 0.08, '#c62828')], bench(X * 0.4, frontZ(0.7)), planter(-X * 0.5, frontZ(0.6))); }
  else if (life === 'work') { things.push(truck(sideX(1, 0.75), -Z + 3.2, '#1565c0')); for (let k = 0; k < 3; k++) things.push([bx(sideX(-1, 0.4), 0, -Z + 1.6 + k * 1.7, 1.2, 0.16, 1.0, '#a67c52'), bx(sideX(-1, 0.4), 0.16, -Z + 1.6 + k * 1.7, 1.1, 0.5 + (k % 2) * 0.4, 0.9, '#c9a36b')]); things.push([bx(-X - 1.6, 0, Z - 0.8, 0.5, 1.1, 0.5, '#f9a825')]); }
  else if (life === 'care') { const ax = sideX(1, 0.75), az = -Z + 3.4; things.push([bx(ax, 0.5, az, 2.1, 2.2, 5.0, '#f4f4f1'), bx(ax, 2.7, az + 1.6, 1.2, 0.18, 0.4, '#1e88e5', { glow: true }), ...[[-1, -1.6], [1, -1.6], [-1, 1.6], [1, 1.6]].map(([s, dz]): Part => ({ g: 'cyl', p: [ax + s * 1.2, 0.42, az + dz], s: [0.42, 0.24, 0.42], c: '#151515', rz: Math.PI / 2 }))], bench(-X - 2.4, 0, Math.PI / 2), planter(-X - 2.4, Z - 1.2)); }
  else if (life === 'stay') { const cx = sideX(1, 0.7), cz = -Z + 3; things.push([bx(cx, 0.28, cz, 1.75, 0.6, 4.1, '#fdd835'), bx(cx, 0.88, cz - 0.15, 1.55, 0.42, 2.1, '#1c2530'), bx(cx, 1.3, cz - 0.15, 0.5, 0.16, 0.26, '#fffde7', { glow: true })], [bx(-X - 1.4, 0, Z - 1.2, 0.5, 0.7, 0.3, '#c62828')], [bx(-X - 2.2, 0, Z - 1.2, 0.45, 0.6, 0.28, '#1565c0')], planter(-X - 2.2, -Z + 1.4), planter(X * 0.5, frontZ(0.7))); }
  else if (life === 'sport') { things.push(bikes(-X - 2.6, 0), bench(X + 2.4, -Z + 2, Math.PI / 2), bench(X + 2.4, Z - 2, Math.PI / 2), [cy(-X * 0.4, 0, frontZ(0.7), 0.16, 0.9, '#8a9099'), cy(-X * 0.4, 0.9, frontZ(0.7), 0.24, 0.08, '#cfd3d8')]); }
  else { things.push(bench(-X - 2.4, -Z + 2.2, Math.PI / 2), bench(-X - 2.4, Z - 2.2, Math.PI / 2), planter(X + 2.2, -Z + 1.6), planter(X + 2.2, Z - 1.6), bikes(X * 0.45, frontZ(0.75)), [cy(-X - 1.2, 0, Z + 1.4, 0.06, 5.4, '#cfd3d8'), bx(-X - 0.6, 4.5, Z + 1.4, 1.0, 0.6, 0.03, '#c62828')]); }
  /* people about: along the two sides and across the front; settle keeps only the ones standing clear of everything */
  for (let k = 0; k < 14; k++) { const u = hsh(k + 40, seed), v = hsh(k + 60, seed); people.push(k < 8 ? figure(sideX(k % 2 ? 1 : -1, u), -Z + 1 + v * (d - 2), k + seed) : figure(-X + 1 + u * (w - 2), frontZ(v), k + seed)); }
  return { things, people };
}

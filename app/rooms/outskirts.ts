import { conservatory } from './centennialConservatory';
import { wonderCoaster } from './wonderCoaster';
// Ten places out on the edges of the city (2026-11-29, owner: "the outskirts are empty: add ten scenes — landmark buildings, somewhere to ski, somewhere to hike").
// Their map art and their data (spots.ts) were already in the game; what they lacked was a scene. Each is an open place on its pad like the rest (no walls,
// the city or the country round it through rooms/around.ts, which keeps everything clear of everything else), 26 m by 14.
// They share one skeleton so that people never stand in the furniture: a hut at the back left with the person who runs the place, one big thing in the middle of the back,
// one at the back right, one thing in the middle right and one in the middle left, two park benches along the front. What those things are is the place:
//   ski      Earl Bales Park: the bottom of a ski slope — the lift's bottom station, a rack of skis, a fire pit; the white slope with its lift towers and skiers behind
//   hill     Centennial Park Conservatory: glazed gables, palm and cactus collections, flower beds and a garden path
//   bluffs   Scarborough Bluffs: a lookout over Lake Ontario — the railing, coin binoculars, a trail map; the white cliffs falling to the water
//   caledon  Caledon Hills: a trailhead — the map board, a picnic table, a boulder; the red badlands and the forest behind
//   rouge    Rouge Valley: a footbridge over the creek, canoes on a rack; the river valley in fall colours behind
//   marina   Frenchman's Bay: the dock with a sailboat alongside, a bait shop, service pedestals; the bay full of masts
//   zoo      Toronto Zoo: the giraffe paddock and the zebra paddock, the Zoomobile going by
//   wonder   Canada's Wonderland: a carousel, a funnel-cake stand, a ring-toss stall; the mountain and a coaster behind
//   gallery  McMichael Gallery: a log-and-stone wall hung with paintings, a totem pole, a sculpture; the pine woods of Kleinburg behind
// Pure data like the other files in rooms/. venues.test.ts checks every one of them the strict way.
import { P, bx, cy, sp, at, benchBack, table, Rm, type Part } from '../roomKit';
import { AROUND_FOG, cityAround } from './around';

const WOOD = '#8a6442', POST = '#455a64', W = '#f7f7f2';
/** A small hut: walls, an overhanging roof, a lit window, a coloured name board over it */
const hut = (wall: string, roof: string, board: string): Part[] => [bx(0, 0, 0, 3.2, 2.4, 2.0, wall), bx(0, 2.4, 0, 3.8, 0.25, 2.6, roof), bx(0, 1.0, 1.02, 1.4, 0.9, 0.03, '#fff3c4', { glow: true }), bx(0, 2.0, 1.03, 2.2, 0.28, 0.03, board)];
const pine = (s = 1, c = '#2f6b3a'): Part[] => [cy(0, 0, 0, 0.14 * s, 1.0 * s, '#6d4c41'), cy(0, 1.0 * s, 0, 1.1 * s, 1.3 * s, c), cy(0, 2.1 * s, 0, 0.8 * s, 1.2 * s, c), cy(0, 3.1 * s, 0, 0.45 * s, 1.0 * s, c)];
const leafy = (s: number, c: string): Part[] => [cy(0, 0, 0, 0.16 * s, 1.8 * s, '#6d4c41'), sp(0, 2.8 * s, 0, 1.4 * s, c), sp(0.5 * s, 3.5 * s, 0.2, 0.9 * s, c)];
/** A simple figure for the far background (on a slope, in a boat): not someone you can talk to */
const fig = (x: number, y: number, z: number, c: string): Part[] => [bx(x, y, z, 0.3, 0.8, 0.22, '#37474f'), bx(x, y + 0.8, z, 0.4, 0.6, 0.26, c), sp(x, y + 1.58, z, 0.15, '#e8b890')];

interface Stage { floor: string; hut: [name: string, parts: Part[]]; centre: [string, Part[]]; right: [string, Part[]]; midR: [string, Part[]]; midL: [string, Part[]]; }
/** The skeleton every one of the ten shares: the five things in their fixed places, the two benches, the bins, and where everybody stands */
function stage(s: Stage): Rm {
  const r = new Rm(26, 14, 7); r.own = true; r.walls = 'none'; r.wall = '#8a9099'; r.floor = s.floor; r.lamp = false; r.light = { amb: 1.3, point: 9, tint: '#ffffff' };
  r.put(s.hut[0], s.hut[1], -10.6, -5.5).put(s.centre[0], s.centre[1], -1, -5.6).put(s.right[0], s.right[1], 8.5, -5.6).put(s.midR[0], s.midR[1], 8.8, -1.4).put(s.midL[0], s.midL[1], -10.2, 0.6);
  r.put('park bench', benchBack(2.2, WOOD), -6, 5.4, P).put('park bench', benchBack(2.2, WOOD), 6, 5.4, P);
  r.put('recycling bins', [bx(-0.3, 0, 0, 0.5, 0.8, 0.5, '#1565c0'), bx(0.3, 0, 0, 0.5, 0.8, 0.5, '#2e7d32')], 11.2, 3.2);
  r.who(-10.6, -3.5, { staff: true, ry: 0 }).who(11.4, 1.4, { staff: true, ry: -P / 2 });
  r.who(-3, 0.6, { ry: P }).who(2.6, 1.6, { ry: P }).who(-7, 2.4, { ry: P }).who(4.6, -2.4, { ry: P });
  r.sit(-6.5, 5.4, P).exs(-5.5, 5.4, P).exs(6.4, 5.4, P).ex(0.4, -2.8, { ry: P }).ex(-1.6, 3.4, { ry: P }).ex(10.4, 4.2, { walk: [3.6, 4.2] }).ex(-12.2, 3.4, { ry: P / 2 });
  return r;
}
/** Close the scene: its own backdrop behind it, and the surroundings making room for the backdrop */
function finish(r: Rm, backdrop: Part[], o: { seed: number; water?: boolean }): Rm { const outside = at(backdrop, 0, -(r.side - r.d) / 2); r.far(cityAround(r.side, r.side, { seed: o.seed, kind: 'arena', water: o.water, keep: outside })).far(outside); r.fog = AROUND_FOG; return r; }
/** A slope rising behind the place: a tilted slab from the back edge of the pad up to a ridge, and what stands on it */
function slope(c: string, ridge: string, on: (x: number, t: number) => Part[], n = 12): Part[] {
  const out: Part[] = [{ g: 'box', p: [0, 3.4, -21], s: [58, 0.6, 17], c, rx: 0.4 }, bx(0, 6.4, -30, 58, 0.5, 2.4, ridge)];
  for (let k = 0; k < n; k++) { const x = -24 + k * (48 / (n - 1)) + ((k * 7) % 3) * 0.6, t = ((k * 5) % 7) / 7; out.push(...at(on(x, t), 0, 0)); }
  return out;
}
/** Where a thing stands on that slope: t = 0 at the bottom, 1 at the ridge */
const onSlope = (x: number, t: number): [number, number, number] => [x, 0.5 + t * 6.2, -14.2 - t * 14.5];

export function skiHill(): Rm {
  const skis = (): Part[] => [bx(0, 0, 0, 3.4, 0.12, 0.5, POST), bx(-1.6, 0, 0, 0.1, 1.3, 0.1, POST), bx(1.6, 0, 0, 0.1, 1.3, 0.1, POST), bx(0, 1.25, 0, 3.4, 0.08, 0.08, POST), ...[0, 1, 2, 3, 4, 5].map((k) => bx(-1.25 + k * 0.5, 0.12, 0.1, 0.12, 1.5, 0.05, ['#e53935', '#1e88e5', '#fdd835', '#43a047', '#8e24aa', '#fb8c00'][k], { rx: -0.12 }))];
  const r = stage({ floor: '#eef3f7', hut: ['ski rental hut', hut('#8d6e63', '#c62828', '#1e3765')],
    centre: ['chairlift station', [cy(-2.6, 0, 0, 0.22, 5.4, POST), cy(2.6, 0, 0, 0.22, 5.4, POST), bx(0, 5.3, 0, 6.0, 0.3, 0.5, POST), { g: 'cyl', p: [0, 5.75, 0], s: [1.1, 0.16, 1.1], c: '#c62828' }, bx(-1.0, 3.9, 0.4, 1.4, 0.1, 0.5, '#22252b'), bx(-1.0, 4.0, 0.62, 1.4, 0.7, 0.06, '#22252b'), bx(-1.0, 4.3, 0.4, 0.06, 1.0, 0.06, POST)]],
    right: ['ski rack', skis()],
    midR: ['fire pit', [cy(0, 0, 0, 0.9, 0.35, '#8d8f94'), cy(0, 0.35, 0, 0.6, 0.12, '#3a3d45'), sp(0, 0.66, 0, 0.3, '#ff7043', { glow: true }), sp(0.12, 0.92, 0.05, 0.16, '#ffca28', { glow: true })]],
    midL: ['snow blower', [bx(0, 0, 0, 1.0, 0.9, 1.6, '#f9a825'), bx(0, 0.9, 0.5, 0.8, 0.5, 0.5, '#22252b'), cy(0, 0.9, -0.5, 0.2, 1.0, '#f9a825'), cy(-0.56, 0.3, 0.4, 0.3, 0.12, '#151515', { rz: P / 2 }), cy(0.56, 0.3, 0.4, 0.3, 0.12, '#151515', { rz: P / 2 })]] });
  r.flat('groomed run', -1, -1.2, 10, 5.6, '#ffffff', 0.012).flat('run-out track', -3.2, -1.2, 0.5, 5.6, '#d9e3ea', 0.018).flat('run-out track', 1.2, -1.2, 0.5, 5.6, '#d9e3ea', 0.018);
  /* a skier coming down the run-out and a chair going up the line */
  r.move([bx(0, 0, 0, 0.3, 0.8, 0.22, '#1e3765'), bx(0, 0.8, 0, 0.4, 0.6, 0.26, '#e53935'), sp(0, 1.58, 0, 0.15, '#e8b890'), bx(0, -0.02, 0, 0.14, 0.04, 1.5, '#fdd835')], [-1, 0.06, -3.6], [-0.4, 0.06, 2.6], 3.2, { mode: 'loop' });
  const back = slope('#f4f8fb', '#dfe8ee', (x, t) => { const [, y, z] = onSlope(x, t); return t > 0.75 ? at(pine(1.5, '#2f5d3a'), x, z).map((p) => ({ ...p, p: [p.p[0], p.p[1] + y, p.p[2]] as [number, number, number] })) : fig(x, y + 0.3, z, ['#e53935', '#1e88e5', '#fdd835', '#8e24aa'][Math.round(x + 30) % 4]); }, 14);
  for (const sx of [-27, -23.5, 23.5, 27]) for (const t of [0.05, 0.3, 0.55, 0.8]) { const [, y, z] = onSlope(sx, t + (sx > 0 ? 0.08 : 0)); back.push(...at(pine(1.6, '#2f5d3a'), sx, z).map((q) => ({ ...q, p: [q.p[0], q.p[1] + y, q.p[2]] as [number, number, number] }))); } /* the woods either side of the run */
  for (const t of [0.15, 0.5, 0.85]) { const [, y, z] = onSlope(-1, t); back.push(cy(-1, y, z, 0.25, 6, POST), bx(-1, y + 6, z, 3.4, 0.25, 0.4, POST)); }
  return finish(r, back, { seed: 201 });
}

export function bluffsLookout(): Rm {
  const r = stage({ floor: '#c9b98f', hut: ['trail kiosk', hut('#8d6e63', '#3f6b55', '#3f6b55')],
    centre: ['lookout railing', [bx(0, 1.0, 0, 9.0, 0.1, 0.1, WOOD), bx(0, 0.55, 0, 9.0, 0.08, 0.08, WOOD), ...[-4.4, -2.2, 0, 2.2, 4.4].map((x) => bx(x, 0, 0, 0.14, 1.1, 0.14, WOOD)), bx(0, 0, 0.5, 9.0, 0.16, 1.0, '#a67c52')]],
    right: ['coin binoculars', [...[-1.6, 0, 1.6].flatMap((x) => [cy(x, 0, 0, 0.18, 0.06, POST), cy(x, 0.06, 0, 0.05, 1.1, '#8a9099'), bx(x, 1.16, 0, 0.22, 0.22, 0.5, '#1565c0')])]],
    midR: ['trail map board', [bx(-0.9, 0, 0, 0.12, 2.0, 0.12, WOOD), bx(0.9, 0, 0, 0.12, 2.0, 0.12, WOOD), bx(0, 0.9, 0, 2.0, 0.95, 0.08, '#e9e4da'), bx(0, 1.9, 0, 2.3, 0.14, 0.5, '#3f6b55'), bx(-0.2, 1.55, 0.05, 1.0, 0.06, 0.01, '#3f6b55'), bx(0.3, 1.1, 0.05, 0.5, 0.3, 0.01, WATER)]],
    midL: ['picnic table', table(1.8, 0.9, 0.76, '#a67c52', WOOD)] });
  r.flat('gravel path', -1, 1.4, 22, 1.6, '#b8ad92', 0.012).flat('grass verge', -1, -3.4, 22, 1.4, '#7fae7a', 0.016);
  /* the lake far below, the white cliffs either side, a gull */
  r.move([bx(0, 0, 0, 0.9, 0.05, 0.2, W), sp(0, 0, 0, 0.1, W)], [-8, 5.2, -6.0], [9, 6.0, -6.4], 6, { mode: 'swing' });
  const back: Part[] = [bx(0, -6, -60, 300, 0.4, 100, WATER), ...[-1, 1].flatMap((s) => [0, 1, 2, 3].flatMap((k) => { const x = s * (18 + k * 9), z = -12 - k * 7, h = 9 - k * 1.2; return [bx(x, -6, z, 10, h + 6, 8, '#e9e2cf'), bx(x, h, z, 10.4, 0.6, 8.4, '#7fae7a'), bx(x - s * 5.05, -3, z, 0.1, 6, 7, '#d6ccb4')]; })), bx(0, -6, -9.2, 26, 5.6, 3, '#e9e2cf'), ...[0, 1, 2].flatMap((k) => at(leafy(1.2, '#3f8a47'), -22 - k * 8, -14 - k * 6).map((p) => ({ ...p, p: [p.p[0], p.p[1] + 9.6 - k * 1.2, p.p[2]] as [number, number, number] })))];
  for (let k = 0; k < 5; k++) back.push(bx(-30 + k * 16, -5.6, -40 - (k % 2) * 14, 1.4, 0.6, 3.6, W, { ry: k }));
  return finish(r, back, { seed: 203, water: true });
}
const WATER = '#2c6f93';

export function caledonTrail(): Rm {
  const r = stage({ floor: '#b79b72', hut: ['ranger cabin', hut('#6d4c41', '#3f6b55', '#f9a825')],
    centre: ['trailhead sign', [bx(-3.4, 0, 0, 0.3, 3.2, 0.3, WOOD), bx(3.4, 0, 0, 0.3, 3.2, 0.3, WOOD), bx(0, 2.4, 0, 7.4, 0.9, 0.2, '#5d4037'), bx(0, 2.62, 0.11, 5.2, 0.3, 0.02, '#fdd835'), bx(0, 3.3, 0, 8.0, 0.2, 0.7, '#3f6b55'), bx(0, 0.8, 0, 3.0, 1.2, 0.1, '#e9e4da'), bx(-0.4, 1.4, 0.06, 1.6, 0.08, 0.01, '#c62828')]],
    right: ['boulder', [{ g: 'sph', p: [-0.8, 0.92, 0], s: [1.5, 0.9, 1.0], c: '#8d8f94' }, { g: 'sph', p: [1.3, 0.62, 0.2], s: [1.0, 0.6, 0.8], c: '#9aa0a8' }, { g: 'sph', p: [0.2, 0.42, 0.6], s: [0.6, 0.4, 0.4], c: '#7a7f88' }]],
    midR: ['picnic table', table(1.8, 0.9, 0.76, '#a67c52', WOOD)],
    midL: ['boot brush station', [bx(0, 0, 0, 1.2, 0.2, 0.8, '#5d4037'), bx(-0.5, 0.2, 0, 0.1, 1.0, 0.1, POST), bx(0.5, 0.2, 0, 0.1, 1.0, 0.1, POST), bx(0, 1.1, 0, 1.1, 0.1, 0.1, POST), bx(0, 0.2, 0, 0.8, 0.12, 0.3, '#22252b')]] });
  r.flat('trail', -1, 0.6, 2.2, 12.4, '#a1845c', 0.012).flat('trail', 4.4, 2.6, 9, 1.6, '#a1845c', 0.012);
  r.move([bx(0, 0, 0, 0.1, 0.3, 0.3, '#8d6e63'), sp(0, 0.34, 0.12, 0.09, '#8d6e63')], [-5.4, 0.02, 3.6], [-3.6, 0.02, 4.4], 1.4, { mode: 'swing' }); /* a chipmunk */
  /* the badlands: bare red humps striped with pale bands, and the maple woods beyond them in fall colours */
  const back: Part[] = [];
  for (let k = 0; k < 9; k++) { const x = -28 + k * 7 + (k % 2) * 2, z = -13 - (k % 3) * 5, s = 4 + (k % 4); back.push({ g: 'sph', p: [x, 0.4, z], s: [s, 2.2 + (k % 3) * 0.7, s * 0.8], c: k % 2 ? '#b5553f' : '#c0664a' }, { g: 'sph', p: [x, 1.4 + (k % 3) * 0.5, z], s: [s * 0.86, 0.28, s * 0.7], c: '#d9c2a0' }); }
  for (let k = 0; k < 16; k++) back.push(...at(leafy(1.4 + (k % 3) * 0.3, ['#c9532a', '#d98a2b', '#b5352a', '#3f8a47'][k % 4]), -30 + k * 4, -32 - (k % 4) * 3));
  return finish(r, back, { seed: 204 });
}

export function rougeValley(): Rm {
  const canoe = (c: string): Part => ({ g: 'sph', p: [0, 0, 0], s: [2.2, 0.26, 0.42], c });
  const r = stage({ floor: '#9bb07a', hut: ['park gatehouse', hut('#8d6e63', '#2e5d4b', '#c62828')],
    centre: ['footbridge', [bx(0, 0.5, 0, 8.6, 0.16, 1.6, '#a67c52'), bx(0, 0.66, -0.76, 8.6, 0.08, 0.08, WOOD), bx(0, 1.5, -0.76, 8.6, 0.1, 0.1, WOOD), bx(0, 0.66, 0.76, 8.6, 0.08, 0.08, WOOD), bx(0, 1.5, 0.76, 8.6, 0.1, 0.1, WOOD), ...[-4.2, -2.1, 0, 2.1, 4.2].flatMap((x) => [bx(x, 0.66, -0.76, 0.1, 0.9, 0.1, WOOD), bx(x, 0.66, 0.76, 0.1, 0.9, 0.1, WOOD)]), bx(-4.2, 0, 0, 0.3, 0.5, 1.6, '#8d8f94'), bx(4.2, 0, 0, 0.3, 0.5, 1.6, '#8d8f94')]],
    right: ['canoe rack', [bx(-1.9, 0, 0, 0.14, 1.9, 0.9, WOOD), bx(1.9, 0, 0, 0.14, 1.9, 0.9, WOOD), { ...canoe('#c62828'), p: [0, 0.6, 0] }, { ...canoe('#1565c0'), p: [0, 1.2, 0] }, { ...canoe('#2e7d32'), p: [0, 1.8, 0] }]],
    midR: ['picnic table', table(1.8, 0.9, 0.76, '#a67c52', WOOD)],
    midL: ['trail map board', [bx(-0.9, 0, 0, 0.12, 2.0, 0.12, WOOD), bx(0.9, 0, 0, 0.12, 2.0, 0.12, WOOD), bx(0, 0.9, 0, 2.0, 0.95, 0.08, '#e9e4da'), bx(0, 1.9, 0, 2.3, 0.14, 0.5, '#2e5d4b'), bx(0.1, 1.3, 0.05, 1.2, 0.06, 0.01, WATER)]] });
  r.flat('creek', -1, -5.6, 22, 1.6, '#5aa6c4', 0.012).flat('gravel path', -1, 1.2, 22, 1.5, '#b8ad92', 0.012).flat('wildflowers', 4.2, 3.2, 6, 0.8, '#e6c84a', 0.016);
  r.move([{ g: 'sph', p: [0, 0, 0], s: [0.3, 0.08, 0.14], c: '#f4a261' }], [-9, 0.12, -5.4], [7.5, 0.12, -5.8], 5, { mode: 'loop' }); /* a leaf going down the creek */
  /* the valley behind: the river winding away, forest on both banks in fall colours, a far ridge */
  const back: Part[] = [bx(0, -0.3, -30, 9, 0.3, 44, '#5aa6c4', { ry: 0.12 }), bx(0, -0.36, -30, 13, 0.3, 44, '#c9b98f', { ry: 0.12 }), bx(0, 4, -58, 90, 9, 4, '#5f7d5a')];
  for (let k = 0; k < 26; k++) { const side = k % 2 ? 1 : -1, x = side * (9 + ((k * 5) % 22)), z = -10 - Math.floor(k / 2) * 3.4; back.push(...at(k % 5 === 0 ? pine(1.6) : leafy(1.3 + (k % 3) * 0.35, ['#c9532a', '#d98a2b', '#3f8a47', '#b5352a', '#6aa862'][k % 5]), x, z)); }
  return finish(r, back, { seed: 205 });
}

export function marinaDock(): Rm {
  const boat = (hull: string): Part[] => [
    {g:'sph',p:[0,.60,0],s:[3.32,.53,.87],c:hull},
    {g:'sph',p:[0,.85,0],s:[2.98,.32,.76],c:'#e9e7db'},
    bx(.38,1.04,0,1.68,.39,.80,'#eee9d7'),bx(.48,1.23,.412,.97,.14,.025,'#506e78'),
    cy(-.42,1.06,0,.054,5.02,'#aebbbd'),bx(.57,1.76,0,1.99,.13,.15,'#647d93'),
    bx(-1.56,1.10,0,.036,4.98,.036,'#999c96',{rz:-.42}),
    bx(1.10,1.10,0,.036,5.08,.036,'#999c96',{rz:.58}),
  ];
  const r = stage({ floor: '#b08a5a', hut: ['bait and tackle shop', hut('#e9e4da', '#1e3765', '#c62828')],
    centre: ['sailboat at the dock', [bx(0, 0, 0.9, 9.0, 0.3, 0.5, WOOD), ...[-4, -2, 0, 2, 4].map((x) => cy(x, 0.3, 0.9, 0.12, 0.6, '#22252b')), ...at(boat('#1565c0'), 0, -0.2)]],
    right: ['Service pier', [
      bx(0,0,0,5.6,.19,1.25,WOOD),
      ...[-2.24,0,2.24].flatMap(x=>[bx(x,.19,-.35,.31,.84,.26,'#e5e2d9'),bx(x,1.03,-.35,.33,.08,.28,'#446578'),
        cy(x,.19,.42,.09,.19,'#404b50'),bx(x,.38,.42,.33,.07,.12,'#54626b')]),
    ]],
    midR: ['fish cleaning table', [...table(1.8, 0.9, 0.9, '#cfd8dc', '#8a9099'), bx(-0.4, 0.9, 0, 0.5, 0.06, 0.2, '#b0bec5'), bx(0.4, 0.9, 0.1, 0.36, 0.3, 0.3, '#1e88e5')]],
    midL: ['coiled rope and anchor', [cy(0, 0, 0, 0.5, 0.3, '#c9a36b'), cy(0, 0.3, 0, 0.36, 0.2, '#b98f62'), bx(0.9, 0, 0.2, 0.14, 1.2, 0.14, '#3a3d45'), bx(0.9, 0.1, 0.2, 0.9, 0.14, 0.14, '#3a3d45')]] });
  r.flat('dock boards', -1, -3.6, 22, 1.2, '#c9a36b', 0.012).flat('yellow edge line', -1, -4.3, 22, 0.14, '#fdd835', 0.018);
  r.move([{ g: 'sph', p: [0, 0, 0], s: [0.5, 0.2, 0.2], c: W }, sp(0.3, 0.16, 0, 0.1, W)], [-9, 4.6, -6.2], [8, 5.4, -6.4], 5, { mode: 'swing' }); /* a gull */
  const back: Part[] = [bx(0, -0.34, -60, 300, 0.2, 104, WATER)];
  // Frenchman's Bay Yacht Club, Pickering: rows of slips off comb-shaped floating docks.
  // https://marinas.com/view/marina/x1czn7_Frenchmans_Bay_Yacht_Club_Pickering_ON_Canada
  // https://img.marinas.com/v2/1ca55624fb6d0b91c0c260e1b6de874d41baf3561c5a2da4a7cb21afde4c2446.jpg
  for(const z of [-16,-32]){
    back.push(bx(0,-.15,z,53,.27,1.15,'#b6a68b'));
    for(let i=0;i<6;i++){
      const x=-22+i*8.6;
      back.push(bx(x,-.14,z-4,.57,.25,7,'#c9bba0'));
      for(const side of [-1,1]){
        const hull=i%3===0?'#496b84':'#e9e7dd';
        back.push(...at(boat(hull),x+side*1.66,z-4.6,P/2).map(p=>({...p,p:[p.p[0],p.p[1]-.39,p.p[2]] as [number,number,number]})));
      }
    }
  }
  return finish(r, back, { seed: 207, water: true });
}

export function zooPaddocks(): Rm {
  const fence = (w: number): Part[] => [bx(0, 0.5, 1.0, w, 0.08, 0.08, WOOD), bx(0, 1.0, 1.0, w, 0.08, 0.08, WOOD), ...Array.from({ length: Math.round(w / 1.4) + 1 }, (_, k) => bx(-w / 2 + k * (w / Math.round(w / 1.4)), 0, 1.0, 0.12, 1.15, 0.12, WOOD))];
  const giraffe = (x:number):Part[] => {
    const coat='#d2a05f',mark='#835c36';
    const parts:Part[]=[
      {g:'sph',p:[x,1.70,0],s:[.86,.51,.38],c:coat},
      {g:'sph',p:[x+.68,2.86,0],s:[.20,1.16,.20],c:coat,rz:-.22},
      {g:'sph',p:[x+1.05,3.94,0],s:[.37,.19,.19],c:coat},
    ];
    for(const side of [-1,1]){
      for(const dx of [-.47,.50])parts.push(cy(x+dx,0,side*.20,.077,1.57,coat),cy(x+dx,0,side*.20,.089,.13,'#493d32'));
      parts.push(cy(x+.94,4.06,side*.106,.033,.19,mark),sp(x+.94,4.25,side*.106,.054,mark),
        sp(x+1.12,4.0,side*.164,.044,'#362c24'));
      for(let i=0;i<5;i++)parts.push(sp(x+(i-2)*.255,1.69+(i%2)*.15,side*.32,.11,mark));
      for(let i=0;i<4;i++)parts.push(sp(x+.60+i*.066,2.50+i*.28,side*.153,.069,mark));
    }
    return parts;
  };
  // https://www.torontozoo.com/animals/africa
  // https://www.tzwcadopt.ca/products/adopt-a-masai-giraffe
  // https://www.vmcdn.ca/f/files/shared/feeds/cp/2024/07/57649580a8bc4a717b49451bdea574eb9fd68924b88a4ce3fa886625f1554131.jpg
  // A hay basket above browsing height and a timber guard rail frame the savanna overlook.
  const zebra = (x:number):Part[] => {
    const parts:Part[]=[{g:'sph',p:[x,1.01,0],s:[.83,.42,.30],c:'#f1ecdc'},
      bx(x+.58,1.20,0,.30,.63,.30,'#e9e5dc',{rz:-.24}),bx(x+.82,1.66,0,.52,.24,.28,'#eee9df'),
      bx(x+1.08,1.62,0,.14,.15,.24,'#423f3c')];
    for(const side of [-1,1]) {
      parts.push(bx(x+.68,1.87,side*.09,.09,.17,.07,'#443e38'));
      for(const dx of [-.49,.49])parts.push(bx(x+dx,0,side*.16,.10,.91,.10,'#e4dfd1'),bx(x+dx,0,side*.16,.115,.15,.115,'#423f3c'));
      for(let i=0;i<7;i++){const dx=(i-3)*.18;parts.push(bx(x+dx,.84,side*(.27-.06*Math.abs(dx)),.052,.38,.068,'#473e37',{rz:(i%2?1:-1)*.19}));}
    }
    return parts;
  };
  const r = stage({ floor: '#b9b3a8', hut: ['ticket gate', hut('#e9e4da', '#2e7d32', '#f9a825')],
    centre: ['giraffe paddock', [bx(0, 0, 0, 9.0, 0.06, 1.8, '#c9b98f'), ...fence(9.0), ...giraffe(-2.2), ...giraffe(1.6), cy(3.9, 0, -0.3, 0.16, 3.6, '#6d4c41'), cy(3.9, 3.22, -0.3, 0.52, 0.48, '#86734f'), sp(3.9, 3.70, -0.3, 0.49, '#8c9c50')]],
    right: ['zebra paddock', [bx(0, 0, 0, 6.0, 0.06, 1.8, '#b79b72'), ...fence(6.0), ...zebra(-1.25), ...zebra(1.02), cy(2.2, 0, -0.2, 0.5, 0.4, '#5aa6c4')]],
    midR: ['zoo map board', [bx(-0.9, 0, 0, 0.12, 2.0, 0.12, WOOD), bx(0.9, 0, 0, 0.12, 2.0, 0.12, WOOD), bx(0, 0.9, 0, 2.0, 0.95, 0.08, '#e9e4da'), bx(0, 1.9, 0, 2.3, 0.14, 0.5, '#2e7d32'), bx(-0.3, 1.4, 0.05, 0.5, 0.4, 0.01, '#e6a84a'), bx(0.4, 1.2, 0.05, 0.5, 0.3, 0.01, '#8a9099')]],
    midL: ['ice cream cart', [bx(0, 0.3, 0, 1.3, 0.7, 0.8, W), bx(0, 1.0, 0, 1.36, 0.05, 0.86, '#29b6f6'), cy(-0.45, 0, 0.3, 0.16, 0.3, '#151515'), cy(0.45, 0, 0.3, 0.16, 0.3, '#151515'), sp(-0.3, 1.2, 0, 0.14, '#f8bbd0'), sp(0.1, 1.2, 0.1, 0.14, '#fff3c4')]] });
  r.flat('Savanna meadow',1.1,-4.85,22.9,3.8,'#acaa71',.018);
  r.flat('Visitor overlook',1.5,-2.40,18.2,.74,'#b3986f',.014);
  r.flat('zoo path', -1, 1.6, 22, 2.0, '#d8d2c6', 0.012).flat('paw print trail', -1, 3.2, 12, 0.3, '#f9a825', 0.016);
  /* the Zoomobile going along the path */
  r.move([bx(0, 0.2, 0, 3.2, 1.0, 1.2, '#2e7d32'), bx(0, 1.7, 0, 3.4, 0.1, 1.4, '#f9a825'), ...[-1.4, 1.4].flatMap((x) => [bx(x, 1.2, 0.55, 0.08, 0.5, 0.08, '#f9a825'), bx(x, 1.2, -0.55, 0.08, 0.5, 0.08, '#f9a825')]), ...[-1, 1].flatMap((x) => [cy(x, 0.2, 0.6, 0.2, 0.1, '#151515', { rx: P / 2 }), cy(x, 0.2, -0.6, 0.2, 0.1, '#151515', { rx: P / 2 })])], [-9.4, 0, 6.4], [9.4, 0, 6.4], 9, { mode: 'stop' });
  const back: Part[] = [bx(0, 0, -14, 60, 0.3, 12, '#c9b98f')];
  for (let k = 0; k < 14; k++) back.push(...at(leafy(1.5 + (k % 3) * 0.3, ['#3f8a47', '#4a9e4e', '#6aa862'][k % 3]), -30 + k * 4.6, -12 - (k % 3) * 4));
  back.push(...at(giraffe(0), -16, -11), ...at(giraffe(0), 14, -13), ...at(zebra(0), -4, -15, 0.4), bx(-20, 0.3, -20, 8, 3.4, 4, '#d8cdb8'), bx(-20, 3.7, -20, 8.6, 0.4, 4.6, '#2e7d32'), bx(20, 0.3, -21, 9, 4.2, 5, '#bfe3f0'), bx(20, 4.5, -21, 9.6, 0.4, 5.6, W));
  return finish(r, back, { seed: 208 });
}

export function wonderland(): Rm {
  const horse = (a: number, c: string): Part[] => { const x = Math.cos(a) * 2.6, z = Math.sin(a) * 0.55; return [cy(x, 0.5, z, 0.04, 2.6, '#f9a825'), bx(x, 1.2, z, 0.7, 0.36, 0.24, c), bx(x + 0.3, 1.5, z, 0.2, 0.4, 0.2, c)]; };
  const r = stage({ floor: '#cfc9bd', hut: ['ticket booth', hut('#f4f4f1', '#c62828', '#1e3765')],
    centre: ['carousel', [bx(0, 0, 0, 7.6, 0.5, 1.9, '#c62828'), bx(0, 0.5, 0, 7.2, 0.06, 1.7, '#fdd835'), bx(0, 0.5, 0, 0.5, 2.9, 0.5, '#f4f4f1'), bx(0, 3.4, 0, 8.0, 0.3, 2.1, '#1e3765'), bx(0, 3.7, 0, 5.6, 0.5, 1.6, '#c62828'), bx(0, 4.2, 0, 2.6, 0.5, 1.0, '#fdd835'), ...[0, 1, 2, 3, 4, 5].flatMap((k) => horse((k / 6) * P * 2, ['#f4f4f1', '#8d6e63', '#22252b'][k % 3])), ...[-3.6, -1.8, 0, 1.8, 3.6].map((x) => sp(x, 3.34, 1.02, 0.1, '#fff3c4', { glow: true }))]],
    right: ['ring toss stall', [bx(0, 0, 0, 4.6, 0.9, 1.4, '#1e88e5'), bx(0, 0.9, 0, 4.7, 0.06, 1.5, W), bx(-2.2, 0.9, -0.6, 0.1, 1.9, 0.1, POST), bx(2.2, 0.9, -0.6, 0.1, 1.9, 0.1, POST), bx(0, 2.8, 0, 5.0, 0.2, 1.8, '#fdd835'), ...[0, 1, 2, 3, 4].map((k) => cy(-1.4 + k * 0.7, 0.96, 0.1, 0.07, 0.4, ['#e53935', '#43a047', '#fdd835', '#8e24aa', '#fb8c00'][k])), sp(-1.6, 2.3, -0.5, 0.3, '#e91e63'), sp(1.5, 2.3, -0.5, 0.3, '#29b6f6')]],
    midR: ['funnel cake stand', [bx(0, 0.3, 0, 1.6, 0.7, 0.9, '#f9a825'), bx(0, 1.0, 0, 1.7, 0.05, 1.0, '#cfd3d8'), cy(-0.6, 0, 0.3, 0.16, 0.3, '#151515'), cy(0.6, 0, 0.3, 0.16, 0.3, '#151515'), bx(-0.75, 1.05, -0.4, 0.05, 1.3, 0.05, '#8a9099'), bx(0.75, 1.05, -0.4, 0.05, 1.3, 0.05, '#8a9099'), bx(0, 2.35, 0, 1.9, 0.08, 1.2, '#c62828'), cy(0.2, 1.05, 0, 0.22, 0.06, '#e6c48a')]],
    midL: ['balloon cart', [bx(0, 0, 0, 0.9, 0.9, 0.6, '#8e24aa'), cy(0, 0.9, 0, 0.03, 1.4, '#cfd3d8'), sp(-0.3, 2.5, 0, 0.3, '#e53935'), sp(0.3, 2.6, 0.1, 0.3, '#fdd835'), sp(0, 2.9, -0.1, 0.3, '#1e88e5'), sp(0.1, 2.2, 0.2, 0.26, '#43a047')]] });
  r.flat('midway', -1, 1.6, 22, 2.2, '#b9b3a8', 0.012).flat('painted star', -1, 1.6, 1.6, 1.6, '#fdd835', 0.016);
  r.move([sp(0, 0, 0, 0.26, '#e53935'), bx(0, -0.6, 0, 0.02, 1.0, 0.02, '#cfd3d8')], [3.4, 3.2, 3.2], [3.9, 4.6, 3.0], 2.2, { mode: 'swing' }); /* a balloon getting away */
  /* behind: the mountain with its waterfall, and a coaster: a row of hills on trestles with a train on top of one */
  const back: Part[] = [cy(-20, 0, -35, 9, 5, '#8d8f94'), cy(-20, 5, -35, 6.5, 4, '#9aa0a8'), cy(-20, 9, -35, 4, 3, '#b0b5bc'), bx(-20, 0, -26.2, 2.0, 9, 0.3, '#9fd8ff'), cy(-20, 0, -25.2, 3, 0.3, '#5aa6c4')];
  back.push(...wonderCoaster());
  back.push(cy(30, 0, -22, 0.5, 16, W), { g: 'cyl', p: [30, 16, -22], s: [5, 0.5, 5], c: '#1e3765' }, ...[0, 1, 2, 3].map((k) => bx(30 + Math.cos(k * 1.57) * 4.4, 10, -22 + Math.sin(k * 1.57) * 4.4, 0.8, 1.2, 0.8, ['#e53935', '#fdd835', '#43a047', '#8e24aa'][k])));
  return finish(r, back, { seed: 209 });
}

export function galleryInTheWoods(): Rm {
  const r = stage({ floor: '#b8ad92', hut: ['gallery shop', hut('#8d6e63', '#5d4037', '#2e5d4b')],
    centre: ['gallery wall', [bx(0, 0, 0, 13, 0.52, 1.1, '#92908b'), bx(0, 0.52, 0, 13, 5.2, 1.0, '#e9dfc8'),
      bx(0, 5.72, 0, 13.4, 0.24, 1.6, '#674937')]],
    right: ['totem pole', [cy(0, 0, 0, 0.7, 0.3, '#8d8f94'), cy(0, 0.3, 0, 0.42, 1.3, '#8d1c1c'), cy(0, 1.6, 0, 0.42, 1.3, '#22252b'), cy(0, 2.9, 0, 0.42, 1.3, '#f4f4f1'), cy(0, 4.2, 0, 0.42, 1.0, '#8d1c1c'), bx(0, 4.5, 0, 2.6, 0.3, 0.3, '#22252b'), sp(0, 5.4, 0, 0.34, '#f9a825'), bx(0.0, 2.0, 0.42, 0.5, 0.2, 0.04, '#f9a825'), bx(0, 0.9, 0.42, 0.5, 0.2, 0.04, '#f4f4f1')]],
    midR: ['stone sculpture', [bx(0, 0, 0, 1.4, 0.6, 1.4, '#d8d2c6'), { g: 'sph', p: [0, 1.2, 0], s: [0.6, 0.7, 0.45], c: '#5f6770' }, { g: 'sph', p: [0.2, 2.0, 0], s: [0.36, 0.4, 0.3], c: '#5f6770' }]],
    midL: ['easel', [bx(-0.3, 0, 0, 0.06, 1.6, 0.06, WOOD), bx(0.3, 0, 0, 0.06, 1.6, 0.06, WOOD), bx(0, 0, -0.4, 0.06, 1.5, 0.06, WOOD), bx(0, 0.7, 0.05, 0.9, 0.05, 0.12, WOOD), bx(0, 0.75, 0.08, 0.8, 0.7, 0.03, '#f4f4f1'), bx(0, 0.9, 0.1, 0.8, 0.3, 0.01, '#3d6b8c')]] });
  r.flat('flagstone path', -1, 1.4, 22, 1.8, '#9a927e', 0.012).flat('fallen leaves', 4.6, 3.4, 5, 0.9, '#c9532a', 0.016).flat('fallen leaves', -6.4, -2.6, 3, 0.8, '#d98a2b', 0.016);
  r.move([{ g: 'box', p: [0, 0, 0], s: [0.2, 0.02, 0.14], c: '#c9532a' }], [-4, 3.6, -3], [-2.4, 0.2, -1.2], 3.4, { mode: 'loop' }); /* a leaf coming down */
  /* the gallery itself behind (long, low, log and stone), in the pine woods of Kleinburg */
  const back: Part[] = [bx(0, 0, -13, 38, 0.9, 7, '#8d8f94'), bx(0, 0.9, -13, 38, 4.2, 6.6, '#a67c52'), bx(0, 5.1, -13, 40, 0.5, 8, '#5d4037'), ...[-14, -7, 0, 7, 14].map((x) => bx(x, 1.4, -9.66, 4.6, 2.6, 0.06, '@lit:#cfe3ef', { glow: true })), bx(0, 5.6, -13, 6, 2.2, 5, '#a67c52'), bx(0, 7.8, -13, 7, 0.4, 6, '#5d4037')];
  for (let k = 0; k < 22; k++) back.push(...at(pine(1.6 + (k % 3) * 0.4, k % 4 ? '#2f6b3a' : '#3f7d45'), -34 + k * 3.2 + (k % 2), -20 - (k % 4) * 3.4));
  for (const x of [-24, 23]) back.push(...at(pine(1.5), x, -11), ...at(leafy(1.3, '#c9532a'), x * 1.1, -9.6));
  return finish(r, back, { seed: 210 });
}

export function goldDomeCathedral(): Rm {
  const STONE = '#ece7dc', GOLD = '#d4a72c';
  const r = stage({ floor: '#d8d2c6', hut: ['parish office', hut('#ece7dc', '#7a5c3a', '#7a5c3a')],
    centre: ['cathedral steps', [bx(0, 0, 0.5, 9.0, 0.2, 1.4, '#c9c3b6'), bx(0, 0.2, 0.2, 8.0, 0.2, 0.9, '#bdb7aa'), bx(0, 0.4, -0.3, 7.0, 3.6, 0.5, STONE), bx(0, 0.4, -0.02, 2.2, 2.8, 0.08, '#6d4c41'), bx(0, 0.4, 0.04, 0.06, 2.8, 0.02, GOLD), bx(0, 3.3, -0.02, 3.0, 0.5, 0.08, GOLD), bx(-2.8, 0.4, 0.0, 0.5, 3.0, 0.12, '#d6cfc0'), bx(2.8, 0.4, 0.0, 0.5, 3.0, 0.12, '#d6cfc0')]],
    right: ['bell on a stand', [bx(-1.3, 0, 0, 0.3, 2.6, 0.3, WOOD), bx(1.3, 0, 0, 0.3, 2.6, 0.3, WOOD), bx(0, 2.6, 0, 3.2, 0.3, 0.4, WOOD), cy(0, 1.3, 0, 0.7, 1.1, '#b08a3c'), cy(0, 2.3, 0, 0.3, 0.3, '#b08a3c'), sp(0, 1.2, 0, 0.16, '#3a3d45')]],
    midR: ['candle stand', [bx(0, 0, 0, 1.6, 0.8, 0.6, '#3a3d45'), bx(0, 0.8, 0, 1.7, 0.06, 0.7, '#22252b'), ...[-0.6, -0.3, 0, 0.3, 0.6].flatMap((x) => [cy(x, 0.86, 0, 0.04, 0.3, W), sp(x, 1.22, 0, 0.06, '#ffca28', { glow: true })])]],
    midL: ['notice board', [bx(-0.9, 0, 0, 0.12, 2.0, 0.12, WOOD), bx(0.9, 0, 0, 0.12, 2.0, 0.12, WOOD), bx(0, 0.9, 0, 2.0, 0.95, 0.08, '#e9e4da'), bx(0, 1.9, 0, 2.3, 0.14, 0.5, '#7a5c3a'), bx(-0.4, 1.3, 0.05, 0.6, 0.4, 0.01, '#c62828')]] });
  r.flat('stone walk', -1, 0.4, 3.0, 9.0, '#c9c3b6', 0.012).flat('lawn', -6.4, -2.4, 4.0, 2.0, '#8fbf7a', 0.016).flat('lawn', 4.6, 3.2, 5.0, 1.0, '#8fbf7a', 0.016);
  r.move([{ g: 'sph', p: [0, 0, 0], s: [0.16, 0.12, 0.26], c: '#8a9099' }, sp(0, 0.14, 0.16, 0.08, '#8a9099')], [-3.4, 0.14, 2.6], [-1.8, 0.14, 3.4], 2.4, { mode: 'swing' }); /* a pigeon */
  /* the cathedral itself behind: the white body, the tall bell tower in the middle and a tower each side, each with a gold onion dome and a cross */
  const tower = (x: number, z: number, w: number, h: number): Part[] => [bx(x, 0, z, w, h, w, STONE), bx(x, h, z, w + 0.6, 0.5, w + 0.6, '#d6cfc0'), bx(x, h * 0.72, z + w / 2 + 0.02, w * 0.4, h * 0.14, 0.04, '#5f6770'),
    cy(x, h + 0.5, z, w * 0.36, 1.4, STONE), { g: 'sph', p: [x, h + 1.9 + w * 0.5, z], s: [w * 0.56, w * 0.62, w * 0.56], c: GOLD }, cy(x, h + 1.9 + w * 1.1, z, 0.12, w * 0.5, GOLD), bx(x, h + 1.9 + w * 1.6, z, 0.16, 1.5, 0.16, GOLD), bx(x, h + 2.9 + w * 1.6, z, 0.9, 0.16, 0.16, GOLD)];
  const back: Part[] = [bx(0, 0, -19, 26, 5, 14, STONE), bx(0, 5, -19, 27, 0.5, 15, '#8d5a3a'), bx(0, 5.5, -19, 18, 1.4, 10, '#9a6744'), ...tower(0, -11.5, 5.0, 9), ...tower(-10.5, -11.2, 3.8, 6), ...tower(10.5, -11.2, 3.8, 6), /* kept low on purpose: from the camera above, anything taller has its domes out of the picture */
    bx(0, 4.4, -8.96, 3.0, 2.0, 0.06, '@lit:#e6c84a', { glow: true }), ...[-6, 6].map((x) => bx(x, 1.4, -11.96, 1.4, 2.6, 0.06, '@lit:#9cc4e4', { glow: true })), bx(0, 0, -34, 120, 0.2, 30, '#b9d39a')];
  for (let k = 0; k < 14; k++) back.push(...at(k % 3 ? leafy(1.5 + (k % 2) * 0.4, ['#3f8a47', '#4a9e4e', '#6aa862'][k % 3]) : pine(1.7), (k % 2 ? 1 : -1) * (19 + Math.floor(k / 2) * 3.4), -12 - (k % 4) * 4));
  return finish(r, back, { seed: 211 });
}
/** By variant of the `arena` kind (venueRooms.ts routes them here) */
export const OUTSKIRT_SCENES: Record<string, () => Rm> = { ski: skiHill, hill: conservatory, bluffs: bluffsLookout, caledon: caledonTrail, rouge: rougeValley, marina: marinaDock, zoo: zooPaddocks, wonder: wonderland, gallery: galleryInTheWoods, cathedral: goldDomeCathedral };
/** Which place opens which of them (venues.ts PLACE_ROOM) */
export const OUTSKIRT_PLACE: Record<string, string> = { sp_tanglang: 'ski', sp_fenghuang: 'hill', trip_wutong: 'bluffs', trip_yangtai: 'caledon', sp_maluan: 'rouge', trip_jiaochang: 'marina', sp_zoo: 'zoo', sp_happy: 'wonder', trip_guanlan: 'gallery', sp_cathedral: 'cathedral' };

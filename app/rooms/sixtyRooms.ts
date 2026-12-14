import { collegeArch, openRoofTrusses, harbourWater, dockFittings, beachAccess, backstopMesh } from './classicDetails';
import { stadiumDistrict } from './stadiumDistrict';
import { beachUmbrellas, woodbineCoast } from './woodbineCoast';
// Seven scenes built for the list of sixty places (budget.ts, 2026-11-27). The owner's rule: every one of the sixty opens a scene of its own,
// and you can tell what it is at a glance — from the CN Tower you see the whole city, at Rogers Centre a ball game is on, at Harbourfront you see the lake.
//   lobby/cntower   the CN Tower's observation deck: a wall of windows over the skyline and the lake, a glass floor, telescopes
//   arena/ballpark  Rogers Centre: a baseball diamond with a game on, the crowd in the stands, the scoreboard, a hot-dog cart
//   pier/lookout    Harbourfront's lake lookout: open water, sailboats, the island ferry, yellow umbrellas, rental bikes
//   pier/dock       Port Credit's cruise dock: the tour boat alongside, the ticket booth, bollards, the lighthouse across the water
//   pier/beach      Woodbine Beach: sand, umbrellas and loungers, swimmers, a volleyball game, the lifeguard station
//   museum/castle   Casa Loma's great hall: stone walls, tall windows, the grand staircase, suits of armour, chandeliers, the pipe organ
//   class/lecture   the university lecture hall: tiered rows of students with laptops, a lecturer at the big screen, a library corner
// Pure data like the other files in rooms/: no three, no browser. venues.test.ts checks every room here the strict way.
import { P, bx, cy, sp, at, counter, shelf, benchBack, benchSeat, chair, table, plant, ropeLine, bike, Rm, type Part, type Stand } from '../roomKit';
import { AROUND_FOG, cityAround, settle } from './around';

const SKY = '@sky', LAKE = '#2c6f93', FAR = '#6f93a8';

/** The same number for the same two numbers, 0–1 (the city below is laid out with it, so it is the same city every time) */
const hsh = (a: number, b: number) => { const q = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return q - Math.floor(q); };
/** A part of the deck's ring, at angle th round the tower's core (0 = the middle of the room), rad from the core's centre */
const ringAt = (th: number, rad: number, y: number, s: [number, number, number], c: string, o: Partial<Part> = {}): Part => ({ g: 'box', p: [rad * Math.sin(th), y, RING_C - rad * Math.cos(th)], s, c, ry: -th, ...o });
const RING_OUT = 80, RING_C = RING_OUT - 5, GROUND = -55;
// The same island-airport landmark seen in the observation deck's smaller harbour model.
export const ISLAND_FLAG_BASE: [number, number, number] = [102, GROUND + 1, 55];
/** A bike wheel standing upright in a rack */
const wheelPart = (x: number, y: number, z: number): Part => ({ g: 'cyl', p: [x, y, z], s: [0.33, 0.05, 0.33], c: '#22252b', rz: P / 2 });

/** The CN Tower's observation deck (rebuilt 2026-11-28: the owner wanted a real view of the city and a scene that does not end).
 *  You walk a 24 m stretch of the deck; the deck itself is a ring that carries on round the core in both directions, with more windows, telescopes and visitors,
 *  and through the glass the whole city lies below: the downtown towers, the street grid running out to the horizon, the Gardiner and the rail lands,
 *  the lake with the Islands, and the stadium at the foot of the tower. Everything far away fades into the sky. */
export function cnTowerDeck(): Rm {
  const r = new Rm(24, 10, 4.4); r.own = true; r.wall = '#39424e'; r.floor = '#4a5560'; r.lamp = false; r.light = { amb: 1.3, point: 7, tint: '#eaf4ff' };
  const FRAME = '#20262e';
  /* the window wall: glass from just above the floor to the ceiling, a mullion every three metres, a low sill and a header */
  for (const x of [-11.9, -9, -6, -3, 0, 3, 6, 9, 11.9]) r.back('window mullion', x, 2.15, 0.12, 4.1, FRAME, {}, 0.12);
  r.back('window sill', 0, 0.5, 24, 0.1, FRAME, {}, 0.14).back('window header', 0, 4.3, 24, 0.2, FRAME, {}, 0.14);
  /* the glass floor: a lit pane you look straight down through, with a dark frame, and the streets far below */
  r.flat('glass floor frame', 0, 0.6, 5.6, 3.2, FRAME, 0.012).flat('glass floor', 0, 0.6, 5.2, 2.8, '#9fd8ff', 0.02);
  ([[-1.6, 0.0, 1.3, 0.5, '#8a9099'], [1.0, 1.1, 1.1, 0.45, '#b9a98a'], [0.3, -0.3, 0.7, 0.7, '#6f93a8'], [-0.9, 1.3, 0.9, 0.3, '#7fae7a'], [1.9, 0.2, 0.5, 0.9, '#9b6a5a']] as [number, number, number, number, string][])
    .forEach(([x, z, w, d, c]) => r.flat('street far below', x, z, w, d, c, 0.028));
  // https://www.google.com/maps/search/?api=1&query=CN+Tower+Toronto
  // https://www.cntower.ca/explore-the-tower — the stepped glass-floor window and metal edge strips.
  for(const x of [-1.31,0,1.31])r.flat('glass pane joint',x,.60,.055,2.62,'#5b6b78',.044);
  for(const z of [-.76,1.96])r.flat('glass safety edge',0,z,5.22,.045,'#c1cbd2',.046);
  const scope = (): Part[] => [cy(0, 0, 0, 0.16, 0.06, FRAME), cy(0, 0.06, 0, 0.05, 1.1, '#8a9099'), bx(0, 1.16, 0, 0.2, 0.2, 0.5, '#c62828'), cy(0, 1.2, -0.27, 0.07, 0.06, '#15171c', { rx: P / 2 })];
  for (const x of [-9, -4.5, 4.5, 9]) r.put('telescope', scope(), x, -4.3);
  r.put('ticket desk', [...counter(2.2, 0.6, 1.05, FRAME, '#c62828'), bx(0.5, 1.1, 0, 0.3, 0.24, 0.3, '#15171c')], -9.5, 3.0);
  r.put('tower model', [bx(0, 0, 0, 0.9, 0.5, 0.9, '#e6e1d8'), cy(0, 0.5, 0, 0.09, 1.3, '#cfd3d8'), cy(0, 1.8, 0, 0.26, 0.14, '#8a9099'), cy(0, 1.94, 0, 0.04, 0.7, '#cfd3d8'), sp(0, 2.66, 0, 0.04, '#ff5a4d', { glow: true })], 7.2, 3.4);
  r.put('souvenir shelf', shelf(2.2, 1.7, 0.4, FRAME, ['#c62828', '#f4f4f1', '#1565c0', '#fdd835'], 4), 10.4, 3.9, P);
  r.put('viewing bench', benchSeat(2.2, '#8a9099'), -4, 3.6).put('viewing bench', benchSeat(2.2, '#8a9099'), 2, 3.7);
  r.put('elevator', [bx(0, 0, 0, 3.4, 2.7, 0.3, '#39424e'), bx(-0.8, 0, -0.16, 1.3, 2.3, 0.04, '#b8bec6'), bx(0.8, 0, -0.16, 1.3, 2.3, 0.04, '#b8bec6'), bx(0, 2.4, -0.16, 0.5, 0.14, 0.04, '#39e58c', { glow: true })], -4.6, 4.8);
  r.ceil('ceiling light strip', [-9, -3, 3, 9].map((x) => bx(x, 4.3, 1.0, 2.6, 0.05, 0.3, '#eaf4ff', { glow: true })));
  r.who(-9.5, 3.8, { staff: true, ry: P }).who(10.2, 0.6, { staff: true, ry: -P / 2 });
  r.who(-9, -3.4, { ry: P }).who(-4.5, -3.4, { ry: P }).who(0.8, 0.5, { a: 'Jump' }).who(-1.4, 1.2, { ry: P / 2 }).sit(-4, 3.6, P).who(9, -3.4, { ry: P });
  r.ex(4.5, -3.4, { ry: P }).ex(-6.7, -3.7, { ry: P }).ex(6.8, -3.7, { ry: P }).ex(1.8, 1.0, { ry: -P / 2 }).ex(-7.5, -1.9, { walk: [8.4, -2.1] }).exs(2, 3.7, P).ex(-9.5, 2.0, { ry: 0 }).ex(-11, -3.6, { ry: P }).ex(11, -3.6, { ry: P });

  // ── beyond the part you walk: the rest of the ring ──
  const far: Part[] = [], STEP = 4.5 / RING_OUT;
  far.push(cy(0, -1.2, RING_C, RING_C - 5.4, 6.8, '#2f3742')); /* the tower's core, on the inside of the ring */
  for (const side of [-1, 1]) for (let k = 3; k * STEP < P; k++) {
    const th = side * k * STEP;
    far.push(ringAt(th, RING_C, -0.13, [4.6, 0.2, 10], '#4a5560'), ringAt(th + side * STEP / 2, RING_OUT, 2.2, [0.12, 4.4, 0.12], FRAME), ringAt(th, RING_OUT, 0.5, [4.6, 0.1, 0.14], FRAME), ringAt(th, RING_OUT, 4.3, [4.6, 0.2, 0.14], FRAME));
    if (k % 3 === 0) far.push(ringAt(th, RING_C + 1, 4.3, [2.6, 0.05, 0.3], '#eaf4ff', { glow: true }));
    if (k % 4 === 1) far.push(ringAt(th, RING_OUT - 0.7, 0.6, [0.1, 1.1, 0.1], '#8a9099'), ringAt(th, RING_OUT - 0.7, 1.26, [0.2, 0.2, 0.5], '#c62828'));
    /* other visitors, far along the deck: simple figures at the glass, on the benches side, walking */
    for (let n = 0; n < 2; n++) if (hsh(k * 7 + n, side * 3 + 11) < 0.55) {
      const rad = RING_OUT - 1.2 - hsh(k, n + side) * 6.5, a = th + (hsh(n, k) - 0.5) * STEP * 0.8, shirt = ['#c62828', '#1565c0', '#fdd835', '#2e7d32', '#6a1b9a', '#f4f4f1', '#ef6c00'][Math.floor(hsh(k + n, side + 5) * 7)];
      far.push(ringAt(a, rad, 0.42, [0.34, 0.84, 0.22], '#3a3f4a'), ringAt(a, rad, 1.14, [0.44, 0.62, 0.26], shirt), { g: 'sph', p: [rad * Math.sin(a), 1.62, RING_C - rad * Math.cos(a)], s: [0.15, 0.17, 0.15], c: ['#f1c9a5', '#c68e5f', '#8d5a3b', '#e8b890'][Math.floor(hsh(n + 2, k) * 4)] });
    }
  }

  // ── and the city, 350 m below. The windows of the room look east: downtown ahead and to the left, the lake on the right ──
  const SHORE = 34, LAND = '#8f949a';
  far.push(bx(-233, GROUND - 1, RING_C, 534, 1, 1100, LAND), bx(304, GROUND - 1.2, RING_C, 540, 1, 1100, '#2c6f93'));
  far.push(cy(0, GROUND, RING_C, 5.5, -GROUND - 1.5, '#cfd2d2')); /* the tower's own shaft, going down */
  /* the rail lands and the Gardiner, running along the shore */
  far.push(bx(8, GROUND, RING_C, 12, 0.3, 1100, '#6b6f78'), bx(24, GROUND + 1.2, RING_C, 5, 0.5, 1100, '#b9bcc2'));
  for (let z = -500; z <= 600; z += 22) far.push(bx(24, GROUND, z, 1.2, 1.2, 1.2, '#9a9da3'));
  /* the stadium at the foot of the tower (to the west): a white roof with one panel open over the grass */
  far.push(cy(6, GROUND, RING_C + 34, 17, 5, '#d9dcdf'), { g: 'sph', p: [6, GROUND + 5, RING_C + 34], s: [17, 7, 17], c: '#f4f6f7' }, cy(6, GROUND + 5.2, RING_C + 26, 7, 6.9, '#3f9a4e'));
  /* The buildings, the boats and the parks are whole objects put down through `settle` (rooms/around.ts): none of them stands in another, in the stadium, on the rail lands or under the tower.
     Order = priority: the bank towers and condos first, then the low blocks and parks round them, then the boats. */
  const objs: Part[][] = [];
  /* downtown: the bank towers and the condos, ahead and to the left; glass, black steel, white marble, gold; their floors light up at night */
  const TOWER = ['#5d6b7a', '#262a33', '#8ea2b2', '#b48a3a', '#eef1f3', '#3d5a73', '#9b4a3c', '#6f8796', '#1f2630', '#a9b7c2'];
  for (let n = 0; n < 78; n++) {
    const a = hsh(n, 1) * P * 2, d = Math.pow(hsh(n, 2), 0.7) * 78, x = -74 + Math.cos(a) * d * 0.8, z = -96 + Math.sin(a) * d * 1.1;
    const w = 5 + hsh(n, 3) * 5, dp = 5 + hsh(n, 4) * 5, h = 14 + Math.pow(hsh(n, 5), 1.6) * 36 * (1 - d / 130), c = TOWER[Math.floor(hsh(n, 6) * TOWER.length)];
    const t: Part[] = [bx(x, GROUND, z, w, h, dp, c)];
    for (let b = 1; b <= 4; b++) t.push(bx(x, GROUND + (h * b) / 5, z, w + 0.12, h * 0.07, dp + 0.12, '@lit:#b9d3e4', { glow: true }));
    if (hsh(n, 7) < 0.3) t.push(cy(x, GROUND + h, z, 0.25, 4 + hsh(n, 8) * 5, '#cfd3d8'));
    objs.push(t);
  }
  /* condo towers along the water, either side of the tower */
  for (let n = 0; n < 26; n++) { const z = RING_C - 250 + n * 21 + hsh(n, 21) * 8, x = SHORE - 8 - hsh(n, 22) * 10, h = 10 + hsh(n, 23) * 16; if (Math.abs(z - RING_C) < 30) continue;
    objs.push([bx(x, GROUND, z, 5, h, 5, ['#8ea2b2', '#a9b7c2', '#6f8796'][n % 3]), bx(x, GROUND + h * 0.5, z, 5.12, h * 0.08, 5.12, '@lit:#cfe3ef', { glow: true })]); }
  /* the street grid: one block per cell, low houses and shops in brick, stucco and stone, a park here and there; the gaps between them are the streets */
  const BRICK = ['#b5654a', '#c9a27c', '#d8cdb8', '#9c5a48', '#bfb6a6', '#a8553e', '#cfc4b0', '#8d8f94'], GREEN = ['#5f9a5a', '#6aa862', '#4f8a52'];
  for (let i = 0; i < 31; i++) for (let j = -34; j <= 40; j++) {
    const x = SHORE - 22 - i * 14, z = j * 14, dist = Math.hypot(x, z - RING_C); if (dist < 26 || dist > 470) continue;
    const u = hsh(i, j), park = u < 0.07;
    if (park) { objs.push([bx(x, GROUND, z, 11, 0.25, 11, GREEN[Math.floor(u * 40) % 3]), { g: 'sph', p: [x + 2, GROUND + 1.6, z - 2], s: [1.8, 1.6, 1.8], c: '#3f7d45' }, { g: 'sph', p: [x - 3, GROUND + 1.3, z + 3], s: [1.4, 1.3, 1.4], c: '#4a8f4e' }]); continue; }
    const h = 0.9 + hsh(j, i) * 3.2 + (dist < 150 ? 2.5 : 0), blk: Part[] = [bx(x, GROUND, z, 11, h, 11, BRICK[Math.floor(u * 97) % BRICK.length])];
    if (hsh(i + 3, j + 9) < 0.35) blk.push(bx(x + 1.5, GROUND + h, z - 1, 5, 1.2 + hsh(i, j + 2) * 2.5, 6, BRICK[Math.floor(u * 53) % BRICK.length]));
    objs.push(blk);
  }
  /* boats on the lake, and the ferry */
  for (let n = 0; n < 9; n++) objs.push([bx(60 + hsh(n, 31) * 200, GROUND - 0.4, -260 + hsh(n, 32) * 520, 1.4, 0.6, 3.4, '#f7f7f2', { ry: hsh(n, 33) * 3 })]);
  objs.push([bx(70, GROUND - 0.4, -20, 3, 1.2, 8, '#f7f7f2', { ry: 1.2 }), bx(70, GROUND + 0.8, -20, 2.4, 0.5, 5, '#c62828', { ry: 1.2 })]);
  /* the lake's own things first (they are terrain: the Islands, their trees, the island airport's runway), then everything above through settle, keeping clear of what is already there:
     the tower's shaft, the stadium, the rail lands and the Gardiner (the last parts pushed above), and the islands */
  const isles: Part[] = [];
  for (const [x, z, sx, sz] of [[120, -40, 34, 60], [150, -120, 28, 50], [108, 30, 24, 40], [165, -30, 20, 34], [135, -190, 22, 30]]) isles.push({ g: 'sph', p: [x, GROUND - 0.6, z], s: [sx, 1.6, sz], c: '#5f9a5a' });
  isles.push(bx(96, GROUND + 1.0, 78, 8, 0.2, 70, '#8f949a', { ry: 0.25 }));
  const fixed = far.filter((q) => q.p[1] < -10 && q.p[1] + (q.g === 'box' ? q.s[1] / 2 : q.g === 'cyl' ? q.s[1] / 2 : q.s[1]) > GROUND + 0.3); /* what already stands on the ground below: shaft, stadium, rail, Gardiner and its piers */
  const [flagX, flagY, flagZ] = ISLAND_FLAG_BASE;
  isles.push(bx(flagX, GROUND - 0.8, flagZ, 8, flagY - (GROUND - 0.8), 6, '#b9c2ae'));
  far.push(...isles, ...settle(objs, [...fixed, ...isles]));  r.beyond = far; r.fog = [110, 385]; /* the room camera sees 400 m (RoomCam.tsx): everything is gone into the haze before that */
  return r;
}
/** Rogers Centre: a ball game (rebuilt 2026-11-28 as an open place on its pad, after the reference video's stadium: no walls, the field with a game on,
 *  one big grandstand in Blue Jays blue with its banner, the scoreboard on posts, light towers, a ticket booth and a hot-dog cart; the city round it and the CN Tower next door) */
export function ballpark(): Rm {
  const r = new Rm(36, 32, 9); r.own = true; r.walls = 'none'; r.wall = '#dfe6ea'; r.floor = '#3f8f4a'; r.lamp = false; r.light = { amb: 1.25, point: 10, tint: '#ffffff' };
  const DIRT = '#c98d5a', W = '#f7f7f2', JAY = '#134a8e', SKY2 = '#5aa0e0', cx = 0, cz = 5.5, R0 = 6.0;
  /* the diamond: a square of infield dirt turned 45°, grass inside it, the mound, four bases, the two foul lines; mown stripes on the outfield */
  for (let x = -16; x < 18; x += 4) r.flat('mown stripe', x, 0, 2, 32, '#65a44e', 0.008);
  r.items.push({ n: 'infield dirt', layer: 'flat', parts: [{ g: 'box', p: [cx, 0.012, cz], s: [R0 * 1.42 + 1.2, 0.02, R0 * 1.42 + 1.2], c: DIRT, ry: P / 4 }] },
    { n: 'infield grass', layer: 'flat', parts: [{ g: 'box', p: [cx, 0.02, cz], s: [R0 * 1.42 - 0.9, 0.02, R0 * 1.42 - 0.9], c: '#4aa457', ry: P / 4 }] },
    { n: 'pitcher\'s mound', layer: 'flat', parts: [cy(cx, 0.03, cz, 0.55, 0.03, DIRT), bx(cx, 0.06, cz, 0.4, 0.01, 0.1, W)] },
    { n: 'base', layer: 'flat', parts: [[cx, cz + R0], [cx + R0, cz], [cx, cz - R0], [cx - R0, cz]].map(([x, z]): Part => ({ g: 'box', p: [x, 0.045, z], s: [0.34, 0.03, 0.34], c: W, ry: P / 4 })) },
    { n: 'foul line', layer: 'flat', parts: [-1, 1].map((sd): Part => ({ g: 'box', p: [cx + sd * 8.5, 0.04, cz + R0 - 8.5], s: [24, 0.02, 0.07], c: W, ry: sd * P / 4 })) });
  /* the grandstand: five tiers of seats, blue and sky blue row by row, a back board with the team banner, end walls */
  const GX = -5.2, GZ = -13.8, GW = 17;
  r.put('bleachers', [...[0, 1, 2, 3, 4].flatMap((k) => [bx(0, 0, -1.6 + k * 0.8, GW, 2.0 - k * 0.4, 0.8, '#b8bec6'), bx(0, 2.0 - k * 0.4, -1.66 + k * 0.8, GW - 0.2, 0.1, 0.5, k % 2 ? SKY2 : JAY)]),
    bx(0, 2.0, -1.93, GW, .6, 0.12, JAY), bx(-GW / 2 - 0.06, 0, 0, 0.08, 2.6, 3.9, '#8a9099'), bx(GW / 2 + 0.06, 0, 0, 0.08, 2.6, 3.9, '#8a9099')], GX, GZ);
  r.put('scoreboard', [cy(-2.4, 0, 0, 0.12, 3.6, '#455a64'), cy(2.4, 0, 0, 0.12, 3.6, '#455a64'), bx(0, 3.6, 0, 6.4, 2.4, 0.3, '#101418'),
    bx(-1.7, 4.7, 0.16, 1.3, 0.8, 0.02, SKY2, { glow: true }), bx(1.7, 4.7, 0.16, 1.3, 0.8, 0.02, '#ff5a36', { glow: true }), bx(0, 3.95, 0.16, 3.8, 0.22, 0.02, '#ffb300', { glow: true })], 7.5, -15.1);
  const tower = (): Part[] => [cy(0, 0, 0, 0.12, 6.5, '#455a64'), bx(0, 6.2, 0, 0.9, 0.6, 0.3, '#455a64'), bx(0, 6.25, 0.16, 0.8, 0.5, 0.02, '#f7fbff', { glow: true })];
  r.put('light tower', tower(), 17.2, -11.5).put('light tower', tower(), 17.2, -4.5, P).put('light tower', tower(), -17.1, -9.1, P);
  r.put('dugout bench', benchBack(4, JAY), r.L + 0.5, 1.5, P / 2).put('bat rack', [bx(0, 0, 0, 1.0, 0.9, 0.3, '#6d4c41'), ...[0, 1, 2, 3].map((k) => cy(-0.36 + k * 0.24, 0.3, 0, 0.035, 0.95, ['#c9a36b', '#22252b', '#c9a36b', '#8a6442'][k]))], r.L + 0.5, 4.6, P / 2);
  r.put('hot dog cart', [bx(0, 0.3, 0, 1.3, 0.6, 0.8, '#c62828'), bx(0, 0.9, 0, 1.4, 0.05, 0.9, '#cfd3d8'), cy(-0.45, 0, 0.3, 0.16, 0.3, '#15171c'), cy(0.45, 0, 0.3, 0.16, 0.3, '#15171c'), bx(-0.6, 0.95, -0.35, 0.05, 1.25, 0.05, '#8a9099'), bx(0.6, 0.95, -0.35, 0.05, 1.25, 0.05, '#8a9099'),
    bx(0, 2.2, 0, 1.6, 0.08, 1.1, '#fdd835'), bx(0.25, 0.95, 0, 0.5, 0.1, 0.3, '#8a6442'), cy(-0.35, 0.95, 0.1, 0.07, 0.2, '#fdd835'), cy(-0.2, 0.95, 0.1, 0.07, 0.2, '#c62828')], 15.6, 12.6, -P / 2);
  r.put('ticket booth', [bx(0, 0, 0, 1.8, 2.3, 1.4, '#f4f4f1'), bx(0, 2.3, 0, 2.2, 0.2, 1.8, JAY), bx(0, 1.0, -0.71, 1.0, 0.7, 0.02, '#fff3c4', { glow: true }), bx(0, 1.85, -0.71, 1.4, 0.3, 0.02, JAY)], -15.2, 12.6);
  for (const x of [-13.3, 13.3]) r.put('foul pole', [cy(0, 0, 0, 0.07, 5.2, '#fdd835')], x, -2.9);
  r.put('on-deck bat weights', [cy(0, 0, 0, 0.3, 0.05, W), cy(0.1, 0.05, 0, 0.06, 0.5, '#c9a36b')], -3.4, 6.6).put('umpire\'s ball bag', [bx(0, 0, 0, 0.4, 0.3, 0.3, '#22252b'), sp(0, 0.36, 0, 0.07, W)], 4.6, 7.0);
  /* the pitch: a ball thrown from the mound to the plate and back; a fly ball out to left field */
  r.move([sp(0, 0, 0, 0.06, W)], [cx, 1.3, cz + 0.2], [cx + 0.25, 1.0, cz + R0 - 0.3], 0.9, { mode: 'swing' }).move([sp(0, 0, 0, 0.06, W)], [-2.0, 1.4, -0.4], [-6.0, 4.6, -2.2], 1.9, { mode: 'swing' });
  const HOME = { wear: 4 }, AWAY = { wear: 0 };
  r.who(15.6, 10.9, { staff: true, ry: 0 }).who(-13.6, 12.6, { staff: true, ry: -P / 2 });
  r.who(cx, cz, { ry: 0, ...HOME }).who(cx + 0.6, cz + R0 - 0.1, { ry: -P / 2, a: 'Idle', ...AWAY }).who(cx + R0 + 0.3, cz - 0.3, { ry: -P / 2, ...HOME }).who(cx - R0 - 0.3, cz - 0.3, { ry: P / 2, ...HOME });
  r.ex(cx, cz + R0 + 0.6, { ry: P, ...HOME }).ex(cx - 0.9, cz + R0 + 0.55, { ry: P, wear: 7 }).ex(cx + 1.5, cz - 2.7, { ry: 0, ...HOME }).ex(cx - 1.6, cz - 2.8, { ry: 0, a: 'Jump', ...HOME }).ex(cx + R0 - 0.5, cz + 0.9, { walk: [cx + 0.7, cz - R0 + 0.6], a: 'Run', ...AWAY });
  r.ex(-7.0, -1.2, { ry: 0, ...HOME }).ex(9.0, -1.6, { ry: 0, ...HOME }).ex(1.4, -3.1, { ry: 0, ...HOME });
  for (const z of [0.2, 1.5, 2.8]) r.exs(r.L + 0.55, z, P / 2, AWAY);
  const tier = (k: number, x: number, clap = false): Stand => ({ x: GX + x, z: GZ - 1.6 + k * 0.8 + 0.05, y: 2.0 - k * 0.4 + 0.1 - 0.4, ry: 0, a: clap ? 'Clapping' : 'Sitting', on: true });
  r.stand.push(tier(4, -3.2), tier(3, 1.4, true), tier(2, 4.6));
  for (let k = 0; k < 5; k++) for (let n = 0; n < 9; n++) { const x = -7.6 + n * 1.9 + ((k * 7 + n * 3) % 5) * 0.12; if ((k * 5 + n * 3) % 7 === 0) continue; if ((k === 4 && Math.abs(x + 3.2) < 0.7) || (k === 3 && Math.abs(x - 1.4) < 0.7) || (k === 2 && Math.abs(x - 4.6) < 0.7)) continue; r.extras.push(tier(k, x, (k + n) % 4 === 1)); }
  r.ex(14.2, 12.2, { ry: P / 2, hold: 'cup' }).ex(14, 13.4, { ry: P / 2 }).ex(-15.2, 11.2, { ry: 0 }).ex(-8.4, 7.5, { walk: [-4.6, 7.5] });
  /* round it: the city on every side, and the CN Tower standing right next door */
  r.far(stadiumDistrict('ballpark')).far(openRoofTrusses()); 
  r.fog = [95,320];
  return r;
}
/** Christie Pits (2026-11-28: it was the one landmark left as a bare plaza you walked across; now a place on its pad like the rest).
 *  The real park is a bowl, an old sand pit: basketball courts, ball diamonds, and people watching the game from the grass slope.
 *  Here: a full basketball court with a game on, a chain-link fence behind it, team benches, the backstop corner of a ball diamond with a catch going,
 *  park benches, an ice-cream cart, court lights; the grass slope with people sitting on it rises behind. */
export function christiePits(): Rm {
  const r = new Rm(28, 16, 7); r.own = true; r.walls = 'none'; r.wall = '#8a9099'; r.floor = '#5aa35f'; r.lamp = false; r.light = { amb: 1.3, point: 9, tint: '#ffffff' };
  const COURT = '#b5553f', LINE = '#f7f7f2', POST = '#455a64', CX = -5;
  /* the court: red asphalt, the two keys in green, the centre circle and the lines */
  r.flat('court', CX, 0.4, 16, 9.4, COURT, 0.012).flat('court key', CX - 6.4, 0.4, 3.2, 3.4, '#3f7d5a', 0.018).flat('court key', CX + 6.4, 0.4, 3.2, 3.4, '#3f7d5a', 0.018);
  r.flat('court line', CX, 0.4, 0.08, 9.4, LINE, 0.022).flat('court line', CX, -4.26, 16, 0.08, LINE, 0.022).flat('court line', CX, 5.06, 16, 0.08, LINE, 0.022).flat('court line', CX - 7.96, 0.4, 0.08, 9.4, LINE, 0.022).flat('court line', CX + 7.96, 0.4, 0.08, 9.4, LINE, 0.022);
  r.items.push({ n: 'centre circle', layer: 'flat', parts: [cy(CX, 0.026, 0.4, 1.3, 0.01, '#d98a6f')] });
  const hoop = (): Part[] => [cy(0, 0, 0, 0.1, 3.1, POST), bx(0.5, 3.0, 0, 1.0, 0.1, 0.1, POST), bx(1.0, 2.7, 0, 0.06, 1.0, 1.6, '#f4f4f1'), bx(1.04, 2.75, 0, 0.02, 0.45, 0.6, '#c62828'), cy(1.3, 2.62, 0, 0.23, 0.04, '#ff7043')];
  r.put('basketball hoop', hoop(), CX - 8.7, 0.4).put('basketball hoop', hoop(), CX + 8.7, 0.4, P);
  /* the chain-link fence behind the court, on posts */
  r.put('chain-link fence', [bx(0, 0.1, 0, 16, 2.4, 0.04, '#aab4bc'), ...[-8, -4, 0, 4, 8].map((x) => cy(x, 0, 0, 0.05, 2.7, POST)), bx(0, 2.5, 0, 16, 0.06, 0.06, POST)], CX, -5.2);
  r.put('team bench', benchSeat(3.0, '#2e5d4b'), CX - 3.6, 6.2).put('team bench', benchSeat(3.0, '#2e5d4b'), CX + 3.6, 6.2);
  const light = (): Part[] => [cy(0, 0, 0, 0.09, 6.3, POST), bx(0, 6.1, 0.2, 0.9, 0.4, 0.3, POST), bx(0, 6.1, 0.36, 0.8, 0.3, 0.02, '#f7fbff', { glow: true })];
  r.put('court light', light(), CX - 8.0, -6.6).put('court light', light(), CX + 8.0, -6.6).put('court light', light(), CX - 8.0, 7.3, P).put('court light', light(), CX + 8.0, 7.3, P);
  /* the corner of the ball diamond: the backstop, home plate on its patch of dirt */
  r.items.push({ n: 'diamond dirt', layer: 'flat', parts: [cy(10.6, 0.014, -3.6, 2.6, 0.01, '#c98d5a'), { g: 'box', p: [10.6, 0.03, -3.6], s: [0.4, 0.02, 0.4], c: LINE, ry: P / 4 }] });
  r.put('backstop', [...backstopMesh(), ...[-2.6, 0, 2.6].map((x) => cy(x, 0, 0, 0.06, 3.7, POST)), bx(0, 3.5, 0.5, 5.2, 0.04, 1.0, '#aab4bc', { rx: -0.5 })], 10.6, -6.6);
  r.put('park bench', benchBack(2.2, '#8a6442'), 7.4, 4.6, P).put('park bench', benchBack(2.2, '#8a6442'), 11.2, 4.6, P);
  r.put('ice cream cart', [bx(0, 0.3, 0, 1.3, 0.7, 0.8, '#f4f4f1'), bx(0, 1.0, 0, 1.36, 0.05, 0.86, '#29b6f6'), cy(-0.45, 0, 0.3, 0.16, 0.3, '#15171c'), cy(0.45, 0, 0.3, 0.16, 0.3, '#15171c'), cy(0.5, 1.05, -0.3, 0.03, 1.3, '#8a9099'), cy(0.5, 2.35, -0.3, 0.9, 0.08, '#ff7043'), sp(-0.3, 1.2, 0, 0.14, '#f8bbd0'), sp(0, 1.2, 0.1, 0.14, '#fff3c4')], 5.6, 1.6, -P / 2);
  r.put('drinking fountain', [cy(0, 0, 0, 0.16, 0.9, '#8a9099'), cy(0, 0.9, 0, 0.24, 0.08, '#cfd3d8')], 4.4, 7.0);
  r.put('bike rack', [bx(0, 0.4, 0, 2.4, 0.05, 0.05, '#8a9099'), ...[-1, 0, 1].flatMap((k) => [wheelPart(k * 0.8, 0.33, -0.35), wheelPart(k * 0.8, 0.33, 0.35), bx(k * 0.8, 0.5, 0, 0.05, 0.3, 0.8, ['#c62828', '#1565c0', '#f9a825'][k + 1])])], 8.8, 7.2);
  /* the game: a ball in the air between two players; over at the diamond, a catch */
  r.move([sp(0, 0, 0, 0.13, '#ff7043')], [CX - 2.4, 1.3, 0.8], [CX - 7.0, 3.0, 0.4], 1.3, { mode: 'swing' }).move([sp(0, 0, 0, 0.05, LINE)], [8.4, 1.3, -1.2], [10.5, 1.5, -3.3], 1.1, { mode: 'swing' });
  r.who(7.4, 1.6, { staff: true, ry: -P / 2 }).who(12.9, 2.8, { staff: true, ry: -P / 2 });
  r.who(CX - 2.4, 0.8, { ry: -P / 2, wear: 0 }).who(CX - 5.4, -1.2, { ry: P / 2, wear: 4 }).who(CX + 1.8, 2.0, { ry: -P / 2, wear: 0 }).who(CX + 4.2, -1.6, { ry: -P / 2, wear: 4 }).who(8.2, -1.0, { ry: P * 0.75 }).who(4.0, 1.6, { ry: P / 2 });
  r.ex(CX - 6.6, 0.6, { ry: P / 2, a: 'Jump', wear: 4 }).ex(CX - 4.0, 2.6, { ry: -P / 2, wear: 0 }).ex(CX - 0.6, -2.4, { ry: -P / 2, wear: 4 }).ex(CX + 5.6, 1.0, { ry: -P / 2, wear: 0 }).ex(CX - 1.4, 3.6, { walk: [CX + 2.6, 3.4], a: 'Run', wear: 0 });
  r.ex(10.6, -4.4, { ry: 0, wear: 7 }).ex(12.6, -1.8, { ry: -P / 2 });
  for (const x of [CX - 4.4, CX - 3.0, CX + 2.8, CX + 4.2]) r.exs(x, 6.2, P, x < CX ? { wear: 0 } : { wear: 4 });
  r.sit(7.4, 4.6, P).exs(8.0, 4.6, P).exs(11.2, 4.6, P, { a: 'Clapping' }).ex(-11.6, 7.5, { walk: [-9.2, 7.5] }).ex(13.0, 0.6, { ry: -P / 2 });
  /* round it: the city; behind, the grass slope of the bowl with people on it and trees along the top */
  const slope: Part[] = [{ g: 'box', p: [0, 1.5, -11.6], s: [40, 0.5, 7.6], c: '#4f9d55', rx: 0.42 }, bx(0, 3.0, -15.2, 40, 0.3, 1.2, '#4a9150')];
  for (let k = 0; k < 14; k++) { const x = -17 + k * 2.6 + ((k * 7) % 3) * 0.4, t = ((k * 5) % 4) / 4, z = -9.4 - t * 4.2, y = 0.55 + t * 1.9, c = ['#c62828', '#1565c0', '#f9a825', '#6a1b9a', '#f4f4f1', '#2e7d32'][k % 6];
    slope.push(bx(x, y, z, 0.9, 0.06, 1.1, ['#e57373', '#90caf9', '#fff59d'][k % 3]), bx(x, y + 0.06, z, 0.4, 0.5, 0.3, c), { g: 'sph', p: [x, y + 0.74, z], s: [0.15, 0.17, 0.15], c: ['#f1c9a5', '#c68e5f', '#8d5a3b'][k % 3] }); }
  for (const x of [-16, -8, 1, 9, 17]) slope.push(cy(x, 3.2, -15.4, 0.22, 2.4, '#6d4c41'), sp(x, 6.6, -15.4, 1.9, '#3f8a47'), sp(x + 0.8, 7.4, -15.2, 1.2, '#4a9e4e'));
  r.far(cityAround(r.side, r.side, { seed: 88, kind: 'arena', keep: at(slope, 0, -(r.side - r.d) / 2) })).far(slope, 0, -(r.side - r.d) / 2); r.fog = AROUND_FOG;
  return r;
}
const umbrellaTop = (x: number, z: number, c: string): Part[] => [cy(x, 2.3, z, 1.15, 0.08, c), cy(x, 2.38, z, 0.6, 0.08, '#f4f4f1'), cy(x, 2.46, z, 0.15, 0.08, c)];
const cart = (body: string, top: string): Part[] => [bx(0, 0.3, 0, 1.2, 0.6, 0.7, body), bx(0, 0.9, 0, 1.3, 0.05, 0.8, top), cy(-0.4, 0, 0.25, 0.15, 0.3, '#15171c'), cy(0.4, 0, 0.25, 0.15, 0.3, '#15171c'), cy(0.3, 0.95, 0, 0.1, 0.22, '#f8bbd0'), cy(0, 0.95, 0, 0.1, 0.22, '#fff59d'), cy(-0.3, 0.95, 0, 0.1, 0.22, '#bcaaa4')];

/** Harbourfront: the lake lookout on the Waterfront Trail */
export function lakeLookout(): Rm {
  const r = new Rm(17,9,5); r.own=true; r.walls='none'; r.lamp=false; r.floor='#b69772';
  const RAIL='#e9edf0',zr=-4.15;
  r.far(harbourWater()); r.fog=[45,165];
  const gull=[sp(0,0,0,.07,'#f8f8f1'),bx(0,0,0,.45,.023,.085,'#f5f5ed')];
  r.move(gull,[-5,3.6,-3.4],[3,4.2,-3.0],7,{mode:'swing'}).move(gull,[6,3.9,-3.6],[-1,3.3,-2.6],9,{mode:'swing',off:.5});
  for (let i = 0; i < 9; i++) r.flat('boardwalk gap', 0, -3.6 + i * 0.95, 17, 0.03, '#a8906c');
  r.flat('bike lane', 0, 2.6, 17, 1.1, '#3f8f6a', 0.02).flat('bike lane line', 0, 2.03, 17, 0.05, '#f7f7f2', 0.03);
  r.put('lookout railing', [bx(0, 1.0, 0, 16.9, 0.07, 0.08, RAIL), bx(0, 0.5, 0, 16.9, 0.05, 0.04, RAIL), ...[-8.4, 8.4, ...Array.from({ length: 11 }, (_, k) => -7.15 + k * 1.5)].map((x) => bx(x, 0, 0, 0.08, 1.0, 0.08, RAIL)), bx(0, 0, -0.17, 16.9, 0.05, 0.24, LAKE)], 0, zr);
  const viewer = (): Part[] => [cy(0, 0, 0, 0.16, 0.06, '#455a64'), cy(0, 0.06, 0, 0.05, 1.1, '#8a9099'), bx(0, 1.16, 0, 0.36, 0.22, 0.3, '#1565c0'), cy(-0.1, 1.27, -0.17, 0.05, 0.05, '#15171c', { rx: P / 2 }), cy(0.1, 1.27, -0.17, 0.05, 0.05, '#15171c', { rx: P / 2 })];
  r.put('coin binoculars', viewer(), -5.6, -3.5).put('coin binoculars', viewer(), 5.2, -3.5);
  /* the yellow umbrellas of the urban beach, each over a pair of deck chairs facing the water */
  const deck = (c: string): Part[] => [bx(0, 0.3, 0.1, 0.6, 0.06, 0.8, c), bx(0, 0.36, -0.36, 0.6, 0.7, 0.06, c, { rx: -0.35 }), bx(-0.27, 0, 0.3, 0.05, 0.3, 0.05, '#8a6442'), bx(0.27, 0, 0.3, 0.05, 0.3, 0.05, '#8a6442'), bx(-0.27, 0, -0.2, 0.05, 0.3, 0.05, '#8a6442'), bx(0.27, 0, -0.2, 0.05, 0.3, 0.05, '#8a6442')];
  for (const x of [-3.0, 0.8]) { r.put('umbrella pole', [cy(0, 0, 0, 0.05, 2.3, '#8a9099'), cy(0, 0, 0, 0.3, 0.06, '#8d8f94')], x, -1.4).ceil('yellow umbrella', umbrellaTop(x, -1.4, '#fdd835')); r.put('deck chair', deck('#f4f4f1'), x - 0.85, -1.5, P).put('deck chair', deck('#f4f4f1'), x + 0.85, -1.5, P); }
  for (const x of [-6.6, 3.9]) r.put('seating bench', benchBack(2.0, '#a67c52'), x, 0.4, P);
  r.put('bike rental rack', [bx(0, 0.5, -0.25, 3.4, 0.06, 0.06, '#8a9099'), bx(-1.7, 0, -0.25, 0.06, 0.56, 0.06, '#8a9099'), bx(1.7, 0, -0.25, 0.06, 0.56, 0.06, '#8a9099'), ...[-1.2, -0.4, 0.4, 1.2].flatMap((x) => at(bike(), x, 0.3))], -5.4, 3.5);
  r.put('rental kiosk', [...counter(1.6, 0.6, 1.0, '#1565c0', '#e9edf0'), bx(0, 1.05, 0, 0.3, 0.3, 0.3, '#15171c'), bx(0, 0.4, 0.303, 1.1, 0.36, 0.006, '#fff59d')], -2.2, 3.8).put('ice cream cart', cart('#f8bbd0', '#f4f4f1'), 6.6, 3.6, -P / 2);
  r.put('trail map board', [bx(-0.6, 0, 0, 0.06, 0.5, 0.06, '#8a9099'), bx(0.6, 0, 0, 0.06, 0.5, 0.06, '#8a9099'), bx(0, 0.5, 0, 1.4, 1.3, 0.06, '#f4f4f1'), bx(0, 0.7, 0.033, 1.1, 0.9, 0.006, '#9fd8ff'), bx(0, 1.66, 0.033, 1.1, 0.1, 0.006, '#1565c0')], 2.2, 3.9);
  r.put('lamp post', [bx(0, 0, 0, 0.1, 3.6, 0.1, '#4a5560'), bx(0, 3.42, 0.25, 0.28, 0.08, 0.5, '#fff3c4', { glow: true })], -8.0, -3.6).put('lamp post', [bx(0, 0, 0, 0.1, 3.6, 0.1, '#4a5560'), bx(0, 3.42, 0.25, 0.28, 0.08, 0.5, '#fff3c4', { glow: true })], 8.0, -3.6);
  r.who(-2.2, 3.0, { staff: true, ry: 0 }).who(7.3, 3.6, { staff: true, ry: -P / 2 });
  r.who(-5.6, -2.7, { ry: P }).who(1.6, -3.3, { ry: P }).sit(-3.85, -1.45, P).sit(-6.6, 0.45, P).who(5.2, -2.7, { ry: P }).who(5.6, 3.6, { ry: P / 2 });
  r.exs(-2.15, -1.45, P).exs(1.65, -1.45, P).exs(4.3, 0.45, P).ex(-0.8, -3.3, { ry: P }).ex(3.4, -3.3, { ry: P, a: 'Clapping' }).ex(-7.0, 2.6, { walk: [7.2, 2.6], a: 'Run' }).ex(6.4, 1.5, { walk: [-6.6, 1.6] }).ex(-4.4, 2.9, { ry: P });
  return r;
}

/** Port Credit: the Harbour Cruises dock */
export function cruiseDock(): Rm {
  const r = new Rm(17, 9, 5); r.own = true; r.walls = 'none'; r.lamp = false; r.wall = '#6f93ad'; r.floor = '#8d8f94'; r.light = { amb: 1.25, point: 7, tint: '#fff4dc' };
  r.flat('dock edge stripe', 0, -2.75, 17, 0.2, '#fdd835', 0.02).flat('gangway', -1.4, -2.55, 1.3, 0.7, '#b8bec6', 0.03).flat('queue line', 5.6, 3.1, 0.08, 2.0, '#f7f7f2', 0.02);
  /* the tour boat alongside: white hull with a blue stripe, a cabin with a row of windows, an open top deck with a rail, a red funnel */
  const boat: Part[] = [bx(0, 0, 0, 10.4, 0.9, 1.3, '#f4f4f1'), bx(0, 0.3, 0.655, 10.4, 0.2, 0.01, '#1565c0'), bx(-1.0, 0.9, -0.1, 6.0, 1.2, 1.0, '#e9edf0'), ...[-3.4, -2.2, -1.0, 0.2, 1.4].map((x) => bx(x, 1.35, 0.405, 0.8, 0.5, 0.01, '#9fd8ff', { glow: true })),
    bx(-1.0, 2.1, -0.1, 6.2, 0.08, 1.1, '#8a9099'), bx(-1.0, 2.18, 0.42, 6.2, 0.5, 0.04, '#cfd3d8'), cy(-3.2, 2.18, -0.1, 0.28, 0.8, '#c62828'), bx(4.6, 0.9, 0, 0.06, 0.6, 1.2, '#cfd3d8'), bx(3.2, 0.9, 0.6, 2.8, 0.6, 0.05, '#cfd3d8'), cy(4.9, 0.9, 0, 0.03, 1.6, '#8a9099'), bx(4.66, 2.2, 0, 0.5, 0.3, 0.02, '#c62828')];
  r.put('tour boat', [...boat,...dockFittings()], -2.6, -3.75);
  const bollard = (): Part[] => [cy(0, 0, 0, 0.16, 0.5, '#22252b'), cy(0, 0.5, 0, 0.22, 0.08, '#22252b')];
  for (const x of [-7.6, -4.0, 0.4, 3.4]) r.put('mooring bollard', bollard(), x, -2.3);
  r.put('ticket booth', [...counter(2.2, 0.7, 1.05, '#f4f4f1', '#1565c0'), bx(-1.0, 1.1, -0.2, 0.08, 1.3, 0.08, '#8a9099'), bx(1.0, 1.1, -0.2, 0.08, 1.3, 0.08, '#8a9099'), bx(0, 2.4, 0, 2.6, 0.5, 1.1, '#1565c0'), bx(0, 2.5, 0.555, 2.0, 0.26, 0.01, '#f7f7f2'), bx(0.6, 1.1, 0, 0.3, 0.24, 0.3, '#15171c')], 5.6, 1.4);
  r.put('departure board', [bx(-0.7, 0, 0, 0.06, 0.6, 0.06, '#8a9099'), bx(0.7, 0, 0, 0.06, 0.6, 0.06, '#8a9099'), bx(0, 0.6, 0, 1.6, 1.4, 0.06, '#101418'), ...[0, 1, 2, 3].map((k) => bx(-0.1, 1.7 - k * 0.3, 0.033, 1.1, 0.12, 0.006, ['#ffb300', '#39e58c', '#39e58c', '#ff5a36'][k], { glow: true }))], -6.6, 3.6);
  for (const x of [-3.4, -0.6]) r.put('waiting bench', benchBack(2.2, '#1565c0'), x, 2.2, P);
  r.put('life ring stand', [bx(0, 0, 0, 0.08, 1.7, 0.08, '#e9edf0'), bx(0, 0.85, 0.05, 0.7, 0.8, 0.03, '#f4f4f1'), cy(0, 1.25, 0.09, 0.3, 0.04, '#ff6d00', { rx: P / 2 }), cy(0, 1.25, 0.1, 0.16, 0.04, '#f4f4f1', { rx: P / 2 })], 7.6, -2.2);
  r.put('flag pole', [cy(0, 0, 0, 0.05, 4.4, '#cfd3d8'), bx(0.42, 3.7, 0, 0.8, 0.5, 0.02, '#c62828'), bx(0.42, 3.7, 0.012, 0.36, 0.5, 0.004, '#f7f7f2')], -7.9, -0.4).put('rope coil', [cy(0, 0, 0, 0.3, 0.14, '#c9a36b'), cy(0, 0.14, 0, 0.22, 0.1, '#b98f62')], 2.0, -1.9).put('luggage cooler', [bx(0, 0, 0, 0.6, 0.4, 0.4, '#1e88e5'), bx(0, 0.4, 0, 0.62, 0.06, 0.42, '#f4f4f1')], -1.9, 3.6);
  r.move([sp(0, 0, 0, 0.07, '#ffffff'), bx(0, 0, 0, 0.36, 0.02, 0.08, '#ffffff')], [2, 3.8, -3.2], [7, 4.3, -2.8], 8, { mode: 'swing' });
  r.who(5.6, 0.6, { staff: true, ry: 0 }).who(-0.6, -2.0, { staff: true, ry: P / 2 });
  r.who(5.6, 2.3, { ry: P }).who(5.6, 3.0, { ry: P }).sit(-3.4, 2.25, P).who(-1.4, -1.6, { ry: P }).who(-6.6, 2.8, { ry: 0 });
  r.ex(5.6, 3.7, { ry: P, hold: 'bag' }).exs(-2.8, 2.25, P).exs(-0.6, 2.25, P).ex(1.2, -3.75, { y: 0.9, on: true, ry: 0 }).ex(2.2, -3.75, { y: 0.9, on: true, ry: 0, a: 'Clapping' }).ex(-5.2, -3.85, { y: 2.18, on: true, ry: 0 }).ex(-2.2, -3.85, { y: 2.18, on: true, ry: 0 }).ex(-6.4, 0.6, { walk: [3.2, 0.2] });
  return r;
}

/** Woodbine Beach */
export function beachShore(): Rm {
  const r = new Rm(28, 16, 5); r.own = true; r.walls = 'none'; r.lamp = false;
  r.floor = '#ead6ad'; r.light = { amb: 1.28, point: 4, tint: '#fff8e7' };
  r.fog = [65, 230];
  r.far(woodbineCoast());
  r.put('shore access mat',beachAccess(),0,0,0,'flat');
  const ring = (c: string): Part[] => [cy(0, 0, 0, 0.42, 0.14, c), cy(0, 0.14, 0, 0.3, 0.02, '#4f9fc4')];
  ([[-5.6, -3.4, '#ef5350'], [-2.4, -3.8, '#fdd835'], [1.4, -3.3, '#66bb6a'], [5.0, -3.7, '#ab47bc']] as [number, number, string][]).forEach(([x, z, c]) => r.put('swim ring', ring(c), x, z));
  /* the lifeguard station: a white hut on stilts with a red roof and a ramp */
  r.put('lifeguard station', [...[[-0.8, -0.8], [0.8, -0.8], [-0.8, 0.8], [0.8, 0.8]].map(([x, z]) => bx(x, 0, z, 0.12, 1.2, 0.12, '#f4f4f1')), bx(0, 1.2, 0, 2.0, 0.1, 2.0, '#f4f4f1'), bx(0, 1.3, -0.5, 1.8, 1.1, 0.9, '#f7f7f2'), bx(0, 2.4, -0.5, 2.1, 0.14, 1.2, '#c62828'), bx(0, 1.3, 0.94, 2.0, 0.5, 0.05, '#f4f4f1'), bx(0, 1.7, -0.04, 0.9, 0.5, 0.01, '#9fd8ff', { glow: true }), bx(0.5, 1.3, 0.5, 0.3, 0.3, 0.3, '#ff6d00')], -6.4, 0.2);
  const lounger = (c: string): Part[] => [bx(0, 0, 0.1, 0.7, 0.3, 1.7, '#f4f4f1'), bx(0, 0.3, -0.62, 0.7, 0.5, 0.1, '#f4f4f1', { rx: -0.45 }), bx(0, 0.3, 0.3, 0.6, 0.05, 1.0, c)];
  beachUmbrellas.forEach(({x,z,color:c}) => {
    r.put('umbrella pole', [cy(0, 0, 0, 0.05, 2.3, '#8a9099')], x, z).ceil('beach umbrella', [cy(x,2.34,z,.08,.12,c)]); r.put('lounger', lounger(c), x - 0.85, z + 0.2, P).put('lounger', lounger(c), x + 0.85, z + 0.2, P);
  });
  r.flat('beach towel', -5.2, 3.6, 0.9, 1.8, '#26c6da', 0.02).flat('beach towel', 1.6, 3.4, 0.9, 1.8, '#ec407a', 0.02).flat('beach towel', 2.9, 3.7, 0.9, 1.8, '#ff8a65', 0.02);
  /* beach volleyball on the right: two posts, a net, court lines of tape, a ball in the air */
  r.flat('volleyball court line', 5.4, -1.2, 4.4, 0.06, '#1565c0', 0.02).flat('volleyball court line', 5.4, 2.4, 4.4, 0.06, '#1565c0', 0.02).flat('volleyball court line', 3.2, 0.6, 0.06, 3.6, '#1565c0', 0.02).flat('volleyball court line', 7.6, 0.6, 0.06, 3.6, '#1565c0', 0.02);
  r.put('volleyball net', [bx(-2.3, 0, 0, 0.08, 2.3, 0.08, '#6d4c41'), bx(2.3, 0, 0, 0.08, 2.3, 0.08, '#6d4c41'), ...Array.from({length:24},(_,i)=>bx(-2.27+i*.197,1.4,0,.017,.82,.018,'#596069')), ...Array.from({length:5},(_,i)=>bx(0,1.4+i*.16,0,4.6,.017,.018,'#596069')), bx(0, 2.2, 0, 4.6, 0.06, 0.03, '#ffffff')], 5.4, 0.6);
  r.move([sp(0, 0, 0, 0.14, '#fff59d')], [4.6, 2.0, -0.4], [6.0, 2.9, 1.7], 1.5, { mode: 'swing' });
  r.put('rental stand', [...counter(1.8, 0.6, 1.0, '#00897b', '#f4f4f1'), ...[0, 1, 2].map((k) => cy(-0.6 + k * 0.6, 1.05, 0, 0.05, 0.9, ['#ef5350', '#42a5f5', '#ffee58'][k])), bx(0, 0.4, 0.303, 1.2, 0.36, 0.006, '#fff59d')], 0.2, 3.9, 0).put('cooler', [bx(0, 0, 0, 0.6, 0.4, 0.4, '#1e88e5'), bx(0, 0.4, 0, 0.62, 0.06, 0.42, '#f4f4f1')], -1.4, 1.6);
  r.put('sandcastle', [bx(0, 0, 0, 0.7, 0.3, 0.7, '#d6c08c'), cy(-0.22, 0.3, -0.22, 0.12, 0.3, '#d6c08c'), cy(0.22, 0.3, 0.22, 0.12, 0.3, '#d6c08c'), cy(0, 0.3, 0, 0.14, 0.45, '#d6c08c'), bx(0.05, 0.75, 0, 0.14, 0.1, 0.01, '#c62828')], -0.6, -0.95).put('beach ball', [sp(0, 0.22, 0, 0.22, '#ef5350'), cy(0, 0.2, 0, 0.225, 0.06, '#f4f4f1')], 2.4, -1.6);
  r.put('boardwalk bench', benchBack(2.0, '#a67c52'), -6.6, 4.2).put('trash bin', [cy(0, 0, 0, 0.24, 0.8, '#4a5560')], 7.9, 4.2);
  const swim = (x: number, z: number, ry = 0): Stand => ({ x, z, y: -0.75, ry, on: true });
  r.who(-6.4, 0.6, { staff: true, y: 1.3, on: true, ry: P }).who(0.2, 3.2, { staff: true, ry: 0 });
  r.stand.push(swim(-5.6, -3.4), swim(1.4, -3.3, 0.5)); r.sit(-11.05, .8, P).who(4.4, -0.3, { ry: 0, a: 'Jump' }).who(6.4, 1.6, { ry: P }).who(-1.2, -2.7, { ry: P });
  r.extras.push(swim(-2.4, -3.8, -0.4), swim(5.0, -3.7)); r.exs(-9.35, .8, P).exs(1.05, 0.7, P).exs(-4.25, 3.1, P).exs(-6.6, 4.2, 0).ex(6.6, -0.4, { ry: 0 }).ex(4.6, 1.8, { ry: P, a: 'Jump' }).ex(-7.6, -1.6, { walk: [2.6, -2.6] }).ex(1.6, 2.2, { ry: P / 2, a: 'Clapping' });
  return r;
}

/** Casa Loma: the great hall */
export function castleHall(): Rm {
  const r = new Rm(15, 9.5, 6.5); r.own = true; r.wall = '#a39a8c'; r.floor = '#5a4030'; r.lamp = false; r.light = { amb: 1.05, point: 8, tint: '#ffe2b0' };
  const OAK = '#5d3f2b', STONE = '#8f877b';
  for (const x of [-1.6, 1.6, 4.8]) { r.back('gothic window', x, 3.6, 1.5, 3.4, SKY, { glow: true }, 0.04).back('window tracery', x, 3.6, 0.1, 3.3, STONE, {}, 0.09).back('window tracery', x, 4.3, 1.4, 0.1, STONE, {}, 0.085).back('window arch', x, 5.45, 1.9, 0.3, STONE, {}, 0.1); }
  r.back('stone course', 0, 1.4, 14.8, 0.12, STONE, {}, 0.03).back('heraldic banner', 3.2, 3.4, 0.7, 2.4, '#8d1c1c', {}, 0.06).back('heraldic banner', 0, 3.4, 0.7, 2.4, '#134a8e', {}, 0.065).back('oak panelling', 1.6, 0.7, 8.6, 1.3, OAK, {}, 0.02);
  r.flat('red carpet', 1.4, 1.2, 2.2, 6.6, '#8d1c1c', 0.012).flat('carpet border', 0.25, 1.2, 0.1, 6.6, '#d4af37', 0.02).flat('carpet border', 2.55, 1.2, 0.1, 6.6, '#d4af37', 0.02);
  // https://www.google.com/maps/search/?api=1&query=Casa+Loma+Toronto
  // https://casaloma.ca/privateevents/ — the Great Hall's oak-beamed ceiling and tall bay window.
  for(const z of [-3.4,-.4,2.6]){
    const frame:Part[]=[bx(0,6.22,z,14.55,.19,.22,OAK)];
    for(const side of [-1,1]) frame.push(bx(side*6.12,5.18,z,2.15,.18,.22,OAK,{rz:side*-.72}),
      bx(side*7.08,4.72,z,.15,1.54,.22,OAK));
    r.ceil('oak hammerbeam',frame);
  }
  /* the grand staircase climbing along the back-left corner: eight oak steps, a stone balustrade, a landing */
  r.put('grand staircase', [...Array.from({ length: 8 }, (_, k) => bx(-1.4 + k * 0.4, 0, 0, 0.4, 0.25 * (k + 1), 2.2, k % 2 ? OAK : '#6b4a36')), bx(-1.4 + 3.6, 0, 0, 1.2, 2.0, 2.2, '#6b4a36'), bx(0.2, 0.95, 1.06, 3.6, 0.9, 0.08, STONE, { rz: 0.56 }), bx(2.2, 2.0, 1.06, 1.2, 0.9, 0.08, STONE)], -4.6, -3.6, P);
  const armour = (): Part[] => [bx(0, 0, 0, 0.8, 0.3, 0.8, STONE), bx(-0.12, 0.3, 0, 0.16, 0.8, 0.2, '#b8bec6'), bx(0.12, 0.3, 0, 0.16, 0.8, 0.2, '#b8bec6'), bx(0, 1.1, 0, 0.5, 0.65, 0.3, '#cfd3d8'), sp(0, 1.95, 0, 0.17, '#b8bec6'), bx(0, 2.1, 0, 0.06, 0.2, 0.2, '#c62828'), bx(-0.34, 1.15, 0, 0.12, 0.6, 0.16, '#b8bec6'), bx(0.34, 1.15, 0, 0.12, 0.6, 0.16, '#b8bec6'), cy(0.42, 0.3, 0.1, 0.025, 1.9, '#8a9099')];
  r.put('suit of armour', armour(), -0.6, -3.9).put('suit of armour', armour(), 3.4, -3.9);
  /* the pipe organ in the back-right corner */
  r.put('pipe organ', [bx(0, 0, 0.2, 2.2, 1.1, 0.9, OAK), bx(0, 1.1, 0.35, 1.8, 0.1, 0.5, '#f4f4f1'), bx(0, 1.1, -0.2, 2.4, 0.3, 0.3, OAK), ...Array.from({ length: 9 }, (_, k) => cy(-1.0 + k * 0.25, 1.4, -0.2, 0.09, 1.2 + (4 - Math.abs(k - 4)) * 0.45, '#d4af37'))], 6.0, -3.9).put('organ bench', benchSeat(1.2, OAK), 6.0, -2.8);
  r.put('fireplace', [bx(0, 0, 0, 2.4, 1.6, 0.6, STONE), bx(0, 1.6, 0, 2.8, 0.14, 0.7, '#6d655b'), bx(0, 0.1, 0.303, 1.3, 1.0, 0.006, '#22252b'), bx(0, 0.14, 0.31, 0.8, 0.4, 0.006, '#ff8a3d', { glow: true }), bx(0, 1.74, 0, 0.8, 0.9, 0.5, STONE)], r.L + 0.37, 0.4, P / 2);
  const highChair = (): Part[] => [bx(0, 0.42, 0, 0.5, 0.08, 0.5, '#8d1c1c'), bx(0, 0.5, -0.22, 0.5, 0.95, 0.06, OAK), ...[[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([i, k]) => bx(i * 0.2, 0, k * 0.2, 0.06, 0.42, 0.06, OAK))];
  r.put('banquet table', [...table(3.6, 1.1, 0.78, OAK, OAK), cy(-1.0, 0.78, 0, 0.05, 0.4, '#d4af37'), cy(1.0, 0.78, 0, 0.05, 0.4, '#d4af37'), sp(-1.0, 1.24, 0, 0.05, '#fff3c4', { glow: true }), sp(1.0, 1.24, 0, 0.05, '#fff3c4', { glow: true }), bx(0, 0.78, 0, 0.5, 0.1, 0.3, '#cfd3d8')], -3.4, 1.6);
  for (const x of [-4.6, -3.4, -2.2]) { r.put('high-backed chair', highChair(), x, 0.7).put('high-backed chair', highChair(), x, 2.5, P); }
  r.put('velvet rope', ropeLine(3.2, '#8d1c1c'), 1.4, -3.0).put('display case', [bx(0, 0, 0, 1.2, 0.9, 0.6, OAK), bx(0, 0.9, 0, 1.16, 0.4, 0.56, '#fff3c4', { glow: true }), bx(0, 1.3, 0, 1.2, 0.03, 0.6, '#8a9099')], 4.8, 0.2).put('display case', [bx(0, 0, 0, 1.2, 0.9, 0.6, OAK), bx(0, 0.9, 0, 1.16, 0.4, 0.56, '#fff3c4', { glow: true }), bx(0, 1.3, 0, 1.2, 0.03, 0.6, '#8a9099')], 4.8, 2.0);
  r.put('tour desk', [...counter(1.8, 0.6, 1.05, OAK, '#8d1c1c'), bx(0.4, 1.1, 0, 0.3, 0.24, 0.3, '#15171c')], -5.6, 4.0).put('bench', benchSeat(1.8, OAK), 1.4, 4.2).put('potted fern', plant(1.2), 6.9, -1.4);
  const chandelier = (x: number, z: number): Part[] => [cy(x, 5.2, z, 0.03, 1.3, '#8a6442'), cy(x, 5.1, z, 0.9, 0.08, '#d4af37'), ...Array.from({ length: 8 }, (_, k) => sp(x + Math.cos(k * P / 4) * 0.85, 5.3, z + Math.sin(k * P / 4) * 0.85, 0.09, '#fff3c4', { glow: true }))];
  r.ceil('chandelier', [...chandelier(-3.4, 1.6), ...chandelier(3.0, 0.6)]);
  r.who(-5.6, 3.3, { staff: true, ry: 0 }).who(1.4, -2.1, { staff: true, ry: 0 });
  r.who(-0.6, -2.9, { ry: P }).who(3.4, -2.9, { ry: P }).who(4.8, 1.1, { ry: P / 2 }).sit(-3.4, 2.5, P).who(0.6, 0.9, { ry: P }).who(2.2, 0.4, { ry: P });
  r.exs(-4.6, 0.7, 0).exs(-2.2, 0.7, 0).exs(6.0, -2.8, P).exs(1.4, 4.2, 0).ex(1.6, 1.8, { ry: P }).ex(5.9, 1.1, { ry: -P / 2 }).ex(-1.4, 3.6, { walk: [3.6, 3.3] }).ex(-6.4, 2.6, { ry: P / 2 });
  return r;
}

/** The University of Toronto: Front Campus (rebuilt 2026-11-28 from what the place really is: the oval lawn of King's College Circle on its ring of granite paving,
 *  University College — the 1850s stone building with its square tower — across the north end, Convocation Hall's dome and the Soldiers' Tower beyond).
 *  A class is being taught out on the lawn, people read at tables under the maples, a frisbee goes back and forth; you still study here (the night-school mechanic). */
export function lectureHall(): Rm {
  const r = new Rm(28, 16, 7); r.own = true; r.walls = 'none'; r.wall = '#c9b99a'; r.floor = '#b9b3a8'; r.lamp = false; r.light = { amb: 1.3, point: 8, tint: '#fff8ea' };
  const WOOD = '#8a6442', NAVY = '#1e3765', STONE = '#c9b99a', SLATE = '#6f7780', GLASS = '#3d5a73';
  /* the lawn: an oval (two overlapping rectangles of the same green), mown in stripes, with the path that crosses it to the college door */
  r.flat('campus lawn', 0, 1.6, 20, 9.6, '#4f9d55', 0.012).flat('campus lawn', 0, 1.6, 23.6, 6.4, '#4f9d55', 0.012);
  for (const x of [-9, -3, 3, 9]) r.flat('mown stripe', x, 1.6, 3, 6.2, '#58a85d', 0.016);
  r.flat('stone path', 0, 1.6, 1.3, 9.6, '#d8d2c6', 0.02);
  /* University College across the back: the long stone front, the tower over the door, a pavilion at each end, slate roofs, tall windows, two blue banners */
  r.put('University College', [...collegeArch(),bx(0, 0, 0, 22, 4.2, 2.0, STONE), bx(0, 4.2, 0, 22.3, 0.4, 2.3, SLATE), bx(0, 0, 0.1, 4, 6.5, 2.4, '#d3c4a6'), bx(0, 6.5, 0.1, 2.8, 0.3, 1.6, SLATE),
    bx(-9.8, 0, 0.25, 3, 5, 2.4, '#d3c4a6'), bx(9.8, 0, 0.25, 3, 5, 2.4, '#d3c4a6'), bx(-9.8, 5, 0.25, 3.3, 0.35, 2.7, SLATE), bx(9.8, 5, 0.25, 3.3, 0.35, 2.7, SLATE),
    bx(0, 0, 1.32, 1.6, 2.5, 0.05, '#5d4037'), bx(0, 3.4, 1.32, 1.0, 1.4, 0.04, GLASS), bx(0, 5.2, 1.32, 0.9, 0.9, 0.04, '#f4f4f1'),
    ...[-7.2, -5.6, -4.0, 4.0, 5.6, 7.2].map((x) => bx(x, 1.3, 1.02, 0.8, 1.9, 0.04, GLASS)), ...[-2.9, 2.9].map((x) => bx(x, 1.0, 1.03, 0.6, 2.6, 0.03, NAVY)),
    ...[-9.8, 9.8].map((x) => bx(x, 1.6, 1.47, 1.2, 2.2, 0.04, GLASS))], 0, -6.8);
  const maple = (s: number, c: string): Part[] => [cy(0, 0, 0, 0.16 * s, 1.9 * s, '#6d4c41'), sp(0, 2.9 * s, 0, 1.5 * s, c), sp(0.6 * s, 3.6 * s, 0.2, 1.0 * s, c), sp(-0.5 * s, 3.5 * s, -0.3, 0.9 * s, c)];
  r.put('maple tree', maple(1.1, '#c9532a'), 11.6, -2.8).put('maple tree', maple(1.15, '#3f9a45'), -11.6, 5.0).put('maple tree', maple(0.95, '#d98a2b'), 4.4, 5.6);
  const lamp = (): Part[] => [cy(0, 0, 0, 0.07, 3.2, '#22252b'), sp(0, 3.35, 0, 0.2, '#fff3c4', { glow: true })];
  r.put('lamp post', lamp(), -13.2, -4.6).put('lamp post', lamp(), 13.4, -5.2).put('lamp post', lamp(), 13.2, 6.8);
  /* the class on the lawn: a lectern and a whiteboard on legs, three files of benches facing them */
  r.put('Lectern', [bx(0, 0, 0, 0.7, 1.1, 0.5, WOOD), bx(0, 1.1, 0.02, 0.76, 0.05, 0.56, '#5d4037'), bx(0, 1.15, 0, 0.34, 0.02, 0.24, '#b8bec6')], -8.9, 1.2, P / 2);
  r.put('whiteboard', [bx(-0.9, 0, 0, 0.06, 2.0, 0.06, '#8a9099'), bx(0.9, 0, 0, 0.06, 2.0, 0.06, '#8a9099'), bx(0, 0.9, 0, 2.2, 1.2, 0.05, '#f4f8ff'), bx(-0.3, 1.6, 0.03, 1.0, 0.08, 0.01, NAVY), bx(0.2, 1.3, 0.03, 1.4, 0.06, 0.01, '#5d6b7a')], -10.8, 1.2, P / 2);
  const files = [-6.6, -4.4, -2.2], rowsZ = [0.0, 2.6];
  for (const x of files) for (const z of rowsZ) r.put('lawn bench', benchSeat(2.2, WOOD), x, z, -P / 2); /* roomUse.ts: you can sit on one */
  /* reading under the maples: two tables with lamps and books, a cart of library books */
  const rtable = (): Part[] => [...table(1.4, 0.8, 0.74, '#c9a36b', WOOD), bx(-0.3, 0.74, 0, 0.3, 0.05, 0.22, '#8d1c1c'), bx(0.25, 0.74, 0.1, 0.26, 0.04, 0.2, NAVY), ...at(chair(NAVY), -0.3, 0.75, P), ...at(chair(NAVY), -0.3, -0.75)];
  r.put('reading table', rtable(), 7.6, 3.2).put('reading table', rtable(), 10.8, 5.4);
  r.put('bookshelf', shelf(2.0, 1.6, 0.4, WOOD, ['#8d1c1c', '#1e3765', '#2e5d4b', '#c9a36b', '#5d4037'], 4), 12.9, 1.0, -P / 2);
  r.put('welcome tent', [...table(2.2, 0.8, 0.78, NAVY, '#8a9099'), bx(-1.2, 0, -0.5, 0.06, 2.4, 0.06, '#8a9099'), bx(1.2, 0, -0.5, 0.06, 2.4, 0.06, '#8a9099'), bx(-1.2, 0, 0.5, 0.06, 2.4, 0.06, '#8a9099'), bx(1.2, 0, 0.5, 0.06, 2.4, 0.06, '#8a9099'), bx(0, 2.4, 0, 2.7, 0.12, 1.3, NAVY), bx(0, 0.82, 0.1, 0.5, 0.3, 0.3, '#f4f4f1')], -2.0, 6.2);
  r.put('bike rack', [bx(0, 0.4, 0, 2.4, 0.05, 0.05, '#8a9099'), ...[-1, 0, 1].flatMap((k) => [wheelPart(k * 0.8, 0.33, -0.35), wheelPart(k * 0.8, 0.33, 0.35), bx(k * 0.8, 0.5, 0, 0.05, 0.3, 0.8, ['#c62828', '#1565c0', '#2e7d32'][k + 1])])], 7.4, -4.2);
  /* a frisbee going back and forth on the east half of the lawn */
  r.move([{ g: 'cyl', p: [0, 0, 0], s: [0.14, 0.03, 0.14], c: '#ff7043' }], [4.6, 1.5, -1.4], [9.0, 1.7, -0.6], 1.6, { mode: 'swing' });
  r.who(-9.7, 1.2, { staff: true, ry: P / 2 }).who(-2.0, 7.1, { staff: true, ry: P });
  r.who(1.6, -4.4, { ry: 0 }).who(-1.2, 4.2, { ry: P }).who(12.0, 1.0, { ry: P / 2 }).who(6.4, 6.0, { ry: -P / 2 });
  const onBench = (x: number, z: number, k: number, o: Partial<Stand> = {}): Stand => ({ x, z: z + (k - 1) * 0.7, ry: -P / 2, a: 'Sitting', on: true, ...o });
  files.forEach((x, i) => rowsZ.forEach((z, j) => [0, 1, 2].forEach((k) => { const s = onBench(x, z, k, (i + j + k) % 5 === 0 ? { a: 'Clapping' } : {}); if ((i * 2 + j) < 5 && k === 1) r.stand.push(s); else r.extras.push(s); })));
  r.exs(7.3, 3.95, P).exs(7.3, 2.45, 0).exs(10.5, 6.15, P).exs(10.5, 4.65, 0);
  r.ex(4.2, -1.4, { ry: P / 2 }).ex(9.5, -0.6, { ry: -P / 2, a: 'Jump' }).ex(-2.0, 5.0, { ry: 0 }).ex(-12.6, 7.5, { walk: [-4.2, 7.5] }).ex(0.0, -3.6, { walk: [0.0, 0.4] }).ex(-11.6, -4.4, { ry: 0 }).ex(5.2, -4.4, { ry: P / 2 });
  /* round it: the city, with Convocation Hall's copper dome to the west and the Soldiers' Tower at Hart House to the east */
  const hall = at([cy(0, 0, 0, 8.5, 7.5, STONE), { g: 'sph', p: [0, 7.5, 0], s: [8.5, 4.6, 8.5], c: '#7fae9a' }, cy(0, 11.6, 0, 1.0, 1.6, '#7fae9a'), ...[-1, 0, 1].map((k) => cy(k * 3.2, 0, 8.3, 0.45, 6, '#e3d9c8'))], -34, -6);
  const tower2 = at([bx(0, 0, 0, 5, 24, 5, '#b8a888'), bx(0, 24, 0, 5.6, 1.2, 5.6, SLATE), bx(-9, 0, 2, 13, 7, 8, '#b8a888'), bx(-9, 7, 2, 13.4, 0.8, 8.4, SLATE), bx(0, 17, 2.56, 1.6, 2.4, 0.06, '#f4f4f1')], 36, -12);
  r.far(cityAround(r.side, r.side, { seed: 73, keep: [...hall, ...tower2] })).far(hall).far(tower2);
  r.fog = AROUND_FOG;
  return r;
}

// St. Lawrence Market: the main hall (2026-11-28, rebuilt from what was looked up: a red-brick market building of 1902 whose upper level is one open hall
// running the full length under a big roof, windows down the sides, more than a hundred vendors of produce, meat, fish, cheese, baked goods).
// A long hall, 26 m by 12: a brick back wall with tall arched windows, steel roof trusses with hanging lamps and banners, a row of stalls along the wall,
// two island rows down the middle, the fishmonger, the butcher and the cheese counter at the east end, and along the front the grill that sells peameal bacon
// sandwiches, a bakery case, flowers, coffee and fruit. Stall names are generic on purpose: no real vendor is named.
import { P, bx, cy, sp, el, Rm, type Part } from '../roomKit';

const WOOD = '#8d6e63', TOP = '#cfd8dc', BRICK = '#a8553e';
const VEG = ['#43a047', '#7cb342', '#e53935', '#fb8c00', '#fdd835', '#8e24aa', '#f4f4f1', '#c0ca33', '#d84315', '#66bb6a'];
/** A produce stall: a wooden table, six heaps (boxes are bunches of greens, balls are fruit), a price card, a scale */
function stall(k: number, w = 2.0, d = 0.9): Part[] {
  return [bx(0, 0, 0, w, 0.75, d, WOOD), bx(0, 0.75, 0, w + 0.06, 0.04, d + 0.06, TOP),
    ...[0, 1, 2, 3, 4, 5].map((i): Part => { const x = -w / 2 + 0.36 + (i % 3) * ((w - 0.72) / 2), z = (i < 3 ? -1 : 1) * d * 0.22, c = VEG[(k * 3 + i * 7) % VEG.length];
      return (i + k) % 3 === 0 ? { g: 'sph', p: [x, 0.93, z], s: [0.2, 0.15, 0.17], c } : bx(x, 0.79, z, 0.5, 0.16 + ((i + k) % 2) * 0.06, d * 0.36, c); }),
    bx(-w / 2 + 0.2, 0.79, d / 2 - 0.06, 0.24, 0.16, 0.02, '#fffde7'), bx(w / 2 - 0.22, 0.79, -d / 2 + 0.2, 0.26, 0.05, 0.22, '#cfd3d8')];
}
/** A striped awning on two posts over a stall of width w */
const awning = (w: number, c: string): Part[] => [bx(-w / 2 + 0.05, 0.79, -0.4, 0.05, 1.5, 0.05, '#8a9099'), bx(w / 2 - 0.05, 0.79, -0.4, 0.05, 1.5, 0.05, '#8a9099'), bx(0, 2.29, -0.1, w + 0.2, 0.06, 0.9, c), bx(0, 2.2, 0.36, w + 0.2, 0.2, 0.04, '#fffde7')];

export function stLawrenceHall(): Rm {
  const r = new Rm(26, 12, 7); r.own = true; r.wall = BRICK; r.floor = '#b8b0a2'; r.lamp = false; r.light = { amb: 1.25, point: 9, tint: '#fff6e0' };
  /* the brick wall: five tall windows with stone sills, a painted band of vendor signs under them */
  for (const x of [-10, -5, 0, 5, 10]) r.back('market window', x, 4.6, 2.2, 2.8, '@sky', { glow: true }, 0.04).back('window sill', x, 3.1, 2.6, 0.16, '#e3d9c8', {}, 0.1).back('window arch', x, 6.15, 2.6, 0.3, '#e3d9c8', {}, 0.08);
  const xs = [-11, -8.4, -5.8, -3.2, -0.6, 2.0, 4.6, 7.2, 9.8], SIGN = ['#2e7d32', '#c62828', '#1e3765', '#8d6e63'];
  xs.forEach((x, i) => { r.put('Veggie stall', stall(i), x, -4.85); r.back('price sign', x, 2.4, 1.8, 0.4, SIGN[i % 4]).back('Price tag text', x, 2.4, 1.2, 0.14, '#fffde7', {}, 0.09); });
  /* two island rows down the hall, stalls back to back with the aisle between the rows */
  const isl = [-10.4, -7.8, -5.2, -2.6, 0.0, 2.6];
  isl.forEach((x, i) => { r.put('Veggie stall', [...stall(9 + i, 2.0, 1.2), ...awning(2.0, i % 2 ? '#2e7d32' : '#c62828')], x, -1.7).put('Veggie stall', [...stall(15 + i, 2.0, 1.2), ...awning(2.0, i % 2 ? '#c62828' : '#f9a825')], x, 1.7); });
  /* the east end: the fishmonger (ice table, a tank), the butcher (cuts on the counter, sides hanging on a rail), the cheese counter (wheels and wedges) */
  r.put('Fish stall', [bx(0, 0, 0, 2.1, 0.7, 0.9, '#8a9099'), bx(0, 0.7, 0, 2.1, 0.1, 0.9, '#f4f9ff'), ...[0, 1, 2, 3, 4].map((i) => el(-0.75 + i * 0.38, 0.86, i % 2 ? 0.14 : -0.14, 0.2, 0.05, 0.08, i % 2 ? '#b0bec5' : '#cfd8dc')), cy(0.85, 0.8, -0.25, 0.16, 0.14, '#a67c52')], 8.6, -1.7);
  r.put('fish tank', [bx(0, 0, 0, 1.6, 0.5, 0.6, '#8a9099'), bx(0, 0.5, 0, 1.6, 0.6, 0.6, '#4fc3f7', { glow: true }), bx(0, 1.1, 0, 1.64, 0.04, 0.64, '#8a9099')], 11.9, -1.7, P / 2);
  r.put('Meat stall', [bx(0, 0, 0, 2.1, 0.75, 0.9, WOOD), bx(0, 0.75, 0, 2.16, 0.04, 0.96, TOP), ...[0, 1, 2, 3].map((i) => bx(-0.72 + i * 0.48, 0.79, 0, 0.36, 0.12, 0.5, i % 2 ? '#c62828' : '#e57373')),
    bx(-1.0, 0, -0.4, 0.06, 2.0, 0.06, '#8a9099'), bx(1.0, 0, -0.4, 0.06, 2.0, 0.06, '#8a9099'), bx(0, 2.0, -0.4, 2.06, 0.05, 0.05, '#8a9099'), ...[0, 1, 2].map((i) => bx(-0.6 + i * 0.6, 1.5, -0.4, 0.16, 0.5, 0.12, '#b71c1c'))], 8.6, 1.7);
  r.put('cheese counter', [bx(0, 0, 0, 1.8, 0.9, 0.8, '#e9edf0'), bx(0, 0.9, 0, 1.86, 0.04, 0.86, '#8a9099'), cy(-0.5, 0.94, 0, 0.26, 0.16, '#f9a825'), cy(0.1, 0.94, 0.1, 0.2, 0.14, '#fdd835'), cy(0.55, 0.94, -0.1, 0.16, 0.22, '#fff3c4'), bx(0.1, 1.08, 0.1, 0.2, 0.12, 0.2, '#f9a825')], 11.7, 1.7);
  /* along the front: the grill for peameal bacon sandwiches, a bakery case, flowers, a coffee cart, two fruit stands */
  r.put('peameal sandwich grill', [bx(0, 0, 0, 2.4, 0.9, 0.9, '#39414f'), bx(0, 0.9, 0, 2.46, 0.04, 0.96, '#22262f'), bx(-0.5, 0.94, 0, 1.0, 0.05, 0.6, '#15171c'), ...[0, 1, 2].map((i) => bx(-0.8 + i * 0.3, 0.99, 0, 0.22, 0.03, 0.4, '#e57373')), bx(0.7, 0.94, 0, 0.6, 0.18, 0.5, '#e6c48a'), bx(0, 2.3, 0.3, 2.4, 0.5, 0.06, '#c62828'), bx(-1.15, 0.94, 0.3, 0.05, 1.4, 0.05, '#8a9099'), bx(1.15, 0.94, 0.3, 0.05, 1.4, 0.05, '#8a9099')], -9.8, 4.7, P);
  r.put('bakery case', [bx(0, 0, 0, 2.2, 0.55, 0.7, '#e9edf0'), bx(0, 0.55, 0, 2.16, 0.5, 0.66, '#ffe9b8', { glow: true }), bx(0, 1.05, 0, 2.2, 0.03, 0.7, '#8a9099'), ...[0, 1, 2, 3].map((i) => el(-0.75 + i * 0.5, 1.14, 0, 0.18, 0.08, 0.14, '#c98d5a'))], -6.2, 4.7, P);
  r.put('flower stall', [bx(0, 0, 0, 2.0, 0.5, 0.8, '#6d4c41'), ...[0, 1, 2, 3, 4].flatMap((i) => [cy(-0.8 + i * 0.4, 0.5, 0, 0.14, 0.3, '#3a3d45'), sp(-0.8 + i * 0.4, 1.0, 0, 0.2, ['#e91e63', '#fdd835', '#ff7043', '#ab47bc', '#f4f4f1'][i])])], -2.4, 4.7, P);
  r.put('coffee cart', [bx(0, 0.3, 0, 1.6, 0.7, 0.8, '#5d4037'), bx(0, 1.0, 0, 1.7, 0.05, 0.9, '#cfd3d8'), cy(-0.55, 0, 0.3, 0.16, 0.3, '#15171c'), cy(0.55, 0, 0.3, 0.16, 0.3, '#15171c'), bx(0.3, 1.05, 0, 0.5, 0.4, 0.4, '#b8bec6'), cy(-0.4, 1.05, 0.1, 0.06, 0.16, '#f4f4f1')], 1.6, 4.7, P);
  const fruit = (k: number): Part[] => [bx(0, 0, 0, 2.0, 0.6, 0.8, WOOD), bx(0, 0.6, 0, 2.06, 0.04, 0.86, '#a1887f'), ...[0, 1, 2, 3].flatMap((i) => [0, 1, 2, 3, 4].map((j) => sp(-0.75 + i * 0.5 + (j % 2) * 0.13, 0.74 + (j > 3 ? 0.14 : 0), -0.2 + Math.floor(j / 2) * 0.2, 0.1, ['#fb8c00', '#e53935', '#fdd835', '#2e7d32'][(i + k) % 4])))];
  r.put('fruit stand', fruit(0), 7.4, 4.7, P).put('fruit stand', fruit(2), 10.4, 4.7, P);
  r.put('foam box', [bx(0, 0, 0, 0.7, 0.4, 0.5, '#f4f9ff'), bx(0.05, 0.4, 0, 0.6, 0.36, 0.46, '#e3f2fd')], 12.2, -4.9).put('Plastic crate', [0, 1, 2].map((i) => bx(0, i * 0.3, 0, 0.6, 0.28, 0.4, ['#1e88e5', '#e53935', '#1e88e5'][i])), -12.4, 3.2);
  /* the roof: steel trusses across the hall, a lamp under each, banners between them */
  r.ceil('roof truss', [-10, -5, 0, 5, 10].flatMap((x) => [bx(x, 6.5, 0, 0.18, 0.18, 11.6, '#5f6770'), bx(x, 6.0, 0, 0.12, 0.12, 11.6, '#5f6770'), ...[-4.4, -2.2, 0, 2.2, 4.4].map((z) => bx(x, 6.05, z, 0.1, 0.6, 0.1, '#5f6770'))]));
  r.ceil('hanging lamp', [-10, -5, 0, 5, 10].flatMap((x) => [-3, 3].map((z) => sp(x, 5.6, z, 0.2, '#fff3c4', { glow: true }))));
  r.ceil('market banner', [-7.5, -2.5, 2.5, 7.5].map((x, i) => bx(x, 5.2, 0, 1.4, 1.3, 0.05, ['#c62828', '#2e7d32', '#1e3765', '#f9a825'][i])));
  /* the people: sellers behind their stalls, shoppers in the aisles, someone carrying a basket down the middle */
  r.who(-8.4, -5.6, { staff: true }).who(8.6, -2.55, { staff: true }).who(-9.8, 5.55, { staff: true, ry: P });
  r.who(-11, -3.8, { ry: P }).who(2.0, -3.8, { ry: P }).who(-5.2, -3.0, { ry: 0 }).who(-2.6, 3.0, { ry: P }).who(8.6, 0.85, { ry: 0 }).who(-6.2, 3.75, { ry: 0 }).who(10.4, 3.75, { ry: 0 });
  r.ex(-11, -5.6).ex(-3.2, -5.6).ex(2.0, -5.6).ex(7.2, -5.6).ex(-6.2, 5.55, { ry: P }).ex(1.6, 5.55, { ry: P }).ex(7.4, 5.55, { ry: P }).ex(11.7, 2.55, { ry: P }).ex(8.6, 2.55, { ry: P })
    .ex(-5.8, -3.8, { ry: P, hold: 'basket' }).ex(7.2, -3.8, { ry: P }).ex(-0.6, -3.8, { ry: P }).ex(-10.4, -3.0, { ry: 0 }).ex(0.0, -3.0, { ry: 0, hold: 'basket' }).ex(-7.8, 3.0, { ry: P }).ex(2.6, 3.0, { ry: P, hold: 'bag' })
    .ex(-9.8, 3.75, { ry: 0 }).ex(-2.4, 3.75, { ry: 0 }).ex(1.6, 3.75, { ry: 0, hold: 'cup' }).ex(7.4, 3.75, { ry: 0 }).ex(11.0, -0.4, { ry: P / 2 });
  r.ex(-12.2, 0.0, { walk: [3.2, 0.0], hold: 'basket' }).ex(5.2, -3.2, { walk: [5.2, 3.0] });
  return r;
}

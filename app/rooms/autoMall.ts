// The Auto Mall's showroom hall (2026-11-28): the owner wants buying a car to feel like buying a home, so the dealership behind the Financial District door is a big bright
// glass hall you can walk around in, not a small room with three cars.
//   · a glass hall 38 × 34 m (the old showroom was 14 × 9), tall windows on three walls, a polished floor (lighter sheen patches under every car fake the reflection);
//   · seven models on low plinths in two rows with walkways between and around them, and the hero car turning slowly on a lit turntable under spotlights;
//   · the sales desk with a consultant, a meeting table, a coffee corner, brochure stands, a price board beside every car, a Canadian flag;
//   · the delivery bay at the back left: a car under a cover with a big red bow, behind it the roll-up door it leaves through.
// Every model is its own block-art body (carBody): compact, electric hatch, minivan, SUV, pickup, sedan, coupe, executive sedan, in the colours from carModels.ts.
// Pure data like the other files in rooms/: no three, no browser. venues.test.ts checks this room the strict way; ShowroomBits.tsx finds the cars again by their item names.
import { P, bx, cy, sp, wheel, at, lift, chair, counter, round, sofa, table, plant, barstool, Rm, type Part } from '../roomKit';
import { MOTORCYCLE_IDS } from '../motorcycles';
import { motorcycleBody } from './motorcycleBody';
import { CAR_MODELS, HERO_CAR, PLINTH_CARS, type Body } from '../carModels';

const GLASS = '#1c2530', TYRE = '#15171c', HUB = '#b8bec6', HEAD = '#fff7d6', TAIL = '#ff5a4d', TRIM = '#22252b', CHROME = '#d8dde2';

/** How each body is put together: length, width, tyre radius and where the wheels sit, the lower body, the glass cabin and its roof */
interface Shape { L: number; W: number; r: number; wz: number; lo: [number, number]; cab: [number, number, number, number]; roof: boolean }
const SHAPES: Record<Body, Shape> = {
  /* lo: [bottom, top] of the lower body; cab: [bottom, top, z of the back, z of the front] of the glass */
  compact: { L: 3.8, W: 1.7, r: 0.3, wz: 1.25, lo: [0.25, 0.8], cab: [0.8, 1.38, -1.8, 1.0], roof: true },
  hatch: { L: 4.3, W: 1.8, r: 0.32, wz: 1.42, lo: [0.22, 0.78], cab: [0.78, 1.32, -1.95, 1.0], roof: false },
  minivan: { L: 5.0, W: 1.95, r: 0.34, wz: 1.75, lo: [0.25, 0.86], cab: [0.86, 1.74, -2.35, 1.4], roof: true },
  suv: { L: 4.7, W: 1.9, r: 0.38, wz: 1.55, lo: [0.4, 1.05], cab: [1.05, 1.6, -2.2, 0.9], roof: true },
  pickup: { L: 5.4, W: 2.0, r: 0.42, wz: 1.85, lo: [0.42, 1.05], cab: [1.05, 1.66, -0.45, 1.45], roof: true },
  sedan: { L: 4.9, W: 1.85, r: 0.33, wz: 1.6, lo: [0.22, 0.76], cab: [0.76, 1.24, -1.3, 0.9], roof: true },
  coupe: { L: 4.5, W: 1.85, r: 0.33, wz: 1.5, lo: [0.18, 0.66], cab: [0.66, 1.06, -1.45, 0.4], roof: true },
  executive: { L: 5.2, W: 1.95, r: 0.35, wz: 1.75, lo: [0.22, 0.8], cab: [0.8, 1.3, -1.55, 1.0], roof: true },
};
/** How long a body is (along its own z) and how wide: the showroom leaves room around it */
export const bodySize = (id: string): [number, number] => { const s = SHAPES[CAR_MODELS[id]?.body ?? 'sedan']; return [s.L, s.W]; };

/**
 * One car, standing on y = 0, nose towards +z. Each body is different: the hatch has a glass roof and a light bar, the pickup an open bed, the SUV roof rails and
 * a high stance, the minivan a tall glasshouse and a sliding-door line, the coupe a spoiler, the executive chrome trim and grille.
 * Thin trim always stands a few millimetres proud of the panel it sits on, so no two faces of different colours share a plane.
 */
export function carBody(id: string, paint = CAR_MODELS[id]?.color ?? '#9aa0a8'): Part[] {
  const b = CAR_MODELS[id]?.body ?? 'sedan', s = SHAPES[b], { L, W, r, wz } = s, [y0, y1] = s.lo, [c0, c1, cz0, cz1] = s.cab;
  const out: Part[] = [bx(0, y0, 0, W, y1 - y0, L, paint)];
  /* the glass and its roof */
  const cw = W - 0.16, cl = cz1 - cz0, cz = (cz0 + cz1) / 2;
  out.push(bx(0, c0, cz, cw, c1 - c0, cl, GLASS));
  if (s.roof) out.push(bx(0, c1, cz, cw + 0.04, 0.06, cl - 0.12, paint));
  /* wheels: tyre and hub */
  for (const k of [-1, 1]) for (const i of [-1, 1]) out.push(wheel(i * (W / 2 - 0.12), r, k * wz, r, 0.26, TYRE), wheel(i * (W / 2 - 0.12), r, k * wz, r * 0.55, 0.28, HUB));
  /* lights: two headlamps and two tail lamps, a little proud of the nose and the tail */
  const ly = y0 + (y1 - y0) * 0.55, lx = W / 2 - 0.3;
  for (const i of [-1, 1]) out.push(bx(i * lx, ly, L / 2 + 0.004, 0.34, 0.1, 0.012, HEAD, { glow: true }), bx(i * lx, ly, -L / 2 - 0.004, 0.34, 0.1, 0.012, TAIL, { glow: true }));
  /* bumpers (dark, wider than the body by a hair) */
  out.push(bx(0, y0 - 0.02, L / 2 - 0.12, W + 0.02, 0.14, 0.28, TRIM), bx(0, y0 - 0.02, -L / 2 + 0.12, W + 0.02, 0.14, 0.28, TRIM));
  if (b === 'hatch') {
    out.push(bx(0, ly + 0.12, L / 2 + 0.006, W - 0.5, 0.05, 0.012, '#bff4ff', { glow: true }), bx(0, ly + 0.12, -L / 2 - 0.006, W - 0.5, 0.04, 0.012, TAIL, { glow: true }));
    for (const i of [-1, 1]) out.push(bx(i * (cw / 2 - 0.05), c1, cz, 0.1, 0.05, cl - 0.3, paint)); /* the glass roof: only two thin rails */
  } else if (b === 'minivan') {
    for (const i of [-1, 1]) out.push(bx(i * (W / 2 + 0.004), y0 + 0.05, -0.2, 0.012, c1 - y0 - 0.15, 0.03, TRIM), bx(i * (W / 2 + 0.004), y1 - 0.18, -1.0, 0.012, 0.04, 0.5, CHROME)); /* the sliding-door line and its handle rail */
  } else if (b === 'suv') {
    for (const i of [-1, 1]) out.push(bx(i * (cw / 2 - 0.08), c1 + 0.06, cz, 0.06, 0.07, cl - 0.3, TRIM));
    out.push(bx(0, ly - 0.15, L / 2 + 0.012,1.0, 0.28, 0.02, TRIM), bx(0, y0 - 0.08, L / 2 - 0.4, W - 0.5, 0.06, 0.5, CHROME));
  } else if (b === 'pickup') {
    /* the open bed behind the cab: two side walls the colour of the body, the tailgate, a dark liner */
    for (const i of [-1, 1]) out.push(bx(i * (W / 2 - 0.05), y1, -1.6, 0.1, 0.36, 2.1, paint));
    out.push(bx(0, y1, -L / 2 + 0.05, W - 0.2, 0.34, 0.1, paint), bx(0, y1, -1.55, W - 0.24, 0.02, 2.0, '#2b2f36'), bx(0, ly - 0.12, L / 2 + 0.012,1.2, 0.34, 0.02, TRIM));
  } else if (b === 'coupe') {
    out.push(bx(0, y1 + 0.24, -L / 2 + 0.25, W - 0.3, 0.05, 0.3, TRIM));
    for (const i of [-1, 1]) out.push(bx(i * 0.6, y1, -L / 2 + 0.25, 0.06, 0.24, 0.06, TRIM));
  } else if (b === 'executive') {
    for (const i of [-1, 1]) out.push(bx(i * (W / 2 + 0.004), y0 + 0.2, 0, 0.012, 0.05, L - 0.8, CHROME));
    out.push(bx(0, ly - 0.12, L / 2 + 0.012,0.8, 0.26, 0.02, CHROME), sp(0, y1 + 0.03, L / 2 - 0.35, 0.05, CHROME));
  } else if (b === 'sedan') {
    out.push(bx(0, ly - 0.1, L / 2 + 0.012,0.9, 0.18, 0.02, TRIM));
  } else if (b === 'compact') {
    out.push(bx(0, y1 - 0.06, L / 2 - 0.5, W - 0.6, 0.02, 0.5, '#c62828')); /* a red maple stripe on the bonnet */
  }
  return out;
}

/** The car under the delivery-bay cover: a silver dust cover over a car shape, a red ribbon both ways and a big bow on top */
export function coveredCar(): Part[] {
  const COVER = '#c9ced6', BOW = '#d32f2f';
  return [bx(0, 0.12, 0, 2.0, 0.72, 4.8, COVER), bx(0, 0.84, -0.2, 1.8, 0.52, 2.8, COVER), bx(0, 0, 0, 1.9, 0.12, 4.6, '#9aa0a8'),
    bx(0, 0.1, 0.6, 2.04, 1.3, 0.3, BOW), bx(0, 1.36, -0.2, 0.3, 0.04, 2.84, BOW), bx(0, 0.82, 1.9, 0.3, 0.06, 0.8, BOW), bx(0, 0.82, -2.0, 0.3, 0.06, 0.4, BOW),
    sp(-0.32, 1.62, 0.55, 0.3, BOW), sp(0.32, 1.62, 0.55, 0.3, BOW), sp(0, 1.5, 0.55, 0.14, '#b71c1c')];
}

/** The plinth a display car stands on: a low pale box with a lit edge along the front */
const PLINTH_H = 0.16, PLINTH: [number, number] = [2.6, 5.6];
const plinth = (): Part[] => [bx(0, 0, 0, PLINTH[0], PLINTH_H, PLINTH[1], '#f4f5f7'), bx(PLINTH[0] / 2 + 0.004, 0.04, 0, 0.012, 0.05, PLINTH[1] - 0.4, '#bfe6ff', { glow: true })];
/** A price board: a slim totem with a lit screen (the words are drawn over it by ShowroomBits.tsx) */
const priceBoard = (c: string): Part[] => [bx(0, 0, 0, 0.6, 0.06, 0.26, '#30343a'), bx(0, 0.06, 0, 0.08, 0.9, 0.08, '#8a9099'), bx(0, 0.96, 0, 0.6, 0.42, 0.06, '#15171c'), bx(0, 1.0, 0.034, 0.52, 0.34, 0.008, c, { glow: true })];
/** A brochure stand: a slanted rack with a row of colourful brochures */
const brochures = (): Part[] => [bx(0, 0, 0, 0.6, 0.04, 0.36, '#8a9099'), bx(0, 0.04, -0.12, 0.05, 1.1, 0.05, '#8a9099'), bx(0, 0.9, 0, 0.56, 0.5, 0.06, '#e9edf0', { rx: -0.3 }),
  ...[0, 1, 2].map((k) => bx(-0.18 + k * 0.18, 0.95, 0.04, 0.14, 0.2, 0.02, ['#c62828', '#1565c0', '#2e7d32'][k], { rx: -0.3 })), ...[0, 1, 2].map((k) => bx(-0.18 + k * 0.18, 0.72, 0.1, 0.14, 0.2, 0.02, ['#f2c200', '#4fa3e0', '#c8641e'][k], { rx: -0.3 }))];

/** Where everything stands (before any dress-up mirroring): the plinth row, the hero turntable, the delivery bay. ShowroomBits.tsx reads the dressed plan, not these */
export const MALL = {
  w: 38, d: 34, h: 5,
  /** the seven plinths, in PLINTH_CARS order: [x, z]; the cars stand side-on with their nose towards +x. a full aisle between the rows */
  plinths: [[-14, -2.8], [-4.7, -2.8], [4.7, -2.8], [14, -2.8], [-12, 5.9], [0, 5.9], [12, 5.9]] as [number, number][],
  hero: [-1.8, -10.4] as [number, number], heroR: 2.7,
  bay: [-13.6, -14.1] as [number, number],
};

export function autoMall(): Rm {
  const r = new Rm(MALL.w, MALL.d, MALL.h); r.own = true; r.wall = '#e6eef4'; r.floor = '#dfe4ea'; r.lamp = false; r.light = { amb: 1.45, point: 10, tint: '#ffffff' };
  /* ── glass: tall panes on the back, left and right walls (the right one around the door), white mullions between ── */
  const [bxx, bzz] = MALL.bay;
  for (let x = -MALL.w / 2 + 1.4; x <= MALL.w / 2 - 1.3; x += 2.4) { if (Math.abs(x - bxx) < 2.2) continue; /* behind the roll-up door of the delivery bay */ r.back('glass pane', x, 2.6, 2.2, 4.0, '@sky', { glow: true }, 0.04).back('window mullion', x + 1.2, 2.6, 0.1, 4.2, '#f7f9fb', {}, 0.09); }
  r.back('window sill', 0, 0.55, MALL.w - 0.2, 0.1, '#f7f9fb', {}, 0.1);
  for (let z = -MALL.d / 2 + 1.4; z <= MALL.d / 2 - 1.3; z += 2.4) { r.left('glass pane', z, 2.6, 2.2, 4.0, '@sky', { glow: true }, 0.04).left('window mullion', z + 1.2, 2.6, 0.1, 4.2, '#f7f9fb', {}, 0.09); }
  for (let z = -MALL.d / 2 + 1.4; z <= MALL.d / 2 - 4; z += 2.4) { r.right('glass pane', z, 2.6, 2.2, 4.0, '@sky', { glow: true }, 0.04).right('window mullion', z + 1.2, 2.6, 0.1, 4.2, '#f7f9fb', {}, 0.09); }
  /* the Canadian flag on the back wall: red, white with a red leaf, red (in front of the mullions) */
  r.back('Canadian flag', -4.75, 3.4, 0.6, 1.2, '#d52b1e', {}, 0.11).back('Canadian flag', -3.55, 3.4, 1.2, 1.2, '#ffffff', {}, 0.11).back('Canadian flag', -2.35, 3.4, 0.6, 1.2, '#d52b1e', {}, 0.11)
    .back('maple leaf', -3.55, 3.42, 0.5, 0.5, '#d52b1e', { rz: P / 4 }, 0.13).back('maple leaf', -3.55, 3.08, 0.08, 0.3, '#d52b1e', {}, 0.13);
  /* ── the floor: a sheen under every car (two lighter steps fake the reflection), lines around the delivery bay ── */
  const sheen = (x: number, z: number, w: number, d: number) => { r.flat('floor sheen', x, z, w + 0.9, d + 0.9, '#eaeef3', 0.008).flat('floor sheen', x, z, w + 0.4, d + 0.4, '#f4f7fa', 0.014); };
  for (const [x, z] of MALL.plinths) sheen(x, z, PLINTH[1], PLINTH[0]);
  sheen(MALL.hero[0], MALL.hero[1], MALL.heroR * 2 - 0.6, MALL.heroR * 2 - 0.6);
  r.flat('delivery bay floor', bxx, bzz - 0.2, 5.8, 4.2, '#cfd5dc', 0.008).flat('delivery bay line', bxx, bzz + 1.85, 5.8, 0.12, '#f2c200', 0.016).flat('delivery bay line', bxx - 2.85, bzz - 0.2, 0.12, 4.1, '#f2c200', 0.016).flat('delivery bay line', bxx + 2.85, bzz - 0.2, 0.12, 4.1, '#f2c200', 0.016);
  /* ── the display cars: plinth, car, price board ── */
  PLINTH_CARS.forEach((id, i) => {
    const [x, z] = MALL.plinths[i], m = CAR_MODELS[id];
    r.put('Show car', [...plinth(), ...lift(carBody(id), PLINTH_H)], x, z, P / 2);
    r.put('price board', priceBoard(m.color === '#f2f2f2' ? '#e8f4ff' : '#dff3ff'), x - 1.8, z + 1.75);
  });
  MOTORCYCLE_IDS.forEach((id, i) => {
    const x = (i - 1) * 10.5, z = 12.8;
    r.put('Motorcycle ' + id, [bx(0, 0, 0, 1.45, PLINTH_H, 3.2, '#d3dfe1'), ...lift(motorcycleBody(id), PLINTH_H)], x, z, P / 2);
  });
  /* the hero: a lit turntable; the car on it turns slowly (a mover, so it spins), spotlights in a ring above it */
  const [hx, hz] = MALL.hero;
  r.put('Turntable', [cy(0, 0, 0, MALL.heroR, 0.1, '#cfd3d8'), cy(0, 0.1, 0, MALL.heroR - 0.15, 0.02, '#eef1f4'), cy(0, 0.02, 0, MALL.heroR + 0.05, 0.03, '#bfe6ff', { glow: true })], hx, hz);
  r.move(lift(at(carBody(HERO_CAR), 0, 0, 0.6), 0.12), [hx, 0, hz], [hx, 0, hz], 40, { spin: 0.22 });
  r.put('price board', priceBoard('#fff3c4'), hx + 3.2, hz + 2.2);
  r.ceil('spotlight', [0, 1, 2, 3, 4, 5].map((k) => cy(hx + Math.cos((k * P) / 3) * 1.8, 4.8, hz + Math.sin((k * P) / 3) * 1.8, 0.22, 0.08, '#fff7e0', { glow: true })));
  r.ceil('spotlight track', [bx(hx, 4.9, hz, 4.2, 0.05, 0.12, '#8a9099'), bx(hx, 4.9, hz, 0.12, 0.05, 4.2, '#8a9099')]);
  r.ceil('spotlight', MALL.plinths.map(([x, z]) => cy(x, 4.8, z, 0.2, 0.08, '#fff7e0', { glow: true })));
  r.ceil('linear light', [-8, 0, 8].map((x) => bx(x, 4.86, 3.2, 5.0, 0.05, 0.3, '#f7fbff', { glow: true })));
  /* ── the delivery bay: the covered car with its bow, the roll-up door it leaves through ── */
  /* the pad the delivery car stands on. The car itself (under its cover and bow, or rolling out after you buy) is drawn by ShowroomBits.tsx, because it moves; the lane in front of it is kept clear */
  r.put('delivery pad', [bx(0, 0, 0, 2.5, 0.06, 5.8, '#b8bec6'), bx(0, 0.06, 0, 2.3, 0.01, 5.6, '#c9ced6')], bxx, bzz, P / 2);
  r.back('roll-up door', bxx, 1.65, 4.4, 3.3, '#b8bec6', {}, 0.05);
  for (let k = 0; k < 6; k++) r.back('roll-up door slat', bxx, 0.35 + k * 0.52, 4.3, 0.04, '#8a9099', {}, 0.07);
  r.back('delivery bay sign', bxx, 3.7, 3.0, 0.5, '#15171c', {}, 0.06).back('delivery bay sign lettering', bxx, 3.7, 2.4, 0.16, '#f2c200', { glow: true }, 0.08);
  /* ── the sales desk and the meeting table (back right) ── */
  r.put('Sales desk', [...counter(3.0, 0.7, 1.05, '#f4f4f1', '#1f5fa8'), bx(-0.7, 1.1, -0.1, 0.5, 0.32, 0.04, '#15171c'), bx(-0.7, 1.13, -0.075, 0.44, 0.26, 0.008, '#9fd8ff', { glow: true }), bx(0.6, 1.1, 0, 0.3, 0.04, 0.22, '#e9edf0'),
    ...at(chair('#3b3f4a'), -0.6, 0.95, P), ...at(chair('#3b3f4a'), 0.6, 0.95, P)], 6.2, -6.2);
  r.back('brand wall', 6.2, 2.0, 3.6, 1.0, '#15171c', {}, 0.1).back('brand lettering', 6.24, 2.05, 2.6, 0.32, '#e9edf0', { glow: true }, 0.12);
  r.put('meeting table', [...round(0.55, 0.74, '#f4f4f1'), ...at(chair('#3b3f4a'), -0.85, 0, P / 2), ...at(chair('#3b3f4a'), 0.85, 0, -P / 2), ...at(chair('#3b3f4a'), 0, 0.85, P)], 7.8, -10.6);
  /* ── the coffee corner (back right corner) ── */
  r.put('Coffee bar', [...counter(3.4, 0.6, 1.0, '#8a6442', '#f4f4f1'), bx(-1.0, 1.05, -0.05, 0.45, 0.5, 0.38, '#22252b'), bx(-1.0, 1.3, 0.143, 0.25, 0.1, 0.006, '#ff7043', { glow: true }),
    ...[0, 1, 2].map((k) => cy(0.2 + k * 0.22, 1.05, 0.05, 0.05, 0.12, '#ffffff')), cy(1.1, 1.05, 0, 0.12, 0.3, '#cfd3d8')], 11.8, -7.35);
  r.put('bar stool', barstool('#1f5fa8'), 11.2, -6.4).put('bar stool', barstool('#1f5fa8'), 12.4, -6.4);
  r.put('lounge sofa', sofa(2.2, '#7a8799'), 15.8, -7.0, -P / 2).put('tea table', table(0.9, 0.6, 0.42, '#f4f4f1'), 14.6, -7.0);
  /* ── brochure stands, planters, the flagpole by the entrance ── */
  r.put('brochure stand', brochures(), -4.6, -7.0).put('brochure stand', brochures(), 7.7, 2.4, -0.4).put('brochure stand', brochures(), -16.4, 2.1, P / 2);
  r.put('planter box', plant(1.3), -15.6, 8.0).put('planter box', plant(1.2), 2.5, -11.8).put('planter box', plant(1.2), 16.8, 9.4);
  r.put('flagpole', [cy(0, 0, 0, 0.2, 0.06, '#8a9099'), cy(0, 0.06, 0, 0.035, 3.6, '#cfd3d8'), bx(0.45, 2.85, 0, 0.58, 0.6, 0.02, '#ffffff'), bx(0.08, 2.85, 0, 0.16, 0.6, 0.03, '#d52b1e'), bx(0.82, 2.85, 0, 0.16, 0.6, 0.03, '#d52b1e'), bx(0.45, 3.05, 0, 0.18, 0.2, 0.03, '#d52b1e')], 12.4, 2.9);
  /* ── people: the consultant at the desk and one by the hero car; customers looking at cars, at the desk, at the meeting table ── */
  r.who(6.2, -7.1, { staff: true }).who(1.8, -9.6, { staff: true, ry: -P / 2 });
  r.who(-6.4, 3.0, { ry: P }).sit(5.6, -5.25, P).sit(7.8, -9.75, P).who(-1.2, -1.2, { ry: P }).who(-9.3, -4.8, { ry: P });
  r.ex(-11.4, 3.5, { walk: [6.0, 3.5] }).ex(9.6, 3.0, { ry: P }).ex(4.0, 9.0, { ry: P }).exs(15.75, -7.0, -P / 2).exs(11.2, -6.4, P).ex(-9.2, -0.4, { ry: P, hold: 'phone' }).ex(4.0, 2.8, { ry: P, hold: 'phone' });
  return r;
}

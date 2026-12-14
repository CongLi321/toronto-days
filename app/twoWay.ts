// The two-way road of the ride scene (RideScene.tsx) for the motorcycle, Uber and your own car: one lane each way,
// a yellow centre line, white edge lines. Canada drives on the right, so your lane is the right one (x > 0) and the
// oncoming lane is the left one (x < 0). The camera looks down -z; a car "d" metres ahead of you is drawn at z = -d.
// Pure arithmetic (tested in twoWay.test.ts): where the lanes are, the traffic in them, how it moves each frame, what you hit.
// Nothing here is React state: the scene keeps one array and mutates it per frame.

/** Width of one lane (metres) */
export const LANE_W = 3.6;
/** The yellow centre line: a pair of lines this far either side of x = 0 (solid on the oncoming side, broken on yours: passing allowed from your side) */
export const CENTRE_X = 0, CENTRE_GAP = 0.13;
/** Lane centres: yours on the right, the oncoming lane on the left */
export const MY_LANE_X = LANE_W / 2, ONCOMING_X = -LANE_W / 2;
/** The white edge lines and the curbs */
export const EDGE_X = LANE_W - 0.12, CURB_X = LANE_W + 0.35;
/** Lane index used by the ride state (trip.ts rideLive.lane): 0 = the oncoming lane (left), 1 = yours (right) */
export const LANE_XS: readonly [number, number] = [ONCOMING_X, MY_LANE_X];

export type Lane = 'mine' | 'oncoming';
export type VehKind = 'car' | 'van' | 'bus' | 'truck';
export interface RoadCar {
  lane: Lane; kind: VehKind; color: string;
  /** distance ahead of you along the road (metres; negative = behind you) */
  d: number;
  /** its own speed (m/s) along the direction of its lane */
  v: number;
  /** length and half width (metres) */
  len: number; half: number;
  /** already hit you once on this pass (one bump per car per pass) */
  hit?: boolean;
}
/** Lengths and half widths of the vehicle kinds (a TTC bus is 12 m) */
export const SIZE: Record<VehKind, [number, number]> = { car: [4.4, 0.92], van: [5.4, 1.0], bus: [12, 1.3], truck: [9, 1.25] };
/** How far ahead traffic appears and how far behind it is dropped */
export const FAR = 260, BEHIND = -30;
const COLORS = ['#c62828', '#2a6fdb', '#e0e4ea', '#37474f', '#f4c20d', '#8e24aa', '#2f6f4f', '#f4f1e4', '#1b1b22'];

/** x of a lane's centre */
export const laneX = (l: Lane): number => (l === 'mine' ? MY_LANE_X : ONCOMING_X);
/** Which lane a lateral position is in (the centre line belongs to the oncoming side: touching it is already crossing) */
export const laneOf = (x: number): Lane => (x > CENTRE_X + CENTRE_GAP ? 'mine' : 'oncoming');

let sd = 1;
const rnd = () => (sd = (sd * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff;
function kindAt(i: number, lane: Lane): VehKind {
  /* the oncoming lane carries the TTC bus and the trucks now and then; your lane is mostly cars and the odd van */
  if (lane === 'oncoming') return i % 5 === 2 ? 'bus' : i % 5 === 4 ? 'truck' : i % 3 === 1 ? 'van' : 'car';
  return i % 4 === 3 ? 'van' : i % 7 === 5 ? 'truck' : 'car';
}
function make(lane: Lane, i: number, d: number): RoadCar {
  const kind = kindAt(i, lane), [len, half] = SIZE[kind];
  /* slower traffic ahead in your lane (9–15 m/s, about 30–55 km/h); oncoming traffic at city speeds (12–18 m/s) */
  const v = lane === 'mine' ? 9 + rnd() * 6 : 12 + rnd() * 6;
  return { lane, kind, color: kind === 'bus' ? '#d3222a' : kind === 'truck' ? '#eceff1' : COLORS[(rnd() * COLORS.length) | 0], d, v, len, half };
}
/** The traffic for one ride: `ahead` slower cars in your lane and `oncoming` cars in the other, spread out over the visible road. lite = fewer of each */
export function makeTraffic(lite: boolean, seed = 20261127): RoadCar[] {
  sd = seed || 1; const out: RoadCar[] = [];
  const nA = lite ? 3 : 5, nO = lite ? 4 : 8;
  for (let i = 0; i < nA; i++) out.push(make('mine', i, 40 + i * (FAR - 40) / nA + rnd() * 12));
  for (let i = 0; i < nO; i++) out.push(make('oncoming', i, 30 + i * (FAR - 30) / nO + rnd() * 10));
  return out;
}
/**
 * Move the traffic on by dt seconds while you go at `me` m/s. A car ahead in your lane closes at (me − v), an oncoming car at (me + v):
 * the combined speed. Cars that drop behind you come back far ahead; a car in your lane you are slower than drives off and
 * comes up again from behind. Gaps: a respawned car is put behind the last car of its lane so two never overlap.
 */
export function stepTraffic(cars: RoadCar[], dt: number, me: number): void {
  for (const c of cars) c.d -= dt * (c.lane === 'mine' ? me - c.v : me + c.v);
  for (const c of cars) {
    if (c.d < BEHIND || c.d > FAR + 60) {
      const back = c.d > FAR + 60; /* it drove away ahead of a slow walker: bring it up from behind instead */
      const rest = cars.filter((o) => o !== c && o.lane === c.lane);
      if (back) c.d = Math.min(BEHIND + 4, ...rest.map((o) => o.d - o.len - 12));
      else c.d = Math.max(FAR, ...rest.map((o) => o.d + o.len + 14 + rnd() * 30));
      c.hit = false; c.v = c.lane === 'mine' ? 9 + rnd() * 6 : 12 + rnd() * 6;
    }
  }
  /* cars in your lane do not run into each other: a faster one behind a slower one takes its speed */
  const mine = cars.filter((c) => c.lane === 'mine').sort((a, b) => a.d - b.d);
  for (let i = 0; i + 1 < mine.length; i++) { const a = mine[i], b = mine[i + 1]; if (b.d - a.d < (a.len + b.len) / 2 + 6 && a.v > b.v) a.v = b.v; }
}
/** The nearest car ahead in your lane within `range` metres when you are in your lane at x (null when the lane ahead is free) */
export function carAhead(cars: readonly RoadCar[], x: number, range: number): RoadCar | null {
  if (laneOf(x) !== 'mine') return null; let best: RoadCar | null = null;
  for (const c of cars) if (c.lane === 'mine' && c.d > 0.5 && c.d - c.len / 2 < range && (!best || c.d < best.d)) best = c;
  return best;
}
/** Is the oncoming lane clear for `range` metres ahead (nothing coming that you would meet while passing)? */
export const oncomingClear = (cars: readonly RoadCar[], range: number): boolean => !cars.some((c) => c.lane === 'oncoming' && c.d > -4 && c.d < range);
/** Is a car of your lane alongside you (you cannot pull back in on top of it)? */
export const besideMe = (cars: readonly RoadCar[], halfLen = 1.2): boolean => cars.some((c) => c.lane === 'mine' && Math.abs(c.d) < c.len / 2 + halfLen + 1.5);
/**
 * What you hit this frame at lateral position x: an oncoming car that overlaps you (you are over the centre line in its path).
 * myHalf = your half width (a car 0.92, the motorcycle 0.45), myHalfLen = half your length. Each car hits at most once per pass.
 */
export function hitOncoming(cars: RoadCar[], x: number, myHalf: number, myHalfLen: number): RoadCar | null {
  for (const c of cars) {
    if (c.lane !== 'oncoming' || c.hit) continue;
    if (Math.abs(x - ONCOMING_X) < myHalf + c.half && Math.abs(c.d) < c.len / 2 + myHalfLen) { c.hit = true; return c; }
  }
  return null;
}

/** How long the bump line stays up after a crash (seconds of ride time) */
export const BUMP_SECS = 2.2;
/** The tip line of the ride HUD (RideHud.tsx): '' = none. way is the Way id (transit.ts); drives = you steer it yourself */
export function rideTip(way: string, drives: boolean, L: { blocked: boolean; clear: boolean; danger: boolean; crashAt: number; t: number }): string {
  if (way === 'walk') return ''; /* on foot you weave round people by yourself now: nothing to tell the player to do */
  if (L.t - L.crashAt < BUMP_SECS) return drives ? 'Bump! You clipped an oncoming car. Mood −5' : 'Whoa, close one! Your driver swerves back in';
  if (!drives) return '';
  if (L.danger) return 'Oncoming car! Get back in your lane';
  if (L.blocked) return L.clear ? 'Slow car ahead. The oncoming lane is clear: pass now (◀)' : 'Slow car ahead. Pass when the oncoming lane is clear';
  return '';
}

/** Uber drivers (picked by the destination, so the same trip has the same driver): name and rating */
const DRIVERS = ['Amir', 'Priya', 'Tomasz', 'Grace', 'Diego', 'Mei', 'Kwame', 'Sofia', 'Raj', 'Olena', 'Marcus', 'Leila'];
export function uberDriver(key: string): { name: string; stars: string } {
  let h = 7; for (const ch of key) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return { name: DRIVERS[h % DRIVERS.length], stars: '4.9' };
}

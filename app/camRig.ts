// The shared close third-person orbit camera (2026-11-28): the maths only, no three.js and no browser, so camRig.test.ts can check it.
// Used by every scene you can enter: rooms (Interior.tsx, via RoomCam.tsx) and streets / map landmarks (Street.tsx).
//
// Conventions (the same as Street.tsx always used):
//   yaw   - the direction the camera looks along the ground: forward = (sin yaw, cos yaw). yaw = PI looks towards -z (a room's back wall).
//   pitch - how far the camera looks down, in radians (0 = level, PI/2 = straight down).
//   dist  - how far the camera sits from the point it looks at (the character's mid-body), in metres.
//   overview - the extra step past the widest zoom that brings back the old whole-room "dollhouse" view (rooms only).
// The camera sits at target + camOffset(orbit): behind the target along -forward, raised by the pitch.

export const DEG = Math.PI / 180;
export interface Orbit { yaw: number; pitch: number; dist: number; overview: boolean }
export interface OrbitLimits { pitchMin: number; pitchMax: number; distMin: number; distMax: number; /** one more zoom-out step past distMax shows the whole room */ overview: boolean }

/** Rooms: close (1.8 m) to wide (9 m), then the overview step. People in rooms are about 1.75 m tall (Person scale 0.4). */
export const ROOM_LIMITS: OrbitLimits = { pitchMin: 5 * DEG, pitchMax: 70 * DEG, distMin: 1.8, distMax: 9, overview: true };
/** Streets and map landmarks: the same feel, a little wider at the far end (streets are 20-40 m across) */
export const STREET_LIMITS: OrbitLimits = { pitchMin: 5 * DEG, pitchMax: 70 * DEG, distMin: 1.8, distMax: 12, overview: false };
/** Where the camera starts: about 4.4 m back and 27 degrees down in rooms (the whole figure sits in the middle of the frame, the room around it) */
export const ROOM_START = { pitch: 27 * DEG, dist: 4.4 };
/** Streets start a little further back (more of the street in view), map landmarks lower (you look up at the tower) */
export const STREET_START = { pitch: 20 * DEG, dist: 5 };
export const SPOT_START = { pitch: 12 * DEG, dist: 5.5 };
/** The point the camera looks at: this high above the character's feet (mid-body of a 1.75 m figure) */
export const AIM_Y = 0.95;

/** Mouse / one-finger drag: radians per pixel */
export const DRAG_YAW = 0.0065, DRAG_PITCH = 0.0045;
/** Q / E held down: radians per second */
export const KEY_YAW = 1.9;
/** One wheel notch (or one "step") multiplies the distance by this */
export const ZOOM_STEP = 1.13;
/** A drag shorter than this (pixels) is still a tap: taps on people and objects go through */
export const TAP_SLOP = 6;

export const wrapAngle = (a: number): number => Math.atan2(Math.sin(a), Math.cos(a));
const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));

export function startOrbit(yaw: number, start: { pitch: number; dist: number }, L: OrbitLimits, dist?: number | null): Orbit {
  return clampOrbit({ yaw, pitch: start.pitch, dist: dist ?? start.dist, overview: false }, L);
}
/** Keep pitch and distance inside the limits; yaw is wrapped to (-PI, PI]. The overview flag only survives where the limits allow it */
export function clampOrbit(o: Orbit, L: OrbitLimits): Orbit {
  return { yaw: wrapAngle(o.yaw), pitch: clamp(o.pitch, L.pitchMin, L.pitchMax), dist: clamp(Number.isFinite(o.dist) ? o.dist : L.distMin, L.distMin, L.distMax), overview: L.overview && o.overview };
}
/** A drag of dx, dy pixels: right turns the view right (yaw goes down, as Street.tsx always did), down raises the camera (more top-down) */
export function dragOrbit(o: Orbit, dx: number, dy: number, L: OrbitLimits): Orbit {
  return clampOrbit({ ...o, yaw: o.yaw - dx * DRAG_YAW, pitch: o.pitch + dy * DRAG_PITCH }, L);
}
/** Turn by a fixed angle (Q / E keys: angle = KEY_YAW * dt; Q is negative = turn left) */
export function turnOrbit(o: Orbit, angle: number, L: OrbitLimits): Orbit { return clampOrbit({ ...o, yaw: o.yaw + angle }, L); }
/**
 * Zoom by `steps` wheel notches (positive = out). Past the far limit, one more step out switches to the overview (where allowed);
 * any step in from the overview comes back to the far limit.
 */
export function zoomOrbit(o: Orbit, steps: number, L: OrbitLimits): Orbit {
  if (!steps) return o;
  if (o.overview) return steps < 0 ? { ...o, overview: false, dist: L.distMax } : o;
  if (steps > 0 && L.overview && o.dist >= L.distMax - 1e-6) return { ...o, overview: true };
  return clampOrbit({ ...o, dist: o.dist * Math.pow(ZOOM_STEP, steps) }, L);
}
/** Two-finger pinch: the fingers went from `before` to `after` pixels apart (spreading them zooms in) */
export function pinchOrbit(o: Orbit, before: number, after: number, L: OrbitLimits): Orbit {
  if (!(before > 0) || !(after > 0)) return o;
  const steps = Math.log(before / after) / Math.log(ZOOM_STEP);
  if (o.overview) return steps < -0.5 ? zoomOrbit(o, -1, L) : o;
  if (steps > 0 && L.overview && o.dist >= L.distMax - 1e-6) return steps > 0.5 ? { ...o, overview: true } : o;
  return clampOrbit({ ...o, dist: o.dist * (before / after) }, L);
}
/** Where the camera sits relative to the point it looks at, for a given distance (defaults to the orbit's own) */
export function camOffset(o: Orbit, dist = o.dist): [number, number, number] {
  const h = Math.cos(o.pitch) * dist;
  return [-Math.sin(o.yaw) * h, Math.sin(o.pitch) * dist, -Math.cos(o.yaw) * h];
}

/** Shorten the third-person boom only at a physical wall. The front and east edges are open. */
export function roomDist(o: Orbit, tx: number, tz: number, room: { w: number; d: number; walls: 'all' | 'back' | 'none' }): number {
  const [dx, , dz] = camOffset(o, 1);
  let dist = o.dist;
  if (room.walls !== 'none' && dz < -1e-6) dist = Math.min(dist, (tz + room.d / 2 - 0.22) / -dz);
  if (room.walls === 'all' && dx < -1e-6) dist = Math.min(dist, (tx + room.w / 2 - 0.22) / -dx);
  return Math.max(0.01, dist);
}

/**
 * Does the straight line from a to b pass through the box [x0, y0, z0, x1, y1, z1]? (The slab test, the ends included.)
 * Used to hide tall furniture that stands between the camera and the character.
 */
export function segHitsBox(a: readonly [number, number, number], b: readonly [number, number, number], box: readonly [number, number, number, number, number, number]): boolean {
  let t0 = 0, t1 = 1;
  for (let k = 0; k < 3; k++) {
    const d = b[k] - a[k], lo = box[k], hi = box[k + 3];
    if (Math.abs(d) < 1e-12) { if (a[k] < lo || a[k] > hi) return false; continue; }
    let u = (lo - a[k]) / d, v = (hi - a[k]) / d; if (u > v) [u, v] = [v, u];
    t0 = Math.max(t0, u); t1 = Math.min(t1, v); if (t0 > t1) return false;
  }
  return true;
}
/** Frame-rate independent smoothing: the share of the remaining gap to close this frame (rate per second) */
export const followK = (dt: number, rate: number): number => 1 - Math.exp(-rate * Math.max(0, Math.min(dt, 0.1)));
/** Movement relative to the camera: stick / WASD input (ix right, iz back) turned into a ground direction for a camera with this yaw */
export function moveDir(yaw: number, ix: number, iz: number): [number, number] {
  const fx = Math.sin(yaw), fz = Math.cos(yaw), len = Math.hypot(ix, iz) || 1;
  return [(fx * -iz + -fz * ix) / len, (fz * -iz + fx * ix) / len];
}

'use client';
// The camera inside every room (2026-11-28): a close third-person orbit around your own character (the group named 'me' that
// RoomSpots.tsx / WorkSelf.tsx hang in the room), instead of the old fixed whole-room "dollhouse" view.
// - Starts behind you, ROOM_START (about 3.8 m back, 25 degrees down), looking into the room; follows you smoothly as you walk.
// - Drag / Q E orbits, drag vertically tilts, wheel / pinch zooms (camInput.ts, limits in camRig.ts). One zoom step past the far
//   limit is the overview: the old dollhouse framing of the whole room (overviewOf below), and zooming in leaves it.
// - The camera keeps inside the walls when it can (camRig.roomDist); the open sides allow the full zoom distance.
//   camNow tells freestanding furniture (Interior.tsx) where the camera and the character are, every frame.
// - When the place card is open (docked on the right) the picture shifts left so you stay in the middle of the free part of the screen.
import { useEffect, useMemo, useRef, useState, useSyncExternalStore, type RefObject } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { hasApronWindows } from './pearsonApron';
import { AIM_Y, DEG, KEY_YAW, ROOM_LIMITS, ROOM_START, camOffset, followK, roomDist, startOrbit, turnOrbit, type Orbit } from './camRig';
import { loadZoom, saveZoom, useOrbitInput } from './camInput';
import { PLATE_TOP } from './RoomPlate';
import type { RoomPlan } from './roomKit';

/** Where the camera and the character are this frame (world = room coordinates), for furniture occlusion. Read by Interior.tsx */
export const camNow = { x: 0, y: 0, z: 0, tx: 0, ty: 0, tz: 0, overview: false };

type Pad = { l: number; r: number; t: number; b: number };
/**
 * The old fixed view: far enough back to see the whole room, centred in the part of the screen the UI leaves free (pad: pixels taken
 * on each side). Returns the camera position, the point it looks at and the view offset, measured on a scratch camera.
 */
export function overviewOf(plan: RoomPlan, W: number, H: number, pad: Pad, fov: number) {
  const cam = new THREE.PerspectiveCamera(fov, W / H, 0.1, 400);
  const coaster = plan.kind === 'arena' && plan.v === 'wonder';
  const marina = plan.kind === 'pier' && plan.v === 'dock';
  const target = new THREE.Vector3(0, coaster ? 4 : Math.min(1.3, plan.h * 0.36), marina ? -plan.d / 2 - 2 : coaster ? -6 : -0.4), dir = coaster ? new THREE.Vector3(0, Math.sin(ABOVE.pitch), Math.cos(ABOVE.pitch)) : new THREE.Vector3(0, 5.3, 12.2).normalize(), v = new THREE.Vector3();
  const pts = [-1, 1].flatMap((sx) => [0, plan.h + PLATE_TOP].flatMap((y) => [-1, 1].map((sz) => new THREE.Vector3((sx * plan.w) / 2, y, (sz * plan.d) / 2))));
  if (coaster) pts.push(new THREE.Vector3(-8,16,-17), new THREE.Vector3(-26,3,-20), new THREE.Vector3(22,6,-24));
  if (marina) for (const x of [-14, 14]) pts.push(new THREE.Vector3(x, 5.5, -plan.d / 2 - 14));
  const rw = Math.max(120, W - pad.l - pad.r), rh = Math.max(120, H - pad.t - pad.b);
  const measure = (D: number) => {
    cam.position.copy(target).addScaledVector(dir, D); cam.lookAt(target); cam.updateProjectionMatrix(); cam.updateMatrixWorld();
    let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; for (const p of pts) { v.copy(p).project(cam); x0 = Math.min(x0, v.x); x1 = Math.max(x1, v.x); y0 = Math.min(y0, v.y); y1 = Math.max(y1, v.y); }
    return { x0, x1, y0, y1 };
  };
  let lo = plan.d * 0.75 + 5, hi = 90;
  for (let i = 0; i < 22; i++) { const D = (lo + hi) / 2, m = measure(D); if (((m.x1 - m.x0) / 2) * W <= rw && ((m.y1 - m.y0) / 2) * H <= rh) hi = D; else lo = D; }
  const m = measure(hi), cx = (((m.x0 + m.x1) / 2) * W) / 2 + W / 2, cy = H / 2 - (((m.y0 + m.y1) / 2) * H) / 2;
  return { pos: cam.position.clone(), target, off: [cx - (pad.l + rw / 2), cy - (pad.t + rh / 2)] as [number, number] };
}

export const ROOM_FOV = 52;
/** The three views of a place (2026-11-28, after the reference video): "above" looks down on the whole place from outside and can be dragged all the way round it
 *  (the old fixed overview, now an orbit); "inside" is the close view from behind your own character; "eyes" is through your character's own eyes
 *  (drag to look round, walk with the stick; your own figure is not drawn). You come in "above". */
export type CamMode = 'above' | 'inside' | 'eyes';
/** How steeply "above" looks down: where it starts, and how far a vertical drag can take it */
export const ABOVE = { pitch: 38 * DEG, min: 28 * DEG, max: 62 * DEG, back: 1.12 };
/** "eyes": how high the eyes are above the feet, the field of view, and how far above level the gentlest pitch looks (the orbit's pitch runs 5 to 70 degrees down) */
export const EYES = { y: 1.6, fov: 68, up: 22 * DEG };
const modeSubs = new Set<() => void>(); let modeNow: CamMode = 'above', modeWant: CamMode | null = null, eyesOn = false;
/** Ask for a view (the buttons in CamModes.tsx); the camera switches on its next frame */
export function setCamMode(m: CamMode) { modeWant = m; }
const tellMode = (m: CamMode) => { if (m !== modeNow) { modeNow = m; modeSubs.forEach((f) => f()); } };
/** Which view the room camera is in right now */
export function useCamMode(): CamMode { return useSyncExternalStore((f) => { modeSubs.add(f); return () => { modeSubs.delete(f); }; }, () => modeNow, () => 'above' as CamMode); }
/** The orbit on entering: behind the character looking into the room, at the zoom remembered from earlier this session ("overview" is saved as 99) */
function firstOrbit(): Orbit {
  const z = loadZoom('room'), o = startOrbit(Math.PI, ROOM_START, ROOM_LIMITS, z && z < 50 ? z : null);
  /* nothing remembered yet: come in looking at the whole place from above */
  return !z || z > 50 ? { ...o, overview: true, dist: ROOM_LIMITS.distMax, pitch: ABOVE.pitch } : o;
}

export default function RoomCam({ plan, room, docked }: { plan: RoomPlan; room: RefObject<THREE.Group | null>; docked: boolean }) {
  const { camera, size } = useThree();
  const person = useRef<THREE.Object3D | null>(null);
  const [first] = useState(firstOrbit), orbit = useRef<Orbit>(first);
  const pub = plan.kind === 'bar' && !plan.v;
  const beach = plan.kind === 'pier' && plan.v === 'beach';
  const square = plan.v === 'nathan';
  const falls = plan.v === 'niagara';
  const countryside = plan.v === 'cedarfarm' || plan.v === 'pinelake';
  const stadium = plan.kind === 'arena' && (plan.v === 'ballpark' || plan.v === 'raptors');
  const overviewMin = square ? 7 * DEG : falls || beach || stadium || countryside || hasApronWindows(plan) ? 17 * DEG : ABOVE.min;
  const keys = useRef<Record<string, boolean>>({});
  useOrbitInput(orbit, ROOM_LIMITS, 'room', keys);
  const W = size.width, H = size.height, cardW = docked ? Math.min(400, W * 0.4) + 24 : 0;
  const over = useMemo(() => overviewOf(plan, W, H, { l: 12, r: 12 + cardW, t: H < 480 ? 124 : 150, b: H < 480 ? 66 : 84 }, 40), [plan, W, H, cardW]);
  const st = useMemo(() => ({ first: true, pos: new THREE.Vector3(), aim: new THREE.Vector3(), want: new THREE.Vector3(), wantAim: new THREE.Vector3(), off: 0, offY: 0, fov: ROOM_FOV }), []);
  /* A new room: start again behind the character */
  useEffect(() => {
    st.first = true;
    const o = orbit.current;
    if (square && o.overview) {
      orbit.current = { ...o, yaw: Math.PI + .04, pitch: 14 * DEG };
    } else if (pub && o.overview) {
      // Frame the bottle shelves behind the counter on arrival. The player can orbit normally.
      orbit.current = { ...o, yaw: Math.PI + .29, pitch: 29 * DEG };
    } else if (falls && o.overview) {
      orbit.current = { ...o, yaw: Math.PI - .30, pitch: 43 * DEG };
    } else if (countryside && o.overview) {
      orbit.current = { ...o, yaw: Math.PI + (plan.v === 'cedarfarm' ? .16 : -.09), pitch: (plan.v === 'cedarfarm' ? 22 : 19) * DEG };
    } else if (beach && o.overview) {
      orbit.current = { ...o, yaw: Math.PI - .55, pitch: 17 * DEG };
    } else if (o.overview && plan.kind === 'arena' && (plan.v === 'ballpark' || plan.v === 'raptors')) {
      orbit.current = { ...o, yaw: Math.PI + (plan.v === 'raptors' ? .24 : -.08), pitch: (plan.v === 'raptors' ? 31 : 25) * DEG };
    } else if (o.overview && hasApronWindows(plan)) {
      orbit.current = { ...o, yaw: Math.PI + 0.1, pitch: overviewMin };
    } else {
      orbit.current = { ...o, yaw: plan.walls === 'all' && o.overview ? -3 * Math.PI / 4 : Math.PI };
    }
  }, [plan, st, overviewMin, beach, countryside, falls, pub, square]);
  useEffect(() => () => { const c = camera as THREE.PerspectiveCamera; c.clearViewOffset(); c.fov = 42; c.updateProjectionMatrix(); }, [camera]);
  useFrame((_, dt) => {
    const c = camera as THREE.PerspectiveCamera, K = keys.current;
    if (K.q || K.e) { orbit.current = turnOrbit(orbit.current, (K.q ? -1 : 0) * KEY_YAW * dt + (K.e ? 1 : 0) * KEY_YAW * dt, ROOM_LIMITS); saveZoom('room', orbit.current); }
    if (modeWant) { const cur = orbit.current; eyesOn = modeWant === 'eyes'; orbit.current = modeWant === 'above' ? { ...cur, overview: true, dist: ROOM_LIMITS.distMax, pitch: ABOVE.pitch } : { ...cur, overview: false, dist: ROOM_START.dist, pitch: ROOM_START.pitch }; modeWant = null; saveZoom('room', orbit.current); }
    if (!person.current?.parent) person.current = room.current?.getObjectByName('me') || null;
    const o = orbit.current, me = person.current; if (o.overview) eyesOn = false; /* zooming all the way out lands in "above" */
    const eyes = eyesOn && !o.overview; tellMode(o.overview ? 'above' : eyes ? 'eyes' : 'inside');
    if (me) me.visible = !eyes; /* through your own eyes you do not see your own figure */
    const tx = me ? me.position.x : 0, tz = me ? me.position.z : plan.d / 2 - 2, ty = (me ? me.position.y : 0) + AIM_Y;
    let fov = ROOM_FOV, offX = 0, offY = 0;
    if (eyes) {
      /* eyes: the camera sits at your head and looks the way the orbit faces (forward = (sin yaw, cos yaw)); a vertical drag looks up and down */
      const look = o.pitch - EYES.up, fx = Math.sin(o.yaw), fz = Math.cos(o.yaw), hy = (me ? me.position.y : 0) + EYES.y;
      st.want.set(tx + fx * 0.12, hy, tz + fz * 0.12); st.wantAim.set(tx + fx * 4 * Math.cos(look), hy - 4 * Math.sin(look), tz + fz * 4 * Math.cos(look)); fov = EYES.fov; offX = cardW / 2;
    }
    else if (o.overview) {
      /* above: an orbit round the middle of the place, far enough back to see all of it from any side; drag turns it, a vertical drag tilts it a little */
      // Lift the overview over a standing wall on the far half of an orbit.
      // The camera can still turn a full circle without removing either wall.
      const towardBack = plan.walls === 'none' ? 0 : Math.max(0, Math.cos(o.yaw)) / (plan.d / 2 + over.target.z);
      const towardLeft = plan.walls === 'all' ? Math.max(0, Math.sin(o.yaw)) / (plan.w / 2 + over.target.x) : 0;
      const clearPitch = Math.atan((plan.h + 0.5) * Math.max(towardBack, towardLeft));
      const pitch = Math.max(clearPitch, Math.min(ABOVE.max, Math.max(overviewMin, o.pitch)));
      const ballpark = stadium && plan.v === 'ballpark';
      const framing = countryside ? .79 : beach ? .75 : ballpark ? .76 : stadium ? .84 : ABOVE.back;
      const distance = over.pos.distanceTo(over.target) * framing;
      const [ox, oy, oz] = camOffset({ ...o, pitch }, beach || countryside ? Math.min(distance, 34) : distance);
      st.want.set(over.target.x + ox, over.target.y + oy, over.target.z + oz); st.wantAim.copy(over.target);
      if (falls) {
        const range = Math.min(W < H ? 57 : 49, Math.max(37, distance*.98));
        const [fx,fy,fz] = camOffset({...o,pitch},range);
        st.wantAim.set(0,-3.4,-19);
        st.want.set(st.wantAim.x+fx,st.wantAim.y+fy,st.wantAim.z+fz);
      }
      if (square) {
        // Face the letters on arrival. Keep the front approach and City Hall in frame.
        const aspect = Math.max(.34, (W-cardW)/H);
        const range = Math.max(34, 24/aspect + 8);
        const [sx,sy,sz] = camOffset({...o,pitch},range);
        st.wantAim.set(0,4,-3);
        st.want.set(sx,4+sy,sz-3);
      }
      if (countryside) st.wantAim.y += plan.v === 'pinelake' ? 2.0 : 1;
      if (stadium) st.wantAim.y += ballpark ? 6.9 : 2.2;
      fov = square ? 51 : falls ? 57 : ballpark ? 51 : 40; offX = over.off[0]; offY = square || falls || stadium || beach || countryside ? 0 : over.off[1];
    }
    else {
      const d = roomDist(o, tx, tz, plan), [ox, oy, oz] = camOffset(o, d);
      st.want.set(tx + ox, ty + oy, tz + oz); st.wantAim.set(tx, ty, tz); offX = cardW / 2; offY = H < 480 ? 22 : 40; /* lift the picture a little: the place bar and the bottom nav cover the lowest strip of the screen */
    }
    const k = st.first ? 1 : followK(dt, 9);
    if (st.first) { st.pos.copy(st.want); st.aim.copy(st.wantAim); st.off = offX; st.offY = offY; st.fov = fov; st.first = false; }
    else { st.pos.lerp(st.want, k); st.aim.lerp(st.wantAim, k); st.off += (offX - st.off) * k; st.offY += (offY - st.offY) * k; st.fov += (fov - st.fov) * k; }
    if (!o.overview) {
      if (plan.walls !== 'none') st.pos.z = Math.max(st.pos.z, -plan.d / 2 + 0.18);
      if (plan.walls === 'all') st.pos.x = Math.max(st.pos.x, -plan.w / 2 + 0.18);
    }
    const clipChanged = c.near !== 0.1 || c.far !== 400;
    c.near = 0.1; c.far = 400; c.position.copy(st.pos); c.lookAt(st.aim);
    if (Math.abs(c.fov - st.fov) > 1e-3 || c.aspect !== W / H) { c.fov = st.fov; c.aspect = W / H; }
    if (Math.abs(st.off) > 0.5 || Math.abs(st.offY) > 0.5) c.setViewOffset(W, H, st.off, st.offY, W, H); else if (c.view?.enabled) c.clearViewOffset();
    c.updateProjectionMatrix();
    camNow.x = c.position.x; camNow.y = c.position.y; camNow.z = c.position.z; camNow.tx = tx; camNow.ty = ty; camNow.tz = tz; camNow.overview = o.overview;
  });
  return null;
}

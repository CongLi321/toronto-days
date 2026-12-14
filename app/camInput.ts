'use client';
// The player's hands on the orbit camera (camRig.ts), shared by rooms (RoomCam.tsx) and streets (Street.tsx), 2026-11-28.
// - Mouse / one finger dragging on the 3D view: horizontal orbits 360 degrees, vertical tilts (pitch).
// - Wheel, or two-finger pinch: zoom. Rooms have one more step out: the whole-room overview.
// - Q / E held: orbit left / right (on a street E still enters a shop when you stand at its door; Street.tsx decides).
// Only pointers that start ON the canvas count, so the joystick, the Run button and every panel (all HTML on top of it) are left alone.
// A drag longer than TAP_SLOP pixels is not a tap: wasDrag() lets click handlers on people and objects ignore the release of a drag.
// The last zoom is remembered for the rest of the browser session (sessionStorage), one value for rooms and one for streets.
import { useEffect, useRef, type RefObject } from 'react';
import { useThree } from '@react-three/fiber';
import { TAP_SLOP, dragOrbit, pinchOrbit, zoomOrbit, type Orbit, type OrbitLimits } from './camRig';

let lastDrag = 0;
/** Was the pointer that just went up dragging the camera (more than TAP_SLOP pixels)? Click handlers call this and skip the click if so */
export const wasDrag = (): boolean => performance.now() - lastDrag < 250;

const ZKEY = 'tl_cam_zoom_';
export function loadZoom(kind: 'room' | 'street'): number | null {
  try { const v = Number(sessionStorage.getItem(ZKEY + kind)); return Number.isFinite(v) && v > 0 ? v : null; } catch { return null; }
}
export function saveZoom(kind: 'room' | 'street', o: Orbit) {
  try { sessionStorage.setItem(ZKEY + kind, String(o.overview ? 99 : Math.round(o.dist * 100) / 100)); } catch { /* private mode: not remembered */ }
}
/** Typing in a text box: the camera keys stay out of it */
export const typing = (e: KeyboardEvent): boolean => { const t = e.target as HTMLElement | null; return !!t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT' || t.isContentEditable); };

/**
 * Wire the canvas to an orbit held in `orbit` (a ref the scene reads every frame). `keys` gets q / e while held (the scene turns the
 * orbit by KEY_YAW * dt each frame, see camRig.turnOrbit). `kind` picks which remembered zoom is saved.
 * `qe`: let Q / E orbit (default true). Returns nothing; everything is cleaned up when the scene unmounts.
 */
export function useOrbitInput(orbit: RefObject<Orbit>, L: OrbitLimits, kind: 'room' | 'street', keys: RefObject<Record<string, boolean>>, qe = true) {
  const { gl } = useThree();
  const limits = useRef(L); limits.current = L;
  useEffect(() => {
    const el = gl.domElement, pts = new Map<number, { x: number; y: number }>();
    let moved = 0, pinch = 0;
    const set = (o: Orbit) => { orbit.current = o; };
    const down = (e: PointerEvent) => {
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      pts.set(e.pointerId, { x: e.clientX, y: e.clientY }); if (pts.size === 1) moved = 0;
      if (pts.size === 2) { const [a, b] = [...pts.values()]; pinch = Math.hypot(a.x - b.x, a.y - b.y); }
    };
    const move = (e: PointerEvent) => {
      const p = pts.get(e.pointerId); if (!p) return;
      const dx = e.clientX - p.x, dy = e.clientY - p.y; p.x = e.clientX; p.y = e.clientY;
      if (pts.size >= 2) {
        const [a, b] = [...pts.values()], now = Math.hypot(a.x - b.x, a.y - b.y);
        if (pinch > 0 && now > 0) { set(pinchOrbit(orbit.current, pinch, now, limits.current)); saveZoom(kind, orbit.current); }
        pinch = now; moved += TAP_SLOP + 1; return;
      }
      moved += Math.abs(dx) + Math.abs(dy);
      if (moved > TAP_SLOP) { set(dragOrbit(orbit.current, dx, dy, limits.current)); lastDrag = performance.now(); }
    };
    const up = (e: PointerEvent) => { if (!pts.has(e.pointerId)) return; pts.delete(e.pointerId); if (moved > TAP_SLOP) lastDrag = performance.now(); if (pts.size < 2) pinch = 0; };
    const wheel = (e: WheelEvent) => {
      e.preventDefault();
      const steps = Math.max(-3, Math.min(3, (e.deltaMode === 1 ? e.deltaY * 33 : e.deltaY) / 100));
      set(zoomOrbit(orbit.current, steps > 0 ? Math.max(steps, 0.0001) : steps, limits.current)); saveZoom(kind, orbit.current);
    };
    const kd = (e: KeyboardEvent) => { if (typing(e)) return; const k = e.key.toLowerCase(); if (qe && (k === 'q' || k === 'e')) keys.current[k] = true; };
    const ku = (e: KeyboardEvent) => { const k = e.key.toLowerCase(); if (k === 'q' || k === 'e') keys.current[k] = false; };
    const clear = () => { pts.clear(); pinch = 0; keys.current.q = false; keys.current.e = false; };
    el.addEventListener('pointerdown', down); addEventListener('pointermove', move); addEventListener('pointerup', up); addEventListener('pointercancel', up);
    el.addEventListener('wheel', wheel, { passive: false }); addEventListener('keydown', kd); addEventListener('keyup', ku); addEventListener('blur', clear);
    el.style.touchAction = 'none';
    /* dev / headless checks (not in production builds): window.__cam.get() / .set(orbit) read and move the live camera */
    if (process.env.NODE_ENV !== 'production') (window as unknown as Record<string, unknown>).__cam = { kind, get: () => orbit.current, set: (o: Partial<Orbit>) => { orbit.current = { ...orbit.current, ...o }; } };
    return () => {
      el.removeEventListener('pointerdown', down); removeEventListener('pointermove', move); removeEventListener('pointerup', up); removeEventListener('pointercancel', up);
      el.removeEventListener('wheel', wheel); removeEventListener('keydown', kd); removeEventListener('keyup', ku); removeEventListener('blur', clear);
    };
  }, [gl, orbit, kind, keys, qe]);
}

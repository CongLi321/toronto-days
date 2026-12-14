'use client';
// Draws the scenery billboards: boards on masts beside the highways and on rooftops on the city map (MapBillboards),
// rooftop boards, wall posters and a bus-shelter ad on the walkable streets (StreetBoards).
// What stands where, and the list of house ads, is in billboards.ts (pure, tested). Nothing gets a name pill.
// 2026-11-28: the boards are ad slots (server/adslots.mjs). A booked one shows the ad (promoTex, with "Ads" on it), counts a view when it is on screen, and opens the ad when tapped;
// a house ad opens the advertising contact.
// Cost: one canvas texture and one material per ad that is actually on screen, shared by every board that shows it;
// a map board is two draw calls (frame + face), a whole street's frames are one instanced mesh plus one face each.
import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { openPromo, sawPromo, usePromo } from './net';
import { posterTexture } from './billboardTexture';
import { wasDrag } from './camInput';
import { promoTex } from './Promos';
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { mats } from './CityExtras';
import { isLite } from './lite';
import { spreadXZ } from './spread';
import type { Layout } from './layouts';
import { BB_CLEAR, BB_H, BB_ROOF_CLEAR, BB_ROOF_H, BB_ROOF_W, BB_W, SHELTER, adIndex, liteBoards, mapBillboards, mapBoardSlot, streetBoards, type MapBillboard, type StreetBoard } from './billboards';

const MAT = new Map<string, THREE.MeshBasicMaterial>();
/** bright = shown as lit (the map's screens are drawn that way: not tone-mapped, nudged in front of the frame so the two never flicker far away) */
function adMat(i: number, tall: boolean, bright: boolean): THREE.MeshBasicMaterial {
  const k = i + (tall ? 't' : 'w') + (bright ? 'b' : '');
  let m = MAT.get(k); if (!m) { m = new THREE.MeshBasicMaterial({ map: posterTexture(i, tall), toneMapped: !bright, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }); MAT.set(k, m); }
  return m;
}
/** The face of one board. slot = the ad slot it sells (none: always the house ad). With a booking: the ad's own texture, tappable, a view counted when it is on screen
 *  (looked at every 1.5 s, like the roadside screens); bright = drawn lit (the map boards); both = the same face on the back too (the bus-shelter panel) */
export function Face({ slot, poster, location, w, h, z, bright, both }: { slot?: string; poster: number; location?: string; w: number; h: number; z: number; bright?: boolean; both?: boolean }) {
  const promo = usePromo(slot || '');
  const mat = useMemo(() => {
    if (!promo) return null;
    const tall = h > w, px = tall ? [256, Math.round((256 * h) / w)] : [Math.min(1024, Math.round((270 * w) / h)), 270];
    return new THREE.MeshBasicMaterial({ map: promoTex(promo, px[0], px[1]), toneMapped: !bright, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  }, [promo, w, h, bright]);
  useEffect(() => () => { mat?.map?.dispose(); mat?.dispose(); }, [mat]);
  const ref = useRef<THREE.Mesh>(null), last = useRef(0), v = useMemo(() => new THREE.Vector3(), []);
  useFrame(({ camera, clock }) => {
    if (!promo || !slot || !ref.current || clock.elapsedTime - last.current < 1.5) return; last.current = clock.elapsedTime;
    ref.current.getWorldPosition(v); const far = camera.position.distanceTo(v); v.project(camera);
    if (Math.abs(v.x) < 0.95 && Math.abs(v.y) < 0.95 && v.z < 1 && far < (bright ? 900 : 60)) sawPromo(promo, slot);
  });
  const tap = { onClick: (e: { stopPropagation: () => void }) => { e.stopPropagation(); if (!wasDrag()) openPromo(promo, poster, location || slot); }, onPointerOver: () => { document.body.style.cursor = 'pointer'; }, onPointerOut: () => { document.body.style.cursor = ''; } };
  const m = mat || adMat(poster, !!both && h > w, !!bright);
  return (
    <>
      <mesh ref={ref} position={[0, 0, z]} material={m} {...tap}><planeGeometry args={[w, h]} /></mesh>
      {both && <mesh position={[0, 0, -z]} rotation={[0, Math.PI, 0]} material={m} {...tap}><planeGeometry args={[w, h]} /></mesh>}
    </>
  );
}
let steel: THREE.MeshLambertMaterial | null = null;
export const steelMat = () => (steel ??= new THREE.MeshLambertMaterial({ color: '#2b3140' }));

// ── The city map ──
const merge = (parts: THREE.BufferGeometry[]): THREE.BufferGeometry => { const g = mergeGeometries(parts, false) as THREE.BufferGeometry; parts.forEach((p) => p.dispose()); return g; };
/** How far behind the face the mast stands */
const MAST_BACK = 1.1;
/** The head of a map board (frame, catwalk, and for rooftop boards two legs) as one geometry. Origin = the middle of the face's lower edge; the face looks towards +z and leans back by tilt.
 *  legs: rooftop boards stand on two legs that run on 13 m below the highest roof under the board, so a leg over a lower neighbour still reaches it */
function headGeo(w: number, h: number, tilt: number, legs: boolean): THREE.BufferGeometry {
  const lean = new THREE.Matrix4().makeRotationX(-tilt), up = new THREE.Matrix4().makeTranslation(0, (h / 2) * Math.cos(tilt), 0);
  const parts = [new THREE.BoxGeometry(w + 1.6, h + 1.6, 1), new THREE.BoxGeometry(w + 1.6, 0.5, 2.4).translate(0, -(h / 2 + 0.9), 1)].map((g) => g.applyMatrix4(lean).applyMatrix4(up));
  if (legs) for (const s of [-1, 1]) parts.push(new THREE.BoxGeometry(0.9, 17, 0.9).translate(s * w * 0.23, 1.2 - 8.5, -0.4));
  return merge(parts);
}
type Placed = { b: MapBillboard; x: number; z: number; w: number; h: number; bottom: number };
/** The scenery billboards of the city map. yaw / tilt: the same angles as the roadside screens (Promos.tsx), so every board faces the map camera, which never turns.
 *  All the masts are one mesh; the heads share two geometries (highway board, rooftop board); each face is one plane with the shared material of its ad */
export function MapBillboards({ yaw, tilt }: { yaw: number; tilt: number }) {
  const placed = useMemo<Placed[]>(() => mapBillboards(isLite()).map((b) => {
    /* like the roadside screens, the list is written in coordinates before the spread; a board rides with whatever it stands on */
    const [x, z] = spreadXZ(b.p[0], b.p[1]), roof = b.roof || 0;
    return { b, x, z, w: roof ? BB_ROOF_W : BB_W, h: roof ? BB_ROOF_H : BB_H, bottom: roof + (roof ? BB_ROOF_CLEAR : BB_CLEAR) };
  }), []);
  const G = useMemo(() => ({
    pole: headGeo(BB_W, BB_H, tilt, false), roof: headGeo(BB_ROOF_W, BB_ROOF_H, tilt, true),
    /* a mast from the ground to the middle of the board (a rooftop board's mast is hidden inside its building; if the building ever goes, the board is simply on a taller pole) */
    masts: placed.length ? merge(placed.map(({ x, z, w, h, bottom }) => { const H = bottom + (h / 2) * Math.cos(tilt), r = Math.max(0.6, w * 0.026); return new THREE.CylinderGeometry(r, r * 1.15, H, 10).translate(x - MAST_BACK * Math.sin(yaw), H / 2, z - MAST_BACK * Math.cos(yaw)); })) : null,
  }), [placed, yaw, tilt]);
  useEffect(() => () => { G.pole.dispose(); G.roof.dispose(); G.masts?.dispose(); }, [G]);
  return (
    <group name="map:billboards">
      {G.masts && <mesh name="map:billboards:masts" geometry={G.masts} material={steelMat()} />}
      {placed.map(({ b, x, z, w, h, bottom }) => (
        /* named like the roadside screens so the map checks (tools/headless/map-check.mjs, screens-shot.mjs) look at these too; no handlers: scenery cannot be tapped */
        <group key={b.id} name={'ext:screen:bb.' + b.id} userData={{ shift: [x - b.p[0], z - b.p[1]] }} position={[x, bottom, z]} rotation={[0, yaw, 0]}>
          <mesh geometry={b.roof ? G.roof : G.pole} material={steelMat()} />
          <group position={[0, (h / 2) * Math.cos(tilt), 0]} rotation={[-tilt, 0, 0]}>
            <Face slot={mapBoardSlot(b.id)} poster={adIndex(b.ad)} w={w} h={h} z={0.9} bright />
          </group>
        </group>
      ))}
    </group>
  );
}
// ── The walkable streets ──
type BoxIt = { m: THREE.Matrix4; c: string };
const DARK = '#1c2233', POST = '#3a3d45';
/** Every box of the street's boards (panels, legs, the shelter) as matrices for one instanced mesh */
function streetBoxes(list: StreetBoard[]): BoxIt[] {
  const out: BoxIt[] = [], q = new THREE.Quaternion(), e = new THREE.Euler();
  const put = (base: THREE.Matrix4 | null, p: [number, number, number], s: [number, number, number], c: string, rx = 0) => {
    const m = new THREE.Matrix4().compose(new THREE.Vector3(...p), q.setFromEuler(e.set(rx, 0, 0)).clone(), new THREE.Vector3(...s)); if (base) m.premultiply(base); out.push({ m, c });
  };
  for (const b of list) {
    const base = new THREE.Matrix4().compose(new THREE.Vector3(b.x, b.y, b.z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, b.ry, 0)), new THREE.Vector3(1, 1, 1));
    if (b.kind === 'wall') put(base, [0, 0, -0.1], [b.w + 0.24, b.h + 0.24, 0.12], DARK);
    else if (b.kind === 'roof') {
      const leg = b.y - b.h / 2 - (b.from ?? 0) + 0.2;
      put(base, [0, 0, -0.12], [b.w + 0.3, b.h + 0.3, 0.16], DARK);
      for (const s of [-1, 1]) {
        put(base, [s * b.w * 0.32, -(b.h / 2) - leg / 2 + 0.1, -0.14], [0.14, leg, 0.14], POST);
        /* a brace behind, from the roof up to the back of the board */
        put(base, [s * b.w * 0.32, -b.h * 0.2 - leg / 2, -0.75], [0.1, b.h * 0.75 + leg, 0.1], POST, -0.42);
      }
    } else if (b.at) {
      const [sx, sz] = b.at, side = b.side ?? 1, { len, depth, top } = SHELTER;
      put(null, [sx, top, sz], [len + 0.3, 0.08, depth + 0.2], POST);
      put(null, [sx, top / 2 + 0.05, sz + side * depth / 2], [len, top - 0.5, 0.05], '#a9c7d6');
      for (const k of [-1, 1]) put(null, [sx + len / 2, top / 2, sz + k * depth / 2], [0.08, top, 0.08], POST);
      put(null, [sx + 0.25, 0.48, sz + side * depth * 0.2], [1.5, 0.07, 0.36], '#8d6e63');
      for (const k of [-0.6, 0.6]) put(null, [sx + 0.25 + k, 0.24, sz + side * depth * 0.2], [0.07, 0.48, 0.3], POST);
      put(null, [b.x, top / 2, sz], [0.14, top, depth + 0.1], DARK);
    }
  }
  return out;
}
/** The boards of one walkable street (see streetBoards in billboards.ts). Scenery only: no click handlers, no labels, nothing collides */
export function StreetBoards({ L, district }: { L: Layout; district: string }) {
  const list = useMemo(() => { const all = streetBoards(L, district); return isLite() ? liteBoards(all) : all; }, [L, district]);
  const frames = useMemo(() => {
    const items = streetBoxes(list); if (!items.length) return null;
    const m = new THREE.InstancedMesh(mats().box, new THREE.MeshLambertMaterial({ color: '#ffffff' }), items.length), col = new THREE.Color();
    items.forEach((it, i) => { m.setMatrixAt(i, it.m); m.setColorAt(i, col.set(it.c)); });
    m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true; m.frustumCulled = false; return m;
  }, [list]);
  /* the material is made here and freed here; the box geometry is the one the whole city shares */
  useEffect(() => () => { if (frames) { (frames.material as THREE.Material).dispose(); frames.dispose(); } }, [frames]);
  if (!frames) return null;
  return (
    <group name="street:boards">
      <primitive object={frames} />
      {list.map((b, i) => {
        const tall = b.kind === 'shelter';
        return (
          <group key={i} position={[b.x, b.y, b.z]} rotation={[0, b.ry, 0]}>
            {/* the shelter's panel shows the ad on both sides */}
            <Face slot={b.slot} poster={b.ad} location={b.slot || 'street.' + district + '.board'} w={b.w} h={b.h} z={tall ? 0.09 : 0} both={tall} />
          </group>
        );
      })}
    </group>
  );
}

'use client';
// The billboards round a place you have entered (2026-11-29): two on masts at the back corners of the pad, one across the street on each side, a bus-shelter panel in front.
// Where they stand is billboards.ts sceneBoards (pure, tested); the faces are the same ones the map and the streets use (BillboardsView.tsx Face): a house ad,
// or the booked ad of its slot (the back-left board, "scene.<district>"), which can be tapped and counts a view while it is on screen.
import { useMemo } from 'react';
import * as THREE from 'three';
import { Face, steelMat } from './BillboardsView';
import type { SceneBoard } from './billboards';

/** list: the boards to draw (Interior.tsx hands in the ones that stand clear of the real-place backdrop: nothing passes through anything) */
export default function SceneBoards({ list }: { list: SceneBoard[] }) {
  const dark = useMemo(() => new THREE.MeshLambertMaterial({ color: '#1c2233' }), []);
  return (
    <group name="scene:boards">
      {list.map((b, i) => {
        const tall = b.kind === 'panel', bottom = b.y - b.h / 2;
        return (
          <group key={i} position={[b.x, 0, b.z]} rotation={[0, b.ry, 0]}>
            {/* the mast (or the panel's two posts), then the frame behind the face */}
            {tall
              ? [-1, 1].map((s) => <mesh key={s} position={[s * (b.w / 2 + 0.06), b.y - 0.1, 0]} material={steelMat()}><boxGeometry args={[0.1, b.h + 0.4, 0.14]} /></mesh>)
              : <mesh position={[0, bottom / 2, -0.35]} material={steelMat()}><cylinderGeometry args={[0.2, 0.26, bottom, 10]} /></mesh>}
            <mesh position={[0, b.y, tall ? 0 : -0.14]} material={dark}><boxGeometry args={[b.w + 0.3, b.h + 0.3, tall ? 0.1 : 0.2]} /></mesh>
            {!tall && <mesh position={[0, bottom - 0.25, 0.3]} material={steelMat()}><boxGeometry args={[b.w + 0.3, 0.1, 0.9]} /></mesh>}
            <group position={[0, b.y, 0]}><Face slot={b.slot} poster={b.ad} location={list[0]?.slot} w={b.w} h={b.h} z={tall ? 0.07 : 0.02} both={tall} /></group>
          </group>
        );
      })}
    </group>
  );
}

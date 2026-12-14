'use client';
// Draws a catalog piece (furnCatalog.ts) from its block parts. Geometries are shared unit shapes and
// materials are cached per colour, so a room full of furniture costs meshes, not new GPU buffers.
import { useMemo } from 'react';
import * as THREE from 'three';
import { propOf, type Part } from './furnCatalog';

const GEO = {
  b: new THREE.BoxGeometry(1, 1, 1), e: new THREE.BoxGeometry(1, 1, 1), g: new THREE.BoxGeometry(1, 1, 1),
  c: new THREE.CylinderGeometry(0.5, 0.5, 1, 16), s: new THREE.SphereGeometry(0.5, 14, 10), o: new THREE.SphereGeometry(0.5, 12, 8), k: new THREE.ConeGeometry(0.5, 1, 16),
};
const MATS = new Map<string, THREE.Material>();
function matOf(k: Part[0], col: string): THREE.Material {
  const key = k + col; let m = MATS.get(key);
  if (!m) {
    m = k === 'e' || k === 'o' ? new THREE.MeshBasicMaterial({ color: col, toneMapped: false })
      : k === 'g' ? new THREE.MeshLambertMaterial({ color: col, transparent: true, opacity: 0.38, depthWrite: false })
      : new THREE.MeshLambertMaterial({ color: col });
    MATS.set(key, m);
  }
  return m;
}

export default function FurnProp({ t }: { t: string }) {
  const parts = useMemo(() => propOf(t) || [], [t]);
  return (
    <group>
      {parts.map((p, i) => (
        <mesh key={i} geometry={GEO[p[0]]} material={matOf(p[0], p[7])} position={[p[1], p[2], p[3]]} scale={[p[4], p[5], p[6]]} rotation={[p[8] || 0, p[9] || 0, p[10] || 0]} />
      ))}
    </group>
  );
}

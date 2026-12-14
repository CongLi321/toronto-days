'use client';
// A soft round contact shadow on the ground under a person (2026-11-28). Person.tsx draws one under everyone, so people in rooms, on
// streets and on the map stand on the ground instead of floating. One shared texture, geometry and material (never disposed).
import * as THREE from 'three';
import { blobTex } from './roomLook';

const GEO = new THREE.PlaneGeometry(1, 1); GEO.rotateX(-Math.PI / 2);
const MAT: { m: THREE.MeshBasicMaterial | null } = { m: null };
function blobMat(): THREE.MeshBasicMaterial {
  if (!MAT.m) { MAT.m = new THREE.MeshBasicMaterial({ map: blobTex(), transparent: true, depthWrite: false, color: '#000000' }); MAT.m.userData.keep = true; }
  return MAT.m;
}
/** r: radius in metres (0.5 suits a 1.75 m figure); y: just above the floor so it does not flicker against it */
export default function ContactShadow({ r = 0.5, y = 0.015 }: { r?: number; y?: number }) {
  return <mesh geometry={GEO} material={blobMat()} position={[0, y, 0]} scale={[r * 2, 1, r * 2]} renderOrder={1} dispose={null} />;
}

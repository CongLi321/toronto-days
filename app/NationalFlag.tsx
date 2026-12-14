'use client';
// 大地图上的国旗：立在市政厅大屋顶正前方（南边）的升旗台上。旗的画法在 flagSpec.ts。
import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { FLAG_H, FLAG_W, drawFlag } from './flagSpec';
import { isLite } from './lite';
import { rigid } from './spread';

/** 市政厅大屋顶朝南那条边的正中（地图拉开之前的坐标，和 CityMap 里画屋顶的位置对应）；旗杆立在它正南 FRONT 远的地方 */
const ROOF_FRONT: [number, number] = [-90, 50], FRONT = 13;
/** 旗杆在地图上的位置（拉开以后的）：跟着市政厅那块地一起平移 */
export function flagXZ(): [number, number] { const [dx, dz] = rigid(ROOF_FRONT[0], ROOF_FRONT[1] - 8); return [ROOF_FRONT[0] + dx, ROOF_FRONT[1] + dz + FRONT]; }
/** 升旗台多宽、旗杆多高、旗面多长（枫叶旗：高是长的一半） */
export const FLAG_BASE = 9, POLE_H = 42, FLAG_LEN = 19.5;

export default function MapFlag() {
  const [x, z] = useMemo(() => flagXZ(), []);
  return <group name="ext:flag" userData={{ shift: rigid(ROOF_FRONT[0], ROOF_FRONT[1] - 8) }} position={[x, 1, z]}><CanadianFlagpole /></group>;
}

export function CanadianFlagpole({ height = POLE_H, length = FLAG_LEN, base = FLAG_BASE, yaw = -0.5 } = {}) {
  const tex = useMemo(() => { const c = document.createElement('canvas'); c.width = 800; c.height = 400; drawFlag(c.getContext('2d')!, 800); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; }, []);
  useEffect(() => () => tex.dispose(), [tex]);
  const M = useMemo(() => ({ stone: new THREE.MeshLambertMaterial({ color: '#d9d5cc' }), step: new THREE.MeshLambertMaterial({ color: '#c3beb3' }), pole: new THREE.MeshLambertMaterial({ color: '#f1f3f5' }), cap: new THREE.MeshLambertMaterial({ color: '#e0b93a' }) }), []);
  const H = (length * FLAG_H) / FLAG_W, cloth = useRef<THREE.Mesh>(null!);
  /* 旗面在风里轻轻摆：靠旗杆的那一边不动，越往外摆得越开。省电模式下不动 */
  useFrame(({ clock }) => {
    const m = cloth.current; if (!m || isLite()) return; const p = m.geometry.attributes.position as THREE.BufferAttribute, t = clock.elapsedTime;
    for (let i = 0; i < p.count; i++) { const u = p.getX(i) / length + 0.5; p.setZ(i, Math.sin(u * 7 - t * 3.2) * 0.9 * u + Math.sin(u * 3 - t * 1.7) * 0.5 * u); }
    p.needsUpdate = true;
  });
  return (
    <group>
      {/* 升旗台：两级台阶 */}
      <mesh position={[0, 0.5, 0]} material={M.step}><boxGeometry args={[base, 1, base]} /></mesh>
      <mesh position={[0, 1.4, 0]} material={M.stone}><boxGeometry args={[base - 3, 0.8, base - 3]} /></mesh>
      <mesh position={[0, 1.8 + height / 2, 0]} material={M.pole}><cylinderGeometry args={[0.28 * height / POLE_H, 0.42 * height / POLE_H, height, 10]} /></mesh>
      <mesh position={[0, 1.8 + height + 0.45, 0]} material={M.cap}><sphereGeometry args={[0.62, 10, 8]} /></mesh>
      {/* 旗面：旗杆在左、枫叶在正中；挂在杆顶。朝东南（镜头那边）斜一点，像被风吹开 */}
      <group position={[0, 1.8 + height - H / 2 - 0.4, 0]} rotation={[0, yaw, 0]}>
        <mesh name="maple-leaf" userData={{live:true}} ref={cloth} position={[length / 2 + 0.3, 0, 0]}><planeGeometry args={[length, H, 14, 1]} /><meshBasicMaterial map={tex} side={THREE.DoubleSide} toneMapped={false} /></mesh>
      </group>
    </group>
  );
}

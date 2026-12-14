'use client';
// Indoor scenes have a permanent north and west wall. Outdoor stages can keep a backdrop or an open horizon.
import { useEffect, useMemo, useRef, type ReactNode } from 'react';
import { useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { LIGHTING, gradientTex, lampsOf, lookOf, shadeTex, surfaceTex } from './roomLook';
import { hasApronWindows } from './pearsonApron';
import type { RoomPlan } from './roomKit';
function Wall({ side, mat, children, pos, size }: { side: 'back' | 'left'; mat: THREE.MeshStandardMaterial; children?: ReactNode; pos: [number, number, number]; size: [number, number, number] }) {
  return <group name={'shell:' + side}><mesh position={pos} material={mat} receiveShadow><boxGeometry args={size} /></mesh>{children}</group>;
}
/** The soft dark band at the foot of a wall: a strip on the floor side of the wall, dark at the bottom fading up */
function Foot({ w, at, ry }: { w: number; at: [number, number, number]; ry: number }) {
  const mat = useMemo(() => new THREE.MeshBasicMaterial({ map: shadeTex(), transparent: true, depthWrite: false, color: '#000000' }), []);
  useEffect(() => () => mat.dispose(), [mat]);
  return <mesh position={at} rotation={[0, ry, 0]} material={mat} renderOrder={1}><planeGeometry args={[w, 0.7]} /></mesh>;
}

export default function RoomShell({ plan, lite }: { plan: RoomPlan; lite: boolean }) {
  const { w, d, h } = plan, look = useMemo(() => lookOf(plan), [plan]), rig = LIGHTING[look.lighting], L = plan.light;
  const mats = useMemo(() => {
    const floor = new THREE.MeshStandardMaterial({ color: plan.floor, map: surfaceTex(look.floor, w, d), roughness: 0.82, metalness: 0 });
    const glass = plan.kind === 'lobby' && plan.v === 'cntower';
    const wall = (len: number, glazed = glass) => glazed
      ? new THREE.MeshStandardMaterial({ color: '#b8e3f2', roughness: 0.12, transparent: true, opacity: 0.18, depthWrite: false })
      : new THREE.MeshStandardMaterial({ color: plan.wall, map: surfaceTex(look.wall, len, h), roughness: 0.95, metalness: 0, transparent: false });
    return { floor, back: wall(w, glass || hasApronWindows(plan)), left: wall(d) };
  }, [plan, look, w, d, h]);
  useEffect(() => () => { for (const m of Object.values(mats)) { m.map?.dispose(); m.dispose(); } }, [mats]);
  /* The background behind and above the room: a soft two-colour gradient by lighting preset (DayNight.tsx leaves it alone while scene.userData.bg is set) */
  const { scene } = useThree();
  const beach = plan.kind === 'pier' && plan.v === 'beach';
  useEffect(() => {
    const [top, bottom] = (beach || plan.v === 'niagara' || plan.v === 'cedarfarm' || plan.v === 'pinelake') ? ['#81bcea', '#dceff6'] : rig.bg; const t = gradientTex(top, bottom);
    scene.userData.bg = t; scene.userData.fogTint = bottom; if (t) scene.background = t;
    return () => { delete scene.userData.bg; delete scene.userData.fogTint; };
  }, [scene, rig, beach, plan.v]);
  const lamps = useMemo(() => (lite ? [] : [...(look.lights || []), ...lampsOf(plan, look.lights?.length ? 0 : 2)].slice(0, 3)), [plan, look, lite]);
  const key = useRef<THREE.DirectionalLight>(null), R = Math.max(w, d) / 2 + 1.5;
  useEffect(() => { const k = key.current; if (!k) return; k.target.position.set(0, 0, 0); k.target.updateMatrixWorld(); }, []);
  const walls = plan.walls;
  return (
    <>
      <hemisphereLight args={[rig.sky, rig.ground, rig.hemiI]} />
      <ambientLight intensity={L.amb * rig.amb} color={L.tint} />
      <directionalLight ref={key} position={[-w * 0.22 - 2, h + 2.5, d * 0.32 + 3]} intensity={rig.keyI} color={rig.key} castShadow={!lite}
        shadow-mapSize={[1024, 1024]} shadow-bias={-0.0004} shadow-normalBias={0.03} shadow-radius={4}
        shadow-camera-left={-R} shadow-camera-right={R} shadow-camera-top={R} shadow-camera-bottom={-R} shadow-camera-near={0.5} shadow-camera-far={h + 30} />
      <pointLight position={[0, h - 0.4, 1]} intensity={L.point * 0.7} distance={Math.max(22, w * 2)} decay={1.4} color={L.tint} />
      {lamps.map((l, i) => <pointLight key={i} position={l.p} intensity={l.i ?? 3.2} distance={l.r ?? 7} decay={1.6} color={l.c ?? rig.key} />)}
      {!beach && <mesh position={[0, -0.1, 0]} material={mats.floor} receiveShadow><boxGeometry args={[w, 0.2, d]} /></mesh>}
      {walls !== 'none' && <Wall side="back" mat={mats.back} pos={[0, h / 2, -d / 2 - 0.1]} size={[w + 0.4, h, 0.2]}>{!lite && <Foot w={w} at={[0, 0.35, -d / 2 + 0.005]} ry={0} />}</Wall>}
      {walls === 'all' && <Wall side="left" mat={mats.left} pos={[-w / 2 - 0.1, h / 2, 0]} size={[0.2, h, d]}>{!lite && <Foot w={d} at={[-w / 2 + 0.005, 0.35, 0]} ry={Math.PI / 2} />}</Wall>}
    </>
  );
}

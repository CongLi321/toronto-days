'use client';
import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import Label from './Label';
import { PETS } from './data';
import { set, useGame } from './store';

/** 出租屋里的宠物：几个方块拼的小动物，在屋里慢慢溜达；点一下打开照顾面板 */
export default function Pet({ w: rw = 12, d: rd = 10 }: { w?: number; d?: number }) {
  const pet = useGame((s) => s.pet);
  const g = useRef<THREE.Group>(null!), tail = useRef<THREE.Mesh>(null!);
  const st = useRef({ x: 1.5, z: 1.2, tx: 1.5, tz: 1.2, wait: 1, ry: 0 });
  const def = pet ? PETS[pet.kind] : null;
  const mat = useMemo(() => ({ body: new THREE.MeshLambertMaterial({ color: def?.color || '#fff' }), dark: new THREE.MeshLambertMaterial({ color: def?.accent || '#333' }), eye: new THREE.MeshBasicMaterial({ color: '#1a1a1a' }) }), [def?.color, def?.accent]);
  useFrame((f, dt) => {
    const s = st.current, o = g.current; if (!o || !pet) return;
    const dx = s.tx - s.x, dz = s.tz - s.z, d = Math.hypot(dx, dz);
    if (d < 0.08) { s.wait -= dt; if (s.wait <= 0) { s.tx = (Math.random() - 0.5) * (rw - 2.6); s.tz = (Math.random() - 0.5) * (rd - 3); s.wait = 1.5 + Math.random() * 4; } }
    else { const v = (pet.kind === 'bird' ? 1.6 : 1.1) * dt; s.x += (dx / d) * Math.min(v, d); s.z += (dz / d) * Math.min(v, d); s.ry = Math.atan2(dx, dz); }
    s.x = Math.max(-rw / 2 + 0.8, Math.min(rw / 2 - 0.8, s.x)); s.z = Math.max(-rd / 2 + 0.8, Math.min(rd / 2 - 0.8, s.z)); // 搬到小屋后别卡在墙外
    o.position.set(s.x, pet.kind === 'bird' ? 0.02 + Math.abs(Math.sin(f.clock.elapsedTime * 9)) * (d < 0.08 ? 0 : 0.12) : 0, s.z);
    o.rotation.y += (((s.ry - o.rotation.y + Math.PI * 3) % (Math.PI * 2)) - Math.PI) * Math.min(1, dt * 7);
    if (tail.current) tail.current.rotation.y = Math.sin(f.clock.elapsedTime * (pet.kind === 'dog' ? 11 : 3)) * 0.5;
  });
  if (!pet || !def) return null;
  const open = (e: { stopPropagation: () => void }) => { e.stopPropagation(); set({ panel: 'pet' }); };
  return (
    <group ref={g} onClick={open}>
      {pet.kind === 'bird' ? (
        <group scale={0.5}>
          <mesh position={[0, 0.5, 0]} material={mat.body}><boxGeometry args={[0.42, 0.5, 0.6]} /></mesh>
          <mesh position={[0, 0.86, 0.22]} material={mat.body}><boxGeometry args={[0.36, 0.34, 0.36]} /></mesh>
          <mesh position={[0, 0.82, 0.45]} material={mat.dark}><boxGeometry args={[0.12, 0.1, 0.16]} /></mesh>
          <mesh ref={tail} position={[0, 0.5, -0.42]} material={mat.dark}><boxGeometry args={[0.2, 0.08, 0.4]} /></mesh>
          <mesh position={[0.19, 0.9, 0.3]} material={mat.eye}><boxGeometry args={[0.03, 0.06, 0.06]} /></mesh><mesh position={[-0.19, 0.9, 0.3]} material={mat.eye}><boxGeometry args={[0.03, 0.06, 0.06]} /></mesh>
        </group>
      ) : (
        <group scale={pet.kind === 'dog' ? 0.75 : 0.6}>
          <mesh position={[0, 0.48, 0]} material={mat.body}><boxGeometry args={[0.46, 0.42, 1.0]} /></mesh>
          <mesh position={[0, 0.72, 0.62]} material={mat.body}><boxGeometry args={[0.44, 0.42, 0.42]} /></mesh>
          {pet.kind === 'dog' && <mesh position={[0, 0.64, 0.88]} material={mat.dark}><boxGeometry args={[0.22, 0.18, 0.2]} /></mesh>}
          <mesh position={[0.15, 1.0, 0.6]} material={mat.dark}><boxGeometry args={[0.12, 0.18, 0.1]} /></mesh><mesh position={[-0.15, 1.0, 0.6]} material={mat.dark}><boxGeometry args={[0.12, 0.18, 0.1]} /></mesh>
          {[[0.15, 0.35], [-0.15, 0.35], [0.15, -0.35], [-0.15, -0.35]].map(([x, z], i) => <mesh key={i} position={[x, 0.14, z]} material={mat.body}><boxGeometry args={[0.13, 0.28, 0.13]} /></mesh>)}
          <mesh ref={tail} position={[0, 0.66, -0.6]} material={mat.dark}><boxGeometry args={[0.09, 0.09, 0.5]} /></mesh>
          <mesh position={[0.12, 0.78, 0.84]} material={mat.eye}><boxGeometry args={[0.06, 0.06, 0.02]} /></mesh><mesh position={[-0.12, 0.78, 0.84]} material={mat.eye}><boxGeometry args={[0.06, 0.06, 0.02]} /></mesh>
        </group>
      )}
      <Label position={[0, 1.25, 0]} kind="tag" px={22} text={`${def.icon} ${pet.name}`} />
    </group>
  );
}

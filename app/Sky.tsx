'use client';
import { useMemo, useRef, useEffect } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
/** The high sun and drifting clouds follow the camera across the city. */
export default function Sky({ far = 600 }: { far?: number }) {
  const root = useRef<THREE.Group>(null!);
  const N = 16, PUFFS = 5;
  const { mesh, base, mat } = useMemo(() => {
    let seed = 4242; const rnd = () => (seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff;
    // 云是不透明的：半透明的大球层层叠叠，核显画起来很吃力（实测大地图帧率直接少四成）。
    const m = new THREE.MeshBasicMaterial({ color: '#ffffff', fog: false });
    const im = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 8, 6), m, N * PUFFS); im.frustumCulled = false;
    // 每朵云由几个压扁的球拼成
    const b: { x: number; y: number; z: number; s: number; puffs: [number, number, number, number][] }[] = [];
    for (let i = 0; i < N; i++) {
      const s = 0.7 + rnd() * 0.9; const puffs: [number, number, number, number][] = [];
      for (let p = 0; p < PUFFS; p++) puffs.push([(p - 2) * 0.9 + (rnd() - 0.5) * 0.5, (rnd() - 0.5) * 0.35, (rnd() - 0.5) * 0.8, 0.7 + rnd() * 0.6]);
      // x 存方位角、z 存离相机多远（占尺度的几成）：云排成远处的一圈，贴着地平线往上一点，平视就能看到
      b.push({ x: rnd() * Math.PI * 2, y: 0.07 + rnd() * 0.15, z: 0.6 + rnd() * 0.4, s, puffs });
    }
    return { mesh: im, base: b, mat: m };
  }, []);
  const d = useMemo(() => new THREE.Object3D(), []);
  // 天空不在各个场景的根节点下面，场景卸载时没人替它释放：自己来（每进一次街道会漏一份云的几何体）
  useEffect(() => () => { mesh.geometry.dispose(); mesh.dispose(); mat.dispose(); }, [mesh, mat]);
  useFrame((st) => {
    const g = root.current; if (!g) return;
    g.position.set(st.camera.position.x, 0, st.camera.position.z);
    // 云：绕着天边慢慢转
    const drift = st.clock.elapsedTime * 0.004; const R = far * 0.95, unit = far * 0.05;
    let k = 0;
    for (const c of base) {
      const ang = c.x + drift, cx = Math.cos(ang) * c.z * R, cz = Math.sin(ang) * c.z * R, cy = c.y * far;
      for (const [px, py, pz, ps] of c.puffs) {
        d.position.set(cx + px * unit * c.s, cy + py * unit * c.s, cz + pz * unit * c.s); d.scale.set(unit * c.s * ps * 1.3, unit * c.s * ps * 0.55, unit * c.s * ps);
        d.updateMatrix(); mesh.setMatrixAt(k++, d.matrix);
      }
    }
    mesh.instanceMatrix.needsUpdate = true;
  });
  return (
    <group ref={root}>
      <primitive object={mesh} />
      <mesh name="sky:sun" position={[far * 0.6, far * 1.1, far * 0.4]} scale={far * 0.05}><sphereGeometry args={[1, 16, 12]} /><meshBasicMaterial color="#fff3c4" fog={false} /></mesh>
    </group>
  );
}

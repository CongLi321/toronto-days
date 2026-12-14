'use client';
import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { isLite } from './lite';
import Baked from './Baked';
import { inLake } from './geo';

/** 安大略湖的湖面：一条条慢慢漂的波纹，和几艘船（信贷港外的渔船、港口区的集装箱货轮、去水牛城的渡轮） */
export default function Sea() {
  const N = isLite() ? 40 : 90;
  const { mesh, base } = useMemo(() => {
    let seed = 2077; const rnd = () => (seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff;
    const geo = new THREE.PlaneGeometry(1, 1); geo.rotateX(-Math.PI / 2);
    const m = new THREE.InstancedMesh(geo, new THREE.MeshBasicMaterial({ color: '#d8f1ff', transparent: true, opacity: 0.22, depthWrite: false }), N); m.frustumCulled = false;
    // 每条波纹：起点、离岸多远、多长、漂得多快
    /* every ripple drifts back and forth inside one stretch of open water [x0, x1] on its own latitude: it never slides over the islands, the spit or a pier */
    const b: { x: number; z: number; len: number; sp: number; x0: number; x1: number }[] = [];
    for (let tries = 0; b.length < N && tries < N * 30; tries++) {
      const x = -720 + rnd() * 1440, z = 182 + rnd() * 230, len = 14 + rnd() * 34, sp = 2 + rnd() * 4; if (!inLake(x, z, 6)) continue;
      let x0 = x, x1 = x; while (x0 > -760 && inLake(x0 - 6, z, 5)) x0 -= 6; while (x1 < 760 && inLake(x1 + 6, z, 5)) x1 += 6;
      if (x1 - x0 < len + 10) continue; b.push({ x, z, len, sp, x0: x0 + len / 2, x1: x1 - len / 2 });
    }
    return { mesh: m, base: b };
  }, [N]);
  const d = useMemo(() => new THREE.Object3D(), []);
  const ferry = useRef<THREE.Group>(null!), cargo = useRef<THREE.Group>(null!), cargo2 = useRef<THREE.Group>(null!), boats = useRef<(THREE.Group | null)[]>([]);
  useFrame((st) => {
    const t = st.clock.elapsedTime;
    base.forEach((w, i) => {
      const span = w.x1 - w.x0, x = w.x0 + ((w.x - w.x0 + t * w.sp) % span);
      d.position.set(x, -0.36, w.z + Math.sin(t * 0.4 + i) * 1.2); d.scale.set(w.len, 1, 0.5 + Math.sin(t * 0.7 + i * 1.7) * 0.2); d.updateMatrix(); mesh.setMatrixAt(i, d.matrix);
    });
    mesh.instanceMatrix.needsUpdate = true;
    /* 每条船有自己的航道（z 不同），互相不交叉；来回的两头都在湖面上，不碰岸、不穿大桥（大桥从 (-392,176) 斜着伸到 (-78,452)，船都在它的一侧来回，不从桥下过） */
    const lane = (g: THREE.Group | null, x0: number, x1: number, z: number, sp: number, ph: number) => {
      if (!g) return; const u = (t * sp + ph) % 2, k = u < 1 ? u : 2 - u, e = k * k * (3 - 2 * k);
      g.position.set(x0 + (x1 - x0) * e, -0.3 + Math.sin(t * 0.8 + ph * 9) * 0.12, z + Math.sin(t * 0.15 + ph * 5) * 3); g.rotation.y = (u < 1) === (x1 > x0) ? 0 : Math.PI; g.rotation.z = Math.sin(t * 0.6 + ph * 3) * 0.012;
    };
    lane(cargo.current, 310, 640, 272, 0.012, 0.2); lane(cargo2.current, 720, -80, 352, 0.008, 0.9);
    boats.current.forEach((b, i) => lane(b, i ? -170 : -690, i ? -10 : -480, i ? 318 : 268, 0.011 + i * 0.004, 0.4 + i * 0.5));
    // 渡轮在信贷港和对岸之间来回：走大桥西边那片水，不从桥下穿
    /* 多伦多版：渡轮从市中心的码头（央街脚下）开到中央岛的码头，来回 */
    if (ferry.current) { const u = (t * 0.02) % 2, k = u < 1 ? u : 2 - u; ferry.current.position.set(92 - k * 110, -0.3, 184 + k * 62); ferry.current.rotation.y = u < 1 ? Math.PI + 0.513 : 0.513; }
  });
  const hull = (c: string) => <meshLambertMaterial color={c} />;
  return (
    <group>
      <primitive object={mesh} />
      {/* 每条船整条一起漂，零件相对船不动：船里面包 <Baked>，全是不透明的纯色方块，一条船并成一块画一次（Baked.tsx） */}
      {/* 港口区外的集装箱货轮 */}
      <group ref={cargo}><Baked>
        <mesh position={[0, 2, 0]}><boxGeometry args={[70, 4, 13]} />{hull('#37474f')}</mesh>
        <mesh position={[0, 0.5, 0]}><boxGeometry args={[70.4, 1.2, 13.4]} />{hull('#b71c1c')}</mesh>
        {[-22, -10, 2, 14].map((x, i) => [0, 1].map((row) => <mesh key={`${i}-${row}`} position={[x, 5.2 + row * 2.6, (i + row) % 2 ? 1.6 : -1.6]}><boxGeometry args={[10, 2.4, 8]} />{hull(['#1565c0', '#ef6c00', '#2e7d32', '#c62828', '#f9a825'][(i * 2 + row) % 5])}</mesh>))}
        <mesh position={[29, 7, 0]}><boxGeometry args={[7, 10, 10]} />{hull('#eceff1')}</mesh>
      </Baked></group>
      {/* 信贷港外的两条渔船 */}
      {/* 第二条货轮：走外面那条远一点的航道，船身是蓝的 */}
      <group ref={cargo2}><Baked>
        <mesh position={[0, 2.2, 0]}><boxGeometry args={[88, 4.4, 15]} />{hull('#1a3a5c')}</mesh>
        <mesh position={[0, 0.5, 0]}><boxGeometry args={[88.4, 1.2, 15.4]} />{hull('#b71c1c')}</mesh>
        {[-32, -20, -8, 4, 16].map((x, i) => [0, 1, 2].map((row) => <mesh key={`${i}-${row}`} position={[x, 5.7 + row * 2.6, 0]}><boxGeometry args={[10.6, 2.4, 13]} />{hull(['#ef6c00', '#1565c0', '#c62828', '#2e7d32', '#f9a825', '#6a1b9a'][(i + row * 2) % 6])}</mesh>))}
        <mesh position={[36, 8, 0]}><boxGeometry args={[8, 12, 12]} />{hull('#eceff1')}</mesh>
        <mesh position={[36, 15, 0]}><boxGeometry args={[2, 3, 2]} />{hull('#37474f')}</mesh>
      </Baked></group>
      {[0, 1].map((i) => (
        <group key={i} ref={(el) => { boats.current[i] = el; }}><Baked>
          <mesh position={[0, 0.8, 0]}><boxGeometry args={[14, 1.6, 4.2]} />{hull(i ? '#1e88e5' : '#2e7d32')}</mesh>
          <mesh position={[-3, 2.4, 0]}><boxGeometry args={[4, 1.8, 3]} />{hull('#fafafa')}</mesh>
          <mesh position={[2, 4, 0]}><boxGeometry args={[0.2, 5, 0.2]} />{hull('#5d4037')}</mesh>
        </Baked></group>
      ))}
      {/* 信贷港到对岸的渡轮 */}
      <group ref={ferry}><Baked>
        <mesh position={[0, 1.2, 0]}><boxGeometry args={[22, 2.4, 7]} />{hull('#fafafa')}</mesh>
        <mesh position={[-1, 3.2, 0]}><boxGeometry args={[15, 1.8, 6]} />{hull('#e3f2fd')}</mesh>
        <mesh position={[0, 0.3, 0]}><boxGeometry args={[22.2, 0.7, 7.2]} />{hull('#1565c0')}</mesh>
      </Baked></group>
    </group>
  );
}

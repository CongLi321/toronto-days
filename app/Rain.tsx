'use client';
import { useMemo, useRef, useEffect } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { dayOf, useGame } from './store';
import { isLite } from './lite';

/** 暴雨 / 暴风雪当天：跟着相机的一团雨丝 */
export default function Rain() {
  const wet = useGame((s) => s.event.day === dayOf(s.mins) && (s.event.id === 'rain' || s.event.id === 'typhoon'));
  const storm = useGame((s) => s.event.id === 'typhoon');
  const mode = useGame((s) => s.mode);
  const ref = useRef<THREE.LineSegments>(null!);
  const N = isLite() ? 900 : 2200;
  const big = mode === 'map';
  const { geo, speed } = useMemo(() => {
    const pos = new Float32Array(N * 6), sp = new Float32Array(N);
    const R = big ? 420 : 46, H = big ? 300 : 40, len = big ? 9 : 1.1;
    for (let i = 0; i < N; i++) {
      const x = (Math.random() - 0.5) * 2 * R, y = Math.random() * H, z = (Math.random() - 0.5) * 2 * R;
      pos.set([x, y, z, x + (storm ? len * 0.5 : len * 0.12), y - len, z], i * 6); sp[i] = (big ? 260 : 34) * (0.8 + Math.random() * 0.5);
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); return { geo: g, speed: sp };
  }, [big, storm]);
  useEffect(() => () => geo.dispose(), [geo]); /* 地图和街上的雨大小不一样，切换时会重做一份：旧的要释放 */
  useFrame((st, dt) => {
    if (!wet || !ref.current) return;
    const p = geo.attributes.position as THREE.BufferAttribute, a = p.array as Float32Array, H = big ? 300 : 40, d = Math.min(dt, 0.05);
    for (let i = 0; i < N; i++) {
      const fall = speed[i] * d * (storm ? 1.4 : 1); a[i * 6 + 1] -= fall; a[i * 6 + 4] -= fall;
      if (a[i * 6 + 4] < 0) { a[i * 6 + 1] += H; a[i * 6 + 4] += H; }
    }
    p.needsUpdate = true;
    // 雨跟着相机走（只跟水平位置）
    ref.current.position.set(st.camera.position.x, 0, st.camera.position.z - (big ? 260 : 0));
  });
  if (!wet || mode === 'room') return null;
  return (
    <lineSegments ref={ref} geometry={geo} frustumCulled={false}>
      <lineBasicMaterial color="#d6ecff" transparent opacity={0.55} depthWrite={false} />
    </lineSegments>
  );
}

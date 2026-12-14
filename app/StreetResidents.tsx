'use client';
import { messageResident } from './phone/navigation';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useFrame } from '@react-three/fiber';
import type * as THREE from 'three';
import Person, { type Anim } from './Person';
import OnlineDot from './OnlineDot';
import { wasDrag } from './camInput';
import { mats } from './CityExtras';
import { isLite } from './lite';
import type { Layout } from './layouts';
import { residents, visibleIn, walkOf } from './residents';
import { useResidentChat } from './residentChat';
import { assignSegs, segmentsOf, type Seg } from './residentLanes';
import type { DistrictId } from './data';

/** 一条街上最多画几位居民（再多帧数吃不消；省电模式减半）。真到场的可能比这多，只画排在前面的 */
export const RESIDENTS_SHOWN = 10;
/** 现在几点：平时就是现实里的时间。开发的时候可以在控制台设 window.__residentShift（毫秒）把钟拨到别的钟点，好检查不同时段街上的样子 */
const clock = () => Date.now() + ((process.env.NODE_ENV !== 'production' && typeof window !== 'undefined' && (window as unknown as { __residentShift?: number }).__residentShift) || 0);

/** 一位居民：沿着街来回走，偶尔开口说一句。点他（或者点他头顶的名字）打开聊天 */
function One({ i, place, L, seg }: { i: number; place: DistrictId; L: Layout; seg: Seg }) {
  const g = useRef<THREE.Group>(null!); const born = useRef(0); const placed = useRef(false);
  const [anim, setAnim] = useState<Anim>('Walk');
  const chatting = useResidentChat((s) => s.open === i);
  const r = residents()[i];
  useFrame((st, dt) => {
    const o = g.current; if (!o) return;
    /* 刚到的时候从小变大，不是凭空蹦出来 */
    born.current = Math.min(1, born.current + dt * 2.2); o.scale.setScalar(born.current);
    if (chatting) { if (anim !== 'Idle') setAnim('Idle'); return; } /* 正跟你说话：站住 */
    const now = clock(), w = walkOf(i, now, L.bounds, L.half, seg);
    o.position.set(w.x, w.moving ? Math.abs(Math.sin(now / 140 + i)) * 0.07 : 0, w.z);
    if (!placed.current) { placed.current = true; o.rotation.y = w.ry; }
    const d = Math.atan2(Math.sin(w.ry - o.rotation.y), Math.cos(w.ry - o.rotation.y)); o.rotation.y += d * Math.min(1, dt * 7);
    const want: Anim = w.moving ? 'Walk' : 'Idle'; if (want !== anim) setAnim(want);
  });
  const open = () => messageResident(i);
  const over = () => { document.body.style.cursor = 'pointer'; }, out = () => { document.body.style.cursor = ''; };
  useEffect(() => out, []);
  return (
    <group ref={g} scale={0} name={'res:' + i}>{/* name：检查“有没有穿过东西”的时候按它找 */}
      <Person look={r.look} anim={anim} scale={0.4} />
      <mesh geometry={mats().disc} material={mats().shadow} position={[0, 0.05, 0]} scale={0.52} />
      <mesh position={[0, 1, 0]} onClick={(e) => { e.stopPropagation(); if (!wasDrag()) open(); }} onPointerOver={over} onPointerOut={out}>
        <cylinderGeometry args={[0.55, 0.55, 2, 8]} /><meshBasicMaterial transparent opacity={0} depthWrite={false} />
      </mesh>
      <OnlineDot ai position={[0, 2.15, 0]} onClick={open} />
    </group>
  );
}

/** 这条街（或这个地标）上此刻在的居民。谁在、站在哪、说什么，都只看现实里的钟点，所以每个玩家看到的是同一批人 */
export default function Residents({ place, L }: { place: DistrictId; L: Layout }) {
  const [ids, setIds] = useState<number[]>([]);
  useEffect(() => {
    const max = isLite() ? Math.ceil(RESIDENTS_SHOWN / 2) : RESIDENTS_SHOWN;
    const look = () => setIds((old) => { const now = visibleIn(place, clock(), max); return now.length === old.length && now.every((v, k) => v === old[k]) ? old : now; });
    look(); const h = setInterval(look, 4000); return () => clearInterval(h);
  }, [place]);
  /* 各走各的一段：这一段上没有不动的东西，也不和别的居民共用（见 residentLanes.ts）。分到的段变了就重新进场（key 里带着段），不会横着穿过东西挪过去 */
  const segs = useMemo(() => assignSegs(ids, segmentsOf(L, place)), [ids, L, place]);
  return <>{ids.map((i) => { const s = segs.get(i); return s ? <One key={`${i}:${s.z}:${s.x0}`} i={i} place={place} L={L} seg={s} /> : null; })}</>;
}

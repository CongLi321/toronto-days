'use client';
// 路上（主人 2026-11-27 给了一张图：骑摩托在高架上跑，旁边是车流和广告牌）：出行不再是一段小动画，而是真的在路上走一段。
//   Motorcycle, Uber and Drive run on a two-way road (twoWay.ts): one lane each way, a yellow centre line, oncoming traffic in the left lane.
//   Motorcycle (and the fallback walk): the camera behind you (V switches to the handlebar view); you steer, and may pull into the oncoming lane to pass;
//   Drive: the driver's seat, wheel and dash in front of you; you steer the same way. Hitting an oncoming car is a bump, a honk and a little mood;
//   Uber: the back seat of a dark sedan, the driver and his phone in front of you; he passes on his own when the oncoming lane is clear;
//   坐地铁：站在车厢里往前看，隧道里的灯一道一道往后飞，高峰的时候前面挤满了人。
// 路、楼、路灯、广告牌、车流都是几种方块，各画一次（实例化），每帧只挪位置。进度、车道这些会变的数放在 trip.ts 的 rideLive 里，界面（RideHud.tsx）也读它。
import { useEffect, useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import Person from './Person';
import { openPromo } from './net';
import { posterTexture } from './billboardTexture';
import { isLite } from './lite';
import { glowMat } from './night';
import { sfx } from './sfx';
import { DRIVES, RIDE_SPEED, isGoRide } from './transit';
import { arriveRide, rideLive, type Ride } from './trip';
import { CENTRE_GAP, CURB_X, EDGE_X, LANE_XS, besideMe, carAhead, hitOncoming, laneOf, makeTraffic, oncomingClear, stepTraffic, type RoadCar } from './twoWay';
import { ownedMotorcycle, type MotorcycleId } from './motorcycles';
import { motorcycleBody } from './rooms/motorcycleBody';
import { SceneryParts } from './RoomBeyond';
import { bump, useGame } from './store';

/** 景物一圈多长：过了这么远又从头来 */
const LOOP = 320;
/** The two-way road (twoWay.ts): lane 0 = oncoming (left), lane 1 = yours (right). On foot (the fallback walk scene): three lines on the right-hand sidewalk */
const LANES_ROAD = LANE_XS, LANES_WALK = [4.9, 5.7, 6.5];
let seed = 7; const rnd = () => (seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff;
const wrap = (z0: number, dist: number) => 24 - (((z0 - dist) % LOOP) + LOOP) % LOOP; /* 从远处（负的）往镜头这边来，过了镜头后面 24 就回到最远 */

type Box = { x: number; y: number; z0: number; w: number; h: number; d: number; c: string };
/** 一批方块：各画一次，位置跟着走过的路往后退 */
function Scroll({ items, dist, glow = false, mat }: { items: Box[]; dist: { v: number }; glow?: boolean; mat?: THREE.Material }) {
  const ref = useRef<THREE.InstancedMesh>(null!), d = useMemo(() => new THREE.Object3D(), []);
  useEffect(() => { const m = ref.current, col = new THREE.Color(); items.forEach((it, i) => m.setColorAt(i, col.set(it.c))); if (m.instanceColor) m.instanceColor.needsUpdate = true; }, [items]);
  useFrame(() => { const m = ref.current; items.forEach((it, i) => { d.position.set(it.x, it.y, wrap(it.z0, dist.v)); d.scale.set(it.w, it.h, it.d); d.updateMatrix(); m.setMatrixAt(i, d.matrix); }); m.instanceMatrix.needsUpdate = true; });
  if (mat) return <instancedMesh ref={ref} args={[undefined, mat, items.length]} frustumCulled={false}><boxGeometry /></instancedMesh>;
  return <instancedMesh ref={ref} args={[undefined, undefined, items.length]} frustumCulled={false}><boxGeometry />{glow ? <meshBasicMaterial /> : <meshLambertMaterial />}</instancedMesh>;
}

/** 地铁：隧道和车厢。人站在车厢里往前看 */
/* Rail liveries. GO Train (TTC): red seats, silver walls, a dark tunnel. GO Train: GO Transit's green and white, running above ground in daylight */
const RAIL = { ttc: { seat: '#b71c1c', back: '#d32f2f', wall: '#dfe5ec', out: '#0b0e1a', band: '#d32f2f', end: '#cfd8e2' }, go: { seat: '#00693c', back: '#00853f', wall: '#ffffff', out: '#bfe3f7', band: '#00853f', end: '#00853f' } };
function Metro({ dist, crowded, go = false }: { dist: { v: number }; crowded: boolean; go?: boolean }) {
  const C = go ? RAIL.go : RAIL.ttc;
  const lights = useMemo<Box[]>(() => Array.from({ length: 28 }, (_, i) => ({ x: i % 2 ? 2.6 : -2.6, y: 1.5, z0: i * (LOOP / 28), w: 0.1, h: 0.34, d: 6, c: i % 7 === 3 ? '#ffd27a' : '#9fd8ff' })), []); /* 灯带在车窗那么高，自己发亮：从窗里看出去是一道一道往后飞的光 */
  const crowd = useMemo(() => Array.from({ length: crowded ? 12 : 3 }, (_, i) => ({ x: ((i * 37) % 9) / 9 * 1.7 - 0.85, z: -1.2 - (crowded ? i * 0.62 : i * 2.6), h: 1.5 + ((i * 13) % 5) * 0.05, c: ['#3f51b5', '#c2185b', '#00796b', '#5d4037', '#455a64', '#e65100'][i % 6], ph: i * 1.7 })), [crowded]);
  /* GO Train: it runs above ground, so the windows show the trip — trees, back yards and houses on the land side, Lake Ontario on the other,
     signal masts, a station platform with its green GO sign, a condo cluster now and then, and the CN Tower far off */
  const land = useMemo<Box[]>(() => {
    if (!go) return []; const out: Box[] = []; let sd = 91; const r = () => (sd = (sd * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff;
    for (let i = 0; i < 46; i++) { const z0 = (i / 46) * LOOP + r() * 4, x = -(5 + r() * 9), h = 2.2 + r() * 2.6; out.push({ x, y: h / 2 - 0.6, z0, w: 0.35, h, d: 0.35, c: '#6b4a2e' }, { x, y: h - 0.2, z0, w: 2 + r() * 1.4, h: 2 + r() * 1.2, d: 2 + r() * 1.4, c: ['#2e7d32', '#388e3c', '#43a047', '#c0392b'][r() < 0.08 ? 3 : (r() * 3) | 0] }); }
    for (let i = 0; i < 22; i++) { const z0 = (i / 22) * LOOP + 6, x = -(15 + r() * 10), h = 3 + r() * 2; out.push({ x, y: h / 2 - 0.6, z0, w: 5, h, d: 6, c: ['#b5533c', '#d8c3a5', '#8d6e63', '#cfd8dc'][i % 4] }, { x, y: h - 0.2, z0, w: 5.4, h: 0.7, d: 6.4, c: ['#5d4037', '#37474f', '#7b1e1e'][i % 3] }); }
    for (let i = 0; i < 5; i++) { const z0 = 40 + i * 62, x = -(30 + r() * 8), h = 22 + r() * 22; out.push({ x, y: h / 2 - 0.6, z0, w: 7, h, d: 7, c: i % 2 ? '#9fc3d8' : '#b0bec5' }); }
    for (let i = 0; i < 16; i++) out.push({ x: -3.1, y: 2.4, z0: i * (LOOP / 16), w: 0.14, h: 6, d: 0.14, c: '#8a939c' });
    out.push({ x: -3.4, y: 0.1, z0: 150, w: 1.6, h: 0.5, d: 46, c: '#c9ced4' }, { x: -4.0, y: 2.6, z0: 150, w: 0.2, h: 0.9, d: 6, c: '#00853f' }, { x: -4.0, y: 1.4, z0: 138, w: 0.5, h: 2.4, d: 0.5, c: '#ffffff' }, { x: -4.0, y: 1.4, z0: 162, w: 0.5, h: 2.4, d: 0.5, c: '#ffffff' });
    out.push({ x: -70, y: 40, z0: 250, w: 2.4, h: 82, d: 2.4, c: '#aab4bd' }, { x: -70, y: 58, z0: 250, w: 7, h: 4, d: 7, c: '#c7ced6' });
    for (let i = 0; i < 9; i++) { const z0 = 12 + i * 35; out.push({ x: 16 + r() * 22, y: 0.2, z0, w: 0.2, h: 3.4, d: 0.2, c: '#f5f5f5' }, { x: 16.6 + r() * 22, y: 1.2, z0, w: 0.1, h: 2.2, d: 1.6, c: '#ffffff' }); }
    return out;
  }, [go]);
  const people = useRef<THREE.Group>(null!), handles = useRef<THREE.Group>(null!);
  useFrame((st) => { const t = st.clock.elapsedTime; people.current?.children.forEach((g, i) => { g.rotation.z = Math.sin(t * 2.1 + crowd[i].ph) * 0.035; }); handles.current?.children.forEach((g, i) => { g.rotation.z = Math.sin(t * 2.6 + i) * 0.16; }); });
  return (
    <group>
      {/* 隧道：黑的，两边墙上的灯带往后飞 */}
      <mesh position={[0, go ? 60 : 2, -150]}><boxGeometry args={go ? [260, 160, 360] : [9, 6, 340]} /><meshBasicMaterial color={C.out} side={THREE.BackSide} /></mesh>
      {!go && <Scroll items={lights} dist={dist} glow />}
      {go && <>
        <mesh position={[-60, -0.62, -150]} rotation={[-Math.PI / 2, 0, 0]}><planeGeometry args={[117, 340]} /><meshLambertMaterial color="#7fb069" /></mesh>
        <mesh position={[61, -0.62, -150]} rotation={[-Math.PI / 2, 0, 0]}><planeGeometry args={[117, 340]} /><meshLambertMaterial color="#3d9bd1" /></mesh>
        <mesh position={[0, -0.6, -150]} rotation={[-Math.PI / 2, 0, 0]}><planeGeometry args={[6, 340]} /><meshLambertMaterial color="#8d8478" /></mesh>
        <Scroll items={land} dist={dist} />
      </>}
      {/* 车厢：地板、两边的墙和窗、顶、两排座位、三根立柱、一排拉环 */}
      <mesh position={[0, 0.02, -6]}><boxGeometry args={[2.7, 0.04, 16]} /><meshLambertMaterial color="#8a93a0" /></mesh>
      <mesh position={[0, 2.32, -6]}><boxGeometry args={[2.7, 0.06, 16]} /><meshBasicMaterial color="#e9edf2" /></mesh>
      {[-1, 1].map((s) => <group key={s}>
        <mesh position={[s * 1.36, 0.55, -6]}><boxGeometry args={[0.06, 1.1, 16]} /><meshLambertMaterial color={C.wall} /></mesh>
        <mesh position={[s * 1.32, 1.02, -6]}><boxGeometry args={[0.02, 0.12, 16]} /><meshBasicMaterial color={C.band} /></mesh>
        <mesh position={[s * 1.36, 2.05, -6]}><boxGeometry args={[0.06, 0.5, 16]} /><meshLambertMaterial color="#dfe5ec" /></mesh>
        {[0, 1, 2, 3, 4, 5].map((k) => <mesh key={k} position={[s * 1.36, 1.45, -0.6 - k * 2.6]}><boxGeometry args={[0.06, 0.72, 0.5]} /><meshLambertMaterial color="#dfe5ec" /></mesh>)}
        {!go && <><mesh position={[s * 1.08, 0.45, -6]}><boxGeometry args={[0.5, 0.12, 15]} /><meshLambertMaterial color={C.seat} /></mesh>
        <mesh position={[s * 1.28, 0.8, -6]}><boxGeometry args={[0.1, 0.6, 15]} /><meshLambertMaterial color={C.back} /></mesh></>}
        {go && Array.from({ length: 9 }, (_, k) => <group key={k} position={[s * 0.86, 0, -1.4 - k * 1.45]}><mesh position={[0, 0.45, 0]}><boxGeometry args={[0.86, 0.12, 0.5]} /><meshLambertMaterial color={C.seat} /></mesh><mesh position={[0, 0.9, -0.24]}><boxGeometry args={[0.86, 0.9, 0.09]} /><meshLambertMaterial color={C.back} /></mesh><mesh position={[0, 1.38, -0.24]}><boxGeometry args={[0.5, 0.14, 0.1]} /><meshLambertMaterial color="#ffffff" /></mesh></group>)}
      </group>)}
      {!go && [-2.2, -6, -9.8].map((z) => <mesh key={z} position={[0, 1.16, z]}><cylinderGeometry args={[0.03, 0.03, 2.3, 8]} /><meshLambertMaterial color="#f5c542" /></mesh>)}
      {/* the yellow grab rail down the middle is a GO train thing: the GO coach has seats for everyone (in daylight it read as a stray line across the ceiling) */}
      {!go && <mesh position={[0, 2.12, -6]} rotation={[Math.PI / 2, 0, 0]}><cylinderGeometry args={[0.025, 0.025, 15, 6]} /><meshLambertMaterial color="#f5c542" /></mesh>}
      <group ref={handles} visible={!go}>{Array.from({ length: 9 }, (_, i) => <group key={i} position={[0, 2.12, -1 - i * 1.5]}><mesh position={[0, -0.2, 0]}><boxGeometry args={[0.03, 0.34, 0.03]} /><meshLambertMaterial color="#9aa5ad" /></mesh><mesh position={[0, -0.4, 0]}><torusGeometry args={[0.07, 0.016, 6, 12]} /><meshLambertMaterial color="#eceff1" /></mesh></group>)}</group>
      {/* 车头那一头的门和上面的报站屏 */}
      <mesh position={[0, 1.1, -13.9]}><boxGeometry args={[2.7, 2.4, 0.1]} /><meshLambertMaterial color={C.end} /></mesh>
      <mesh position={[0, 2.02, -13.8]}><boxGeometry args={[1.5, 0.22, 0.06]} /><meshBasicMaterial color={crowded ? '#e8543f' : '#12a05c'} /></mesh>
      {/* 车厢里的人：一个圆柱加一个圆头，跟着车晃 */}
      <group ref={people}>{crowd.map((p, i) => <group key={i} position={go ? [(i % 2 ? 1 : -1) * (0.66 + (i % 3) * 0.2), -0.42, -1.4 - (i % 9) * 1.45] : [p.x, 0, p.z]}><mesh position={[0, p.h / 2, 0]}><cylinderGeometry args={[0.2, 0.17, p.h, 10]} /><meshLambertMaterial color={p.c} /></mesh><mesh position={[0, p.h + 0.13, 0]}><sphereGeometry args={[0.13, 12, 10]} /><meshLambertMaterial color="#2b2118" /></mesh></group>)}</group>
    </group>
  );
}

/** 一辆方块搭的车：车身、车顶、尾灯。front = 车头那一头的两盏灯（夜里亮的光晕材质，由场景传进来） */
export function BoxCar({ color, big = 1, head }: { color: string; big?: number; head?: THREE.Material }) {
  return (
    <group scale={big}>
      <mesh position={[0, 0.55, 0]}><boxGeometry args={[1.8, 0.62, 4.1]} /><meshLambertMaterial color={color} /></mesh>
      <mesh position={[0, 1.08, 0.15]}><boxGeometry args={[1.62, 0.5, 2.1]} /><meshLambertMaterial color="#1e2a38" /></mesh>
      {[-0.62, 0.62].map((x) => <mesh key={x} position={[x, 0.62, 2.06]}><boxGeometry args={[0.36, 0.14, 0.05]} /><meshBasicMaterial color="#ff3b30" /></mesh>)}
      {[[-0.92, 1.35], [0.92, 1.35], [-0.92, -1.35], [0.92, -1.35]].map(([x, z], i) => <mesh key={i} position={[x, 0.3, z]} rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[0.3, 0.3, 0.22, 12]} /><meshLambertMaterial color="#15171c" /></mesh>)}
      {head && <Heads y={0.62} z={-2.07} x={0.6} mat={head} />}
    </group>
  );
}
/** The two headlights at the front of a vehicle (front = -z): a pale lens by day, a glow and a cone of light on the road at night */
function Heads({ x, y, z, mat }: { x: number; y: number; z: number; mat: THREE.Material }) {
  return (
    <group>
      {[-x, x].map((hx) => <group key={hx}>
        <mesh position={[hx, y, z - 0.01]}><boxGeometry args={[0.34, 0.16, 0.04]} /><meshBasicMaterial color="#fff8e1" /></mesh>
        <mesh position={[hx, y, z - 0.05]} material={mat}><sphereGeometry args={[0.22, 10, 8]} /></mesh>
      </group>)}
      <mesh position={[0, 0.03, z - 5.5]} rotation={[-Math.PI / 2, 0, 0]} material={mat}><planeGeometry args={[2.6, 10]} /></mesh>
    </group>
  );
}
/** One vehicle of the two-way traffic, front towards -z (the oncoming ones are turned round): a car, a van, a TTC bus, a box truck */
function RoadVeh({ c, head }: { c: RoadCar; head: THREE.Material }) {
  if (c.kind === 'car') return <BoxCar color={c.color} head={head} />;
  const tail = (w: number, y: number, z: number) => [-w, w].map((x) => <mesh key={x} position={[x, y, z]}><boxGeometry args={[0.3, 0.2, 0.05]} /><meshBasicMaterial color="#ff3b30" /></mesh>);
  const wheels = (w: number, zs: number[], r: number) => zs.flatMap((z) => [-w, w].map((x) => <mesh key={x + ':' + z} position={[x, r, z]} rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[r, r, 0.26, 12]} /><meshLambertMaterial color="#15171c" /></mesh>));
  if (c.kind === 'van') return (
    <group>
      <mesh position={[0, 1.2, 0.2]}><boxGeometry args={[2, 1.9, 4.6]} /><meshLambertMaterial color={c.color} /></mesh>
      <mesh position={[0, 0.8, -2.35]}><boxGeometry args={[1.96, 1.0, 0.9]} /><meshLambertMaterial color={c.color} /></mesh>
      <mesh position={[0, 1.6, -2.15]}><boxGeometry args={[1.8, 0.7, 0.5]} /><meshLambertMaterial color="#1e2a38" /></mesh>
      {tail(0.75, 0.8, 2.52)}{wheels(0.95, [-1.8, 1.6], 0.36)}<Heads x={0.65} y={0.85} z={-2.8} mat={head} />
    </group>
  );
  if (c.kind === 'bus') return (
    <group>{/* TTC bus: red skirt, white body, the dark window band, the route sign over the windscreen */}
      <mesh position={[0, 0.75, 0]}><boxGeometry args={[2.6, 0.9, 12]} /><meshLambertMaterial color="#d3222a" /></mesh>
      <mesh position={[0, 2.1, 0]}><boxGeometry args={[2.6, 1.8, 12]} /><meshLambertMaterial color="#f2f2f2" /></mesh>
      <mesh position={[0, 2.25, 0]}><boxGeometry args={[2.64, 1.0, 11.4]} /><meshLambertMaterial color="#1c2530" /></mesh>
      <mesh position={[0, 1.9, -6.02]}><boxGeometry args={[2.3, 1.5, 0.06]} /><meshLambertMaterial color="#1c2530" /></mesh>
      <mesh position={[0, 2.85, -6.03]}><boxGeometry args={[1.8, 0.28, 0.05]} /><meshBasicMaterial color="#ffb300" /></mesh>
      {tail(1.0, 0.9, 6.02)}{wheels(1.2, [-3.8, 3.6], 0.5)}<Heads x={0.95} y={0.8} z={-6.02} mat={head} />
    </group>
  );
  return (
    <group>{/* box truck: a cab and a tall white box */}
      <mesh position={[0, 2.0, 1.2]}><boxGeometry args={[2.5, 2.9, 6.4]} /><meshLambertMaterial color={c.color} /></mesh>
      <mesh position={[0, 1.3, -3.2]}><boxGeometry args={[2.4, 1.9, 2.2]} /><meshLambertMaterial color="#2a6fdb" /></mesh>
      <mesh position={[0, 1.75, -4.3]}><boxGeometry args={[2.2, 0.8, 0.05]} /><meshLambertMaterial color="#1e2a38" /></mesh>
      {tail(1.0, 0.8, 4.42)}{wheels(1.15, [-3.2, 2.6, 3.6], 0.5)}<Heads x={0.85} y={0.8} z={-4.31} mat={head} />
    </group>
  );
}

function Moto() {
  const id = useGame((s) => ownedMotorcycle(s.motorcycle));
  return <MotorcycleModel id={id} />;
}

export function MotorcycleModel({id}: {id: MotorcycleId}) {
  const parts = useMemo(() => motorcycleBody(id), [id]);
  return <SceneryParts name={'motorcycle-' + id} parts={parts} />;
}

/** The phone on the Uber's dash: a little route map with the car, the route and the pin */
function routeTex(dest: string): THREE.CanvasTexture {
  const c = document.createElement('canvas'); c.width = 128; c.height = 224; const g = c.getContext('2d')!;
  g.fillStyle = '#e9eef2'; g.fillRect(0, 0, 128, 224);
  g.strokeStyle = '#ffffff'; g.lineWidth = 6; for (let i = 0; i < 6; i++) { g.beginPath(); g.moveTo(0, 30 + i * 36); g.lineTo(128, 22 + i * 36); g.stroke(); g.beginPath(); g.moveTo(14 + i * 24, 28); g.lineTo(18 + i * 24, 224); g.stroke(); }
  g.fillStyle = '#b6dcb0'; g.fillRect(70, 110, 40, 30); g.fillStyle = '#9cc8e6'; g.fillRect(0, 190, 128, 34);
  g.strokeStyle = '#1e88e5'; g.lineWidth = 7; g.lineCap = 'round'; g.lineJoin = 'round'; g.beginPath(); g.moveTo(40, 176); g.lineTo(42, 102); g.lineTo(90, 96); g.lineTo(92, 46); g.stroke();
  g.fillStyle = '#111'; g.beginPath(); g.arc(40, 176, 7, 0, 7); g.fill(); g.fillStyle = '#e53935'; g.beginPath(); g.arc(92, 42, 8, 0, 7); g.fill();
  g.fillStyle = '#000000'; g.fillRect(0, 0, 128, 22); g.fillStyle = '#fff'; g.font = 'bold 12px sans-serif'; g.fillText(('To ' + dest).slice(0, 18), 6, 15);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

export default function RideScene({ ride }: { ride: Ride }) {
  const camera = useThree((s) => s.camera) as THREE.PerspectiveCamera; const look = useGame((s) => s.look);
  const way = ride.way, walk = way === 'walk', metro = way === 'metro', moto = way === 'ebike', drives = DRIVES.includes(way), LANES = walk ? LANES_WALK : LANES_ROAD, lite = isLite();
  const dist = useMemo(() => ({ v: 0 }), []), t = useRef(0), px = useRef(LANES[1]), done = useRef(false);
  /* Lights that only show at night (DayNight.tsx sets their opacity from the clock): headlights, street lamps, lit shop windows */
  const glow = useMemo(() => ({ head: glowMat('#fff2c0', 0.4), lamp: glowMat('#ffd98a', 0.32), win: glowMat('#ffcf7a', 0.75, false) }), []);
  useEffect(() => () => { glow.head.dispose(); glow.lamp.dispose(); glow.win.dispose(); }, [glow]);
  /* The roadside: Toronto houses (brick semis with dark roofs), a strip of shops with awnings, boulevard trees, hydro poles on the left,
     street lamps on the right, the broken half of the centre line. Laid out once with a fixed seed: the same street every trip */
  const world = useMemo(() => {
    seed = 20261127; const dash: Box[] = [], lamps: Box[] = [], lampGlow: Box[] = [], blds: Box[] = [], wins: Box[] = [], trees: Box[] = [], poles: Box[] = [];
    for (let i = 0; i < 36; i++) dash.push({ x: CENTRE_GAP, y: 0.03, z0: i * (LOOP / 36), w: 0.12, h: 0.02, d: 3, c: '#f2c230' });
    for (let i = 0; i < 10; i++) { const z0 = i * 32; lamps.push({ x: 7.4, y: 3.8, z0, w: 0.16, h: 7.6, d: 0.16, c: '#7d868f' }, { x: 6.2, y: 7.55, z0, w: 2.4, h: 0.12, d: 0.14, c: '#7d868f' }, { x: 5.1, y: 7.42, z0, w: 0.7, h: 0.18, d: 0.36, c: '#e8e4d0' }); lampGlow.push({ x: 4.4, y: 0.05, z0, w: 4, h: 0.02, d: 5, c: '#ffffff' }, { x: 5.1, y: 7.25, z0, w: 1.0, h: 0.2, d: 0.6, c: '#ffffff' }); }
    for (let i = 0; i < 8; i++) { const z0 = i * 40 + 8; poles.push({ x: -7.8, y: 5, z0, w: 0.26, h: 10, d: 0.26, c: '#6b4f36' }, { x: -7.8, y: 9.3, z0, w: 2.6, h: 0.14, d: 0.14, c: '#6b4f36' }, { x: -7.2, y: 8.7, z0, w: 0.4, h: 0.6, d: 0.4, c: '#8a939c' }); }
    const brick = ['#c0683f', '#d27a4e', '#b25a3e', '#e3cfa8', '#c9c3b8', '#d66d4f', '#efdcbc'], roof = ['#5b6068', '#6d4c41', '#4f5862', '#7a5a48'];
    const n = lite ? 20 : 36, step = LOOP / (n / 2);
    for (let i = 0; i < n; i++) {
      const s = i % 2 ? 1 : -1, z0 = Math.floor(i / 2) * step + (s > 0 ? step / 2 : 0) + rnd() * 3, shop = i % 7 === 3 || i % 7 === 4;
      if (shop) { /* a two-storey shop at the sidewalk: brick, a coloured awning over a big window, two windows upstairs */
        const h = 7, x = s * 14, f = x - s * 4.5; blds.push({ x, y: h / 2, z0, w: 9, h, d: 12, c: brick[(rnd() * 3) | 0] }, { x: f - s * 0.5, y: 3.1, z0, w: 1.0, h: 0.35, d: 11, c: ['#00853f', '#d3222a', '#1565c0', '#f9a825'][i % 4] }, { x: f - s * 0.03, y: 1.5, z0, w: 0.08, h: 2.0, d: 9, c: '#9fc3d8' }, { x: f - s * 0.03, y: 5.1, z0: z0 - 2.5, w: 0.08, h: 1.3, d: 1.6, c: '#9fc3d8' }, { x: f - s * 0.03, y: 5.1, z0: z0 + 2.5, w: 0.08, h: 1.3, d: 1.6, c: '#9fc3d8' });
        wins.push({ x: f - s * 0.08, y: 1.5, z0, w: 0.04, h: 2.0, d: 9, c: '#ffffff' });
      } else { /* a Toronto semi set back behind a front lawn: brick, a pitched roof (two steps), white-trimmed windows, a porch and its door */
        const h = 6 + rnd() * 2.5, w = 7 + rnd() * 2, x = s * (16 + rnd() * 3), f = x - s * (w / 2); blds.push({ x, y: h / 2, z0, w, h, d: 8, c: brick[(rnd() * brick.length) | 0] }, { x, y: h + 0.6, z0, w: w + 0.6, h: 1.2, d: 8.6, c: roof[(rnd() * roof.length) | 0] }, { x, y: h + 1.6, z0, w: w * 0.55, h: 0.9, d: 6, c: roof[(rnd() * roof.length) | 0] },
          { x: f - s * 0.9, y: 1.2, z0, w: 1.8, h: 0.2, d: 3.2, c: '#f1ece2' }, { x: f - s * 0.04, y: 1.2, z0: z0 - 0.9, w: 0.08, h: 2.2, d: 1.0, c: '#5d4037' }, { x: f - s * 0.04, y: h * 0.62, z0: z0 + 1.6, w: 0.08, h: 1.3, d: 1.4, c: '#f4f4f0' }, { x: f - s * 0.06, y: h * 0.62, z0: z0 + 1.6, w: 0.08, h: 1.05, d: 1.15, c: '#8fb3cc' }, { x: f - s * 0.06, y: 1.6, z0: z0 + 1.8, w: 0.08, h: 1.1, d: 1.3, c: '#8fb3cc' });
        wins.push({ x: f - s * 0.1, y: h * 0.62, z0: z0 + 1.6, w: 0.04, h: 1.05, d: 1.15, c: '#ffffff' });
      }
    }
    for (let i = 0; i < (lite ? 14 : 26); i++) { const s = i % 2 ? 1 : -1, z0 = i * (LOOP / (lite ? 14 : 26)) + 5, h = 2.2 + rnd() * 1.4; trees.push({ x: s * 8.1, y: h / 2, z0, w: 0.3, h, d: 0.3, c: '#6d4c41' }, { x: s * 8.1, y: h + 1.2, z0, w: 2.8, h: 2.6, d: 2.8, c: ['#4caf50', '#43a047', '#7cb342'][i % 3] }); }
    return { dash, lamps, lampGlow, blds, wins, trees, poles };
  }, [lite]);
  /* 路边的三块广告牌：挂的是游戏自己的招租广告（和大地图上那几块一样） */
  const boards = useMemo(() => [0, 1, 2].map((k) => ({ z0: 40 + k * 105, side: k % 2 ? 1 : -1, tex: posterTexture(k) })), []);
  const boardRefs = useRef<(THREE.Group | null)[]>([]);
  /* The two-way traffic (twoWay.ts): slower cars ahead in your lane, oncoming cars, a TTC bus and trucks in the other. On foot it drives past beside you */
  const road = useMemo(() => (metro ? [] : makeTraffic(lite)), [metro, lite]);
  /* on foot (the fallback walk scene): other people on the sidewalk, slower than you */
  const people = useMemo(() => Array.from({ length: walk ? (lite ? 3 : 5) : 0 }, (_, i) => ({ lane: i % 3, ahead: 26 + i * 21 + (i % 2) * 9, k: 0.45 + ((i * 7) % 5) * 0.07, c: ['#f4c20d', '#2a6fdb', '#e0e4ea', '#c62828', '#37474f'][i % 5] })), [walk, lite]);
  const tex = useMemo(() => (way === 'taxi' ? routeTex(ride.toName.replace(/ · Go home$/, '')) : null), [way, ride.toName]);
  useEffect(() => () => tex?.dispose(), [tex]);
  const carRefs = useRef<(THREE.Group | null)[]>([]), folkRefs = useRef<(THREE.Group | null)[]>([]), me = useRef<THREE.Group>(null!), cockpit = useRef<THREE.Group>(null!), driver = useRef<THREE.Group>(null!);
  /* 镜头的远近是这个场景自己的：走的时候还回去 */
  useEffect(() => { const keep = { near: camera.near, far: camera.far, fov: camera.fov }; camera.near = 0.08; camera.far = 700; camera.fov = 58; camera.updateProjectionMatrix();
    rideLive.progress = 0; rideLive.phase = ride.waitMs > 0 ? 'wait' : 'go'; rideLive.lane = 1; rideLive.speed = 0; rideLive.blocked = false; rideLive.cam = 0;
    return () => { camera.near = keep.near; camera.far = keep.far; camera.fov = keep.fov; camera.updateProjectionMatrix(); }; }, [camera, ride]);
  useFrame((_, raw) => {
    const dt = Math.min(0.05, raw), L = rideLive; t.current += dt; L.t = t.current;
    if (L.phase === 'wait' && t.current * 1000 >= ride.waitMs) L.phase = 'go';
    const going = L.phase === 'go' && !done.current, base = RIDE_SPEED[way];
    let slow = 1; L.blocked = false;
    if (walk) {
      /* 前面同一条道上的行人：被压住只能跟着走，直到换一条 */
      /* 2026-11-29 (owner: "when I pick walking I should not have to steer: the character walks there by itself, quickly"): on foot you weave round people on your own —
         when someone is close ahead in your lane, you move to the nearest lane that is clear; only if all three are taken do you fall in behind for a moment */
      const taken = (lane: number) => people.some((c) => c.lane === lane && c.ahead > 0.3 && c.ahead < 3.4);
      if (going && taken(L.lane)) { const free = [L.lane - 1, L.lane + 1, L.lane - 2, L.lane + 2].find((l) => l >= 0 && l < 3 && !taken(l)); if (free !== undefined) L.lane = free; }
      for (const c of people) if (c.lane === L.lane && c.ahead > 0.5 && c.ahead < 2.2) { slow = Math.min(slow, c.k); L.blocked = true; }
    } else {
      /* a slower car ahead in your lane: you follow at its speed until you pull out and pass it on the oncoming side */
      const ahead = carAhead(road, px.current, 9);
      if (ahead && ahead.d - ahead.len / 2 < 8) { slow = Math.min(1, ahead.v / base); L.blocked = true; }
      L.clear = oncomingClear(road, 140);
      L.danger = laneOf(px.current) === 'oncoming' && !oncomingClear(road, 70);
      /* the Uber driver passes on his own: out when the oncoming lane is clear, back in once past (or as soon as something comes) */
      if (!drives) {
        const inMine = road.some((c) => c.lane === 'mine' && c.d > -c.len / 2 - 4 && c.d < c.len / 2 + 9);
        if (L.lane === 1 && L.blocked && L.clear) L.lane = 0;
        else if (L.lane === 0 && (!inMine || (!oncomingClear(road, 45) && !besideMe(road)))) L.lane = 1;
      }
    }
    /* 自己开车、骑摩托：踩油门快三成多，踩刹车慢一半；被前面的车压着的时候油门不管用，得先打方向超过去 */
    const gas = drives && !walk ? L.gas : 0, want = !going ? 0 : L.blocked ? Math.min(slow, gas < 0 ? 0.45 : 1) : gas > 0 ? 1.35 : gas < 0 ? 0.45 : 1;
    L.speed += (want - L.speed) * Math.min(1, dt * 3);
    if (going) { L.progress = Math.min(1, L.progress + (dt * 1000 / ride.ms) * L.speed); dist.v += dt * base * L.speed; }
    stepTraffic(road, dt, going ? base * L.speed : 0);
    for (const c of people) { c.ahead -= dt * base * (L.speed - (going ? c.k : 0)); if (c.ahead < -18) { c.ahead = 110 + ((c.ahead * -7) % 70); c.lane = (c.lane + 1 + (Math.floor(dist.v) % 2)) % 3; } }
    px.current += (LANES[L.lane] - px.current) * Math.min(1, dt * (moto ? 5 : 4));
    /* over the centre line into an oncoming car: a bump, a honk, a little lost mood; you are shoved back into your lane and slowed right down */
    if (going && !walk) { const hit = hitOncoming(road, px.current, moto ? 0.45 : 0.92, moto ? 1.0 : 2.1); if (hit) { L.crashes++; L.crashAt = t.current; L.speed = 0.15; L.lane = 1; px.current = Math.max(px.current, 0.2); sfx('horn'); bump('fun', -5); } }
    road.forEach((c, i) => { const g = carRefs.current[i]; if (g) { g.position.set(LANES_ROAD[c.lane === 'mine' ? 1 : 0], 0, -c.d); g.rotation.y = c.lane === 'mine' ? 0 : Math.PI; } });
    people.forEach((c, i) => { const g = folkRefs.current[i]; if (g) g.position.set(LANES_WALK[c.lane], 0.18, -c.ahead); });
    boards.forEach((b, i) => { const g = boardRefs.current[i]; if (g) g.position.set(b.side * 19, 0, wrap(b.z0, dist.v)); });
    const third = L.cam === 0 && (moto || walk);
    if (me.current) { me.current.position.set(px.current, walk ? 0.18 : 0, 0); me.current.rotation.z = (LANES[L.lane] - px.current) * (walk ? 0 : moto ? -0.14 : -0.05); me.current.visible = !metro && third; }
    if (cockpit.current) { cockpit.current.position.set(px.current, 0, 0); cockpit.current.rotation.z = moto ? (LANES[L.lane] - px.current) * -0.1 : 0; cockpit.current.visible = !metro && !third; }
    if (driver.current) driver.current.rotation.y = Math.sin(t.current * 0.7) * 0.12 + (L.lane === 0 ? 0.25 : 0);
    /* a bump: the camera shakes for half a second */
    const sh = t.current - L.crashAt < 0.5 ? (0.5 - (t.current - L.crashAt)) * 0.3 : 0, jx = sh ? (Math.random() - 0.5) * sh : 0, jy = sh ? (Math.random() - 0.5) * sh : 0;
    /* 镜头：身后（摩托、走路默认）或者第一人称（车里、地铁里、切过去以后） */
    const bob = walk ? Math.sin(t.current * 9) * 0.04 * L.speed : metro ? Math.sin(t.current * 5) * 0.012 : 0;
    if (metro) { camera.position.set(0.1 + Math.sin(t.current * 1.7) * 0.02, 1.58 + bob, 0.6); camera.lookAt(0, 1.4, -12); }
    else if (third && moto) { camera.position.set(px.current * 0.8 + 0.3 + jx, 2.5 + jy, 6.0); camera.lookAt(px.current, 1.0, -16); }
    else if (third && walk) { camera.position.set(px.current - 0.6, 2.3 + bob, 4.4); camera.lookAt(px.current - 1.2, 1.3, -8); }
    else if (way === 'taxi') { camera.position.set(px.current + 0.2 + jx, 1.4 + jy, 1.3); camera.lookAt(px.current + 0.05, 1.0, -30); } /* the right rear seat: the driver's head on the left, the phone on the dash, the road between the seats */
    else if (way === 'car') { camera.position.set(px.current - 0.38 + jx, 1.24 + jy, -0.05); camera.lookAt(px.current - 0.38, 0.95, -30); }
    else { camera.position.set(px.current + jx, (walk ? 1.62 : 1.45) + bob + jy, moto ? 0.2 : 0.15); camera.lookAt(px.current, walk ? 1.5 : 0.9, -30); }
    if (L.progress >= 1 && !done.current) { done.current = true; arriveRide(); }
  });
  if (metro) return <Metro dist={dist} crowded={ride.crowded} go={isGoRide(ride.mins)} />;
  const carColor = way === 'taxi' ? '#1b1d22' : ride.car === 'lux' ? '#1b1b22' : ride.car === 'bmw' ? '#1f3a5f' : ride.car === 'audi' ? '#5a6068' : ride.car === 'suv' ? '#2f6f4f' : '#f2f2f2';
  return (
    <group>
      {/* the ground: grass, the asphalt of the two lanes, the yellow centre line (solid on the oncoming side, broken on yours), white edge lines, curbs, sidewalks */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.02, -140]}><planeGeometry args={[400, 340]} /><meshLambertMaterial color="#7fb069" /></mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, -140]}><planeGeometry args={[CURB_X * 2, 340]} /><meshLambertMaterial color="#45444d" /></mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[-CENTRE_GAP, 0.025, -140]}><planeGeometry args={[0.12, 340]} /><meshBasicMaterial color="#f2c230" /></mesh>
      <Scroll items={world.dash} dist={dist} />
      {[-1, 1].map((s) => <group key={s}>
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[s * EDGE_X, 0.025, -140]}><planeGeometry args={[0.14, 340]} /><meshBasicMaterial color="#f4f4f0" /></mesh>
        <mesh position={[s * (CURB_X + 0.1), 0.08, -140]}><boxGeometry args={[0.2, 0.16, 340]} /><meshLambertMaterial color="#d9d5ca" /></mesh>
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[s * 5.6, 0.16, -140]}><planeGeometry args={[3.2, 340]} /><meshLambertMaterial color="#cfc9bb" /></mesh>
      </group>)}
      {/* hydro wires along the poles on the left */}
      {[-8.9, -6.7, -7.2].map((x, i) => <mesh key={x} position={[x, i === 2 ? 8.6 : 9.4, -140]}><boxGeometry args={[0.03, 0.03, 340]} /><meshBasicMaterial color="#2b2b2b" /></mesh>)}
      {/* far ahead, downtown: a few towers and the CN Tower */}
      <group position={[-30, 0, -330]}>
        {[[-40, 60, '#9fb6cc'], [-22, 90, '#b0bec5'], [12, 74, '#8fa8bf'], [34, 50, '#c5ced6']].map(([x, h, c], i) => <mesh key={i} position={[x as number, (h as number) / 2, -20]}><boxGeometry args={[14, h as number, 14]} /><meshLambertMaterial color={c as string} /></mesh>)}
        <mesh position={[0, 90, 0]}><cylinderGeometry args={[1.6, 4, 180, 10]} /><meshLambertMaterial color="#c9ccd1" /></mesh>
        <mesh position={[0, 120, 0]}><cylinderGeometry args={[8, 8, 8, 16]} /><meshLambertMaterial color="#b9bdc3" /></mesh>
        <mesh position={[0, 165, 0]}><cylinderGeometry args={[0.6, 1.2, 50, 8]} /><meshLambertMaterial color="#d0d3d8" /></mesh>
      </group>
      <Scroll items={world.lamps} dist={dist} /><Scroll items={world.poles} dist={dist} /><Scroll items={world.blds} dist={dist} /><Scroll items={world.trees} dist={dist} />
      <Scroll items={world.lampGlow} dist={dist} mat={glow.lamp} /><Scroll items={world.wins} dist={dist} mat={glow.win} />
      {boards.map((b, i) => (
        <group key={i} ref={(g) => { boardRefs.current[i] = g; }}>
          <mesh position={[0, 3.2, 0]}><boxGeometry args={[0.5, 6.4, 0.5]} /><meshLambertMaterial color="#2b2f3a" /></mesh>
          <mesh position={[0, 9.2, 0]} rotation={[0, -b.side * 0.5, 0]}><boxGeometry args={[13.6, 6.2, 0.4]} /><meshLambertMaterial color="#15171c" /></mesh>
          <mesh onClick={e => { e.stopPropagation(); openPromo(null, i, 'Roadside billboard'); }} position={[-b.side * 0.105, 9.2, 0.193]} rotation={[0, -b.side * 0.5, 0]}><planeGeometry args={[13, 5.6]} /><meshBasicMaterial map={b.tex} /></mesh>
        </group>
      ))}
      {road.map((c, i) => <group key={'r' + i} ref={(g) => { carRefs.current[i] = g; }}><RoadVeh c={c} head={glow.head} /></group>)}
      {people.map((c, i) => <group key={'p' + i} ref={(g) => { folkRefs.current[i] = g; }}><mesh position={[0, 0.8, 0]}><cylinderGeometry args={[0.22, 0.19, 1.6, 10]} /><meshLambertMaterial color={c.c} /></mesh><mesh position={[0, 1.74, 0]}><sphereGeometry args={[0.14, 12, 10]} /><meshLambertMaterial color="#2b2118" /></mesh></group>)}
      {/* you, seen from behind: on foot, or on the motorcycle (the rider sits on the seat, hands on the bar) */}
      <group ref={me}>
        {moto && <><group position={[0, 0.5, 0.28]} rotation={[0, Math.PI, 0]}><Person look={look} anim="Sitting" /></group><Moto /><mesh position={[0, 1.95, 0.22]}><sphereGeometry args={[0.2, 14, 12]} /><meshLambertMaterial color="#111317" /></mesh><Heads x={0.01} y={0.94} z={-0.86} mat={glow.head} /></>}
        {walk && <group rotation={[0, Math.PI, 0]}><Person look={look} anim="Walk" /></group>}
      </group>
      {/* 第一人称的时候眼前的东西：车头、仪表台、方向盘（自己开）；后排看出去的前座、司机和手机（Uber）；摩托的车把、油箱和仪表 */}
      <group ref={cockpit}>
        {(way === 'car' || way === 'taxi') && <>
          <mesh position={[0, 0.74, -1.9]}><boxGeometry args={[1.84, 0.12, 1.9]} /><meshLambertMaterial color={carColor} /></mesh>
          <mesh position={[0, way === 'car' ? 0.82 : 0.9, -0.92]}><boxGeometry args={[1.84, 0.3, 0.42]} /><meshLambertMaterial color="#16181d" /></mesh>
          {[-0.94, 0.94].map((x) => <mesh key={x} position={[x, 1.42, -0.86]} rotation={[0.5, 0, 0]}><boxGeometry args={[0.08, 1.0, 0.08]} /><meshLambertMaterial color="#16181d" /></mesh>)}
          <mesh position={[0, 1.96, -0.2]}><boxGeometry args={[1.9, 0.06, 2.4]} /><meshBasicMaterial color={way === 'taxi' ? '#6f7178' : '#3b4049'} /></mesh>
          <mesh position={[0, 1.7, -0.98]}><boxGeometry args={[0.3, 0.08, 0.04]} /><meshLambertMaterial color="#111" /></mesh>
          {/* your own headlights light the road ahead at night (the lamps themselves are under the hood line) */}
          <mesh position={[0, 0.03, -8.5]} rotation={[-Math.PI / 2, 0, 0]} material={glow.head}><planeGeometry args={[2.8, 11]} /></mesh>
        </>}
        {way === 'car' && <>
          <mesh position={[-0.38, 0.95, -0.62]} rotation={[1.15, 0, 0]}><torusGeometry args={[0.16, 0.02, 8, 22]} /><meshLambertMaterial color={ride.car === 'lux' || ride.car === 'bmw' ? '#c9a04a' : '#30343c'} /></mesh>
          <mesh position={[-0.38, 0.99, -0.72]}><boxGeometry args={[0.26, 0.08, 0.02]} /><meshBasicMaterial color="#14304f" /></mesh>
          <mesh position={[0.02, 0.99, -0.76]} rotation={[-0.35, 0, 0]}><boxGeometry args={[0.13, 0.08, 0.02]} /><meshBasicMaterial color="#1e6fc0" /></mesh>
        </>}
        {way === 'taxi' && <>
          {/* the back seat of a dark sedan, seen from behind the passenger seat: the two front seats and headrests, the driver on the left,
              his phone on the dash mount with the route, the rear-view mirror, the B-pillars, a grey headliner */}
          {[-0.42, 0.42].map((x) => <group key={x}>
            <mesh position={[x, 1.0, 0.3]}><boxGeometry args={[0.5, 0.62, 0.14]} /><meshLambertMaterial color="#55585f" /></mesh>
            <mesh position={[x, 1.45, 0.32]}><boxGeometry args={[0.26, 0.17, 0.1]} /><meshLambertMaterial color="#55585f" /></mesh>
            {[-0.07, 0.07].map((p) => <mesh key={p} position={[x + p, 1.34, 0.32]}><boxGeometry args={[0.015, 0.08, 0.015]} /><meshLambertMaterial color="#9aa0a6" /></mesh>)}
          </group>)}
          {[-0.9, 0.9].map((x) => <mesh key={x} position={[x, 1.4, 0.55]}><boxGeometry args={[0.08, 0.8, 0.18]} /><meshLambertMaterial color="#3a3d44" /></mesh>)}
          <group ref={driver} position={[-0.42, 1.58, 0.16]}>
            <mesh><sphereGeometry args={[0.12, 14, 12]} /><meshLambertMaterial color="#8d5a3b" /></mesh>
            <mesh position={[0, 0.05, 0.02]}><sphereGeometry args={[0.125, 14, 12, 0, Math.PI * 2, 0, Math.PI / 2]} /><meshLambertMaterial color="#1f1712" /></mesh>
          </group>
          <mesh position={[-0.42, 1.34, 0.17]}><boxGeometry args={[0.46, 0.22, 0.2]} /><meshLambertMaterial color="#37474f" /></mesh>
          <mesh position={[-0.02, 1.12, -0.8]} rotation={[-0.3, 0, 0]}><boxGeometry args={[0.13, 0.22, 0.015]} /><meshLambertMaterial color="#111" /></mesh>
          <mesh position={[-0.02, 1.12, -0.79]} rotation={[-0.3, 0, 0]}><planeGeometry args={[0.115, 0.2]} /><meshBasicMaterial map={tex} /></mesh>
          <mesh position={[-0.02, 1.02, -0.83]}><boxGeometry args={[0.025, 0.1, 0.025]} /><meshLambertMaterial color="#222" /></mesh>
          <mesh position={[0, 0.82, 0.5]}><boxGeometry args={[0.24, 0.2, 0.5]} /><meshLambertMaterial color="#3a3d44" /></mesh>
        </>}
        {moto && <>
          {/* the rider's view: the tank, the handlebar with its grips and mirrors, the speedometer, the headlight shell, gloves on the grips */}
          <mesh position={[0, 0.9, -0.3]}><boxGeometry args={[0.34, 0.18, 0.5]} /><meshLambertMaterial color="#c62828" /></mesh>
          <mesh position={[0, 1.08, -0.95]}><boxGeometry args={[0.8, 0.035, 0.035]} /><meshLambertMaterial color="#2b2f36" /></mesh>
          {[-0.4, 0.4].map((x) => <group key={x}>
            <mesh position={[x, 1.08, -0.95]}><boxGeometry args={[0.15, 0.06, 0.06]} /><meshLambertMaterial color="#111" /></mesh>
            <mesh position={[x * 1.1, 1.25, -1.0]}><boxGeometry args={[0.015, 0.3, 0.015]} /><meshLambertMaterial color="#2b2f36" /></mesh>
            <mesh position={[x * 1.12, 1.4, -1.0]}><boxGeometry args={[0.13, 0.07, 0.015]} /><meshLambertMaterial color="#7f9db5" /></mesh>
          </group>)}
          <mesh position={[0, 1.07, -1.02]} rotation={[-1.1, 0, 0]}><cylinderGeometry args={[0.05, 0.05, 0.02, 18]} /><meshBasicMaterial color="#e8f1ff" /></mesh>
          <mesh position={[0, 1.07, -1.025]} rotation={[-1.1, 0, 0]}><torusGeometry args={[0.053, 0.008, 6, 20]} /><meshBasicMaterial color="#c62828" /></mesh>
          <mesh position={[0, 0.98, -1.1]}><boxGeometry args={[0.26, 0.14, 0.1]} /><meshLambertMaterial color="#1b1d22" /></mesh>
          <mesh position={[0, 0.03, -7]} rotation={[-Math.PI / 2, 0, 0]} material={glow.head}><planeGeometry args={[2.2, 10]} /></mesh>
        </>}
      </group>
    </group>
  );
}

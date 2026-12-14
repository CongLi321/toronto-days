'use client';
import { Suspense, useEffect, useMemo, useRef } from 'react';
import { useThree, type ThreeEvent } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';
import * as THREE from 'three';
import { GLB } from './Models';
import Person from './Person';
import { litMat, litTex, textTex } from './night';
import { ROOM_ITEMS } from './data';
import { get, placeFurn, set, useGame } from './store';
import { useNet } from './net';
import { CROPS, FLOORS, POTS, VENUES, WALLS, roomSize } from './data';
import Pet from './Pet';
import MemoryFrame from './MemoryFrame';
import HomeCar from './HomeCar';
import { isMotorcycle, ownedMotorcycle } from './motorcycles';
import { MotorcycleModel } from './RideScene';
import RoomBeyond from './RoomBeyond'; import { cityAround, PAD } from './rooms/around'; import type { Part, RoomPlan } from './roomKit';
import { isCar, posterOf } from './homeSpot'; import { HOME_FAR, HOME_FOV, HOME_NEAR, homeCam, homePad } from './homeCam';
import { useShadowFlags } from './shadows';
import FurnProp from './FurnProp';
import { CATALOG, metaOf } from './furnCatalog';

const PI = Math.PI;
const WALL = 6; // 墙高。房间的宽和深跟着住处走（见 data.ts 的 ROOMS）
/** How much bigger the home is drawn than the rooms of the city (their walls are 3.3 m): the surroundings from rooms/around.ts are scaled by this */
const HOME_K = 1.8;

function planks(cols: string[]): THREE.CanvasTexture {
  const c = document.createElement('canvas'); c.width = 256; c.height = 256; const g = c.getContext('2d')!;
  for (let i = 0; i < 8; i++) { g.fillStyle = cols[i % 4]; g.fillRect(0, i * 32, 256, 32); g.fillStyle = 'rgba(60,40,20,.25)'; g.fillRect(0, i * 32, 256, 1.5); g.fillRect(((i * 97) % 200) + 20, i * 32, 1.5, 32); }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(3, 2.5); t.colorSpace = THREE.SRGBColorSpace; return t;
}

function Item({ id, t, x, z, r, selected, readOnly }: { id: number; t: string; x: number; z: number; r: number; selected: boolean; readOnly?: boolean }) {
  const f = ROOM_ITEMS[t]; if (!f) return null;
  const w = r % 2 ? f.d : f.w, d = r % 2 ? f.w : f.d;
  return (
    <group position={[x, 0, z]}>
      <group rotation={[0, (r * PI) / 2, 0]}>{isMotorcycle(t) ? <MotorcycleModel id={t} /> : CATALOG[t] ? <FurnProp t={t} /> : f.prim ? <Prim t={t} /> : <GLB url={`/models/f/${t}.glb`} scale={f.scale} />}</group>
      {/* 透明的点击体：点一下选中（旋转/收起） */}
      <mesh position={[0, 0.6, 0]} onClick={(e: ThreeEvent<MouseEvent>) => { if (get().placing || readOnly) return; e.stopPropagation(); set({ panel: 'f:' + id }); }}>
        <boxGeometry args={[w, 1.2, d]} /><meshBasicMaterial transparent opacity={0} depthWrite={false} />
      </mesh>
      {selected && <mesh rotation={[-PI / 2, 0, 0]} position={[0, 0.05, 0]}><planeGeometry args={[w + 0.3, d + 0.3]} /><meshBasicMaterial color="#ffd23f" transparent opacity={0.55} /></mesh>}
    </group>
  );
}

/** 没有现成模型的家具：用方块和圆柱拼 */
function Prim({ t }: { t: string }) {
  const B = (p: [number, number, number], sz: [number, number, number], col: string, k?: number) => <mesh key={k} position={p}><boxGeometry args={sz} /><meshLambertMaterial color={col} /></mesh>;
  const C = (p: [number, number, number], r: number, h: number, col: string, k?: number) => <mesh key={k} position={p}><cylinderGeometry args={[r, r, h, 14]} /><meshLambertMaterial color={col} /></mesh>;
  if (t === 'wall') return <group>{B([0, 1.5, 0], [3, 3, 0.16], '#efe9dd')}{B([0, 0.12, 0], [3.04, 0.24, 0.2], '#d8cfbd')}{B([0, 3.02, 0], [3.04, 0.06, 0.2], '#d8cfbd')}</group>;
  if (t === 'screen') return <group>{[-0.8, 0, 0.8].map((x, i) => <group key={i} position={[x, 0, i === 1 ? 0.12 : -0.12]} rotation={[0, i === 1 ? 0 : (i ? -0.5 : 0.5), 0]}>{B([0, 1.1, 0], [0.78, 2.2, 0.05], '#8d6e63')}{B([0, 1.2, 0.03], [0.6, 1.5, 0.02], '#f5efe0')}</group>)}</group>;
  if (t === 'mahjong') return (
    <group>
      {B([0, 0.78, 0], [1.5, 0.1, 1.5], '#5d4037')}{B([0, 0.84, 0], [1.3, 0.03, 1.3], '#1b8a45')}
      {[[-0.62, -0.62], [0.62, -0.62], [-0.62, 0.62], [0.62, 0.62]].map(([x, z], i) => B([x, 0.38, z], [0.1, 0.76, 0.1], '#4e342e', i))}
      {Array.from({ length: 10 }, (_, i) => B([-0.45 + i * 0.1, 0.89, 0.5], [0.08, 0.1, 0.12], '#fffde7', i + 10))}
      {Array.from({ length: 10 }, (_, i) => B([-0.45 + i * 0.1, 0.89, -0.5], [0.08, 0.1, 0.12], '#fffde7', i + 30))}
      {[[0, -1.05], [0, 1.05], [-1.05, 0], [1.05, 0]].map(([x, z], i) => C([x, 0.24, z], 0.22, 0.48, '#c62828', i + 50))}
    </group>
  );
  if (t === 'teatable') return (
    <group>
      {B([0, 0.5, 0], [1.7, 0.16, 0.8], '#5d4037')}{B([-0.7, 0.21, 0], [0.16, 0.42, 0.7], '#4e342e')}{B([0.7, 0.21, 0], [0.16, 0.42, 0.7], '#4e342e')}
      {B([0, 0.6, 0], [0.9, 0.04, 0.5], '#3e2723')}
      {C([-0.2, 0.69, 0], 0.11, 0.14, '#8d6e63')}{C([0.02, 0.66, -0.1], 0.05, 0.07, '#fafafa')}{C([0.16, 0.66, -0.1], 0.05, 0.07, '#fafafa')}{C([0.3, 0.66, -0.1], 0.05, 0.07, '#fafafa')}{C([0.09, 0.66, 0.1], 0.05, 0.07, '#fafafa')}
      {C([0.62, 0.72, 0.1], 0.13, 0.28, '#b0bec5')}
    </group>
  );
  if (t === 'rack') return (
    <group>
      {[-0.85, 0.85].map((x, i) => <group key={i}>{B([x, 0.9, 0], [0.05, 1.8, 0.05], '#b0bec5')}{B([x, 0.03, 0], [0.05, 0.05, 0.6], '#b0bec5')}</group>)}
      {B([0, 1.78, 0], [1.75, 0.04, 0.04], '#b0bec5')}
      {[['#1e88e5', -0.55], ['#fdd835', -0.15], ['#e53935', 0.25], ['#fafafa', 0.6]].map(([c, x], i) => B([x as number, 1.38, 0], [0.34, 0.7, 0.03], c as string, i + 5))}
    </group>
  );
  /* 铁架上下铺：芬治、雪柏的床位房里都是这个 */
  if (t === 'bunk') return (
    <group>
      {[[-1, -0.45], [1, -0.45], [-1, 0.45], [1, 0.45]].map(([x, z], i) => B([x, 0.95, z], [0.06, 1.9, 0.06], '#607d8b', i))}
      {B([0, 0.42, 0], [2.0, 0.06, 0.9], '#78909c')}{B([0, 0.52, 0], [1.94, 0.14, 0.86], '#e3f2fd')}{B([-0.75, 0.64, 0], [0.4, 0.1, 0.6], '#ffffff')}
      {B([0, 1.32, 0], [2.0, 0.06, 0.9], '#78909c')}{B([0, 1.42, 0], [1.94, 0.14, 0.86], '#fff3e0')}{B([-0.75, 1.54, 0], [0.4, 0.1, 0.6], '#ffffff')}
      {B([0, 1.62, -0.45], [2.0, 0.05, 0.05], '#607d8b')}
      {[0.55, 0.85, 1.15].map((y, i) => B([1.0, y, 0.2], [0.05, 0.04, 0.4], '#607d8b', i + 10))}
    </group>
  );
  /* 抽湿机：冰雨天的救星，水箱一天能倒两次 */
  if (t === 'dehum') return (
    <group>
      {B([0, 0.36, 0], [0.5, 0.72, 0.36], '#f5f5f5')}{B([0, 0.6, 0.185], [0.4, 0.16, 0.01], '#b0bec5')}{B([0, 0.2, 0.185], [0.36, 0.22, 0.01], '#81d4fa')}
      {B([0.16, 0.735, 0], [0.1, 0.02, 0.1], '#43a047')}{B([-0.1, 0.735, 0], [0.22, 0.02, 0.2], '#cfd8dc')}
    </group>
  );
  /* 风水鱼缸：做生意的人家里总有一个，养几条红色的鱼 */
  if (t === 'fishtank') return (
    <group>
      {B([0, 0.4, 0], [1.2, 0.8, 0.5], '#4e342e')}
      <mesh position={[0, 1.1, 0]}><boxGeometry args={[1.16, 0.6, 0.46]} /><meshLambertMaterial color="#4fc3f7" transparent opacity={0.55} /></mesh>
      {B([0, 1.43, 0], [1.2, 0.06, 0.5], '#3e2723')}{B([0, 0.84, 0], [1.1, 0.06, 0.4], '#d7ccc8')}
      {[[-0.35, 1.05, 0.05, '#e53935'], [0.1, 1.2, -0.08, '#ff7043'], [0.4, 1.0, 0.1, '#e53935'], [-0.1, 0.98, -0.1, '#ffd54f']].map(([x, y, z, c], i) => B([x as number, y as number, z as number], [0.14, 0.07, 0.04], c as string, i + 5))}
      {C([-0.45, 0.93, -0.12], 0.03, 0.14, '#2e7d32')}{C([0.3, 0.95, -0.14], 0.03, 0.18, '#388e3c')}
    </group>
  );
  /* 发财树：辫子一样拧在一起的树干，开业、搬家都送这个 */
  if (t === 'moneytree') return (
    <group>
      {C([0, 0.18, 0], 0.26, 0.36, '#b71c1c')}{C([0, 0.37, 0], 0.24, 0.03, '#4e342e')}
      {C([0, 0.85, 0], 0.07, 0.95, '#795548')}
      {[[0, 1.5, 0, 0.34], [-0.22, 1.36, 0.1, 0.24], [0.22, 1.38, -0.08, 0.24], [0.05, 1.3, 0.22, 0.2], [-0.05, 1.72, -0.05, 0.22]].map(([x, y, z, r], i) => <mesh key={i} position={[x, y, z]}><sphereGeometry args={[r, 10, 8]} /><meshLambertMaterial color={i % 2 ? '#2e7d32' : '#388e3c'} /></mesh>)}
      {B([0.2, 0.3, 0.2], [0.12, 0.18, 0.01], '#ffd54f')}
    </group>
  );
  if (t === 'fan') return (
    <group>
      {C([0, 0.04, 0], 0.3, 0.08, '#37474f')}{C([0, 0.7, 0], 0.035, 1.3, '#90a4ae')}
      <mesh position={[0, 1.42, 0.08]} rotation={[PI / 2, 0, 0]}><cylinderGeometry args={[0.3, 0.3, 0.1, 18]} /><meshLambertMaterial color="#eceff1" /></mesh>
      <mesh position={[0, 1.42, 0.15]} rotation={[PI / 2, 0, 0]}><cylinderGeometry args={[0.07, 0.07, 0.06, 10]} /><meshLambertMaterial color="#1e88e5" /></mesh>
    </group>
  );
  return null;
}

export default function RoomScene({ preview = false }: { preview?: boolean } = {}) {
  const { camera, size } = useThree();
  const mine = useGame((s) => s.furn), placing = useGame((s) => s.placing), panel = useGame((s) => s.panel);
  const visit = useNet((s) => preview ? null : s.visit);
  const furn = useMemo(() => (visit ? visit.furn.map((f, i) => ({ ...f, id: i + 1 })) : mine), [visit, mine]);
  const ghost = useRef<THREE.Mesh>(null!); const look = useGame((s) => s.look);
  // 住得越好屋子越大；串门时按房主的住处来
  const myHome = useGame((s) => s.home);
  // 订了场地办聚会：自己和来的客人看到的都是场地，不是家
  const myParty = useNet((s) => s.parties.find((x) => x.id === s.me?.id && x.until > Date.now())?.tier || 0);
  // 开发时可以用 window.__venue = 4/5/6 直接看场地（不用真的开一场）
  const dbg = process.env.NODE_ENV !== 'production' && typeof window !== 'undefined' ? +((window as unknown as { __venue?: number }).__venue || 0) : 0;
  const venue = !preview && VENUES[dbg || (visit ? visit.venue || 0 : myParty)] || null;
  const myExt = useGame((s) => s.ext[s.home] || 0); const sized = roomSize(visit ? visit.home : myHome, visit ? visit.ext || 0 : myExt);
  const room = venue ? { ...sized, w: venue.w, d: venue.d, view: false } : sized; const RW = room.w, RD = room.d;
  const fit = (x: number, z: number, pad = 0.6): [number, number, number] => [THREE.MathUtils.clamp(x, -RW / 2 + pad, RW / 2 - pad), 0, THREE.MathUtils.clamp(z, -RD / 2 + pad, RD / 2 - pad)];
  const wallId = useGame((s) => s.wall), floorId = useGame((s) => s.floor);
  // 串门时用房主的墙面和地板
  const wallKey = visit ? visit.wall || 'cream' : wallId, floorKey = visit ? visit.floor || 'wood' : floorId;
  const wallCol = new THREE.Color(venue ? venue.wall : (WALLS[wallKey] || WALLS.cream).color);
  const floor = useMemo(() => { const t = planks((FLOORS[floorKey] || FLOORS.wood).cols); t.repeat.set(RW / 4, RD / 4); return t; }, [floorKey, RW, RD]);
  useEffect(() => () => floor.dispose(), [floor]);
  // 西墙那张海报：自己买下的房换成红底的「自己的房」（自己家看名下有没有这一套，串门看房主报上来的），租的还是原来那张。门口的车同理：自己家读自己的，串门读房主的
  const owned = useGame((s) => s.owns.includes(s.home)), myCar = useGame((s) => s.car);
  const posterDef = posterOf(visit ? !!visit.own : owned, visit ? visit.home : myHome);
  const poster = useMemo(() => textTex(posterDef.bg, posterDef.text, '#fff7e6', 256, 320), [posterDef.bg, posterDef.text]);
  useEffect(() => () => poster.dispose(), [poster]);
  const win = useMemo(() => { const t = litTex(21); t.repeat.set(1.6, 1); return litMat(null, t, '#9fd3f5', 1.3); }, []);
  const ownedBike = useGame(s => s.ebike && !s.bikeStoredAway ? ownedMotorcycle(s.motorcycle) : null);
  const outsideBike = !visit && !venue && ownedBike && !mine.some(f => isMotorcycle(f.t)) ? ownedBike : null;
  const hasCar = !venue && (isCar(visit ? visit.car : myCar) || !!outsideBike);
  useEffect(() => {
    /* 默认镜头：方向不变，退多远、画面往哪挪由 homeCam.ts 算——屋子、西墙海报、门口的车连牌子都在没被顶栏、需求条、底栏、操作面板挡住的那一块里。
       操作面板（Hud.tsx 的 .palette）和这个场景同一刻挂上，第一次量的时候可能还不在，下一帧再量一次、再摆一次 */
    const c = camera as THREE.PerspectiveCamera, W = size.width, H = size.height;
    const place = () => {
      if (preview) {
        const span = Math.max(RW, RD), distance = span * (W < H ? 1.06 : 0.85);
        c.position.set(distance, distance * 0.94, distance); c.fov = 47; c.aspect = W / H;
        c.lookAt(0, 1.4, 0); c.setViewOffset(W, H, 0, H * 0.045, W, H); c.updateProjectionMatrix(); return;
      }
      const el = typeof document === 'undefined' ? null : document.querySelector('main > .palette'), f = homeCam(RW, RD, W, H, hasCar, homePad(W, H, el ? el.getBoundingClientRect() : null)); c.position.set(...f.pos); c.fov = HOME_FOV; c.aspect = W / H; c.near = 0.5; c.far = 600; c.setViewOffset(W, H, f.off[0], f.off[1], W, H); c.updateProjectionMatrix(); };
    const palette = document.querySelector('main > .palette');
    const observer = !preview && palette ? new ResizeObserver(place) : null;
    if (palette) observer?.observe(palette);
    place(); const raf = requestAnimationFrame(place);
    return () => { observer?.disconnect(); cancelAnimationFrame(raf); c.clearViewOffset(); c.updateProjectionMatrix(); }; /* 出了家：别的场景不带着这个偏移 */
  }, [camera, RW, RD, size.width, size.height, hasCar, preview]);
  const snap = (e: ThreeEvent<PointerEvent | MouseEvent>, t: string): [number, number] => {
    const f = ROOM_ITEMS[t]; const x = Math.round(e.point.x * 2) / 2, z = Math.round(e.point.z * 2) / 2;
    /* wall pieces (prints, neon, curtains …) always go flat against the back (north) wall */
    if (isMotorcycle(t)) {
      // Reserve enough clearance for either orientation when the owner rotates the bike.
      const margin = Math.max(f.w, f.d) / 2;
      return [THREE.MathUtils.clamp(x,-RW/2+margin,RW/2-margin),THREE.MathUtils.clamp(z,-RD/2+margin,RD/2-margin)];
    }
    if (metaOf(t).wall) return [THREE.MathUtils.clamp(x, -RW / 2 + f.w / 2, RW / 2 - f.w / 2), -RD / 2 + f.d / 2 + 0.02];
    return [THREE.MathUtils.clamp(x, -RW / 2 + f.w / 2, RW / 2 - f.w / 2), THREE.MathUtils.clamp(z, -RD / 2 + f.d / 2, RD / 2 - f.d / 2)];
  };
  const pf = placing ? ROOM_ITEMS[placing] : null;
  /* the city round the home: the same generator as the rooms, for a floor of this size at the rooms' scale; seeded by the home so each home has its own street */
  const homeKey = visit ? visit.home : myHome;
  const around = useMemo(() => {
    let seed = 0;
    for (const ch of homeKey) seed = (seed * 31 + ch.charCodeAt(0)) % 997;
    const w = RW / HOME_K, d = RD / HOME_K;
    // The home's own garden and parking space occupy its yard. Keep public street props beyond the cutaway.
    const keep: Part[] = venue ? [] : [{g:'box', p:[0,3,0], s:[w + 2 * PAD,7,d + 2 * PAD], c:'#000000'}];
    return {beyond:{parts:cityAround(w, d, {seed, keep}), fog:[80,330]}} as RoomPlan;
  }, [RW, RD, homeKey, venue]);
  // 真实影子：家具、人、宠物投在地板上；墙（高过 3.4 米的）只受影不投影
  const rootRef = useRef<THREE.Group>(null!); useShadowFlags(rootRef, 3.4);
  return (
    <group ref={rootRef}>
      {/* 屋外 (2026-11-28): your home stands on a pad in the middle of the city like every other place (rooms/around.ts), not alone on a patch of grass.
          The home is drawn 1.8 times the scale of the rooms (walls 6 m against 3.3 m), so the surroundings are scaled to match; the pad's top is the yard the car stands on */}
      <group position={[0, -0.266, 0]} scale={HOME_K}><RoomBeyond plan={around} /></group>
      <mesh position={[0, -0.16, 0]}><boxGeometry args={[RW + 0.6, 0.3, RD + 0.6]} /><meshLambertMaterial color="#8d8793" /></mesh>
      {/* 地板：摆放家具时点这里 */}
      <mesh rotation={[-PI / 2, 0, 0]}
        onPointerMove={(e) => { if (!placing || !ghost.current) return; const [x, z] = snap(e, placing); ghost.current.position.set(x, 0.06, z); ghost.current.visible = true; }}
        onClick={(e) => { if (visit) return; const t = get().placing; if (t) { e.stopPropagation(); const [x, z] = snap(e, t); placeFurn(t, x, z); } else if (get().panel?.startsWith('f:')) set({ panel: null }); }}>
        <planeGeometry args={[RW, RD]} /><meshLambertMaterial map={floor} />
      </mesh>
      {pf && <mesh ref={ghost} rotation={[-PI / 2, 0, 0]} visible={false}><planeGeometry args={[pf.w, pf.d]} /><meshBasicMaterial color="#66ff99" transparent opacity={0.5} /></mesh>}
      {!venue?.open && <>
      {/* 两面墙（北、西），另两面敞开方便看 */}
      <mesh position={[0, WALL / 2, -RD / 2 - 0.15]}><boxGeometry args={[RW + 0.6, WALL, 0.3]} /><meshLambertMaterial color={wallCol} /></mesh>
      <mesh position={[-RW / 2 - 0.15, WALL / 2, 0]}><boxGeometry args={[0.3, WALL, RD]} /><meshLambertMaterial color={wallCol.clone().multiplyScalar(0.95)} /></mesh>
      <mesh position={[0, WALL - 0.1, -RD / 2]}><boxGeometry args={[RW + 0.5, 0.2, 0.35]} /><meshLambertMaterial color="#f4ebe0" /></mesh>
      <mesh position={[-RW / 2, WALL - 0.1, 0]}><boxGeometry args={[0.35, 0.2, RD]} /><meshLambertMaterial color="#f4ebe0" /></mesh>
      <mesh position={[0, 0.25, -RD / 2 + 0.03]}><boxGeometry args={[RW, 0.5, 0.06]} /><meshLambertMaterial color="#f7f1e3" /></mesh>
      <mesh position={[-RW / 2 + 0.03, 0.25, 0]}><boxGeometry args={[0.06, 0.5, RD]} /><meshLambertMaterial color="#f7f1e3" /></mesh>
      </>}
      {venue && <mesh rotation={[-PI / 2, 0, 0]} position={[0, 0.012, 0]}><planeGeometry args={[RW, RD]} /><meshLambertMaterial color={venue.floor} /></mesh>}
      {venue && <VenueDeco kind={venue.kind} w={RW} d={RD} />}
      {!venue && <>
      {/* 窗（夜里能看到对面楼的灯）+ 窗框 + 空调 */}
      {room.view
        ? <mesh position={[RW * 0.14, 2.9, -RD / 2 + 0.02]} material={win}><planeGeometry args={[RW * 0.62, 4.6]} /></mesh>
        : <mesh position={[Math.min(2.2, RW / 2 - 2.3), 3.4, -RD / 2 + 0.02]} material={win}><planeGeometry args={[4, 2.4]} /></mesh>}
      {[[2.2, 4.65, 4.3, 0.14], [2.2, 2.15, 4.3, 0.14], [0.1, 3.4, 0.14, 2.6], [4.3, 3.4, 0.14, 2.6], [2.2, 3.4, 0.1, 2.4]].map(([x, y, w, h], i) => (
        <mesh key={i} position={[x, y, -RD / 2 + 0.06]}><boxGeometry args={[w, h, 0.1]} /><meshLambertMaterial color="#ffffff" /></mesh>
      ))}
      <mesh position={[Math.max(-RW / 2 + 1.4, room.view ? -RW / 2 + 1.6 : -3.4), 4.9, -RD / 2 + 0.35]}><boxGeometry args={[2.2, 0.75, 0.6]} /><meshLambertMaterial color="#f4f6f8" /></mesh>
      {/* 门（西墙）+ 海报 */}
      <mesh position={[-RW / 2 + 0.04, 2.1, Math.min(2.8, RD / 2 - 1.2)]} rotation={[0, PI / 2, 0]}><planeGeometry args={[1.9, 4.2]} /><meshLambertMaterial color="#6d4c41" /></mesh>
      <mesh position={[-RW / 2 + 0.05, 3.4, Math.max(-1.6, -RD / 2 + 1.1)]} rotation={[0, PI / 2, 0]}><planeGeometry args={[1.5, 1.9]} /><meshBasicMaterial map={poster} /></mesh>
      </>}
      {/* 门口停着的车（屋子南边的空地上）。订了场地办聚会时看到的不是家，不画 */}
      {outsideBike && <group name="home:motorcycle-parking" position={[0,-.26,RD/2+3.2]} rotation={[0,Math.PI/2,0]}>
        <MotorcycleModel id={outsideBike} />
      </group>}
      {!venue && <HomeCar w={RW} d={RD} car={visit ? visit.car : myCar} owner={visit ? visit.name || 'TA' : undefined} />}
      {!preview && !venue && <MemoryFrame x={-RW/2+.16} z={RD*.30} visit={visit}/>}
      {!visit && !venue && <Pet w={RW} d={RD} />}
      {!visit && !venue && <Garden x={RW / 2 + 0.95} />}
      {/* 屋里一盏灯 */}
      <pointLight position={[0, 5.2, 0]} intensity={0.9} decay={0} color="#ffe6bf" />
      <Suspense fallback={null}>
        {!venue && furn.map((f) => { const p = fit(f.x, f.z, metaOf(f.t).wall && ROOM_ITEMS[f.t] ? Math.min(0.5, ROOM_ITEMS[f.t].d / 2) : 0.5); return <Item key={f.id} {...f} x={p[0]} z={metaOf(f.t).wall && ROOM_ITEMS[f.t] ? -RD / 2 + ROOM_ITEMS[f.t].d / 2 + 0.02 : p[2]} selected={!visit && panel === 'f:' + f.id} readOnly={preview || !!visit} />; })}
        {/* 赶上派对：屋中间摆一桌 */}
        {visit && !!visit.party && (
          <group position={fit(1.2, 0.6, 1.3)}>
            <mesh position={[0, 0.72, 0]}><cylinderGeometry args={[1.1, 1.1, 0.08, 20]} /><meshLambertMaterial color="#c9a06a" /></mesh>
            <mesh position={[0, 0.36, 0]}><cylinderGeometry args={[0.12, 0.3, 0.72, 10]} /><meshLambertMaterial color="#6d4c41" /></mesh>
            <mesh position={[0, 0.9, 0]}><cylinderGeometry args={[0.42, 0.36, 0.26, 16]} /><meshLambertMaterial color="#b0bec5" /></mesh>
            <mesh position={[0, 1.02, 0]}><cylinderGeometry args={[0.38, 0.38, 0.03, 16]} /><meshLambertMaterial color="#d84315" /></mesh>
            {[[0.7, 0.2, '#e53935'], [-0.6, 0.45, '#43a047'], [-0.3, -0.75, '#fdd835'], [0.55, -0.6, '#1e88e5']].map(([x, z, c], i) => <mesh key={i} position={[x as number, 0.85, z as number]}><cylinderGeometry args={[0.09, 0.09, 0.2, 10]} /><meshLambertMaterial color={c as string} /></mesh>)}
          </group>
        )}
        {visit && <group position={venue ? fit(RW / 2 - 2.6, RD / 2 - 0.9) : fit(-1.5, 1.5)} rotation={[0, 0.7, 0]}><Person look={visit.look} /></group>}
        <group position={venue ? fit(RW / 2 - 1, RD / 2 - 0.9) : fit(3.5, 2.5)} rotation={[0, -0.6, 0]}><Person look={look} /></group>
      </Suspense>
      {!preview && <OrbitControls makeDefault target={[0, 1.4, 0]} enablePan={false} minDistance={HOME_NEAR} maxDistance={HOME_FAR} minPolarAngle={0.5} maxPolarAngle={1.3} minAzimuthAngle={0.12} maxAzimuthAngle={1.45} />}
    </group>
  );
}

/** 阳台：屋子东边伸出去的一条，摆着几个泡沫箱。种了菜的箱子里有苗，越接近成熟越高，熟了顶上有颜色 */
function Garden({ x }: { x: number }) {
  const garden = useGame((s) => s.garden), day = useGame((s) => Math.floor(s.mins / 1440));
  const RIPE: Record<string, string> = {"cong":"#7cb342","baicai":"#c5e1a5","lajiao":"#e53935","tomato":"#ef5350"};
  const len = POTS * 1.3 + 0.6;
  return (
    <group position={[x, 0, 0]}>
      <mesh position={[0, -0.06, 0]}><boxGeometry args={[1.7, 0.12, len]} /><meshLambertMaterial color="#b9b4ab" /></mesh>
      {/* 栏杆 */}
      <mesh position={[0.8, 1.05, 0]}><boxGeometry args={[0.07, 0.07, len]} /><meshLambertMaterial color="#5f6b73" /></mesh>
      {Array.from({ length: POTS + 2 }, (_, i) => <mesh key={i} position={[0.8, 0.52, -len / 2 + (i * len) / (POTS + 1)]}><boxGeometry args={[0.05, 1.05, 0.05]} /><meshLambertMaterial color="#5f6b73" /></mesh>)}
      {Array.from({ length: POTS }, (_, i) => {
        const g = garden[i]; const c = g ? CROPS[g.crop] : null; const grow = g && c ? Math.min(1, (day - g.day) / c.days) : 0;
        const z = -len / 2 + 0.95 + i * 1.3;
        return (
          <group key={i} position={[0.1, 0, z]}>
            <mesh position={[0, 0.24, 0]}><boxGeometry args={[1.0, 0.48, 0.9]} /><meshLambertMaterial color="#f5f5f2" /></mesh>
            <mesh position={[0, 0.49, 0]}><boxGeometry args={[0.86, 0.04, 0.76]} /><meshLambertMaterial color="#5d4037" /></mesh>
            {c && [[-0.24, -0.2], [0.22, -0.18], [0, 0.2], [-0.26, 0.22], [0.26, 0.2]].map(([px, pz], k) => (
              <group key={k} position={[px, 0.5, pz]}>
                <mesh position={[0, (0.12 + grow * 0.3) / 2, 0]}><coneGeometry args={[0.1 + grow * 0.08, 0.12 + grow * 0.3, 5]} /><meshLambertMaterial color={grow >= 1 ? '#43a047' : '#81c784'} /></mesh>
                {grow >= 1 && <mesh position={[0, 0.44, 0]}><sphereGeometry args={[0.07, 6, 5]} /><meshLambertMaterial color={RIPE[g!.crop] || '#ffeb3b'} /></mesh>}
              </group>
            ))}
          </group>
        );
      })}
    </group>
  );
}

/** 订的场地里的摆设 */
function VenueDeco({ kind, w, d }: { kind: 'ktv' | 'lawn' | 'hall'; w: number; d: number }) {
  const B = (p: [number, number, number], sz: [number, number, number], col: string, k?: number) => <mesh key={k} position={p}><boxGeometry args={sz} /><meshLambertMaterial color={col} /></mesh>;
  if (kind === 'ktv') return (
    <group>
      {/* 大屏幕、音箱、点歌台 */}
      <mesh position={[0, 3.1, -d / 2 + 0.06]}><planeGeometry args={[6.4, 3.4]} /><meshBasicMaterial color="#29d3ff" /></mesh>
      <mesh position={[0, 3.1, -d / 2 + 0.07]}><planeGeometry args={[5.8, 0.5]} /><meshBasicMaterial color="#ff4fa3" /></mesh>
      <mesh position={[0, 2.2, -d / 2 + 0.07]}><planeGeometry args={[4.2, 0.3]} /><meshBasicMaterial color="#ffffff" /></mesh>
      {B([-4.2, 1.2, -d / 2 + 0.5], [0.9, 2.4, 0.8], '#17131f')}{B([4.2, 1.2, -d / 2 + 0.5], [0.9, 2.4, 0.8], '#17131f')}
      {/* 靠墙一圈沙发、玻璃茶几、果盘和啤酒 */}
      {B([-w / 2 + 0.75, 0.45, 0.6], [1.3, 0.9, d - 3], '#6a3fb5')}{B([-w / 2 + 0.3, 1.1, 0.6], [0.4, 1.0, d - 3], '#5a34a0')}
      {B([0.4, 0.45, d / 2 - 0.8], [w - 3.4, 0.9, 1.3], '#6a3fb5')}
      {B([0.6, 0.5, 1.2], [4.6, 0.12, 1.5], '#9fd3f5')}{B([0.6, 0.25, 1.2], [4.2, 0.5, 1.1], '#2c2640')}
      <mesh position={[0.2, 0.66, 1.2]}><cylinderGeometry args={[0.5, 0.4, 0.2, 14]} /><meshLambertMaterial color="#ffb300" /></mesh>
      {[[-1.2, 0.9], [-0.8, 1.5], [1.6, 1.0], [2.0, 1.5], [2.4, 1.1]].map(([x, z], i) => <mesh key={i} position={[x, 0.72, z]}><cylinderGeometry args={[0.07, 0.09, 0.34, 8]} /><meshLambertMaterial color="#2e7d32" /></mesh>)}
      {/* 话筒架、顶上的球灯和彩灯 */}
      {B([3.2, 0.8, -1.6], [0.06, 1.6, 0.06], '#bdbdbd')}
      <mesh position={[3.2, 1.66, -1.6]}><sphereGeometry args={[0.13, 8, 6]} /><meshLambertMaterial color="#424242" /></mesh>
      <mesh position={[0, 5.0, 0]}><sphereGeometry args={[0.5, 10, 8]} /><meshLambertMaterial color="#e0e0e0" emissive="#8888aa" /></mesh>
      <pointLight position={[-3, 4.4, 1]} intensity={1.4} decay={0} distance={14} color="#ff4fa3" />
      <pointLight position={[3, 4.4, 1]} intensity={1.4} decay={0} distance={14} color="#29d3ff" />
    </group>
  );
  if (kind === 'lawn') return (
    <group>
      {/* 海在北边 */}
      <mesh rotation={[-PI / 2, 0, 0]} position={[0, -0.2, -d / 2 - 22]}><planeGeometry args={[90, 40]} /><meshLambertMaterial color="#2aa7d6" /></mesh>
      <mesh rotation={[-PI / 2, 0, 0]} position={[0, -0.25, -d / 2 - 1.5]}><planeGeometry args={[60, 5]} /><meshLambertMaterial color="#f1dfae" /></mesh>
      {/* 气球拱门 */}
      {Array.from({ length: 15 }, (_, i) => { const t = (i / 14) * PI; return <mesh key={i} position={[Math.cos(t) * 3.2, Math.sin(t) * 3.4 + 0.3, -d / 2 + 1.2]}><sphereGeometry args={[0.42, 8, 6]} /><meshLambertMaterial color={['#ff8fb1', '#ffffff', '#ffd54f', '#81d4fa'][i % 4]} /></mesh>; })}
      {/* 两排白椅子，中间一条过道 */}
      {[-1, 1].flatMap((side) => [0, 1, 2].flatMap((row) => [0, 1, 2].map((col) => { const x = side * (1.6 + col * 1.3), z = -1.4 + row * 1.6; return <group key={`${side}-${row}-${col}`} position={[x, 0, z]}>{B([0, 0.45, 0], [0.8, 0.1, 0.8], '#ffffff')}{B([0, 0.9, 0.36], [0.8, 0.9, 0.08], '#ffffff')}</group>; })))}
      {B([0, 0.02, 0.2], [1.4, 0.03, d - 3], '#f8bbd0')}
      {/* 长桌、烧烤炉 */}
      {B([-w / 2 + 2.4, 0.8, d / 2 - 1.6], [4.2, 0.1, 1.2], '#ffffff')}{B([-w / 2 + 2.4, 0.4, d / 2 - 1.6], [4.0, 0.8, 1.0], '#f5f5f5')}
      {[[-1.4, '#ffb300'], [-0.4, '#e53935'], [0.6, '#43a047'], [1.5, '#8d6e63']].map(([x, c], i) => <mesh key={i} position={[-w / 2 + 2.4 + (x as number), 0.95, d / 2 - 1.6]}><cylinderGeometry args={[0.3, 0.26, 0.16, 12]} /><meshLambertMaterial color={c as string} /></mesh>)}
      {B([w / 2 - 5.2, 0.55, d / 2 - 1.2], [1.6, 0.5, 0.8], '#37474f')}{B([w / 2 - 5.2, 0.83, d / 2 - 1.2], [1.5, 0.06, 0.7], '#d84315')}
      {/* 四根杆子拉一圈串灯 */}
      {[[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([sx, sz], i) => B([sx * (w / 2 - 0.4), 2, sz * (d / 2 - 0.4)], [0.1, 4, 0.1], '#8d6e63', i))}
      {Array.from({ length: 28 }, (_, i) => { const side = Math.floor(i / 7), t = (i % 7) / 6 - 0.5; const x = side % 2 ? (side === 1 ? 1 : -1) * (w / 2 - 0.4) : t * (w - 0.8), z = side % 2 ? t * (d - 0.8) : (side === 0 ? -1 : 1) * (d / 2 - 0.4); return <mesh key={i} position={[x, 3.9 - Math.cos(t * PI) * 0.5, z]}><sphereGeometry args={[0.1, 6, 5]} /><meshBasicMaterial color="#ffe082" /></mesh>; })}
    </group>
  );
  return (
    <group>
      {/* 舞台、金色背板、红灯笼 */}
      {B([0, 0.25, -d / 2 + 1.4], [8, 0.5, 2.4], '#6d1010')}
      <mesh position={[0, 3.2, -d / 2 + 0.07]}><planeGeometry args={[7, 4.2]} /><meshLambertMaterial color="#d4a017" emissive="#5a3d00" /></mesh>
      <mesh position={[0, 3.2, -d / 2 + 0.09]}><circleGeometry args={[1.5, 28]} /><meshLambertMaterial color="#c62828" /></mesh>
      {[-5.6, -4.2, 4.2, 5.6].map((x) => <group key={x} position={[x, 4.6, -d / 2 + 0.6]}><mesh><sphereGeometry args={[0.5, 10, 8]} /><meshLambertMaterial color="#e53935" emissive="#7f0000" /></mesh>{B([0, -0.75, 0], [0.08, 0.6, 0.08], '#ffd54f')}</group>)}
      {/* 三围台：红桌布、转盘、一圈凳子 */}
      {[[-4.6, 1.6], [0, 2.4], [4.6, 1.6]].map(([x, z], t) => (
        <group key={t} position={[x, 0, z]}>
          <mesh position={[0, 0.4, 0]}><cylinderGeometry args={[1.5, 1.6, 0.8, 22]} /><meshLambertMaterial color="#c62828" /></mesh>
          <mesh position={[0, 0.83, 0]}><cylinderGeometry args={[1.5, 1.5, 0.06, 22]} /><meshLambertMaterial color="#fff8e1" /></mesh>
          <mesh position={[0, 0.9, 0]}><cylinderGeometry args={[0.8, 0.8, 0.05, 18]} /><meshLambertMaterial color="#b3e5fc" /></mesh>
          {['#8d6e63', '#ef6c00', '#43a047', '#fdd835'].map((c, i) => <mesh key={i} position={[Math.cos(i * 1.57) * 0.45, 0.98, Math.sin(i * 1.57) * 0.45]}><cylinderGeometry args={[0.22, 0.18, 0.1, 10]} /><meshLambertMaterial color={c} /></mesh>)}
          {Array.from({ length: 8 }, (_, i) => <mesh key={i} position={[Math.cos(i * 0.785) * 2.1, 0.25, Math.sin(i * 0.785) * 2.1]}><cylinderGeometry args={[0.28, 0.28, 0.5, 10]} /><meshLambertMaterial color="#d4a017" /></mesh>)}
        </group>
      ))}
      <pointLight position={[0, 5, 2]} intensity={0.8} decay={0} distance={20} color="#ffd9a0" />
    </group>
  );
}

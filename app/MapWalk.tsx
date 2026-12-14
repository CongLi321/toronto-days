'use client';
// The walker on the city map: picked "Walk" in the travel sheet, and now the player's own avatar stands on the big map and walks to
// the destination (rules and numbers in walkMap.ts, buttons in MapWalkHud.tsx). Mounted with one line in CityMap.tsx.
// CityMap owns the camera while the avatar follows its route.
import { useFrame } from '@react-three/fiber';
import { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import registeredHouses from '../server/houseLots.json';
import { inRiverAt } from './geo';
import { homePin, pinOf, type MapPin } from './MyPlaces';
import { Html } from '@react-three/drei';
import { WALK, arriveMapWalk, blockedAt, gridMax, homeStart, makeGrid, roadY, rulesFor, mapWalkNow, mapWalkSeconds, useMapWalk, walkLive, type GridBox, type MapWalk as Walk } from './walkMap';
import Person from './Person';
import { alongWay, wayLen, type P2 } from './roomWay';
import { mapWalkSearch } from './mapWalkRoute';
import { PLACE_XZ } from './placeXZ';
import { MAP_K, memberBoxes, spreadXZ } from './spread';
import { get, useGame } from './store';

type Props = { pins: readonly MapPin[]; homes: readonly (readonly [number, number])[]; lots: readonly (readonly [number, number, number])[] };
const PI = Math.PI;

export default function MapWalk(props: Props) {
  const walk = useMapWalk();
  return walk ? <Walker key={walk.from + '>' + walk.to} walk={walk} {...props} /> : null;
}

function Walker({ walk, pins, homes, lots }: Props & { walk: Walk }) {
  const look = useGame((s) => s.look);
  const ref = useRef<THREE.Group>(null!), arrow = useRef<THREE.Group>(null!), ring = useRef<THREE.Mesh>(null!);
  /* Buildings to walk around and pads to stand on, sorted into grids once: the district blocks and landmarks (spread.ts), the ordinary buildings on their lots, the little houses */
  const { solid, ground } = useMemo(() => {
    const s: GridBox[] = [], g: GridBox[] = [];
    for (const [x0, x1, z0, z1, y0, y1, r] of memberBoxes()) {
      if (y0 < 3 && y1 > 3.6) s.push([x0, x1, z0, z1, y1, r]);
      else if (y1 >= 0.5 && y1 <= 3 && x1 - x0 >= 3 && z1 - z0 >= 3) g.push([x0, x1, z0, z1, y1, r]);
    }
    for (const [x, z, top] of lots) { g.push([x - 12.5, x + 12.5, z - 12.5, z + 12.5, 1.4, 0]); if (top > 4) s.push([x - 6.5, x + 6.5, z - 6.5, z + 6.5, top, 0]); }
    for (const [i,[x,z]] of homes.entries()) {
      if (i<registeredHouses.length) {
        g.push([x-11,x+11,z-11,z+11,1.5,0]); s.push([x-6.5,x+4.5,z-7,z+4,9,0]);
      } else s.push([x-4,x+4,z-3.6,z+3.6,7,0]);
    }
    return { solid: makeGrid(s), ground: makeGrid(g) };
  }, [homes, lots]);
  const { dest, spawn, free } = useMemo(() => {
    const at = (d: string): [number, number] => { const p = pinOf(d, pins); return p ? [p.x, p.z] : spreadXZ(PLACE_XZ[d][0], PLACE_XZ[d][1]); };
    /* from home: out of your own front door (the green home marker, or the house you bought), not the district's pin */
    const address = homePin(get().home, pins);
    const a = homeStart(walk.home, address, homes) ?? at(walk.from);
    const b = (walk.goingHome ? homeStart('rent', address, homes) : null) ?? at(walk.to);
    const r = rulesFor(a, b), a0 = Math.atan2(b[0] - a[0], b[1] - a[1]);
    /* the pin hangs over the middle of the district, often over a building: step out to the nearest clear spot, looking towards the destination first */
    const clear = (x: number, z: number) => !blockedAt(x, z, r) && gridMax(solid, x, z, 5) === -Infinity; /* 5 units clear all round: not in an alley between two walk-ups */
    let sp = a;
    if (!clear(a[0], a[1])) find: for (let rad = 6; rad <= 48; rad += 6) for (let i = 0; i < 12; i++) {
      const ang = a0 + (i % 2 ? -1 : 1) * Math.ceil(i / 2) * (PI / 6), x = a[0] + Math.sin(ang) * rad, z = a[1] + Math.cos(ang) * rad;
      if (clear(x, z)) { sp = [x, z]; break find; }
    }
    const free = (x: number, z: number) => !blockedAt(x, z, r) && (inRiverAt(x / MAP_K, z / MAP_K, 0) || gridMax(solid, x, z, 1.2) === -Infinity);
    return {dest:b, spawn:sp, free};
  }, [walk, pins, solid, homes]);
  const [route,setRoute] = useState<P2[] | null>();
  useEffect(() => {
    const search = mapWalkSearch(spawn,dest,WALK.arrive,free);
    let timer: ReturnType<typeof setTimeout>;
    const advance = () => {
      const end = performance.now()+4;
      do {
        const result = search.next();
        if (result.done) { setRoute(result.value); return; }
      } while (performance.now()<end);
      timer = setTimeout(advance,0);
    };
    timer = setTimeout(advance,0);
    return () => { clearTimeout(timer); };
  },[spawn,dest,free]);
  // An unreachable pin uses an overview marker for the trip.
  const path = useMemo(() => route === null ? [spawn, dest] : route, [route, spawn, dest]);
  const length = useMemo(() => path ? wayLen(path) : 0, [path]);
  const first = route?.[1] ?? dest, yaw0 = Math.atan2(first[0]-spawn[0],first[1]-spawn[1]);
  const started = useRef<number | null>(null), done = useRef(false);
  useFrame((st, dt0) => {
    if (!path || done.current || mapWalkNow() !== walk || get().mode !== 'map') return;
    const now = performance.now();
    started.current ??= now;
    const progress = Math.min(1, (now - started.current) / (1000 * mapWalkSeconds(length)));
    const step = alongWay(path, progress);
    const p = ref.current.position, dt = Math.min(dt0, 0.2);
    p.x = step.x; p.z = step.z;
    const turn = Math.atan2(step.dx, step.dz) - ref.current.rotation.y;
    ref.current.rotation.y += Math.atan2(Math.sin(turn), Math.cos(turn)) * Math.min(1, dt * 12);
    p.y += (Math.max(roadY(p.x, p.z), gridMax(ground, p.x, p.z)) - p.y) * Math.min(1, dt * 10);
    const dx = dest[0] - p.x, dz = dest[1] - p.z, dist = Math.hypot(dx, dz);
    walkLive.dist = length * (1 - progress);
    arrow.current.visible = dist > 50; arrow.current.position.set(p.x + (dx / (dist || 1)) * 7, p.y + 0.6, p.z + (dz / (dist || 1)) * 7); arrow.current.rotation.y = Math.atan2(dx, dz);
    ring.current.scale.setScalar(1 + Math.sin(st.clock.elapsedTime * 3) * 0.06);
    if (progress >= 1 && !done.current) { done.current = true; arriveMapWalk(); }
  });

  return (
    <>
      <group ref={ref} position={[spawn[0], 1, spawn[1]]} rotation={[0, yaw0, 0]}>
        {route !== null && <Person look={look} anim="Walk" scale={WALK.scale} />}
        <Html center position={[0, 9, 0]} zIndexRange={[4, 3]} style={{ pointerEvents: 'none' }}><span className="mw-location" role="img" aria-label="Your walking position">🚶</span></Html>
        <mesh rotation={[-PI / 2, 0, 0]} position={[0, 0.08, 0]}><circleGeometry args={[2.2, 20]} /><meshBasicMaterial color="#ffd23f" transparent opacity={0.75} depthWrite={false} /></mesh>
      </group>
      {/* a small arrow on the ground in front of the walker, pointing at the destination (the beam may be behind a tower or off screen) */}
      <group ref={arrow}><mesh rotation={[PI / 2, 0, 0]}><coneGeometry args={[1.3, 3.6, 3]} /><meshBasicMaterial color="#ff7a3d" /></mesh></group>
      {/* the destination: a tall beam, a gem on top, and the circle that counts as "there" */}
      <group position={[dest[0], 0, dest[1]]}>
        <mesh position={[0, 80, 0]} renderOrder={8}><cylinderGeometry args={[2.6, 2.6, 160, 14, 1, true]} /><meshBasicMaterial color="#ff7a3d" transparent opacity={0.34} depthWrite={false} depthTest={false} side={THREE.DoubleSide} /></mesh>
        <mesh position={[0, 166, 0]}><octahedronGeometry args={[6, 0]} /><meshBasicMaterial color="#ff7a3d" /></mesh>
        <mesh ref={ring} rotation={[-PI / 2, 0, 0]} position={[0, 2.4, 0]} renderOrder={8}><ringGeometry args={[WALK.arrive - 1.6, WALK.arrive, 40]} /><meshBasicMaterial color="#ff7a3d" transparent opacity={0.8} depthWrite={false} depthTest={false} side={THREE.DoubleSide} /></mesh>
      </group>
    </>
  );
}

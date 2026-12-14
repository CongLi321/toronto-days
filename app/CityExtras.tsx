'use client';
import { Suspense, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { GLB, TAXI_TINT, MergedGLB } from './Models';
import { glowMat, litMat, textTex } from './night';
import { isLite } from './lite';
import { thinHalf, vehGroup } from './liteMap';
import Baked from './Baked';
import Sea from './Sea';
import { AVE_Z, HANDSHAKES, LAMPS, RAIL_Z, RING_Z, ROADS_X } from './geo';
import { MAP_K, rigid } from './spread';
import { CAR_GAP, HALF_LEN, RUNS, SIGN_H, SIGN_W, TRAIN_CARS, portalPieces, portalSigns, runOf, runPos, trainPos } from './portals';
import { overpassLift } from './highways';

const PI = Math.PI;
export type V3 = [number, number, number];
export type Item = { p: V3; r?: V3; s?: V3 | number };

// ── 共享几何体/材质（只在浏览器里首次用到时创建）──
let cache: ReturnType<typeof make> | null = null;
function make() {
  const lam = (c: string) => new THREE.MeshLambertMaterial({ color: c });
  return {
    box: new THREE.BoxGeometry(1, 1, 1),
    sph: new THREE.SphereGeometry(1, 10, 8),
    cyl: new THREE.CylinderGeometry(1, 1, 1, 12),
    flat: new THREE.PlaneGeometry(1, 1).rotateX(-PI / 2),
    disc: new THREE.CircleGeometry(1, 20).rotateX(-PI / 2),
    white: lam('#f4f7f9'), dark: lam('#2a2d36'), grey: lam('#9aa0a6'), concrete: lam('#b9b6ae'), walk: lam('#d9d6cf'),
    green: lam('#5fae4e'), bush: lam('#3f9a45'), busBand: lam('#12a05c'), metroBand: lam('#1e9bff'), zebra: lam('#f2f2f2'),
    ac: lam('#dfe3e6'), skin: lam('#f0c9a0'), red: lam('#d8362a'),
    // 脚下的暗斑：人、树、车底下各垫一块，东西就不像飘着了（比真阴影便宜得多）
    shadow: Object.assign(new THREE.MeshBasicMaterial({ color: '#000000', transparent: true, opacity: 0.24, depthWrite: false }), { visible: isLite() }), // 脚下的假影子只在省电模式用；平时有真影子
    busWin: litMat(null, null, '#2f3b52', 0.9, '#ffe7a6'),
    trainWin: litMat(null, null, '#2f3b52', 1, '#fff1c9'),
    lantern: litMat(null, null, '#d8362a', 1.4, '#ff6a2a'),
    // 车灯、灯泡、光晕都是球：只画正面
    head: glowMat('#fff3c4', 1, true, true), tail: glowMat('#ff3b30', 0.9, true, true), beam: glowMat('#ffe9a8', 0.22),
    bulb: glowMat('#ffe2a0', 1, true, true), pool: glowMat('#ffd98a', 0.2), warm: glowMat('#ff9a4a', 0.16), halo: glowMat('#ff7a3a', 0.5, true, true),
  };
}
export const mats = () => {
  if (!cache) {
    cache = make();
    // 这些是所有场景共用的，场景卸载时不能跟着释放
    for (const v of Object.values(cache)) if ((v as THREE.Material).isMaterial) (v as THREE.Material).userData.keep = true;
  }
  return cache;
};

/** 同一个几何体 + 材质的大量实例（一次绘制） */
export function Inst({ geo, mat, items }: { geo: THREE.BufferGeometry; mat: THREE.Material; items: Item[] }) {
  const mesh = useMemo(() => {
    const m = new THREE.InstancedMesh(geo, mat, items.length); const d = new THREE.Object3D();
    items.forEach((it, i) => {
      d.position.set(...it.p); d.rotation.set(...(it.r || [0, 0, 0]));
      if (typeof it.s === 'number') d.scale.setScalar(it.s); else if (it.s) d.scale.set(...it.s); else d.scale.setScalar(1);
      d.updateMatrix(); m.setMatrixAt(i, d.matrix);
    });
    m.instanceMatrix.needsUpdate = true; m.frustumCulled = false; return m;
  }, [geo, mat, items]);
  return <primitive object={mesh} />;
}
export const B = ({ p, s, m, r }: { p: V3; s: V3; m: THREE.Material; r?: V3 }) => <mesh geometry={mats().box} material={m} position={p} scale={s} rotation={r} />;

// ── 车灯 ──
function Lights({ front, w, y }: { front: number; w: number; y: number }) {
  const M = mats();
  return (
    <>
      {/* 前后各一条贯穿式的灯带（一个压扁的球），不再是左右各一个小球：每辆车少画两个东西 */}
      <mesh geometry={M.sph} material={M.head} position={[0, y, front]} scale={[w + 0.5, 0.42, 0.5]} />
      <mesh geometry={M.flat} material={M.beam} position={[0, 0.25, front + 6]} scale={[w * 2 + 3, 1, 11]} />
      <mesh geometry={M.sph} material={M.tail} position={[0, y, -front]} scale={[w + 0.38, 0.32, 0.38]} />
    </>
  );
}
// 公交车（多伦多的纯电公交：白车身 + 绿腰线），车头朝 +Z
function Bus() {
  const M = mats();
  /* 烤（Baked.tsx）：车身、腰线、四个轮子并成一块，两块车窗共用 M.busWin 并成另一块，8 次 → 2 次；车灯是半透明的光，不并 */
  return (
    <Baked>
      <B p={[0, 3.7, 0]} s={[5, 5, 17]} m={M.white} />
      <B p={[0, 1.9, 0]} s={[5.08, 1.3, 17.08]} m={M.busBand} />
      <B p={[0, 4.5, -0.3]} s={[5.12, 1.7, 15.6]} m={M.busWin} />
      <B p={[0, 4.3, 8.3]} s={[4.4, 2.2, 0.5]} m={M.busWin} />
      {[[2.3, 5.2], [-2.3, 5.2], [2.3, -5.2], [-2.3, -5.2]].map(([x, z], i) => (
        <mesh key={i} geometry={M.cyl} material={M.dark} position={[x, 0.95, z]} rotation={[0, 0, PI / 2]} scale={[0.95, 0.7, 0.95]} />
      ))}
      <Lights front={8.6} w={1.8} y={1.7} />
    </Baked>
  );
}
// 外卖电动车 + 骑手（多伦多满街都是），车头朝 +Z
export function Scooter({ color, rider = true, scale = 1.55 }: { color: string; rider?: boolean; scale?: number }) {
  const M = mats(); const c = useMemo(() => new THREE.MeshLambertMaterial({ color }), [color]);
  /* 烤（Baked.tsx）：车身、轮子、骑手、头盔、餐箱都是不透明的纯色，并成一块，白天 10 次 → 1 次；前后两盏灯是半透明的光，夜里照样各画一次 */
  return (
    <group scale={scale}><Baked>
      <mesh geometry={M.cyl} material={M.dark} position={[0, 0.45, 1]} rotation={[0, 0, PI / 2]} scale={[0.45, 0.22, 0.45]} />
      <mesh geometry={M.cyl} material={M.dark} position={[0, 0.45, -1]} rotation={[0, 0, PI / 2]} scale={[0.45, 0.22, 0.45]} />
      <B p={[0, 0.62, 0]} s={[0.5, 0.25, 1.7]} m={M.grey} />
      <B p={[0, 1.2, 0.9]} s={[0.16, 1.1, 0.16]} m={M.dark} />
      <B p={[0, 1.75, 0.9]} s={[0.95, 0.1, 0.1]} m={M.dark} />
      <B p={[0, 1.05, -0.35]} s={[0.46, 0.2, 0.8]} m={M.dark} />
      {rider && <B p={[0, 1.75, -0.2]} s={[0.62, 0.95, 0.42]} m={c} />}
      {rider && <mesh geometry={M.sph} material={M.skin} position={[0, 2.5, -0.15]} scale={0.27} />}
      {rider && <mesh geometry={M.sph} material={c} position={[0, 2.6, -0.17]} scale={[0.3, 0.24, 0.3]} />}
      <B p={[0, 1.55, -1.05]} s={[0.72, 0.72, 0.72]} m={c} />
      <mesh geometry={M.sph} material={M.head} position={[0, 1.5, 1.15]} scale={0.2} />
      <mesh geometry={M.sph} material={M.tail} position={[0, 1.0, -1.45]} scale={0.16} />
    </Baked></group>
  );
}

// ── 车流：同一车道同速，所以不会追尾 ──
/* run = 在哪条跑道上（portals.ts）：车从一头的隧道口里开出来，开进另一头的隧道口里去 */
type Veh = { kind: 'car' | 'bus' | 'scooter'; run: string; axis: 'x' | 'z'; lane: number; dir: 1 | -1; speed: number; off: number; color?: string; taxi?: boolean };
const VEH: Veh[] = [];
for (let i = 0; i < 6; i++) {
  VEH.push({ kind: 'car', run: 'ave', axis: 'x', lane: AVE_Z + 4.6, dir: 1, speed: 24, off: i * 197 + (i % 2) * 46 });
  VEH.push({ kind: 'car', run: 'ave', axis: 'x', lane: AVE_Z - 4.6, dir: -1, speed: 24, off: i * 197 + 96 + (i % 3) * 20 });
}
([[1, 0], [-1, 300]] as [1 | -1, number][]).forEach(([dir, base]) => {
  const lane = AVE_Z + dir * 9.7;
  [0, 600].forEach((o) => VEH.push({ kind: 'bus', run: 'ave', axis: 'x', lane, dir, speed: 13, off: base + o }));
  [130, 205, 420, 520, 800, 980].forEach((o, i) => VEH.push({ kind: 'scooter', run: 'ave', axis: 'x', lane: lane + dir * 0.8, dir, speed: 13, off: base + o, color: i % 2 ? '#1e9bff' : '#ffc400' }));
});
/* Highway 401 ('ring') has no cars in this list any more (2026-11-27): its eight lanes of traffic are instanced in MapHighways.tsx (highways.ts HWY_LANES) */
ROADS_X.forEach((rx, i) => {
  VEH.push({ kind: i % 2 ? 'scooter' : 'car', run: 'v' + i, axis: 'z', lane: rx - 4.6, dir: 1, speed: 14, off: i * 97, color: '#ffc400' });
  VEH.push({ kind: 'car', run: 'v' + i, axis: 'z', lane: rx + 4.6, dir: -1, speed: 14, off: i * 131 + 60 });
});
const CAR_FLIP = 0; // 车模型的车头朝向修正（弧度）

function Traffic() {
  /* 省电模式车少一半：按「哪条路、往哪开、什么车」分组，每组隔一辆留一辆（liteMap.ts）。不能按总序号隔一个拿——VEH 里相邻两辆正好一去一回，那样会把一个方向的车整排拿空 */
  const list = useMemo(() => (isLite() ? thinHalf(VEH, vehGroup) : VEH), []);
  const refs = useRef<(THREE.Group | null)[]>([]);
  useFrame((st) => {
    const t = st.clock.elapsedTime;
    for (let i = 0; i < list.length; i++) {
      const v = list[i], g = refs.current[i]; if (!g) continue;
      /* 在两头的隧道口之间跑；整辆车进了洞就不画了，再从另一头的洞里出来 */
      const { p, show } = runPos(runOf(v.run), v.dir, v.off, v.speed, t, HALF_LEN[v.kind]); g.visible = show;
      if (v.axis === 'x') g.position.set(p, 1.05, v.lane); else g.position.set(v.lane, 1.05 + overpassLift(p), p); /* the north–south roads cross the 401 on an overpass (highways.ts) */
    }
  });
  return (
    <>
      {list.map((v, i) => (
        <group key={i} name={'veh:' + v.run + ':' + v.kind} ref={(el) => { refs.current[i] = el; }} rotation={[0, v.axis === 'x' ? (v.dir > 0 ? PI / 2 : -PI / 2) : (v.dir > 0 ? 0 : PI), 0]}>
          {v.kind === 'car' && (<><MergedGLB url="/models/car.glb" scale={3} rotation={[0, CAR_FLIP, 0]} tint={i % 3 === 0 ? TAXI_TINT : undefined} />{i % 3 === 0 && <mesh position={[0, 3.45, 0]}><boxGeometry args={[0.55, 0.4, 1.2]} /><meshBasicMaterial color="#ffe14d" /></mesh>}<Lights front={4.9} w={1.5} y={1.9} /></>)}
          {v.kind === 'bus' && <Bus />}
          {v.kind === 'scooter' && <Scooter color={v.color || '#ffc400'} />}
        </group>
      ))}
    </>
  );
}

// ── 高架地铁 ──
function Metro() {
  const M = mats(); const train = useRef<THREE.Group>(null!), cars = useRef<(THREE.Group | null)[]>([]);
  /* 高架两头插进山里（portals.ts）：桥面伸进洞口 20，柱子只立在两个洞口之间 */
  const rail = runOf('rail'), x0 = rail.a - 20, x1 = rail.b + 20, mid = (x0 + x1) / 2, span = x1 - x0;
  const pillars = useMemo<Item[]>(() => { const a: Item[] = []; for (let x = -620; x <= 620; x += 62) if (x > rail.a + 6 && x < rail.b - 6) a.push({ p: [x, 8, RAIL_Z], s: [2.6, 15, 2.6] }); return a; }, [rail]);
  const sign = useMemo(() => textTex('#1e9bff', 'GO Train · Harbourfront', '#fff', 512, 96), []);
  useFrame((st) => {
    if (!train.current) return; const { x, show } = trainPos(rail, 46, st.clock.elapsedTime); train.current.position.x = x;
    for (let i = 0; i < TRAIN_CARS; i++) { const c = cars.current[i]; if (c) c.visible = show[i]; }
  });
  return (
    <group>
      <B p={[mid, 16, RAIL_Z]} s={[span, 1.4, 8]} m={M.concrete} />
      <B p={[mid, 17.3, RAIL_Z - 4]} s={[rail.b - rail.a, 1.4, 0.4]} m={M.grey} />
      <B p={[mid, 17.3, RAIL_Z + 4]} s={[rail.b - rail.a, 1.4, 0.4]} m={M.grey} />
      <Inst geo={M.box} mat={M.concrete} items={pillars} />
      {/* 车站 */}
      <B p={[-150, 17.4, RAIL_Z + 7]} s={[60, 1, 7]} m={M.walk} />
      <B p={[-150, 25, RAIL_Z + 2]} s={[64, 0.8, 18]} m={M.white} />
      {[-178, -122].map((x) => <B key={x} p={[x, 12.5, RAIL_Z + 9]} s={[1.6, 24, 1.6]} m={M.grey} />)}
      <mesh position={[-150, 22.6, RAIL_Z + 11.1]}><planeGeometry args={[40, 3.6]} /><meshBasicMaterial map={sign} /></mesh>
      {/* 列车：4 节，白车身蓝腰线 */}
      {/* 列车每帧在动：标 live，外面那层烤（路边那一套）整枝跳过它；每节车厢自己里面再烤（白车身和蓝腰线并成一块，3 次 → 2 次） */}
      <group ref={train} position={[0, 17.4, RAIL_Z]} userData={{ live: true }}>
        {Array.from({ length: TRAIN_CARS }, (_, i) => (
          <group key={i} name="veh:rail:train" ref={(el) => { cars.current[i] = el; }} position={[i * CAR_GAP, 0, 0]}>
            <Baked>
              <B p={[0, 2.5, 0]} s={[20.4, 4.4, 4.6]} m={M.white} />
              <B p={[0, 1.2, 0]} s={[20.5, 0.8, 4.68]} m={M.metroBand} />
              <B p={[0, 3.1, 0]} s={[18.6, 1.5, 4.72]} m={M.trainWin} />
              {/* 车头灯跟着最前面那一节：它进了洞，灯也跟着不画 */}
              {i === TRAIN_CARS - 1 && [1.3, -1.3].map((z) => <mesh key={z} geometry={M.sph} material={M.head} position={[10.7, 1.6, z]} scale={0.6} />)}
            </Baked>
          </group>
        ))}
      </group>
    </group>
  );
}

// ── 隧道口 ──
/** 路和高架两头的隧道口、盖在上面的土包和山（位置和大小在 portals.ts）。同一种材质的零件合成一次画 */
function Portals() {
  const M = mats();
  const P = useMemo(() => {
    const lam = (c: string) => new THREE.MeshLambertMaterial({ color: c });
    return { pieces: portalPieces(), wall: lam('#c4c0b6'), hill: lam('#5aa55c'), dark: new THREE.MeshBasicMaterial({ color: '#0c0f15' }), signs: portalSigns().map((s) => ({ ...s, tex: textTex('#0d7a43', s.text, '#fff', 768, 120) })) };
  }, []);
  return (
    <group name="portals">
      <Inst geo={M.box} mat={P.wall} items={P.pieces.concrete} />
      <Inst geo={M.box} mat={M.green} items={P.pieces.grass} />
      <Inst geo={M.box} mat={P.dark} items={P.pieces.dark} />
      <Inst geo={M.box} mat={M.bulb} items={P.pieces.light} />
      <group name="portals:mounds"><Inst geo={M.sph} mat={P.hill} items={P.pieces.mound} /></group>
      {P.signs.map((s, i) => (
        <group key={i} position={s.p} rotation={[0, s.rotY, 0]}>
          <mesh position={[0, 0, -0.2]} material={M.grey}><boxGeometry args={[SIGN_W + 0.8, SIGN_H + 0.6, 0.3]} /></mesh>
          <mesh><planeGeometry args={[SIGN_W, SIGN_H]} /><meshBasicMaterial map={s.tex} /></mesh>
        </group>
      ))}
    </group>
  );
}

// ── 过街天桥 ──
function Footbridge({ x }: { x: number }) {
  const M = mats(); const z0 = AVE_Z - 17, z1 = AVE_Z + 17, len = z1 - z0;
  return (
    <group>
      <B p={[x, 9.6, AVE_Z]} s={[5, 0.8, len]} m={M.concrete} />
      <B p={[x - 2.5, 10.9, AVE_Z]} s={[0.25, 1.8, len]} m={M.busBand} />
      <B p={[x + 2.5, 10.9, AVE_Z]} s={[0.25, 1.8, len]} m={M.busBand} />
      {[z0 + 1, AVE_Z, z1 - 1].map((z) => <B key={z} p={[x, 5, z]} s={[1.4, 9, 1.4]} m={M.grey} />)}
      {/* 两端的梯道（沿 x 方向斜下去） */}
      {[z0 + 1.5, z1 - 1.5].map((z, i) => (
        <group key={z}>
          <B p={[x + (i ? -10.5 : 10.5), 5.3, z]} s={[17.5, 0.7, 3]} m={M.concrete} r={[0, 0, i ? 0.5 : -0.5]} />
          <B p={[x + (i ? -10.5 : 10.5), 6.5, z + 1.5]} s={[17.5, 1.4, 0.2]} m={M.busBand} r={[0, 0, i ? 0.5 : -0.5]} />
        </group>
      ))}
    </group>
  );
}

// ── 公交站 ──
/* 五个站的广告一模一样：共用一个材质（第一次用到时才建，浏览器里才有画布；标 keep，切场景不释放，下次进地图接着用）。
   烤的时候认得出五块是同一个材质对象，并成一块画一次 */
let busAd: THREE.MeshBasicMaterial | null = null;
const busAdMat = () => { if (!busAd) { busAd = new THREE.MeshBasicMaterial({ map: textTex('#c62828', 'TTC\nBloor St', '#fff', 256, 128), side: THREE.DoubleSide }); busAd.userData.keep = true; } return busAd; };
function BusStop({ x, side }: { x: number; side: 1 | -1 }) {
  const M = mats(); const z = AVE_Z + side * 15.2;
  return (
    <group position={[x, 1.3, z]} rotation={[0, side > 0 ? PI : 0, 0]}>
      <B p={[0, 5.2, 0]} s={[12, 0.35, 3.4]} m={M.white} />
      <B p={[-5.4, 2.6, -1.2]} s={[0.3, 5.2, 0.3]} m={M.grey} />
      <B p={[5.4, 2.6, -1.2]} s={[0.3, 5.2, 0.3]} m={M.grey} />
      <mesh position={[0, 2.9, -1.25]} material={busAdMat()}><planeGeometry args={[9, 3.6]} /></mesh>
      <B p={[0, 1, -0.2]} s={[7, 0.3, 1]} m={M.grey} />
    </group>
  );
}

// ── 路牌 ──
function Sign({ p, text, color = '#1565c0', w = 14, rot = 0 }: { p: V3; text: string; color?: string; w?: number; rot?: number }) {
  const M = mats(); const tx = useMemo(() => textTex(color, text, '#fff', 384, 128), [color, text]);
  return (
    <group position={p} rotation={[0, rot, 0]}>
      <B p={[0, 5, 0]} s={[0.5, 10, 0.5]} m={M.grey} />
      <mesh position={[0, 11.4, 0.1]}><planeGeometry args={[w, w / 3]} /><meshBasicMaterial map={tx} side={THREE.DoubleSide} /></mesh>
    </group>
  );
}
// 跨路龙门架指路牌
function Gantry({ x, text }: { x: number; text: string }) {
  const M = mats(); const tx = useMemo(() => textTex('#0d7a43', text, '#fff', 512, 128), [text]);
  /* 两面的字是同一张图：用同一个材质对象，烤的时候两块并成一块 */
  const face = useMemo(() => new THREE.MeshBasicMaterial({ map: tx, side: THREE.DoubleSide }), [tx]);
  return (
    <group position={[x, 1, AVE_Z]}>
      <B p={[0, 7, -13.6]} s={[0.7, 14, 0.7]} m={M.grey} />
      <B p={[0, 7, 13.6]} s={[0.7, 14, 0.7]} m={M.grey} />
      <B p={[0, 14, 0]} s={[0.7, 0.7, 27.8]} m={M.grey} />
      <mesh position={[0.5, 12.4, 6.6]} rotation={[0, PI / 2, 0]} material={face}><planeGeometry args={[11, 2.8]} /></mesh>
      <mesh position={[-0.5, 12.4, -6.6]} rotation={[0, -PI / 2, 0]} material={face}><planeGeometry args={[11, 2.8]} /></mesh>
    </group>
  );
}

// ── 静态批量：绿化带、人行道、斑马线、空调外机、灯笼、路灯光 ──
/** 不动的小东西。part = 'road'：跟着路走的（绿化带、人行道、斑马线、路灯的光）；part = 'block'：属于某个街区的（灯笼、暖光、空调外机） */
function Static({ part }: { part: 'road' | 'block' }) {
  const M = mats();
  const d = useMemo(() => {
    let s = 4242; const rnd = () => (s = (s * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff;
    const bushes: Item[] = [], zebra: Item[] = [], ac: Item[] = [], lanterns: Item[] = [], halos: Item[] = [], bulbs: Item[] = [], lampBulbs: Item[] = [], pools: Item[] = [], warm: Item[] = [], hedge: Item[] = [];
    // 中央绿化带上的灌木球；路口处断开
    /* 两头进了隧道口就没有绿化带了（随机数照旧每个位置取两个，不然后面空调外机的位置会跟着变） */
    const ave = runOf('ave');
    for (let x = -612; x <= 612; x += 7) { if (ROADS_X.some((rx) => Math.abs(x - rx) < 15)) continue; const s: V3 = [1.5 + rnd() * 0.5, 1.1 + rnd() * 0.5, 1.2]; if (x > ave.a + 3 && x < ave.b - 3) bushes.push({ p: [x, 2.1, AVE_Z], s }); }
    // 人行道外侧的矮绿篱
    for (let x = -612; x <= 612; x += 24) { if (ROADS_X.some((rx) => Math.abs(x - rx) < 20) || x - 8 < ave.a + 2 || x + 8 > ave.b - 2) continue; hedge.push({ p: [x, 1.9, AVE_Z - 16.6], s: [16, 1.4, 1.1] }); hedge.push({ p: [x, 1.9, AVE_Z + 16.6], s: [16, 1.4, 1.1] }); }
    // 斑马线：竖向路与两条横向大道的每个路口
    ROADS_X.forEach((rx) => {
      [-13.5, 13.5].forEach((dx) => { for (let i = -5; i <= 5; i++) zebra.push({ p: [rx + dx, 1.08, AVE_Z + i * 2.2], s: [3.2, 0.06, 1.1] }); });
      [-16, 16].forEach((dz) => { for (let i = -4; i <= 4; i++) zebra.push({ p: [rx + i * 2.1, 1.08, AVE_Z + dz], s: [1, 0.06, 3.2] }); });
      /* no crosswalks at the 401 any more: the north–south roads go over it on a deck (highways.ts) */
    });
    /* 下面这些属于某个街区：地图拉开以后街区整块平移了（见 spread.ts），它们跟着自己的街区走 */
    /* 圣劳伦斯市场和太古广场步行街：夜里是全城最亮的两条街。沿街挂一串灯笼，地上铺一片暖光（位置和 CityMap 里那两处铺面对应） */
    { const [ox, oz] = rigid(42, 86); /* St. Lawrence Market: a string of lights over the stalls out front */
      for (let x = 22; x <= 62; x += 5) { const p: V3 = [x + ox, 7.5, 95.5 + oz]; lanterns.push({ p, s: [0.9, 1.1, 0.9] }); halos.push({ p, s: 2.4 }); }
      warm.push({ p: [42 + ox, 1.7, 92 + oz], s: [30, 1, 14] }); }
    { const [ox, oz] = rigid(270, -290); /* Pacific Mall: bulbs along the middle walkway */
      for (let z = -326; z <= -260; z += 4.4) { const p: V3 = [270 + ox, 5.4, z + oz]; bulbs.push({ p, s: 0.65 }); halos.push({ p, s: 1.5 }); }
      [[270, -312], [270, -292], [270, -272]].forEach(([x, z]) => warm.push({ p: [x + ox, 1.5, z + oz], s: [22, 1, 22] })); }
    // 老街区：外墙空调外机 + 巷子里的红灯笼
    HANDSHAKES.forEach(([cx0, cz0]) => {
      const [ox, oz] = rigid(cx0, cz0), cx = cx0 + ox, cz = cz0 + oz;
      for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) {
        const bx = cx - 9 + i * 9, bz = cz - 9 + j * 9;
        for (let n = 0; n < 5; n++) ac.push({ p: [bx - 2.4 + rnd() * 4.8, 4 + rnd() * 16, bz + 3.95], s: [1.3, 0.9, 0.7] });
        for (let n = 0; n < 4; n++) ac.push({ p: [bx + 3.95, 4 + rnd() * 16, bz - 2.4 + rnd() * 4.8], s: [0.7, 0.9, 1.3] });
      }
      [-4.5, 4.5].forEach((dz) => { for (let x = -15; x <= 15; x += 3.3) { const p: V3 = [cx + x, 12 - Math.cos((x / 15) * 1.4) * 1.2, cz + dz]; lanterns.push({ p, s: [0.75, 0.9, 0.75] }); halos.push({ p, s: 2.1 }); } });
      [-4.5, 4.5].forEach((dx) => { for (let z = -15; z <= 15; z += 3.3) { const p: V3 = [cx + dx, 13.5, cz + z]; lanterns.push({ p, s: [0.75, 0.9, 0.75] }); halos.push({ p, s: 2.1 }); } });
      warm.push({ p: [cx, 1.2, cz], s: [34, 1, 34] });
    });
    // 路灯：灯头光晕 + 地面光斑
    LAMPS.forEach(([x, z, r]) => { const ox = 0, oz = Math.cos(r) * 3.6; lampBulbs.push({ p: [x + ox, 10.9, z + oz], s: 0.9 }); pools.push({ p: [x + ox, 1.25, z + oz], s: [15, 1, 15] }); });
    return { bushes, zebra, ac, lanterns, halos, bulbs, lampBulbs, pools, warm, hedge, ave };
  }, []);
  if (part === 'block') return (
    <group>
      <Inst geo={M.box} mat={M.ac} items={d.ac} />
      <Inst geo={M.sph} mat={M.lantern} items={d.lanterns} />
      <Inst geo={M.sph} mat={M.halo} items={d.halos} />
      <Inst geo={M.sph} mat={M.bulb} items={d.bulbs} />
      <Inst geo={M.disc} mat={M.warm} items={d.warm} />
    </group>
  );
  return (
    <group>
      {/* 中央绿化带 + 两侧人行道 */}
      {/* 每一段的两头是 [起, 止]；最西、最东两段只到隧道口 */}
      {([[d.ave.a, -425], [-405, -245], [-215, -55], [-25, 135], [165, 315], [345, d.ave.b]] as [number, number][]).map(([a, b], i) => <B key={i} p={[(a + b) / 2, 1.3, AVE_Z]} s={[b - a, 0.6, 2.4]} m={M.green} />)}
      <B p={[(d.ave.a + d.ave.b) / 2, 1.2, AVE_Z - 14.5]} s={[d.ave.b - d.ave.a, 0.4, 3.2]} m={M.walk} />
      <B p={[(d.ave.a + d.ave.b) / 2, 1.2, AVE_Z + 14.5]} s={[d.ave.b - d.ave.a, 0.4, 3.2]} m={M.walk} />
      <Inst geo={M.sph} mat={M.bush} items={d.bushes} />
      <Inst geo={M.box} mat={M.bush} items={d.hedge} />
      <Inst geo={M.box} mat={M.zebra} items={d.zebra} />
      <Inst geo={M.sph} mat={M.bulb} items={d.lampBulbs} />
      <Inst geo={M.disc} mat={M.pool} items={d.pools} />
    </group>
  );
}

// 开发时给检查工具用（tools/headless/map-check.mjs 拿它核对：看得见的车有没有跑到洞口外面去）。正式构建不暴露
if (typeof window !== 'undefined' && process.env.NODE_ENV !== 'production') (window as unknown as Record<string, unknown>).__portals = { runs: RUNS, half: HALF_LEN };

export default function CityExtras() {
  return (
    <group>
      {/* 路上的东西跟着路网一起放大（地图拉开以后路也宽了、长了）：位置和大小都乘同一个倍数，车还在车道里、站台还在路边 */}
      <group name="base:extras" scale={MAP_K}>{/* name：检查“广告屏有没有压到路边的东西”的时候按它找 */}
        {/* 路边这一套挂上以后不会再动（高架上的列车标了 live、每节车厢自己烤）：不透明的纯色零件全并成一块；字牌每块贴图不一样，留着。
            车流和海不包：车是一辆一辆在自己里面烤的，海里的船也是 */}
        <Baked>
          <Static part="road" />
          <Portals />
          <Metro />
          <Footbridge x={-120} />
          <Footbridge x={250} />
          {/* 第一个站以前在路北的 x = -185，正好挡在市中心那块广告屏的前面：挪到路南两棵行道树之间 */}
          {([[-208, 1], [25, -1], [95, 1], [-300, 1], [470, -1]] as [number, 1 | -1][]).map(([x, side]) => <BusStop key={x} x={x} side={side} />)}
          <Sign p={[-58, 1, AVE_Z - 17]} text="Bloor St W" />
          <Sign p={[132, 1, AVE_Z + 17]} text="Bloor St E" rot={PI} />
          <Sign p={[-248, 1, RING_Z + 14]} text="Highway 401" />
          <Sign p={[-212, 1, AVE_Z - 17]} text="Allen Rd" color="#0d7a43" />
          <Sign p={[348, 1, AVE_Z + 17]} text="Kennedy Rd" color="#0d7a43" rot={PI} />
          <Gantry x={-300} text="← Etobicoke · High Park      Downtown →" />
          <Gantry x={80} text="← Downtown      The Danforth · Scarborough →" />
        </Baked>
        <Suspense fallback={null}><Traffic /></Suspense>
        <Sea />
      </group>
      <Static part="block" />
    </group>
  );
}

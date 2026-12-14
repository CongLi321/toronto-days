'use client';
// 大地图上“只有多伦多才有”的东西：铜牛雕塑、信贷港的标语牌、皇后公园的风筝、安大略湖的白鹭、送外卖的无人机、
// 簕杜鹃花海、对岸的水牛城。位置都是世界坐标，摆的时候避开了路、高架和已有的楼。
import { useMemo, useRef, type ReactNode } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { glowMat, litMat, textTex } from './night';
import { isLite } from './lite';
import { MAP_K, rigid } from './spread';
import { ISLANDS_RING, ISLAND_LAGOONS, distToPath, inIslands } from './geo';
import Baked from './Baked';
import { CanadianFlagpole } from './NationalFlag';

const L = (c: string) => <meshLambertMaterial color={c} />;

/** 一块立在地上的大牌子：两根柱子撑着，两面都有字 */
function Board({ p, rot = 0, w, h, color, fg = '#ffffff', text, legs = 9 }: { p: [number, number]; rot?: number; w: number; h: number; color: string; fg?: string; text: string; legs?: number }) {
  const tex = useMemo(() => textTex(color, text, fg, 512, Math.round((512 * h) / w)), [color, text, fg, w, h]);
  /* 两面的字是同一张图：用同一个材质对象，烤的时候两块并成一块；腿和框是纯色，并成另一块（4 次 → 2 次） */
  const face = useMemo(() => new THREE.MeshBasicMaterial({ map: tex }), [tex]);
  return (
    <group name={'ext:board:' + p.join(',')} userData={{ shift: rigid(p[0], p[1]) }} position={[p[0] + rigid(p[0], p[1])[0], 1, p[1] + rigid(p[0], p[1])[1]]} rotation={[0, rot, 0]}>
      <Baked>
        {[-w * 0.36, w * 0.36].map((x) => <mesh key={x} position={[x, legs / 2, 0]}><boxGeometry args={[0.9, legs, 0.9]} />{L('#8d949b')}</mesh>)}
        <mesh position={[0, legs + h / 2, 0]}><boxGeometry args={[w + 0.8, h + 0.8, 0.7]} />{L('#eceff1')}</mesh>
        <mesh position={[0, legs + h / 2, 0.38]} material={face}><planeGeometry args={[w, h]} /></mesh>
        <mesh position={[0, legs + h / 2, -0.38]} rotation={[0, Math.PI, 0]} material={face}><planeGeometry args={[w, h]} /></mesh>
      </Baked>
    </group>
  );
}

/** 铜牛雕塑：布鲁尔街边上的铜牛，低着头、弓着背往前拱，身后拖着一截老树根。底下是红色花岗岩的基座 */
export function Bull() {
  const bronze = '#6b4a2b', dark = '#4e3520';
  return (
    <group position={[100, 1, 45]} rotation={[0, -0.25, 0]}>
      <mesh position={[0, 1, 0]}><boxGeometry args={[15, 2, 6]} />{L('#9c3f36')}</mesh>
      <mesh position={[0, 2.15, 0]}><boxGeometry args={[14, 0.3, 5.2]} />{L('#b5524a')}</mesh>
      {/* 身子：前低后高，肩膀最鼓 */}
      <mesh position={[-0.6, 5.2, 0]} rotation={[0, 0, 0.16]}><boxGeometry args={[6.4, 2.9, 2.5]} />{L(bronze)}</mesh>
      <mesh position={[-2.6, 6.1, 0]}><boxGeometry args={[2.6, 2.6, 2.7]} />{L(bronze)}</mesh>
      {/* 头压得很低，牛角往前顶 */}
      <mesh position={[-5, 4.5, 0]} rotation={[0, 0, 0.7]}><boxGeometry args={[2.6, 1.7, 1.7]} />{L(bronze)}</mesh>
      {[-1, 1].map((s) => <mesh key={s} position={[-5.7, 5.5, s * 1.05]} rotation={[s * 0.5, 0, 0.9]}><coneGeometry args={[0.24, 1.6, 6]} />{L('#d9c7a0')}</mesh>)}
      {/* 四条腿：前腿往前撑，后腿往后蹬 */}
      {[[-3.2, 0.9, 0.35], [-2.6, -0.9, 0.2], [1.6, 0.9, -0.4], [2.2, -0.9, -0.55]].map(([x, z, r], i) => <mesh key={i} position={[x, 3.3, z]} rotation={[0, 0, r]}><boxGeometry args={[0.8, 2.9, 0.8]} />{L(dark)}</mesh>)}
      <mesh position={[2.8, 6, 0]} rotation={[0, 0, -0.9]}><boxGeometry args={[0.25, 2.2, 0.25]} />{L(dark)}</mesh>
      {/* 身后拽着的老树根 */}
      <mesh position={[5.2, 3.1, 0]} rotation={[0.3, 0.4, 0.5]}><boxGeometry args={[2.6, 1.5, 1.8]} />{L('#3e2a18')}</mesh>
      {[[5.9, 3.8, 0.6, 0.8], [6.2, 2.9, -0.7, -0.5], [4.6, 3.9, -0.5, 1.2]].map(([x, y, z, r], i) => <mesh key={i} position={[x, y, z]} rotation={[r, 0, r]}><boxGeometry args={[0.3, 1.8, 0.3]} />{L('#3e2a18')}</mesh>)}
    </group>
  );
}

/** 皇后公园的草坪上常年有人放风筝：几只风筝在山顶上空慢慢飘 */
function Kites() {
  const refs = useRef<(THREE.Group | null)[]>([]);
  const kites = useMemo(() => [['#e53935', 0], ['#fdd835', 1.7], ['#1e88e5', 3.1], ['#8e24aa', 4.4], ['#fb8c00', 5.6]] as [string, number][], []);
  useFrame((st) => {
    const t = st.clock.elapsedTime;
    refs.current.forEach((g, i) => { if (!g) return; const ph = kites[i][1];
      g.position.set(-40 + Math.cos(ph) * (22 + i * 5) + Math.sin(t * 0.3 + ph) * 6, 52 + i * 5 + Math.sin(t * 0.5 + ph * 2) * 4, -196 + Math.sin(ph) * (20 + i * 4) + Math.cos(t * 0.25 + ph) * 5);
      g.rotation.set(0.5 + Math.sin(t * 0.7 + ph) * 0.15, ph + Math.sin(t * 0.2) * 0.3, Math.sin(t * 0.9 + ph) * 0.2); });
  });
  /* 风筝每帧在飘：标 live，外面那层 <Baked>（Move 里）整枝跳过 */
  return (
    <group userData={{ live: true }}>
      {kites.map(([c], i) => (
        <group key={i} ref={(el) => { refs.current[i] = el; }}>
          <mesh rotation={[0, 0, Math.PI / 4]}><planeGeometry args={[4.4, 4.4]} /><meshBasicMaterial color={c} side={THREE.DoubleSide} /></mesh>
          <mesh position={[0, -4.6, 0]}><planeGeometry args={[0.5, 5.4]} /><meshBasicMaterial color="#ffffff" side={THREE.DoubleSide} /></mesh>
        </group>
      ))}
    </group>
  );
}

/** 安大略湖的白鹭：一小群在湖滨湿地上空盘旋，翅膀一扇一扇 */
function Egrets() {
  const N = isLite() ? 6 : 12; const refs = useRef<(THREE.Group | null)[]>([]);
  useFrame((st) => {
    const t = st.clock.elapsedTime;
    refs.current.forEach((g, i) => { if (!g) return; const a = t * (0.16 + (i % 3) * 0.02) + i * 0.52, r = 46 + (i % 4) * 9;
      g.position.set(-60 + Math.cos(a) * r, 13 + (i % 5) * 1.6 + Math.sin(t * 0.6 + i) * 1.2, 216 + Math.sin(a) * r * 0.42); g.rotation.y = -a;
      const f = Math.sin(t * 5 + i) * 0.55; (g.children[1] as THREE.Mesh).rotation.x = f; (g.children[2] as THREE.Mesh).rotation.x = -f; });
  });
  /* 白鹭每帧在飞、翅膀按下标 children[1]、[2] 扇：标 live，外面那层 <Baked>（Move 里）整枝跳过，也不往里包 */
  return (
    <group userData={{ live: true }}>
      {Array.from({ length: N }, (_, i) => (
        <group key={i} ref={(el) => { refs.current[i] = el; }}>
          <mesh><boxGeometry args={[0.5, 0.4, 2]} /><meshBasicMaterial color="#ffffff" /></mesh>
          <mesh position={[0, 0, 0.6]}><boxGeometry args={[1.5, 0.08, 0.9]} /><meshBasicMaterial color="#fafafa" /></mesh>
          <mesh position={[0, 0, -0.6]}><boxGeometry args={[1.5, 0.08, 0.9]} /><meshBasicMaterial color="#fafafa" /></mesh>
        </group>
      ))}
    </group>
  );
}

/** 送外卖的无人机：在糖滩公园和咪咪高上空来回飞，肚子底下吊着一个黄色的餐箱；夜里亮一盏灯 */
/* 不能包 <Baked>：每帧按下标 g.children[1 + k] 转螺旋桨，包一层以后下标就对不上了（要烤得先把螺旋桨挪到最前面、按名字找，见 spec-map2 第五节） */
function Drones() {
  const refs = useRef<(THREE.Group | null)[]>([]); const lamp = useMemo(() => glowMat('#fff3b0', 1, true, true), []);
  const routes = useMemo(() => ([[-384, 152, 44, 70, 0.22, 0], [-384, 152, 30, 82, -0.17, 2.4], [-150, 150, 52, 64, 0.14, 4.1]] as [number, number, number, number, number, number][]).map(([cx, cz, ...rest]) => { const [dx, dz] = rigid(cx, cz); return [cx + dx, cz + dz, ...rest] as [number, number, number, number, number, number]; }), []);
  useFrame((st) => {
    const t = st.clock.elapsedTime;
    refs.current.forEach((g, i) => { if (!g) return; const [cx, cz, r, y, sp, ph] = routes[i], a = t * sp + ph;
      g.position.set(cx + Math.cos(a) * r, y + Math.sin(t * 1.3 + ph) * 1.5, cz + Math.sin(a) * r * 0.6); g.rotation.y = -a + (sp > 0 ? 0 : Math.PI);
      for (let k = 0; k < 4; k++) (g.children[1 + k] as THREE.Mesh).rotation.y = t * 30 + k; });
  });
  return (
    <group>
      {routes.map((_, i) => (
        <group key={i} ref={(el) => { refs.current[i] = el; }}>
          <mesh><boxGeometry args={[2.2, 0.6, 2.2]} />{L('#263238')}</mesh>
          {[[-1.6, -1.6], [1.6, -1.6], [-1.6, 1.6], [1.6, 1.6]].map(([x, z], k) => <mesh key={k} position={[x, 0.5, z]}><boxGeometry args={[2.4, 0.06, 0.3]} />{L('#b0bec5')}</mesh>)}
          <mesh position={[0, -1.4, 0]}><boxGeometry args={[1.5, 1.5, 1.5]} />{L('#ffc928')}</mesh>
          <mesh position={[0, -0.5, 0]} material={lamp}><sphereGeometry args={[1.6, 8, 6]} /></mesh>
        </group>
      ))}
    </group>
  );
}

/** 簕杜鹃：多伦多的市花。皇后公园脚下和湖滨中心各有一片紫红色的花海 */
function Bougainvillea() {
  const beds = useMemo(() => {
    let s = 91; const rnd = () => (s = (s * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff; const out: [number, number, number, string][] = [];
    const cols = ['#d81b60', '#e91e63', '#c2185b', '#f06292', '#ad1457'];
    const [ax, az] = rigid(-180, 120), [bx, bz] = rigid(-40, -196); /* 两片花海各跟着自己的公园走 */
    for (let i = 0; i < 26; i++) out.push([-196 + rnd() * 34 + ax, 108 + rnd() * 26 + az, 1.6 + rnd() * 1.8, cols[i % 5]]);      // 湖滨中心西北角
    for (let i = 0; i < 22; i++) { const a = rnd() * Math.PI * 2, r = 54 + rnd() * 6; out.push([-40 + Math.cos(a) * r + bx, -196 + Math.sin(a) * r + bz, 1.5 + rnd() * 1.5, cols[i % 5]]); } // 皇后公园脚一圈
    return out;
  }, []);
  /* 四十八个花团挂上以后不动、全是不透明的纯色：烤成一块画一次 */
  return <Baked>{beds.map(([x, z, r, c], i) => <mesh key={i} position={[x, 1.9, z]} scale={[1, 0.55, 1]}><sphereGeometry args={[r, 7, 5]} />{L(c)}</mesh>)}</Baked>;
}

/** The Toronto Islands: one low crescent across the Inner Harbour (the outline is geo.ts ISLANDS_RING). Hanlan's Point and the island airport (Billy Bishop) at the west end,
 *  right across the Western Gap from Bathurst Quay; Centre Island with its park, pier and the little wheel of Centreville in the middle; the cottages of Ward's Island at the east end.
 *  The islands are flat and wooded, with lagoons winding through them — from here you look back at the CN Tower and the skyline */
function TorontoIslands() {
  const { land, lagoons, trees, huts } = useMemo(() => {
    const shape = new THREE.Shape(ISLANDS_RING.map(([x, z]) => new THREE.Vector2(x, -z)));
    /* the lagoons: a strip of water along each line */
    const pos: number[] = [];
    for (const path of ISLAND_LAGOONS) for (let i = 1; i < path.length; i++) {
      const side = (k: number): [number, number, number, number] => { const a = path[Math.max(0, k - 1)], b = path[Math.min(path.length - 1, k + 1)], dx = b[0] - a[0], dz = b[1] - a[1], L = Math.hypot(dx, dz) || 1, nx = (-dz / L) * 3.2, nz = (dx / L) * 3.2; return [path[k][0] + nx, path[k][1] + nz, path[k][0] - nx, path[k][1] - nz]; };
      const [alx, alz, arx, arz] = side(i - 1), [blx, blz, brx, brz] = side(i);
      pos.push(alx, 0, alz, blx, 0, blz, arx, 0, arz, arx, 0, arz, blx, 0, blz, brx, 0, brz);
    }
    const lag = new THREE.BufferGeometry(); lag.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); lag.computeVertexNormals();
    let s = 17; const rnd = () => (s = (s * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff;
    /* trees: thick on Centre Island and Ward's, a fringe around Hanlan's Point; none on the airfield, none in the lagoons */
    const tr: [number, number, number, number][] = [], N = isLite() ? 60 : 170;
    for (let i = 0; i < N * 6 && tr.length < N; i++) {
      const x = -184 + rnd() * 308, z = 214 + rnd() * 90, r = 3 + rnd() * 2.4, h = 0.9 + rnd() * 0.4;
      if (!inIslands(x, z) || !inIslands(x - 5, z) || !inIslands(x + 5, z) || !inIslands(x, z + 4) || !inIslands(x, z - 4)) continue;
      if (x < -122 && z < 262 && x > -176) continue; /* the airfield */
      if (ISLAND_LAGOONS.some((p) => distToPath(x, z, p) < 6.5)) continue;
      if (Math.hypot(x + 35, z - 284) < 9 || Math.abs(x + 20) < 4 && z < 268) continue; /* Centreville, the pier */
      if (x > 92 && z < 274) continue; /* the cottages */
      tr.push([x, z, r, h]);
    }
    const hu: [number, number, number][] = []; for (let i = 0; i < 10; i++) hu.push([96 + (i % 5) * 5.4 + rnd(), 258 + Math.floor(i / 5) * 7 + rnd(), i]);
    return { land: shape, lagoons: lag, trees: tr, huts: hu };
  }, []);
  const ball = useMemo(() => new THREE.IcosahedronGeometry(1, 1), []), leaf = useMemo(() => new THREE.MeshLambertMaterial({ color: '#ffffff', flatShading: true }), []);
  const water = useMemo(() => new THREE.MeshLambertMaterial({ color: '#4db6e6' }), []);
  /* all the trees are one instanced mesh, each with its own shade of green */
  const forest = useMemo(() => { const m = new THREE.InstancedMesh(ball, leaf, trees.length), d = new THREE.Object3D(), c = new THREE.Color(), cols = ['#2f7d3a', '#3c8f47', '#4a9e4e', '#3a8a43'];
    trees.forEach(([x, z, r, h], i) => { d.position.set(x, 0.2 + r * 0.6, z); d.scale.set(r, r * h * 0.72, r); d.rotation.set(0, i, 0); d.updateMatrix(); m.setMatrixAt(i, d.matrix); m.setColorAt(i, c.set(cols[i % cols.length])); });
    m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true; m.frustumCulled = false; return m; }, [ball, leaf, trees]);
  const hutCols = ['#f4e3c1', '#d7e7f0', '#f1d0c4', '#dfe8c8', '#efe2a8'], roofCols = ['#b5544a', '#4a6f9c', '#5d7d4a'];
  /* nothing here moves once it is mounted: sand, grass, runway, trees and cottages can all be merged */
  return (
    <Baked>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[-0.6, -0.1, 4.4]} scale={[1.02, 1.02, 1]}><shapeGeometry args={[land]} />{L('#e9dab0')}</mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.2, 0]}><shapeGeometry args={[land]} />{L('#86bf68')}</mesh>
      <mesh position={[0, 0.34, 0]} geometry={lagoons} material={water} />
      {/* the island airport: the apron, one runway with its centre line, a taxiway, the terminal and the tower by the Western Gap */}
      <mesh position={[-153, 0.3, 238]}><boxGeometry args={[40, 0.2, 40]} />{L('#b9c2ae')}</mesh>
      <mesh position={[-156, 0.5, 238]} rotation={[0, 1.36, 0]}><boxGeometry args={[42, 0.3, 5]} />{L('#6f737a')}</mesh>
      <mesh position={[-156, 0.68, 238]} rotation={[0, 1.36, 0]}><boxGeometry args={[36, 0.1, 0.5]} />{L('#f5f5f5')}</mesh>
      <mesh position={[-146, 0.48, 240]} rotation={[0, 1.36, 0]}><boxGeometry args={[26, 0.25, 3]} />{L('#7f848b')}</mesh>
      <mesh position={[-142, 2, 221]}><boxGeometry args={[13, 3.4, 5]} />{L('#e8edf0')}</mesh>
      <mesh position={[-142, 3.9, 221]}><boxGeometry args={[13.6, 0.5, 5.6]} />{L('#3f6f9c')}</mesh>
      <mesh position={[-132, 4.4, 224]}><cylinderGeometry args={[0.9, 1.2, 8, 8]} />{L('#dfe5ea')}</mesh>
      <mesh position={[-132, 9, 224]}><cylinderGeometry args={[2, 1.6, 1.8, 8]} />{L('#37474f')}</mesh>
      {/* the ferry dock on the harbour side of Centre Island, the long pier on the lake side, and the little wheel of Centreville */}
      <mesh position={[-20, 0.6, 258]}><boxGeometry args={[4, 0.5, 12]} />{L('#b08a5a')}</mesh>
      <mesh position={[-48, 0.6, 308]}><boxGeometry args={[3, 0.5, 14]} />{L('#b08a5a')}</mesh>
      <mesh position={[-35, 6, 284]} rotation={[0, 0.5, 0]}><torusGeometry args={[5, 0.4, 6, 18]} />{L('#e53935')}</mesh>
      <mesh position={[-35, 3.2, 284]}><boxGeometry args={[0.8, 6, 0.8]} />{L('#eceff1')}</mesh>
      {/* Gibraltar Point lighthouse at the south-west corner */}
      <mesh position={[-150, 4, 292]}><cylinderGeometry args={[1, 1.5, 8, 8]} />{L('#d9cdb4')}</mesh>
      <mesh position={[-150, 8.6, 292]}><cylinderGeometry args={[1.3, 1.3, 1.4, 8]} />{L('#c62828')}</mesh>
      <primitive object={forest} />
      {huts.map(([x, z, i]) => <group key={'h' + i} position={[x, 0.2, z]}>
        <mesh position={[0, 1.4, 0]}><boxGeometry args={[4, 2.8, 4]} />{L(hutCols[i % hutCols.length])}</mesh>
        <mesh position={[0, 3.7, 0]} rotation={[0, Math.PI / 4, 0]}><coneGeometry args={[3.3, 1.8, 4]} />{L(roofCols[i % roofCols.length])}</mesh>
      </group>)}
    </Baked>
  );
}
/** 街区里的一样东西：跟着它所在的地方平移到地图拉开以后的位置（见 spread.ts） */
function Move({ at, children }: { at: [number, number]; children: ReactNode }) { const [dx, dz] = rigid(at[0], at[1]); return <group name={'ext:' + at.join(',')} userData={{ shift: [dx, dz] }} position={[dx, 0, dz]}><Baked>{children}</Baked></group>; } /* name：检查“有没有撞到别的东西”的时候按它找 */

/** Put something that was built around `from` at `at` instead (both before spread) */
function Place({ from, at, s = 1, children }: { from: [number, number]; at: [number, number]; s?: number; children: ReactNode }) {
  const [dx, dz] = rigid(at[0], at[1]);
  return <group name={'ext:' + at.join(',')} userData={{ shift: [dx, dz] }} position={[at[0] + dx, 0, at[1] + dz]} scale={s}><group position={[-from[0], 0, -from[1]]}><Baked>{children}</Baked></group></group>;
}

export default function LocalLife() {
  return (
    <group>
      <Place from={[100, 45]} at={[8, 92]} s={0.8}><Bull /></Place>
      <Place from={[-40, -196]} at={[-68, 33]} s={0.45}><Kites /></Place>
      <Move at={[-60, 216]}><Egrets /></Move>
      <Drones />
      {/* the Toronto Islands are part of the base map: they scale with the shoreline */}
      <group scale={MAP_K}>
        <TorontoIslands />
        {/* The east edge of Billy Bishop's apron. Keep landmark dimensions in city units. */}
        <group name="island-airport-flag" position={[-139, 0.4, 249]} scale={1 / MAP_K}>
          <CanadianFlagpole height={86} length={46} base={6} yaw={0.22} />
        </group>
      </group>
    </group>
  );
}

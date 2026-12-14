'use client';
// 安大略湖公路大桥（深港西部通道）。照着真桥的几个特征做：
//   · 桥在平面上是一条 S 形的曲线，不是直的；
//   · 大部分是贴着水面的矮引桥，一排排细桥墩；到两个通航孔那里桥面抬高，各立一座斜拉桥；
//   · 两座斜拉桥都是“独塔、单索面”：一根桥塔立在桥面正中间的分隔带上，拉索只有一排，像一把打开的扇子；
//   · 两座桥塔微微朝对方那边斜（水牛城路政署的说法：兩座橋塔輕微傾向對方），靠水牛城的那座高一些；
//   · 拉索两边不对称：通航孔那一侧长而疏，另一侧短而密。
// 长度和高度不按真实比例（真桥 5.5 公里，按比例画在地图上只是一根线），塔和通航孔放大了，为的是一眼认得出。
// 海上的船都不从桥下过：各走各的航道（见 Sea.tsx）。
import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { glowMat } from './night';
import Baked from './Baked';

/** 桥在大地图上的位置：起点（多伦多这头落地的地方）、朝向、长度，两座塔离起点多远 */
/* 朝向比真桥往东偏了不少（真桥大约是南偏东 31 度，这里 49 度）：大地图的镜头是固定的，差不多正好顺着真桥的方向看，
   单排的拉索会叠成一条线、贴在桥面上，像路上的划痕，看不出是斜拉桥。偏过来以后，拉索张开的那把“扇子”才露在水面上方 */
export const BRIDGE = { at: [-392, 176] as [number, number], rot: 0.85, len: 418, towerA: 150, towerB: 292 };
const LEN = BRIDGE.len, W = 13, AMP = 10;
const sm = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
/** 桥面中线上的一点。z 是沿着桥走了多远；x 左右摆成一个 S；y 是桥面的高度：两头落到地面，中间两个通航孔那一段抬高 */
export function bridgeAt(z: number): [number, number, number] {
  return [AMP * Math.sin((2 * Math.PI * z) / LEN), 1.4 + 3.8 * sm(0, 34, z) + 5.2 * (sm(110, 148, z) - sm(296, 334, z)) - 3.6 * sm(388, LEN, z), z];
}
/** 中线在 z 处往右手边的水平方向（单位向量的 x、z 分量） */
function sideAt(z: number): [number, number] { const tx = bridgeAt(z + 0.5)[0] - bridgeAt(z - 0.5)[0], l = Math.hypot(tx, 1); return [1 / l, -tx / l]; }
/** 中线上的点往旁边挪 u、往上挪 v */
function off(z: number, u: number, v: number): [number, number, number] { const [x, y] = bridgeAt(z), [nx, nz] = sideAt(z); return [x + nx * u, y + v, z + nz * u]; }

/** 把一个截面沿着桥拉成一长条。profile 是截面上的点（横向、竖向）；closed = 截面首尾相接 */
function sweep(profile: [number, number][], z0: number, z1: number, step: number, closed = true): THREE.BufferGeometry {
  const pos: number[] = [], uv: number[] = []; const st: number[] = [];
  for (let z = z0; z < z1 - 1e-6; z += step) st.push(z); st.push(z1);
  const ring = (z: number) => profile.map(([u, v]) => off(z, u, v));
  const n = profile.length, edges = closed ? n : n - 1; let prev = ring(st[0]);
  for (let i = 1; i < st.length; i++) {
    const cur = ring(st[i]);
    for (let k = 0; k < edges; k++) {
      const a = prev[k], b = prev[(k + 1) % n], c = cur[(k + 1) % n], d = cur[k];
      pos.push(...a, ...b, ...c, ...a, ...c, ...d);
      const u0 = k / edges, u1 = (k + 1) / edges, v0 = st[i - 1] / 8, v1 = st[i] / 8; uv.push(u0, v0, u1, v0, u1, v1, u0, v0, u1, v1, u0, v1);
    }
    prev = cur;
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.computeVertexNormals(); return g;
}
/** 路面：沥青、中间的分隔带、每个方向三条车道的虚线、两边的实线 */
function roadTex(): THREE.CanvasTexture {
  const c = document.createElement('canvas'); c.width = 256; c.height = 64; const g = c.getContext('2d')!;
  g.fillStyle = '#4b5059'; g.fillRect(0, 0, 256, 64);
  g.fillStyle = '#7d848e'; g.fillRect(103, 0, 50, 64); /* 分隔带：桥塔和拉索都落在这上面。颜色压暗一点，白色的塔和索才显得出来 */
  g.fillStyle = '#f4f6f8'; g.fillRect(3, 0, 3, 64); g.fillRect(250, 0, 3, 64); g.fillRect(100, 0, 3, 64); g.fillRect(153, 0, 3, 64);
  for (const x of [50, 203]) g.fillRect(x, 0, 3, 30); /* 每个方向两条道，中间一条虚线：一半画、一半空 */
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
/** 一批一样的东西（桥墩、拉索、灯杆）放进一个实例化网格，只画一次 */
type Item = { p: [number, number, number]; s: [number, number, number]; q?: THREE.Quaternion };
function instanced(geo: THREE.BufferGeometry, mat: THREE.Material, items: Item[]): THREE.InstancedMesh {
  const m = new THREE.InstancedMesh(geo, mat, items.length), d = new THREE.Object3D();
  items.forEach((it, i) => { d.position.set(...it.p); d.scale.set(...it.s); if (it.q) d.quaternion.copy(it.q); else d.quaternion.identity(); d.updateMatrix(); m.setMatrixAt(i, d.matrix); });
  m.instanceMatrix.needsUpdate = true; m.frustumCulled = false; return m;
}

/** 桥墩立在哪（离起点多远）。两座塔自己有塔墩；两个通航孔（150–200、242–292）中间不立墩 */
const PIERS = [34, 52, 70, 88, 106, 124, 200, 214, 228, 242, 309, 326, 343, 360, 377];
/** 两座塔：位置、桥面以上多高、往哪边斜（+1 朝水牛城，-1 朝多伦多）。通航孔在它斜过去的那一侧 */
const TOWERS: { z: number; h: number; dir: 1 | -1 }[] = [{ z: BRIDGE.towerA, h: 44, dir: 1 }, { z: BRIDGE.towerB, h: 50, dir: -1 }];
const LEAN = 0.2, CABLES = 12;
/** 桥塔上离塔脚 s 远的一点（塔是斜的） */
const onTower = (t: { z: number; dir: number }, s: number): [number, number, number] => { const [x, y, z] = bridgeAt(t.z); return [x, y + s * Math.cos(LEAN), z + t.dir * s * Math.sin(LEAN)]; };

/** 桥本身（不带地图上的位置）：原点在多伦多这头落地的地方，+z 朝水牛城 */
export function BayBridgeModel({ cars = true }: { cars?: boolean }) {
  const built = useMemo(() => {
    const white = new THREE.MeshLambertMaterial({ color: '#f4f6f8', side: THREE.DoubleSide }), concrete = new THREE.MeshLambertMaterial({ color: '#cfd4da', side: THREE.DoubleSide });
    const pierMat = new THREE.MeshLambertMaterial({ color: '#b9bfc7' }), cableMat = new THREE.MeshLambertMaterial({ color: '#fbfcfd' }), dark = new THREE.MeshLambertMaterial({ color: '#59616c' });
    const road = new THREE.MeshLambertMaterial({ map: roadTex(), side: THREE.DoubleSide });
    // 箱梁：上面平、两边斜着收到底，像一条扁扁的船底
    const girder = sweep([[-W / 2, 0], [W / 2, 0], [W / 2, -0.45], [W * 0.27, -1.7], [-W * 0.27, -1.7], [-W / 2, -0.45]], 0, LEN, 3);
    const top = sweep([[-W / 2 + 0.45, 0.05], [W / 2 - 0.45, 0.05]], 0, LEN, 3, false);
    const rail = (a: number, w: number, h: number) => sweep([[a, 0], [a + w, 0], [a + w, h], [a, h]], 0, LEN, 3);
    const rails = [rail(-W / 2, 0.4, 0.85), rail(W / 2 - 0.4, 0.4, 0.85)];
    const median = rail(-0.28, 0.56, 0.6);
    // 桥墩：上粗下细的圆柱，顶上一块盖梁托着箱梁，脚下一个承台
    const cyl = new THREE.CylinderGeometry(1, 0.72, 1, 14), box = new THREE.BoxGeometry(1, 1, 1), disc = new THREE.CylinderGeometry(1, 1, 1, 16);
    const cols: Item[] = [], caps: Item[] = [], feet: Item[] = [];
    for (const z of PIERS) {
      const [x, y] = bridgeAt(z), bot = y - 1.7, h = bot - 0.9 - 0.3;
      cols.push({ p: [x, 0.3 + h / 2, z] as [number, number, number], s: [1.5, h, 1.5] as [number, number, number] });
      caps.push({ p: [x, bot - 0.45, z] as [number, number, number], s: [W * 0.5, 0.9, 2.4] as [number, number, number] });
      feet.push({ p: [x, 0.5, z] as [number, number, number], s: [2.6, 1, 2.6] as [number, number, number] });
    }
    for (const t of TOWERS) { const [x] = bridgeAt(t.z); feet.push({ p: [x, 0.6, t.z], s: [4.6, 1.2, 6.2] }); }
    // 拉索：通航孔那一侧间距大，另一侧间距小；越远的索挂得越高
    const up = new THREE.Vector3(0, 1, 0), cables: Item[] = [];
    for (const t of TOWERS) for (const side of [1, -1]) for (let i = 0; i < CABLES; i++) {
      const main = side === t.dir, zd = t.z + side * (6 + i * (main ? 3.7 : 2.6));
      const a = new THREE.Vector3(...onTower(t, t.h * (0.4 + (0.56 * i) / (CABLES - 1)))), b = new THREE.Vector3(...off(zd, 0, 0.6));
      const d = b.clone().sub(a), len = d.length();
      cables.push({ p: a.clone().add(b).multiplyScalar(0.5).toArray() as [number, number, number], s: [0.5, len, 0.5] as [number, number, number], q: new THREE.Quaternion().setFromUnitVectors(up, d.normalize()) });
    }
    // 每把“扇子”再蒙一层很淡的白：离远了一根根索细得看不见，真桥远看也是一片淡淡的三角形
    const sail: number[] = [];
    for (const t of TOWERS) for (const side of [1, -1]) {
      const main = side === t.dir, gap = main ? 3.7 : 2.6;
      const a = onTower(t, t.h * 0.4), b = onTower(t, t.h * 0.96), c = off(t.z + side * (6 + (CABLES - 1) * gap), 0, 0.6), d = off(t.z + side * 6, 0, 0.6);
      sail.push(...a, ...b, ...c, ...a, ...c, ...d);
    }
    const sailGeo = new THREE.BufferGeometry(); sailGeo.setAttribute('position', new THREE.Float32BufferAttribute(sail, 3));
    const sailMat = new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.26, side: THREE.DoubleSide, depthWrite: false });
    // 路灯：两边各一排，灯头朝路中间伸
    const posts: Item[] = [], heads: Item[] = [], lights: Item[] = [];
    for (let z = 22; z <= LEN - 18; z += 12) for (const s of [-1, 1]) {
      const [nx, nz] = sideAt(z), q = new THREE.Quaternion().setFromAxisAngle(up, Math.atan2(nx, nz) - Math.PI / 2);
      posts.push({ p: off(z, s * (W / 2 - 0.2), 0.85 + 1.5), s: [0.13, 3, 0.13] as [number, number, number] });
      heads.push({ p: off(z, s * (W / 2 - 0.75), 3.85), s: [1.25, 0.1, 0.26] as [number, number, number], q });
      lights.push({ p: off(z, s * (W / 2 - 1.1), 3.78), s: [0.5, 0.06, 0.2] as [number, number, number], q });
    }
    return {
      white, concrete, pierMat, road, girder, top, rails, median, dark, sailGeo, sailMat,
      cols: instanced(cyl, pierMat, cols), caps: instanced(box, pierMat, caps), feet: instanced(disc, dark, feet),
      cables: instanced(new THREE.CylinderGeometry(0.5, 0.5, 1, 5), cableMat, cables),
      posts: instanced(box, dark, posts), heads: instanced(box, dark, heads), lights: instanced(box, glowMat('#ffe7b0', 1, false), lights),
      beacon: glowMat('#ff5a4a', 1, false),
    };
  }, []);
  // 桥上的车：每个方向两条道，各走各的，不会追尾也不会迎面撞上
  const carRef = useRef<THREE.InstancedMesh>(null!);
  const carList = useMemo(() => Array.from({ length: 12 }, (_, i) => ({ dir: i % 2 ? 1 : -1, lane: (i % 4 < 2 ? 2.1 : 5.1) * (i % 2 ? 1 : -1), /* 两条道隔开三米：以前只隔 2.4，和车一样宽，并排的时候车身会蹭到一起 */ sp: 9 + (i % 4 < 2 ? 3 : 0) + (i % 4) * 0.6, off: Math.floor(i / 4) * ((LEN - 30) / 3) + (i % 4) * 31, /* 同一条道上的三辆车一样快、隔得一样远：以前快慢不一，快的会从慢的身上穿过去 */ c: ['#eceff1', '#37474f', '#c62828', '#1565c0', '#f9a825', '#2e7d32'][i % 6] })), []);
  const tmp = useMemo(() => ({ d: new THREE.Object3D(), col: new THREE.Color() }), []);
  useFrame((st) => {
    const m = carRef.current; if (!m) return; const span = LEN - 30, t = st.clock.elapsedTime;
    carList.forEach((c, i) => {
      const u = (c.off + t * c.sp) % span, z = 15 + (c.dir > 0 ? u : span - u), [nx, nz] = sideAt(z);
      tmp.d.position.set(...off(z, c.lane, 0.55)); tmp.d.rotation.set(0, Math.atan2(-nx, -nz) + (c.dir > 0 ? 0 : Math.PI), 0); tmp.d.updateMatrix(); m.setMatrixAt(i, tmp.d.matrix);
      if (!m.userData.tinted) m.setColorAt(i, tmp.col.set(c.c));
    });
    m.userData.tinted = true; m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true;
  });
  /* 桥身挂上以后不动：箱梁、栏杆、塔、塔墩这些不透明的纯色零件按材质并成两块（Baked.tsx）。
     桥上跑的车是实例化的、塔顶的灯是夜里才亮的光、拉索那层白纱是半透明的，都不烤，照原样画 */
  return (
    <Baked>
      <mesh geometry={built.girder} material={built.concrete} />
      <mesh geometry={built.top} material={built.road} />
      {built.rails.map((g, i) => <mesh key={i} geometry={g} material={built.white} />)}
      <mesh geometry={built.median} material={built.dark} />
      <primitive object={built.cols} /><primitive object={built.caps} /><primitive object={built.feet} />
      <primitive object={built.cables} />
      <mesh geometry={built.sailGeo} material={built.sailMat} />
      <primitive object={built.posts} /><primitive object={built.heads} /><primitive object={built.lights} />
      {TOWERS.map((t) => {
        const [x, y] = bridgeAt(t.z);
        return (
          <group key={t.z}>
            {/* 塔墩：桥面以下的那一截，直上直下 */}
            <mesh position={[x, (y - 1.7 + 1.2) / 2, t.z]} material={built.pierMat}><boxGeometry args={[3.4, y - 1.7 - 1.2, 5.4]} /></mesh>
            <mesh position={[x, y + 0.5, t.z]} material={built.white}><boxGeometry args={[2.2, 1, 5.2]} /></mesh>
            {/* 塔身：桥面以上，往通航孔那边斜，越往上越细 */}
            <group position={[x, y, t.z]} rotation={[t.dir * LEAN, 0, 0]}>
              <group position={[0, t.h / 2, 0]} scale={[0.52, 1, 1]}><mesh rotation={[0, Math.PI / 4, 0]} material={built.white}><cylinderGeometry args={[1.7, 3.6, t.h, 4, 1]} /></mesh></group>
              <mesh position={[0, t.h + 0.5, 0]} material={built.white}><boxGeometry args={[1.2, 1, 1.9]} /></mesh>
              <mesh position={[0, t.h + 1.5, 0]} material={built.beacon}><sphereGeometry args={[0.55, 10, 8]} /></mesh>
            </group>
          </group>
        );
      })}
      {cars && <instancedMesh ref={carRef} args={[undefined, undefined, carList.length]} frustumCulled={false}><boxGeometry args={[3.4, 1, 1.6]} /><meshLambertMaterial color="#ffffff" /></instancedMesh>}
    </Baked>
  );
}

/** 大地图上的大桥 */
export default function BayBridge() {
  return <group position={[BRIDGE.at[0], 0, BRIDGE.at[1]]} rotation={[0, BRIDGE.rot, 0]}><BayBridgeModel /></group>;
}

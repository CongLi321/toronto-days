'use client';
// 地标场景的布景：把 spotScenery.ts 算出来的几何体画出来，加上那个“主角”（大地图上手工建模的那一座，搬过来放大）、
// 名字牌和属性牌。人走路、别的玩家、喊话这些都还是 Street.tsx 在管——地标场景就是一条“特别的街”。
import { useEffect, useMemo, type JSX } from 'react';
import * as THREE from 'three';
import { COST_TEXT, SPOTS, hoursText, type Spot } from './spots';
import { PLAZA, boardX, sceneryOf, type Prim, type Tower } from './spotScenery';
import { litMat, textTex } from './night';
import { BayWheel, ChunJian, CNTower, DiWang, GuoMao, KK100, PingAn, SEG, TencentSeafront, Universiade } from './Landmarks';
import { Bull } from './LocalLife';
import { BayBridgeModel, BRIDGE } from './BayBridge';

/** 大地图上的模型搬到街景里：at 是它在地图上的位置（要抵消掉），s 放大多少，back 是模型中心离广场北边多远 */
/* 高楼往后退一些：离得太近，一抬头只看得到裙楼 */
const HERO: Record<string, { C: () => JSX.Element; at: [number, number]; s: number; back: number; rot?: number; x?: number }> = {
  pingan: { C: PingAn, at: [-40, -50], s: 1, back: 46 }, diwang: { C: DiWang, at: [240, -60], s: 1.3, back: 32 }, kk: { C: KK100, at: [288, -78], s: 1.4, back: 34 },
  chunsun: { C: CNTower, at: [-20, 140], s: 1.3, back: 36 }, chunjian: { C: ChunJian, at: [-68, 148], s: 1.2, back: 34 }, tencent: { C: TencentSeafront, at: [-262, 164], s: 1.4, back: 32 },
  seg: { C: SEG, at: [24.4, -58.6], s: 1.5, back: 36 }, guomao: { C: GuoMao, at: [302, -22], s: 1.3, back: 36 }, wheel: { C: BayWheel, at: [-508, -25], s: 0.9, back: 16, rot: Math.PI / 2 },
  dayun: { C: Universiade, at: [378, -452], s: 1.3, back: 46 }, bull: { C: Bull, at: [100, 45], s: 0.46, back: 6.5, rot: 0.25, x: 16 },
};

const GEO = () => ({
  box: new THREE.BoxGeometry(1, 1, 1), cyl: new THREE.CylinderGeometry(1, 1, 1, 20), cone: new THREE.ConeGeometry(1, 1, 18), pyr: new THREE.ConeGeometry(1, 1, 4).rotateY(Math.PI / 4) /* 转正：底边和坐标轴对齐，这样宽和深可以各自缩放成长方形的屋顶 */,
  sph: new THREE.SphereGeometry(1, 16, 12), dome: new THREE.SphereGeometry(1, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2),
});
/** 同一种形状的几何体放进一个实例化网格，各自带颜色：整个场景的摆设只画六次 */
function Prims({ list }: { list: Prim[] }) {
  const meshes = useMemo(() => {
    const geo = GEO(), d = new THREE.Object3D(), col = new THREE.Color(); const out: THREE.InstancedMesh[] = [];
    for (const g of Object.keys(geo) as (keyof typeof geo)[]) {
      const items = list.filter((p) => p.g === g); if (!items.length) { geo[g].dispose(); continue; }
      const m = new THREE.InstancedMesh(geo[g], new THREE.MeshLambertMaterial({ color: '#ffffff' }), items.length);
      items.forEach((it, i) => { d.position.set(...it.p); d.rotation.set(...(it.r || [0, 0, 0])); d.scale.set(...it.s); d.updateMatrix(); m.setMatrixAt(i, d.matrix); m.setColorAt(i, col.set(it.c)); });
      m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true; m.frustumCulled = false; m.geometry.userData.own = true; out.push(m);
    }
    return out;
  }, [list]);
  return <>{meshes.map((m, i) => <primitive key={i} object={m} />)}</>;
}

/** 玻璃楼的窗格贴图（白天）和亮灯贴图（晚上） */
function winTexes(tone: string) {
  const c = document.createElement('canvas'); c.width = 64; c.height = 64; const g = c.getContext('2d')!;
  g.fillStyle = tone; g.fillRect(0, 0, 64, 64); g.fillStyle = 'rgba(255,255,255,.28)'; for (let y = 0; y < 64; y += 8) g.fillRect(0, y, 64, 1.4); g.fillStyle = 'rgba(20,40,60,.22)'; for (let x = 0; x < 64; x += 16) g.fillRect(x, 0, 1.4, 64);
  const lit = document.createElement('canvas'); lit.width = 64; lit.height = 64; const h = lit.getContext('2d')!; h.fillStyle = '#000'; h.fillRect(0, 0, 64, 64); h.fillStyle = '#ffd98a';
  for (let y = 2; y < 64; y += 8) for (let x = 2; x < 64; x += 16) if ((x * 7 + y * 13) % 11 < 6) h.fillRect(x, y, 12, 4.5);
  const a = new THREE.CanvasTexture(c), b = new THREE.CanvasTexture(lit); for (const t of [a, b]) { t.wrapS = t.wrapT = THREE.RepeatWrapping; } a.colorSpace = THREE.SRGBColorSpace; return [a, b] as const;
}
function Towers({ list }: { list: Tower[] }) {
  const mats = useMemo(() => list.map((t) => { const [a, b] = winTexes(t.tone); a.repeat.set(Math.max(1, Math.round(t.w / 8)), Math.max(1, Math.round(t.h / 16))); b.repeat.copy(a.repeat); return litMat(a, b, '#ffffff', 1); }), [list]);
  return <>{list.map((t, i) => <mesh key={i} position={[t.p[0], t.h / 2, t.p[1]]} material={mats[i]}><boxGeometry args={[t.w, t.h, t.d]} /></mesh>)}</>;
}

/** 属性牌：这个地标的几条事实、几点开门、花不花钱、最养什么 */
function factsTex(s: Spot): THREE.CanvasTexture {
  const W = 620, H = 380, c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d')!;
  const F = '"PingFang SC","Microsoft YaHei",sans-serif';
  g.fillStyle = '#fbfaf5'; g.fillRect(0, 0, W, H); g.fillStyle = '#2b2540'; g.fillRect(0, 0, W, 64);
  g.fillStyle = '#ffd23f'; g.font = `bold 34px ${F}`; g.textBaseline = 'middle'; g.fillText(s.name, 22, 34);
  const rows: [string, string][] = [...s.facts.slice(0, 4), ['Open', hoursText(s)], ['Cost', COST_TEXT[s.cost]], ['Best for', s.good]];
  const step = Math.min(46, (H - 80) / rows.length);
  rows.forEach(([k, v], i) => {
    const y = 64 + 12 + step * (i + 0.5);
    g.fillStyle = '#8a8598'; g.font = `600 19px ${F}`; g.fillText(k, 22, y); /* English labels are longer than the two or three Chinese characters this column was sized for */
    g.fillStyle = '#2b2540'; let size = 26; g.font = `bold ${size}px ${F}`; while (size > 13 && g.measureText(v).width > W - 196) { size -= 1; g.font = `bold ${size}px ${F}`; } g.fillText(v, 178, y);
  });
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}

/** 山顶：平台底下是一座往下铺开的山，远处很低的地方是城市 */
function SummitGround() {
  const city = useMemo(() => {
    let s = 5; const rnd = () => (s = (s * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff; const list: Prim[] = [];
    for (let i = 0; i < 150; i++) { const a = rnd() * Math.PI * 2, r = 250 + rnd() * 260, h = 12 + rnd() * rnd() * 70, w = 10 + rnd() * 10; list.push({ g: 'box', p: [Math.cos(a) * r, -118 + h / 2, Math.sin(a) * r], s: [w, h, w], c: ['#9fb4c2', '#b9c6cf', '#c9c2b4', '#8fa6b5'][i % 4] }); }
    return list;
  }, []);
  return (
    <group>
      <mesh position={[0, -60, 0]}><cylinderGeometry args={[Math.hypot(PLAZA.x, PLAZA.z) + 2, 300, 120, 28, 1, true]} /><meshLambertMaterial color="#4f9a55" side={THREE.DoubleSide} /></mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.012, 0]}><circleGeometry args={[Math.hypot(PLAZA.x, PLAZA.z) + 2, 28]} /><meshLambertMaterial color="#6aae62" /></mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -118, 0]}><circleGeometry args={[900, 40]} /><meshLambertMaterial color="#a9b8a6" /></mesh>
      <Prims list={city} />
    </group>
  );
}

/** 远处的亨伯湾拱桥：横在湖面上，两头各落在一小块地上（街景里从湖边看过去就是这个样子） */
export function FarBridge({ x, z, scale = 1 }: { x: number; z: number; scale?: number }) {
  const len = BRIDGE.len * scale;
  return (
    <group>
      <group position={[x, 0, z]} rotation={[0, Math.PI / 2, 0]} scale={scale}><BayBridgeModel /></group>
      {[x - 4, x + len + 4].map((ex) => <mesh key={ex} position={[ex, 0.4, z]}><cylinderGeometry args={[30 * scale, 34 * scale, 0.8, 24]} /><meshLambertMaterial color="#7fb56c" /></mesh>)}
    </group>
  );
}

export default function SpotScene({ id }: { id: string }) {
  const s = SPOTS[id]; const sc = useMemo(() => sceneryOf(s), [s]);
  const nameTex = useMemo(() => textTex('#2b2540', s.name, '#ffd23f', 512, 96), [s]), facts = useMemo(() => factsTex(s), [s]);
  const signTex = useMemo(() => sc.signs.map((g) => textTex(g.bg, g.text, g.fg, 512, Math.max(64, Math.round((512 * g.h) / g.w)))), [sc]);
  useEffect(() => () => { nameTex.dispose(); facts.dispose(); signTex.forEach((t) => t.dispose()); }, [nameTex, facts, signTex]);
  const grey = useMemo(() => new THREE.MeshLambertMaterial({ color: '#59626e' }), []), stone = useMemo(() => new THREE.MeshLambertMaterial({ color: '#b9b3a8' }), []);
  const hero = s.look.hero ? HERO[s.look.hero] : null, N = -PLAZA.z, at = boardX(s);
  return (
    <group>
      {/* 地面：广场北边一片铺装通到地标脚下；公园是草地；山顶另算 */}
      {sc.ground === 'summit' ? <SummitGround /> : (
        <>
          <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.012, N - 60]}><planeGeometry args={[260, 120]} /><meshLambertMaterial color={sc.ground === 'grass' ? '#7cb86a' : '#cbc6bc'} /></mesh>
          {sc.ground !== 'shore' && <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.012, PLAZA.z + 40]}><planeGeometry args={[260, 80]} /><meshLambertMaterial color="#7cb86a" /></mesh>}
          {[-1, 1].map((k) => <mesh key={k} rotation={[-Math.PI / 2, 0, 0]} position={[k * (PLAZA.x + 43), 0.012, 0]}><planeGeometry args={[86, PLAZA.z * 2]} /><meshLambertMaterial color="#7cb86a" /></mesh>)}
        </>
      )}
      {/* 山顶平台的栏杆：南边和东西两头 */}
      {sc.ground === 'summit' && (
        <group>
          <mesh position={[0, 1.05, PLAZA.z + 0.9]} material={grey}><boxGeometry args={[PLAZA.x * 2 + 2, 0.12, 0.12]} /></mesh>
          {Array.from({ length: 31 }, (_, i) => <mesh key={i} position={[-PLAZA.x - 1 + i * ((PLAZA.x * 2 + 2) / 30), 0.55, PLAZA.z + 0.9]} material={grey}><boxGeometry args={[0.12, 1.1, 0.12]} /></mesh>)}
          {[-1, 1].map((k) => <mesh key={k} position={[k * (PLAZA.x + 1), 1.05, 0]} material={grey}><boxGeometry args={[0.12, 0.12, PLAZA.z * 2 + 1.8]} /></mesh>)}
        </group>
      )}
      <Prims list={sc.prims} />
      <Towers list={sc.towers} />
      {sc.signs.map((g, i) => <mesh key={i} position={g.p} rotation={[0, g.ry || 0, 0]}><planeGeometry args={[g.w, g.h]} /><meshBasicMaterial map={signTex[i]} /></mesh>)}
      {/* 名字牌和属性牌：立在广场北边的边线外面 */}
      <group position={[at.name, 0, N - 1.3]}>
        <mesh position={[0, 0.35, 0]} material={stone}><boxGeometry args={[10.4, 0.7, 1.1]} /></mesh>
        <mesh position={[0, 1.65, 0]} material={stone}><boxGeometry args={[10, 1.9, 0.36]} /></mesh>
        <mesh position={[0, 1.65, 0.19]}><planeGeometry args={[9.5, 1.6]} /><meshBasicMaterial map={nameTex} /></mesh>
      </group>
      <group position={[at.facts, 0, N - 1.4]}>
        {[-2.6, 2.6].map((x) => <mesh key={x} position={[x, 0.6, 0]} material={grey}><boxGeometry args={[0.16, 1.2, 0.16]} /></mesh>)}
        <mesh position={[0, 2.95, 0]} material={grey}><boxGeometry args={[6.3, 3.9, 0.16]} /></mesh>
        <mesh position={[0, 2.95, 0.09]}><planeGeometry args={[6.1, 3.74]} /><meshBasicMaterial map={facts} /></mesh>
      </group>
      {hero && <group position={[hero.x || 0, 0, N - hero.back]} rotation={[0, hero.rot || 0, 0]} scale={hero.s}><group position={[-hero.at[0], -1, -hero.at[1]]}><hero.C /></group></group>}
      {s.look.hero === 'bridge' && <FarBridge x={-200} z={PLAZA.z + 67} />}
    </group>
  );
}

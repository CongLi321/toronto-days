'use client';
// 大地图上的标志建筑：按真楼的轮廓单独建模（不是用通用的方盒子拼）。
// 位置都是最终的世界坐标；每一栋占的地方在 CityMap 的 ex 表里留了空，不跟别的楼穿插。
import { memo, useMemo, useRef, type ReactNode } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { parkedFleet, MAP_STANDS } from './pearsonApron';
import { SceneryParts } from './RoomBeyond';
import { litMat } from './night';
import { rigid } from './spread';
import { GONE } from './mapGone';
import { goFromMap } from './mapGo'; import Baked from './Baked';
import { WHEEL, cabinYZ, wheelGeos } from './wheelMesh';

/** 玻璃幕墙贴图：细的横竖分格线（一格一层楼），比“一个个小窗”的贴图更像写字楼 */
function curtainTex(base: string, line: string, glint: string): THREE.CanvasTexture {
  const c = document.createElement('canvas'); c.width = 64; c.height = 64; const g = c.getContext('2d')!;
  g.fillStyle = base; g.fillRect(0, 0, 64, 64);
  g.fillStyle = glint; for (let y = 0; y < 64; y += 8) for (let x = 0; x < 64; x += 16) if ((x * 7 + y * 13) % 5 < 2) g.fillRect(x + 1, y + 1, 14, 6);
  g.fillStyle = line; for (let y = 0; y < 64; y += 8) g.fillRect(0, y, 64, 1); for (let x = 0; x < 64; x += 16) g.fillRect(x, 0, 1.5, 64);
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; return t;
}
/** 夜里亮灯的楼层：整层整层地亮，和幕墙的分格对齐 */
function floorsLitTex(seed: number): THREE.CanvasTexture {
  const c = document.createElement('canvas'); c.width = 64; c.height = 64; const g = c.getContext('2d')!; g.fillStyle = '#000'; g.fillRect(0, 0, 64, 64);
  let s = seed; const rnd = () => (s = (s * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff;
  for (let y = 0; y < 64; y += 8) for (let x = 0; x < 64; x += 16) { if (rnd() < 0.35) continue; g.fillStyle = rnd() < 0.7 ? '#ffe2a0' : '#e6f3ff'; g.fillRect(x + 2, y + 2, 12, 4); }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; return t;
}
/** 机场屋面：白底上一片六边形天窗 */
function honeyTex(): THREE.CanvasTexture {
  const c = document.createElement('canvas'); c.width = 96; c.height = 96; const g = c.getContext('2d')!; g.fillStyle = '#f4f6f8'; g.fillRect(0, 0, 96, 96);
  g.fillStyle = '#9fc4d8';
  for (let r = 0; r < 6; r++) for (let q = 0; q < 6; q++) { const x = q * 16 + (r % 2 ? 8 : 0), y = r * 16 + 8; g.beginPath(); for (let i = 0; i < 6; i++) { const a = (Math.PI / 3) * i; g.lineTo(x + Math.cos(a) * 4.6, y + Math.sin(a) * 4.6); } g.closePath(); g.fill(); }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; return t;
}

const L = (c: string) => <meshLambertMaterial color={c} />;

function useMats() {
  return useMemo(() => {
    const blue = curtainTex('#7fb8d6', '#e9f4fa', '#a9d6ea'), green = curtainTex('#4f9f8c', '#d9efe8', '#79c2ae'), dark = curtainTex('#4f6f86', '#cfdde6', '#6f93aa');
    const skin = (tex: THREE.Texture, rx: number, ry: number, seed: number) => { const a = tex.clone(), b = floorsLitTex(seed); a.repeat.set(rx, ry); b.repeat.set(rx, ry); a.needsUpdate = true; return litMat(a, b, '#ffffff', 0.9); };
    const flat = (c: string) => new THREE.MeshLambertMaterial({ color: c });
    const honey = honeyTex();
    const roof = (rx: number, ry: number) => { const t = honey.clone(); t.repeat.set(rx, ry); t.needsUpdate = true; return new THREE.MeshLambertMaterial({ map: t }); };
    return { blue, green, dark, skin, flat, roof };
  }, []);
}

/** 方形截面、往上收分的一节塔身（四个面都贴幕墙） */
function Taper({ y, h, r0, r1, mat }: { y: number; h: number; r0: number; r1: number; mat: THREE.Material }) {
  return <mesh position={[0, y + h / 2, 0]} rotation={[0, Math.PI / 4, 0]} material={mat}><cylinderGeometry args={[r1 * Math.SQRT2, r0 * Math.SQRT2, h, 4, 1]} /></mesh>;
}

/** 第一加拿大广场：方塔缓缓往上收，四个角是白色的石材斜柱一路收到塔冠，塔冠是个尖锥，上面一根钢桅杆 */
export function PingAn() {
  const M = useMats();
  const body = useMemo(() => [M.skin(M.blue, 3, 13, 3), M.skin(M.blue, 3, 6, 5), M.skin(M.blue, 2, 3, 9)], [M]);
  const stone = useMemo(() => M.flat('#f3f5f7'), [M]), steel = useMemo(() => M.flat('#dfe5ea'), [M]);
  // 角柱：从底部的角一路斜着收到塔冠底下
  const piers = useMemo(() => [[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([sx, sz]) => {
    const a = new THREE.Vector3(sx * 12.2, 8, sz * 12.2), b = new THREE.Vector3(sx * 6.9, 168, sz * 6.9);
    const mid = a.clone().add(b).multiplyScalar(0.5), q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize());
    return { p: mid.toArray() as [number, number, number], q: [q.x, q.y, q.z, q.w] as [number, number, number, number], len: a.distanceTo(b) };
  }), []);
  return (
    <group position={[-40, 1, -50]}>
      <mesh position={[0, 4, 0]} material={stone}><boxGeometry args={[34, 8, 34]} /></mesh>
      <mesh position={[0, 8.4, 0]} material={steel}><boxGeometry args={[30, 0.8, 30]} /></mesh>
      <Taper y={8} h={102} r0={12} r1={10.4} mat={body[0]} />
      <Taper y={110} h={44} r0={10.4} r1={8} mat={body[1]} />
      <Taper y={154} h={16} r0={8} r1={6.6} mat={body[2]} />
      {[110, 154].map((y) => <mesh key={y} position={[0, y, 0]} material={stone}><boxGeometry args={[y === 110 ? 21.4 : 16.6, 1, y === 110 ? 21.4 : 16.6]} /></mesh>)}
      {piers.map((p, i) => <mesh key={i} position={p.p} quaternion={p.q} material={stone}><boxGeometry args={[2.6, p.len, 2.6]} /></mesh>)}
      {/* 塔冠：四棱锥，四条棱是白色的 */}
      <mesh position={[0, 181, 0]} rotation={[0, Math.PI / 4, 0]} material={body[2]}><cylinderGeometry args={[1.4, 6.6 * Math.SQRT2, 22, 4, 1]} /></mesh>
      <mesh position={[0, 181, 0]} rotation={[0, Math.PI / 4, 0]}><cylinderGeometry args={[1.5, 6.7 * Math.SQRT2, 22, 4, 1]} /><meshBasicMaterial color="#f3f5f7" wireframe /></mesh>
      <mesh position={[0, 208, 0]} material={steel}><cylinderGeometry args={[0.25, 1.1, 32, 8]} /></mesh>
    </group>
  );
}

/** 丰业广场：一片又扁又高的绿色玻璃板楼，两头各贴一根圆柱形的塔，塔顶各一根白色桅杆（双尖顶） */
export function DiWang() {
  const M = useMats();
  const slab = useMemo(() => M.skin(M.green, 4, 13, 11), [M]), tube = useMemo(() => M.skin(M.green, 6, 14, 17), [M]);
  const white = useMemo(() => M.flat('#f7faf9'), [M]), deep = useMemo(() => M.flat('#2f7f6c'), [M]);
  return (
    <group position={[240, 1, -60]}>
      <mesh position={[0, 3, 0]} material={M.flat('#d9d4c8')}><boxGeometry args={[30, 6, 13]} /></mesh>
      <mesh position={[0, 56, 0]} material={slab}><boxGeometry args={[18, 100, 7.4]} /></mesh>
      {[-1, 1].map((s) => (
        <group key={s} position={[s * 10.6, 0, 0]}>
          <mesh position={[0, 60, 0]} material={tube}><cylinderGeometry args={[4.6, 4.6, 108, 20]} /></mesh>
          <mesh position={[0, 115.2, 0]} material={deep}><cylinderGeometry args={[3.2, 4.6, 2.4, 20]} /></mesh>
          <mesh position={[0, 119, 0]} material={white}><cylinderGeometry args={[1.5, 3.2, 5.4, 16]} /></mesh>
          <mesh position={[0, 136, 0]} material={white}><cylinderGeometry args={[0.18, 0.55, 30, 8]} /></mesh>
        </group>
      ))}
      {/* 板楼顶上那一道斜切的屋顶 */}
      <mesh position={[0, 108.4, 0]} material={deep}><boxGeometry args={[12.4, 4.8, 7.6]} /></mesh>
      {[-6, -2, 2, 6].map((x) => <mesh key={x} position={[x, 56, 3.85]} material={white}><boxGeometry args={[0.35, 100, 0.3]} /></mesh>)}
      {[-6, -2, 2, 6].map((x) => <mesh key={'b' + x} position={[x, 56, -3.85]} material={white}><boxGeometry args={[0.35, 100, 0.3]} /></mesh>)}
    </group>
  );
}

/** 奥拉大厦：细高的板楼，顶部是一道圆拱，玻璃幕墙从拱顶像瀑布一样顺着两个大面垂下来 */
export function KK100() {
  const M = useMats();
  const geo = useMemo(() => {
    const s = new THREE.Shape(); s.moveTo(-7, 0); s.lineTo(-7, 118); s.absellipse(0, 118, 7, 16, Math.PI, 0, true); s.lineTo(7, 0); s.closePath();
    const g = new THREE.ExtrudeGeometry(s, { depth: 11.5, bevelEnabled: false, curveSegments: 18 }); g.translate(0, 0, -5.75); return g;
  }, []);
  const glass = useMemo(() => M.flat('#8cc3df'), [M]), rib = useMemo(() => M.flat('#eaf5fb'), [M]);
  const face = useMemo(() => M.skin(M.blue, 3, 15, 21), [M]);
  return (
    <group position={[288, 1, -78]}>
      <mesh position={[0, 3, 0]} material={M.flat('#d9d4c8')}><boxGeometry args={[22, 6, 18]} /></mesh>
      <mesh position={[0, 6, 0]} geometry={geo} material={glass} />
      {/* 两个大面贴幕墙分格 */}
      {[-1, 1].map((s) => <mesh key={s} position={[0, 65, s * 5.85]} rotation={[0, s > 0 ? 0 : Math.PI, 0]} material={face}><planeGeometry args={[13.6, 118]} /></mesh>)}
      {/* 顺着两个窄边一路拱过楼顶的白色肋条 */}
      {[-1, 1].map((s) => <mesh key={'r' + s} position={[s * 7.05, 65, 0]} material={rib}><boxGeometry args={[0.4, 118, 11.9]} /></mesh>)}
      <mesh position={[0, 124, 0]} rotation={[Math.PI / 2, 0, 0]} material={rib}><torusGeometry args={[7.05, 0.28, 6, 24, Math.PI]} /></mesh>
    </group>
  );
}

/** CN 塔：多伦多的记号。三条腿的混凝土塔身往上收，三百多米高的地方一个圆盘形的观景舱（上面是旋转餐厅，下面是白色的雷达罩），再往上一截细塔身和一根天线。
 *  真塔 553 米；地图上第一加拿大广场连桅杆 220 多，所以它做到 250 上下，全图最高 */
export function CNTower() {
  const M = useMats();
  const conc = useMemo(() => M.flat('#cfd2d2'), [M]), dark = useMemo(() => M.flat('#5f6a72'), [M]), white = useMemo(() => M.flat('#f4f6f7'), [M]), red = useMemo(() => M.flat('#e53935'), [M]);
  const glassBand = useMemo(() => M.flat('#3d5a73'), [M]);
  /* 三条腿：从塔脚往外撇，到观景舱底下收进塔身（塔身的截面是个 Y 字） */
  const legs = useMemo(() => [0, 1, 2].map((i) => { const a = (i * Math.PI * 2) / 3 + Math.PI / 6; return { a, x: Math.cos(a), z: Math.sin(a) }; }), []);
  return (
    <group position={[-20, 1, 140]}>
      <mesh position={[0, 0.6, 0]} material={M.flat('#d9d4c8')}><cylinderGeometry args={[14, 14, 1.2, 28]} /></mesh>
      {/* 塔身：六边形的芯，往上收 */}
      <mesh position={[0, 75, 0]} material={conc}><cylinderGeometry args={[2.4, 5.2, 150, 6]} /></mesh>
      {legs.map((l, i) => (
        <mesh key={i} position={[l.x * 3.6, 72, l.z * 3.6]} rotation={[0, -l.a, 0]} material={conc}>
          <boxGeometry args={[7.2, 144, 1.5]} />
        </mesh>
      ))}
      {legs.map((l, i) => <mesh key={'f' + i} position={[l.x * 8.6, 9, l.z * 8.6]} rotation={[0, -l.a, 0]} material={conc}><boxGeometry args={[6, 18, 1.9]} /></mesh>)}
      {/* 观景舱：白色的雷达罩（下）、一圈深色的玻璃（中）、旋转餐厅（上） */}
      <mesh position={[0, 150, 0]} material={white}><cylinderGeometry args={[8.6, 5.4, 5, 24]} /></mesh>
      <mesh position={[0, 154.6, 0]} material={glassBand}><cylinderGeometry args={[9, 9, 4.2, 24]} /></mesh>
      <mesh position={[0, 158.2, 0]} material={conc}><cylinderGeometry args={[7.4, 9, 3, 24]} /></mesh>
      <mesh position={[0, 160.4, 0]} material={red}><cylinderGeometry args={[7.5, 7.5, 0.5, 24]} /></mesh>
      {/* 上面那一截细塔身和“天空舱” */}
      <mesh position={[0, 178, 0]} material={conc}><cylinderGeometry args={[1.5, 2.6, 36, 8]} /></mesh>
      <mesh position={[0, 197, 0]} material={dark}><cylinderGeometry args={[2.6, 2.2, 3, 12]} /></mesh>
      {/* 天线：白的，一节红一节白，顶上一盏红灯 */}
      <mesh position={[0, 222, 0]} material={white}><cylinderGeometry args={[0.35, 1.1, 48, 8]} /></mesh>
      {[206, 222, 238].map((y) => <mesh key={y} position={[0, y, 0]} material={red}><cylinderGeometry args={[0.95 - (y - 206) * 0.014, 1.05 - (y - 206) * 0.014, 4, 8]} /></mesh>)}
      <mesh position={[0, 247, 0]}><sphereGeometry args={[0.9, 8, 6]} /><meshBasicMaterial color="#ff5252" /></mesh>
    </group>
  );
}

/** Rogers Centre (2026-11-28, owner: "it should be a big stadium where people watch the Blue Jays"; it used to be Shenzhen's lattice cocoon):
 *  a big round concrete drum with a ring of arches, a roof of white panels with the southern quarter slid back (it opens towards the lake),
 *  and through the opening the stands in Blue Jays blue, the green field and the infield diamond; light towers on the rim, the scoreboard at the north end */
export function ChunJian() {
  const M = useMats();
  const conc = useMemo(() => M.flat('#d9dcdf'), [M]), arch = useMemo(() => M.flat('#5f6a72'), [M]), roof = useMemo(() => M.flat('#f4f6f7'), [M]), seam = useMemo(() => M.flat('#9aa4ac'), [M]);
  const blue = useMemo(() => M.flat('#1d4f91'), [M]), blue2 = useMemo(() => M.flat('#2f6fbf'), [M]), grass = useMemo(() => M.flat('#3f9a4e'), [M]), dirt = useMemo(() => M.flat('#c98d5a'), [M]), white = useMemo(() => M.flat('#ffffff'), [M]), board = useMemo(() => M.flat('#14181d'), [M]);
  const R = 29, H = 11, OPEN = Math.PI / 2; /* the open quarter faces south (+z) */
  return (
    <group position={[-68, 1, 148]}>
      {/* the drum and its ring of dark arches */}
      <mesh position={[0, H / 2, 0]} material={conc}><cylinderGeometry args={[R, R + 1.2, H, 48, 1, true]} /></mesh>
      <mesh position={[0, H * 0.45, 0]} material={arch}><cylinderGeometry args={[R + 0.15, R + 0.75, H * 0.42, 48, 1, true]} /></mesh>
      <mesh position={[0, H + 0.2, 0]} material={conc}><torusGeometry args={[R - 0.3, 0.6, 6, 48]} /></mesh>
      {/* inside the bowl: the stands in two tiers, the field, the diamond */}
      <mesh position={[0, H * 0.55, 0]} material={blue}><cylinderGeometry args={[R - 0.6, R - 9, H * 0.9, 48, 1, true]} /></mesh>
      <mesh position={[0, H * 0.82, 0]} material={blue2}><cylinderGeometry args={[R - 0.6, R - 4, H * 0.3, 48, 1, true]} /></mesh>
      <mesh position={[0, 1.2, 0]} rotation={[-Math.PI / 2, 0, 0]} material={grass}><circleGeometry args={[R - 8.6, 40]} /></mesh>
      <mesh position={[0, 1.3, 6]} rotation={[-Math.PI / 2, 0, Math.PI / 4]} material={dirt}><planeGeometry args={[9.5, 9.5]} /></mesh>
      <mesh position={[0, 1.35, 6]} rotation={[-Math.PI / 2, 0, Math.PI / 4]} material={grass}><planeGeometry args={[6.6, 6.6]} /></mesh>
      {[[0, 1.5], [3.3, 6], [0, 10.5], [-3.3, 6]].map(([x, z], i) => <mesh key={i} position={[x, 1.42, z]} rotation={[-Math.PI / 2, 0, Math.PI / 4]} material={white}><planeGeometry args={[0.8, 0.8]} /></mesh>)}
      {/* the roof: three quarters of a low dome in white panels, the seams between them, the open quarter to the south */}
      {/* three panels, each a slice of the dome, with a thin grey gap between them (the rails the panels slide on) */}
      {[0, 1, 2].map((k) => { const span = (Math.PI * 2 - OPEN) / 3, a0 = Math.PI / 2 + OPEN / 2 + k * span; return (
        <group key={k}>
          <mesh position={[0, H, 0]} scale={[1, 0.42, 1]} material={roof}><sphereGeometry args={[R, 16, 12, a0 + 0.025, span - 0.05, 0, Math.PI / 2]} /></mesh>
          <mesh position={[0, H - 0.15, 0]} scale={[1, 0.42, 1]} material={seam}><sphereGeometry args={[R - 0.2, 4, 12, a0 - 0.03, 0.06, 0, Math.PI / 2]} /></mesh>
        </group>); })}
      {/* light towers on the rim, the scoreboard at the north end */}
      {[0.6, 2.2, 3.9, 5.5].map((a, i) => <mesh key={i} position={[Math.cos(a) * (R - 0.5), H + 3.4, Math.sin(a) * (R - 0.5)]} material={arch}><boxGeometry args={[1.6, 2.2, 0.6]} /></mesh>)}
      <mesh position={[0, H + 1.6, -(R - 9)]} material={board}><boxGeometry args={[11, 4.2, 0.7]} /></mesh>
      <mesh position={[0, H + 1.6, -(R - 9) + 0.38]} material={blue2}><planeGeometry args={[10, 3.4]} /></mesh>
    </group>
  );
}

/** 皮尔逊机场 T3：一条长长的指廊从主楼伸出去，中间横着一道十字指廊，像一条飞鱼；白色屋面上一片六边形天窗 */
function Airport() {
  const M = useMats();
  const roofLong = useMemo(() => M.roof(2, 12), [M]), roofHall = useMemo(() => M.roof(6, 4), [M]), roofCross = useMemo(() => M.roof(7, 2), [M]);
  const glass = useMemo(() => M.flat('#8fc1d9'), [M]), tarmac = useMemo(() => M.flat('#6f6c78'), [M]), apron = useMemo(() => M.flat('#b9b7c0'), [M]), white = useMemo(() => M.flat('#fafafa'), [M]);
  const fleet = useMemo(() => parkedFleet(MAP_STANDS), []);
  return (
    <group position={[-690, 1, -200]}>
      <mesh position={[4, 0.15, 0]} material={apron}><boxGeometry args={[96, 0.3, 196]} /></mesh>
      {/* 两条跑道，带中线和两头的斑马纹 */}
      {[42, -34].map((x) => (
        <group key={x} position={[x, 0.4, 0]}>
          <mesh material={tarmac}><boxGeometry args={[9, 0.3, 190]} /></mesh>
          {Array.from({ length: 11 }, (_, i) => <mesh key={i} position={[0, 0.2, -80 + i * 16]} material={white}><boxGeometry args={[0.6, 0.1, 8]} /></mesh>)}
          {[-91, 91].map((z) => [-3, -1, 1, 3].map((dx) => <mesh key={`${z}${dx}`} position={[dx, 0.2, z]} material={white}><boxGeometry args={[0.9, 0.1, 6]} /></mesh>))}
        </group>
      ))}
      {/* 主楼：南头一个宽大的拱顶 */}
      <mesh position={[4, 4, 72]} material={glass}><boxGeometry args={[50, 7, 30]} /></mesh>
      <mesh position={[4, 7, 72]} scale={[29, 7, 19]} material={roofHall}><sphereGeometry args={[1, 24, 10, 0, Math.PI * 2, 0, Math.PI / 2]} /></mesh>
      {/* 中央指廊：一路往北，越往头上越细 */}
      <mesh position={[4, 3, -8]} material={glass}><boxGeometry args={[11, 5, 134]} /></mesh>
      <mesh position={[4, 5.4, -8]} rotation={[Math.PI / 2, 0, 0]} scale={[1, 1, 0.55]} material={roofLong}><cylinderGeometry args={[7.4, 7.4, 136, 20, 1, false, Math.PI / 2, Math.PI]} /></mesh>
      <mesh position={[4, 5.4, -76]} scale={[7.4, 4.1, 9]} material={roofLong}><sphereGeometry args={[1, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2]} /></mesh>
      {/* 十字指廊 */}
      <mesh position={[4, 3, -22]} material={glass}><boxGeometry args={[58, 5, 10]} /></mesh>
      <mesh position={[4, 5.4, -22]} rotation={[0, 0, Math.PI / 2]} scale={[0.55, 1, 1]} material={roofCross}><cylinderGeometry args={[6.6, 6.6, 60, 20, 1, false, 0, Math.PI]} /></mesh>
      {/* 塔台 */}
      <mesh position={[-14, 13, 86]} material={white}><cylinderGeometry args={[1.4, 2, 26, 10]} /></mesh>
      <mesh position={[-14, 27.5, 86]} material={glass}><cylinderGeometry args={[4, 2.6, 3.4, 12]} /></mesh>
      <mesh position={[-14, 29.8, 86]} material={white}><cylinderGeometry args={[4.2, 4.2, 0.8, 12]} /></mesh>
      <group position={[0, 0.32, 0]}><SceneryParts name="pearson:map-stands" parts={fleet} /></group>
    </group>
  );
}

/** 腾讯湖滨大厦：一高一矮两栋塔楼，中间三道连廊把它们“握”在一起；连廊各有各的颜色 */
export function TencentSeafront() {
  const M = useMats();
  const a = useMemo(() => M.skin(M.dark, 2, 12, 41), [M]), b = useMemo(() => M.skin(M.dark, 2, 9, 43), [M]);
  const band = useMemo(() => M.flat('#e3edf3'), [M]);
  return (
    <group position={[-262, 1, 164]}>
      <mesh position={[0, 2, 0]} material={M.flat('#d9d4c8')}><boxGeometry args={[34, 4, 18]} /></mesh>
      <mesh position={[-9.5, 50, 0]} material={a}><boxGeometry args={[10, 92, 12.5]} /></mesh>
      <mesh position={[9.5, 39, 0]} material={b}><boxGeometry args={[10, 70, 12.5]} /></mesh>
      {[24, 50, 76].map((y) => <mesh key={y} position={[-9.5, y, 0]} material={band}><boxGeometry args={[10.3, 0.7, 12.8]} /></mesh>)}
      {[24, 50].map((y) => <mesh key={'b' + y} position={[9.5, y, 0]} material={band}><boxGeometry args={[10.3, 0.7, 12.8]} /></mesh>)}
      {/* 三道连廊：低的是大堂，中间是健身和食堂，高的是图书馆；每道都斜着搭过去 */}
      {([[12, 7, '#d98b3a', 0.0], [34, 6, '#4caf7a', 0.1], [58, 6, '#3f8fd6', -0.1]] as [number, number, string, number][]).map(([y, h, c, tilt], i) => (
        <group key={i} position={[0, y, 0]} rotation={[0, 0, tilt]}>
          <mesh material={M.flat(c)}><boxGeometry args={[11, h, 9.5]} /></mesh>
          <mesh position={[0, h / 2 + 0.25, 0]} material={band}><boxGeometry args={[11.4, 0.5, 9.9]} /></mesh>
          <mesh position={[0, -h / 2 - 0.25, 0]} material={band}><boxGeometry args={[11.4, 0.5, 9.9]} /></mesh>
        </group>
      ))}
      {/* 矮楼顶上的空中花园，高楼顶上的机房 */}
      <mesh position={[9.5, 74.6, 0]} material={M.flat('#6fbf73')}><boxGeometry args={[9, 1.2, 11.5]} /></mesh>
      <mesh position={[-9.5, 97.5, 0]} material={M.flat('#cfd8dc')}><boxGeometry args={[6, 3, 8]} /></mesh>
    </group>
  );
}

/** 锦绣中华：八角形的玻璃塔，顶上一个直升机坪，再往上两根一高一矮的天线 */
export function SEG() {
  const M = useMats();
  const body = useMemo(() => M.skin(M.blue, 8, 12, 51), [M]), top = useMemo(() => M.skin(M.blue, 8, 2, 53), [M]), steel = useMemo(() => M.flat('#e9eef2'), [M]);
  return (
    <group position={[24.4, 1, -58.6]}>
      <mesh position={[0, 4, 0]} material={M.flat('#d9d4c8')}><boxGeometry args={[15, 8, 15]} /></mesh>
      <mesh position={[0, 44, 0]} rotation={[0, Math.PI / 8, 0]} material={body}><cylinderGeometry args={[5.3, 5.3, 72, 8, 1]} /></mesh>
      {[26, 44, 62].map((y) => <mesh key={y} position={[0, y, 0]} rotation={[0, Math.PI / 8, 0]} material={steel}><cylinderGeometry args={[5.5, 5.5, 0.6, 8]} /></mesh>)}
      <mesh position={[0, 84, 0]} rotation={[0, Math.PI / 8, 0]} material={top}><cylinderGeometry args={[4.2, 5.3, 8, 8, 1]} /></mesh>
      <mesh position={[0, 88.4, 0]} material={steel}><cylinderGeometry args={[5.6, 5.6, 0.8, 20]} /></mesh>
      <mesh position={[0, 88.9, 0]}><cylinderGeometry args={[3.4, 3.4, 0.1, 20]} /><meshBasicMaterial color="#f2c230" /></mesh>
      <mesh position={[-1.6, 104, 0]} material={steel}><cylinderGeometry args={[0.16, 0.4, 30, 6]} /></mesh>
      <mesh position={[1.6, 100, 0]} material={steel}><cylinderGeometry args={[0.16, 0.4, 22, 6]} /></mesh>
    </group>
  );
}

/** 港堡酒店：“三天一层楼”的那一栋。方塔，四个面上一道道白色的竖线条，顶上一圈旋转餐厅 */
export function GuoMao() {
  const M = useMats();
  const wall = useMemo(() => {
    const c = document.createElement('canvas'); c.width = 64; c.height = 64; const g = c.getContext('2d')!; g.fillStyle = '#efe9dc'; g.fillRect(0, 0, 64, 64); g.fillStyle = '#55708a'; for (let y = 3; y < 64; y += 8) for (let x = 6; x < 64; x += 16) g.fillRect(x, y, 9, 4);
    const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.repeat.set(3, 9);
    const l = document.createElement('canvas'); l.width = 64; l.height = 64; const h = l.getContext('2d')!; h.fillStyle = '#000'; h.fillRect(0, 0, 64, 64); h.fillStyle = '#ffdc9a'; for (let y = 3; y < 64; y += 8) for (let x = 6; x < 64; x += 16) if ((x + y * 3) % 5 < 3) h.fillRect(x, y, 9, 4);
    const lt = new THREE.CanvasTexture(l); lt.wrapS = lt.wrapT = THREE.RepeatWrapping; lt.colorSpace = THREE.SRGBColorSpace; lt.repeat.set(3, 9); return litMat(t, lt, '#ffffff', 0.9);
  }, []);
  const white = useMemo(() => M.flat('#fbfaf6'), [M]), ring = useMemo(() => M.skin(M.dark, 12, 1, 61), [M]);
  return (
    <group position={[302, 1, -22]}>
      <mesh position={[0, 4, 0]} material={M.flat('#e2dccd')}><boxGeometry args={[30, 8, 26]} /></mesh>
      <mesh position={[0, 8.4, 0]} material={white}><boxGeometry args={[31, 0.8, 27]} /></mesh>
      <mesh position={[0, 41, 0]} material={wall}><boxGeometry args={[12.5, 66, 12.5]} /></mesh>
      {[-1, 1].map((sx) => [-1, 1].map((sz) => <mesh key={`${sx}${sz}`} position={[sx * 6.4, 41, sz * 6.4]} material={white}><boxGeometry args={[1.5, 66, 1.5]} /></mesh>))}
      {[-3.1, 0, 3.1].map((d) => [0, 1, 2, 3].map((f) => <mesh key={`${d}${f}`} position={[f % 2 ? (f === 1 ? 6.35 : -6.35) : d, 41, f % 2 ? d : (f === 0 ? 6.35 : -6.35)]} material={white}><boxGeometry args={[f % 2 ? 0.3 : 0.5, 66, f % 2 ? 0.5 : 0.3]} /></mesh>))}
      {/* 旋转餐厅：上下两片白色的檐，中间一圈玻璃 */}
      <mesh position={[0, 75, 0]} material={white}><cylinderGeometry args={[10.8, 9.2, 1.2, 28]} /></mesh>
      <mesh position={[0, 77.2, 0]} material={ring}><cylinderGeometry args={[10.2, 10.2, 3.2, 28, 1, true]} /></mesh>
      <mesh position={[0, 79.4, 0]} material={white}><cylinderGeometry args={[11.2, 10.8, 1.2, 28]} /></mesh>
      <mesh position={[0, 81.6, 0]} material={M.flat('#d9534a')}><cylinderGeometry args={[4.2, 4.2, 3.2, 18]} /></mesh>
      <mesh position={[0, 87, 0]} material={white}><cylinderGeometry args={[0.2, 0.4, 8, 6]} /></mesh>
    </group>
  );
}

/** 芬治总站：一片起伏的白色大屋盖罩着候车厅，两边伸出去的是站台雨棚和铁轨；有GO 火车进站出站 */
function NorthStation() {
  const M = useMats();
  const white = useMemo(() => M.flat('#f6f8fa'), [M]), glass = useMemo(() => M.skin(M.blue, 14, 1, 71), [M]), grey = useMemo(() => M.flat('#8f8c98'), [M]);
  const roof = useMemo(() => { // 屋盖的截面是一条波浪线，沿进深方向拉伸
    const s = new THREE.Shape(); const W = 58; s.moveTo(-W, 0);
    for (let i = 0; i <= 48; i++) { const x = -W + (2 * W * i) / 48; s.lineTo(x, 3.2 + Math.sin((i / 48) * Math.PI * 5) * 2.2 + Math.sin((i / 48) * Math.PI) * 4); }
    s.lineTo(W, 0); for (let i = 48; i >= 0; i--) { const x = -W + (2 * W * i) / 48; s.lineTo(x, 1.8 + Math.sin((i / 48) * Math.PI * 5) * 2.2 + Math.sin((i / 48) * Math.PI) * 4); }
    const g = new THREE.ExtrudeGeometry(s, { depth: 50, bevelEnabled: false }); g.translate(0, 0, -25); return g;
  }, []);
  const trains = useRef<(THREE.Group | null)[]>([]);
  useFrame((st) => {
    const t = st.clock.elapsedTime;
    trains.current.forEach((g, i) => {
      if (!g) return; const u = (t * 0.035 + i * 0.5) % 1; /* 进站、停一会儿、出站 */
      const e = u < 0.35 ? 1 - (1 - u / 0.35) * (1 - u / 0.35) : u < 0.6 ? 1 : 1 + ((u - 0.6) / 0.4) * ((u - 0.6) / 0.4);
      g.position.x = (i ? 1 : -1) * (150 - e * 150); g.visible = Math.abs(g.position.x) < 150;
    });
  });
  return (
    <group position={[40, 1, -290]}>
      <mesh position={[0, 0.2, 0]} material={M.flat('#cfcabd')}><boxGeometry args={[124, 0.4, 62]} /></mesh>
      <mesh position={[0, 5, 0]} material={glass}><boxGeometry args={[104, 9, 40]} /></mesh>
      <mesh position={[0, 9.4, 0]} geometry={roof} material={white} />
      {Array.from({ length: 9 }, (_, i) => [-1, 1].map((s) => <mesh key={`${i}${s}`} position={[-52 + i * 13, 5, s * 23]} material={white}><cylinderGeometry args={[0.5, 0.9, 10, 8]} /></mesh>))}
      {/* 两边的站台：雨棚、铁轨 */}
      {[-1, 1].map((s) => (
        <group key={s} position={[0, 0, s * 27.5]}>
          {[-1.6, 1.6].map((dz) => <mesh key={dz} position={[0, 0.5, dz]} material={grey}><boxGeometry args={[124, 0.3, 0.5]} /></mesh>)}
          <mesh position={[0, 6.4, 0]} material={white}><boxGeometry args={[112, 0.5, 6.4]} /></mesh>
          {Array.from({ length: 8 }, (_, i) => <mesh key={i} position={[-49 + i * 14, 3.4, 2.6 * -s]} material={white}><boxGeometry args={[0.5, 6, 0.5]} /></mesh>)}
        </group>
      ))}
      {/* 两列GO 火车：白车身、蓝腰线、尖车头 */}
      {[0, 1].map((i) => (
        <group key={i} ref={(el) => { trains.current[i] = el; }} position={[0, 2, (i ? 1 : -1) * 27.5]} userData={{ live: true }}>
          <mesh material={white}><boxGeometry args={[46, 2.6, 2.6]} /></mesh>
          <mesh position={[0, -0.2, 0]}><boxGeometry args={[46.1, 0.5, 2.7]} /><meshLambertMaterial color="#1565c0" /></mesh>
          {[-1, 1].map((s) => <mesh key={s} position={[s * 24.6, -0.2, 0]} rotation={[0, 0, (s * -Math.PI) / 2]} material={white}><coneGeometry args={[1.3, 3.4, 8]} /></mesh>)}
        </group>
      ))}
    </group>
  );
}

/** 摆 28 个轿厢：每个只挪到轮子转了 a 以后的位置、不转，所以一直是正的（原来是挂在轮子里、再各自反着转回来，结果一样） */
const CABIN_AT = new THREE.Matrix4();
function placeCabins(c: THREE.InstancedMesh | null, a: number) {
  if (!c) return;
  for (let i = 0; i < WHEEL.N; i++) { const [y, z] = cabinYZ(i, WHEEL.N, WHEEL.R + WHEEL.OUT, a); c.setMatrixAt(i, CABIN_AT.makeTranslation(0, y, z)); }
  c.instanceMatrix.needsUpdate = true;
}

/** CNE摩天轮：白色的大轮子慢慢转，轿厢一直保持水平；底下是 A 字形的支架。
 *  2026-11-27 改成三块（wheelMesh.ts）：不动的架子、跟着轮轴转的轮子、28 个轿厢一个实例化网格。原来 78 个零件一帧画 78 次，现在 3 次；尺寸、颜色照抄原来的，样子不变。
 *  轮轴那一层标 live：大地图的地标以后包上 <Baked> 烤成一块的时候，烤的人不碰这一层（它每帧都在动） */
export function BayWheel() {
  const G = wheelGeos(); const wheel = useRef<THREE.Mesh>(null); const pods = useRef<THREE.InstancedMesh | null>(null);
  const mat = useMemo(() => new THREE.MeshLambertMaterial({ vertexColors: true }), []); /* 颜色都在顶点上，三块共用一份材质 */
  useFrame((st) => { const a = st.clock.elapsedTime * WHEEL.SPEED; if (wheel.current) wheel.current.rotation.x = a; placeCabins(pods.current, a); });
  return (
    <group position={[-508, 1, -25]}>
      <mesh geometry={G.frame} material={mat} />
      <group position={[0, WHEEL.HUB, 0]} userData={{ live: true }}>
        <mesh ref={wheel} geometry={G.wheel} material={mat} />
        {/* 一挂上就先摆一遍（转角 0），省得第一帧之前 28 个轿厢叠在轮轴上 */}
        <instancedMesh ref={(c) => { pods.current = c; placeCabins(c, 0); }} args={[G.cabin, mat, WHEEL.N]} frustumCulled={false} />
      </group>
    </group>
  );
}

/** 老货轮（信贷港码头村）：一艘搁在岸上的白色邮轮。尖船头、三层甲板、红烟囱、两根桅杆 */
function MingHua() {
  const M = useMats();
  const hull = useMemo(() => {
    const s = new THREE.Shape(); s.moveTo(-8, -30); s.lineTo(8, -30); s.lineTo(8.4, 14); s.quadraticCurveTo(6, 28, 0, 36); s.quadraticCurveTo(-6, 28, -8.4, 14); s.closePath();
    const g = new THREE.ExtrudeGeometry(s, { depth: 8, bevelEnabled: false, curveSegments: 10 }); g.rotateX(-Math.PI / 2); return g;
  }, []);
  const white = useMemo(() => M.flat('#f8fafb'), [M]), navy = useMemo(() => M.flat('#1a3a5c'), [M]), win = useMemo(() => M.skin(M.dark, 10, 1, 81), [M]);
  return (
    <group position={[-470, 1, 172]} rotation={[0, Math.PI, 0]}>
      <mesh position={[0, 0.4, 0]} material={M.flat('#d9d4c8')}><boxGeometry args={[34, 0.8, 86]} /></mesh>
      <mesh position={[0, 0.8, 0]} scale={[1, 0.5, 1]} geometry={hull} material={navy} />
      <mesh position={[0, 4.8, 0]} scale={[1.01, 0.56, 1.005]} geometry={hull} material={white} />
      {([[13, 44, 10.6, -4], [10.6, 36, 13.2, -6], [8, 24, 15.8, -8]] as [number, number, number, number][]).map(([w, l, y, z], i) => (
        <group key={i} position={[0, y, z]}>
          <mesh material={white}><boxGeometry args={[w, 2.6, l]} /></mesh>
          <mesh position={[0, 0.1, 0]} material={win}><boxGeometry args={[w + 0.1, 1, l - 1.5]} /></mesh>
        </group>
      ))}
      <mesh position={[0, 20.8, -10]} rotation={[0.12, 0, 0]}><cylinderGeometry args={[2.3, 2.7, 7, 14]} /><meshLambertMaterial color="#c62828" /></mesh>
      <mesh position={[0, 24.4, -10.4]}><cylinderGeometry args={[2.35, 2.35, 0.8, 14]} /><meshLambertMaterial color="#212121" /></mesh>
      {[12, -24].map((z) => <mesh key={z} position={[0, 20, z]} material={white}><cylinderGeometry args={[0.15, 0.3, 14, 6]} /></mesh>)}
      {[-1, 1].map((s) => [-14, -4, 6].map((z) => <mesh key={`${s}${z}`} position={[s * 7, 11.8, z]} rotation={[Math.PI / 2, 0, 0]}><capsuleGeometry args={[0.7, 3.2, 4, 8]} /><meshLambertMaterial color="#ef6c00" /></mesh>))}
    </group>
  );
}

/** 港口区的岸桥：一排红色的大吊机站在码头边，长臂伸到湖面上，吊着集装箱 */
function YantianCranes() {
  const red = '#d32f2f';
  return (
    <group position={[478, 1, 152]}>
      {[-20, 0, 20].map((x, n) => (
        <group key={x} position={[x, 0, 0]}>
          {[-4.5, 4.5].map((dx) => [-5, 5].map((dz) => <mesh key={`${dx}${dz}`} position={[dx, 13, dz]}><boxGeometry args={[1.1, 26, 1.1]} />{L(red)}</mesh>))}
          {[-4.5, 4.5].map((dx) => <mesh key={'x' + dx} position={[dx, 13, 0]} rotation={[0.37, 0, 0]}><boxGeometry args={[0.5, 27.6, 0.5]} />{L(red)}</mesh>)}
          {[8, 18].map((y) => <mesh key={y} position={[0, y, 0]}><boxGeometry args={[10, 0.7, 10.6]} />{L(red)}</mesh>)}
          {/* 大梁：往陆地一侧短，往海一侧长 */}
          <mesh position={[0, 27, 6]}><boxGeometry args={[2.4, 1.8, 46]} />{L(red)}</mesh>
          <mesh position={[0, 33, -2]}><boxGeometry args={[1, 12, 1]} />{L(red)}</mesh>
          <mesh position={[0, 33.6, 12]} rotation={[-1.2, 0, 0]}><boxGeometry args={[0.35, 30, 0.35]} />{L('#b71c1c')}</mesh>
          <mesh position={[0, 33.6, -10]} rotation={[1.0, 0, 0]}><boxGeometry args={[0.35, 18, 0.35]} />{L('#b71c1c')}</mesh>
          <mesh position={[0, 24.8, 16]}><boxGeometry args={[3, 2.2, 3.4]} />{L('#eceff1')}</mesh>
          <mesh position={[0, 17, 16]}><boxGeometry args={[0.15, 13, 0.15]} />{L('#37474f')}</mesh>
          <mesh position={[0, 10, 16]}><boxGeometry args={[2.6, 2.4, 6]} />{L(['#1565c0', '#ef6c00', '#2e7d32'][n])}</mesh>
        </group>
      ))}
    </group>
  );
}

/** 泛美中心：三块“水晶石”——体育场、体育馆、游泳馆。多面体，棱线是白的 */
export function Universiade() {
  const geo = useMemo(() => new THREE.IcosahedronGeometry(1, 1), []);
  return (
    <group position={[378, 1, -452]}>
      {([[-13.5, -9, 15.5, 7.4, 12.5, 0.3], [13.5, -4.5, 12, 6.2, 9.6, 1.1], [0, 15, 10, 5.4, 8, 2.0]] as [number, number, number, number, number, number][]).map(([x, z, sx, sy, sz, r], i) => (
        <group key={i} position={[x, sy * 0.72, z]} rotation={[0, r, 0]} scale={[sx, sy, sz]}>
          <mesh geometry={geo}><meshLambertMaterial color="#bfe6f5" flatShading /></mesh>
          <mesh geometry={geo} scale={1.012}><meshBasicMaterial color="#ffffff" wireframe /></mesh>
        </group>
      ))}
    </group>
  );
}

/** 街区里的一座地标：大小不变，跟着它自己的位置平移到地图拉开以后的地方（见 spread.ts） */
export function Move({ at, children }: { at: [number, number]; children: ReactNode }) { const [dx, dz] = rigid(at[0], at[1]); return <group name={'ext:' + at.join(',')} userData={{ shift: [dx, dz] }} position={[dx, 0, dz]}><Baked>{children}</Baked></group>; } /* name：检查“有没有撞到别的东西”的时候按它找 */

/** Put a model that was built around `from` at `at` instead (both before spread); it follows the block under `at` when the map is spread out. s = scale, rot = turn about the vertical */
function Place({ from, at, s = 1, rot = 0, children }: { from: [number, number]; at: [number, number]; s?: number; rot?: number; children: ReactNode }) {
  const [dx, dz] = rigid(at[0], at[1]);
  return <group name={'ext:' + at.join(',')} userData={{ shift: [dx, dz] }} position={[at[0] + dx, 0, at[1] + dz]} rotation={[0, rot, 0]} scale={s}><group position={[-from[0], 0, -from[1]]}><Baked>{children}</Baked></group></group>;
}

function Landmarks() {
  return (
    <group>
      {/* Bay St: First Canadian Place and Bay Adelaide Centre */}
      <Place from={[-40, -50]} at={[-86, 86]} s={0.55}><PingAn /></Place>
      <Place from={[-262, 164]} at={[-62, 86]} s={0.45}><TencentSeafront /></Place>
      {/* the waterfront: CN Tower, Rogers Centre, Harbour Castle, the CNE wheel, the old freighter at Port Credit, the ship cranes in the Port Lands */}
      <Place from={[-20, 140]} at={[-60, 142]}><CNTower /></Place>
      <Place from={[-68, 148]} at={[-100, 146]} s={0.7}><ChunJian /></Place>
      <Place from={[302, -22]} at={[66, 146]} s={0.6}><GuoMao /></Place>
      <Place from={[-508, -25]} at={[-194, 146]} s={0.5} rot={Math.PI / 2}><BayWheel /></Place>
      <Place from={[-470, 172]} at={[-590, 170]}><MingHua /></Place>
      <Place from={[478, 152]} at={[240, 196]}><YantianCranes /></Place>
      {/* Pearson: click the terminal to go there (straight into Departures if you are already at the airport) */}
      <Place from={[-690, -200]} at={[-560, -240]}><group onClick={(e) => { if (e.delta > 6) return; e.stopPropagation(); goFromMap('airport', 'Pearson Airport', 'checkin'); }}><Airport /></group></Place>
      {/* Finch Station in North York */}
      <Place from={[40, -290]} at={[40, -255]}><NorthStation /></Place>
    </group>
  );
}
export default memo(Landmarks); /* 大地图一挂上就会重画一次（MapControls 登记成默认镜头控制、拉近拉远、名字开关）。地标没有参数，用 memo 挡住：不挡的话机场里现定义的 Jet 每次都被拆了重建，十几处 material={M.flat(...)} 每次换一个新材质，烤好的地标会被自查整座退回去（见 Baked.tsx） */

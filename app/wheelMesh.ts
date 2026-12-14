// CNE摩天轮的三块几何体（2026-11-27，spec-map2 三·3.3）。原来 Landmarks.tsx 的 BayWheel 是 78 个零件、一帧画 78 次：
// 底座、四条腿、轮轴、两圈轮圈、14 根辐条、28 个轿厢各两块。轿厢每个都单独反着转（一直保持水平），所以整座烤不成一块，只好改写成三块：
// 不动的架子一块、跟着轮轴转的轮子一块、28 个轿厢一个实例化网格（每帧按角度摆位置、不转）。一帧 3 次，地标广场那一座跟着一起降。
// 每个零件的尺寸、位置、转角、颜色都照抄原来那一段，颜色写进顶点（线性值，和材质的 color 一样），所以样子不变。
// 几何体在模块里只建一份，下次进地图、进地标广场还用：不标 userData.own，切场景时 SceneRoot 不释放它（和 gearMesh.ts 一个道理）。
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

/** 轿厢数、轮圈半径、轮轴离底座多高、轿厢中心比轮圈再往外多少、每秒转多少弧度：都和原来的 BayWheel 一样 */
export const WHEEL = { N: 28, R: 30, HUB: 36, OUT: 2.2, SPEED: 0.05 } as const;
export type WheelGeos = { frame: THREE.BufferGeometry; wheel: THREE.BufferGeometry; cabin: THREE.BufferGeometry };

/** 原来四种材质的颜色 */
const BASE = '#d9d4c8', STEEL = '#cfd8dc', WHITE = '#f7f9fb', GLASS = '#7fb8d6';
type V3 = [number, number, number];

/** 一个零件：按 three 默认的 XYZ 欧拉角转好、挪到位置上，整块涂上一个颜色。去掉 uv：没有贴图，几种几何体的属性也就对得齐，合得起来 */
function part(g: THREE.BufferGeometry, color: string, pos: V3 = [0, 0, 0], rot: V3 = [0, 0, 0]): THREE.BufferGeometry {
  const m = new THREE.Matrix4().compose(new THREE.Vector3(...pos), new THREE.Quaternion().setFromEuler(new THREE.Euler(...rot)), new THREE.Vector3(1, 1, 1));
  g.applyMatrix4(m); g.deleteAttribute('uv');
  const c = new THREE.Color(color), n = g.getAttribute('position').count, col = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b; }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return g;
}

/** 把几个零件合成一块；合完零件本身就没用了，释放掉 */
function join(parts: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const g = mergeGeometries(parts, false); parts.forEach((p) => p.dispose());
  if (!g) throw new Error('The Ferris wheel parts don\'t fit together');
  g.computeBoundingSphere(); return g;
}

/** 架子（底座、四条腿、轮轴）：原点在原来那个 <group position={[-508, 1, -25]}> 的原点，也就是底座底面的中心 */
function frameParts(): THREE.BufferGeometry[] {
  const out = [part(new THREE.BoxGeometry(16, 1.2, 46), BASE, [0, 0.6, 0])];
  /* 支架：两边各一对 A 字腿，顶在轮轴上 */
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) out.push(part(new THREE.CylinderGeometry(0.7, 1, 41, 8), STEEL, [sx * 4, 18.5, sz * 9], [sz * -0.47, 0, sx * -0.1]));
  out.push(part(new THREE.CylinderGeometry(2.2, 2.2, 9, 16), STEEL, [0, WHEEL.HUB, 0], [0, 0, Math.PI / 2]));
  return out;
}
/** 轮子（两圈轮圈、14 根辐条）：原点在轮轴上，绕 x 轴转 */
function wheelParts(): THREE.BufferGeometry[] {
  const R = WHEEL.R;
  const out = [part(new THREE.TorusGeometry(R, 0.9, 8, 64), WHITE, [0, 0, 0], [0, Math.PI / 2, 0]), part(new THREE.TorusGeometry(R - 3.4, 0.45, 6, 64), WHITE, [0, 0, 0], [0, Math.PI / 2, 0])];
  for (let i = 0; i < 14; i++) out.push(part(new THREE.CylinderGeometry(0.16, 0.16, R * 2, 5), STEEL, [0, 0, 0], [(i / 14) * Math.PI, 0, 0]));
  return out;
}
/** 一个轿厢（白壳 + 一圈蓝玻璃）：原点在轿厢中心 */
function cabinParts(): THREE.BufferGeometry[] {
  return [part(new THREE.BoxGeometry(2.6, 2.4, 3.2), WHITE), part(new THREE.BoxGeometry(2.7, 1.2, 3.3), GLASS)];
}

let geos: WheelGeos | null = null;
/** 模块里存一份。frame 以底座中心为原点；wheel 以轮轴为原点；cabin 以轿厢中心为原点。都带 color */
export function wheelGeos(): WheelGeos {
  return (geos ??= { frame: join(frameParts()), wheel: join(wheelParts()), cabin: join(cabinParts()) });
}

/** 轮子转了 a 以后第 i 个轿厢中心在轮轴坐标里的 (y, z)：原来挂在轮子里的 (0, cos θ·r, sin θ·r) 绕 x 转 a，就是 (r·cos(θ + a), r·sin(θ + a)) */
export function cabinYZ(i: number, n: number, r: number, a: number): [number, number] {
  const t = (i / n) * Math.PI * 2 + a;
  return [r * Math.cos(t), r * Math.sin(t)];
}

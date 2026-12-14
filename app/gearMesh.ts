// 把 lookGear.ts 算出来的头上小块拼成一个网格，挂到人物的 Head 骨头上（2026-11-27）。Person.tsx 的一个 useEffect 调它，
// 所以建角色、街上、屋里、路上、头像，所有用到 Person 的地方都自动戴上，一处不用改。
// 为什么拼成一个：发型、眼镜、帽子加起来十几块，各画一次就是十几次；颜色写在顶点上、共用一份材质，一个人头上的小件只多画一次。没戴的人一次都不多画。
// 为什么挂在骨头上：人走路、坐下、低头，小件跟着头一起转（personModels.test.ts 把每个动作都摆过一遍）。
// 尺寸：小块按 0.4 倍的人写（和 Interior.tsx 的 HATS 同一套数），挂的时候缩放取 1 /（0.4 × 骨头相对人物根节点的放大倍数），量出来是 1/40。
// 这样 0.39 倍、0.42 倍的人，小件跟着一起缩放。不照抄 Interior.tsx 里「除以世界缩放」的写法，那样小件不跟人缩放。
// 释放：材质全局共用一份，标 userData.keep（切场景时 SceneRoot 不释放它）；网格按「长相 + 颜色」缓存，几个人长得一样就共用一份，按引用计数，最后一个人摘下时才释放。
// 网格不标 userData.own：标了的话切场景时 SceneRoot 会把还有别人在用的那份释放掉。
import * as THREE from 'three';
import { gearBits, type GearBit, type GearShape } from './lookGear';

/** 所有人头上的小件共用这一份材质：颜色都在顶点上，和 Person.tsx 的人物材质一样哑光 */
const GEAR_MAT = new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 0, roughness: 0.85 }); GEAR_MAT.userData.keep = true;

/* 单位形状（半径 1、高 1），按需建一次，之后只读它们的顶点。圆环的管子粗细各不相同，每次现建 */
const units = new Map<GearShape, THREE.BufferGeometry>();
function unitOf(b: GearBit): { geo: THREE.BufferGeometry; scale: [number, number, number]; temp: boolean } {
  if (b.shape === 'ring') return { geo: new THREE.TorusGeometry(b.size[0], b.size[2], 6, 20), scale: [1, b.size[1] / b.size[0], 1], temp: true };
  let g = units.get(b.shape);
  if (!g) {
    g = b.shape === 'box' ? new THREE.BoxGeometry(1, 1, 1) : b.shape === 'sph' ? new THREE.SphereGeometry(1, 14, 10) : new THREE.CylinderGeometry(1, 1, 1, 16);
    if (b.shape === 'cylx') g.rotateZ(Math.PI / 2); /* 横着的圆柱：轴从 y 转到 x，size 的第一个数就是长 */
    units.set(b.shape, g);
  }
  return { geo: g, scale: b.size, temp: false };
}

/** 颜色从哪来：发型小件跟发色，帽子跟上衣，其余是小块自己带的色值 */
export type GearColors = { hair: THREE.ColorRepresentation; shirt: THREE.ColorRepresentation };

/** 把一组小块拼成一个几何体：位置按大小缩放再平移，法线按缩放的反方向修正，颜色写进顶点 */
export function buildGear(bits: GearBit[], colors: GearColors): THREE.BufferGeometry {
  const parts = bits.map((b) => ({ b, ...unitOf(b) }));
  const total = parts.reduce((n, p) => n + p.geo.getAttribute('position').count, 0);
  const pos = new Float32Array(total * 3), nor = new Float32Array(total * 3), col = new Float32Array(total * 3), idx: number[] = [];
  const c = new THREE.Color(), n = new THREE.Vector3(); let at = 0;
  for (const { b, geo, scale, temp } of parts) {
    const P = geo.getAttribute('position'), N = geo.getAttribute('normal'), count = P.count;
    c.set(b.color === 'hair' ? colors.hair : b.color === 'shirt' ? colors.shirt : b.color);
    for (let i = 0; i < count; i++) {
      const k = (at + i) * 3;
      pos[k] = P.getX(i) * scale[0] + b.at[0]; pos[k + 1] = P.getY(i) * scale[1] + b.at[1]; pos[k + 2] = P.getZ(i) * scale[2] + b.at[2];
      n.set(N.getX(i) / scale[0], N.getY(i) / scale[1], N.getZ(i) / scale[2]).normalize(); nor[k] = n.x; nor[k + 1] = n.y; nor[k + 2] = n.z;
      col[k] = c.r; col[k + 1] = c.g; col[k + 2] = c.b;
    }
    if (geo.index) for (let i = 0; i < geo.index.count; i++) idx.push(geo.index.getX(i) + at); else for (let i = 0; i < count; i++) idx.push(at + i);
    at += count;
    if (temp) geo.dispose();
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(pos, 3)); out.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); out.setAttribute('color', new THREE.BufferAttribute(col, 3));
  out.setIndex(total > 65535 ? new THREE.BufferAttribute(new Uint32Array(idx), 1) : new THREE.BufferAttribute(new Uint16Array(idx), 1));
  out.computeBoundingSphere();
  return out;
}

/* 拼好的几何体按「长相 + 颜色」缓存，记着有几个人在用 */
const cache = new Map<string, { geo: THREE.BufferGeometry; users: number }>();
/** 现在缓存里有几份（测试和开发时核对有没有漏释放） */
export const gearCacheSize = () => cache.size;

/** 骨头相对人物根节点放大了几倍（只乘到根节点为止，根节点自己的缩放就是 Person 的 scale，要让小件跟着它） */
function boneScale(bone: THREE.Object3D, root: THREE.Object3D): number {
  let s = 1; for (let n: THREE.Object3D | null = bone; n && n !== root; n = n.parent) s *= n.scale.x;
  return s || 1;
}

/**
 * 给一个人戴上头上的小件。root 是 Person 克隆出来的那棵树，look 是形象整数，colors 是这个人的发色和上衣色。
 * 回一个摘掉用的函数（直接当 useEffect 的清理函数）。没有小件、找不到 Head 骨头时什么都不做。
 */
export function hangGear(root: THREE.Object3D, look: number, colors: GearColors): () => void {
  const bits = gearBits(look); if (!bits.length) return () => {};
  let bone: THREE.Object3D | null = null;
  root.traverse((o) => { if (!bone && (o as THREE.Bone).isBone && o.name === 'Head') bone = o; });
  if (!bone) return () => {};
  const head = bone as THREE.Object3D;
  const key = JSON.stringify(bits) + '|' + new THREE.Color(colors.hair).getHexString() + '|' + new THREE.Color(colors.shirt).getHexString();
  let hit = cache.get(key); if (!hit) { hit = { geo: buildGear(bits, colors), users: 0 }; cache.set(key, hit); }
  hit.users++;
  const mesh = new THREE.Mesh(hit.geo, GEAR_MAT); mesh.name = 'lookGear';
  mesh.scale.setScalar(1 / (0.4 * boneScale(head, root)));
  head.add(mesh);
  let done = false;
  return () => {
    if (done) return; done = true;
    head.remove(mesh);
    const h = cache.get(key); if (h && --h.users <= 0) { h.geo.dispose(); cache.delete(key); }
  };
}

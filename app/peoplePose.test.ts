// 大地图上站着的人（peoplePose.ts）：直接读 public/models/person.glb，不开浏览器（2026-11-27，spec-map2 MP2）。
// 为什么要查：路人从「一人一份带骨骼的模型」改成一个不带骨骼的实例化网格，主人看到的要和原来一模一样——
// 姿势拿 three 自己的 applyBoneTransform 逐点比（显卡画的就是这个公式），站的位置拿 Models.tsx 的 measure() 那种包围盒比，颜色拿材质比；
// 还要证明算的时候没动模型：useGLTF 缓存着这一份 scene，别处（Person.tsx、地图上的别的东西）还在用它。
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { placeMatrices, posedGeometry, standOffset } from './peoplePose';

const FILE = join(import.meta.dirname, '..', 'public', 'models', 'person.glb');
async function load() {
  const buf = readFileSync(FILE), ab = buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength);
  return new Promise<{ scene: THREE.Group }>((res, rej) => new GLTFLoader().parse(ab as ArrayBuffer, '', (g) => res(g), rej));
}
const meshesOf = (scene: THREE.Object3D) => { const out: THREE.SkinnedMesh[] = []; scene.traverse((o) => { if ((o as THREE.Mesh).isMesh) out.push(o as THREE.SkinnedMesh); }); return out; };

test('顶点数、索引数等于六块之和；有位置、法线、颜色，没有 NaN，法线长 1', async () => {
  const { scene } = await load(); const meshes = meshesOf(scene), g = posedGeometry(scene);
  assert.equal(meshes.length, 6, 'person.glb 是 6 块');
  assert.ok(meshes.every((m) => (m as THREE.SkinnedMesh).isSkinnedMesh), '6 块都带骨骼');
  const nv = meshes.reduce((s, m) => s + m.geometry.getAttribute('position').count, 0), ni = meshes.reduce((s, m) => s + m.geometry.index!.count, 0);
  assert.equal(g.getAttribute('position').count, nv); assert.equal(g.index!.count, ni);
  assert.equal(ni / 3, 1852, '每人 1852 个三角形（spec 里量的）');
  assert.ok(g.index!.array instanceof Uint16Array, '不到 65536 个顶点用 16 位索引');
  for (const a of ['position', 'normal', 'color']) assert.ok(g.getAttribute(a), '有 ' + a);
  assert.equal(g.getAttribute('skinIndex'), undefined); assert.equal(g.getAttribute('skinWeight'), undefined);
  const P = g.getAttribute('position'), N = g.getAttribute('normal'), C = g.getAttribute('color'); let worst = 0;
  for (let i = 0; i < P.count; i++) {
    for (const A of [P, N, C]) for (let k = 0; k < 3; k++) assert.ok(Number.isFinite(A.getComponent(i, k)), `第 ${i} 个顶点有 NaN`);
    worst = Math.max(worst, Math.abs(Math.hypot(N.getX(i), N.getY(i), N.getZ(i)) - 1));
  }
  assert.ok(worst <= 1e-4, `法线长度最多差 ${worst}`);
  for (let k = 0; k < g.index!.count; k++) assert.ok(g.index!.getX(k) < P.count);
});

test('姿势就是今天画出来的那个：每隔 97 个顶点抽一个，等于 applyBoneTransform 再换到模型根的坐标（差 ≤ 1e-4）', async () => {
  const { scene } = await load(); const g = posedGeometry(scene), P = g.getAttribute('position');
  const meshes = meshesOf(scene), inv = scene.matrixWorld.clone().invert(), v = new THREE.Vector3(), got = new THREE.Vector3();
  let base = 0, n = 0, worst = 0;
  for (const m of meshes) {
    const toRoot = new THREE.Matrix4().multiplyMatrices(inv, m.matrixWorld), MP = m.geometry.getAttribute('position');
    for (let i = (97 - (base % 97)) % 97; i < MP.count; i += 97) {
      v.fromBufferAttribute(MP, i); m.applyBoneTransform(i, v); v.applyMatrix4(toRoot);
      worst = Math.max(worst, got.fromBufferAttribute(P, base + i).distanceTo(v)); n++;
    }
    base += MP.count;
  }
  assert.ok(n >= 40, `只抽到 ${n} 个`);
  assert.ok(worst <= 1e-4, `最多差了 ${worst}`);
  /* 防白查：算出来的人是站着的、有人那么高（模型单位约 4.8 高），不是缩在原点的一团，也不是没摆姿势的原始顶点 */
  g.computeBoundingBox(); const b = g.boundingBox!;
  assert.ok(b.max.y - b.min.y > 4 && b.max.y - b.min.y < 6, `身高 ${b.max.y - b.min.y}`);
});

test('站的位置和今天一样：standOffset 等于 Box3.setFromObject(scene) 算出来的底面中心偏移（差 ≤ 1e-3）', async () => {
  const { scene } = await load(); const g = posedGeometry(scene), off = standOffset(g);
  scene.updateMatrixWorld(true); const box = new THREE.Box3().setFromObject(scene);
  const want = [-(box.min.x + box.max.x) / 2, -box.min.y, -(box.min.z + box.max.z) / 2];
  off.forEach((x, k) => assert.ok(Math.abs(x - want[k]) <= 1e-3, `第 ${k} 个分量 ${x}，应是 ${want[k]}`));
  assert.deepEqual(standOffset(new THREE.BufferGeometry()), [0, 0, 0], '空的几何体不挪');
});

test('颜色：Skin 那一块的顶点颜色等于 Skin 材质的颜色，Shirt 那一块等于 Shirt 的', async () => {
  const { scene } = await load(); const g = posedGeometry(scene), C = g.getAttribute('color'), meshes = meshesOf(scene);
  let base = 0; const seen: string[] = [];
  for (const m of meshes) {
    const mat = m.material as THREE.MeshStandardMaterial, n = m.geometry.getAttribute('position').count; seen.push(mat.name);
    if (mat.name === 'Skin' || mat.name === 'Shirt') for (let i = 0; i < n; i++) for (const [k, want] of [mat.color.r, mat.color.g, mat.color.b].entries()) assert.ok(Math.abs(C.getComponent(base + i, k) - want) < 1e-6, `${mat.name} 第 ${i} 个顶点的颜色不对`);
    base += n;
  }
  assert.ok(seen.includes('Skin') && seen.includes('Shirt'), '模型里有 Skin、Shirt 两种材质：' + seen.join(' '));
  /* 皮肤和上衣不是一个颜色：防止所有顶点都涂成同一个色 */
  const skin = (meshes.find((m) => (m.material as THREE.Material).name === 'Skin')!.material as THREE.MeshStandardMaterial).color, shirt = (meshes.find((m) => (m.material as THREE.Material).name === 'Shirt')!.material as THREE.MeshStandardMaterial).color;
  assert.ok(!skin.equals(shirt));
});

test('只读：算完以后骨头的位置、转角、缩放、世界矩阵和每块网格的材质、几何体都没变', async () => {
  const { scene } = await load();
  /* 刚读进来的场景还没算过 matrixWorld（全是单位矩阵）：先算一遍再记，不然 posedGeometry 自己的那次更新会被当成「改了」 */
  scene.updateMatrixWorld(true);
  const bones: THREE.Bone[] = []; scene.traverse((o) => { if ((o as THREE.Bone).isBone) bones.push(o as THREE.Bone); });
  assert.ok(bones.length > 20, `骨头 ${bones.length} 根`);
  const snap = () => bones.map((b) => [...b.matrixWorld.elements, ...b.position.toArray(), ...b.quaternion.toArray(), ...b.scale.toArray()]);
  const before = snap(), meshes = meshesOf(scene), mats = meshes.map((m) => m.material), geos = meshes.map((m) => m.geometry), colors = meshes.map((m) => (m.material as THREE.MeshStandardMaterial).color.getHex());
  const posBefore = meshes.map((m) => Array.from(m.geometry.getAttribute('position').array as Float32Array));
  posedGeometry(scene); posedGeometry(scene);
  assert.deepEqual(snap(), before);
  meshes.forEach((m, i) => { assert.equal(m.material, mats[i]); assert.equal(m.geometry, geos[i]); assert.equal((m.material as THREE.MeshStandardMaterial).color.getHex(), colors[i]); });
  meshes.forEach((m, i) => assert.deepEqual(Array.from(m.geometry.getAttribute('position').array as Float32Array), posBefore[i], '模型自己的顶点没被改'));
});

test('placeMatrices：和 InstancedGLB 一样摆，(10, 20, π/2)、off (1, 2, 3)、scale 1.5、y 1.6 和手算的一样', () => {
  const [m] = placeMatrices([[10, 20, Math.PI / 2]], [1, 2, 3], 1.5, 1.6);
  /* 手算：先挪 off → (1, 2, 3)，放大 1.5 → (1.5, 3, 4.5)，绕 y 转 90° → (4.5, 3, -1.5)，再挪到 (10, 1.6, 20) → (14.5, 4.6, 18.5)。列主序 */
  const want = [0, 0, -1.5, 0, 0, 1.5, 0, 0, 1.5, 0, 0, 0, 14.5, 4.6, 18.5, 1];
  m.elements.forEach((x, k) => assert.ok(Math.abs(x - want[k]) <= 1e-9, `第 ${k} 个元素 ${x}，应是 ${want[k]}`));
  assert.deepEqual(new THREE.Vector3(0, 0, 0).applyMatrix4(m).toArray().map((x) => +x.toFixed(9)), [14.5, 4.6, 18.5]);
  /* 和 InstancedGLB 的写法逐个比：place × off */
  const items: [number, number, number][] = [[-40, 5, 0.6], [228, 2, 1.4], [531, 137, 0.8]];
  const got = placeMatrices(items, [0.3, -0.2, 0.1], 1.5, 1.6);
  items.forEach(([x, z, ry], i) => {
    const ref = new THREE.Matrix4().compose(new THREE.Vector3(x, 1.6, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, ry, 0)), new THREE.Vector3(1.5, 1.5, 1.5)).multiply(new THREE.Matrix4().makeTranslation(0.3, -0.2, 0.1));
    got[i].elements.forEach((v, k) => assert.ok(Math.abs(v - ref.elements[k]) <= 1e-9));
  });
  assert.deepEqual(placeMatrices([], [0, 0, 0], 1, 0), []);
});

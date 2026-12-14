// 大地图上站着的人：把带骨骼的人物模型按「此刻」的姿势算成一个不带骨骼的几何体（2026-11-27，spec-map2 三·3.4）。
// 为什么：原来每个路人是一份带骨骼的模型、6 块，20 个看得见的人一帧画 120 次，手机上画不过来，省电模式干脆不画。
// 路人不放动画，站着的姿势就是 person.glb 里摆好的那个；按骨头此刻的位置把蒙皮算出来（和显卡画的是同一个公式），
// 6 块并成一个、各块材质的颜色写进顶点，23 个人用一个实例化网格一次画完（MapPeople.tsx）。姿势、颜色、站的位置都和原来一样。
// 只引 three：不碰 React 和浏览器，测试直接读模型文件核对。
import * as THREE from 'three';

/** 材质的颜色（材质是数组的取第一个）：常用的几种材质都有 color；没有的（不会出现在这批模型里）当白色。
 *  按 isColor 认、不用 instanceof：测试在 Node 里跑，读模型的 GLTFLoader 和测试文件可能各拿到一份 three，instanceof 会认错 */
function colorOf(m: THREE.Material | THREE.Material[]): THREE.Color {
  const mat = (Array.isArray(m) ? m[0] : m) as THREE.Material & { color?: THREE.Color };
  return mat && mat.color && mat.color.isColor ? mat.color : new THREE.Color(1, 1, 1);
}

/**
 * 模型现在摆着的姿势（按骨头此刻的位置算蒙皮），所有子网格并成一个，各块材质的 color 写进顶点；只读 scene，不改任何东西的位置、材质。
 * 每个顶点 M = toRoot × bindMatrixInverse × Σ wₖ (boneₖ.matrixWorld × boneInverseₖ) × bindMatrix，toRoot = scene.matrixWorld⁻¹ × 网格的 matrixWorld；
 * 位置乘 M，法线乘 M 的法线矩阵再归一（不用 computeVertexNormals：接缝处会出硬边）。普通网格只乘 toRoot。坐标是 scene 自己的坐标。
 */
export function posedGeometry(scene: THREE.Object3D): THREE.BufferGeometry {
  /* 先把每一层的 matrixWorld 算到最新：刚读进来的模型还没算过，骨头的世界矩阵全是单位矩阵，算出来的人会缩成一团 */
  scene.updateMatrixWorld(true);
  const meshes: THREE.Mesh[] = []; scene.traverse((o) => { if ((o as THREE.Mesh).isMesh) meshes.push(o as THREE.Mesh); });
  let total = 0; for (const m of meshes) total += m.geometry.getAttribute('position').count;
  const pos = new Float32Array(total * 3), nor = new Float32Array(total * 3), col = new Float32Array(total * 3), idx: number[] = [];
  const inv = scene.matrixWorld.clone().invert(), toRoot = new THREE.Matrix4(), M = new THREE.Matrix4(), S = new THREE.Matrix4(), nm = new THREE.Matrix3(), v = new THREE.Vector3(), n = new THREE.Vector3();
  let base = 0;
  for (const mesh of meshes) {
    const g = mesh.geometry, P = g.getAttribute('position'), N = g.getAttribute('normal'), c = colorOf(mesh.material);
    toRoot.multiplyMatrices(inv, mesh.matrixWorld);
    const sk = (mesh as THREE.SkinnedMesh).isSkinnedMesh ? (mesh as THREE.SkinnedMesh) : null, SI = sk ? g.getAttribute('skinIndex') : null, SW = sk ? g.getAttribute('skinWeight') : null;
    /* 每根骨头的「骨头世界矩阵 × 骨头逆矩阵」每块网格只算一次 */
    const bones = sk ? sk.skeleton.bones.map((b, k) => new THREE.Matrix4().multiplyMatrices(b.matrixWorld, sk.skeleton.boneInverses[k])) : [];
    for (let i = 0; i < P.count; i++) {
      if (sk && SI && SW) {
        const e = S.elements; e.fill(0);
        for (let k = 0; k < 4; k++) { const w = SW.getComponent(i, k); if (w === 0) continue; const b = bones[SI.getComponent(i, k)].elements; for (let q = 0; q < 16; q++) e[q] += w * b[q]; }
        /* 权重加起来不一定正好是 1：最后一行摆回 (0, 0, 0, 1)，结果就和 three 的 applyBoneTransform、显卡里只取 xyz 的算法一样，不会被 w 除一下 */
        e[3] = 0; e[7] = 0; e[11] = 0; e[15] = 1;
        M.multiplyMatrices(toRoot, sk.bindMatrixInverse).multiply(S).multiply(sk.bindMatrix);
      } else M.copy(toRoot);
      v.fromBufferAttribute(P, i).applyMatrix4(M); pos.set([v.x, v.y, v.z], (base + i) * 3);
      if (N) { nm.getNormalMatrix(M); n.fromBufferAttribute(N, i).applyMatrix3(nm).normalize(); } else n.set(0, 1, 0);
      nor.set([n.x, n.y, n.z], (base + i) * 3); col.set([c.r, c.g, c.b], (base + i) * 3);
    }
    if (g.index) { const I = g.index; for (let k = 0; k < I.count; k++) idx.push(base + I.getX(k)); } else for (let k = 0; k < P.count; k++) idx.push(base + k);
    base += P.count;
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(pos, 3)); out.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); out.setAttribute('color', new THREE.BufferAttribute(col, 3));
  out.setIndex(new THREE.BufferAttribute(total > 65535 ? new Uint32Array(idx) : new Uint16Array(idx), 1));
  out.computeBoundingBox(); out.computeBoundingSphere();
  return out;
}

/** 底面中心挪到原点要加的量：-(min.x+max.x)/2、-min.y、-(min.z+max.z)/2，和 Models.tsx 的 measure() 一样（取摆好姿势以后的包围盒） */
export function standOffset(g: THREE.BufferGeometry): [number, number, number] {
  if (!g.boundingBox) g.computeBoundingBox();
  const b = g.boundingBox!;
  if (b.isEmpty()) return [0, 0, 0];
  return [-(b.min.x + b.max.x) / 2, -b.min.y, -(b.min.z + b.max.z) / 2];
}

/** 每个人摆在哪：和 InstancedGLB 一样，compose((x, y, z), 绕 y 转 ry, 等比 scale) × 平移 off */
export function placeMatrices(items: readonly (readonly [number, number, number])[], off: readonly [number, number, number], scale: number, y: number): THREE.Matrix4[] {
  const o = new THREE.Matrix4().makeTranslation(off[0], off[1], off[2]), q = new THREE.Quaternion(), e = new THREE.Euler(), p = new THREE.Vector3(), s = new THREE.Vector3(scale, scale, scale);
  return items.map(([x, z, ry]) => { e.set(0, ry, 0); q.setFromEuler(e); return new THREE.Matrix4().compose(p.set(x, y, z), q, s).multiply(o); });
}

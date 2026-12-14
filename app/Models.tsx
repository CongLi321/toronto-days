'use client';
import { useEffect, useMemo } from 'react';
import { useGLTF, Clone } from '@react-three/drei';
import * as THREE from 'three';
import { clone as cloneSkinned } from 'three/examples/jsm/utils/SkeletonUtils.js';

type V3 = [number, number, number];
const info = new Map<string, { off: THREE.Vector3; skinned: boolean }>();

/**
 * 人物模型由六到十块带骨骼的网格拼成。克隆出来以后每一块都有自己的一副骨架，
 * 每副骨架要占一张“骨骼贴图”、每帧各算一遍——其实它们用的是同一组骨头。
 * 让所有网格共用第一副骨架：显存和每帧的计算都只剩原来的几分之一。返回值是这个人实际在用的骨架，卸载时要释放。
 */
export function shareSkeleton(root: THREE.Object3D): THREE.Skeleton[] {
  const used: THREE.Skeleton[] = [];
  root.traverse((n) => {
    const sm = n as THREE.SkinnedMesh; if (!sm.isSkinnedMesh) return;
    const same = used.find((k) => k.bones.length === sm.skeleton.bones.length && k.bones.every((b, i) => b === sm.skeleton.bones[i]));
    if (same) { if (sm.skeleton !== same) { sm.skeleton.dispose(); sm.bind(same, sm.bindMatrix); } } else used.push(sm.skeleton);
  });
  return used;
}

/**
 * 这批素材的材质带 0.4 的金属度。场景里没有环境贴图，金属反射的那部分是黑的，
 * 所以树、人、家具都会发暗。统一改成不反光的哑光材质。
 */
export function matte(root: THREE.Object3D) {
  root.traverse((n) => {
    const mesh = n as THREE.Mesh; if (!mesh.isMesh) return;
    for (const mat of Array.isArray(mesh.material) ? mesh.material : [mesh.material]) {
      const s = mat as THREE.MeshStandardMaterial; if (!s || !s.isMeshStandardMaterial) continue;
      s.userData.keep = true; // 模型文件自带的材质是缓存着反复用的，场景卸载时不释放
      s.metalness = 0; s.roughness = Math.max(s.roughness, 0.85);
      // 树的模型带一组全黑的顶点色，会把贴图乘成黑的：有贴图就不用顶点色
      if (s.map && s.vertexColors) { s.vertexColors = false; s.needsUpdate = true; }
      // 树叶是半透明混合，远近排序会出错：改成镂空（alpha 测试）。贴图本身偏暗、叶面朝向又乱，再把底色提亮一倍
      if (s.map && s.transparent) { s.transparent = false; s.alphaTest = 0.25; s.depthWrite = true; s.side = THREE.DoubleSide; s.color.setScalar(2.1);
        // 远看时多级贴图会把叶片边缘的透明度平均掉，叶子整片被镂空，只剩树枝：这张贴图不用多级贴图
        s.map.generateMipmaps = false; s.map.minFilter = THREE.LinearFilter; s.map.needsUpdate = true; s.needsUpdate = true;
        // 背光面只吃得到环境光，会黑成一团：用贴图本身做一点自发光当补光
        s.emissive = new THREE.Color('#ffffff'); s.emissiveMap = s.map; s.emissiveIntensity = 0.55;
      }
      // 树皮带一张法线贴图，模型没有切线，算出来的明暗是错的（整棵树发黑）：不用它
      if (s.normalMap) { s.normalMap = null; s.needsUpdate = true; }
    }
  });
}

/** 量一次模型：底面中心相对原点的偏移，以及是否带骨骼 */
function measure(url: string, scene: THREE.Object3D) {
  let m = info.get(url);
  if (!m) {
    scene.updateMatrixWorld(true); matte(scene);
    let skinned = false;
    scene.traverse((n) => { if ((n as THREE.SkinnedMesh).isSkinnedMesh) skinned = true; });
    const box = new THREE.Box3().setFromObject(scene);
    const off = box.isEmpty() ? new THREE.Vector3() : new THREE.Vector3(-(box.min.x + box.max.x) / 2, -box.min.y, -(box.min.z + box.max.z) / 2);
    m = { off, skinned }; info.set(url, m);
  }
  return m;
}

/**
 * 一个 GLB 实例，底面中心落在 position 上。
 * 普通模型用 <Clone> 复用几何体；带骨骼的（人）必须连骨架一起克隆，否则所有实例会共用一副骨架。
 */
/** 多伦多的士：蓝色车身（纯电动），车顶一盏灯 */
export const TAXI_TINT = { LightBlue: '#1e7fd6' };
/** tint：按材质名字换颜色（比如把小汽车的车身染成的士蓝）。换了色的材质是这辆车自己的一份，卸载时释放 */
export function GLB({ url, position = [0, 0, 0], rotation = [0, 0, 0], scale = 1, tint }: { url: string; position?: V3; rotation?: V3; scale?: number | V3; tint?: Record<string, string> }) {
  const { scene } = useGLTF(url);
  const m = useMemo(() => measure(url, scene), [url, scene]);
  const own = useMemo(() => { if (!m.skinned) return null; const o = cloneSkinned(scene); o.userData.skeletons = shareSkeleton(o); return o; }, [m, scene]);
  // 骨架占一张骨骼贴图，要手动释放
  useEffect(() => () => { for (const k of (own?.userData.skeletons as THREE.Skeleton[] | undefined) || []) k.dispose(); }, [own]);
  const tintKey = tint ? JSON.stringify(tint) : '';
  const tinted = useMemo(() => {
    if (!tintKey || m.skinned) return null;
    const colors = JSON.parse(tintKey) as Record<string, string>; const o = scene.clone(true); const made: THREE.Material[] = [];
    o.traverse((x) => {
      const mesh = x as THREE.Mesh; if (!mesh.isMesh || Array.isArray(mesh.material)) return;
      const c = colors[mesh.material.name]; if (!c) return;
      const nm = mesh.material.clone() as THREE.MeshStandardMaterial; nm.color.set(c); mesh.material = nm; made.push(nm);
    });
    o.userData.made = made; return o;
  }, [scene, m, tintKey]);
  useEffect(() => () => { for (const k of (tinted?.userData.made as THREE.Material[] | undefined) || []) k.dispose(); }, [tinted]);
  return (
    <group position={position} rotation={rotation} scale={scale}>
      {own ? <primitive object={own} position={m.off} /> : tinted ? <primitive object={tinted} position={m.off} /> : <Clone object={scene} position={m.off} />}
    </group>
  );
}

/**
 * 同一个模型摆很多份（树、路灯、长椅）：每个子网格只画一次，位置各不相同。
 * 一棵树本来要画两次（树干、树叶），五十棵就是一百次；这样无论多少棵都只画两次。只给不带骨骼、不会动的模型用。
 */
export function InstancedGLB({ url, items, scale = 1, y = 0 }: { url: string; items: [number, number, number][]; scale?: number; y?: number }) {
  const { scene } = useGLTF(url);
  const m = useMemo(() => measure(url, scene), [url, scene]);
  const meshes = useMemo(() => {
    scene.updateMatrixWorld(true);
    const out: THREE.InstancedMesh[] = [];
    const place = new THREE.Matrix4(), off = new THREE.Matrix4().makeTranslation(m.off.x, m.off.y, m.off.z), tmp = new THREE.Matrix4();
    const q = new THREE.Quaternion(), e = new THREE.Euler(), p = new THREE.Vector3(), sc = new THREE.Vector3(scale, scale, scale);
    scene.traverse((o) => {
      const mesh = o as THREE.Mesh; if (!mesh.isMesh) return;
      const im = new THREE.InstancedMesh(mesh.geometry, mesh.material, items.length);
      items.forEach(([x, z, ry], i) => { e.set(0, ry, 0); q.setFromEuler(e); place.compose(p.set(x, y, z), q, sc); tmp.copy(place).multiply(off).multiply(mesh.matrixWorld); im.setMatrixAt(i, tmp); });
      im.instanceMatrix.needsUpdate = true; im.frustumCulled = false; out.push(im);
    });
    return out;
  }, [scene, m, items, scale, y]);
  return <>{meshes.map((x, i) => <primitive key={i} object={x} />)}</>;
}

const merged = new Map<string, { geo: THREE.BufferGeometry; mat: THREE.Material }>();
/** 把一个模型的所有子网格并成一个，材质颜色烤进顶点色：一辆车本来要画七次，这样只画一次。只适合没有贴图的纯色模型 */
function mergeModel(url: string, scene: THREE.Object3D, tintKey: string) {
  const key = url + '|' + tintKey; const hit = merged.get(key); if (hit) return hit;
  scene.updateMatrixWorld(true);
  const tint = tintKey ? (JSON.parse(tintKey) as Record<string, string>) : {};
  const pos: number[] = [], nor: number[] = [], col: number[] = []; const c = new THREE.Color(), v = new THREE.Vector3(), nm = new THREE.Matrix3();
  scene.traverse((o) => {
    const mesh = o as THREE.Mesh; if (!mesh.isMesh || Array.isArray(mesh.material)) return;
    const g = mesh.geometry.index ? mesh.geometry.toNonIndexed() : mesh.geometry; const P = g.getAttribute('position'), N = g.getAttribute('normal');
    const mat = mesh.material as THREE.MeshStandardMaterial; c.set(tint[mat.name] || '#' + mat.color.getHexString()); nm.getNormalMatrix(mesh.matrixWorld);
    for (let i = 0; i < P.count; i++) {
      v.fromBufferAttribute(P, i).applyMatrix4(mesh.matrixWorld); pos.push(v.x, v.y, v.z);
      if (N) { v.fromBufferAttribute(N, i).applyMatrix3(nm).normalize(); nor.push(v.x, v.y, v.z); } else nor.push(0, 1, 0);
      col.push(c.r, c.g, c.b);
    }
    if (g !== mesh.geometry) g.dispose();
  });
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  const out = { geo, mat: new THREE.MeshLambertMaterial({ vertexColors: true }) }; merged.set(key, out); return out;
}
/** 并成一个网格的模型（见 mergeModel）。用法和 GLB 一样 */
export function MergedGLB({ url, position = [0, 0, 0], rotation = [0, 0, 0], scale = 1, tint }: { url: string; position?: V3; rotation?: V3; scale?: number | V3; tint?: Record<string, string> }) {
  const { scene } = useGLTF(url);
  const m = useMemo(() => measure(url, scene), [url, scene]);
  const tintKey = tint ? JSON.stringify(tint) : '';
  const one = useMemo(() => mergeModel(url, scene, tintKey), [url, scene, tintKey]);
  return <group position={position} rotation={rotation} scale={scale}><mesh geometry={one.geo} material={one.mat} position={m.off} /></group>;
}

/**
 * 楼用的盒子：四面墙算一组（材质 0），顶和底算一组（材质 1）。
 * three.js 自带的盒子是六个面六组，配六个材质就要画六次；一栋楼其实只有“墙”和“顶”两种材质，这样画两次就够。
 * userData.own 表示这是手工建的，场景卸载时由 disposeTree 释放。
 */
export function wallsRoofBox(w: number, h: number, d: number): THREE.BufferGeometry {
  const g = new THREE.BoxGeometry(w, h, d); const src = g.index!.array; const out = new Uint16Array(36);
  // 自带的顺序是 +x、-x、+y、-y、+z、-z，每面 6 个索引；把四面墙挪到一起
  [0, 1, 4, 5, 2, 3].forEach((face, i) => { for (let k = 0; k < 6; k++) out[i * 6 + k] = src[face * 6 + k]; });
  g.setIndex(new THREE.BufferAttribute(out, 1)); g.clearGroups(); g.addGroup(0, 24, 0); g.addGroup(24, 12, 1); g.userData.own = true;
  return g;
}

export function preloadModels(urls: string[]) {
  urls.forEach((u) => useGLTF.preload(u));
}

'use client';
// 大地图上站着的人，一个实例化网格一次画完（2026-11-27，spec-map2 三·3.4）。
// 原来 SceneProps.tsx 给每个路人一份带骨骼的模型（6 块），20 个看得见的人一帧画 120 次，省电模式只好不画；
// 现在按模型此刻的姿势算成一个不带骨骼的几何体（peoplePose.ts），颜色在顶点上，23 个人只画 1 次，两种画质都画。
// 网址从参数传，不从 SceneProps 引 U：SceneProps 要引这个文件，反过来引就绕成圈了。
import { useEffect, useMemo } from 'react';
import { useGLTF } from '@react-three/drei';
import * as THREE from 'three';
import { placeMatrices, posedGeometry, standOffset } from './peoplePose';

/** 所有站着的人共用这一份材质。roughness 0.85：今天地图上的人用的是模型自带的材质，被 Models.tsx 的 matte() 改成了金属度 0、粗糙度 0.85，跟它一样才不变样。
 *  userData.keep：切场景时 SceneRoot 不释放它（下次进地图还用） */
const PEOPLE_MAT = new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 0, roughness: 0.85 }); PEOPLE_MAT.userData.keep = true;

/** 摆好姿势的几何体和「底面中心挪到原点」的偏移，按网址存一份：模型文件是 useGLTF 缓存着的同一份，算一次就够。
 *  不标 userData.own：切场景时 SceneRoot 会释放实例化网格的几何体，下次用到会重新上传，这一份照样能用 */
const posed = new Map<string, { geo: THREE.BufferGeometry; off: [number, number, number] }>();
function posedOf(url: string, scene: THREE.Object3D) {
  let hit = posed.get(url);
  if (!hit) { const geo = posedGeometry(scene); hit = { geo, off: standOffset(geo) }; posed.set(url, hit); }
  return hit;
}

/** items：每个人的 [x, z, 朝向]；scale、y 和原来的 GLB 一样（人是 1.5 倍、站在 1.6 高的地面上） */
export default function MapPeople({ url, items, scale, y }: { url: string; items: [number, number, number][]; scale: number; y: number }) {
  const { scene } = useGLTF(url);
  const one = useMemo(() => posedOf(url, scene), [url, scene]);
  const mesh = useMemo(() => {
    if (!items.length) return null;
    const im = new THREE.InstancedMesh(one.geo, PEOPLE_MAT, items.length);
    placeMatrices(items, one.off, scale, y).forEach((m, i) => im.setMatrixAt(i, m));
    /* 人散在全城，包围球算不准：不裁，反正只画一次 */
    im.instanceMatrix.needsUpdate = true; im.frustumCulled = false;
    /* 起个名字：测速工具按名字归堆，一眼看得出这 1 次是路人。路人点不了，也不挡射线：以前带骨骼的人被 map-check 的「屏面被挡」那一段跳过，现在照样不算 */
    im.name = 'map:people'; im.raycast = () => {};
    return im;
  }, [one, items, scale, y]);
  /* 换了一批人（或者卸载）时把旧的实例矩阵从显存里放掉；几何体是共用的，不在这里释放 */
  useEffect(() => () => { mesh?.dispose(); }, [mesh]);
  if (!mesh) return null;
  return <primitive object={mesh} />;
}

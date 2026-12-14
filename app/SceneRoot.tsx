'use client';
import { useLayoutEffect, useRef, type ReactNode } from 'react';
import * as THREE from 'three';

type AnyMat = THREE.Material & Record<string, unknown>;
const each = (root: THREE.Object3D, fn: (m: AnyMat, o: THREE.Object3D) => void) => root.traverse((o) => {
  const m = (o as THREE.Mesh).material as THREE.Material | THREE.Material[] | undefined; if (!m) return;
  for (const x of Array.isArray(m) ? m : [m]) if (x) fn(x as AnyMat, o);
});

/**
 * 释放一棵场景树占的显存：材质和它们用到的贴图，以及实例化网格的几何体。
 * 标了 userData.keep 的是全局共用的（共享材质缓存、模型文件自带的材质），不动。
 * 就算误释放了还在用的东西也不会坏——three.js 下次用到会重新上传——只是白费一次上传。
 */
export function disposeTree(root: THREE.Object3D | null) {
  if (!root) return;
  const mats = new Set<AnyMat>();
  each(root, (m) => { if (!m.userData?.keep) mats.add(m); });
  root.traverse((o) => {
    // 实例化网格是用 new 手工建的（不是 JSX 里声明的），react-three-fiber 不会替我们释放它的几何体，要自己来。
    // 如果这份几何体是模型文件里共用的，释放掉也没关系：下次用到会重新上传。
    if ((o as THREE.InstancedMesh).isInstancedMesh) { (o as THREE.InstancedMesh).geometry?.dispose(); (o as THREE.InstancedMesh).dispose(); }
    // 同理：标了 own 的几何体也是手工建的（比如楼用的“墙 + 顶”盒子）
    else if ((o as THREE.Mesh).isMesh && (o as THREE.Mesh).geometry?.userData?.own) (o as THREE.Mesh).geometry.dispose();
    // 带骨骼的人物：每副骨架占一张骨骼贴图，这是切场景时漏得最多的东西
    if ((o as THREE.SkinnedMesh).isSkinnedMesh) (o as THREE.SkinnedMesh).skeleton?.dispose();
  });
  let tex = 0;
  for (const m of mats) {
    for (const k of Object.keys(m)) { const v = m[k] as THREE.Texture | undefined; if (v && v.isTexture) { v.dispose(); tex++; } }
    m.dispose();
  }
  // 开发时记一笔，方便在控制台核对（正式构建不记）
  if (process.env.NODE_ENV !== 'production' && typeof window !== 'undefined') {
    const w = window as unknown as { __disposed?: { mats: number; tex: number; objs: number }[] }; let objs = 0; root.traverse(() => { objs++; });
    (w.__disposed ??= []).push({ mats: mats.size, tex, objs });
  }
}

/**
 * 每个场景（大地图、一条街、出租屋、建角色）外面包一层。场景卸载时把它建的材质和贴图都释放掉。
 * 不这样做的话，每切一次场景显存里就多留下两百多张贴图。
 */
export default function SceneRoot({ children }: { children: ReactNode }) {
  const ref = useRef<THREE.Group>(null!);
  // 用 layout effect：它的清理函数在子节点被拆掉之前执行，这时整棵树还在
  useLayoutEffect(() => { const root = ref.current; return () => disposeTree(root); }, []);
  return <group ref={ref}>{children}</group>;
}

'use client';
// 「烤」的包装：包住的那棵树挂上以后，把不会动、不透明的零件按材质并成几块（规则和算术在 bake.ts），原来的零件藏起来，点击照样认它们。
// 被包的子树必须守的规矩（spec-map2.md 2.3、3.2）——不守的话父组件一重画，2 秒、10 秒的自查就把整棵退回原样，开发版控制台报 [bake]：
//   · 渲染的时候不许 new 材质、几何体，也不许在组件里面现定义组件：要么 useMemo / 模块里缓存，要么在外面挡一层 memo；
//   · 只包挂上以后不会再增减、不会被 React 改位置的子树；会动的那一层标 userData={{ live: true }}，烤的时候整枝跳过；
//   · 10 秒以后才变的东西自查查不到，会画出旧的样子（换了材质的原物藏着不画、拆了重建的零件和烤好的那块叠着画两遍）：
//     以后谁往被包的子树里加会变的东西，要标 live 或者挪到 <Baked> 外面去。
// 网址带 bake=0 一定不烤、bake=1 一定烤（正式版也认，排查用，玩家看不到入口）；都没有就看 BAKE_DEFAULT。
import { useLayoutEffect, useMemo, useRef, type ReactNode } from 'react';
import type * as THREE from 'three';
import { bakeMoved, bakeOn, bakeTree, unbake, type BakeHandle } from './bake';

export const BAKE_DEFAULT = false; /* 今晚先关着：网址带 bake=1 才烤。带队的看过 bake=0 / bake=1 的对比图以后，总装改成 true（spec-map2 四·总装 I6） */

const DEV = process.env.NODE_ENV !== 'production';
/* 进页面算一次，存在这里。不在模块顶上读 location：服务器渲染 import 这个文件的时候没有 location，会报错 */
let on: boolean | null = null;
type BakeStats = { roots: number; pieces: number; meshes: number; back: string[] };
/** 开发版挂在 window.__bake 上：现在烤着几棵、并走了几块、新建了几个网格、哪几棵被退回了和为什么 */
const stats = (): BakeStats | null => (DEV && typeof window !== 'undefined' ? ((window as unknown as { __bake?: BakeStats }).__bake ??= { roots: 0, pieces: 0, meshes: 0, back: [] }) : null);
/** 报错时说是哪一棵：自己的名字，没有就往上找最近一层有名字的 */
const nameOf = (o: THREE.Object3D) => { let n = ''; for (let q: THREE.Object3D | null = o; q && !n; q = q.parent) n = q.name; return n || '(unnamed)'; };

export default function Baked({ children, name }: { children: ReactNode; name?: string }) {
  const ref = useRef<THREE.Group>(null!);
  /* 每个实例一份（不共用一个对象）：套在外面的另一个 Baked 认这个记号，整枝跳过，各烤各的 */
  const data = useMemo(() => ({ bakeRoot: true }), []);
  /* useLayoutEffect：子树里的零件这时都已经挂到 three 的树上了（子组件的 effect 先跑，套在里面的 Baked 先烤完），而且还没画第一帧 */
  useLayoutEffect(() => {
    if (on === null) on = bakeOn(window.location.search, BAKE_DEFAULT);
    if (!on) return;
    const root = ref.current, st = stats(); let h: BakeHandle | null = null;
    try { root.updateWorldMatrix(true, true); h = bakeTree(root); }
    catch (e) { h = null; if (DEV) console.error('[bake] bake failed, drawing as is:' + nameOf(root), e); }
    if (!h) return;
    if (st) { st.roots++; st.pieces += h.pieces; st.meshes += h.made.length; }
    const back = () => { if (!h) return; const was = h; h = null; unbake(was); if (st) { st.roots--; st.pieces -= was.pieces; st.meshes -= was.made.length; } };
    /* 自查：挂上以后 React 又动了原物（父组件重画时换了材质、拆了重建、挪了位置），烤好的那块就是旧样子了，整棵退回，这次进地图不再烤 */
    const check = () => {
      if (!h) return; let why = '';
      try { why = bakeMoved(h); } catch (e) { why = 'self-check error ' + String(e); }
      if (!why) return;
      try { back(); } catch { /* 退回时出错也要报出来，下面照报 */ }
      if (DEV) { console.error('[bake] reverted:' + nameOf(root) + ' ' + why); st?.back.push(nameOf(root) + ' ' + why); }
    };
    const timers = [setTimeout(check, 2000), setTimeout(check, 10000)];
    return () => { timers.forEach((t) => clearTimeout(t)); try { back(); } catch (e) { if (DEV) console.error('[bake] revert error:' + nameOf(root), e); } };
  }, []);
  return <group ref={ref} name={name} userData={data}>{children}</group>;
}

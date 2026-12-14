'use client';
import { Suspense, useMemo } from 'react';
import { InstancedGLB, preloadModels } from './Models'; import MapPeople from './MapPeople';
import { AVE_Z, LAMPS, inRiver, offRoads } from './geo';
import { isLite } from './lite';
import { MAP_K, spreadXZ } from './spread';

export const U = {
  tree: '/models/tree.glb',
  car: '/models/car.glb',
  lamp: '/models/lamp.glb',
  person: '/models/person.glb',
  bench: '/models/bench.glb',
  stall: '/models/stall.glb',
};
preloadModels(Object.values(U));

// 各模型缩放（标定得出）
export const S = { tree: 2.4, car: 3, lamp: 2, person: 1.5, bench: 2.5, stall: 5 };
const PI = Math.PI;
type P = [number, number, number]; // x, z, rotY

/* 地图拉开以后（见 spread.ts）：路边的东西跟着路一起放大，街区里的东西跟着脚下的街区平移。
   “脚下的街区挪了多少”要等大地图摆完才问得到，所以在组件里算（mv），不在文件一加载的时候算 */
const mv = (list: P[]): P[] => list.map(([x, z, r]) => { const [nx, nz] = spreadXZ(x, z); return [nx, nz, r]; });
// 行道树：布鲁尔街人行道外侧 + 竖向路（跟着路走）
const TREES: P[] = [];
/* 路口上不种（以前有几棵正好站在竖向路中间）；过河的那一段是桥，也不种；最东头是断崖公园的山脚，到 540 为止 */
const treeOk = (x: number) => offRoads(x, 16) && !inRiver(x, 8) && Math.abs(x) <= 540;
for (let x = -560; x <= 560; x += 70) { if (treeOk(x)) TREES.push([x, AVE_Z - 18, 0]); if (treeOk(x + 35)) TREES.push([x + 35, AVE_Z + 18, 0]); }
/* 三条竖向路的人行道上：避开和布鲁尔街、401 高速交叉的路口，也不种到海里去（以前有一棵在 z = 220，那里已经是海） */
[-98, -60].forEach((z) => TREES.push([-56, z, 0])); [-175, -90, -45, 45].forEach((z) => TREES.push([166, z, 0])); [30, 60, 140, 170].forEach((z) => TREES.push([-246, z, 0]));
const TREES_LITE = TREES.filter((_, i) => i % 2 === 0);
// 湖滨中心里的树（跟着公园走）
const PARK_TREES: P[] = [[-146, 137, 0], [-134, 135, 0], [-133, 152, 0]];
// 人：各地块广场、人行道、公园
const PEOPLE: P[] = [
  [-66, 68, 0.6], [-82, 66, 2.1], [-4, 66, 3.5], [30, 68, 1], [56, 66, 0], [20, 144, 2.3], [-150, 158, 4.4], [30, 96.5, 1.2],
  [273.4, -292, 1.4], [266.6, -300, 4], [-156.5, 60, 0.8], [-136, 60, 2.6], [100, 95, 0], [400, 158, 1.8], [-556, 153, 3],
  [250, 56, 1.5], [-285, 36, 4.6], [4, 44, 1.7], [-150, 44, 4.5], [124, 153, 0.4], [350, -449, 2.2], [-193, 96, 5],
];
// 长椅：公园 + 广场
const BENCHES: P[] = [[-150, 152, 0], [-60, 68, 0], [98, 67, PI], [-200, 68, 0], [-382, 197, PI]];
// 摊位：太古广场 + 老街区口
const STALLS: P[] = [[270, -296, 0], [276, -284, 0], [264, -284, 0], [14, 68, PI / 2], [40, 68, PI / 2]];

/** 这些小东西（公园的树、路人、长椅、摊位）原来在哪（拉开之前的坐标）：大地图盖小房子、普通楼的时候要绕开它们 */
export const SMALL_PROPS: [number, number][] = [...PARK_TREES, ...PEOPLE, ...BENCHES, ...STALLS].map(([x, z]) => [x, z]);
/** 行道树和路灯原来在哪：它们跟着路整体放大（位置直接乘 MAP_K），盖房子的时候同样要绕开 */
export const ROAD_PROPS: [number, number][] = [...TREES, ...LAMPS].map(([x, z]) => [x, z]);

function Scatter() {
  const d = useMemo(() => {
    /* 站着的人现在是一个实例化的网格（MapPeople.tsx），23 个人只画一次，两种画质都画（以前每人 6 块带骨骼的网格，省电模式只好不画） */
    const out = { park: mv(PARK_TREES), people: mv(PEOPLE), benches: mv(BENCHES), stalls: mv(STALLS) };
    /* 开发时把这些小东西最后落在哪挂出来，检查“有没有站到楼里、路上”的时候用 */
    if (typeof window !== 'undefined' && process.env.NODE_ENV !== 'production') (window as unknown as { __props?: unknown }).__props = out;
    return out;
  }, []);
  return (
    <group>
      {/* 树、路灯、长椅不会动：同一种只画一遍（实例化），不管摆了多少 */}
      <group name="base:props" scale={MAP_K}>
        <InstancedGLB url={U.tree} items={isLite() ? TREES_LITE : TREES} scale={S.tree} y={1} />
        <InstancedGLB url={U.lamp} items={LAMPS} scale={S.lamp} y={1} />
      </group>
      <InstancedGLB url={U.tree} items={d.park} scale={S.tree} y={1} />
      <MapPeople url={U.person} items={d.people} scale={S.person} y={1.6} />
      <InstancedGLB url={U.bench} items={d.benches} scale={S.bench} y={1.6} />
      {/* 摊位也不会动，和长椅一样画成实例：模型里每一块零件只画一次，不再是每个摊位各画一遍（两种画质都这样） */}
      <InstancedGLB url={U.stall} items={d.stalls} scale={S.stall} y={1.6} />
    </group>
  );
}

export default function SceneProps() {
  return <Suspense fallback={null}><Scatter /></Suspense>;
}

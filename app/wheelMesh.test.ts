// 摩天轮的三块几何体（wheelMesh.ts）和 Landmarks.tsx 里烤地标要靠的那几处（2026-11-27，spec-map2 MP2）。
// 为什么要查：摩天轮从 78 个零件改写成三块，主人的规矩是地标要认得出——所以拿原来那一段的零件逐个摆一遍，和合出来的每个顶点比，样子一点都不许变；
// 轿厢的位置换了一种算法（不再挂在转动的轮子里），拿 three 自己的绕轴旋转核一遍；Landmarks.tsx 的 memo 和三处 live 是 MP1 的烤要靠的，少一处地标就会被整座退回去。
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import * as THREE from 'three';
import { WHEEL, cabinYZ, wheelGeos } from './wheelMesh';

type V3 = [number, number, number];
const counts = (gs: THREE.BufferGeometry[]) => ({ v: gs.reduce((s, g) => s + g.getAttribute('position').count, 0), i: gs.reduce((s, g) => s + g.index!.count, 0) });

/* 原来 BayWheel 的零件，照 Landmarks.tsx 改写之前的原文抄（args、position、rotation），顺序也一样 */
const OLD_FRAME: { g: () => THREE.BufferGeometry; p: V3; r: V3 }[] = [
  { g: () => new THREE.BoxGeometry(16, 1.2, 46), p: [0, 0.6, 0], r: [0, 0, 0] },
  ...[-1, 1].flatMap((sx) => [-1, 1].map((sz) => ({ g: () => new THREE.CylinderGeometry(0.7, 1, 41, 8), p: [sx * 4, 18.5, sz * 9] as V3, r: [sz * -0.47, 0, sx * -0.1] as V3 }))),
  { g: () => new THREE.CylinderGeometry(2.2, 2.2, 9, 16), p: [0, 36, 0], r: [0, 0, Math.PI / 2] },
];
const OLD_WHEEL: { g: () => THREE.BufferGeometry; p: V3; r: V3 }[] = [
  { g: () => new THREE.TorusGeometry(30, 0.9, 8, 64), p: [0, 0, 0], r: [0, Math.PI / 2, 0] },
  { g: () => new THREE.TorusGeometry(30 - 3.4, 0.45, 6, 64), p: [0, 0, 0], r: [0, Math.PI / 2, 0] },
  ...Array.from({ length: 14 }, (_, i) => ({ g: () => new THREE.CylinderGeometry(0.16, 0.16, 60, 5), p: [0, 0, 0] as V3, r: [(i / 14) * Math.PI, 0, 0] as V3 })),
];
const OLD_CABIN = [() => new THREE.BoxGeometry(2.6, 2.4, 3.2), () => new THREE.BoxGeometry(2.7, 1.2, 3.3)];

/** 把原来的零件按 r3f 的做法摆好（mesh 的 position / rotation），按顺序取出每个顶点的位置 */
function oldPoints(list: { g: () => THREE.BufferGeometry; p: V3; r: V3 }[]): THREE.Vector3[] {
  const out: THREE.Vector3[] = [];
  for (const { g, p, r } of list) {
    const m = new THREE.Mesh(g()); m.position.set(...p); m.rotation.set(...r); m.updateMatrixWorld(true);
    const P = m.geometry.getAttribute('position'); for (let i = 0; i < P.count; i++) out.push(new THREE.Vector3().fromBufferAttribute(P, i).applyMatrix4(m.matrixWorld));
  }
  return out;
}
const lin = (hex: string) => new THREE.Color().setHex(parseInt(hex.slice(1), 16), THREE.SRGBColorSpace);

test('三块几何体的顶点数、索引数各等于原来零件之和；轿厢一个是两块方盒（48 个顶点、72 个索引）', () => {
  const G = wheelGeos();
  const f = counts(OLD_FRAME.map((x) => x.g())), w = counts(OLD_WHEEL.map((x) => x.g())), c = counts(OLD_CABIN.map((x) => x()));
  assert.deepEqual({ v: G.frame.getAttribute('position').count, i: G.frame.index!.count }, f);
  assert.deepEqual({ v: G.wheel.getAttribute('position').count, i: G.wheel.index!.count }, w);
  assert.deepEqual({ v: G.cabin.getAttribute('position').count, i: G.cabin.index!.count }, c);
  assert.deepEqual(c, { v: 48, i: 72 });
  assert.equal(wheelGeos(), G, '模块里只建一份，第二次拿到的是同一份');
});

test('样子不变：架子、轮子、轿厢的每个顶点都和原来那一段摆出来的一样（差 ≤ 1e-4）', () => {
  const G = wheelGeos();
  const cases: [string, THREE.BufferGeometry, THREE.Vector3[]][] = [
    ['架子', G.frame, oldPoints(OLD_FRAME)], ['轮子', G.wheel, oldPoints(OLD_WHEEL)], ['轿厢', G.cabin, oldPoints(OLD_CABIN.map((g) => ({ g, p: [0, 0, 0] as V3, r: [0, 0, 0] as V3 })))],
  ];
  for (const [name, g, pts] of cases) {
    const P = g.getAttribute('position'); assert.equal(P.count, pts.length, name);
    let worst = 0; const v = new THREE.Vector3();
    for (let i = 0; i < P.count; i++) worst = Math.max(worst, v.fromBufferAttribute(P, i).distanceTo(pts[i]));
    assert.ok(worst <= 1e-4, `${name}：最多差了 ${worst}`);
  }
});

test('颜色写在顶点上，是材质颜色的线性值：底座 #d9d4c8、钢 #cfd8dc、白 #f7f9fb、玻璃 #7fb8d6', () => {
  const G = wheelGeos();
  for (const g of [G.frame, G.wheel, G.cabin]) { assert.ok(g.getAttribute('color'), '带 color'); assert.ok(g.getAttribute('normal'), '带 normal'); }
  const near = (g: THREE.BufferGeometry, i: number, hex: string, tag: string) => { const C = g.getAttribute('color'), c = lin(hex); for (const [k, want] of [c.r, c.g, c.b].entries()) assert.ok(Math.abs(C.getComponent(i, k) - want) < 1e-6, `${tag} 第 ${i} 个顶点的颜色不是 ${hex}`); };
  /* 线性值和直接除 255 不一样：防止把 sRGB 的数直接抄进去（那样会画得发白） */
  assert.ok(Math.abs(lin('#d9d4c8').r - 0xd9 / 255) > 0.1);
  for (let i = 0; i < 24; i++) near(G.frame, i, '#d9d4c8', '底座');
  near(G.frame, G.frame.getAttribute('position').count - 1, '#cfd8dc', '轮轴');
  near(G.wheel, 0, '#f7f9fb', '轮圈'); near(G.wheel, G.wheel.getAttribute('position').count - 1, '#cfd8dc', '辐条');
  near(G.cabin, 0, '#f7f9fb', '轿厢白壳'); near(G.cabin, 47, '#7fb8d6', '轿厢玻璃');
});

test('轿厢的位置：cabinYZ 等于把挂在轮子里的 (0, cos θ·r, sin θ·r) 绕 x 轴转 a；到轮轴的距离都是 r', () => {
  const r = WHEEL.R + WHEEL.OUT;
  assert.equal(r, 32.2);
  assert.deepEqual(cabinYZ(0, 28, 32.2, 0), [32.2, 0]);
  const [y7, z7] = cabinYZ(7, 28, 32.2, 0); assert.ok(Math.abs(y7) < 1e-9 && Math.abs(z7 - 32.2) < 1e-9, `第 7 个在正 z 上：${y7}, ${z7}`);
  const X = new THREE.Vector3(1, 0, 0);
  for (const i of [0, 3, 7, 13, 20, 27]) for (const a of [0, 0.37, 1.9, 4.4, 12.5]) {
    const th = (i / 28) * Math.PI * 2, want = new THREE.Vector3(0, Math.cos(th) * r, Math.sin(th) * r).applyAxisAngle(X, a), [y, z] = cabinYZ(i, 28, r, a);
    assert.ok(Math.abs(y - want.y) <= 1e-9 && Math.abs(z - want.z) <= 1e-9, `i=${i} a=${a}: (${y}, ${z}) 应是 (${want.y}, ${want.z})`);
    assert.ok(Math.abs(Math.hypot(y, z) - r) <= 1e-9);
  }
  assert.equal(WHEEL.N, 28); assert.equal(WHEEL.SPEED, 0.05); assert.equal(WHEEL.HUB, 36);
});

test('轮子在轮轴的平面里（y、z 不出轮圈，x 只有轮圈的粗细）；架子最高到轮轴，最低在地面附近', () => {
  const G = wheelGeos(); G.wheel.computeBoundingBox(); G.frame.computeBoundingBox();
  const w = G.wheel.boundingBox!, f = G.frame.boundingBox!, lim = 30 + 0.9 + 1e-3;
  for (const k of ['y', 'z'] as const) assert.ok(w.min[k] >= -lim && w.max[k] <= lim, `轮子 ${k}:${w.min[k]} … ${w.max[k]}`);
  assert.ok(w.max.x - w.min.x <= 1.81, `轮子 x 宽 ${w.max.x - w.min.x}`);
  assert.ok(f.max.y <= 36 + 2.2 + 0.1 && f.max.y >= 36 + 2.2 - 0.01, `架子最高点 ${f.max.y}`);
  assert.ok(f.min.y > -0.5 && f.min.y <= 0, `架子最低点 ${f.min.y}`);
});

/* ── Landmarks.tsx：烤地标（MP1 的 <Baked>）要靠的几处 ── */
const SRC = readFileSync(join(import.meta.dirname, 'Landmarks.tsx'), 'utf8');

test('Landmarks 的默认导出包了 memo：大地图一重画，机场里现定义的 Jet、十几处 M.flat(...) 的新材质不会把烤好的地标冲掉', () => {
  assert.ok(SRC.includes('export default memo(Landmarks);'));
  assert.ok(!SRC.includes('export default function Landmarks'));
  assert.ok(SRC.includes("import { memo, useMemo, useRef, type ReactNode } from 'react';"));
});

test('Only the trains and observation wheel are animated; the Pearson stands are fixed', () => {
  assert.equal(SRC.split('userData={{ live: true }}').length - 1, 2);
  assert.ok(SRC.includes('<SceneryParts name="pearson:map-stands" parts={fleet} />'));
  assert.ok(SRC.includes('<group key={i} ref={(el) => { trains.current[i] = el; }} position={[0, 2, (i ? 1 : -1) * 27.5]} userData={{ live: true }}>'));
  assert.ok(SRC.includes('<group position={[0, WHEEL.HUB, 0]} userData={{ live: true }}>'));
});

test('BayWheel 改成了三块：不再有 28 个轿厢各自的 ref，用的是 wheelMesh.ts 的几何体', () => {
  const at = SRC.indexOf('export function BayWheel() {'); assert.ok(at > 0);
  const body = SRC.slice(at, SRC.indexOf('\n}\n', at));
  assert.ok(!body.includes('cabins'), 'BayWheel 里还有 cabins');
  assert.ok(!body.includes('useMats'), 'BayWheel 不再建幕墙贴图');
  assert.ok(body.includes('wheelGeos()') && body.includes('placeCabins(') && body.includes('<instancedMesh'));
  /* 轿厢按 cabinYZ 摆，半径是轮圈再往外 2.2（和原来一样） */
  assert.ok(SRC.includes('cabinYZ(i, WHEEL.N, WHEEL.R + WHEEL.OUT, a)'));
});

test('机场那一行和 airport.test.ts 钉的一字不差', () => {
  assert.ok(SRC.includes("import { goFromMap } from './mapGo';"));
  assert.ok(SRC.includes("<Place from={[-690, -200]} at={[-560, -240]}><group onClick={(e) => { if (e.delta > 6) return; e.stopPropagation(); goFromMap('airport', 'Pearson Airport', 'checkin'); }}><Airport /></group></Place>"));
});

'use client';
// 大地图上的地形（山、海岛、水库、沙滩、渔排、电视塔、灯塔）：数据在 terrain.ts，这里只管画。
// 一共几十样东西，全并成一个网格、一次画完（每个顶点自己带颜色）。放在底图那一层里，跟着底图整体放大。
import { useEffect, useMemo } from 'react';
import * as THREE from 'three';
import { WUTONG, allPeaks, blocks, flats } from './terrain';

type Part = { geo: THREE.BufferGeometry; m: THREE.Matrix4; c: string };
/** 把一堆零件并成一个几何体：位置、法线照搬，每个顶点涂上自己那个零件的颜色 */
function merge(parts: Part[]): THREE.BufferGeometry {
  const pos: number[] = [], nor: number[] = [], col: number[] = []; const color = new THREE.Color();
  for (const p of parts) {
    const g = p.geo.index ? p.geo.toNonIndexed() : p.geo.clone(); g.applyMatrix4(p.m); color.set(p.c);
    const P = g.getAttribute('position'), N = g.getAttribute('normal');
    for (let i = 0; i < P.count; i++) { pos.push(P.getX(i), P.getY(i), P.getZ(i)); nor.push(N.getX(i), N.getY(i), N.getZ(i)); col.push(color.r, color.g, color.b); }
    g.dispose();
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); out.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); out.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  out.computeBoundingSphere(); return out;
}

export default function MapTerrain() {
  const geo = useMemo(() => {
    const parts: Part[] = [], cones = new Map<number, THREE.ConeGeometry>(); const disc = new THREE.CircleGeometry(1, 30); disc.rotateX(-Math.PI / 2);
    const box = new THREE.BoxGeometry(1, 1, 1), tube = new THREE.CylinderGeometry(0.5, 0.5, 1, 14);
    const cone = (n: number) => { let g = cones.get(n); if (!g) cones.set(n, g = new THREE.ConeGeometry(1, 1, n)); return g; };
    /* 山：单位圆锥放大到（半径, 高, 半径），底面落在地上。每座山转一个自己的角度，棱不会都朝一个方向 */
    allPeaks().forEach((p, i) => { if (!WUTONG.includes(p)) parts.push({ geo: cone(p.seg ?? 12), c: p.c, m: new THREE.Matrix4().compose(new THREE.Vector3(p.x, p.h / 2, p.z), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), i * 0.7), new THREE.Vector3(p.r, p.h, p.r)) }); });
    /* The Scarborough Bluffs are not green hills: each of the four is a stack of sandy layers (pale clay and sand, darker bands between), every layer a little smaller than the one below and pushed
       towards the lake, so the south face is one tall banded cliff and the land side steps down gently; a cap of grass and a few trees' worth of green on top. Same footprints and heights as terrain.ts WUTONG */
    { const SAND = ['#d9c08a', '#ead9ad', '#cdb37c', '#f0e2bb'], cliff = new THREE.CylinderGeometry(0.95, 1, 1, 11).toNonIndexed(); cliff.computeVertexNormals();
      WUTONG.forEach((p, i) => {
        const n = p.h > 30 ? 5 : p.h > 20 ? 4 : 3, SHRINK = 0.38; let south = 0; /* the top layer is 62% as wide as the foot (the TV tower on the west one still stands on it) */
        for (let l = 0; l < n; l++) {
          const r = p.r * (1 - (SHRINK * l) / (n - 1)), y0 = (p.h * l) / n, top = l === n - 1; if (l) south += (p.r * SHRINK) / (n - 1) * 0.85;
          parts.push({ geo: cliff, c: SAND[(l + i) % SAND.length], m: new THREE.Matrix4().compose(new THREE.Vector3(p.x, y0 + p.h / n / 2 - (top ? 0.3 : 0), p.z + south), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), i * 0.9 + l * 0.37), new THREE.Vector3(r, p.h / n - (top ? 0.6 : 0), r)) });
          if (top) parts.push({ geo: disc, c: i % 2 ? '#7fb86a' : '#6fae5c', m: new THREE.Matrix4().compose(new THREE.Vector3(p.x, p.h - 0.55, p.z + south), new THREE.Quaternion(), new THREE.Vector3(r * 0.93, 1, r * 0.93)) });
          else parts.push({ geo: disc, c: l % 2 ? '#c4ab72' : '#b9cf8e', m: new THREE.Matrix4().compose(new THREE.Vector3(p.x, y0 + p.h / n + 0.05, p.z + south), new THREE.Quaternion(), new THREE.Vector3(r * 0.95 * 0.97, 1, r * 0.95 * 0.97)) });
        }
      });
      cliff.dispose(); }
    for (const f of flats()) parts.push({ geo: disc, c: f.c, m: new THREE.Matrix4().compose(new THREE.Vector3(f.x, f.y, f.z), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), f.rot ?? 0), new THREE.Vector3(f.rx, 1, f.rz)) });
    for (const b of blocks()) parts.push({ geo: b.round ? tube : box, c: b.c, m: new THREE.Matrix4().compose(new THREE.Vector3(b.x, b.y, b.z), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), b.rot ?? 0), new THREE.Vector3(b.w, b.h, b.d)) });
    const out = merge(parts); disc.dispose(); box.dispose(); tube.dispose(); cones.forEach((g) => g.dispose()); return out;
  }, []);
  const mat = useMemo(() => new THREE.MeshLambertMaterial({ vertexColors: true }), []);
  useEffect(() => () => { geo.dispose(); mat.dispose(); }, [geo, mat]);
  return <mesh name="terrain" geometry={geo} material={mat} />;
}

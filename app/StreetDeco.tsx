'use client';
import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { Inst, Scooter, mats, type Item, type V3 } from './CityExtras';
import { textTex } from './night';
import type { District } from './store';
import { seeded, type Layout } from './layouts';
import { isLite } from './lite';
import { STREET_HALF, endWalls, mouthOf, shownAt } from './streetEnds';

const PI = Math.PI;
type CItem = Item & { c: string };

/** 带颜色的批量方块 / 圆柱（一次绘制） */
function InstC({ items, geo }: { items: CItem[]; geo?: THREE.BufferGeometry }) {
  const mesh = useMemo(() => {
    const m = new THREE.InstancedMesh(geo || mats().box, new THREE.MeshLambertMaterial({ color: '#ffffff' }), Math.max(1, items.length));
    const d = new THREE.Object3D(); const col = new THREE.Color();
    items.forEach((it, i) => {
      d.position.set(...it.p); d.rotation.set(...(it.r || [0, 0, 0]));
      if (typeof it.s === 'number') d.scale.setScalar(it.s); else if (it.s) d.scale.set(...it.s); else d.scale.setScalar(1);
      d.updateMatrix(); m.setMatrixAt(i, d.matrix); m.setColorAt(i, col.set(it.c));
    });
    m.count = items.length; m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true; m.frustumCulled = false; return m;
  }, [items, geo]);
  return <primitive object={mesh} />;
}

// 哪些片区是“烟火气”的老街（有雨棚、摆摊、电线）；其余是写字楼区，只加地面和市政设施
const CASUAL: District[] = ['village', 'tech', 'zhongying','dongmen', 'longhua', 'gankeng', 'shuibei', 'meisha', 'shekou', 'dapeng'];
const WIRED: District[] = ['village','shuibei'];
const AWNING = ['#c2553f', '#2f7fb8', '#3f9d63', '#d9a23a', '#8a5fc2', '#c23f7a', '#2f8f8f', '#e07a3a'];
const FRUIT = ['#ef6c00', '#fdd835', '#c62828', '#7cb342', '#f4511e', '#ffb300'];
const BIKE = ['#ffd23f', '#29b6f6', '#66bb6a'];
const BINS = ['#1e6fd9', '#3a3d45']; // Toronto street bins: blue for recycling, black for garbage
const has = (s: string | undefined, ...keys: string[]) => !!s && keys.some((k) => s.includes(k));

/** 街景细节：店面、地面、市政小品。全部是实例化的小方块，不参与碰撞 */
export default function StreetDeco({ L, district }: { L: Layout; district: District }) {
  const d = useMemo(() => {
    const rnd = seeded(district.length * 131 + L.blds.length * 17 + 5);
    const box: CItem[] = [], cyl: CItem[] = [], posters: Item[] = [], wheels: Item[] = [], wires: Item[] = [], joints: Item[] = [], covers: Item[] = [];
    const casual = CASUAL.includes(district);
    // 窄巷里外摆的东西要收一收：按街宽缩放“离墙多远”
    const k = Math.min(1, Math.max(0.42, L.half / 8.5)); const o = (n: number) => n * k;
    const aw = o(1.7); // 雨棚伸出来多深
    L.blds.forEach((b, i) => {
      if (b.face === 0) return;
      const f = b.face, zf = b.z + f * (b.d / 2); // 店面所在的 z；f 指向街心
      const eats = has(b.sign, 'Snack', 'Noodle', 'BBQ', 'Pork Knuckle Rice', 'Noodle', 'Congee', 'Restaurant', 'Coconut Chicken', 'Tong Sui') || ['eat', 'snack', 'noodle', 'bbq', 'nightmarket'].includes(b.place || '');
      if (casual && b.h < 60) {
        // 雨棚：往街心方向斜下来
        box.push({ p: [b.x, 2.95, zf + f * (0.2 + aw / 2)], s: [b.w * 0.94, 0.07, aw], r: [f * 0.2, 0, 0], c: b.signColor || AWNING[i % AWNING.length] });
        box.push({ p: [b.x, 2.95 - aw * 0.1 - 0.12, zf + f * (0.2 + aw)], s: [b.w * 0.94, 0.24, 0.04], c: '#f4f0e6' });
        // 落水管
        if (b.tex !== 'glass') cyl.push({ p: [b.x - b.w / 2 + 0.25, b.h / 2, zf + f * 0.1], s: [0.07, b.h, 0.07], c: '#8d8f94' });
      }
      if (casual && eats) {
        // 门口的折叠桌和塑料凳
        for (let t = 0; t < 2; t++) {
          const tx = b.x - b.w * 0.22 + t * b.w * 0.42 + (rnd() - 0.5) * 0.5, tz = zf + f * o(2.4 + rnd() * 0.5);
          box.push({ p: [tx, 0.7, tz], s: [1.1, 0.05, 0.7], c: '#e9e4d6' }); box.push({ p: [tx, 0.35, tz], s: [0.9, 0.7, 0.05], c: '#5f6368' });
          for (const [ox, oz] of [[-0.75, 0], [0.75, 0], [0, f * 0.62]]) cyl.push({ p: [tx + ox, 0.21, tz + oz], s: [0.17, 0.42, 0.17], c: rnd() < 0.5 ? '#3a3d45' : '#5f6368' }); /* patio chairs */
        }
      } else if (casual && (has(b.sign, 'Fruit', 'Convenience Store', 'Hardware', 'Corner Store', 'Wholesale', 'Parts') || b.place === 'store')) {
        // 门口摆出来的货筐
        for (let k = 0; k < 4; k++) { const cx = b.x - b.w * 0.3 + k * 0.78; box.push({ p: [cx, 0.22, zf + f * o(1.5)], s: [0.7, 0.44, 0.5], c: '#6d4c41' }); box.push({ p: [cx, 0.5, zf + f * o(1.5)], s: [0.6, 0.14, 0.42], c: FRUIT[(i + k) % FRUIT.length] }); }
      } else if (casual && has(b.sign, 'Parcel', 'Pickup')) {
        // 堆在门口的快递
        for (let k = 0; k < 7; k++) box.push({ p: [b.x - 1.6 + (k % 4) * 0.62 + rnd() * 0.1, 0.22 + Math.floor(k / 4) * 0.42, zf + f * o(1.4 + rnd() * 0.3)], s: [0.55, 0.4, 0.45], r: [0, rnd() * 0.5, 0], c: k % 3 ? '#b98a56' : '#a57543' });
      } else if (casual && rnd() < 0.6) {
        // A 字招牌
        const ax = b.x + (rnd() - 0.5) * b.w * 0.4, az = zf + f * o(2.2), c = AWNING[(i * 3) % AWNING.length];
        box.push({ p: [ax, 0.55, az - 0.16], s: [0.6, 1.1, 0.04], r: [0.28, 0, 0], c }); box.push({ p: [ax, 0.55, az + 0.16], s: [0.6, 1.1, 0.04], r: [-0.28, 0, 0], c });
      }
      // 老街区、北约克：墙上的招租红纸
      if ((district === 'village' || district === 'longhua') && b.tex === 'tan' && rnd() < 0.7) posters.push({ p: [b.x - b.w * 0.42, 1.7, zf + f * 0.16], s: [0.62, 0.8, 0.02] });
      // 地铁站门口的共享单车；太古广场 2026-04-01 起禁电动车、非机动车不许停，那里不摆
      if (b.place === 'metro' && !L.noBikes) for (let k = 0; k < 6; k++) {
        const bx = b.x - 2.2 + k * 0.85, bz = zf + f * o(3.1);
        box.push({ p: [bx, 0.62, bz], s: [0.06, 0.34, 1.05], r: [0, 0, 0], c: BIKE[k % 3] }); box.push({ p: [bx, 0.95, bz + f * 0.42], s: [0.5, 0.05, 0.05], c: '#2a2d36' });
        wheels.push({ p: [bx, 0.33, bz - 0.5], r: [0, 0, PI / 2], s: [0.33, 0.05, 0.33] }); wheels.push({ p: [bx, 0.33, bz + 0.5], r: [0, 0, PI / 2], s: [0.33, 0.05, 0.33] });
      }
    });
    const [x0, x1] = L.bounds; const h = L.half;
    if (!L.beach && !L.plain) {
      // 地砖接缝（步行街才有）
      if (!L.road) for (let x = x0; x <= x1; x += 5) joints.push({ p: [x, 0.03, 0], s: [0.05, 0.012, h * 2] });
      // 井盖
      for (let k = 0; k < 7; k++) covers.push({ p: [x0 + 6 + rnd() * (x1 - x0 - 12), 0.045, (rnd() - 0.5) * h * 1.2], s: [0.46, 1, 0.46] });
      // 分类垃圾桶：四个一组
      for (let x = x0 + 14, n = 0; x < x1 - 6; x += 42, n++) {
        const side = n % 2 ? 1 : -1, z = side * (h - 0.75);
        BINS.forEach((c, k) => { box.push({ p: [x + k * 0.62, 0.47, z], s: [0.52, 0.94, 0.52], c }); box.push({ p: [x + k * 0.62, 0.97, z], s: [0.58, 0.08, 0.58], c: '#3a3d45' }); });
      }
      // 消防栓
      for (let x = x0 + 30; x < x1; x += 55) { cyl.push({ p: [x, 0.4, -(h - 0.5)], s: [0.16, 0.8, 0.16], c: '#f2c230' }); cyl.push({ p: [x, 0.84, -(h - 0.5)], s: [0.2, 0.1, 0.2], c: '#d8362a' }); /* Toronto hydrants are yellow with a coloured cap */ }
    }
    // 头顶的电线：老街才有，横七竖八
    if (WIRED.includes(district)) {
      for (let x = x0 + 4; x < x1; x += 7 + rnd() * 6) wires.push({ p: [x, 6.4 + rnd() * 3.2, 0], s: [0.035, 0.035, h * 2 + 2], r: [0, (rnd() - 0.5) * 0.5, (rnd() - 0.5) * 0.08] });
      for (const s of [-1, 1]) for (let k = 0; k < 3; k++) wires.push({ p: [(x0 + x1) / 2, 6.8 + k * 0.35, s * (h - 0.35 - k * 0.12)], s: [x1 - x0 + 10, 0.04, 0.04] });
    }
    // 接触阴影：树、路灯、摊位、停着的电动车和汽车、站着的路人脚下各一块暗斑
    const shadows: Item[] = [];
    for (const [x, z, sc] of L.trees) shadows.push({ p: [x, 0.05, z], s: [sc * 1.5, 1, sc * 1.5] });
    for (const [x, z] of L.lamps) shadows.push({ p: [x, 0.05, z], s: [0.5, 1, 0.5] });
    for (const [x, z, r] of L.stalls) shadows.push({ p: [x, 0.05, z], r: [0, r, 0], s: [1.9, 1, 1.3] });
    for (const [x, z, r] of L.scooters) shadows.push({ p: [x, 0.05, z], r: [0, r, 0], s: [0.55, 1, 1.1] });
    if (L.road) [-48, -22, 6, 34, 58].forEach((x, i) => shadows.push({ p: [x, 0.05, (i % 2 ? -1 : 1) * (h - 2.3)], s: [2.3, 1, 1.25] }));
    L.people.filter((_, i) => !isLite() || i % 2 === 0).forEach(([x, z]) => shadows.push({ p: [x, 0.05, z], s: [0.5, 1, 0.5] }));
    // 楼脚的暗边：沿着每家店面贴地一条，靠墙深、往外淡
    const edges: Item[] = [];
    for (const b of L.blds) if (b.face !== 0) edges.push({ p: [b.x, 0.045, b.z + b.face * (b.d / 2 + 0.85)], r: [0, b.face > 0 ? 0 : PI, 0], s: [b.w + 0.4, 1, 1.7] });
    return { box, cyl, posters, wheels, wires, joints, covers, shadows, edges };
  }, [L, district]);
  const M = mats();
  const posterMat = useMemo(() => new THREE.MeshBasicMaterial({ map: textTex('#d32f2f', 'For Rent\nRoom', '#fff7e0', 128, 160) }), []);
  const jointMat = useMemo(() => new THREE.MeshLambertMaterial({ color: '#000000', transparent: true, opacity: 0.16 }), []);
  // 一条从深到浅的渐变，贴在楼脚
  const edgeMat = useMemo(() => {
    const c = document.createElement('canvas'); c.width = 4; c.height = 64; const g = c.getContext('2d')!;
    const grad = g.createLinearGradient(0, 0, 0, 64); grad.addColorStop(0, 'rgba(0,0,0,.42)'); grad.addColorStop(0.5, 'rgba(0,0,0,.14)'); grad.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = grad; g.fillRect(0, 0, 4, 64);
    return new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false });
  }, []);
  return (
    <group>
      <InstC items={d.box} />
      <InstC items={d.cyl} geo={M.cyl} />
      {d.posters.length > 0 && <Inst geo={M.box} mat={posterMat} items={d.posters} />}
      {d.wheels.length > 0 && <Inst geo={M.cyl} mat={M.dark} items={d.wheels} />}
      {d.wires.length > 0 && <Inst geo={M.box} mat={M.dark} items={d.wires} />}
      {d.joints.length > 0 && <Inst geo={M.box} mat={jointMat} items={d.joints} />}
      {d.covers.length > 0 && <Inst geo={M.disc} mat={M.dark} items={d.covers} />}
      {d.edges.length > 0 && <Inst geo={M.flat} mat={edgeMat} items={d.edges} />}
      {d.shadows.length > 0 && <Inst geo={M.disc} mat={M.shadow} items={d.shadows} />}
      {/* 太古广场禁电动车，不跑外卖电鸡；街两头的门洞照旧画 */}
      {L.noBikes ? null : <Riders L={L} />}
      <EndMouths L={L} />
    </group>
  );
}

/** 街两头那栋楼的墙上开的门洞（过街楼）：车从这里进出，不再直接穿墙。哪一头是敞开的就不画（位置和大小在 streetEnds.ts） */
function EndMouths({ L }: { L: Layout }) {
  const M = mats(); const walls = useMemo(() => endWalls(L), [L]), mouth = useMemo(() => mouthOf(L), [L]);
  const dark = useMemo(() => new THREE.MeshBasicMaterial({ color: '#0b0d12' }), []);
  if (!mouth) return null;
  return (
    <>
      {walls.map((x, i) => {
        if (x === null) return null; const s = i ? 1 : -1; /* s：从街上往洞里是哪个方向 */
        return (
          <group key={i} name="street:mouth" position={[x - s * 0.06, 0, 0]}>
            <mesh position={[0, mouth.h / 2, 0]} material={dark}><boxGeometry args={[0.1, mouth.h, mouth.w]} /></mesh>
            <mesh position={[-s * 0.2, mouth.h + 0.3, 0]} material={M.concrete}><boxGeometry args={[0.6, 0.6, mouth.w + 1.2]} /></mesh>
            {[-1, 1].map((k) => <mesh key={k} position={[-s * 0.2, mouth.h / 2, k * (mouth.w / 2 + 0.3)]} material={M.concrete}><boxGeometry args={[0.6, mouth.h, 0.6]} /></mesh>)}
          </group>
        );
      })}
    </>
  );
}

/** 来回穿梭的外卖电鸡。只是画面，不撞人 */
function Riders({ L }: { L: Layout }) {
  const refs = useRef<(THREE.Group | null)[]>([]); const walls = useMemo(() => endWalls(L), [L]);
  const list = useMemo(() => {
    if (L.beach || L.plain) return [];
    const lane = L.road ? L.half * 0.42 : Math.min(2.2, L.half * 0.3);
    return [
      { c: '#ffd23f', z: -lane, dir: 1, v: 9.5, off: 0.1 }, { c: '#29b6f6', z: lane, dir: -1, v: 8.2, off: 0.55 },
      { c: '#ffd23f', z: lane * 0.55, dir: -1, v: 10.4, off: 0.85 }, { c: '#ff8a3d', z: -lane * 0.5, dir: 1, v: 7.6, off: 0.4 },
    ].slice(0, L.road ? 4 : 3);
  }, [L]);
  useFrame((st) => {
    const [x0, x1] = L.bounds, span = x1 - x0 + 40;
    list.forEach((r, i) => {
      const g = refs.current[i]; if (!g) return;
      const t = ((st.clock.elapsedTime * r.v) / span + r.off) % 1;
      const x = r.dir > 0 ? x0 - 20 + t * span : x1 + 20 - t * span; g.visible = shownAt(walls, x, STREET_HALF.scooter); /* 整辆进了门洞就不画 */
      g.position.set(x, 0, r.z + Math.sin(st.clock.elapsedTime * 0.7 + i) * 0.25);
    });
  });
  return <>{list.map((r, i) => <group key={i} ref={(g) => { refs.current[i] = g; }} rotation={[0, r.dir > 0 ? PI / 2 : -PI / 2, 0]}><Scooter color={r.c} scale={0.8} /></group>)}</>;
}

export type { V3 };

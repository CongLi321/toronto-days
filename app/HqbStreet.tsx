'use client';
// What Pacific Mall's street gets on top of the usual: the tiny lit booths along the front of the mall wings, the band above each wing's sign, the atrium entrance
// (white pylons, peaked glass roof, the red PACIFIC MALL letters), the parking lot full of cars across the front drive, shoppers at the doors with their purchases,
// and two people who walk the sidewalks pulling a suitcase and pushing a cart.
// Where everything stands, how big and what colour is all in hqbLook.ts (pure, tested); this file only draws it and decides no numbers of its own.
// None of it collides: like awnings and crates on other streets, players and residents pass through. Only a layout with `bays` mounts this (one line in Street.tsx).
import { Suspense, useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { mats } from './CityExtras';
import { textTex } from './night';
import { isLite } from './lite';
import Person, { lookOf } from './Person';
import { Body } from './Interior';
import type { Layout } from './layouts';
import type { Stand } from './roomKit';
import { bayBoxes, baySigns, carriers, mallArt, parkingLot, pullers, subSigns, type HBox, type HSign } from './hqbLook';

const PI = Math.PI;

/**
 * 一批带颜色的方块，一次绘制（写法照 StreetDeco.tsx 的 InstC，它没导出）。lit 为真时不受光、自己发亮（灯箱墙、台面亮边、号牌、灯泡），白天晚上一个样。
 * 方块都是轴对齐的，所以只摆位置和大小，不转。
 */
function InstC({ items, lit }: { items: HBox[]; lit?: boolean }) {
  const mesh = useMemo(() => {
    const mat = lit ? new THREE.MeshBasicMaterial({ color: '#ffffff' }) : new THREE.MeshLambertMaterial({ color: '#ffffff' });
    const m = new THREE.InstancedMesh(mats().box, mat, Math.max(1, items.length));
    const d = new THREE.Object3D(), col = new THREE.Color();
    items.forEach((it, i) => { d.position.set(...it.p); d.scale.set(...it.s); d.updateMatrix(); m.setMatrixAt(i, d.matrix); m.setColorAt(i, col.set(it.c)); });
    m.count = items.length; m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true; m.frustumCulled = false; return m;
  }, [items, lit]);
  /* 材质是这里新建的，卸载时自己放掉；方块的几何体是全城共用的那一份，不放 */
  useEffect(() => () => { (mesh.material as THREE.Material).dispose(); mesh.dispose(); }, [mesh]);
  return <primitive object={mesh} />;
}

/** 一块字牌（副招牌、摊棚的号）：一张平面贴一张字的贴图。贴图按字牌的宽高比开，字才不会被压扁 */
function Sign({ s }: { s: HSign }) {
  const tex = useMemo(() => { const th = s.h < 0.5 ? 64 : 96; return textTex(s.bg, s.text, s.fg, Math.min(2048, Math.max(64, Math.round((th * s.w) / s.h))), th); }, [s]);
  useEffect(() => () => tex.dispose(), [tex]);
  return <mesh position={s.p} rotation={[0, s.ry, 0]}><planeGeometry args={[s.w, s.h]} /><meshBasicMaterial map={tex} /></mesh>;
}

/**
 * 临街档口头上那一排亮招牌（档口号 + 卖什么，三十几块）：字全画进一张贴图，牌子拼成一个网格，一次绘制（一块一个网格就是三十几次，手机上吃不消）。
 * 牌子都一样大（hqbLook 的 BAY_SIGN），所以贴图里每格一样宽高、和牌子一个比例，字不变形；同样的字只画一格。
 */
function SignSheet({ list }: { list: HSign[] }) {
  const made = useMemo(() => {
    if (!list.length) return null;
    const keys = [...new Set(list.map((s) => `${s.bg}|${s.fg}|${s.text}`))], ch = 64, cw = Math.round((ch * list[0].w) / list[0].h);
    const cols = Math.max(1, Math.floor(2048 / cw)), rows = Math.ceil(keys.length / cols), W = cols * cw, H = rows * ch;
    const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d')!;
    keys.forEach((key, i) => {
      const [bg, fg, text] = key.split('|'), x = (i % cols) * cw, y = Math.floor(i / cols) * ch;
      g.fillStyle = bg; g.fillRect(x, y, cw, ch); g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle';
      /* 字号先按格高的六成，量一下太宽就缩：「103 固态硬盘」和「102 芯片」一样塞得下 */
      let size = Math.round(ch * 0.6); g.font = `bold ${size}px "PingFang SC","Microsoft YaHei",sans-serif`; const tw = g.measureText(text).width;
      if (tw > cw * 0.9) { size = Math.floor((size * cw * 0.9) / tw); g.font = `bold ${size}px "PingFang SC","Microsoft YaHei",sans-serif`; }
      g.fillText(text, x + cw / 2, y + ch / 2);
    });
    const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
    const parts = list.map((s) => {
      const i = keys.indexOf(`${s.bg}|${s.fg}|${s.text}`), col = i % cols, row = Math.floor(i / cols), q = new THREE.PlaneGeometry(s.w, s.h), uv = q.getAttribute('uv');
      /* 贴图默认上下翻：画布第 row 行在 v = 1 − row × ch / H 往下那一格 */
      for (let k = 0; k < uv.count; k++) uv.setXY(k, ((col + uv.getX(k)) * cw) / W, 1 - ((row + 1 - uv.getY(k)) * ch) / H);
      q.rotateY(s.ry); q.translate(...s.p); return q;
    });
    const geo = mergeGeometries(parts); parts.forEach((q) => q.dispose());
    return { geo, tex, mat: new THREE.MeshBasicMaterial({ map: tex }) };
  }, [list]);
  /* 贴图、网格、材质都是这里建的，卸载时自己放掉 */
  useEffect(() => () => { if (made) { made.geo.dispose(); made.tex.dispose(); made.mat.dispose(); } }, [made]);
  return made ? <mesh geometry={made.geo} material={made.mat} /> : null;
}

/** 一小块：位置（米，相对走路的人：x 右手边是负、z 前）、大小、颜色、绕 x 斜多少 */
type Bit = [number, number, number, number, number, number, string, number?];
/* 拉杆箱在身后：箱身立在地上；拉杆从箱顶斜向人的手（rx 为正，杆的上端往人这边歪） */
const CASE: Bit[] = [[0, 0.3, -0.5, 0.36, 0.5, 0.22, '#1565c0'], [0, 0.75, -0.38, 0.03, 0.5, 0.03, '#22252b', 0.35]];
/* 推车在身前：一块黑的底盘当轮子、蓝底板、两只摞着的纸箱（压在底板上）、靠人这头一根横把手和两根立杆 */
const CART: Bit[] = [
  [0, 0.06, 0.75, 0.56, 0.12, 0.8, '#2b2f36'], [0, 0.15, 0.75, 0.6, 0.05, 0.9, '#3d85c6'],
  [0, 0.375, 0.75, 0.5, 0.4, 0.45, '#c9a36b'], [0, 0.775, 0.75, 0.5, 0.4, 0.45, '#b98f62'],
  [0, 0.95, 0.28, 0.5, 0.04, 0.04, '#8a9099'], [-0.24, 0.56, 0.3, 0.03, 0.78, 0.03, '#8a9099'], [0.24, 0.56, 0.3, 0.03, 0.78, 0.03, '#8a9099'],
];
/** 把几块拼成一个网格、颜色写进顶点：一只箱子、一辆车各只画一次，不是一块一次（手机上省绘制） */
function kit(bits: Bit[]): THREE.BufferGeometry {
  const col = new THREE.Color();
  const parts = bits.map(([x, y, z, sx, sy, sz, c, rx]) => {
    const g = new THREE.BoxGeometry(sx, sy, sz); if (rx) g.rotateX(rx); g.translate(x, y, z);
    col.set(c); const n = g.getAttribute('position').count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) a.set([col.r, col.g, col.b], i * 3);
    g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g;
  });
  const out = mergeGeometries(parts); parts.forEach((g) => g.dispose());
  out.userData.own = true; /* 手工建的几何体：切场景时 SceneRoot 认这个标记放掉它 */
  return out;
}

/**
 * 门口拿着货的人：站着不动、面朝楼，手里纸箱、袋子、手机轮着来（拿纸箱的穿深色衣服戴工帽）。
 * 用 Interior.tsx 的 Body：手里的东西挂在手的骨头上。stand 在 useMemo 里一次建好——Body 挂东西那段按对象认，每次渲染新建一个就会摘了又挂。
 */
function Carriers({ L }: { L: Layout }) {
  const list = useMemo(() => carriers(L, isLite()).map((c, k) => { const stand: Stand = { x: 0, z: 0, hold: c.hold, wear: c.wear, hat: c.hat }; return { x: c.x, z: c.z, ry: c.ry, stand, look: lookOf(60 + k) }; }), [L]);
  return <>{list.map((c, k) => (
    <group key={k} position={[c.x, 0, c.z]} rotation={[0, c.ry, 0]}>
      <Body s={c.stand} look={c.look} idle="Idle" />
      <mesh geometry={mats().disc} material={mats().shadow} position={[0, 0.05, 0]} scale={0.5} />
    </group>
  ))}</>;
}

/**
 * 沿整条街来回走的两个人：一个拖拉杆箱（来扫货的客商），一个推一车纸箱（跑腿的）。省电模式只留拖箱子的（hqbLook 定）。
 * 写法照 Street.tsx 的 Walkers：每帧算到了哪、走到头转身。off 当作这一趟来回里已经走了多少米，两个人就不会同时从街头出发。
 */
function Pullers({ L }: { L: Layout }) {
  const list = useMemo(() => pullers(L, isLite()), [L]);
  const refs = useRef<(THREE.Group | null)[]>([]);
  const gear = useMemo(() => ({ case: kit(CASE), cart: kit(CART), mat: new THREE.MeshLambertMaterial({ vertexColors: true }) }), []);
  useEffect(() => () => { gear.case.dispose(); gear.cart.dispose(); gear.mat.dispose(); }, [gear]);
  useFrame((st) => {
    list.forEach((w, i) => {
      const g = refs.current[i]; if (!g) return;
      const span = Math.max(0.1, w.x1 - w.x0), loop = span * 2, u = (((w.off + st.clock.elapsedTime * w.v) % loop) + loop) % loop, fwd = u < span;
      g.position.set(w.x0 + (fwd ? u : loop - u), 0, w.z); g.rotation.y = fwd ? PI / 2 : -PI / 2; /* 人模型朝 +z：转 +90° 朝 +x 走，转 -90° 往回走 */
    });
  });
  return <>{list.map((w, k) => (
    <group key={k} ref={(el) => { refs.current[k] = el; }} position={[w.x0, 0, w.z]} rotation={[0, PI / 2, 0]}>
      <Person look={lookOf(80 + k)} anim="Walk" scale={0.39} />
      <mesh geometry={w.kind === 'case' ? gear.case : gear.cart} material={gear.mat} />
      <mesh geometry={mats().disc} material={mats().shadow} position={[0, 0.05, 0]} scale={0.5} />
    </group>
  ))}</>;
}

/** Pacific Mall's booths, mall front, parking lot, signs and shoppers. The boxes take two draw calls (lit by the sun / glowing), the booth signs one, every other sign one, each person one plus what they hold */
export default function HqbStreet({ L }: { L: Layout }) {
  const d = useMemo(() => {
    const bay = bayBoxes(L), mall = mallArt(L), lot = parkingLot(L);
    return { solid: [...bay.solid, ...mall.solid, ...lot.solid], lit: [...bay.lit, ...lot.lit], signs: [...subSigns(L), ...mall.signs, ...lot.signs], bays: baySigns(L) };
  }, [L]);
  return (
    <group>
      <InstC items={d.solid} />
      <InstC items={d.lit} lit />
      <SignSheet list={d.bays} />
      {d.signs.map((s, i) => <Sign key={i} s={s} />)}
      {/* the people models have to download first: everything else draws meanwhile */}
      <Suspense fallback={null}><Carriers L={L} /><Pullers L={L} /></Suspense>
    </group>
  );
}
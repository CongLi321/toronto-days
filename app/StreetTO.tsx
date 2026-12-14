'use client';
// The things that make a street read as Toronto: sidewalks and curbs, streetcar tracks with a red TTC streetcar,
// blue street-name blades at the corners, Canadian flags on the lamp posts, a TTC stop, a red mailbox,
// the CN Tower on the skyline, and green highway signs (401, 407, QEW …) where a highway is nearby.
// Everything here is scenery: nothing collides. What a street gets is decided by its layout (app/streets/<id>.ts).
import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { B, mats } from './CityExtras';
import { textTex } from './night';
import { FLAG_H, FLAG_W, drawFlag } from './flagSpec';
import { endWalls, shownAt } from './streetEnds';
import type { Layout } from './layouts';

const PI = Math.PI;
/** One shared maple-leaf flag texture */
let flagTex: THREE.CanvasTexture | null = null;
const flag = () => { if (!flagTex) { const c = document.createElement('canvas'); c.width = 256; c.height = 128; drawFlag(c.getContext('2d')!, 256); flagTex = new THREE.CanvasTexture(c); flagTex.colorSpace = THREE.SRGBColorSpace; } return flagTex; };
/** The Stars and Stripes, for the one street across the border (Buffalo): 13 stripes, a blue canton with rows of white dots for stars */
let usTex: THREE.CanvasTexture | null = null;
const usFlag = () => {
  if (!usTex) {
    const c = document.createElement('canvas'); c.width = 247; c.height = 130; const g = c.getContext('2d')!;
    for (let i = 0; i < 13; i++) { g.fillStyle = i % 2 ? '#ffffff' : '#b22234'; g.fillRect(0, i * 10, 247, 10); }
    g.fillStyle = '#3c3b6e'; g.fillRect(0, 0, 99, 70); g.fillStyle = '#ffffff';
    for (let r = 0; r < 9; r++) for (let k = 0; k < (r % 2 ? 5 : 6); k++) { g.beginPath(); g.arc(8.2 + k * 16.5 + (r % 2 ? 8.25 : 0), 7 + r * 7, 2.6, 0, 6.3); g.fill(); }
    usTex = new THREE.CanvasTexture(c); usTex.colorSpace = THREE.SRGBColorSpace;
  }
  return usTex;
};
const lam = (c: string) => <meshLambertMaterial color={c} />;
/** How wide the sidewalk is on each side of this street (0 = none) */
export const sidewalkOf = (L: Layout): number => (L.spot || L.beach ? 0 : L.sidewalk ?? (L.road ? Math.min(2.6, L.half * 0.3) : 0));

/** A Toronto street-name sign: a pole with two blue blades at right angles */
function StreetSign({ x, z, main, cross }: { x: number; z: number; main: string; cross: string }) {
  const tm = useMemo(() => textTex('#1b4f9c', main, '#ffffff', 384, 80), [main]), tc = useMemo(() => textTex('#1b4f9c', cross, '#ffffff', 384, 80), [cross]);
  return (
    <group position={[x, 0, z]}>
      <mesh position={[0, 2.3, 0]}><cylinderGeometry args={[0.06, 0.06, 4.6, 8]} />{lam('#8d9399')}</mesh>
      {/* the blade for the street you are on runs along it; the cross street's blade sits above, at right angles */}
      <mesh position={[0, 4.05, 0]}><planeGeometry args={[2.4, 0.5]} /><meshBasicMaterial map={tm} side={THREE.DoubleSide} /></mesh>
      <mesh position={[0, 4.6, 0]} rotation={[0, PI / 2, 0]}><planeGeometry args={[2.4, 0.5]} /><meshBasicMaterial map={tc} side={THREE.DoubleSide} /></mesh>
    </group>
  );
}

/** The red-and-white TTC streetcar, running back and forth along the tracks (scenery only) */
function Streetcar({ L, z, dir, off }: { L: Layout; z: number; dir: 1 | -1; off: number }) {
  const ref = useRef<THREE.Group>(null!); const walls = useMemo(() => endWalls(L), [L]);
  const dest = useMemo(() => textTex('#111318', L.street ? L.street.toUpperCase() : 'TTC', '#ffb300', 256, 64), [L.street]);
  useFrame((st) => {
    const g = ref.current; if (!g) return; const [x0, x1] = L.bounds, span = x1 - x0 + 90, t = ((st.clock.elapsedTime * 6.5) / span + off) % 1;
    const x = dir > 0 ? x0 - 45 + t * span : x1 + 45 - t * span; g.position.set(x, 0, z); g.visible = shownAt(walls, x, 8);
  });
  return (
    <group ref={ref} rotation={[0, dir > 0 ? 0 : PI, 0]}>
      <mesh position={[0, 1.25, 0]}><boxGeometry args={[15, 1.5, 2.5]} />{lam('#d3222a')}</mesh>
      <mesh position={[0, 2.45, 0]}><boxGeometry args={[15, 0.9, 2.5]} />{lam('#f4f4f1')}</mesh>
      <mesh position={[0, 2.3, 0]}><boxGeometry args={[14.2, 0.9, 2.56]} />{lam('#1d2530')}</mesh>
      <mesh position={[0, 3.05, 0]}><boxGeometry args={[14.6, 0.3, 2.3]} />{lam('#9aa1a8')}</mesh>
      <mesh position={[0, 0.42, 0]}><boxGeometry args={[14, 0.5, 2.2]} />{lam('#2a2d33')}</mesh>
      {/* the destination sign on the nose, the pole up to the wire */}
      <mesh position={[7.52, 2.6, 0]} rotation={[0, PI / 2, 0]}><planeGeometry args={[1.9, 0.48]} /><meshBasicMaterial map={dest} /></mesh>
      <mesh position={[-3, 4.3, 0]} rotation={[0, 0, 0.5]}><boxGeometry args={[0.08, 2.9, 0.08]} />{lam('#3a3d45')}</mesh>
    </group>
  );
}

/** The CN Tower far away on the skyline */
function FarCN({ at }: { at: [number, number] }) {
  const m = useMemo(() => new THREE.MeshLambertMaterial({ color: '#c9ccce', fog: false }), []), d = useMemo(() => new THREE.MeshLambertMaterial({ color: '#4b5661', fog: false }), []), r = useMemo(() => new THREE.MeshBasicMaterial({ color: '#ff5252', fog: false }), []);
  return (
    <group position={[at[0], 0, at[1]]} name="street:cn-tower">
      <mesh position={[0, 100, 0]} material={m}><cylinderGeometry args={[3, 8, 200, 6]} /></mesh>
      <mesh position={[0, 203, 0]} material={m}><cylinderGeometry args={[12, 7, 8, 20]} /></mesh>
      <mesh position={[0, 209, 0]} material={d}><cylinderGeometry args={[12.4, 12.4, 5, 20]} /></mesh>
      <mesh position={[0, 213.5, 0]} material={m}><cylinderGeometry args={[9, 12, 4, 20]} /></mesh>
      <mesh position={[0, 240, 0]} material={m}><cylinderGeometry args={[2, 3.4, 50, 8]} /></mesh>
      <mesh position={[0, 295, 0]} material={m}><cylinderGeometry args={[0.5, 1.6, 60, 6]} /></mesh>
      <mesh position={[0, 326, 0]} material={r}><sphereGeometry args={[1.6, 8, 6]} /></mesh>
    </group>
  );
}

/** A highway you can see from the street: the elevated deck behind the buildings with a green overhead sign, and a trailblazer shield at the corner */
function Highway({ L, num, to }: { L: Layout; num: string; to: string }) {
  const big = useMemo(() => textTex('#0b6b3a', `${num}  ${to}`, '#ffffff', 512, 128), [num, to]);
  const shield = useMemo(() => textTex('#ffffff', num, '#111111', 128, 128), [num]);
  const cars = useRef<(THREE.Mesh | null)[]>([]);
  useFrame((st) => { cars.current.forEach((c, i) => { if (!c) return; const dir = i % 2 ? 1 : -1, t = ((st.clock.elapsedTime * (0.05 + (i % 3) * 0.012) + i * 0.17) % 1); c.position.x = dir > 0 ? -140 + t * 280 : 140 - t * 280; }); });
  const zh = -(L.half + 46);
  return (
    <group name="street:highway">
      {/* the deck: a long concrete bridge with a guard rail, on piers */}
      <mesh position={[0, 11, zh]}><boxGeometry args={[300, 1.4, 16]} />{lam('#b9b7b0')}</mesh>
      <mesh position={[0, 12.3, zh + 8]}><boxGeometry args={[300, 1.2, 0.5]} />{lam('#d8d6cf')}</mesh>
      {[-120, -80, -40, 0, 40, 80, 120].map((x) => <mesh key={x} position={[x, 5.2, zh]}><boxGeometry args={[2.4, 10.4, 9]} />{lam('#a8a69f')}</mesh>)}
      {['#e53935', '#f5f5f5', '#1e88e5', '#263238', '#fbc02d', '#9e9e9e'].map((c, i) => <mesh key={i} ref={(el) => { cars.current[i] = el; }} position={[0, 12.6, zh + (i % 2 ? 3 : -3)]}><boxGeometry args={[4.4, 1.5, 2]} />{lam(c)}</mesh>)}
      {/* the green overhead sign on a gantry over the deck, facing the street */}
      <mesh position={[30, 19, zh + 8.4]}><planeGeometry args={[30, 7.5]} /><meshBasicMaterial map={big} /></mesh>
      <mesh position={[30, 17.5, zh + 8.1]}><boxGeometry args={[32, 10, 0.4]} />{lam('#59615f')}</mesh>
      {[14.5, 45.5].map((x) => <mesh key={x} position={[x, 14.5, zh + 8]}><boxGeometry args={[0.6, 7, 0.6]} />{lam('#8d9399')}</mesh>)}
      {/* the shield on a post at the east corner: "this way to the highway" */}
      <group position={[L.bounds[1] - 5, 0, -(L.half - 0.7)]}>
        <mesh position={[0, 1.6, 0]}><cylinderGeometry args={[0.05, 0.05, 3.2, 8]} />{lam('#8d9399')}</mesh>
        <mesh position={[0, 3.25, 0.05]}><planeGeometry args={[0.9, 0.9]} /><meshBasicMaterial map={shield} /></mesh>
        <mesh position={[0, 2.5, 0.05]}><planeGeometry args={[0.9, 0.36]} /><meshBasicMaterial color="#0b6b3a" /></mesh>
      </group>
    </group>
  );
}

export default function StreetTO({ L }: { L: Layout }) {
  const M = mats(); const sw = sidewalkOf(L), [x0, x1] = L.bounds, len = x1 - x0 + 28, mid = (x0 + x1) / 2, h = L.half;
  const walk = useMemo(() => new THREE.MeshLambertMaterial({ color: '#c9c5bb' }), []), curb = useMemo(() => new THREE.MeshLambertMaterial({ color: '#9d9a93' }), []);
  const rail = useMemo(() => new THREE.MeshLambertMaterial({ color: '#4a4d55' }), []), bed = useMemo(() => new THREE.MeshLambertMaterial({ color: '#8b8992' }), []);
  const flagMat = useMemo(() => new THREE.MeshBasicMaterial({ map: L.usFlags ? usFlag() : flag(), side: THREE.DoubleSide }), [L.usFlags]);
  const stopTex = useMemo(() => textTex('#d3222a', 'TTC', '#ffffff', 128, 64), []);
  if (L.spot) return null;
  const main = L.street || '', cross = L.cross || ['', ''];
  return (
    <group name="street:toronto">
      {/* sidewalks: a raised concrete strip on each side, a darker curb where it meets the roadway */}
      {sw > 0 && [-1, 1].map((s) => (
        <group key={s}>
          <B p={[mid, 0.05, s * (h - sw / 2)]} s={[len, 0.1, sw]} m={walk} />
          <B p={[mid, 0.06, s * (h - sw)]} s={[len, 0.12, 0.18]} m={curb} />
          {/* expansion joints every few metres */}
          {Array.from({ length: Math.floor(len / 6) }, (_, i) => <B key={i} p={[x0 - 14 + i * 6, 0.102, s * (h - sw / 2)]} s={[0.05, 0.004, sw]} m={curb} />)}
        </group>
      ))}
      {/* streetcar tracks: two pairs of rails set in a concrete strip, the wire overhead on span wires */}
      {L.streetcar && (
        <group>
          <B p={[mid, 0.03, 0]} s={[len, 0.03, 6.4]} m={bed} />
          {[-2.35, -0.9, 0.9, 2.35].map((z) => <B key={z} p={[mid, 0.05, z]} s={[len, 0.04, 0.09]} m={rail} />)}
          {[-1.62, 1.62].map((z) => <B key={z} p={[mid, 6.3, z]} s={[len, 0.03, 0.03]} m={M.dark} />)}
          {Array.from({ length: Math.max(2, Math.floor((x1 - x0) / 30)) }, (_, i) => <B key={i} p={[x0 + 12 + i * 30, 6.5, 0]} s={[0.03, 0.03, h * 2]} m={M.dark} />)}
          <Streetcar L={L} z={1.62} dir={1} off={0.1} /><Streetcar L={L} z={-1.62} dir={-1} off={0.62} />
        </group>
      )}
      {/* street-name blades at both ends */}
      {main && <><StreetSign x={x0 + 2.2} z={-(h - 0.7)} main={main} cross={cross[0] || main} /><StreetSign x={x1 - 2.2} z={h - 0.7} main={main} cross={cross[1] || main} /></>}
      {/* Canadian flags: a banner on every other lamp post, and one flag on a tall pole near the west end */}
      {(!L.noFlags || L.usFlags) && L.lamps.filter((_, i) => i % 2 === 0).map(([x, z, r], i) => (
        <mesh key={i} position={[x + 0.55, 4.9, z + Math.cos(r) * 0.25]} rotation={[0, 0, 0]} material={flagMat}><planeGeometry args={[0.9, (0.9 * FLAG_H) / FLAG_W]} /></mesh>
      ))}
      {(!L.noFlags || L.usFlags) && (
        <group position={[x0 + 9, 0, -(h - 0.8)]}>
          <mesh position={[0, 4.5, 0]}><cylinderGeometry args={[0.07, 0.1, 9, 8]} />{lam('#e8eaec')}</mesh>
          <mesh position={[1.45, 8.1, 0]} material={flagMat}><planeGeometry args={[2.8, 1.4]} /></mesh>
        </group>
      )}
      {/* a TTC stop pole and a red Canada Post mailbox on the south sidewalk, newspaper boxes beside it */}
      {sw > 0 && (
        <group position={[mid - 8, 0, h - 0.75]}>
          <mesh position={[0, 1.5, 0]}><cylinderGeometry args={[0.05, 0.05, 3, 8]} />{lam('#f4f4f1')}</mesh>
          <mesh position={[0, 2.75, 0]} rotation={[0, PI, 0]}><planeGeometry args={[0.6, 0.6]} /><meshBasicMaterial map={stopTex} side={THREE.DoubleSide} /></mesh>
          <mesh position={[0, 2.2, 0]}><boxGeometry args={[0.12, 0.5, 0.12]} />{lam('#d3222a')}</mesh>
          <mesh position={[3, 0.6, 0.1]}><boxGeometry args={[0.6, 1.2, 0.55]} />{lam('#d3222a')}</mesh>
          <mesh position={[3, 1.25, 0.1]}><boxGeometry args={[0.66, 0.14, 0.6]} />{lam('#a51b22')}</mesh>
          {['#1e6fd9', '#f2c230', '#2e7d32'].map((c, i) => <mesh key={c} position={[4.2 + i * 0.5, 0.5, 0.15]}><boxGeometry args={[0.42, 1, 0.42]} />{lam(c)}</mesh>)}
        </group>
      )}
      {L.cnTower && <FarCN at={L.cnTower} />}
      {L.highway && <Highway L={L} num={L.highway.num} to={L.highway.to} />}
    </group>
  );
}

'use client';
// Block-art scenery for four streets (each is one `landmark` value in its layout, drawn from Street.tsx):
//   'leuty'     Woodbine Beach — the boardwalk planks, the Leuty Lifeguard Station, lifeguard chairs, beach-volleyball courts
//   'pickering' Pickering Village — a heritage brick church with a steeple, and the strip of beach below the lakeside railing
//   'guild'     Guild Park — lawns, the Greek Theatre (stone columns and arches saved from demolished buildings), a free-standing arch, fragments
//   'outlets'   Buffalo, USA — the outlet mall's pylon sign and parking lot, a gas-price sign, the I-190 signs on the embankment
// Scenery only: nothing here collides, and everything stands outside the walkable area or overhead.
import { useMemo } from 'react';
import * as THREE from 'three';
import { Inst, mats, type Item } from './CityExtras';
import { textTex } from './night';
import type { Layout } from './layouts';

const PI = Math.PI;
type V = [number, number, number];
/** A coloured box */
const Bx = ({ p, s, c, r }: { p: V; s: V; c: string; r?: V }) => <mesh position={p} rotation={r}><boxGeometry args={s} /><meshLambertMaterial color={c} /></mesh>;
/** A gable roof: a triangular prism, ridge along z, `w` wide at the eaves, `h` high, `d` long; `p` is the middle of the eaves line */
const Gable = ({ p, w, h, d, c }: { p: V; w: number; h: number; d: number; c: string }) => (
  <mesh position={[p[0], p[1] + h / 3, p[2]]} rotation={[-PI / 2, 0, 0]} scale={[w / 1.732, 1, h / 1.5]}><cylinderGeometry args={[1, 1, d, 3]} /><meshLambertMaterial color={c} flatShading /></mesh>
);
/** A sign face that can be read from both sides (the two faces look along ±x) */
function Panel({ p, w, h, tex }: { p: V; w: number; h: number; tex: THREE.Texture }) {
  return (
    <group position={p}>
      <Bx p={[0, 0, 0]} s={[0.4, h + 0.3, w + 0.3]} c="#2b2e35" />
      <mesh position={[-0.21, 0, 0]} rotation={[0, -PI / 2, 0]}><planeGeometry args={[w, h]} /><meshBasicMaterial map={tex} /></mesh>
      <mesh position={[0.21, 0, 0]} rotation={[0, PI / 2, 0]}><planeGeometry args={[w, h]} /><meshBasicMaterial map={tex} /></mesh>
    </group>
  );
}

/** Woodbine Beach */
export function LeutyBeach({ L }: { L: Layout }) {
  const M = mats(); const [x0, x1] = L.bounds, mid = (x0 + x1) / 2, len = x1 - x0 + 40, h = L.half;
  const seam = useMemo(() => new THREE.MeshLambertMaterial({ color: '#7d5f3f' }), []);
  const seams = useMemo<Item[]>(() => Array.from({ length: Math.floor(len / 1.5) }, (_, i) => ({ p: [x0 - 20 + i * 1.5, 0.062, -h + 2.25] as V, s: [0.06, 0.01, 4.5] as V })), [x0, len, h]);
  return (
    <group name="street:leuty">
      {/* sand well past both ends of the walk, so the beach does not stop at the last pavilion */}
      <Bx p={[mid, 0.012, 0]} s={[420, 0.02, h * 2]} c={L.paving} />
      {/* the boardwalk: planks laid across, along the park side */}
      <Bx p={[mid, 0.03, -h + 2.25]} s={[len, 0.06, 4.5]} c="#b08a5e" />
      <Bx p={[mid, 0.05, -h + 4.55]} s={[len, 0.1, 0.16]} c="#8a6a47" />
      <Inst geo={M.box} mat={seam} items={seams} />
      {/* beach-volleyball courts on a sand patch in the gap between the pavilions */}
      <Bx p={[-10, 0.02, -(h + 7.5)]} s={[19, 0.03, 14]} c="#ead7a4" />
      {[-14.5, -5.5].map((x) => (
        <group key={x} position={[x, 0, -(h + 7.5)]}>
          {[-3.6, 3.6].map((z) => <Bx key={z} p={[0, 1.25, z]} s={[0.12, 2.5, 0.12]} c="#f4f4f1" />)}
          <mesh position={[0, 1.95, 0]}><boxGeometry args={[0.04, 0.9, 7.2]} /><meshLambertMaterial color="#ffffff" transparent opacity={0.55} /></mesh>
          <Bx p={[0, 2.42, 0]} s={[0.07, 0.07, 7.2]} c="#d3222a" />
          <mesh position={[1.6, 0.15, 1.2]}><sphereGeometry args={[0.14, 10, 8]} /><meshLambertMaterial color="#fdd835" /></mesh>
        </group>
      ))}
      {/* lifeguard chairs at the waterline: tall white stands with a red rescue can and a flag */}
      {[-24, 28].map((x) => (
        <group key={x} position={[x, 0, h + 0.4]}>
          {[[-0.6, -0.6], [0.6, -0.6], [-0.6, 0.6], [0.6, 0.6]].map(([a, b], i) => <Bx key={i} p={[a, 1.15, b]} s={[0.1, 2.3, 0.1]} c="#f7f5ef" />)}
          <Bx p={[0, 2.3, 0]} s={[1.5, 0.1, 1.5]} c="#f7f5ef" /><Bx p={[0, 2.95, -0.7]} s={[1.5, 1.2, 0.08]} c="#f7f5ef" />
          <Bx p={[0, 2.7, 0.1]} s={[0.9, 0.5, 0.7]} c="#d3222a" /><Bx p={[0.7, 3.8, -0.7]} s={[0.05, 1.6, 0.05]} c="#8d9399" />
          <Bx p={[0.7, 4.35, -0.4]} s={[0.04, 0.45, 0.6]} c="#d3222a" /><Bx p={[0.7, 3.95, -0.4]} s={[0.04, 0.35, 0.6]} c="#fdd835" />
        </group>
      ))}
      {/* the Leuty Lifeguard Station: a white clapboard hut on the sand with a red roof and a lookout cupola */}
      <group position={[x1 + 12, 0, 1.5]}>
        <Bx p={[0, 0.45, 0]} s={[9.6, 0.3, 7]} c="#c9b998" />
        {[[-4.4, -3.1], [4.4, -3.1], [-4.4, 3.1], [4.4, 3.1], [0, -3.1], [0, 3.1]].map(([a, b], i) => <Bx key={i} p={[a, 1.9, b]} s={[0.16, 2.6, 0.16]} c="#f7f5ef" />)}
        <Bx p={[0, 2.1, 0]} s={[7.6, 3, 5]} c="#f7f5ef" />
        {[-2.4, 0, 2.4].map((z) => <Bx key={z} p={[-3.82, 2.3, z * 0.8]} s={[0.06, 1.2, 1.3]} c="#3d4a57" />)}
        <Bx p={[0, 1, 0]} s={[7.7, 0.5, 5.1]} c="#2f6b4f" />
        <mesh position={[0, 4.65, 0]} rotation={[0, PI / 4, 0]} scale={[1.2, 1, 0.9]}><coneGeometry args={[6.4, 2.1, 4]} /><meshLambertMaterial color="#b23a2e" flatShading /></mesh>
        <Bx p={[0, 6.2, 0]} s={[2.4, 1.5, 2.4]} c="#f7f5ef" /><Bx p={[0, 6.3, 0]} s={[2.46, 0.7, 2.46]} c="#3d4a57" /><Bx p={[0, 6.3, 0]} s={[2.5, 0.12, 2.5]} c="#f7f5ef" />
        <mesh position={[0, 7.6, 0]} rotation={[0, PI / 4, 0]}><coneGeometry args={[2.2, 1.3, 4]} /><meshLambertMaterial color="#b23a2e" flatShading /></mesh>
        <Bx p={[0, 9, 0]} s={[0.07, 1.8, 0.07]} c="#8d9399" />
        {/* a rescue rowboat pulled up beside it */}
        <Bx p={[-1, 0.45, 5.2]} s={[4.2, 0.7, 1.4]} c="#d3222a" /><Bx p={[-1, 0.78, 5.2]} s={[4.3, 0.1, 1.5]} c="#f7f5ef" />
      </group>
    </group>
  );
}

/** Pickering Village */
export function PickeringChurch({ L }: { L: Layout }) {
  const h = L.half, brick = '#9a5a45', stone = '#d8d0c0', dark = '#2f3640';
  return (
    <group name="street:pickering">
      {/* the church: square tower with a spire toward the street, the nave behind it */}
      <group position={[L.bounds[1] + 10, 0, -(h + 7)]}>
        <Bx p={[0, 0.02, 3]} s={[2.4, 0.04, 6.4]} c="#d8cdb4" />
        <Bx p={[0, 6.5, 0]} s={[4.4, 13, 4.4]} c={brick} /><Bx p={[0, 0.5, 0]} s={[4.7, 1, 4.7]} c={stone} /><Bx p={[0, 13.15, 0]} s={[4.9, 0.4, 4.9]} c={stone} />
        <Bx p={[0, 1.5, 2.22]} s={[1.7, 2.9, 0.1]} c="#5d3a26" /><Bx p={[0, 3.2, 2.22]} s={[2.1, 0.3, 0.14]} c={stone} />
        <Bx p={[0, 6, 2.22]} s={[1, 2.4, 0.1]} c={dark} /><Bx p={[0, 7.3, 2.22]} s={[1.3, 0.25, 0.14]} c={stone} />
        {[[0, 2.22, 1.5, 0.1], [0, -2.22, 1.5, 0.1], [2.22, 0, 0.1, 1.5], [-2.22, 0, 0.1, 1.5]].map(([x, z, sx, sz], i) => <Bx key={i} p={[x, 10.6, z]} s={[sx, 2.2, sz]} c={dark} />)}
        <mesh position={[0, 18, 0]} rotation={[0, PI / 4, 0]}><coneGeometry args={[3.2, 9.4, 4]} /><meshLambertMaterial color="#4f6660" flatShading /></mesh>
        <Bx p={[0, 23.4, 0]} s={[0.12, 1.6, 0.12]} c="#c9a227" /><Bx p={[0, 23.7, 0]} s={[0.7, 0.12, 0.12]} c="#c9a227" />
        <Bx p={[0, 3.75, -9.7]} s={[9, 7.5, 15]} c={brick} /><Bx p={[0, 0.4, -9.7]} s={[9.3, 0.8, 15.3]} c={stone} />
        <Gable p={[0, 7.5, -9.7]} w={9.8} h={3.8} d={15.6} c="#3c3f46" />
        {[-14.5, -11, -7.5, -4].map((z) => [-4.52, 4.52].map((x) => <Bx key={x + ':' + z} p={[x, 4, z]} s={[0.1, 2.8, 1]} c={dark} />))}
      </group>
      {/* the strip of beach below the railing, with a few umbrellas */}
      <Bx p={[18, 0.03, h + 5.2]} s={[46, 0.05, 9]} c="#ecd9a6" />
      {['#ef5350', '#42a5f5', '#ffee58', '#66bb6a'].map((c, i) => (
        <group key={c} position={[1 + i * 11, 0, h + 3.4 + (i % 2) * 2.6]}>
          <Bx p={[0, 1.3, 0]} s={[0.1, 2.6, 0.1]} c="#8d9399" /><mesh position={[0, 2.7, 0]}><coneGeometry args={[1.9, 0.9, 10]} /><meshLambertMaterial color={c} /></mesh>
          <Bx p={[1.2, 0.08, 0.6]} s={[1.9, 0.05, 0.8]} c={i % 2 ? '#26c6da' : '#ff8a65'} />
        </group>
      ))}
    </group>
  );
}

/** Guild Park */
export function GuildGarden({ L }: { L: Layout }) {
  const h = L.half, s1 = '#d9d2c2', s2 = '#cbc3b1', s3 = '#e4decf', path = '#d8cdb4';
  const col = (x: number, z: number, ht: number, key: string | number) => (
    <group key={key} position={[x, 0, z]}>
      <Bx p={[0, 0.15, 0]} s={[1.15, 0.3, 1.15]} c={s2} />
      <mesh position={[0, 0.3 + ht / 2, 0]}><cylinderGeometry args={[0.38, 0.44, ht, 12]} /><meshLambertMaterial color={s3} /></mesh>
    </group>
  );
  return (
    <group name="street:guild">
      {/* lawns on both sides of the parkway; far to the south, past the edge of the Bluffs, the lake */}
      <mesh rotation={[-PI / 2, 0, 0]} position={[0, 0.012, 0]}><planeGeometry args={[600, 600]} /><meshLambertMaterial color="#86b068" /></mesh>
      <mesh rotation={[-PI / 2, 0, 0]} position={[0, 0.016, 190]}><planeGeometry args={[600, 220]} /><meshLambertMaterial color="#3f9fd0" /></mesh>
      {/* the Greek Theatre: a stone stage, eight columns carrying an entablature, arches between them */}
      <group position={[-27, 0, h + 15]}>
        <Bx p={[0, 0.02, -9.5]} s={[4, 0.03, 11]} c={path} />
        <Bx p={[0, 0.12, -3.9]} s={[20, 0.24, 1.2]} c={s2} /><Bx p={[0, 0.25, 0]} s={[25, 0.5, 6.6]} c={s1} />
        <group position={[0, 0.5, 1.6]}>
          {Array.from({ length: 8 }, (_, i) => (
            <group key={i} position={[-9.8 + i * 2.8, 0, 0]}>
              {col(0, 0, 5.9, 'c')}<Bx p={[0, 6.4, 0]} s={[1.2, 0.45, 1.2]} c={s2} />
            </group>
          ))}
          {Array.from({ length: 7 }, (_, i) => <mesh key={i} position={[-8.4 + i * 2.8, 5.2, 0]}><torusGeometry args={[1.02, 0.16, 6, 14, PI]} /><meshLambertMaterial color={s2} /></mesh>)}
          <Bx p={[0, 7.1, 0]} s={[21.6, 0.95, 1.3]} c={s1} /><Bx p={[0, 7.72, 0]} s={[22.4, 0.3, 1.8]} c={s3} />
        </group>
        {/* fragments set out on the grass: column stumps, a capital on a plinth, a carved panel */}
        {col(-13.5, -5, 2.2, 'f1')}{col(-11.6, -6.2, 1.1, 'f2')}{col(13.2, -5.6, 3, 'f3')}
        <Bx p={[11, 0.5, -7.4]} s={[1.5, 1, 1.5]} c={s2} /><Bx p={[11, 1.25, -7.4]} s={[1.9, 0.5, 1.2]} c={s3} />
        <Bx p={[-9.5, 1.1, -8.2]} s={[3.2, 2.2, 0.5]} c={s1} r={[0, 0.3, 0]} /><Bx p={[-9.5, 1.1, -8.45]} s={[2.4, 1.4, 0.1]} c={s2} r={[0, 0.3, 0]} />
      </group>
      {/* a free-standing entrance arch from a lost bank building, east of the inn */}
      <group position={[24, 0, h + 8]}>
        <Bx p={[0, 0.02, -4]} s={[3.2, 0.03, 8]} c={path} />
        {[-2.3, 2.3].map((x) => <group key={x}><Bx p={[x, 0.3, 0]} s={[1.7, 0.6, 1.7]} c={s2} /><Bx p={[x, 2.6, 0]} s={[1.2, 4, 1.2]} c={s1} /><Bx p={[x, 4.8, 0]} s={[1.6, 0.4, 1.5]} c={s3} /></group>)}
        <mesh position={[0, 5, 0]}><torusGeometry args={[2.3, 0.55, 8, 18, PI]} /><meshLambertMaterial color={s1} /></mesh>
        <Bx p={[0, 7.6, 0]} s={[1, 1.1, 1.3]} c={s3} /><Bx p={[0, 8.35, 0]} s={[7.4, 0.5, 1.7]} c={s2} />
        {col(-6.2, 1.5, 2.6, 'g1')}{col(6.4, 2.2, 1.4, 'g2')}<Bx p={[6.2, 0.45, -1.6]} s={[1.6, 0.9, 1.1]} c={s2} r={[0, 0.4, 0]} />
      </group>
    </group>
  );
}

/** Buffalo, USA */
export function OutletSigns({ L }: { L: Layout }) {
  const h = L.half, x1 = L.bounds[1];
  const T = useMemo(() => ({
    outlet: textTex('#b71c1c', 'THE OUTLETS\nBUFFALO', '#ffffff', 512, 256),
    a: textTex('#f5f5f5', 'NAME BRANDS · 70% OFF', '#1a237e', 512, 96), b: textTex('#1a237e', 'FOOD COURT', '#ffffff', 512, 96), c: textTex('#f9a825', 'FREE PARKING', '#1b1b1b', 512, 96),
    gas: textTex('#1b5e20', 'GAS\n$2.99', '#ffffff', 256, 256),
    north: textTex('#0b6b3a', 'I-190 NORTH\nNiagara Falls', '#ffffff', 512, 224), south: textTex('#0b6b3a', 'I-190 SOUTH\nBuffalo', '#ffffff', 512, 224),
    shield: textTex('#1d4f9c', '190', '#ffffff', 128, 128),
  }), []);
  const cars = ['#c62828', '#eceff1', '#1565c0', '#263238', '#9e9e9e', '#2e7d32'];
  return (
    <group name="street:outlets">
      {/* the outlet mall's parking lot in the gap on the north side: painted stalls, parked cars */}
      <Bx p={[-10, 0.015, -(h + 15)]} s={[14, 0.03, 30]} c="#4a4950" />
      {Array.from({ length: 6 }, (_, i) => <Bx key={i} p={[-16.2 + i * 2.5, 0.035, -(h + 6)]} s={[0.1, 0.01, 4.6]} c="#e8e8e8" />)}
      {Array.from({ length: 6 }, (_, i) => <Bx key={i} p={[-16.2 + i * 2.5, 0.035, -(h + 17)]} s={[0.1, 0.01, 4.6]} c="#e8e8e8" />)}
      {cars.map((c, i) => (
        <group key={c} position={[-15 + ((i * 2) % 5) * 2.5, 0,-(h + (i % 2 ? 17 : 6))]}>
          <Bx p={[0, 0.62, 0]} s={[1.8, 0.75, 4.1]} c={c} /><Bx p={[0, 1.25, -0.2]} s={[1.6, 0.6, 2.2]} c="#2b3440" />
        </group>
      ))}
      {/* the pylon sign: two posts, the big panel, three smaller panels under it; read from both directions along the road */}
      <group position={[-15.6, 0, -(h + 4.2)]}>
        {[-2.6, 2.6].map((z) => <Bx key={z} p={[0, 7.6, z]} s={[0.55, 15.2, 0.55]} c="#e8eaec" />)}
        <Panel p={[0, 13.2, 0]} w={6.4} h={3.4} tex={T.outlet} />
        <Panel p={[0, 10.5, 0]} w={5.6} h={1.05} tex={T.a} /><Panel p={[0, 9.1, 0]} w={5.6} h={1.05} tex={T.b} /><Panel p={[0, 7.7, 0]} w={5.6} h={1.05} tex={T.c} />
      </group>
      {/* the gas station's price sign at the curb */}
      <group position={[-55.5, 0, -(h - 0.7)]}>
        <Bx p={[0, 3, 0]} s={[0.3, 6, 0.3]} c="#e8eaec" /><Panel p={[0, 6.6, 0]} w={2.2} h={2.2} tex={T.gas} />
      </group>
      {/* the I-190 embankment at the east end: guard rail, two green signs over the underpass, traffic on top */}
      <group position={[x1 + 8, 0, 0]}>
        <Bx p={[0.2, 7.95, 0]} s={[0.4, 0.9, 150]} c="#d8d6cf" />
        {([[-3.4, T.north], [3.4, T.south]] as [number, THREE.Texture][]).map(([z, tex]) => (
          <group key={z} position={[-0.25, 5.75, z]}>
            <Bx p={[0.1, 0, 0]} s={[0.2, 3, 6.5]} c="#59615f" />
            <mesh position={[-0.02, 0, 0]} rotation={[0, -PI / 2, 0]}><planeGeometry args={[6.2, 2.7]} /><meshBasicMaterial map={tex} /></mesh>
          </group>
        ))}
        <Bx p={[5, 9.3, -22]} s={[2.6, 3, 11]} c="#f4f4f1" /><Bx p={[5, 8.7, -14.6]} s={[2.5, 2.2, 2.6]} c="#c62828" />
        <Bx p={[7.5, 8.2, 16]} s={[1.9, 1.4, 4.3]} c="#1565c0" /><Bx p={[5, 8.2, 34]} s={[1.9, 1.4, 4.3]} c="#263238" />
      </group>
      {/* an Interstate shield on a post at the corner: blue with a red crown */}
      <group position={[x1 - 4, 0, h - 0.7]}>
        <Bx p={[0, 1.6, 0]} s={[0.1, 3.2, 0.1]} c="#8d9399" />
        <mesh position={[-0.06, 3.2, 0]} rotation={[0, -PI / 2, 0]}><planeGeometry args={[0.95, 0.95]} /><meshBasicMaterial map={T.shield} /></mesh>
        <Bx p={[-0.07, 3.8, 0]} s={[0.04, 0.28, 0.95]} c="#c62828" /><Bx p={[0, 3.3, 0]} s={[0.06, 1.3, 1]} c="#e8eaec" />
      </group>
    </group>
  );
}

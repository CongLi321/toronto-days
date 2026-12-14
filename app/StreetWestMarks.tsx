'use client';
// Block-art landmarks for three streets, drawn by Street.tsx by `landmark` name. Scenery only: nothing here collides.
//   'casaloma'   — Casa Loma on its rise behind Austin Terrace (oct)
//   'lighthouse' — Port Credit's lighthouse, the marina docks and the old lake freighter breakwater (shekou)
//   'plane'      — Pearson: control tower, apron fence, an airliner in a red maple-leaf livery, the parking garage, taxis at the curb (airport)
// Coordinates are the street's own: +x east, +z south, the street centre line at z = 0.
import { useMemo } from 'react';
import { portCreditMarina } from './portCreditMarina';
import { parkedFleet, STREET_STANDS } from './pearsonApron';
import { SceneryParts } from './RoomBeyond';
import { textTex } from './night';

const PI = Math.PI;
type V = [number, number, number];
const Box = ({ p, s, c, r }: { p: V; s: V; c: string; r?: V }) => <mesh position={p} rotation={r}><boxGeometry args={s} /><meshLambertMaterial color={c} /></mesh>;
/** A cylinder / cone: [radius top, radius bottom, height, sides] */
const Cyl = ({ p, a, c }: { p: V; a: [number, number, number, number]; c: string }) => <mesh position={p}><cylinderGeometry args={a} /><meshLambertMaterial color={c} /></mesh>;
/** A park tree: trunk and a round crown */
const Tree = ({ p, s = 1, c = '#4f8a45' }: { p: V; s?: number; c?: string }) => (
  <group position={p} scale={s}>
    <Cyl p={[0, 1.4, 0]} a={[0.22, 0.3, 2.8, 6]} c="#6b4f3a" />
    <mesh position={[0, 4.2, 0]} scale={[2.3, 2.6, 2.3]}><sphereGeometry args={[1, 8, 6]} /><meshLambertMaterial color={c} /></mesh>
  </group>
);

/** A row of battlement teeth along x (or along z when `turn`) */
function Merlons({ from, to, y, z, c, turn, step = 2.4 }: { from: number; to: number; y: number; z: number; c: string; turn?: boolean; step?: number }) {
  const n = Math.max(2, Math.round((to - from) / step) + 1);
  return <>{Array.from({ length: n }, (_, i) => { const t = from + ((to - from) * i) / (n - 1); return <Box key={i} p={turn ? [z, y, t] : [t, y, z]} s={[1.1, 1.1, 1.1]} c={c} />; })}</>;
}

/** Casa Loma: grey stone, battlements, the round Scottish Tower with its red cone (west), the square Norman Tower (east), on a rise behind the lawn */
export function CasaLoma() {
  const STONE = '#a7a297', STONE2 = '#97928a', ROOF = '#a8452f', WIN = '#3b4450', LAWN = '#6f9f5a';
  const plaque = useMemo(() => textTex('#5d4037', 'Baldwin Steps\n↓ Dupont Station', '#f5ecd7', 384, 160), []);
  const tour = useMemo(() => textTex('#c62828', 'CITY SIGHTSEEING · CASA LOMA', '#ffffff', 512, 64), []);
  const Z = -47, Y = 3; /* the castle's centre line and the top of the rise */
  return (
    <group name="street:casaloma">
      {/* the forecourt: lawn, a pale drive up the middle, stone gate posts at the sidewalk */}
      <Box p={[0, 0.03, -22]} s={[150, 0.06, 26]} c={LAWN} /><Box p={[0, 0.06, -22]} s={[5, 0.08, 26]} c="#d8d0bd" />
      {[-3.4, 3.4].map((x) => <group key={x}><Box p={[x, 1.6, -9.9]} s={[1.2, 3.2, 1.2]} c={STONE} /><Box p={[x, 3.4, -9.9]} s={[1.6, 0.4, 1.6]} c={STONE2} /></group>)}
      {[[-21, -10.2], [21, -10.2]].map(([x, z]) => <Box key={x} p={[x < 0 ? -12.3 : 12.3, 0.6, z]} s={[16.6, 1.2, 0.5]} c={STONE} />)}
      {/* the rise: two grass terraces with a stone retaining wall, and the stairs up */}
      <Box p={[0, 0.75, Z]} s={[96, 1.5, 34]} c={LAWN} /><Box p={[0, Y / 2, Z - 1]} s={[84, Y, 26]} c="#66945a" /><Box p={[0, Y / 2, Z + 12.2]} s={[84, Y, 0.6]} c={STONE2} />
      {[0, 1, 2, 3].map((i) => <Box key={i} p={[0, 0.375 + i * 0.75, Z + 16.4 - i * 1.1]} s={[7, 0.75, 1.2]} c="#cfc8b8" />)}
      {/* the main range, two storeys of tall windows, battlements along the roof line */}
      <Box p={[0, Y + 6, Z]} s={[44, 12, 13]} c={STONE} />
      {Array.from({ length: 12 }, (_, i) => -19.2 + i * 3.5).map((x) => <group key={x}><Box p={[x, Y + 3.2, Z + 6.55]} s={[1.3, 2.8, 0.12]} c={WIN} /><Box p={[x, Y + 8.2, Z + 6.55]} s={[1.3, 2.4, 0.12]} c={WIN} /></group>)}
      <Merlons from={-21.3} to={21.3} y={Y + 12.5} z={Z + 6} c={STONE2} />
      {/* the Great Hall: a tall gabled bay with one big window, under a steep red-tile roof */}
      <Box p={[5, Y + 8, Z + 8]} s={[11, 16, 4]} c={STONE} /><Box p={[5, Y + 8, Z + 10.05]} s={[5, 9, 0.12]} c={WIN} />
      <mesh position={[5, Y + 19, Z + 4]} rotation={[0, PI / 4, 0]} scale={[1, 1, 1]}><coneGeometry args={[8.2, 6, 4]} /><meshLambertMaterial color={ROOF} /></mesh>
      <mesh position={[-9, Y + 14.5, Z]} rotation={[0, PI / 4, 0]} scale={[1.6, 1, 0.8]}><coneGeometry args={[8, 5, 4]} /><meshLambertMaterial color={ROOF} /></mesh>
      {[-14, -2, 13].map((x) => <Box key={x} p={[x, Y + 15, Z - 3]} s={[1.4, 6, 1.4]} c={STONE2} />)}
      {/* the Scottish Tower (west): round, with a red conical roof */}
      <Cyl p={[-21, Y + 14, Z + 3]} a={[4.4, 4.8, 28, 14]} c={STONE} /><Cyl p={[-21, Y + 28.4, Z + 3]} a={[5.2, 4.6, 1.2, 14]} c={STONE2} />
      <Cyl p={[-21, Y + 33.8, Z + 3]} a={[0, 5.4, 9.6, 14]} c={ROOF} /><Cyl p={[-21, Y + 40, Z + 3]} a={[0.08, 0.08, 3, 5]} c="#3a3d45" />
      {[8, 15, 22].map((y) => <Box key={y} p={[-21, Y + y, Z + 7.75]} s={[1.1, 2.2, 0.2]} c={WIN} />)}
      {/* the Norman Tower (east): square, open top with battlements, a flag */}
      <Box p={[21, Y + 12, Z + 3]} s={[9, 24, 9]} c={STONE} /><Box p={[21, Y + 24.3, Z + 3]} s={[10, 0.8, 10]} c={STONE2} />
      {[-4.4, 4.4].map((d) => <group key={d}><Merlons from={16.6} to={25.4} y={Y + 25.2} z={Z + 3 + d} c={STONE2} step={2.2} /><Merlons from={Z - 1.4} to={Z + 7.4} y={Y + 25.2} z={21 + d} c={STONE2} step={2.2} turn /></group>)}
      {[7, 13, 19].map((y) => <Box key={y} p={[21, Y + y, Z + 7.55]} s={[1.2, 2.4, 0.12]} c={WIN} />)}
      <Cyl p={[21, Y + 29, Z + 3]} a={[0.08, 0.08, 8, 5]} c="#e8eaec" /><Box p={[22.3, Y + 32, Z + 3]} s={[2.4, 1.3, 0.06]} c="#d3222a" />
      {/* lower wings: the east wing, and the glass-domed conservatory on the west */}
      <Box p={[33, Y + 4, Z + 1]} s={[14, 8, 10]} c={STONE2} /><Merlons from={26.6} to={39.4} y={Y + 8.5} z={Z + 5.6} c={STONE} />
      <Box p={[-33, Y + 3, Z + 1]} s={[14, 6, 10]} c={STONE2} />
      <mesh position={[-33, Y + 6, Z + 1]} scale={[5, 3.4, 4.2]}><sphereGeometry args={[1, 12, 8, 0, PI * 2, 0, PI / 2]} /><meshLambertMaterial color="#bcd9e2" /></mesh>
      {/* the trees of the grounds */}
      {([[-40, -30, 1.3], [-30, -24, 1.1], [-16, -27, 1.2], [15, -26, 1.1], [29, -30, 1.3], [41, -25, 1.2], [-52, -34, 1.4], [53, -35, 1.4], [-62, -26, 1.2], [64, -27, 1.2]] as V[]).map(([x, z, s], i) => <Tree key={i} p={[x, 0, z]} s={s} c={i % 3 ? '#4f8a45' : '#b5522e'} />)}
      {([[-46, Z + 4, 1.5], [46, Z + 5, 1.5], [-44, Z - 10, 1.7], [42, Z - 11, 1.7], [0, Z - 15, 1.8]] as V[]).map(([x, z, s], i) => <Tree key={i} p={[x, Y - 1.5, z]} s={s} />)}
      {/* a red sightseeing bus at the curb by the gates */}
      <group position={[14, 0, -5.2]}>
        <Box p={[0, 1.5, 0]} s={[10.5, 2.2, 2.4]} c="#c62828" /><Box p={[0, 3.3, 0]} s={[10.5, 1.4, 2.4]} c="#d3352b" /><Box p={[0, 2.1, 0]} s={[10, 0.8, 2.46]} c="#1d2530" />
        <mesh position={[0, 3.3, 1.22]}><planeGeometry args={[9, 1.1]} /><meshBasicMaterial map={tour} /></mesh>
        {[-3.6, 3.6].map((x) => <Box key={x} p={[x, 0.45, 0]} s={[1, 0.9, 2.5]} c="#1b1d22" />)}
      </group>
      {/* the top of the Baldwin Steps at the Spadina Rd end: a stone balustrade, a heritage plaque, the first steps down */}
      <group position={[61, 0, 10.4]}>
        <Box p={[0, 0.55, 0]} s={[9, 1.1, 0.5]} c={STONE} /><Box p={[-4.5, 0.8, 0]} s={[0.8, 1.6, 0.8]} c={STONE2} /><Box p={[4.5, 0.8, 0]} s={[0.8, 1.6, 0.8]} c={STONE2} />
        <Box p={[0, 1.25, -0.1]} s={[0.12, 2.5, 0.12]} c="#5d4037" /><mesh position={[0, 2.7, -0.2]} rotation={[0, PI, 0]}><planeGeometry args={[3.2, 1.3]} /><meshBasicMaterial map={plaque} /></mesh>
      </group>
      {/* the downtown skyline, far to the south beyond the foot of the hill */}
      {([[-150, 46, 16], [-118, 70, 14], [-84, 54, 18], [-46, 92, 16], [-10, 64, 20], [24, 110, 16], [112, 84, 18], [146, 58, 16], [178, 96, 14]] as V[]).map(([x, h, w], i) => <Box key={i} p={[x, h / 2, 170 + (i % 3) * 16]} s={[w, h, w]} c={i % 2 ? '#8aa3b8' : '#9db4c6'} />)}
      <Box p={[0, 0.02, 60]} s={[400, 0.04, 90]} c="#7f9a6e" />
      {([[-56, 26, 1.5], [-30, 30, 1.7], [-4, 27, 1.5], [22, 31, 1.7], [48, 27, 1.5], [70, 24, 1.6], [-16, 44, 1.9], [36, 46, 1.9]] as V[]).map(([x, z, s], i) => <Tree key={i} p={[x, 0, z]} s={s} c={i % 2 ? '#4f8a45' : '#5b9a4c'} />)}
    </group>
  );
}

/** Port Credit harbour: the white lighthouse with the red lantern roof, the marina docks and sailboats, the old lake freighter sunk as a breakwater */
export function PortCreditHarbour({ half }: { half: number }) {
  const WOOD = '#8d6e4b', marina = useMemo(portCreditMarina, []);
  const z0 = half + 0.6; /* just outside the harbour wall */
  return (
    <group name="street:port-credit">
      {/* the lighthouse on its stone footing at the river mouth, a short boardwalk out to it */}
      <group position={[-54, 0, z0 + 10]}>
        <Box p={[0, 0.25, -6.5]} s={[3.4, 0.5, 7]} c={WOOD} /><Box p={[0, 0.6, 0]} s={[11, 1.2, 9]} c="#a9a59c" /><Box p={[0, 1.35, 0]} s={[9, 0.3, 7]} c="#c9c5bb" />
        <Cyl p={[0, 7.5, 0]} a={[1.8, 2.9, 12, 8]} c="#f7f7f2" /><Box p={[0, 2.6, -2.75]} s={[1.2, 2.2, 0.3]} c="#b3261e" />
        {[5.5, 9.5].map((y) => <Box key={y} p={[0, y, -2.25 + (y - 5.5) * 0.09]} s={[0.7, 1, 0.2]} c="#37474f" />)}
        <Cyl p={[0, 13.7, 0]} a={[2.7, 2.5, 0.4, 8]} c="#b3261e" /><Cyl p={[0, 14.3, 0]} a={[2.6, 2.6, 0.12, 8]} c="#3a3d45" />
        <Cyl p={[0, 15.1, 0]} a={[1.4, 1.4, 2.2, 8]} c="#cfe8f5" /><mesh position={[0, 15.1, 0]}><sphereGeometry args={[0.55, 8, 6]} /><meshBasicMaterial color="#fff3b0" /></mesh>
        <Cyl p={[0, 17.2, 0]} a={[0, 1.9, 2, 8]} c="#b3261e" /><Cyl p={[0, 18.6, 0]} a={[0.05, 0.05, 1.2, 5]} c="#3a3d45" />
      </group>
      <group position={[0, 0, z0]} rotation={[0, Math.PI, 0]}><SceneryParts name="street:marina" parts={marina} /></group>
      {/* far out: the stone breakwater and the old lake freighter sunk at its end — long rust-red hull, wheelhouse at the bow, stack at the stern */}
      <Box p={[40, 0.6, 104]} s={[150, 1.6, 5]} c="#8f8b84" />
      <group position={[-92, 0, 106]} rotation={[0, 0.06, 0]}>
        <Box p={[0, 1.6, 0]} s={[112, 4.4, 13]} c="#7a3b30" /><Box p={[0, 0.5, 0]} s={[112.4, 1.4, 13.4]} c="#2a2d33" /><Box p={[0, 3.95, 0]} s={[96, 0.4, 10]} c="#8d8f94" />
        <Box p={[-49, 6.6, 0]} s={[9, 5.6, 11]} c="#f1eee6" /><Box p={[-49, 10.2, 0]} s={[6, 1.8, 8]} c="#f1eee6" /><Box p={[-49, 9.9, 0]} s={[6.1, 0.7, 8.1]} c="#2a2d33" />
        <Box p={[48, 6, 0]} s={[12, 4.4, 11]} c="#f1eee6" /><Cyl p={[50, 11.4, 0]} a={[1.5, 1.7, 6.4, 10]} c="#1d1f24" /><Cyl p={[50, 12.8, 0]} a={[1.56, 1.6, 1.2, 10]} c="#b3261e" />
        {[-28, -8, 12, 32].map((x) => <Box key={x} p={[x, 4.5, 0]} s={[12, 0.7, 8]} c="#6b6e73" />)}
      </group>
    </group>
  );
}

/** Pearson: the control tower, the apron fence, an airliner with a red maple-leaf tail, the parking garage across the road, taxis and limos at the curb */
export function PearsonApron({ half }: { half: number }) {
  const fleet = useMemo(() => parkedFleet(STREET_STANDS), []);
  const park = useMemo(() => textTex('#1565c0', 'P  Terminal 1 Parking', '#ffffff', 512, 96), []);
  const dep = useMemo(() => textTex('#16324f', 'Departures · Kiss & Fly', '#ffd23f', 512, 80), []);
  const zc = -(half - 4.4); /* the pick-up lane, one car out from the curb */
  return (
    <group name="street:pearson">
      {/* the control tower behind the terminal */}
      <Cyl p={[58, 20, -40]} a={[2.2, 3, 40, 12]} c="#eceff1" /><Cyl p={[58, 42, -40]} a={[5.5, 4, 5, 12]} c="#455a64" /><Cyl p={[58, 45.2, -40]} a={[4.4, 5.6, 1.4, 12]} c="#eceff1" />
      {/* the canopy over the terminal sidewalk, with the overhead "Departures" sign */}
      <Box p={[-4, 6.6, -(half - 1.5)]} s={[112, 0.3, 3.4]} c="#e3e8ec" />
      {Array.from({ length: 10 }, (_, i) => -55 + i * 12).map((x) => <Box key={x} p={[x, 3.3, -(half - 2.9)]} s={[0.3, 6.6, 0.3]} c="#aeb6bd" />)}
      <mesh position={[-30, 5.8, -(half - 3.25)]}><planeGeometry args={[9, 1.2]} /><meshBasicMaterial map={dep} /></mesh>
      {/* taxis and black airport limos at the curb */}
      {([[-44, '#f28c1e'], [-37.5, '#17191d'], [-31, '#f28c1e'], [12, '#17191d'], [18.5, '#17191d'], [25, '#f28c1e']] as [number, string][]).map(([x, c]) => (
        <group key={x} position={[x, 0, zc]}>
          <Box p={[0, 0.72, 0]} s={[4.5, 0.85, 1.85]} c={c} /><Box p={[-0.2, 1.4, 0]} s={[2.5, 0.65, 1.7]} c="#26313d" /><Box p={[-0.2, 1.76, 0]} s={[2.4, 0.08, 1.72]} c={c} />
          {c !== '#17191d' && <Box p={[-0.2, 1.93, 0]} s={[0.7, 0.24, 0.3]} c="#fff7c2" />}
          {[-1.45, 1.45].map((wx) => <Box key={wx} p={[wx, 0.34, 0]} s={[0.7, 0.68, 1.95]} c="#1b1d22" />)}
        </group>
      ))}
      {/* across the road: the parking garage — open decks, a stair tower, the blue P sign */}
      <group position={[-174, 0, half + 13]}>
        <Box p={[0, 7, 0]} s={[45, 14, 15]} c="#4b5159" />
        {[0, 1, 2, 3, 4, 5].map((i) => <Box key={i} p={[0, 0.5 + i * 2.75, 0]} s={[46, 1, 16]} c="#c3c6c9" />)}
        {Array.from({ length: 8 }, (_, i) => -21 + i * 6).map((x) => <Box key={x} p={[x, 7.1, -7.7]} s={[0.7, 14.2, 0.7]} c="#b4b7ba" />)}
        <Box p={[24.5, 8.5, 0]} s={[5, 17, 9]} c="#d5d8da" /><Box p={[24.5, 8.5, -4.55]} s={[2.2, 15, 0.12]} c="#7fa9c9" />
        <mesh position={[-4, 12.4, -8.1]} rotation={[0, PI, 0]}><planeGeometry args={[16, 3]} /><meshBasicMaterial map={park} /></mesh>
      </group>
      <group position={[0, 0, half]}>
        <Box p={[20, 0.02, 66]} s={[388, 0.04, 129]} c="#a2a8ad" />
        <Box p={[20, 0.055, 135]} s={[400, 0.06, 19]} c="#596169" />
        {Array.from({ length: 17 }, (_, i) => <Box key={i} p={[-164 + i * 23, 0.095, 135]} s={[10, 0.02, 0.5]} c="#ffffff" />)}
        <Box p={[20, 0.07, 73]} s={[385, 0.03, 0.35]} c="#f3c64a" />
        {STREET_STANDS.map(([x, z], i) => <group key={x} position={[x, 0, z]}>
          <Box p={[0, 0.075, (73 - z) / 2]} s={[0.34, 0.03, Math.abs(73 - z)]} c="#f3c64a" />
          <Box p={[0, 0.078, 0]} s={[5.5, 0.03, 0.35]} c="#f3c64a" />
          {i < 5 && <Box p={[0, 0.08, -24]} s={[53, 0.03, 0.24]} c="#ebeef1" />}
        </group>)}
        {/* Low, open safety rail preserves sight lines from the terminal-side walkway. */}
        <Box p={[0, 0.85, 2.2]} s={[150, 0.1, 0.1]} c="#73818a" />
        {Array.from({ length: 16 }, (_, i) => <Box key={i} p={[-75 + i * 10, 0.43, 2.2]} s={[0.12, 0.86, 0.12]} c="#73818a" />)}
        <SceneryParts name="pearson:parked" parts={fleet} />
      </group>
    </group>
  );
}

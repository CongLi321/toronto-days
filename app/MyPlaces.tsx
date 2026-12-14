'use client';
// 大地图上“我的地方”的记号：我住的出租屋在哪一片（一开始每个人都分到一间）、我买下的小楼在哪。
// 记号一直挂着——不跟“名字”开关走，也不用拉近：一根淡绿色的光柱加一块绿牌子，老远就找得到。
// 点出租屋的牌子回家（人就在家那一片直接进屋，不在就先弹“怎么去”，见 moveDo.ts）；点小楼的牌子看那栋楼的卡（HouseCard.tsx），卡上“进去”也要先去那一片。
// 人站在别的片区时，那一片的地名旁边挂一块“📍 你在这里”。
import { useEffect, useMemo } from 'react';
import { useThree } from '@react-three/fiber';
import * as THREE from 'three';
import Label from './Label';
import { homeSign } from './homeSpot';
import { homeInside } from './households';
import { houseNumber } from './homeAddress';
import { openHouse } from './houseUi';
import { saveMapView } from './inside';
import { plotKey } from './plots';
import { SPOT_BY_PIN } from './spots';
import { useGame } from './store'; import { goInto, tapHome } from './moveDo';
import { HOME_AT } from './workplaces';

export interface MapPin { x: number; y: number; z: number; name: string; to?: string }
/** 我住的那一片在地图上的哪个地名底下（出租屋没有单独的楼，记号就挂在那一片的名字旁边）。纯算术，给测试用 */
export function homePin(home: string, pins: readonly MapPin[]): MapPin | undefined {
  const d = HOME_AT[home]; if (!d) return undefined;
  return pinOf(d, pins);
}
/** 某一片在地图上的哪个地名底下（街是黄色的地名，地标是白色带箭头的那块） */
export function pinOf(d: string, pins: readonly MapPin[]): MapPin | undefined {
  return pins.find((p) => p.to === d) || pins.find((p) => SPOT_BY_PIN[p.name]?.id === d);
}
/** 我买下的小楼各在哪：从地契上的位置（plots.ts 的 plotKey）读出来；k 是它现在是地图上的第几栋（地图改过以后可能找不到，那就是 -1） */
export function myPlots(plots: readonly { key: string }[], homes: readonly (readonly [number, number])[]): { key: string; x: number; z: number; k: number }[] {
  return plots.map((p) => { const [, x, z] = p.key.split(':'); return { key: p.key, x: +x, z: +z, k: homes.findIndex(([hx, hz]) => plotKey(hx, hz) === p.key) }; }).filter((p) => Number.isFinite(p.x) && Number.isFinite(p.z));
}

export default function MyPlaces({ pins, homes }: { pins: readonly MapPin[]; homes: readonly (readonly [number, number])[] }) {
  const home = useGame((s) => s.home), plots = useGame((s) => s.plots), owns = useGame((s) => s.owns), mode = useGame((s) => s.mode), district = useGame((s) => s.district);
  const controls = useThree((s) => s.controls) as unknown as { target: THREE.Vector3 } | null, camera = useThree((s) => s.camera);
  const mats = useMemo(() => ({ beam: new THREE.MeshBasicMaterial({ color: '#19c37d', transparent: true, opacity: 0.3, depthWrite: false }), gem: new THREE.MeshBasicMaterial({ color: '#19c37d' }) }), []);
  useEffect(() => () => { mats.beam.dispose(); mats.gem.dispose(); }, [mats]);
  const at = homePin(home, pins), mine = myPlots(plots, homes);
  /* 打开大地图人不动：在站着的那一片的地名旁边挂一块“你在这里”（站在家那一片的时候，绿色的家的牌子就是），刷新以后一眼知道自己在哪 */
  const here = mode === 'map' && district !== HOME_AT[home] ? pinOf(district, pins) : undefined;
  const mark = (x: number, z: number, top: number) => (
    <group position={[x, 0, z]} name="mine">
      <mesh position={[0, top / 2, 0]} material={mats.beam} renderOrder={8}><cylinderGeometry args={[1.6, 1.6, top, 12, 1, true]} /></mesh>
      <mesh position={[0, top + 3, 0]} material={mats.gem}><octahedronGeometry args={[3.2, 0]} /></mesh>
    </group>
  );
  return (
    <group>
      {here && <Label position={[here.x - 12, here.y + 30, here.z - 12]} kind="mine" px={20} text="📍 You are here" />}
      {at && (
        <group>
          {mark(at.x + 12, at.z + 12, at.y + 30)}
          <Label position={[at.x + 12, at.y + 42, at.z + 12]} kind="mine" px={24} text={homeSign(home, owns)} onClick={() => tapHome()} />
        </group>
      )}
      {mine.map((p) => (
        <group key={p.key}>
          {mark(p.x, p.z, 34)}
          <Label position={[p.x, 44, p.z]} kind="mine" px={22} text="🏡 My house" onClick={() => {
            // A deed bought on a more detailed street is still accessible from its map pin in lite mode.
            const index = houseNumber(p.x, p.z);
            openHouse({ k: index, x: p.x, z: p.z, enter: () => { if (controls) saveMapView([camera.position.x, camera.position.y, camera.position.z], [controls.target.x, controls.target.y, controls.target.z]); goInto(p.x, p.z, homeInside(index, true)); } });
          }} />
        </group>
      ))}
    </group>
  );
}

'use client';
// 大地图上，藏在街里面、地图上没有自己名字的那几家店（车城 4S 店在金融区 街南边第五栋，电动车行在老街区）：
// 在那一片黄色地名牌的下面挂一块深底黄字的小牌子，底下一根琥珀色细柱；点了照「找地方」去（placeGo.ts：走得开才去，远的先坐车，到了直接进店）。
// 跟着右上角的“名字”开关走，和地名牌一样；挂在哪是纯算术（findPlaces.ts 的 markSpot），测试见 findPlaces.test.ts。
import { useEffect, useMemo } from 'react';
import * as THREE from 'three';
import PlacePin from './MapPin';
import { MAP_MARKS, findRow, markSpot, rowName, rowIcon } from './findPlaces';
import { pinOf, type MapPin } from './MyPlaces';
import { goPlace } from './placeGo';

export default function PlaceMarks({ pins, labels }: { pins: readonly MapPin[]; labels: boolean }) {
  const mat = useMemo(() => new THREE.MeshBasicMaterial({ color: '#ffb300', transparent: true, opacity: 0.6, depthWrite: false }), []);
  useEffect(() => () => mat.dispose(), [mat]);
  return (
    <group name="place-marks">
      {MAP_MARKS.map((id) => {
        const r = findRow(id), pin = r ? pinOf(r.at[0], pins) : undefined; if (!r || !pin) return null;
        const [cx, y, cz] = markSpot(pin);
        const siblings = MAP_MARKS.filter(key => findRow(key)?.at[0] === r.at[0]);
        const slot = siblings.indexOf(id) - (siblings.length - 1) / 2;
        const x = cx + slot * 32, z = cz + Math.abs(slot) * 18;
        return (
          <group key={id} name={'map-place:' + id}>
            <mesh position={[x, y / 2, z]} material={mat} renderOrder={8}><cylinderGeometry args={[0.9, 0.9, y, 8, 1, true]} /></mesh>
            {/* 不盖地图章（它不是地图上的地名），也不存地图视角：出了店是站在那条街上，不回地图 */}
            <PlacePin position={[x, y, z]} icon={rowIcon(r)} text={id === 'cars' ? 'Used Car Sales' : rowName(r)} named={labels} px={22} onClick={() => { goPlace(id); }} />
          </group>
        );
      })}
    </group>
  );
}

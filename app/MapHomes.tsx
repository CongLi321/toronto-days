'use client';
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { type ThreeEvent, useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import Label from './Label';
import { homeInside } from './households';
import { houseNumber } from './homeAddress';
import { openHouse } from './houseUi';
import { saveMapView } from './inside';
import { dotTex } from './OnlineDot';
import { homesLit, isResidentHome, plotKey, plotPrice, plotState } from './plots';
import { wasDrag } from './camInput';
import { useNet } from './net';
import { residents } from './residents';
import { get, useGame } from './store';
import { goInto } from './moveDo';

/** 镜头离看着的那个点这么近，才显示门牌（默认的远景不显示：不然满屏都是字） */
export const HOME_LABEL_DIST = 640;
/** 只挂镜头看着的那个点附近这么远以内的门牌，最多这么多块 */
export const HOME_LABEL_NEAR = 230, HOME_LABEL_MAX = 26;

/** 第 k 栋小楼的户主：头 300 栋一位居民一栋（residents.ts）；再多出来的是空房，没有户主（见 plots.ts） */
export const ownerOf = (k: number) => (isResidentHome(k) ? residents()[k] : null);
/** 离 (x, z) 最近的那些小楼的编号（由近到远），用来决定挂哪几块门牌 */
export function homesNear(spots: readonly (readonly [number, number])[], x: number, z: number, radius = HOME_LABEL_NEAR, max = HOME_LABEL_MAX): number[] {
  const hit: [number, number][] = [];
  spots.forEach(([hx, hz], k) => { const d = Math.hypot(hx - x, hz - z); if (d <= radius) hit.push([d, k]); });
  return hit.sort((a, b) => a[0] - b[0] || a[1] - b[1]).slice(0, max).map(([, k]) => k);
}
/** 绿灯挂在房子上面多高 */
const LIT_Y = 15;

/** 某些人的家：大地图上那些带院子的小楼。已有人拥有的房子上面亮一盏绿灯；拉近了能看到附近几栋的门牌（谁家、是否待售）；
 *  点门牌（或者直接点那栋楼）弹出一张卡（HouseCard.tsx），卡上再决定进不进去、买不买 */
export default function MapHomes({ spots: scenery, roofs, labels = true }: { spots: [number, number][]; roofs: ReadonlyMap<string,number>; labels?: boolean }) {
  const [near, setNear] = useState<number[]>([]); const wait = useRef(0);
  const controls = useThree((s) => s.controls) as unknown as { target: THREE.Vector3 } | null, camera = useThree((s) => s.camera);
  const lastArea = useRef({x:Infinity,z:Infinity,show:false});
  const plots = useGame((s) => s.plots);
  const owners = useNet(s => s.plotOwners);
  const addresses = useMemo(() => new Set(scenery.map(([x,z]) => plotKey(x,z))), [scenery]);
  const extra = useMemo(() => {
    const coords: [number, number][] = [];
    for (const key of new Set([...plots.map(p => p.key), ...Object.keys(owners)])) {
      if (addresses.has(key) || !/^p:-?\d+:-?\d+$/.test(key)) continue;
      const [, x, z] = key.split(':');
      coords.push([Number(x), Number(z)]);
    }
    return coords;
  }, [addresses, plots, owners]);
  const spots = useMemo(() => extra.length ? [...scenery, ...extra] : scenery, [scenery, extra]);
  useEffect(() => { lastArea.current.x = Infinity; }, [spots]);
  /* 一秒看三次就够：镜头拉近了才挂门牌，而且只挂眼前这一片的（门牌不显示的时候干脆不放进场景，免得看不见却点得到） */
  useFrame((_, dt) => {
    if ((wait.current += dt) < 0.33) return; wait.current = 0;
    const visible = !!(labels && controls && camera.position.distanceTo(controls.target) < HOME_LABEL_DIST);
    const x = controls?.target.x || 0, z = controls?.target.z || 0, prev=lastArea.current;
    if (prev.show===visible && (!visible || Math.abs(prev.x-x)+Math.abs(prev.z-z)<3)) return;
    lastArea.current={x,z,show:visible};
    const now = visible ? homesNear(spots,x,z) : [];
    if (now.length !== near.length || now.some((v, i) => v !== near[i])) setNear(now);
  });
  const lit = useMemo(() => homesLit(spots, plots, owners), [spots, plots, owners]);
  /* 所有的绿灯是一个“点云”：一次画完。点的大小不随远近变（和头顶的绿灯一样），隔着楼也看得见 */
  const dots = useMemo(() => {
    const geo = new THREE.BufferGeometry(), pos = new Float32Array(lit.length * 3);
    lit.forEach((k, i) => { pos[i * 3] = spots[k][0]; pos[i * 3 + 1] = Math.max(LIT_Y,(roofs.get(spots[k].join(':')) || 0) + 3); pos[i * 3 + 2] = spots[k][1]; });
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    return geo;
  }, [lit, spots, roofs]);
  useEffect(() => () => dots.dispose(), [dots]);
  const mat = useMemo(() => new THREE.PointsMaterial({ map: dotTex(), size: 15, sizeAttenuation: false, transparent: true, depthTest: false, depthWrite: false }), []);
  useEffect(() => () => mat.dispose(), [mat]);
  const open = (k: number) => {
    const [x, z] = spots[k];
    openHouse({ k, x, z, enter: () => {
      /* 记住镜头在哪：出门的时候回到这儿 */
      if (controls) saveMapView([camera.position.x, camera.position.y, camera.position.z], [controls.target.x, controls.target.y, controls.target.z]);
      goInto(x, z, homeInside(houseNumber(x, z), plotState(k, x, z, get().plots) === 'mine')); /* 进了楼就是人在里面：远处的楼先坐车到那一片，到了直接进去（moveDo.ts） */
    } });
  };
  const text = (k: number) => {
    const [x,z] = spots[k], key = plotKey(x,z);
    if (isResidentHome(k)) return homeInside(k).title;
    if (plots.some(p => p.key === key)) return 'My house';
    return owners[key] ? owners[key].name + "'s home" : 'For sale · $' + plotPrice(x,z).toLocaleString('en-CA');
  };
  return (
    <group>
      {extra.length > 0 && <OwnedStreetHouses lots={extra} onOpen={i => open(scenery.length + i)} />}
      {lit.length > 0 && <points name="homes:lit" onClick={e => { if (!wasDrag() && e.index != null && lit[e.index] !== undefined) { e.stopPropagation(); open(lit[e.index]); } }} geometry={dots} material={mat} renderOrder={9} frustumCulled={false} />}
      {near.filter(k => k < spots.length).map((k) => { const [x, z] = spots[k]; return <Label key={k} position={[x, Math.max(18,(roofs.get(x+':'+z) || 0)+5), z]} text={text(k)} kind="lab" px={19} onClick={() => open(k)} />; })}
    </group>
  );
}

/** Keep purchased homes visible to visitors even when their scenery setting omits that street's houses. */
function OwnedStreetHouses({ lots, onOpen }: { lots: [number, number][]; onOpen: (index: number) => void }) {
  const walls = useRef<THREE.InstancedMesh>(null), roofs = useRef<THREE.InstancedMesh>(null);
  useLayoutEffect(() => {
    if (!walls.current || !roofs.current) return;
    const block = new THREE.Object3D();
    lots.forEach(([x,z],i) => {
      block.position.set(x,2.6,z);
      block.updateMatrix();
      walls.current!.setMatrixAt(i,block.matrix);
      block.position.y = 6.3;
      block.updateMatrix();
      roofs.current!.setMatrixAt(i,block.matrix);
    });
    for (const mesh of [walls.current, roofs.current]) {
      mesh.instanceMatrix.needsUpdate = true;
      mesh.computeBoundingSphere();
    }
  }, [lots]);
  const hit = (e: ThreeEvent<MouseEvent>) => {
    if (e.instanceId === undefined || wasDrag()) return;
    e.stopPropagation();
    onOpen(e.instanceId);
  };
  return <group name="homes:shared">
    <instancedMesh ref={walls} args={[undefined, undefined, lots.length]} onClick={hit}>
      <boxGeometry args={[6.2,5.2,6.2]} /><meshLambertMaterial color="#ceb293" />
    </instancedMesh>
    <instancedMesh ref={roofs} args={[undefined, undefined, lots.length]} onClick={hit}>
      <coneGeometry args={[4.9,2.5,4,1,false,Math.PI/4]} /><meshLambertMaterial color="#745047" />
    </instancedMesh>
  </group>;
}

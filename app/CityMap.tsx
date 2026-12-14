'use client';
import { wonderCoaster } from './rooms/wonderCoaster';
import { SceneryParts } from './RoomBeyond';
import { useFrame, useThree, type ThreeEvent } from '@react-three/fiber';
import { MINOR_LABEL_DIST, useMapNames } from './mapNames';
import MapPin from './MapPin';
import { MapControls } from '@react-three/drei';
import Label from './Label';
import { Children, isValidElement, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import * as THREE from 'three';
import SceneProps from './SceneProps';
import CityExtras from './CityExtras';
import { get, set, type District } from './store';
import { dairyBarn, dairyCow, pastureHorse } from './rooms/northCountry';
import { SPOT_BY_PIN } from './spots';
import { litMat, litTex, textTex, winPair, winTex } from './night';
import AdBoard from './AdBoard';
import { wallsRoofBox } from './Models';
import { isLite } from './lite';
import Landmarks from './Landmarks';
import { GONE } from './mapGone';
import { fallsMapModel } from './rooms/niagara';
import { MAP_TOWERS_ENTER } from './budget';
import MyPlaces, { homePin, pinOf } from './MyPlaces'; import PlaceMarks from './PlaceMarks';
import LocalLife from './LocalLife';
import { MAP_BOARDS, MapPromos, SCREEN_YAW, screenKeepOut } from './Promos';
import { portalKeepOut } from './portals';
import MapFlag, { FLAG_BASE, flagXZ } from './NationalFlag';
import { BIG_W, adBoardXZ } from './AdBoard';
import { homeInside } from './households';
import { houseNumber } from './homeAddress';
import { lotOf, lotTops, sameCell, towerRoom } from './towers';
import { clearMapView, peekMapView, saveMapView } from './inside'; import { mapStart } from './mapStart';
import MapHomes from './MapHomes'; import Baked from './Baked';
import { cityLandmarks, outskirtHouses, type SceneryApi } from './mapScenery';
import MapHighways from './MapHighways'; import { solveRamps } from './highways';

import { AVE_Z, COAST_LINE, HANDSHAKES, inTown, OUTER_Z, PARKS, RAIL_Z, RING_Z, ROADS_X, SHORE_LINE, STREETS, WATERWAYS, inPark, inRiverAt, inValley, onLand, streetGap, type Pt } from './geo';
import { MAP_K, freeAt, gapXZ, rigid, setMembers, solveBodies, type Foot } from './spread';
import MapTerrain from './MapTerrain';
import MapWalk from './MapWalk';
import { inTerrain, terrainNames } from './terrain';
import { ROAD_PROPS, SMALL_PROPS } from './SceneProps';
import { dropArrive } from './mapGo';
import { goInto, goStreet } from './moveDo';
import registeredHouses from '../server/houseLots.json';
import { openHouse } from './houseUi';
import { REAL_BRANDS } from './brands';

/** 地名牌上换一个叫法（地名本身不改：集邮、方位检查都认原来的名字）。湖滨大厦是腾讯的总部，街上的招牌用真名的时候（brands.ts 的开关），牌子上把它写出来 */
const PIN_ALIAS: Record<string, string> = REAL_BRANDS ? { '24h Gym': 'GoodLife Fitness' } : {};
import { plotState } from './plots';
import { stamp } from './store';

type Pin = { x: number; y: number; z: number; name: string; big?: boolean; to?: District };
/** The street grid (before spread): one cell is one lot. Filler lots stand on the cell centres (LOT_X0 + CELL·i, LOT_Z0 + CELL·j); the thin local streets and the straight arterials run on the lines between them */
const CELL = 23, LOT_X0 = -598, LOT_Z0 = -328;
/** Colours of the base map */
const C_LAND = '#9ccb6e', C_WOOD = '#84bd62', C_WATER = '#4db6e6', C_SAND = '#ecdcae', C_ROAD = '#7c7985', C_ART = '#8a8793', C_LOCAL = '#a3a0aa', C_EDGE = '#c9c6bd', C_LINE = '#f1efe6';
/** The financial district (before spread): bank towers stand within FIN_R of it */
const FIN: Pt = [-72, 88], FIN_R = 46;
/** The centres outside downtown where towers cluster (before spread): centre and radius */
const CENTRES: [number, number, number][] = [[-40, -252, 44] /* North York Centre */, [-40, -62, 36] /* Yonge–Eglinton */, [-44, -22, 34] /* Bloor–Yorkville */, [425, -128, 40] /* Scarborough Centre */, [-598, 40, 52] /* Mississauga */, [-386, 150, 34] /* Humber Bay Shores */, [440, -330, 70] /* Markham Centre */];

/* 圆的东西（山、圆塔、湖、伞）占的地方按圆算，不按外接的方框算：不然一座山会把山脚边上不相干的东西都“挨”上 */
const ROUND: Record<string, (a: number[]) => number> = { coneGeometry: (a) => a[0] ?? 1, cylinderGeometry: (a) => Math.max(a[0] ?? 1, a[1] ?? 1), sphereGeometry: (a) => a[0] ?? 1, circleGeometry: (a) => a[0] ?? 1 };
type ElProps = { position?: number[]; rotation?: number[]; scale?: number | number[]; geometry?: THREE.BufferGeometry; args?: unknown[]; children?: ReactNode };
/** 一个写成 JSX 的网格在地图上占多大一块地、有多高（拉开之前）。认 position / rotation / scale，几何体是什么就按什么算 */
function footOf(n: ReactNode, tf: { s: number; ox: number; oz: number }): Foot {
  const out = new THREE.Box3(); let round = 0, cx = 0, cz = 0;
  const walk = (node: ReactNode, parent: THREE.Matrix4, top: boolean) => {
    if (Array.isArray(node)) { node.forEach((c) => walk(c, parent, false)); return; }
    if (!isValidElement(node)) return;
    const p = node.props as ElProps, sc = typeof p.scale === 'number' ? [p.scale, p.scale, p.scale] : p.scale || [1, 1, 1], rot = p.rotation || [0, 0, 0], pos = p.position || [0, 0, 0];
    const m = new THREE.Matrix4().compose(new THREE.Vector3(pos[0], pos[1], pos[2]), new THREE.Quaternion().setFromEuler(new THREE.Euler(rot[0], rot[1], rot[2])), new THREE.Vector3(sc[0], sc[1], sc[2])).premultiply(parent);
    if (node.type !== 'mesh') { walk(p.children, m, false); return; }
    let box: THREE.Box3 | null = null;
    if (p.geometry) { p.geometry.computeBoundingBox(); box = (p.geometry.boundingBox as THREE.Box3).clone(); }
    else Children.forEach(p.children, (c) => {
      if (!isValidElement(c) || typeof c.type !== 'string' || !c.type.endsWith('Geometry')) return;
      const G = (THREE as unknown as Record<string, new (...a: unknown[]) => THREE.BufferGeometry>)[c.type[0].toUpperCase() + c.type.slice(1)]; if (!G) return;
      const args = ((c.props as ElProps).args || []) as unknown[], g = new G(...args); g.computeBoundingBox(); box = (g.boundingBox as THREE.Box3).clone(); g.dispose();
      const rr = ROUND[c.type], flat = c.type === 'circleGeometry';
      if (top && rr && sc[0] === (flat ? sc[1] : sc[2]) && (flat ? Math.abs(rot[0] + Math.PI / 2) < 1e-6 && !rot[1] && !rot[2] : !rot[0] && !rot[2])) { round = rr(args as number[]) * sc[0] * tf.s; cx = m.elements[12]; cz = m.elements[14]; }
    });
    if (box) out.union((box as THREE.Box3).applyMatrix4(m));
  };
  walk(n, new THREE.Matrix4().makeScale(tf.s, tf.s, tf.s).setPosition(tf.ox, 0, tf.oz), true);
  if (out.isEmpty()) { const pos = (isValidElement(n) ? (n.props as ElProps).position : null) || [0, 0, 0], x = pos[0] * tf.s + tf.ox, z = pos[2] * tf.s + tf.oz; return { x0: x - 1, x1: x + 1, z0: z - 1, z1: z + 1, y0: 0, y1: 2 }; }
  if (round) return { x0: cx - round, x1: cx + round, z0: cz - round, z1: cz + round, y0: out.min.y, y1: out.max.y, r: round };
  return { x0: out.min.x, x1: out.max.x, z0: out.min.z, z1: out.max.z, y0: out.min.y, y1: out.max.y };
}

let cityOnce: ReturnType<typeof makeCity> | null = null; const useCity = () => (cityOnce ??= makeCity()); /* 大地图的布局整页只算一次、存在模块里：回大地图不用再把几千个零件重新摆一遍（估算手机上少停一秒多，见 spec-mobile 第 3 项）。这段只读进页面就定了的 isLite()，存档（get().plots）只在点楼的时候才读；场景卸载时释放掉的贴图、材质、实例网格，下次用到时 three.js 会自己重新上传（SceneRoot.tsx 写明了） */
function makeCity() {
  return (() => { /* 原来这里是 useMemo，每回一次大地图就重算一遍；改成马上调用的函数，下面七百多行一行不用动 */
    const glass = winTex('#86c9e6', '#dff3fc'), tan = winTex('#e0c39a', '#33304a'), mkt = winTex('#c94f4f', '#2f2f3f');
    const litA = litTex(7), litB = litTex(31);
    const meshes: ReactNode[] = []; const pins: Pin[] = [], rawPins: Pin[] = []; let k = 0;
    let seed = 20251125;
    const rnd = () => (seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff;
    /* 整块搬家：move(原来的中心, 新的中心, 缩放) 之后，到 unmove() 为止，这段代码造出来的所有东西（方块、楼、模型、地名）都跟着平移、缩放。
       用它把方位放错的地标挪到对的地方，不用去改每个零件的坐标，也不动随机数序列 */
    let tf = { s: 1, ox: 0, oz: 0 };
    const move = (cx: number, cz: number, nx: number, nz: number, sc = 1) => { tf = { s: sc, ox: nx - sc * cx, oz: nz - sc * cz }; };
    const unmove = () => { tf = { s: 1, ox: 0, oz: 0 }; };
    /* 撤下来的地标（mapGone.ts）：那一段代码照样走一遍——随机数照样用掉，后面的东西位置不变——只是什么都不画、不占地 */
    let muted = false; const mute = (on: boolean) => { muted = on; }, gone = (name: string) => GONE.has(name);
    /* 这样东西属于哪一层（见 spread.ts）：
       rigid = 街区里的东西，大小不变。先记下来不放，等所有街区都摆完，再分“整体”、算每个整体挪多少，然后才放进场景；
       base = 底图（地、海、路），整体放大；
       fill = 位置已经是最后的位置了（填充楼、某些人的家、攒好的实例化网格），原样放进去 */
    let layer: 'rigid' | 'base' | 'fill' = 'rigid'; const baseMeshes: ReactNode[] = [];
    // 实例化的桶：同一类东西攒在一起，最后各画一次
    type FI = { p: [number, number, number]; s: [number, number, number]; r?: number; c?: string; street?: District };
    let streetHit: District | undefined;
    const groups: Record<string, FI[]> = {};
    const residentialLots: [number,number][] = [];
    const roofHeights = new Map<string, number>();
    const houseLot = (x: number, z: number, roof = 0) => {
      const hx = Math.round(x), hz = Math.round(z);
      residentialLots.push([hx, hz]);
      if (roof) roofHeights.set(hx + ':' + hz, roof);
    };
    const rigidHomes = new Map<number, [number,number,number]>();
    const registerLastHome = (x: number, z: number, roof: number) => {
      if (!muted) rigidHomes.set(held.length - 1, [tf.ox + x * tf.s, tf.oz + z * tf.s, roof * tf.s]);
    };
    type Held = { foot: Foot; node?: ReactNode; tf?: { s: number; ox: number; oz: number }; key?: string; it?: FI };
    const held: Held[] = []; const ties: number[][] = []; let tying: number[] | null = null;
    const hold = (h: Held) => { if (tying) tying.push(held.length); held.push(h); };
    /** 这一段代码摆出来的东西，不管挨不挨着都算一个整体（老公寓群：楼和楼之间的巷子、墙上的空调都得对得上） */
    const tie = (fn: () => void) => { if (tying) { fn(); return; } tying = []; fn(); if (tying.length > 1) ties.push(tying); tying = null; };
    const push = (n: ReactNode) => {
      if (muted) return;
      if (layer === 'rigid') { hold({ foot: footOf(n, tf), node: n, tf }); return; }
      (layer === 'base' ? baseMeshes : meshes).push(tf.s === 1 && !tf.ox && !tf.oz ? n : <group key={'mv' + k++} position={[tf.ox, 0, tf.oz]} scale={tf.s}>{n}</group>);
    };
    const put = (key: string, it0: FI) => {
      if (muted) return;
      const it: FI = tf.s === 1 && !tf.ox && !tf.oz ? it0 : { ...it0, p: [it0.p[0] * tf.s + tf.ox, it0.p[1] * tf.s, it0.p[2] * tf.s + tf.oz], s: [it0.s[0] * tf.s, it0.s[1] * tf.s, it0.s[2] * tf.s] };
      if (streetHit) it.street = streetHit;
      if (layer === 'rigid') { const hx = (it.r ? Math.max(it.s[0], it.s[2]) * 0.71 : it.s[0] / 2), hz = (it.r ? Math.max(it.s[0], it.s[2]) * 0.71 : it.s[2] / 2);
        hold({ foot: { x0: it.p[0] - hx, x1: it.p[0] + hx, z0: it.p[2] - hz, z1: it.p[2] + hz, y0: it.p[1] - it.s[1] / 2, y1: it.p[1] + it.s[1] / 2 }, key, it }); return; }
      (groups[layer === 'base' ? 'base:' + key : key] ??= []).push(it);
    };
    // 纯色方块：道路、地块、地标的零件，几百个。以前每个单独画一次，现在全进“彩色方块”这个桶，一共只画一次
    const box = (x: number, z: number, w: number, d: number, h: number, color: string, y0 = 0) => put('box', { p: [x, y0 + h / 2, z], s: [w, h, d], c: color });
    // 带窗楼（侧面贴窗、夜里亮灯；顶面纯色）
    const bld = (x: number, z: number, w: number, d: number, h: number, t: THREE.Texture, roof: string, y0 = 0, k2 = 1, residential = false) => {
      const [a, b] = winPair(t, rnd() < 0.5 ? litA : litB, Math.max(1, Math.round(Math.max(w, d) / 6)), Math.max(2, Math.round(h / 7)));
      const s = litMat(a, b, '#ffffff', k2); const r = new THREE.MeshLambertMaterial({ color: roof });
      push(<mesh key={k++} position={[x, y0 + h / 2, z]} userData={residential ? { live: true } : undefined}
        onClick={residential ? e => { const p = e.object.getWorldPosition(new THREE.Vector3()); onBuilding(e, { p: [p.x,p.y,p.z], s: [w,h,d] }); } : undefined}
        material={[s, r]} geometry={wallsRoofBox(w, h, d)} />);
      if (residential) registerLastHome(x,z,y0+h);
    };
    const plot = (x: number, z: number, s: number, color = '#cfcabd') => box(x, z, s, s, 0.6, color, 1);
    /* 路永远算底图：不管在哪一段代码里修的，都跟着底图整体放大 */
    const road = (x: number, z: number, w: number, d: number, hwy = false) => {
      const was = layer; layer = 'base';
      box(x, z, w, d, 1, C_ROAD);
      if (hwy) { /* an expressway: concrete shoulders, a painted median and edge lines instead of the yellow centre line */
        const across = w < d; /* true = the road runs north–south */
        box(x, z, across ? w + 2.6 : w - 0.6, across ? d - 0.6 : d + 2.6, 0.7, C_EDGE);
        box(x, z, across ? 1 : w * 0.985, across ? d * 0.985 : 1, 0.08, C_LINE, 1);
        for (const s of [-1, 1]) box(across ? x + s * (w / 2 - 0.9) : x, across ? z : z + s * (d / 2 - 0.9), across ? 0.45 : w * 0.985, across ? d * 0.985 : 0.45, 0.07, C_LINE, 1);
      } else push(<mesh key={k++} rotation={[-Math.PI / 2, 0, w < d ? Math.PI / 2 : 0]} position={[x, 1.06, z]}><planeGeometry args={[Math.max(w, d) * 0.96, 0.9]} /><meshBasicMaterial color="#ffd23f" /></mesh>);
      layer = was;
    };
    const water = (x: number, z: number, w: number, d: number) =>
      push(<mesh key={k++} rotation={[-Math.PI / 2, 0, 0]} position={[x, 0.3, z]}><planeGeometry args={[w, d]} /><meshLambertMaterial color="#4db6e6" /></mesh>);
    const tower = (x: number, z: number, h: number) => { const s = 10 + rnd() * 4; bld(x, z, s, s, h, glass, '#cfe9f5', 1); box(x, z, s * 0.4, s * 0.4, 4, '#cfe9f5', 1 + h); };
    const supertall = (x: number, z: number, h: number, c = '#e3ebf1') => {
      bld(x, z, 14, 14, h * 0.5, glass, c, 1, 0.8); bld(x, z, 10, 10, h * 0.32, glass, c, 1 + h * 0.5, 0.8); bld(x, z, 6.4, 6.4, h * 0.18, glass, c, 1 + h * 0.82, 0.8);
      push(<mesh key={k++} position={[x, 1 + h + 9, z]}><coneGeometry args={[1.2, 18, 6]} /><meshLambertMaterial color="#cfd8dc" /></mesh>);
    };
    const handshake = (x: number, z: number) => tie(() => { for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) { const h = 22 + rnd() * 16; bld(x - 9 + i * 9, z - 9 + j * 9, 7.2, 7.2, h, tan, '#d8c29a', 1, 1.2, true); box(x - 9 + i * 9 - 1.4, z - 9 + j * 9 - 1, 1.4, 1.4, 1.4, '#b9c0c7', 1 + h); } });
    const market = (x: number, z: number, color: string) => { bld(x, z, 30, 22, 16, mkt, color, 1, 1.2); box(x, z + 11.2, 30, 0.6, 3, '#ffcf3f', 10); box(x, z - 11.2, 30, 0.6, 3, '#39c3ff', 10); };
    const mall = (x: number, z: number, color: string) => { box(x, z, 34, 26, 12, color, 1); box(x, z, 34, 26, 1, '#ffffff', 13); };
    const house = (x: number, z: number, color: string) => { box(x, z, 9, 9, 7, color, 1); registerLastHome(x,z,12); push(<mesh key={k++} rotation={[0, Math.PI / 4, 0]} position={[x, 10, z]}><coneGeometry args={[7.5, 4, 4]} /><meshLambertMaterial color="#c0714a" /></mesh>); };
    const park = (x: number, z: number, s: number) => { plot(x, z, s, '#8fd27a'); push(<mesh key={k++} rotation={[-Math.PI / 2, 0, 0]} position={[x + 14, 1.7, z + 6]}><circleGeometry args={[s * 0.16, 20]} /><meshLambertMaterial color="#4db6e6" /></mesh>); };
    const billboard = (x: number, z: number, color: string, text: string) => {
      box(x, z, 1.2, 1.2, 10, '#9aa0a6', 1); const tx = textTex(color, text);
      push(<mesh key={k++} position={[x, 17, z]}><planeGeometry args={[22, 11]} /><meshBasicMaterial map={tx} side={THREE.DoubleSide} /></mesh>);
    };
    /* A pin is a name you can tap to go in (budget.ts): a district, or one of the landmarks that are still in the game (SPOT_BY_PIN only knows those). Any other name passed here gets no marker at all — its building is scenery */
    const pin = (x: number, z: number, name: string, big?: boolean, to?: District, y?: number) => !muted && !GONE.has(name) && (!!to || !!SPOT_BY_PIN[name]) && rawPins.push({ x: x * tf.s + tf.ox, y: (y ?? (big ? 64 : 28)) * (tf.s < 1 ? Math.max(0.75, tf.s) : 1), z: z * tf.s + tf.oz, name, big, to }); /* 先记拉开之前的位置，等街区都摆完再落位 */

    // ── Base layer: land, Lake Ontario, the Don and the Humber, the green belt along the shore, the roads ──
    /* The land is one big piece that carries on to the west, north and east (geo.ts COAST); water is only to the south. */
    const lam = (c: string) => <meshLambertMaterial color={c} />;
    layer = 'base';
    push(<mesh key={k++} rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.6, 0]}><circleGeometry args={[4200, 48]} /><meshLambertMaterial color={C_WATER} /></mesh>);
    /* The flat pieces of the base map — the sand along the shore, the wooded valleys, the rivers, the parks, the expressways and the streets that follow a curve —
       are all gathered into one mesh (every vertex carries its colour), drawn once. ribbon() lays a strip of a given width along a line of points; blob() is an ellipse */
    const flatPos: number[] = [], flatCol: number[] = [], fcol = new THREE.Color();
    const tri = (ax: number, az: number, bx: number, bz: number, cx: number, cz: number, y: number) => { flatPos.push(ax, y, az, bx, y, bz, cx, y, cz); for (let i = 0; i < 3; i++) flatCol.push(fcol.r, fcol.g, fcol.b); };
    const ribbon = (path: Pt[], w: number, y: number, c: string) => {
      fcol.set(c); let pl: Pt | null = null, pr: Pt | null = null;
      for (let i = 0; i < path.length; i++) {
        const a = path[Math.max(0, i - 1)], b = path[Math.min(path.length - 1, i + 1)], dx = b[0] - a[0], dz = b[1] - a[1], L = Math.hypot(dx, dz) || 1, nx = (-dz / L) * w / 2, nz = (dx / L) * w / 2;
        const l: Pt = [path[i][0] + nx, path[i][1] + nz], r: Pt = [path[i][0] - nx, path[i][1] - nz];
        if (pl && pr) { tri(pl[0], pl[1], l[0], l[1], pr[0], pr[1], y); tri(pr[0], pr[1], l[0], l[1], r[0], r[1], y); }
        pl = l; pr = r;
      }
    };
    const blob = (cx: number, cz: number, rx: number, rz: number, y: number, c: string, seg = 24) => { fcol.set(c); for (let i = 0; i < seg; i++) { const a0 = (i / seg) * Math.PI * 2, a1 = ((i + 1) / seg) * Math.PI * 2; tri(cx, cz, cx + Math.cos(a1) * rx, cz + Math.sin(a1) * rz, cx + Math.cos(a0) * rx, cz + Math.sin(a0) * rz, y); } };
    { const land = new THREE.Shape(COAST_LINE.map(([x, z]) => new THREE.Vector2(x, -z)));
      push(<mesh key={k++} rotation={[-Math.PI / 2, 0, 0]}><shapeGeometry args={[land]} /><meshLambertMaterial color={C_LAND} /></mesh>);
      ribbon(SHORE_LINE, 9, -0.25, C_SAND); /* a strip of sand all along the lake, half of it showing from under the land */
      /* hills, islets, reservoirs and Rouge Beach are drawn by MapTerrain.tsx (terrain.ts); minor terrain labels are added here. The Bluffs and Rouge Beach have dedicated landmark pins below */
      for (const n of terrainNames()) if (!n.big) pin(n.x, n.z, n.name, false, undefined, n.y); }
    /* The ravines: a darker wooded valley under each river (it stops short of the lake), then the water winding down the middle; the parks are the same green */
    for (const w of WATERWAYS) if (w.valley) { const p = w.path.filter(([x, z]) => onLand(x, z, w.valley * 0.45)); if (p.length > 1) ribbon(p, w.valley, 0.15, C_WOOD); }
    for (const p of PARKS) blob(p.x, p.z, p.rx, p.rz, 0.15, C_WOOD);
    for (const w of WATERWAYS) ribbon(w.path, w.w, 0.32, C_WATER);
    // The lower Niagara River reaches the south shore of Lake Ontario. A local road reaches the west bank.
    ribbon([[119,550],[108,526],[98,500],[102,487],[112,478],[106,472],[100,466]],6.2,.34,C_WATER);
    ribbon([[-885,187],[-1024,219],[-1057,273],[-1028,337],[-903,371],[-699,417],[-393,444],[-125,485],[71,491],[80,500]],4.4,.36,C_ROAD);
    /* Downtown is paved: concrete-grey ground from Bathurst to the Don valley and from Bloor to the harbour (and the Yorkville strip north of Bloor). The real parks stay green: they are their own lawns */
    { const pave = (x0: number, z0: number, x1: number, z1: number) => { fcol.set('#c8c3b8'); tri(x0, z0, x0, z1, x1, z0, 0.08); tri(x1, z0, x0, z1, x1, z1, 0.08); };
      pave(-178, 0, 172, 158); pave(-178, 158, 126, 176); pave(-76, -32, -6, 0); }
    /* The rail corridor into Union Station: a band of ballast with two tracks, on the lake side of the Gardiner */
    ribbon([[-332, 123], [216, 123]], 5.6, 0.5, '#74695f'); for (const z of [121.6, 124.4]) { ribbon([[-332, z - 0.45], [216, z - 0.45]], 0.3, 0.56, '#d8d4cc'); ribbon([[-332, z + 0.45], [216, z + 0.45]], 0.3, 0.56, '#d8d4cc'); }
    /* Ontario Place: the little islands off the Exhibition grounds, with the white dome of the Cinesphere and the pods */
    blob(-214, 225, 17, 7, -0.2, C_SAND); blob(-214, 225, 14.6, 5.2, 0.15, C_WOOD);
    push(<mesh key={k++} position={[-221, 0.2, 225]}><sphereGeometry args={[4, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2]} />{lam('#f4f6f7')}</mesh>);
    for (let i = 0; i < 3; i++) box(-212 + i * 5.4, 225.4, 3.6, 3.6, 2.6, '#eef1f4', 0.2);
    // Roads: Bloor St, Highway 401, the five north–south roads, Highway 407. Both ends of each run into a tunnel mouth (portals.ts)
    road(5.5, AVE_Z, 1203, 26); road(21, RING_Z, 986, 22, true); ROADS_X.forEach((rx, i) => road(rx, 3, 20, 386, i === 0)); road(40, OUTER_Z, 1380, 10, true);
    /* The expressways that follow a curve (the DVP up the Don valley, the 400, the 427 north of the 401, the Gardiner under the viaduct) and the diagonal streets (Kingston Rd, Dundas W, Queens Quay).
       The straight arterials and the local streets are laid after the districts are placed (see "Streets" below), so they can stop where a block stands */
    for (const s of STREETS) {
      if (s.kind === 'hwy') { ribbon(s.path, s.w + 2.6, 1.05, C_EDGE); ribbon(s.path, s.w, 1.12, C_ROAD); ribbon(s.path, 0.8, 1.19, C_LINE); }
      else if (s.curved) ribbon(s.path, s.w, 0.95, C_ART);
    }
    /* The big bridges: where Bloor St crosses the Don (the Prince Edward Viaduct) and the Humber, a pale deck wider than the road and a parapet on each side */
    for (const w of WATERWAYS) { if (!w.valley) continue; const at = [...w.path].sort((a, b) => Math.abs(a[1] - AVE_Z) - Math.abs(b[1] - AVE_Z))[0]; if (Math.abs(at[1] - AVE_Z) > 10 || Math.abs(at[0]) > 590) continue; const len = w.valley + 8;
      box(at[0], AVE_Z, len, 40, 0.8, '#d9d4c8'); for (const s of [-1, 1]) { box(at[0], AVE_Z + s * 19.6, len, 0.9, 2.4, '#efe9dc'); for (let i = -2; i <= 2; i++) box(at[0] + i * len * 0.22, AVE_Z + s * 21, 1.6, 2, 3.2, '#efe9dc'); } }
    const flatGeo = new THREE.BufferGeometry();
    flatGeo.setAttribute('position', new THREE.Float32BufferAttribute(flatPos, 3)); flatGeo.setAttribute('color', new THREE.Float32BufferAttribute(flatCol, 3));
    flatGeo.setAttribute('normal', new THREE.Float32BufferAttribute(new Float32Array(flatPos.length).map((_, i) => (i % 3 === 1 ? 1 : 0)), 3)); flatGeo.computeBoundingSphere();
    layer = 'rigid'; /* from here down: districts and landmarks, each drawn around its own centre and placed with at() */

    /** Draw something around (0, 0) and put it at (x, z), optionally scaled */
    const at = (x: number, z: number, fn: () => void, sc = 1) => { move(0, 0, x, z, sc); fn(); unmove(); };
    const pad = (w: number, d: number, c = '#cfcabd', x = 0, z = 0) => box(x, z, w, d, 0.6, c, 1);
    const lawn = (w: number, d: number, x = 0, z = 0) => box(x, z, w, d, 0.6, '#8fd27a', 1);
    const bush = (x: number, z: number, h = 6, c = '#2e7d32') => box(x, z, 4, 4, h, c, 1.6);
    const cone = (x: number, y: number, z: number, r: number, h: number, c: string, seg = 10, rot = 0) => push(<mesh key={k++} rotation={[0, rot, 0]} position={[x, y, z]}><coneGeometry args={[r, h, seg]} />{lam(c)}</mesh>);
    const cyl = (x: number, y: number, z: number, r0: number, r1: number, h: number, c: string, seg = 16) => push(<mesh key={k++} position={[x, y + h / 2, z]}><cylinderGeometry args={[r0, r1, h, seg]} />{lam(c)}</mesh>);
    const pond = (x: number, z: number, r: number, y = 1.75) => push(<mesh key={k++} rotation={[-Math.PI / 2, 0, 0]} position={[x, y, z]}><circleGeometry args={[r, 20]} />{lam('#4db6e6')}</mesh>);
    const dome = (x: number, y: number, z: number, r: number, c: string) => push(<mesh key={k++} position={[x, y, z]}><sphereGeometry args={[r, 18, 10, 0, Math.PI * 2, 0, Math.PI / 2]} />{lam(c)}</mesh>);
    /** A low building with a flat coloured roof band */
    const low = (x: number, z: number, w: number, d: number, h: number, wall: string, roof: string) => { box(x, z, w, d, h, wall, 1.6); box(x, z, w + 0.6, d + 0.6, 0.8, roof, 1.6 + h); };
    /** A gabled little house */
    const hut = (x: number, z: number, wall: string, roof = '#8d4a3a', s = 7) => { box(x, z, s, s, s * 0.75, wall, 1.6); cone(x, 1.6 + s * 0.75 + s * 0.2, z, s * 0.82, s * 0.45, roof, 4, Math.PI / 4); };

    // ═══ The waterfront (south of the Gardiner), west to east ═══
    // Port Credit: the harbour at the mouth of the Credit River — a marina, a strip of patios, the old freighter (Landmarks.tsx) and the lighthouse
    at(-560, 146, () => {
      pad(64, 26, '#d6d2c8');
      for (let i = 0; i < 6; i++) low(-26 + i * 9, -6, 7.4, 8, 5 + (i % 3), ['#f1e2c4', '#e8d0c0', '#dfe6ea'][i % 3], ['#c0563c', '#3f6f9c', '#5d7d4a'][i % 3]);
      for (let i = 0; i < 5; i++) { box(-20 + i * 8, 9, 0.5, 9, 0.5, '#b08a5a', 1.6); box(-20 + i * 8 + 2.4, 10, 2.2, 5, 1.2, '#fafafa', 1.6); }
      pin(0, 0, 'Port Credit', true, 'shekou', 26);
    });
    at(-522, 160, () => { cyl(0, 1, 0, 2.4, 3.2, 13, '#f5f7f8', 12); cyl(0, 14, 0, 3.3, 3.3, 1.2, '#c62828', 12); cyl(0, 15.2, 0, 1.8, 1.8, 3, '#263238', 10); cone(0, 19.4, 0, 2.6, 2.6, '#c62828', 10); pin(0, 0, 'Port Credit Lighthouse', false, undefined, 28); });
    // Lakeview: the old power-station lands on the Mississauga shore, now a building site (hoardings, a half-built tower, a crane)
    at(-468, 144, () => {
      box(0, 0, 40, 30, 0.6, '#c9b48a', 1);
      for (let i = 0; i < 5; i++) { box(-6, -2, 15, 13, 0.6, '#b9bec4', 1.6 + 4 * (i + 1)); for (const [cx, cz] of [[-13, -8], [1, -8], [-13, 4], [1, 4]]) box(cx, cz, 1.2, 1.2, i ? 3.4 : 4, '#9aa3ab', i ? 1.6 + 4 * i + 0.6 : 1.6); }
      box(12, 6, 1.6, 1.6, 36, '#f9a825', 1.6); box(4, 6, 30, 1.1, 1.1, '#f9a825', 37.6); box(19, 6, 4, 2.2, 2.2, '#6d6d6d', 35.2);
      box(0, -14.6, 40, 0.5, 2.2, '#1e88e5', 1.6); box(0, 14.6, 40, 0.5, 2.2, '#1e88e5', 1.6); box(-19.6, 0, 0.5, 29, 2.2, '#1e88e5', 1.6); box(19.6, 0, 0.5, 29, 2.2, '#1e88e5', 1.6);
      pin(0, 0, 'Lakeview Construction Site', false, undefined, 46);
    });
    // Humber Bay Shores: the wall of lakeside condos west of the Humber
    at(-385, 144, () => {
      pad(38, 28);
      for (const [dx, dz, hh] of [[-12, -7, 62], [12, -7, 74], [-12, 7, 68], [12, 7, 56]]) { bld(dx, dz, 9, 9, hh, glass, '#cfe9f5', 1.6, 1, true); box(dx, dz, 3.6, 3.6, 3, '#b0bec5', 1.6 + hh); }
      box(0, 0, 10, 8, 0.3, '#7cb86a', 1.6); box(0, 0, 3, 3, 0.4, '#4fa8d8', 1.9);
      pin(0, 0, 'Humber Bay Shores', true, undefined, 84);
    });
    // The white arch footbridge over the mouth of the Humber, and Humber Bay Park on its landfill arm west of the river
    at(-340, 150, () => { box(0, 0, 34, 3, 0.6, '#e8ecef', 2.2); push(<mesh key={k++} position={[0, 2.6, 0]} rotation={[0, 0, 0]}><torusGeometry args={[13, 0.7, 6, 20, Math.PI]} />{lam('#ffffff')}</mesh>); });
    at(-382, 190, () => {
      lawn(46, 26); pond(8, 2, 7); for (const [x, z] of [[-18, -8], [-10, 7], [-2, -9], [16, -8], [18, 8], [-18, 9]]) bush(x, z, 6);
      box(-6, 0, 16, 1.4, 0.4, '#e6dcc6', 1.6);
      pin(0, 0, 'Humber Bay Park', false, undefined, 16);
    });
    // Exhibition Place: the CNE midway — the big wheel is in Landmarks.tsx, here are the gate and the tents
    at(-194, 146, () => {
      pad(44, 24, '#d8d4c8'); for (let i = 0; i < 4; i++) cone(-15 + i * 10, 5.4, 8, 3.6, 5, ['#e53935', '#fdd835', '#1e88e5', '#43a047'][i], 8);
      box(-18, -8, 2, 2, 9, '#e8e2d5', 1.6); box(-10, -8, 2, 2, 9, '#e8e2d5', 1.6); box(-14, -8, 12, 2.4, 1.6, '#e8e2d5', 10.6);
      pin(0, 0, 'CNE Ferris Wheel', true, undefined, 46);
    });
    // Harbourfront: the boardwalk, a pond that turns into a rink, sailboats at the slips
    at(-150, 146, () => {
      lawn(38, 28); pond(4, 2, 7); box(0, 11, 36, 4, 0.5, '#c8a66a', 1.6);
      for (let i = 0; i < 4; i++) { box(-13 + i * 9, 15.5, 1.2, 5, 0.5, '#b08a5a', 1.6); box(-13 + i * 9, 16, 0.3, 0.3, 6, '#eceff1', 2.1); }
      low(-12, -8, 12, 8, 6, '#e3d9c8', '#3f6f9c'); for (const [x, z] of [[12, -9], [15, 4], [-16, 4]]) bush(x, z, 5);
      pin(0, 0, 'Harbourfront', true, 'bay', 20);
    });
    // Rogers Centre: the stadium itself is in Landmarks.tsx (ChunJian), just west of the CN Tower; only its name pin is here
    at(-100, 146, () => { pin(0, 0, 'Rogers Centre', false, undefined, 30); }, 0.7);
    // CN Tower: the model is in Landmarks.tsx; the name hangs high on the shaft
    pin(-60, 142, 'CN Tower', true, undefined, 236);
    // Ripley's Aquarium: a blue-grey shell at the foot of the tower
    at(-14, 148, () => { dome(0, 1, 0, 10, '#29b6f6'); box(0, 10, 13, 4, 5, '#ffffff', 1); box(-4, 12.2, 2, 0.4, 2, '#1565c0', 2); pin(0, 0, "Ripley's Aquarium", false, undefined, 22); });
    // Union Station: the long limestone hall with its row of columns, and the train shed behind it
    at(26, 134, () => {
      box(0, 0, 46, 14, 10, '#d9d2c2', 1); box(0, 0, 48, 16, 1.2, '#b8b0a0', 11); box(0, -1, 18, 15, 5, '#cfc7b6', 12.2);
      for (let i = 0; i < 9; i++) box(-16 + i * 4, 7.4, 1.2, 1.2, 9, '#ece6d8', 1);
      box(0, -9.5, 44, 4, 6, '#9fb4c2', 1);
      pin(0, 0, 'Union Station', true, undefined, 30);
    });
    // South of Union Station: the old postal-building facade, glazed entrance and low arena roof.
    at(25, 155, () => {
      pad(27, 19, '#b7b3aa');
      box(0, 0, 24, 15, 6.8, '#b59277', 1);
      box(0, 0, 24.8, 15.6, 1.0, '#7b838c', 7.8);
      box(0, 0, 19.6, 12.2, 1.5, '#adb5be', 8.8);
      box(0, 7.6, 17.2, 0.6, 4.4, '#638598', 1);
      for (let i = -3; i <= 3; i++) box(i * 2.5, 8.0, 0.45, 0.55, 4.8, '#e3d3b5', 1);
      box(0, 7.9, 18, 1.1, 0.7, '#b31336', 6);
      pin(0, 0, 'Scotiabank Arena', true, undefined, 25);
    });
    // Harbour Castle Hotel: the tower is in Landmarks.tsx
    pin(66, 146, 'Harbour Castle Hotel', false, undefined, 60);
    // The ferry docks at the foot of Yonge St: the shed, the slips, a strip of trees. The boat to the Islands leaves from here (Sea.tsx)
    at(96, 150, () => {
      box(0, -3, 18, 8, 5, '#eceff1', 1); box(0, -3, 19, 9, 0.8, '#1565c0', 6); box(-5, 6, 2, 12, 0.6, '#b08a5a', 1.4); box(5, 6, 2, 12, 0.6, '#b08a5a', 1.4);
      for (let i = 0; i < 5; i++) cone(-10 + i * 5, 4.5, -10, 2.4, 5, i % 2 ? '#2e7d32' : '#388e3c', 6);
      pin(0, 0, 'Ferry Docks', false, undefined, 16);
    });
    // Sugar Beach: sand, pink umbrellas, the sugar refinery next door
    at(124, 150, () => {
      box(0, 2, 24, 16, 0.5, '#f1dfae', 1); for (const [x, z] of [[-7, 0], [0, 5], [7, 1], [-2, -3]]) { box(x, z, 0.4, 0.4, 3.4, '#eceff1', 1.5); cone(x, 5.6, z, 2.6, 1.4, '#f48fb1', 8); }
      low(0, -9, 20, 6, 8, '#e9e4da', '#b0bec5');
      pin(0, 0, 'Sugar Beach', false, undefined, 16);
    });
    // Port Lands: container stacks and silos east of the Don; the ship cranes are in Landmarks.tsx. The fish market street is here
    at(240, 142, () => {
      pad(56, 28, '#b9b6ae');
      ['#c62828', '#1565c0', '#2e7d32', '#ef6c00', '#6a1b9a', '#00838f'].forEach((c, i) => box(-18 + (i % 3) * 18, -6 + Math.floor(i / 3) * 12, 14, 5.4, 4 + (i % 2) * 4, c, 1.6));
      cyl(22, 1.6, -7, 3, 3, 14, '#d8d4c8', 12); cyl(22, 1.6, 0, 3, 3, 14, '#d8d4c8', 12);
      pin(0, 0, 'Port Lands', true, 'yantian', 40);
    });
    // Portlands Energy Centre: the gas-fired power plant by the ship channel — boiler house, turbine hall, one tall stack
    at(296, 142, () => {
      pad(40, 28, '#c9ccd1'); box(-6, -3, 20, 13, 16, '#b8c0c8', 1.6); box(-6, 3.7, 20, 0.4, 1.6, '#1565c0', 12); box(10, 0, 11, 16, 9, '#cfd8dc', 1.6);
      cyl(-15, 1.6, 8, 1.6, 2, 42, '#eceff1', 12); for (const y of [14, 26, 38]) cyl(-15, y, 8, 2.2, 2.2, 3, '#e53935', 12);
      pin(0, 0, 'Portlands Energy Centre', false, undefined, 54);
    });
    // Woodbine Beach: the long sandy beach of the east end — umbrellas, a boardwalk, volleyball nets
    at(400, 164, () => {
      box(0, 4, 110, 22, 0.8, '#f1dfae', 1); box(0, -9, 110, 3, 0.5, '#c8a66a', 1.6);
      ['#ef5350', '#42a5f5', '#ffee58', '#66bb6a', '#ab47bc', '#ff8a65'].forEach((c, i) => cone(-44 + i * 17, 5, 2 + (i % 2) * 6, 4.2, 3, c, 8));
      for (const x of [-20, 20]) { box(x - 4, 9, 0.3, 0.3, 3, '#eceff1', 1.8); box(x + 4, 9, 0.3, 0.3, 3, '#eceff1', 1.8); box(x, 9, 8, 0.15, 1, '#ffffff', 3.4); }
      pin(0, 0, 'Woodbine Beach', true, 'meisha', 16);
    });
    // R.C. Harris Water Treatment Plant: the "palace of purification" above the lake at the end of Queen St — buff brick halls, round settling basins
    at(490, 144, () => {
      pad(40, 28, '#cfd8dc'); low(0, -5, 28, 9, 9, '#e3cfa8', '#8a9a5b'); box(0, -5, 6, 10, 6, '#e3cfa8', 10.6);
      for (const cx of [-9, 9]) { cyl(cx, 1.6, 7, 6.4, 6.4, 2.2, '#b0bec5', 20); push(<mesh key={k++} rotation={[-Math.PI / 2, 0, 0]} position={[cx, 3.9, 7]}><circleGeometry args={[5.6, 20]} />{lam('#4db6e6')}</mesh>); }
      pin(0, 0, 'R.C. Harris Water Plant', false, undefined, 22);
    });
    // The Scarborough Bluffs themselves are terrain (terrain.ts); Bluffer's Park is the marina and beach at their foot
    pin(575, 150, 'Scarborough Bluffs', true, undefined, 52);
    at(540, 170, () => { box(0, 0, 36, 10, 0.6, '#f1dfae', 1); for (let i = 0; i < 4; i++) { box(-12 + i * 8, 2, 0.5, 6, 0.5, '#b08a5a', 1.6); box(-10 + i * 8, 3, 2, 4.6, 1.2, '#fafafa', 1.6); } pin(0, 0, "Bluffer's Park", false, undefined, 14); });
    // Guild Park: the artists' colony on the Scarborough shore — the Guild Inn, and salvaged stone columns and arches standing in the gardens
    at(696, 146, () => {
      lawn(52, 28); low(-12, -6, 20, 10, 8, '#f1ede4', '#6d4c41');
      for (let i = 0; i < 5; i++) box(4 + i * 4.4, 4, 1.4, 1.4, 9, '#e8e2d5', 1.6); box(12.8, 4, 20, 1.8, 1.4, '#e8e2d5', 10.6);
      for (const [c, dx, dz] of [['#ef9a9a', -18, 8], ['#90caf9', -9, 9], ['#fff59d', 0, 10], ['#a5d6a7', 20, -8]] as [string, number, number][]) box(dx, dz, 6, 6, 5, c, 1.6);
      pin(0, 0, 'Guild Park', true, 'dafen', 22);
    });
    // Rouge Beach is terrain (terrain.ts XICHONG); only the name here
    pin(800, 168, 'Rouge Beach', true, undefined, 16);
    // Frenchman's Bay: Pickering's harbour — a row of bright cottages facing the marina
    at(900, 160, () => {
      box(0, 8, 60, 8, 0.5, '#f1e2b8', 1);
      { const cc = ['#ef9a9a', '#90caf9', '#fff59d', '#a5d6a7', '#ce93d8', '#ffcc80']; for (let i = 0; i < 6; i++) { box(-25 + i * 10, -3, 8, 9, 7 + (i % 3) * 2, cc[i], 1); box(-25 + i * 10, -3, 8.6, 9.6, 0.8, '#fafafa', 8 + (i % 3) * 2); } }
      pin(0, 0, "Frenchman's Bay", false, undefined, 20);
    });
    // Pickering Village: the old main street east of the Rouge
    at(890, 100, () => {
      pad(50, 30, '#d6d2c8'); for (let i = 0; i < 8; i++) hut(-18 + (i % 4) * 12, -7 + Math.floor(i / 4) * 14, ['#d7ccc8', '#efe9dc', '#e8d0c0'][i % 3], ['#6d4c41', '#8d4a3a'][i % 2]);
      box(22, 0, 4, 4, 14, '#efe9dc', 1.6); cone(22, 18.6, 0, 3.4, 6, '#4e4a48', 4, Math.PI / 4);
      pin(0, 0, 'Pickering Village', true, 'dapeng', 30);
    });

    // ═══ Downtown (between the Gardiner and Bloor), three rows: King / Front, Dundas / Queen, College / Bloor ═══
    // The three clusters of old walk-up rentals: Parkdale, St. James Town, Scarborough
    HANDSHAKES.forEach(([x, z]) => handshake(x, z));
    pin(-282, 82, 'Parkdale', true, 'village', 48); pin(56, 33, 'St. James Town', true, 'village', 48); pin(430, -170, 'Scarborough Rentals', true, 'village', 48); /* these three sit on geo.ts HANDSHAKES (a test checks) */
    // — row on King / Front —
    // Liberty Village: brick factories turned into tech offices, new glass towers behind them, one old smokestack
    at(-193, 86, () => {
      pad(46, 22);
      for (const [x, z, w, h] of [[-15, 4, 12, 9], [-2, 5, 11, 7], [11, 4, 12, 10]]) low(x, z, w, 9, h, '#a8553e', '#5d4037');
      bld(-12, -6, 8, 8, 44, glass, '#cfe9f5', 1.6); bld(2, -6, 8, 8, 58, glass, '#cfe9f5', 1.6); bld(15, -6, 8, 8, 36, glass, '#cfe9f5', 1.6);
      cyl(20, 1.6, 6, 1.1, 1.5, 22, '#8d4a3a', 10);
      pin(0, 0, 'Liberty Village', true, 'tech', 70);
    });
    // Metro Toronto Convention Centre: a long silver vault by the rail lands
    at(-143, 86, () => {
      pad(44, 16); push(<mesh key={k++} position={[0, 2, 0]} rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[6.4, 6.4, 40, 20, 1, false, 0, Math.PI]} />{lam('#dfe6ea')}</mesh>);
      for (let i = 0; i < 6; i++) box(-17.5 + i * 7, 0, 0.8, 13.2, 0.5, '#90a4ae', 8.1);
      box(-20.5, 0, 1, 12, 6, '#9fd3e6', 1); box(20.5, 0, 1, 12, 6, '#9fd3e6', 1);
      pin(0, 0, 'Convention Centre', false, undefined, 18);
    });
    // Bay Street Bank: a white banking hall with a red band
    at(-500, 60, () => { pad(20, 18); box(0, -1, 15, 11, 12, '#eceff1', 1.6); box(0, 4.7, 15, 0.4, 1.8, '#c62828', 9); box(0, 4.8, 6, 0.3, 4, '#90a4ae', 1.6); pin(0, 0, 'Bay Street Bank', true, undefined, 24); });
    // First Canadian Place and Bay Adelaide Centre: the bank towers of Bay St (models in Landmarks.tsx)
    pin(-86, 86, 'First Canadian Place', true, undefined, 96); pin(-62, 86, 'Bay Adelaide Centre', false, undefined, 60);
    // Fairmont Royal York: the château-roofed hotel across from Union Station
    at(-12, 86, () => {
      pad(20, 18); box(0, 0, 16, 12, 8, '#c9b28a', 1.6); box(0, -1, 10, 8, 30, '#cdb98f', 9.6); box(0, -1, 11, 9, 1, '#5f7a5c', 39.6); cone(0, 43.4, -1, 5.4, 6, '#5f7a5c', 4, Math.PI / 4);
      box(0, 6.4, 8, 3, 0.5, '#8d6e63', 5);
      pin(0, 0, 'Royal York Hotel', true, undefined, 54);
    });
    // The Pasture: bronze cows on the lawn of the TD Centre (model in LocalLife.tsx)
    pin(8, 92, 'The Pasture', false, undefined, 16);
    // St. Lawrence Market: the red-brick market hall with its arched roof, stalls out front
    at(42, 86, () => {
      pad(48, 22, '#d7c7a8'); box(-2, -3, 36, 12, 8, '#a8553e', 1.6);
      push(<mesh key={k++} position={[-2, 9.6, -3]} rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[6, 6, 36, 16, 1, false, 0, Math.PI]} />{lam('#8d9aa3')}</mesh>);
      box(-2, 3.4, 10, 1, 10, '#c0714a', 1.6);
      for (let i = 0; i < 6; i++) { box(-18 + i * 7, 7.5, 5, 4, 3, '#eef1f4', 1.6); box(-18 + i * 7, 7.5, 5.6, 4.6, 0.5, ['#d84315', '#00897b', '#f9a825', '#c2185b', '#1565c0', '#6d4c41'][i], 4.6); }
      pin(0, 0, 'St. Lawrence Market', true, 'dongmen', 22);
    });
    // Distillery District: Victorian brick distillery buildings on cobblestones, a tall stack, the big heart sculpture
    at(105, 86, () => {
      pad(48, 22, '#b7aea0');
      for (const [x, z, w, d, h] of [[-16, -4, 13, 11, 10], [-1, -5, 12, 9, 13], [13, -4, 13, 11, 9], [-12, 7, 14, 6, 7], [8, 7, 16, 6, 8]]) low(x, z, w, d, h, '#8d4a3a', '#3e2f2a');
      cyl(21, 1.6, 6, 1.2, 1.7, 26, '#7d3f31', 10); box(-1, 8.6, 3, 0.6, 3, '#d32f2f', 1.6 + 8);
      pin(0, 0, 'Distillery District', true, 'nantou', 34);
    });
    // — row on Dundas / Queen —
    // Trinity Bellwoods: the big lawn on Queen West, the stone gates on the south side
    at(-200, 60, () => { lawn(28, 22); for (const [x, z] of [[-9, -6], [0, -7], [9, -5], [-7, 5], [8, 6]]) bush(x, z, 6); box(-3, 10, 1.6, 1.6, 6, '#e8e2d5', 1.6); box(3, 10, 1.6, 1.6, 6, '#e8e2d5', 1.6); pin(0, 0, 'Trinity Bellwoods', false, undefined, 16); });
    // Kensington Market: narrow painted houses with awnings, crates of fruit on the sidewalk
    at(-168, 60, () => {
      pad(26, 22, '#d8d0c0');
      { const cc = ['#ef9a9a', '#90caf9', '#fff59d', '#a5d6a7', '#ce93d8', '#ffcc80', '#80cbc4', '#f48fb1']; for (let i = 0; i < 8; i++) { const x = -9 + (i % 4) * 6, z = i < 4 ? -6 : 6; box(x, z, 5.2, 7, 6 + (i % 3), cc[i], 1.6); box(x, z + (i < 4 ? 4 : -4), 5.4, 1.2, 0.4, ['#d84315', '#00897b', '#f9a825', '#1565c0'][i % 4], 4.2); } }
      for (let i = 0; i < 4; i++) box(-8 + i * 5.4, 0, 3, 2, 1.2, ['#43a047', '#e53935', '#fb8c00', '#fdd835'][i], 1.6);
      pin(0, 0, 'Kensington Market', true, undefined, 18);
    });
    // Chinatown (Spadina & Dundas): the red gate, shopfronts with red and gold signs
    at(-136, 60, () => {
      streetHit = 'zhongying';
      pad(28, 24, '#d7c7a8');
      for (let i = 0; i < 8; i++) { const x = -10 + (i % 4) * 6.6, z = i < 4 ? -7 : 7, h = 6 + ((i * 5) % 4); box(x, z, 6, 7.4, h, ['#f3e3c3', '#f6d9b8', '#efe6d0'][i % 3], 1.6); box(x, z + (i < 4 ? 3.9 : -3.9), 6, 0.5, 1.6, i % 2 ? '#c62828' : '#f9a825', 1 + h - 1.6); }
      for (const x of [-4.4, 4.4]) box(x, 0, 1.2, 1.2, 8, '#c62828', 1.6); box(0, 0, 11, 1.8, 1.2, '#f9a825', 9.6); box(0, 0, 13, 2.4, 0.7, '#2e7d32', 10.8);
      streetHit = undefined;
      pin(0, 0, 'Chinatown', true, 'zhongying', 20);
    });
    // Osgoode Hall: the courthouse behind its iron fence — steps, a row of columns, a flat roof
    at(-106, 60, () => {
      lawn(22, 22); box(0, -2, 16, 10, 9, '#e8e2d5', 2.2); box(0, 3.8, 13, 3, 0.8, '#d6cfc0', 1.6); box(0, -2, 17, 11, 1.4, '#cfc7b6', 11.2);
      for (let i = 0; i < 5; i++) box(-6 + i * 3, 2.6, 1, 1, 9, '#f4f0e6', 2.2);
      box(0, 10.6, 22, 0.3, 1.6, '#37474f', 1.6);
      pin(0, 0, 'Osgoode Hall', true, undefined, 22);
    });
    // City Hall: two curved towers around the white saucer of the council chamber; Nathan Phillips Square in front with the arches over the rink and the TORONTO sign
    at(-72, 60, () => {
      pad(40, 26, '#d8d4c8');
      for (const [sx, h] of [[-1, 34], [1, 27]] as [number, number][]) for (let i = -2; i <= 2; i++) box(sx * (9 - i * i * 0.7), -5 + i * 2.4, 2.2, 2.6, h, '#e8ecef', 1.6);
      cyl(0, 1.6, -5, 5, 5, 3, '#f5f7f8', 20); dome(0, 4.6, -5, 5, '#f5f7f8');
      box(8, 6, 16, 9, 0.3, '#bfe3f2', 1.6); for (let i = 0; i < 3; i++) box(3 + i * 5, 6, 0.6, 10, 0.6, '#e8ecef', 6); for (const z of [1.3, 10.7]) for (let i = 0; i < 3; i++) box(3 + i * 5, z, 0.6, 0.6, 5, '#e8ecef', 1.6);
      ['#e53935', '#fb8c00', '#fdd835', '#43a047', '#1e88e5', '#8e24aa', '#d81b60'].forEach((c, i) => box(-17 + i * 2.6, 11, 2, 0.8, 3, c, 1.6));
      pin(0, -4, 'Financial District · City Hall', true, 'cbd', 44); pin(-9, 11, 'TORONTO Sign', false, undefined, 10);
    });
    // Yonge-Dundas Square: the open plaza east of Yonge where the city-wide big screen stands (AdBoard.tsx)
    at(24, 62, () => pad(44, 14, '#d8d4c8'));
    // Allan Gardens: the glass palm house in a small park
    at(104, 60, () => { lawn(30, 22); box(0, -1, 16, 8, 4, '#cfe9f5', 1.6); dome(0, 5.6, -1, 5.4, '#bfe3f2'); for (const [x, z] of [[-11, -7], [11, -7], [-11, 7], [11, 7], [0, 8]]) bush(x, z, 5); pin(0, 0, 'Allan Gardens', false, undefined, 18); });
    // Little India (Gerrard India Bazaar): sari shops and jewellers, gold trim on every roofline
    at(250, 56, () => {
      pad(50, 36);
      ([[-16, -9, 12, 16], [0, -10, 11, 20], [15, -8, 12, 14], [-14, 9, 12, 18], [3, 10, 13, 13], [17, 9, 10, 16]] as [number, number, number, number][])
        .forEach(([x, z, w, h], i) => { box(x, z, w, w, h, ['#f8bbd0', '#ffe0b2', '#b3e5fc', '#dcedc8', '#e1bee7', '#fff9c4'][i], 1.6); box(x, z, w + 0.8, w + 0.8, 1.4, '#d4a017', 1.6 + h); });
      pin(0, 0, 'Little India', true, 'shuibei', 36);
    });
    // — row on College / Bloor —
    // Sunnybrook Hospital, east of midtown (2026-11-27: the six landmarks you can enter were spread over the city — budget.ts. The hospital took the gym's old site, the gym the gaming lounge's in North York, the bank the spa's in Mississauga; the spa and the lounge, scenery now, took the hospital's and the bank's)
    at(66, -32, () => { pad(30, 22); box(-2, -2, 22, 11, 18, '#eef2f5', 1.6); box(9, 5, 9, 9, 10, '#dfe6ec', 1.6); box(-2, 3.7, 2, 0.4, 7, '#e53935', 9); box(-2, 3.7, 7, 0.4, 2, '#e53935', 11.5); pin(0, 0, 'Sunnybrook Hospital', true, undefined, 32); });
    // University of Toronto: University College with its tower, the concrete bulk of Robarts Library, the front campus lawn
    at(-150, 33, () => {
      lawn(46, 24); low(-8, -6, 22, 7, 8, '#b9a88c', '#6b5b45'); box(-8, -6, 4.4, 4.4, 17, '#b9a88c', 1.6); cone(-8, 20.6, -6, 3.6, 4, '#6b5b45', 4, Math.PI / 4);
      box(14, -5, 10, 10, 20, '#9a948a', 1.6); low(-17, 6, 9, 7, 7, '#c9b89c', '#6b5b45'); low(14, 7, 12, 6, 6, '#c9b89c', '#6b5b45');
      pond(-2, 5, 4.6); for (const x of [-22, -6, 4]) bush(x, 9.6, 5);
      pin(0, 0, 'University of Toronto', false, undefined, 30);
    });
    // Royal Ontario Museum: the old stone museum with the glass-and-steel Crystal bursting out of its front
    at(-100, 33, () => {
      pad(30, 22); box(0, -3, 24, 11, 9, '#cbb89a', 1.6); box(0, -3, 25, 12, 1, '#a89878', 10.6);
      for (const [x, r, s] of [[-5, 0.5, 8], [3, -0.6, 10], [9, 0.9, 7]]) push(<mesh key={k++} position={[x, 6, 5]} rotation={[0.35, r, 0.4]}><boxGeometry args={[s, s, s * 0.8]} />{lam('#a9d6e8')}</mesh>);
      pin(0, 0, 'Royal Ontario Museum', true, undefined, 24);
    });
    // Queen's Park: the pink sandstone Legislature at the top of University Ave, lawns and statues around it
    at(-68, 33, () => {
      lawn(24, 24); low(0, -4, 18, 8, 7, '#b98a7a', '#6d4c41'); box(0, -4, 6, 9, 5, '#b98a7a', 9.4); cone(0, 16.6, -4, 4.6, 4.4, '#6d4c41', 4, Math.PI / 4);
      box(0, 6, 3, 3, 3, '#b9b2a4', 1.6); box(0, 6, 1.2, 1, 5, '#7a5a3a', 4.6);
      pin(0, 0, "Queen's Park", true, undefined, 26) /* one marker per district: the Financial District's is at City Hall */;
    });
    // Eaton Centre: the long galleria with its glass barrel roof, the flock of geese hanging inside
    at(4, 33, () => {
      pad(40, 24); box(0, 0, 34, 16, 11, '#e9e4da', 1.6); box(0, 0, 35, 17, 1, '#ffffff', 12.6);
      push(<mesh key={k++} position={[0, 13.4, 0]} rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[4, 4, 32, 14, 1, false, 0, Math.PI]} />{lam('#bfe3f2')}</mesh>);
      box(-15, 0, 8, 17, 16, '#e07a5a', 1.6); box(4, 8.4, 14, 0.5, 8, '#8fd3f4', 1.6);
      pin(0, 0, 'Eaton Centre', true, undefined, 30);
    });
    // Riverdale Farm: a red barn, split-rail paddocks and a pond in the Don valley
    at(108, 33, () => {
      lawn(38, 24); box(-8, -4, 12, 9, 7, '#b03a2e', 1.6); cone(-8, 10.6, -4, 8.6, 4, '#5d2a22', 4, Math.PI / 4); cyl(2, 1.6, -6, 2, 2, 9, '#d8d4c8', 10); cone(2, 12, -6, 2.2, 2.6, '#8d9aa3', 10);
      for (let i = 0; i < 4; i++) box(8, -8 + i * 5.4, 16, 3.6, 0.3, i % 2 ? '#c5d86d' : '#7cb342', 1.6);
      pond(-10, 7, 4); for (const z of [3, 11]) box(8, z, 18, 0.3, 1.2, '#f5f5f5', 1.6);
      pin(0, 0, 'Riverdale Farm', false, undefined, 18);
    });
    // Grenadier Pond in High Park: the long pond, the hillside gardens, the cherry trees
    at(-285, 36, () => {
      lawn(44, 30); push(<mesh key={k++} rotation={[-Math.PI / 2, 0, 0]} position={[-6, 1.75, 0]} scale={[1, 2.2, 1]}><circleGeometry args={[6, 20]} />{lam('#4db6e6')}</mesh>);
      for (const [x, z, c] of [[8, -9, '#f8bbd0'], [14, -3, '#f48fb1'], [9, 4, '#f8bbd0'], [16, 9, '#2e7d32'], [3, 11, '#388e3c'], [-17, -10, '#2e7d32'], [-18, 9, '#388e3c']] as [number, number, string][]) bush(x, z, 6, c);
      pin(0, 0, 'Grenadier Pond', false, undefined, 16);
    });
    // Mississauga: the two curvy Absolute Towers, and a spa down the road
    at(-600, 50, () => {
      pad(40, 26);
      for (const [x, h] of [[-8, 80], [9, 66]] as [number, number][]) for (let i = 0; i < 8; i++) push(<mesh key={k++} position={[x, 1.6 + (i + 0.5) * (h / 8), 0]} rotation={[0, i * 0.26, 0]} scale={[1, 1, 0.74]}><cylinderGeometry args={[5.4, 5.4, h / 8, 18]} />{lam(i % 2 ? '#dfe6ea' : '#cfd8dc')}</mesh>);
      pin(0, 0, 'Absolute Towers', false, undefined, 96);
    });
    at(-200, 33, () => {
      pad(30, 22); box(0, -1, 26, 16, 10, '#e9d8b8', 1.6); box(0, -1, 27.6, 17.6, 1, '#8d1c1c', 11.6); box(0, 7.3, 8, 0.5, 5, '#5d4037', 1.6);
      for (const [dx, y] of [[-6, 14.6], [0, 15.8], [6, 15]]) push(<mesh key={k++} position={[dx, y, -4]}><sphereGeometry args={[2.2, 10, 8]} />{lam('#f7fbff')}</mesh>);
      pin(0, 0, 'Spa & Sauna', true, undefined, 22);
    });

    // ═══ Midtown (between Bloor and the 401) ═══
    // Three entertainment venues, in their respective neighbourhoods.
    at(203, 153, () => {
      pad(25, 17);
      box(0, -1, 22, 12, 8, '#353545', 1.6);
      box(0, 5.2, 21, .44, .52, '#b568ce', 7);
      for (const x of [-6, -2, 2, 6]) box(x, 5.3, 2.7, .45, 4.1, '#506b83', 1.6);
      box(0, 6.5, 19, 2.6, .44, '#242735', 6);
      pin(0, 0, 'REBEL', true, undefined, 16);
    });
    at(-100, 110, () => {
      pad(22, 15);
      box(0, -1, 19, 10, 9, '#a86551', 1.6);
      for (const x of [-6, 0, 6]) box(x, 4.1, 3.6, .36, 3.1, '#789294', 2.1);
      box(0, 4.8, 16, 2.1, .48, '#293d43', 5.6);
      for (const x of [-1.6, 0, 1.6]) {
        cyl(x, 6.1, 5, .31, .64, 1.35, '#fff4de', 7);
        cyl(x, 7.45, 5, .28, .28, .32, '#c04140', 7);
        cyl(x, 7.77, 5, .28, .41, .6, '#fff4de', 7);
      }
      pin(0, 0, 'The Ballroom Bowl', true, undefined, 17);
    });
    at(-241, -32, () => {
      pad(19, 14);
      box(0, -1, 16, 9, 7.5, '#904d42', 1.6);
      for (const x of [-5, 0, 5]) box(x, 3.6, 2.6, .3, 1.7, '#65737d', 6.0);
      box(0, 3.8, 11, .6, 1.12, '#b44846', 4.2);
      box(2.4, 3.65, 2.3, .35, 2.35, '#353240', 1.6);
      box(2.4, 4.45, 5.2, 1.75, .4, '#35313c', 4);
      pin(0, 0, 'Comedy Bar Bloor', true, undefined, 15);
    });
    // Christie Pits: a sunken park with ball courts and a diamond
    at(-198, -32, () => {
      lawn(36, 26); box(-8.5, 0, 15, 20, 0.2, '#2e7d5b', 1.6); box(8.5, 0, 15, 20, 0.2, '#c0563c', 1.6);
      for (const cx of [-8.5, 8.5]) for (const sd of [-1, 1]) { box(cx, sd * 9.4, 0.4, 0.4, 3.4, '#cfd8dc', 1.8); box(cx, sd * 8.9, 2, 0.2, 1.3, '#fafafa', 4.2); }
      for (const sd of [-1, 1]) box(0, sd * 12.4, 35, 0.2, 2.2, '#90a4ae', 1.6);
      pin(0, 0, 'Christie Pits', true, undefined, 14);
    });
    // Casa Loma: the castle on the hill — grey stone, battlements, one round tower with a red cone and one square tower
    at(-150, -36, () => {
      lawn(40, 28); cone(0, 3, 0, 22, 4, '#7fb86a', 14);
      box(0, 0, 26, 10, 12, '#b7b1a4', 3); for (let i = 0; i < 9; i++) box(-12 + i * 3, 5, 1.6, 0.8, 1.6, '#b7b1a4', 15); for (let i = 0; i < 9; i++) box(-12 + i * 3, -5, 1.6, 0.8, 1.6, '#b7b1a4', 15);
      cyl(-13, 3, 3, 3.6, 3.6, 22, '#aaa497', 14); cone(-13, 28.6, 3, 4.4, 7, '#a8402e', 14);
      box(12, -2, 6, 6, 24, '#aaa497', 3); for (const [dx, dz] of [[-2.4, -2.4], [2.4, -2.4], [-2.4, 2.4], [2.4, 2.4]]) box(12 + dx, -2 + dz, 1.4, 1.4, 2, '#aaa497', 27);
      box(0, -1, 8, 12, 5, '#a8402e', 15);
      pin(0, 0, 'Casa Loma', true, 'oct', 40);
    });
    // Toronto Reference Library: a brick box with a big glass corner, just north of Bloor at Yonge
    at(-4, -34, () => { pad(36, 24); box(-3, 0, 24, 16, 16, '#b5553c', 1.6); bld(11, 2, 9, 12, 16, glass, '#dfe6ea', 1.6, 0.8); box(-3, 0, 25, 17, 1, '#8d4a3a', 17.6); pin(0, 0, 'Reference Library', false, undefined, 28); });
    // A 24-hour gym in North York (swapped sites with the gaming lounge, 2026-11-27): a dark two-storey box, one wall all glass, an orange sign on the roof
    at(60, -166, () => { pad(30, 24); box(0, -1, 26, 16, 9, '#37474f', 1.6); box(0, 7.2, 22, 0.4, 6, '#8fd3f4', 2.6); box(0, -1, 14, 1.2, 2.4, '#ff7043', 10.6); pin(0, 0, '24h Gym', true, undefined, 22); });
    // Sunnybrook Park: wooded ravine slopes above the Don
    at(62, -82, () => { cone(0, 8, 0, 20, 14, '#388e3c', 10); cone(13, 6, 6, 11, 10, '#2e7d32', 8); pin(0, 0, 'Sunnybrook Park', false, undefined, 26); });
    // Edwards Gardens: flower beds, a wooden bridge over the creek, a teahouse
    at(116, -84, () => {
      lawn(36, 28); box(0, 2, 34, 3, 0.3, '#4db6e6', 1.7); box(-4, 2, 3, 7, 0.8, '#8d6e63', 2.2);
      for (let i = 0; i < 6; i++) box(-13 + i * 5.2, -8, 4, 4, 1.4, ['#e91e63', '#fdd835', '#ab47bc', '#ff7043', '#f06292', '#ffee58'][i], 1.6);
      hut(11, 9, '#f1ede4', '#6d4c41', 7); for (const [x, z] of [[-14, 9], [-6, 10], [15, -9]]) bush(x, z, 6);
      pin(0, 0, 'Edwards Gardens', false, undefined, 18);
    });
    // Centennial Park Conservatory: the glass growing houses on Elmcrest Road.
    at(-480, -52, () => {
      lawn(32, 20);
      for (const x of [-8, 0, 8]) {
        box(x, 0, 7.7, 14, 4, '#a4c9c3', 1.6);
        for (const dx of [-3.5, 0, 3.5]) box(x+dx, 7.05, .19, .2, 4, '#6b857c', 1.6);
        box(x, 0, 1.2, 14.2, .45, '#70887d', 5.6);
      }
      pin(0, 0, 'Centennial Park Conservatory', false, undefined, 14);
    });

    // ═══ North of the 401 ═══
    at(-652, 49, () => {
      pad(38,28,'#d8d0bd'); box(0,1,24,10,.16,'#72a462',1.75); box(0,9,21,5,.18,'#96c8d3',1.75);
      box(0,-8,15,6,5,'#373e47',1.6); box(0,-8,18,8,.85,'#687684',6.6);
      for (const x of [-11,11]) box(x,-7,5,.7,3,'#276877',4);
      box(-16,-9,3.4,3.4,13,'#c5a488',1.6); cone(-16,16.6,-9,3.2,3.8,'#8eac9d',4,Math.PI/4);
      pin(0, 0, 'Celebration Square', true, undefined, 22);
    });
    at(-846, -132, () => {
      pad(39,29,'#a4ada3'); box(0,0,33,20,7,'#a8b3b3',1.6);
      for(let i=-3;i<=3;i++) box(i*4.6,0,4.7,21,.9,'#cfd8d8',9.7-.17*i*i);
      box(0,10.1,24,.7,4.3,'#698f9c',1.8);
      pin(0, 0, 'Mattamy National Cycling Centre', true, undefined, 20);
    });
    at(1093, 54, () => {
      pad(27,16); low(0,-1,21,11,7,'#aa745c','#65564e');
      for(const x of [-6,0,6]) box(x,4.6,4.2,.16,3.1,'#a0c2c6',2);
      box(0,4.8,18,.34,.77,'#38464d',6.1);
      pin(0, 0, 'Canadian Automotive Museum', true, undefined, 16);
    });
    // Woodbine, on the Rexdale side of Pearson: glazed entrance canopy, hotel tower and theatre wing.
    at(-467, -308, () => {
      pad(33, 23);
      box(0, -1, 28, 15, 7.8, '#615c62', 1.6);
      box(-6, -4, 13, 6.8, 12.5, '#738da2', 8.9);
      for (let i = 0; i < 5; i++) box(-6, -.54, 13.2, .24, .36, '#d0c7b9', 10 + i * 2.25);
      box(0, 6.6, 21.5, .3, 5.1, '#69a7b4', 1.7);
      box(0, 7.8, 24, 4.2, .7, '#aca18d', 6.6);
      for (const x of [-9, 9]) box(x, 9.1, .55, .55, 5.1, '#a18b73', 1.6);
      pin(0, 0, 'Great Canadian Casino Resort Toronto', true, undefined, 25);
    });
    // Pearson Airport: terminal, runways and the planes are in Landmarks.tsx
    pin(-560, -240, 'Pearson Airport', true, 'airport', 30);
    // Earl Bales Park: the old ski hill at Bathurst and Sheppard
    at(-140, -186, () => { cone(0, 9, 0, 32, 16, '#4f9a52', 14); box(-6, 8, 2, 18, 0.4, '#f5f7f8', 8); pin(0, 0, 'Earl Bales Park', false, undefined, 28); });
    // A gaming lounge (scenery now, on the bank's old site downtown, a little smaller to fit): a dark-blue box with pink neon and a row of lit windows
    at(-110, 86, () => { pad(20, 18); box(0, -1, 16, 11, 10, '#283593', 1.6); box(0, 4.7, 16, 0.4, 1.6, '#ff3ea5', 9.2); box(0, 4.65, 13, 0.3, 3, '#3fd0ff', 3.6); box(0, -1, 8, 1, 2.2, '#3fd0ff', 11.6); pin(0, 0, 'Gaming Lounge', true, undefined, 22); });
    // North York Centre: Finch Station (the big white station roof is in Landmarks.tsx) and the condo towers along Yonge
    pin(40, -255, 'North York Centre', true, 'longhua', 26);
    // Pacific Mall: the big Chinese indoor mall on Steeles at Kennedy — four market halls around a walkway lined with tiny booths
    at(270, -290, () => {
      plot(0, 0, 140);
      ([[-40, -40, '#d94f4f'], [40, -40, '#e08a3c'], [-40, 30, '#3f8fd6'], [40, 30, '#4caf72']] as [number, number, string][]).forEach(([dx, dz, c]) => market(dx, dz, c));
      { const sign = ['#e53935', '#1e88e5', '#fdd835', '#43a047', '#fb8c00', '#8e24aa'];
        box(0, -5, 14, 124, 0.3, '#e6dcc6', 1);
        for (let i = 0; i < 11; i++) { const z = -60 + i * 11; box(0, z, 4, 4, 3, '#eceff1', 1); box(0, z, 4.6, 4.6, 0.6, sign[i % sign.length], 4); }
        for (let i = 0; i < 14; i++) for (const x of [-63, 63]) { const z = -62 + i * 9.2, n = i + (x < 0 ? 0 : 7), h = 6 + ((n * 5) % 4); box(x, z, 9, 8, h, '#eef1f4', 1); box(x + (x < 0 ? 4.8 : -4.8), z, 0.5, 7.4, 1.6, sign[n % sign.length], 1 + h - 2.2); } }
      pin(0, 0, 'Pacific Mall', true, 'hqb', 34); billboard(0, -76, '#e8318c', 'PACIFIC\nMALL');
    }, 0.6);
    // Markham Centre: a cluster of new condo and office towers
    at(440, -330, () => {
      box(0, 0, 116, 100, 0.6, '#cfcabd', 1);
      ([[-42, -35, 12, 52], [-18, -28, 11, 70], [8, -36, 13, 44], [34, -30, 11, 62], [-38, 0, 12, 38], [-8, 4, 14, 84], [24, 2, 11, 50], [-30, 34, 12, 58], [0, 36, 11, 42], [30, 32, 12, 66]] as [number, number, number, number][])
        .forEach(([x, z, w, h], i) => { bld(x, z, w, w, h, i % 2 ? tan : glass, i % 2 ? '#d9c7a6' : '#cfe9f5', 1, 1, i % 2 === 1); box(x, z, w * 0.4, w * 0.4, 3, '#b0bec5', 1 + h); });
      pin(0, 0, 'Markham Centre', false, undefined, 96);
    }, 0.7);
    // Toronto Zoo: woods in the Rouge valley, giraffes by the gate
    at(600, -232, () => {
      box(0, 0, 52, 28, 0.5, '#8fcf78', 1); for (let i = 0; i < 9; i++) box(-22 + (i % 5) * 11, -8 + Math.floor(i / 5) * 12, 5, 5, 6, '#2e7d32', 1.5);
      for (const x of [8, 16]) { box(x, 10, 2.6, 1.4, 3, '#f2c230', 3.4); box(x + 1, 10, 0.9, 0.9, 5.4, '#f2c230', 6); box(x + 1.4, 10, 1.6, 0.9, 0.9, '#f2c230', 11); for (const dx of [-0.9, 0.9]) box(x + dx, 10, 0.5, 0.5, 2.6, '#c9a227', 1); }
      pin(0, 0, 'Toronto Zoo', false, undefined, 20);
    });
    // Rouge Valley: wooded slopes along the Rouge River, a small waterfall
    at(640, -140, () => { cone(0, 9, 0, 34, 16, '#2e7d32', 11); cone(26, 6, 20, 18, 10, '#388e3c', 9); box(-14, 26, 2.4, 10, 8, '#e3f2fd', 2); box(-14, 33, 9, 7, 0.4, '#4db6e6', 1.2); pin(0, 0, 'Rouge Valley', false, undefined, 30); });

    // ═══ North of the 407 ═══
    at(-108, -636, () => {
      plot(0, 0, 65, '#a8bd7d');
      push(<group key={k++} position={[-6,1.6,-6]} scale={2.4}><SceneryParts name="cedar-lane:barn" parts={dairyBarn()} /></group>);
      cyl(13,11,-10,4,4,19,'#a2adb2'); dome(13,20.5,-10,4,'#788f9a');
      for(let i=0;i<7;i++) box(-27+i*1.8,12,1.2,24,.7,i%2?'#d5b86b':'#c7a554',1.7);
      for(const [x,z,horse] of [[-7,9,0],[1,14,0],[16,7,1]])push(<group key={k++} position={[x,1.7,z]} rotation={[0,-.6+x*.08,0]} scale={2.2}><SceneryParts name={horse?'cedar-lane:horse':'cedar-lane:cow'} parts={horse?pastureHorse():dairyCow()} /></group>);
      pin(0, 0, 'Cedar Lane Farm', false, undefined, 24);
    });
    at(136, -744, () => {
      plot(0,0,72,'#939f7f');
      push(<mesh key={k++} position={[0,1.69,0]} rotation={[-Math.PI/2,0,-.18]} scale={[1,.68,1]}><circleGeometry args={[31,36]}/><meshLambertMaterial color="#4b929b"/></mesh>);
      dome(5,1.6,2,4,'#9d9988');
      for(let i=0;i<12;i++){const x=-28+i*5,z=-16-4*Math.cos(i*.78);cone(x,7,z,3.5,12+i%3,'#42685a',7);}
      box(-9,14,10,2,.65,'#a28663',1.8);
      pin(0, 0, 'Pine Ridge Lake', false, undefined, 17);
    });
    // Canada's Wonderland: coaster loops, a striped tent, the fake mountain
    at(-324, -470, () => {
      plot(0, 0, 90, '#cfe0d0');
      push(<group key={k++} position={[0, 0, 26]} scale={1.55}><SceneryParts name="wonderland:coaster" parts={wonderCoaster()} /></group>);
      cone(-24, 9, -23, 14, 17, '#939aa0', 8); box(-24, -11, 2.5, 1.2, 9, '#82d4eb', 0);
      pin(0, 0, "Canada's Wonderland", false, undefined, 46);
    }, 0.66);
    // MacMillan Yard: CN's freight yard in Vaughan — rows and rows of containers
    at(-150, -470, () => {
      box(0, 0, 110, 60, 0.6, '#bdbdbd', 1);
      { const cc = ['#c62828', '#1565c0', '#2e7d32', '#ef6c00', '#6a1b9a', '#00838f']; for (let r = 0; r < 5; r++) for (let c = 0; c < 9; c++) { const n = r * 9 + c; box(-44 + c * 11, -22 + r * 11, 9.6, 4, 2.6, cc[n % cc.length], 1.6); if (n % 3 === 0) box(-44 + c * 11, -22 + r * 11, 9.6, 4, 2.6, cc[(n + 2) % cc.length], 4.2); } }
      pin(0, 0, 'MacMillan Rail Yard', false, undefined, 22);
    });
    // Cathedral of the Transfiguration (2026-11-29): the white cathedral with three gold onion domes in the fields north of Markham
    at(540, -480, () => {
      box(0, 0, 70, 56, 0.6, '#b9d39a', 1);
      box(0, -8, 22, 26, 12, '#ece7dc', 1); box(0, -8, 23, 27, 1.2, '#8d5a3a', 13);
      for (const [x, w, h] of [[0, 8, 30], [-11, 6, 20], [11, 6, 20]]) { box(x, 8, w, w, h, '#ece7dc', 1); cyl(x, h + 1, 8, w * 0.3, w * 0.3, 2, '#ece7dc'); cyl(x, h + 3, 8, w * 0.5, w * 0.34, 2.4, '#d4a72c'); cone(x, h + 7.6, 8, w * 0.5, 4.4, '#d4a72c', 12); box(x, 8, 0.5, 0.5, 3, '#d4a72c', h + 9.6); }
      for (const [x, z] of [[-28, -16], [28, -14], [-26, 16], [27, 18]]) bush(x, z, 7);
      pin(0, 0, 'Transfiguration Cathedral', false, undefined, 46);
    });    // McMichael Gallery in Kleinburg: log-and-stone gallery buildings in the woods, a village street
    at(-460, -500, () => {
      box(0, 0, 80, 60, 0.6, '#b9d39a', 1);
      for (const [x, z, w] of [[-18, -10, 22], [8, -14, 18], [-4, 6, 26]]) low(x, z, w, 9, 6, '#8d6e53', '#4e4a48');
      for (let c = 0; c < 6; c++) hut(-26 + c * 10, 22, ['#f5f2ea', '#efe9dc'][c % 2], '#607d8b', 6);
      for (const [x, z] of [[28, -20], [32, -6], [26, 6], [-34, -22], [-32, 4]]) bush(x, z, 7);
      pin(0, 0, 'McMichael Gallery', false, undefined, 24);
    });
    // Caledon Hills: the rolling hills north-west of the city
    at(-640, -560, () => { cone(0, 16, 0, 70, 30, '#2e7d32', 12); cone(70, 11, -40, 50, 20, '#388e3c', 10); pin(0, 0, 'Caledon Hills', false, undefined, 44); });
    // Unionville Main St: a heritage village street — clapboard shops, a church steeple, the pond
    at(350, -460, () => {
      pad(48, 32, '#d6d2c8');
      for (let i = 0; i < 8; i++) hut(-18 + (i % 4) * 10, -8 + Math.floor(i / 4) * 14, ['#efe9dc', '#f6d9b8', '#dfe6ea', '#f1d0c4'][i % 4], ['#4e4a48', '#8d4a3a'][i % 2], 7.4);
      box(20, -8, 4, 4, 14, '#fafafa', 1.6); cone(20, 19.6, -8, 3.2, 8, '#4e4a48', 4, Math.PI / 4); pond(19, 8, 5);
      pin(0, 0, 'Unionville Main St', true, 'gankeng', 22);
    });
    // ═══ Oshawa: on the lake east of Pickering, Ajax and Whitby, along the 401 (scenery only: not a walkable district, so its pin() calls hang no marker) ═══
    // Downtown Oshawa at King St and Simcoe St: brick blocks around the Four Corners, one office tower, the city hall clock
    at(1094, 28, () => {
      pad(58, 30, '#d6d2c8'); box(0, 0, 58, 3, 0.2, '#8a8793', 1.6); box(0, 0, 3, 30, 0.2, '#8a8793', 1.6);
      ([[-20, -9, 13, 9], [-6, -9, 10, 12], [9, -9, 11, 8], [22, -9, 10, 10], [-20, 9, 12, 11], [-6, 9, 10, 8], [22, 9, 11, 9]] as [number, number, number, number][])
        .forEach(([x, z, w, h], i) => low(x, z, w, 9, h, ['#a8553e', '#c98d6b', '#b5654a', '#d9c7a6'][i % 4], ['#5d4037', '#4e4a48'][i % 2]));
      bld(9, 9, 9, 9, 38, glass, '#cfe9f5', 1.6); box(-27, 0, 3, 3, 13, '#e8e2d5', 1.6); cone(-27, 16.6, 0, 2.6, 4, '#5f7a5c', 4, Math.PI / 4);
      pin(0, 0, 'Oshawa', true, undefined, 46);
    });
    // The GM assembly plant south of the 401: three long assembly halls, rows of new cars waiting outside
    at(1104, 104, () => {
      box(0, 0, 110, 120, 0.6, '#d5d8dc', 1);
      [-40, -4, 32].forEach((z) => { box(-14, z, 62, 26, 10, '#f4f6f7', 1); box(-14, z, 62.4, 26.4, 1.4, '#1e88e5', 8); box(-14, z, 50, 6, 1.6, '#cfd8dc', 11); });
      { const cc = ['#ffffff', '#263238', '#e53935', '#1e88e5', '#9e9e9e', '#43a047']; for (let r = 0; r < 9; r++) for (let c = 0; c < 4; c++) box(30 + c * 5.4, -46 + r * 11, 3.8, 8.2, 1.5, cc[(r * 4 + c) % cc.length], 1.6); }
      pin(0, 0, 'Oshawa GM Plant', false, undefined, 34);
    }, 0.5);
    // Oshawa GO: the station on the Lakeshore East line, just south of the 401
    at(1012, 82, () => { pad(34, 16, '#cfcabd'); low(-6, -2, 16, 8, 5, '#eef1f4', '#2e7d32'); box(2, 5.6, 30, 1.6, 0.5, '#9aa0a6', 1.6); box(2, 5.6, 22, 1.2, 2.6, '#2e7d32', 2.1); box(2, 5.6, 22.4, 1.6, 0.5, '#f4f6f7', 4.7); pin(0, 0, 'Oshawa GO', false, undefined, 16); });
    // Ontario Tech University and Durham College: the north campus — glass teaching blocks around a quad
    at(1092, -52, () => {
      lawn(54, 30); bld(-16, -6, 14, 10, 16, glass, '#dfe6ea', 1.6); bld(2, -7, 12, 9, 22, glass, '#dfe6ea', 1.6); low(18, -5, 13, 10, 9, '#b9a88c', '#3f6f9c'); low(-14, 8, 16, 8, 7, '#c9b89c', '#6b5b45'); low(12, 9, 18, 7, 6, '#e3d9c8', '#3f6f9c');
      pond(0, 3, 3.6); pin(0, 0, 'Ontario Tech University', false, undefined, 32);
    });
    // Parkwood Estate: the McLaughlin mansion and its formal gardens
    at(1132, -8, () => {
      lawn(32, 26); low(-2, -5, 18, 9, 8, '#efe6d2', '#5f7a5c'); box(-2, -5, 6, 10, 4, '#efe6d2', 10.4); box(0, 6, 4, 9, 0.3, '#4db6e6', 1.6);
      for (const [x, z] of [[-12, 6], [-12, 11], [12, 6], [12, 11], [13, -9]]) bush(x, z, 5); for (let i = 0; i < 4; i++) box(-7 + i * 4.6, 11.4, 3, 1.6, 1.2, ['#e91e63', '#fdd835', '#ab47bc', '#ff7043'][i], 1.6);
      pin(0, 0, 'Parkwood Estate', false, undefined, 20);
    });
    // Lakeview Park and Oshawa Harbour: lawns on the lake, the pier, a few boats
    at(1096, 146, () => {
      lawn(46, 14); box(-2, 4, 40, 3, 0.4, '#f1dfae', 1.7); low(-14, -3, 10, 6, 5, '#f1ede4', '#8d4a3a'); for (const [x, z] of [[-4, -4], [6, -3], [16, -4], [21, 1]]) bush(x, z, 5);
      pin(0, 0, 'Lakeview Park', false, undefined, 14);
    });
    // ═══ Oakville: on the lake south-west of Port Credit, along the QEW (scenery only: not a walkable district, so its pin() calls hang no marker) ═══
    // Downtown Oakville: Lakeshore Rd E — two rows of low brick shopfronts with awnings
    at(-796, 170, () => {
      pad(60, 20, '#d6d2c8'); box(0, 0, 60, 3, 0.2, '#8a8793', 1.6);
      for (let i = 0; i < 9; i++) for (const sd of [-1, 1]) { const h = 5 + ((i * 3 + (sd > 0 ? 1 : 0)) % 4); box(-26 + i * 6.5, sd * 6, 5.8, 6, h, ['#a8553e', '#b5654a', '#c98d6b', '#8d4a3a', '#d9c7a6'][(i + (sd > 0 ? 2 : 0)) % 5], 1.6); box(-26 + i * 6.5, sd * 2.7, 5.8, 0.9, 0.4, ['#1565c0', '#2e7d32', '#c62828', '#f9a825'][i % 4], 4); }
      pin(0, 0, 'Oakville', true, undefined, 30);
    });
    // Oakville Harbour at the mouth of Sixteen Mile Creek: the little white lighthouse, the pier, sailboats at their moorings
    at(-828, 193, () => {
      lawn(24, 12); cyl(-8, 1.6, 2, 1.5, 2, 9, '#f5f7f8', 10); cyl(-8, 10.6, 2, 2, 2, 1, '#c62828', 10); cone(-8, 12.6, 2, 1.7, 2, '#c62828', 10);
      for (let i = 0; i < 4; i++) { box(-1 + i * 4, 2, 2.6, 5.6, 1, '#fafafa', 1.6); box(-1 + i * 4, 2, 0.25, 0.25, 6, '#eceff1', 2.6); }
      box(4, -3.6, 18, 1.6, 0.5, '#b08a5a', 1.6);
      pin(0, 0, 'Oakville Harbour', false, undefined, 18);
    });
    // Oakville GO: the station on the Lakeshore West line, beside the QEW
    at(-786, 143, () => { pad(34, 14, '#cfcabd'); low(-6, -1.6, 16, 7, 5, '#eef1f4', '#2e7d32'); box(2, 4.6, 30, 1.6, 0.5, '#9aa0a6', 1.6); box(2, 4.6, 22, 1.2, 2.6, '#2e7d32', 2.1); box(2, 4.6, 22.4, 1.6, 0.5, '#f4f6f7', 4.7); pin(0, 0, 'Oakville GO', false, undefined, 16); });
    // Across Lake Ontario, the Niagara Parkway follows the river to the brink.
    at(98, 500, () => {
      plot(0,0,53,'#879b71');
      push(<group key={k++} position={[0,1.6,0]}><SceneryParts name="niagara:horseshoe" parts={fallsMapModel()} /></group>);
      pin(0, 0, 'Niagara Falls', true, undefined, 24);
    });
    // The Ford assembly plant on the north side of the QEW: long white halls with a blue band, a yard full of new cars
    at(-756, 96, () => {
      pad(64, 30, '#d5d8dc'); for (const z of [-7, 7]) { box(-8, z, 44, 12, 9, '#f4f6f7', 1.6); box(-8, z, 44.4, 12.4, 1.2, '#1a4fa0', 8); }
      { const cc = ['#ffffff', '#263238', '#1e88e5', '#9e9e9e', '#c62828']; for (let r = 0; r < 4; r++) for (let c = 0; c < 3; c++) box(20 + c * 4.6, -10 + r * 6.6, 3.2, 5.4, 1.4, cc[(r * 3 + c) % cc.length], 1.6); }
      pin(0, 0, 'Ford Oakville Plant', false, undefined, 24);
    });
    /* Places that are in the data but taken off the map for now (mapGone.ts GONE): pin() skips them, the positions are kept for when they come back */
    pin(-640, -300, 'International Centre', false, undefined, 22); pin(-30, -70, 'Yonge-Eglinton Centre', false, undefined, 40);
    // The Toronto Islands across the harbour (drawn in LocalLife.tsx): names only, they cannot be visited
    pin(-40, 298, 'Toronto Islands', false, undefined, 6); pin(-158, 266, "Hanlan's Point", false, undefined, 24); pin(-24, 274, 'Centre Island', false, undefined, 24); pin(98, 266, "Ward's Island", false, undefined, 24);
    /* ── 街区和地标都摆完了：分“整体”、算每个整体挪多少（见 spread.ts），然后才真正放进场景。
       这一步之后，别的文件里单独建模的东西（地标模型、广告牌、路人）用 rigid(x, z) 就能问到“脚下这块地挪了多少” ── */
    const feet = held.map((h) => h.foot), sol = solveBodies(feet, ties);
    const shiftOf = (i: number) => sol.shift[sol.of[i]];
    setMembers(feet, shiftOf);
    held.forEach((h, i) => {
      const [dx, dz] = shiftOf(i);
      const home = rigidHomes.get(i);
      if (home) houseLot(home[0] + dx, home[1] + dz, home[2]);
      if (h.it) (groups[h.key as string] ??= []).push({ ...h.it, p: [h.it.p[0] + dx, h.it.p[1], h.it.p[2] + dz] });
      else { const t = h.tf as { s: number; ox: number; oz: number }; meshes.push(<group key={'sp' + k++} position={[t.ox + dx, 0, t.oz + dz]} scale={t.s}>{h.node}</group>); }
    });
    /* 地名跟着它脚下的东西走；脚下没东西（大桥、对岸、单独建模的地标）就按自己的位置放大——那些模型也是这么挪的，对得上 */
    rawPins.forEach((p) => { const [dx, dz] = rigid(p.x, p.z); pins.push({ ...p, x: p.x + dx, z: p.z + dz }); });
    layer = 'fill';
    /* 外环路上的岔路：[x, 街区靠路那条边的 z]（拉开之前）。从放大以后的外环路一直修到平移以后的街区边上，两头都接得上 */
    const SPURS: [number, number][] = [[350, -444], [-324, -440], [-150, -440]]; /* Unionville, Wonderland, the rail yard */
    const spurAt = SPURS.map(([x, edge]) => { const [dx, dz] = rigid(x, edge - 3), z0 = OUTER_Z * MAP_K, z1 = edge + dz - 1.5; return [x + dx, (z0 + z1) / 2, 8 * MAP_K, Math.abs(z1 - z0)] as [number, number, number, number]; });
    spurAt.forEach(([x, z, w, d]) => { put('box', { p: [x, 0.5, z], s: [w, 1, d], c: '#7c7985' }); meshes.push(<mesh key={k++} rotation={[-Math.PI / 2, 0, Math.PI / 2]} position={[x, 1.06, z]}><planeGeometry args={[d * 0.96, 0.9]} /><meshBasicMaterial color="#ffd23f" /></mesh>); });
    // ── 填充：大量普通楼把空地铺满，像真实城市的密集街区 ──
    const resCols = ['#d9d2c4', '#e4ddcd', '#cfd6dc', '#dcd0c0', '#d2dae0', '#e0d6c6'];
    const shopCols = ['#e07a5a', '#5aa9e0', '#6bbf7a', '#e0b24a', '#cf6fae'];
    /* Boxes where no filler building may stand (before spread): the separately modelled landmarks (Landmarks.tsx, LocalLife.tsx), the roadside screens, the rental clusters */
    const ex: [number, number, number, number][] = [
      [-96, 76, -76, 96] /* First Canadian Place */, [-70.5, 79.5, -53.5, 92.5] /* Bay Adelaide Centre */, [-76, 126, -44, 158] /* CN Tower */,
      [-672,33,-632,65], [-867,-149,-825,-115], [1078,45,1108,64],
      [-487, -323, -447, -293] /* Woodbine resort */, [-612, -345, -498, -135] /* Pearson: terminal and runways */, [-30, -300, 110, -220] /* Finch Station */, [-218, 136, -170, 156] /* the CNE wheel */,
      [0, 84, 16, 100] /* The Pasture */, [-45, 5, 100, 80] /* nothing in front of the big screen on Yonge-Dundas Square */,
      ...MAP_BOARDS.map(({ p }) => { const [hw, hd] = screenKeepOut(); return [p[0] - hw, p[1] - hd, p[0] + hw, p[1] + hd] as [number, number, number, number]; }),
      ...HANDSHAKES.map(([x, z]) => [x - 28, z - 28, x + 28, z + 28] as [number, number, number, number]),
      [57, 138, 75, 154] /* Harbour Castle Hotel */, [-604, 138, -576, 202] /* the old freighter at Port Credit */, [222, 182, 258, 218] /* the ship cranes on the Ship Channel */,
    ];
    /* 这些“别盖楼”的框跟着框里的地标一起挪到拉开以后的位置（框的中心脚下是哪个整体，就跟哪个整体走） */
    const exFinal = ex.map((r) => { const [dx, dz] = rigid((r[0] + r[2]) / 2, (r[1] + r[3]) / 2); return [r[0] + dx, r[1] + dz, r[2] + dx, r[3] + dz] as [number, number, number, number]; });
    /* 隧道口和两头的山跟着路走（位置、大小都乘 MAP_K），占的地直接按拉开以后的算 */
    for (const r of portalKeepOut()) exFinal.push([r[0] * MAP_K, r[1] * MAP_K, r[2] * MAP_K, r[3] * MAP_K]);
    /* 市政厅前面的升旗台（NationalFlag.tsx）：四周留空 */
    { const [fx, fz] = flagXZ(), h = FLAG_BASE / 2 + 5; exFinal.push([fx - h, fz - h, fx + h, fz + h]); }
    /* 弥敦菲腊广场的全城大屏（AdBoard.tsx）：它比脚下那块地还宽，伸出去的部分周围也要留空 */
    { const [bx, bz] = adBoardXZ(), [hw, hd] = screenKeepOut(BIG_W); exFinal.push([bx - hw, bz - hd, bx + hw, bz + hd]); }
    /* 公园的树、路人、长椅、摊位（SceneProps.tsx）：它们站的地方不盖房子（以前地图一放大，房子就盖到长椅上去了） */
    for (const [px, pz] of SMALL_PROPS) { const [dx, dz] = rigid(px, pz); exFinal.push([px + dx - 2, pz + dz - 2, px + dx + 2, pz + dz + 2]); }
    for (const [px, pz] of ROAD_PROPS) exFinal.push([px * MAP_K - 2, pz * MAP_K - 2, px * MAP_K + 2, pz * MAP_K + 2]);
    /* Streets stop at these (after spread): the separately modelled landmarks, the screens, the tunnel mouths, the flag and the big screen — not the "keep the view clear" box, not the props */
    const exStreet: [number, number, number, number][] = [...exFinal.slice(0, 7), ...exFinal.slice(8, 8 + MAP_BOARDS.length), ...exFinal.slice(ex.length - 3, exFinal.length - SMALL_PROPS.length - ROAD_PROPS.length)];
    /* What stands where on the finished map, on a coarse grid (6 × 6 cells): 1 = a placed district or landmark (anything, paving included), 2 = one that is taller than paving,
       4 = a filler lot or a home, 8 = a local street or arterial, 16 = an infill building or a tree. Streets, infill and trees ask this instead of walking the whole list every time */
    const OC = 6, OX0 = -1560, OZ0 = -1740, OW = 620, OH = 430, occ = new Uint8Array(OW * OH);
    const occMark = (x0: number, z0: number, x1: number, z1: number, bit: number, round = 0) => {
      const i0 = Math.max(0, Math.floor((x0 - OX0) / OC)), i1 = Math.min(OW - 1, Math.floor((x1 - OX0) / OC)), j0 = Math.max(0, Math.floor((z0 - OZ0) / OC)), j1 = Math.min(OH - 1, Math.floor((z1 - OZ0) / OC)), cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
      for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { if (round && Math.hypot(OX0 + (i + 0.5) * OC - cx, OZ0 + (j + 0.5) * OC - cz) > round + OC * 0.75) continue; occ[j * OW + i] |= bit; }
    };
    const occAt = (X: number, Z: number, half: number, mask: number) => {
      const i0 = Math.max(0, Math.floor((X - half - OX0) / OC)), i1 = Math.min(OW - 1, Math.floor((X + half - OX0) / OC)), j0 = Math.max(0, Math.floor((Z - half - OZ0) / OC)), j1 = Math.min(OH - 1, Math.floor((Z + half - OZ0) / OC));
      for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) if (occ[j * OW + i] & mask) return true;
      return false;
    };
    feet.forEach((f, i) => { const [dx, dz] = shiftOf(i); occMark(f.x0 + dx, f.z0 + dz, f.x1 + dx, f.z1 + dz, f.y1 > 2.5 ? 3 : 1, f.r || 0); });
    /* The straight main roads (before spread): is (u, v) on one, or within pad of its edge? */
    const onMain = (u: number, v: number, pad: number) => (Math.abs(v - AVE_Z) < 13 + pad && u > -600 && u < 610) || (Math.abs(v - RING_Z) < 12.3 + pad && u > -476 && u < 518) || (Math.abs(v - RAIL_Z) < 7.8 + pad && u > -600 && u < 690) || (v > RAIL_Z && v - RAIL_Z < 14.4 + pad && u > -336 && u < 218) /* the rail corridor beside the Gardiner */
      || (Math.abs(v - OUTER_Z) < 6.3 + pad && u > -655 && u < 735) || (v > -206 && v < 200 && ROADS_X.some((rx) => Math.abs(u - rx) < 10 + pad));
    /* Towers cluster in the centres (North York Centre, Yonge–Eglinton, Scarborough Centre…); the Port Lands, the airport belt and the far west are industrial */
    const inCentre = (u: number, v: number) => CENTRES.some(([cx, cz, r]) => Math.hypot(u - cx, v - cz) < r);
    const industrial = (u: number, v: number) => !inTown(u, v) && (u < -470 || (v < -250 && !inCentre(u, v)) || (u > 140 && u < 325 && v > 124) || (u > -420 && u < -300 && v < -130 && v > -250));
    // Can a filler lot (about 17 × 17 before spread) stand on this cell? Not in the lake, a river, a ravine or a park, not on a road, not on a landmark.
    const lotBlocked = (x: number, z: number) => !onLand(x, z, 12) || onMain(x, z, 9.5) || Math.abs(z - AVE_Z) < 28 || inRiverAt(x, z, 11) || inValley(x, z, 5) || inPark(x, z, 8) || streetGap(x, z) < 8.5
      || ROADS_X.some((rx) => Math.abs(x - rx) < 20) || ex.some((r) => x > r[0] - 10 && x < r[2] + 10 && z > r[1] - 10 && z < r[3] + 10) || inTerrain(x, z, 10);
    /* 上面是按拉开之前的坐标判断（路、河、高架这些底图上的东西只能这么判断）；下面这个是在拉开以后的地图上再查一遍：这块地上现在真的没有任何街区、地标 */
    const lotFree = (X: number, Z: number) => freeAt(X, Z, 12.5, 3) && !exFinal.some((r) => X > r[0] - 10 && X < r[2] + 10 && Z > r[1] - 10 && Z < r[3] + 10);
    const lotsAt: [number, number][] = [];
    // 填充楼全部走实例化：同一类楼共用一个几何体和一套材质，几百栋楼只要十来次绘制
    const HS = [18, 28, 42]; // 三档楼高，每档一套窗户密度
    // 影子统一往西北方向拖（太阳在东南），楼越高拖得越长
    const shade = (x: number, z: number, w: number, d: number, h: number) => { const len = Math.min(16, h * 0.34); put('shadow', { p: [x - len / 2, 1.53, z - len / 2], s: [w + len, 1, d + len] }); };
    /* An apartment block: one of the three heights from lo up to (not including) hi */
    const resi = (x: number, z: number, hi0 = 3, lo = 0) => {
      const hi = lo + ((rnd() * (hi0 - lo)) | 0), w = 9 + rnd() * 4, glassy = rnd() < 0.42, top = 1 + HS[hi];
      houseLot(x, z, top + 2);
      put((glassy ? 'g' : 't') + hi, { p: [x, 1 + HS[hi] / 2, z], s: [w, HS[hi], w] }); shade(x, z, w, w, HS[hi]);
      // 屋顶：老房子是水箱和太阳能，玻璃楼是机房和空调外机
      if (glassy) { put('box', { p: [x, top + 1.2, z], s: [w * 0.45, 2.4, w * 0.45], c: '#b7c3cc' }); if (rnd() < 0.5) put('box', { p: [x + w * 0.3, top + 0.5, z - w * 0.3], s: [1.6, 1, 1.6], c: '#eceff1' }); }
      else { put('box', { p: [x - w * 0.22, top + 1, z + w * 0.2], s: [2.6, 2, 2.6], c: '#9fb4c2' }); put('box', { p: [x + w * 0.22, top + 0.35, z - w * 0.18], s: [3.2, 0.3, 2.2], c: '#37474f' }); if (rnd() < 0.5) put('box', { p: [x + w * 0.28, top + 0.6, z + w * 0.28], s: [1.4, 1.2, 1.4], c: '#eceff1' }); }
    };
    let tsd = 4711; const tr = () => (tsd = (tsd * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff;
    const GREENS = ['#2f7d3a', '#3c8f47', '#4a9e4e', '#3a8a43', '#57a85a', '#2e7241'], FALL = ['#d8643a', '#e0a23a', '#c9533f'];
    const canopy = (X: number, Z: number, r: number, y0 = 0, conifer = false) => {
      const c = tr() < 0.05 ? FALL[(tr() * FALL.length) | 0] : GREENS[(tr() * GREENS.length) | 0];
      if (conifer) put('treeC', { p: [X, y0 + r * 1.5, Z], s: [r * 0.82, r * 3, r * 0.82], r: tr() * 3, c });
      else put('treeR', { p: [X, y0 + r * 0.9, Z], s: [r, r * (0.9 + tr() * 0.35), r], r: tr() * 3, c });
    };
    const HOUSE_WALL = ['#f0e6d2', '#ead7bf', '#f2ead6', '#e6dccb', '#f4efe4'], HOUSE_ROOF = ['#c0714a', '#b5654a', '#a85a48', '#7d5a50', '#5f7d8c', '#4f8a6a', '#c9533f', '#8a6fa8', '#d08a3a'];
    /* A row of three houses with coloured roofs on one lot: what most of Toronto's blocks look like. The middle one stands on the lot's centre (that is the one you can walk into) */
    const fHouse = (x: number, z: number) => {
      const flip = rnd() < 0.5;
      for (let i = -1; i <= 1; i++) { const hx = flip ? x : x + i * 8.2, hz = flip ? z + i * 8.2 : z, h = 5.4 + rnd() * 1.6;
        houseLot(hx,hz);
        put('box', { p: [hx, 1.4 + h / 2, hz], s: [6.6, h, 6.6], c: HOUSE_WALL[(rnd() * HOUSE_WALL.length) | 0] }); put('roof', { p: [hx, 1.4 + h + 1.5, hz], s: [5.6, 3, 5.6], r: Math.PI / 4, c: HOUSE_ROOF[(rnd() * HOUSE_ROOF.length) | 0] }); }
      shade(x, z, flip ? 7 : 23, flip ? 23 : 7, 7);
      for (const sd of [-1, 1]) if (rnd() < 0.75) { const a = (rnd() - 0.5) * 16; canopy(flip ? x + sd * 8.4 : x + a, flip ? z + a : z + sd * 8.4, 2.5 + rnd() * 1.1, 1.4); } /* trees in the yards */
    };
    const shopf = (x: number, z: number) => { const h = 5 + rnd() * 3; shade(x, z, 11, 10, h); put('box', { p: [x, 1 + h / 2, z], s: [11, h, 10], c: shopCols[(rnd() * shopCols.length) | 0] }); put('box', { p: [x, 5.2, z + 5.2], s: [11, 2.4, 0.6], c: '#ffcf3f' }); };
    const factory = (x: number, z: number) => { shade(x, z, 18, 13, 8); put('box', { p: [x - 3, 8.9, z - 2], s: [2.6, 0.9, 2.6], c: '#b0bec5' }); put('box', { p: [x + 5, 8.9, z + 3], s: [2, 0.9, 2], c: '#b0bec5' }); put('box', { p: [x, 4.5, z], s: [18, 7, 13], c: '#e4e8ea' }); put('box', { p: [x, 8.3, z], s: [18.6, 0.6, 13.6], c: ['#3f7fc2', '#4a8fd0', '#c2553f'][(rnd() * 3) | 0] }); };
    // Titles refer to the same address and resident on every graphics setting.
    const homes: [number, number][] = registeredHouses.map(([x,z]) => [x,z]);
    const nearHouse = (x: number, z: number) => homes.some(([hx,hz]) => Math.abs(hx-x)<26.5 && Math.abs(hz-z)<26.5);
    const lite = isLite(); let lots = 0;
    /* Filler lots: one per cell of the street grid. Decide on the map before spread whether the cell can be built on, then put the lot at its spread position and check again that nothing stands there */
    /* the city itself, then the two towns along the lake (Oakville in the west, Oshawa in the east): same grid, same rules */
    for (let ix = -12; ix <= 76; ix++) { const gx = LOT_X0 + ix * CELL;
      for (let iz = 0; iz <= 22; iz++) { const gz = LOT_Z0 + iz * CELL;
        if ((ix < 0 || ix > 52) && !inTown(gx, gz)) { rnd(); rnd(); rnd(); continue; }
        const u = gx + (rnd() - 0.5) * 1.2, v = gz + (rnd() - 0.5) * 1.2, pick = rnd();
        if (lotBlocked(u, v)) continue;
        const x = u * MAP_K, z = v * MAP_K; /* from here on: the position after spread */
        if (!lotFree(x, z) || nearHouse(x,z)) continue;
        if (lite && (ix + iz) % 2) continue; // lite mode: every other lot
        lots++; lotsAt.push([x, z]);
        const works = industrial(u, v), centre = !works && inCentre(u, v), house = !works && !centre && pick < 0.66;
        put('box', { p: [x, 1.2, z], s: [25, 0.4, 25], c: house ? ((ix + iz) % 2 ? '#bfdca4' : '#c8e2ae') : (ix + iz) % 2 ? '#c9c3b6' : '#c3bdb0' }); // the lot: a lawn under houses, paving under everything else
        if (works) { if (pick < 0.58) factory(x, z); else if (pick < 0.78) shopf(x, z); else if (pick < 0.9) resi(x, z, 1); }
        else if (centre) { if (pick < 0.8) resi(x, z, 3, 1); else if (pick < 0.94) shopf(x, z); }
        else if (house) fHouse(x, z);
        else if (pick < 0.8) resi(x, z, 1);
        else if (pick < 0.92) shopf(x, z);
        else put('box', { p: [x, 1.45, z], s: [15, 0.12, 15], c: '#8fd27a' }); // a parkette
      }
    }    if (typeof window !== 'undefined') (window as unknown as { __lots?: number }).__lots = lots;
    /* ── 某些人的家：地图拉开以后，街区之间空出来的地方盖两百来栋带院子的小楼，一片一片的。每栋是一位居民的家，地图上挂着门牌（MapHomes.tsx）。
       位置在“拉开以后”的地图上找：不压路、不压河、不压任何街区和地标、不压填充楼，彼此也隔开 ── */
    {
      let hs = 77123; const hr = () => (hs = (hs * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff;
      /* Things on the base map (roads, the viaduct, rivers, ravines, parks, the lake shore, the hills) scale as a whole: divide the position back and judge on the map before spread */
      const onBase = (u: number, v: number) => !onLand(u, v, 13) || inRiverAt(u, v, 13) || inValley(u, v, 4) || inPark(u, v, 6) || onMain(u, v, 9) || streetGap(u, v) < 8.4
        || (Math.abs(v - AVE_Z) < 27 && Math.abs(u) < 650) || (v > -205 && ROADS_X.some((rx) => Math.abs(u - rx) < 21)) || inTerrain(u, v, 9);
      /* 一片一片地盖：先在拉开以后的地图上按 27 米的格子找出所有空着的位置（一格正好放一栋带院子的小楼，楼和楼之间留一条 5 米的小路），
         再从随机的一格起，往相邻的空格长出一小片（四到十四栋），片和片之间空一圈绿地。这样看上去是一个个小村子、小区，不是撒了一地的孤零零的房子 */
      const STEP = CELL * MAP_K /* homes stand on the cells of the street grid, like the filler lots */, HALF = 11, free = new Map<string, [number, number, boolean]>();
      /* 市中心（市中心、东约克到怡陶碧谷东边那一块，拉开之前的坐标）。主人说中间的房子太密：这里一半的空地留着不盖，片也更小、隔得更开，数量另有上限。
         留不留用格子的编号算（不用那串随机数），所以别处每一格的位置都不受影响 */
      const core = (u: number, v: number) => Math.abs(u) < 330 && v > -240 && v < 90;
      const keep = (a: number, b: number) => { const s = Math.sin(a * 12.9898 + b * 78.233) * 43758.5453; return s - Math.floor(s) >= 0.72; }; /* 市中心七成多的空地留着不盖（2026-11-28 主人又说了一次：市中心的房子只少数保留一些） */
      for (let gx = -12; gx <= 76; gx++) for (let gz = -33; gz <= 22; gz++) {
        const x = LOT_X0 * MAP_K + gx * STEP + (hr() - 0.5) * 1.6, z = LOT_Z0 * MAP_K + gz * STEP + (hr() - 0.5) * 1.6, u = x / MAP_K, v = z / MAP_K;
        if (onBase(u, v) || spurAt.some(([sx, sz, sw, sd]) => Math.abs(x - sx) < sw / 2 + HALF + 4 && Math.abs(z - sz) < sd / 2 + HALF + 4)) continue;
        if (exFinal.some((r) => x > r[0] - HALF - 4 && x < r[2] + HALF + 4 && z > r[1] - HALF - 4 && z < r[3] + HALF + 4)) continue;
        if (lotsAt.some(([lx, lz]) => Math.abs(lx - x) < 12.5 + HALF + 3 && Math.abs(lz - z) < 12.5 + HALF + 3)) continue;
        if (!freeAt(x, z, HALF, 5)) continue;
        if (core(u, v) && !keep(gx, gz)) continue;
        free.set(gx + ',' + gz, [x, z, Math.abs(u) < 640 && v > -335 && v < 90]);
      }
      const seeds = [...free.keys()]; for (let i = seeds.length - 1; i > 0; i--) { const j = (hr() * (i + 1)) | 0; [seeds[i], seeds[j]] = [seeds[j], seeds[i]]; }
      const used = new Set(seeds.filter(key => { const [x,z] = free.get(key)!; return nearHouse(x,z); }));
      const zoneOf = (key: string) => { const [x,z,central] = free.get(key)!; return core(x / MAP_K,z / MAP_K) ? 'core' : central ? 'city' : 'far'; };
      const near4 = (key: string) => { const [a,b] = key.split(',').map(Number); return [[a+1,b],[a-1,b],[a,b+1],[a,b-1]].map(([x,z]) => x+','+z); };
      /* ── 普通的楼：小楼盖完以后还空着的格子，再盖一批普普通通的楼——居民楼、临街的铺面、厂房，也是一片一片的（一片 3–9 栋，一片一个样）。
         主人看了参考的那个游戏以后说：地标太多、普通建筑太少。市区以居民楼和铺面为主，郊外多厂房。
         这些楼用的是地图那一套随机数（rnd），放在最后才用，所以前面所有东西的位置都不受影响 ── */
      let ordLeft = lite ? 90 : 260, ordCore = lite ? 5 : 10; /* 普通的楼也一样：市中心只盖十栋 */
      for (const seed of seeds) {
        if (ordLeft <= 0) break; if (used.has(seed)) continue;
        const inCore = zoneOf(seed) === 'core'; if (inCore && ordCore <= 0) continue;
        const want = Math.min(ordLeft, inCore ? Math.min(ordCore, 2 + ((hr() * 3) | 0)) : 3 + ((hr() * 7) | 0)), patch: string[] = [seed], seen = new Set([seed]);
        for (let q = 0; q < patch.length && patch.length < want; q++) for (const n of near4(patch[q])) { if (patch.length >= want) break; if (seen.has(n) || used.has(n) || !free.has(n)) continue; seen.add(n); if (hr() < 0.85) patch.push(n); }
        if (patch.length < 2) { used.add(seed); continue; }
        const central = (free.get(seed) as [number, number, boolean])[2], roll = hr(), type = central ? (roll < 0.62 ? 'estate' : 'shops') : roll < 0.5 ? 'works' : roll < 0.8 ? 'estate' : 'shops';
        for (const key of patch) {
          used.add(key); ordLeft--; if (inCore) ordCore--; const [x, z] = free.get(key) as [number, number, boolean], r2 = hr(); lotsAt.push([x, z]);
          put('box', { p: [x, 1.2, z], s: [25, 0.4, 25], c: lotsAt.length % 2 ? '#c9c3b6' : '#c3bdb0' });
          if (type === 'works') { if (r2 < 0.8) factory(x, z); else shopf(x, z); }
          else if (type === 'shops') { if (r2 < 0.72) shopf(x, z); else fHouse(x, z); }
          else if (r2 < 0.86) resi(x, z); else put('box', { p: [x, 1.45, z], s: [15, 0.12, 15], c: '#8fd27a' });
        }
        for (const key of patch) for (const n of near4(key)) if (!patch.includes(n)) { used.add(n); if (inCore) for (const m of near4(n)) if (!patch.includes(m) && hr() < 0.5) used.add(m); }
      }
      const roofs = ['#d84c3e', '#3f7fc2', '#3e9b63', '#e08a2c', '#8e5bb5', '#2a9d9a', '#c9533f'], wallsC = ['#fbf3e0', '#f4ead7', '#eef2f4', '#f7e6d3'];
      homes.forEach(([x, z], i) => {
        const rc = roofs[(i * 5 + ((x / STEP) | 0)) % roofs.length], wc = wallsC[i % wallsC.length], kind = (i * 7 + 3) % 5;
        put('box', { p: [x, 1.25, z], s: [22, 0.5, 22], c: i % 2 ? '#cfe6b8' : '#d9ecc4' });                 // 院子
        put('box', { p: [x - 1, 1.62, z + 7.2], s: [3, 0.25, 7.6], c: '#e6dcc6' });                          // 进门的小路
        if (kind === 0 || kind === 3) {
          /* 村里常见的自建房：三层半，平顶，楼顶一个水箱，外墙一排空调 */
          shade(x - 1, z - 1.5, 9, 10, 14);
          put('box', { p: [x - 1, 8, z - 1.5], s: [9, 13, 10], c: wc });
          put('box', { p: [x - 1, 14.75, z - 1.5], s: [9.6, 0.5, 10.6], c: rc });
          put('box', { p: [x - 3, 15.9, z - 3], s: [2.6, 1.8, 2.6], c: '#9fb4c2' });
          for (const fy of [5, 9, 13]) put('box', { p: [x + 3.75, fy, z + 1], s: [0.5, 0.8, 1.2], c: '#eceff1' });
          put('box', { p: [x - 1, 3.1, z + 3.7], s: [2.2, 3.2, 0.5], c: rc });
        } else if (kind === 2) {
          /* 一层的平房，院子大，多种一棵树 */
          shade(x - 2, z - 2, 12, 9, 5);
          put('box', { p: [x - 2, 3.6, z - 2], s: [12, 4.2, 9], c: wc });
          put('roof', { p: [x - 2, 7.4, z - 2], s: [8.9, 3.4, 8.9], r: Math.PI / 4, c: rc });
          put('box', { p: [x - 2, 2.9, z + 2.7], s: [2.2, 2.8, 0.5], c: rc });
          put('box', { p: [x + 7, 3, z + 5], s: [1, 3, 1], c: '#7a5a3a' }); put('treeR', { p: [x + 7, 6.6, z + 5], s: [3.4, 3.6, 3.4], c: '#2e7d32' });
        } else {
          /* 两层小楼带坡屋顶和车库 */
          shade(x - 1, z - 1.5, 10, 10, 9);
          put('box', { p: [x - 1, 5.5, z - 1.5], s: [10, 8, 10], c: wc });
          put('roof', { p: [x - 1, 11.8, z - 1.5], s: [8.6, 4.6, 8.6], r: Math.PI / 4, c: rc });              // 彩色的坡屋顶：一眼认得出是“谁家”
          put('box', { p: [x + 6.6, 3.2, z - 3], s: [5, 3.4, 6], c: '#e9e2d2' });                            // 车库
          put('box', { p: [x - 1, 3.1, z + 3.7], s: [2.2, 3.2, 0.5], c: rc });                               // 大门
        }
        put('box', { p: [x - 7.6, 3, z + 7], s: [1, 3, 1], c: '#7a5a3a' }); put('treeR', { p: [x - 7.6, 6.2, z + 7], s: [3.2, 3.4, 3.2], c: i % 3 ? '#3f9148' : '#4a9e4e' }); // 院里一棵树
        for (const sx of [-1, 1]) put('box', { p: [x + sx * 10.8, 2.1, z], s: [0.4, 1.2, 22], c: '#ffffff' });  // 三面白栅栏，朝南开门
        put('box', { p: [x, 2.1, z - 10.8], s: [22, 1.2, 0.4], c: '#ffffff' });
      });
    }
    for (const [x, z] of lotsAt) occMark(x - 12.5, z - 12.5, x + 12.5, z + 12.5, 4);
    for (const [x, z] of homes) occMark(x - 11, z - 11, x + 11, z + 11, 4);
    /* ── Streets: the straight arterials (geo.ts STREETS) and the thin local streets on the lines of the lot grid. They are laid here, on the finished map,
       so a street stops where a district, a landmark, a hill or the lake is in its way instead of running under it. Arterials bridge the ravines; local streets stop at them ── */
    const hash = (a: number, b: number) => { const q = Math.sin(a * 12.9898 + b * 78.233) * 43758.5453; return q - Math.floor(q); };
    const streetBlocked = (u: number, v: number, half: number, local: boolean) => {
      const X = u * MAP_K, Z = v * MAP_K;
      if (!onLand(u, v, half + 2) || inTerrain(u, v, 1) || occAt(X, Z, half * MAP_K + 1, 1) || exStreet.some((r) => X > r[0] - 1 && X < r[2] + 1 && Z > r[1] - 1 && Z < r[3] + 1)) return true;
      return local && (inValley(u, v, 0) || inPark(u, v, -1) || inRiverAt(u, v, 2) || streetGap(u, v) < 0.7 || occAt(X, Z, half * MAP_K + 0.4, 16));
    };
    /** Lay one straight street from (x0, z0) to (x1, z1) (before spread), in pieces: every stretch that is clear, at least 8 long */
    const lay = (x0: number, z0: number, x1: number, z1: number, w: number, c: string, top: number, local: boolean, keep?: (u: number, v: number) => boolean) => {
      const len = Math.hypot(x1 - x0, z1 - z0), n = Math.max(1, Math.round(len / (CELL / 8))), ux = (x1 - x0) / n, uz = (z1 - z0) / n, step = len / n; let run = -1;
      for (let i = 0; i <= n; i++) {
        const u = x0 + ux * (i + 0.5), v = z0 + uz * (i + 0.5), ok = i < n && !streetBlocked(u, v, w / 2, local) && (!keep || keep(u, v));
        if (ok && run < 0) run = i;
        if (!ok && run >= 0) {
          if ((i - run) * step >= 8) { const ax = x0 + ux * run, az = z0 + uz * run, bx = x0 + ux * i, bz = z0 + uz * i, sx = (Math.abs(bx - ax) || w) * MAP_K, sz = (Math.abs(bz - az) || w) * MAP_K, cx = ((ax + bx) / 2) * MAP_K, cz = ((az + bz) / 2) * MAP_K;
            put('box', { p: [cx, (0.12 + top) / 2, cz], s: [sx, top - 0.12, sz], c }); occMark(cx - sx / 2, cz - sz / 2, cx + sx / 2, cz + sz / 2, 8); }
          run = -1;
        }
      }
    };
    for (const s of STREETS) if (s.kind === 'art' && !s.curved) lay(s.path[0][0], s.path[0][1], s.path[1][0], s.path[1][1], s.w, C_ART, 0.93, false);
    /* ── Scenery (mapScenery.ts): a block-art landmark for every municipality that had none, on ground nothing else uses. Not pins, not lots, not homes: nobody can tap or enter them.
       They are placed here — after the lots, the homes and the arterials, before the local streets and the trees — so those stop at them and nothing that was already placed moves ── */
    const scenery: SceneryApi = { houseLot, put, occAt, occMark, onMain, lite, flatLots: lotTops(lotsAt, groups).filter((l) => l[2] < 2.6).map((l) => [l[0], l[1]]), keepOut: (X, Z, hx, hz) => exFinal.some((r) => X > r[0] - hx - 1 && X < r[2] + hx + 1 && Z > r[1] - hz - 1 && Z < r[3] + hz + 1) || spurAt.some(([sx, sz, sw, sd]) => Math.abs(X - sx) < sw / 2 + hx + 2 && Math.abs(Z - sz) < sd / 2 + hz + 2) };
    const sceneryNotes = cityLandmarks(scenery);
    const hwyArcs = solveRamps(scenery); /* then the curved ramps of the 401 / 407 interchanges take the corners that are still free (highways.ts; MapHighways.tsx draws them) */
    /* ── Trees. Round canopies (and a few conifers) big enough to read as trees from the default zoom: thick in the ravines and the parks, a scatter over open ground, few downtown.
       All of them are two instanced meshes (treeR / treeC). Lite mode grows a third as many ── */
    /** Grow a tree at (X, Z) (after spread) if nothing is there: not in water, not on a road or street, not on a district, lot, home or building */
    const tree = (X: number, Z: number, big = 1, conifer = false) => {
      const u = X / MAP_K, v = Z / MAP_K;
      if (!onLand(u, v, 3) || inRiverAt(u, v, 1.5) || onMain(u, v, 2.5) || streetGap(u, v) < 2 || inTerrain(u, v, 1)) return;
      if (occAt(X, Z, 3, 1 | 4 | 8) || occAt(X, Z, 0.5, 16) || exFinal.some((r) => X > r[0] - 2 && X < r[2] + 2 && Z > r[1] - 2 && Z < r[3] + 2)) return;
      canopy(X, Z, (3.3 + tr() * 2.5) * big, 0, conifer); occMark(X - 1, Z - 1, X + 1, Z + 1, 16);
    };
    /* ── Downtown (Bathurst to the Don, Bloor to the lake) is packed solid: wherever a building fits between the landmarks, the streets and the parks, one goes, shoulder to shoulder.
       The Financial District around King & Bay: black slabs (TD Centre), gold (Royal Bank Plaza), white (First Canadian Place), red granite (Scotia Plaza) and glass, the tallest on the map after the CN Tower.
       Glass condos south of the rail corridor (CityPlace, Queens Quay) and in the Entertainment District, towers up Bay and Yonge to Bloor and Yorkville, the slabs of St. James Town,
       Regent Park mid-rises, brick main-street rows everywhere else, Kensington's small painted houses. All scenery: not lots, so they cannot be entered ── */
    const HT = [66, 90, 116];
    { const BRICK = ['#b5654a', '#a8553e', '#c98d6b', '#d9c7a6', '#8d6e63', '#cfd6dc', '#e4ddcd', '#c7a27c', '#9c5a48'], FLAT = ['#c9c3b6', '#b9b2a4', '#a9b4bc', '#d2c8b8', '#b08a7a', '#9aa68c'], KENS = ['#ef9a9a', '#90caf9', '#fff59d', '#a5d6a7', '#ce93d8', '#ffcc80', '#80cbc4', '#f48fb1'];
      /* The big screen on Yonge-Dundas Square has to stay readable from the default camera (which looks from the south-south-east, 42° above the ground):
         a building standing in front of it may only be as tall as the sight line from the bottom of the screen allows; everything else is free */
      const [sbx, sbz] = adBoardXZ(), vdx = 0.397, vdz = 0.918;
      /* the screen's own footprint (it stands at an angle on its podium): a slanted box, not the big square kept clear for the filler lots */
      const adIdx = ex.length + portalKeepOut().length + 1, onScreen = (X: number, Z: number, hx: number, hz: number) => { const dx = X - sbx, dz = Z - sbz, c = Math.cos(SCREEN_YAW), sn = Math.sin(SCREEN_YAW), lx = dx * c - dz * sn, lz = dx * sn + dz * c, h = Math.max(hx, hz) * 1.2; return Math.abs(lx) < BIG_W / 2 + 4 + h && lz > -17 - h && lz < 10 + h; };
      const exHit = (X: number, Z: number, hx: number, hz: number) => onScreen(X, Z, hx, hz) || exFinal.some((r, i) => i !== 7 && i !== adIdx && X > r[0] - hx - 0.6 && X < r[2] + hx + 0.6 && Z > r[1] - hz - 0.6 && Z < r[3] + hz + 0.6);
      const cap = (X: number, Z: number, half: number) => { const dx = X - sbx, dz = Z - sbz, along = dx * vdx + dz * vdz, across = Math.abs(dx * vdz - dz * vdx); return along > -10 && across < BIG_W / 2 + half + 8 ? Math.max(0, 7 + 0.68 * (along - half - 12)) : Infinity; };
      /* how far (before spread) to the nearest line of the lot grid: the local streets run on those lines */
      const lineGap = (u: number) => { const fx = (((u - LOT_X0) / CELL) % 1 + 1) % 1; return Math.abs(fx - 0.5) * CELL; }; /* only the north–south lines: the east–west streets downtown are the arterials */
      type Kind = 'bank' | 'condo' | 'mid' | 'slab' | 'low' | 'kens';
      const kindAt = (u: number, v: number, r: number): Kind => v < 12 ? 'mid' : u > -118 && u < -16 && v > 50 && v < 104 ? 'bank' : u > -118 && u < 44 && v > 126 && v < 152 ? 'bank' /* the South Core around Union Station */ : v > 126 ? 'condo' : u <= -118 && v > 76 ? (r < 0.6 ? 'condo' : 'low')
        : Math.abs(u + 52) < 30 && v < 50 ? 'mid' : u > 28 && u < 84 && v < 50 ? 'slab' : u > 84 && v > 48 && v < 78 ? 'mid' : u < -148 && v > 38 && v < 78 ? 'kens' : 'low';
      const SIZE: Record<Kind, [number, number]> = { bank: [4.4, 1.2], condo: [4.6, 2.6], mid: [4.8, 2.2], slab: [5, 2.6], low: [4.3, 0.7], kens: [3.1, 0.8] }; /* half the footprint, the gap to the next building */
      const placed: [number, number, number][] = [], STEP = 2.6, skyline: Record<string, number> = {}; if (typeof window !== 'undefined' && process.env.NODE_ENV !== 'production') (window as unknown as { __skyline?: unknown }).__skyline = skyline;
      const TOP: Record<string, string> = { kd: '#3a3f4a', kg: '#8a6a2a', kr: '#7d3a30', kw: '#cfd6dc', kb: '#b7c3cc' };
      const tallAt = (x: number, z: number, y0: number, key: string, h0: number, w: number, r: number) => { const h = h0 * (0.93 + 0.14 * r); put(key, { p: [x, y0 + h / 2, z], s: [w, h, w] }); shade(x, z, w, w, y0 + h); put('box', { p: [x, y0 + h + 1.1, z], s: [w * 0.45, 2.2, w * 0.45], c: TOP[key.slice(0, 2)] || '#b7c3cc' }); };
      const brickAt = (x: number, z: number, w: number, d: number, h: number, ra: number, rb: number) => { shade(x, z, w, d, h); put('box', { p: [x, 0.2 + h / 2, z], s: [w, h, d], c: BRICK[(ra * BRICK.length) | 0] }); put('box', { p: [x, 0.2 + h + 0.35, z], s: [w + 0.4, 0.7, d + 0.4], c: FLAT[(rb * FLAT.length) | 0] }); };
      /** A tower of this kind at (x, z) standing on y0, no taller than max: bank towers by family and height class, condos in glass, the rest mid-rise; false if nothing that tall fits */
      const towerAt = (kind: Kind, x: number, z: number, y0: number, max: number, u: number, v: number, r1: number, r2: number, r3: number, w: number): boolean => {
        const build = (key: string, h: number) => { tallAt(x,z,y0,key,h,w,r1); if (kind !== 'bank') houseLot(x,z,y0 + h * (0.93 + 0.14 * r1) + 2); };
        const mid = () => { const ok = HS.filter((h) => y0 + h * 1.07 <= max).length; if (!ok) return false; const hi = Math.min(ok - 1, 1 + ((r2 * 2) | 0)); build((r3 < 0.5 ? 'g' : 't') + hi, HS[hi]); return true; };
        if (kind === 'bank') { const near = Math.hypot(u - FIN[0], v - FIN[1]) < 30, hi = Math.min(2, ((r2 * 3) | 0) + (near && r2 < 0.6 ? 1 : 0)), fam = r3 < 0.32 ? 'kd' : r3 < 0.44 ? 'kg' : r3 < 0.6 ? 'kw' : r3 < 0.74 ? 'kr' : 'kb', h2 = fam === 'kg' ? Math.min(hi, 1) : hi;
          if (y0 + HT[h2] * 1.08 <= max) { build(fam + h2, HT[h2]); return true; } return mid(); }
        if (kind === 'condo') { if (y0 + HT[0] * 1.08 <= max && r3 < 0.4) { build('kb0', HT[0]); return true; } if (y0 + 46 <= max) { build(r3 < 0.85 ? 'g2' : 't2', HS[2]); return true; } return mid(); }
        if (kind === 'slab') { if (y0 + 46 <= max) { build(r3 < 0.7 ? 't2' : 'g2', HS[2]); return true; } return mid(); }
        return mid();
      };
      /* is the rectangle (X ± hx, Z ± hz) clear of every placed district and landmark (their paving included)? */
      const rectFree = (X: number, Z: number, hx: number, hz: number, margin: number) => { const me: Foot = { x0: X - hx, x1: X + hx, z0: Z - hz, z1: Z + hz, y0: 0, y1: 1 }; for (let i = 0; i < feet.length; i++) if (gapXZ(me, feet[i], [0, 0], shiftOf(i)) < margin) return false; return true; };
      const rectOk = (X: number, Z: number, hx: number, hz: number) => {
        for (const [ax, az] of [[0, 0], [-1, -1], [1, -1], [-1, 1], [1, 1], [0, -1], [0, 1], [-1, 0], [1, 0]]) { const u = (X + ax * hx) / MAP_K, v = (Z + az * hz) / MAP_K;
          if (onMain(u, v, 1.2) || streetGap(u, v) < 0.6 || !onLand(u, v, 3) || inRiverAt(u, v, 3) || inValley(u, v, 0) || inPark(u, v, 1)) return false; }
        return rectFree(X, Z, hx, hz, 1.3) && !occAt(X, Z, Math.max(hx, hz), 4) && !exHit(X, Z, hx, hz) && !placed.some(([px, pz, ph]) => Math.abs(px - X) < ph + hx + 0.8 && Math.abs(pz - Z) < ph + hz + 0.8);
      };
      /* First the big pieces, largest first: a block 20 across (a podium with two towers, or a brick block with a taller piece set back), then one 13 across (a podium with one tower).
         Downtown the buildings come before the local streets: a local street is only laid where a gap is left (the arterials and the north–south street lines are always kept clear) */
      for (const H of [10, 6.5]) for (let Z = 12 * MAP_K; Z <= 178 * MAP_K; Z += STEP) for (let X = -178 * MAP_K; X <= 170 * MAP_K; X += STEP) {
        const u = X / MAP_K, v = Z / MAP_K; if (lineGap(u) < H / MAP_K + 1.4 || !rectOk(X, Z, H, H)) continue;
        const max = Math.min(cap(X - H, Z - H, 0), cap(X + H, Z - H, 0), cap(X - H, Z + H, 0), cap(X + H, Z + H, 0), cap(X, Z, 0)); if (max < 6) continue;
        const r1 = hash(X * 0.131, Z * 0.173), r2 = hash(X * 0.317 + 7, Z * 0.113), r3 = hash(Z * 0.233, X * 0.191 + 3), kind = kindAt(u, v, hash(Math.floor(u / 12), Math.floor(v / 12)));
        if (kind === 'kens' || (lite && H < 10 && r1 < 0.3)) continue;
        placed.push([X, Z, H]); occMark(X - H, Z - H, X + H, Z + H, 16); skyline['block:' + kind] = (skyline['block:' + kind] || 0) + 1;
        if (kind === 'low') { const h = Math.min(max, 8 + r2 * 6); brickAt(X, Z, H * 2, H * 2, h, r3, r2); if (max > h + 6 && r1 < 0.6) put('box', { p: [X + (r2 - 0.5) * H * 0.5, 0.9 + h + 2.5, Z + (r3 - 0.5) * H * 0.5], s: [H * 0.9, 5, H * 0.9], c: BRICK[(r1 * BRICK.length) | 0] }); continue; }
        const ph = Math.min(max, 5.5 + r1 * 3); put('box', { p: [X, 0.2 + ph / 2, Z], s: [H * 2, ph, H * 2], c: ['#b9b2a4', '#c9c3b6', '#a9b4bc', '#bfb6a6'][(r3 * 4) | 0] }); put('box', { p: [X, 0.2 + ph + 0.2, Z], s: [H * 2 + 0.4, 0.4, H * 2 + 0.4], c: '#8d949b' }); shade(X, Z, H * 2, H * 2, ph);
        const spots: [number, number][] = H >= 10 ? (r2 < 0.5 ? [[-4.7, -4.7], [4.7, 4.7]] : [[4.7, -4.7], [-4.7, 4.7]]) : [[0, 0]], n = H >= 10 && kind === 'mid' && r1 < 0.5 ? 1 : spots.length;
        for (let q = 0; q < n; q++) { const tx = X + spots[q][0], tz = Z + spots[q][1]; if (towerAt(kind, tx, tz, 0.2 + ph, cap(tx, tz, 5), u, v, hash(tx * 0.37, tz * 0.29), hash(tz * 0.41 + q, tx * 0.23), hash(tx * 0.19 + 5, tz * 0.31 + q), H >= 10 ? 8.8 : 9.6)) skyline[kind] = (skyline[kind] || 0) + 1; }
      }      /* Then single buildings wherever one still fits beside a landmark: scanned finely, each at least its own gap from the last */
      for (let Z = -70 * MAP_K; Z <= 178 * MAP_K; Z += STEP) for (let X = -178 * MAP_K; X <= 170 * MAP_K; X += STEP) {
        const u = X / MAP_K, v = Z / MAP_K; if (v < 12 && Math.abs(u + 40) > 34) continue; /* north of Bloor: only the strip up Yonge St (Yorkville, Summerhill) */
        const r1 = hash(X * 0.131, Z * 0.173), r2 = hash(X * 0.317 + 7, Z * 0.113), r3 = hash(Z * 0.233, X * 0.191 + 3);
        const kind = kindAt(u, v, hash(Math.floor(u / 12), Math.floor(v / 12))), half = SIZE[kind][0], gap = SIZE[kind][1] + (lite ? 1.2 : 0);
        if (onMain(u, v, half / MAP_K + 1.2) || lineGap(u) < half / MAP_K + 1.4 || streetGap(u, v) < half / MAP_K + 0.6 || !onLand(u, v, half / MAP_K + 2.5) || inRiverAt(u, v, half / MAP_K + 3) || inValley(u, v, 0) || inPark(u, v, 2)) continue;
        if (placed.some(([px, pz, ph]) => Math.abs(px - X) < ph + half + gap && Math.abs(pz - Z) < ph + half + gap)) continue;
        if (!freeAt(X, Z, half, 1.3) || occAt(X, Z, half, 4) || exHit(X, Z, half, half)) continue;
        const hc = cap(X, Z, half); if (hc < 5) continue;
        placed.push([X, Z, half]); occMark(X - half, Z - half, X + half, Z + half, 16); skyline[kind] = (skyline[kind] || 0) + 1;
        if (kind === 'kens') { houseLot(X,Z); const h = 4.6 + r2 * 2.4; put('box', { p: [X, 0.2 + h / 2, Z], s: [6, h, 6], c: KENS[(r3 * KENS.length) | 0] }); put('roof', { p: [X, 0.2 + h + 1.3, Z], s: [5, 2.6, 5], r: Math.PI / 4, c: HOUSE_ROOF[(r1 * HOUSE_ROOF.length) | 0] }); }
        else if (kind === 'low' || !towerAt(kind, X, Z, 0.2, hc, u, v, r1, r2, r3, half * 2)) brickAt(X, Z, 8.6, 8.6, Math.min(hc, 8 + r2 * 7), r3, r2);
        if (['condo','slab','mid'].includes(kind) && !roofHeights.has(Math.round(X)+':'+Math.round(Z))) houseLot(X,Z,Math.min(hc,8+r2*7)+1);
      } }
    { /* Local streets. The old city is a tight grid; further out every other east–west street is left out (long blocks, back to back) and a few links are missing; beyond the 407 and at the far edges only a sparse country grid */
      const oldCity = (u: number, v: number) => (Math.abs(u) < 236 && v > 0) || inTown(u, v), far = (u: number, v: number) => !inTown(u, v) && (v < -420 || u < -620 || u > 660);
      const keepNS = (i: number) => (u: number, v: number) => ROADS_X.every((rx) => Math.abs(u - rx) > 16) && (far(u, v) ? i % 2 === 0 && hash(i, Math.floor(v / CELL)) > 0.3 : hash(i, Math.floor(v / CELL)) > (oldCity(u, v) ? 0.04 : 0.14));
      const keepEW = (j: number) => (u: number, v: number) => Math.abs(v - AVE_Z) > 18 && Math.abs(v - RING_Z) > 16 && Math.abs(v - RAIL_Z) > 11 && Math.abs(v - OUTER_Z) > 9
        && (far(u, v) ? j % 2 === 0 && hash(Math.floor(u / CELL), j + 77) > 0.3 : oldCity(u, v) ? hash(Math.floor(u / CELL), j + 77) > 0.04 : j % 2 === 0 && hash(Math.floor(u / CELL), j + 77) > 0.12);
      for (let i = -13; i <= 77; i++) lay(LOT_X0 + CELL * (i + 0.5), -572, LOT_X0 + CELL * (i + 0.5), 236, 2.6, C_LOCAL, 0.85, true, keepNS(i));
      for (let j = -11; j <= 23; j++) lay(-900, LOT_Z0 + CELL * (j + 0.5), 1190, LOT_Z0 + CELL * (j + 0.5), 2.6, C_LOCAL, 0.85, true, keepEW(j));
    }
    /* More houses on the outskirts (mapScenery.ts): rows of small houses with coloured roofs along the local streets just laid, wherever a cell of the street grid is still empty. These lots join the shared housing market below */
    const sceneryHouses = outskirtHouses(scenery, CELL, LOT_X0, LOT_Z0);
    if (typeof window !== 'undefined' && process.env.NODE_ENV !== 'production') (window as unknown as { __scenery?: unknown }).__scenery = { landmarks: sceneryNotes, houses: sceneryHouses, ramps: hwyArcs.map((a) => `${a.name} r${a.r}${a.loop ? ' loop' : ''} @${Math.round(a.cx)},${Math.round(a.cz)}`) };
    { const dens = lite ? 0.34 : 1;
      /* the ravines: both banks of every river, the whole width of the valley */
      for (const w of WATERWAYS) { if (!w.valley) continue;
        for (let i = 1; i < w.path.length; i++) { const [ax, az] = w.path[i - 1], [bx, bz] = w.path[i], L = Math.hypot(bx - ax, bz - az) || 1, n = Math.round(L * (w.valley / 36) * 1.15 * dens + tr());
          for (let q = 0; q < n; q++) { const t = tr(), off = (tr() * 2 - 1) * (w.valley / 2 - 1), u = ax + (bx - ax) * t - ((bz - az) / L) * off, v = az + (bz - az) * t + ((bx - ax) / L) * off; if (Math.abs(off) > w.w / 2 + 1.5) tree(u * MAP_K, v * MAP_K, 1.05, v < -200 && tr() < 0.25); } } }
      /* the parks */
      for (const p of PARKS) { const n = Math.round((p.rx * p.rz * Math.PI / 48) * dens); for (let q = 0; q < n; q++) { const a = tr() * Math.PI * 2, d = Math.sqrt(tr()) * 0.96; tree((p.x + Math.cos(a) * p.rx * d) * MAP_K, (p.z + Math.sin(a) * p.rz * d) * MAP_K, 1.05); } }
      /* the Leslie Street Spit (Tommy Thompson Park) */
      { const spit: Pt[] = [[298, 222], [284, 244], [266, 268], [248, 292], [228, 312], [212, 320]]; for (let q = 0; q < Math.round(70 * dens); q++) { const i = 1 + ((tr() * (spit.length - 1)) | 0), t = tr(), u = spit[i - 1][0] + (spit[i][0] - spit[i - 1][0]) * t + (tr() - 0.5) * 12, v = spit[i - 1][1] + (spit[i][1] - spit[i - 1][1]) * t + (tr() - 0.5) * 8; tree(u * MAP_K, v * MAP_K, 0.9); } }
      /* everywhere else: whatever open ground is left; one in four downtown */
      for (let q = 0, N = Math.round(4000 * dens); q < N; q++) { const u = -900 + tr() * 2080, v = -600 + tr() * 800, keepIt = tr(); if (Math.abs(u) < 232 && v > 0 && v < 126 && keepIt > 0.25) continue; tree(u * MAP_K, v * MAP_K, 1, (v < -380 || u < -620 || u > 680) && keepIt < 0.3); }
    }
    const firstStreetHouse = homes.length;
    const streetHouses = new Map<string,number[]>();
    const addressCell = (x: number,z: number) => Math.floor(x/16)+':'+Math.floor(z/16);
    const seenLots = new Set(homes.map(([x,z])=>Math.round(x)+':'+Math.round(z)));
    for (const [x,z] of residentialLots) {
      const key = x+':'+z;
      if (seenLots.has(key)) continue;
      seenLots.add(key);
      const cell = addressCell(x,z), bucket = streetHouses.get(cell) || [];
      bucket.push(homes.length); streetHouses.set(cell,bucket); homes.push([x,z]);
    }
    const houseAt = (x:number,z:number) => {
      let nearest=-1, best=5.8*5.8;
      for (let dx=-1;dx<=1;dx++) for(let dz=-1;dz<=1;dz++) {
        for (const k of streetHouses.get(addressCell(x+dx*16,z+dz*16)) || []) {
          const [hx,hz]=homes[k],d=(hx-x)**2+(hz-z)**2;
          if(d<best) {nearest=k;best=d;}
        }
      }
      if(nearest>=0) return nearest;
      for(let k=0;k<firstStreetHouse;k++) if(Math.abs(homes[k][0]-x)<12 && Math.abs(homes[k][1]-z)<12) return k;
      return -1;
    };
    if (typeof window !== 'undefined' && process.env.NODE_ENV !== 'production') (window as unknown as { __map?: unknown }).__map = { K: MAP_K, feet, of: sol.of, shift: sol.shift, merged: sol.merged, ties: ties.length, homes, lots: lotsAt, ex: exFinal, base: groups['base:box'] || [], pins: rawPins, spurs: spurAt, wet: (X: number, Z: number) => !onLand(X / MAP_K, Z / MAP_K) || inRiverAt(X / MAP_K, Z / MAP_K, 0), streets: groups['box']?.filter((it) => it.c === C_ART || it.c === C_LOCAL).length };
    /* 一块地一栋楼、一栋楼一个门牌（24 米一格，见 towers.ts）。按算术两块地不会落进同一格；开发的时候拿真的地块再查一遍，撞了就在控制台报错 */
    if (process.env.NODE_ENV !== 'production') { const clash = sameCell(lotsAt); if (clash.length) console.error('[towers] two lots on the city map fell into the same cell; they will get the same address and look:', clash.map(([a, b]) => [lotsAt[a], lotsAt[b]])); }
    const unit = new THREE.BoxGeometry(1, 1, 1), cone4 = new THREE.ConeGeometry(1, 1, 4);
    const unit2 = wallsRoofBox(1, 1, 1);
    /* 点一栋楼就进去：小楼进那户人家，别的楼进大堂（地面、院子、围栏这些矮的不算楼）。拖地图不算点 */
    const onBuilding = (e: ThreeEvent<MouseEvent>, it: FI | undefined) => {
      if (!it || e.delta > 6) return;
      if (it.street) {
        e.stopPropagation(); dropArrive(); stamp('m:Chinatown'); goStreet(it.street); return;
      }
      const [x, , z] = it.p, hk = houseAt(x,z);
      /* 小楼院子里：点房子、屋顶、车库、树都算进这一家（地面和围栏不算）；别的地方要够高才算一栋楼 */
      if (hk >= 0 ? it.p[1] < 2 : it.s[1] < 5) return;
      if (hk < 0 && !MAP_TOWERS_ENTER) return;
      e.stopPropagation();
      const tall = it.s[1], wide = Math.max(it.s[0], it.s[2]), what = tall >= 30 ? 'Office Tower' : tall >= 12 ? 'Apartment block' : wide >= 16 ? 'Factory' : 'Street shop';
      const dir = e.camera.getWorldDirection(new THREE.Vector3()), p = e.camera.position, t = dir.y < -0.01 ? -p.y / dir.y : 0;
      const view = () => saveMapView([p.x, p.y, p.z], [p.x + dir.x * t, 0, p.z + dir.z * t]);
      /* 小楼：不直接进屋，先弹一张卡——这是谁家、人在不在、空房卖多少钱（HouseCard.tsx）；卡上点“进去”才进 */
      if (hk >= 0) { const [hx, hz] = homes[hk]; openHouse({ k: hk, x: hx, z: hz, enter: () => { view(); goInto(hx, hz, homeInside(houseNumber(hx, hz), plotState(hk, hx, hz, get().plots) === 'mine')); } }); return; }
      if (!MAP_TOWERS_ENTER) return; /* 2026-11-27, the enter budget: plain towers, factories and street shops on the map are scenery — only the named markers (and people's houses, above) open */
      const lot = lotOf(lotsAt, x, z); if (!lot) return; /* 不在地块上的方块（雕像、广告牌的柱子、牌坊柱、城墙、街区自己的楼块）不是一栋能进的楼：点了不进屋 */ view();
      /* 普通的楼：写字楼里是一家公司（工位、会议室），厂房里是车间，街边小店是货架和收银台，居民楼是大堂。一块地一栋楼：屋子、名字、门牌都按地块的中心算，点楼身还是点楼顶都是同一间 */
      const tw = towerRoom(what, lot[0], lot[1]);
      goInto(lot[0], lot[1], hk >= 0 ? homeInside(hk) : { ...tw.room, id: `t:${Math.round(lot[0])}:${Math.round(lot[1])}`, title: tw.title, sub: tw.sub, from: 'map' });
    };
    const inst = (key: string, geo: THREE.BufferGeometry, mat: THREE.Material | THREE.Material[], colored: boolean, click = false) => {
      const items = groups[key]; if (!items?.length) return;
      // Cull offscreen blocks at any map zoom.
      const batches = new Map<string, FI[]>();
      const split = items.length > 1000, cell = layer === 'base' ? 270 : 400;
      for (const it of items) {
        const tile = split ? Math.floor(it.p[0]/cell) + ':' + Math.floor(it.p[2]/cell) : '';
        const batch = batches.get(tile);
        if (batch) batch.push(it); else batches.set(tile,[it]);
      }
      const d = new THREE.Object3D(), col = new THREE.Color();
      for (const batch of batches.values()) {
        const m = new THREE.InstancedMesh(geo, mat, batch.length);
        batch.forEach((it, i) => {
          d.position.set(...it.p); d.rotation.set(0, it.r || 0, 0); d.scale.set(...it.s); d.updateMatrix();
          m.setMatrixAt(i,d.matrix); if (colored) m.setColorAt(i,col.set(it.c || '#ffffff'));
        });
        m.computeBoundingSphere();
        push(<primitive key={k++} object={m} onClick={click ? (e: ThreeEvent<MouseEvent>) => onBuilding(e,e.instanceId === undefined ? undefined : batch[e.instanceId]) : undefined} />);
      }
    };
    HS.forEach((h, hi) => {
      for (const [tk, tex, roof] of [['g', glass, '#cfe6f2'], ['t', tan, '#d8c29a']] as const) {
        const [a, b] = winPair(tex, hi % 2 ? litA : litB, 2, Math.max(2, Math.round(h / 7)));
        const side = litMat(a, b, '#ffffff', 1), top = new THREE.MeshLambertMaterial({ color: roof });
        inst(tk + hi, unit2, [side, top], false, true);
      }
    });
    /* the downtown towers, five families: black (TD Centre, 'kd'), gold (Royal Bank Plaza, 'kg': two heights only), blue glass ('kb'), white (First Canadian Place, 'kw') and red granite (Scotia Plaza, 'kr'); up to three heights each (HT). A family/height nobody was given draws nothing */
    { const dark = winTex('#262a33', '#62788c'), gold = winTex('#b48a3a', '#f3e2a4'), white = winTex('#eef1f3', '#8ea2b2'), red = winTex('#9b4a3c', '#e3c4b4');
      HT.forEach((h, hi) => { for (const [tk, tex, roof] of [['kd', dark, '#30343d'], ['kg', gold, '#a07a30'], ['kb', glass, '#cfe6f2'], ['kw', white, '#e3e8ec'], ['kr', red, '#8a4034']] as const) {
        if (!groups[tk + hi]?.length) continue;
        const [a, b] = winPair(tex, hi % 2 ? litB : litA, 2, Math.round(h / 6)); inst(tk + hi, unit2, [litMat(a, b, '#ffffff', 1), new THREE.MeshLambertMaterial({ color: roof })], false, tk === 'kb' && hi === 0);
      } }); }
    { const leaf = new THREE.MeshLambertMaterial({ color: '#ffffff', flatShading: true }); inst('treeR', new THREE.IcosahedronGeometry(1, lite ? 0 : 1), leaf, true); inst('treeC', new THREE.ConeGeometry(1, 1, 6), leaf, true); }
    inst('box', unit, new THREE.MeshLambertMaterial({ color: '#ffffff' }), true, true);
    layer = 'base'; inst('base:box', unit, new THREE.MeshLambertMaterial({ color: '#ffffff' }), true); layer = 'fill'; /* 路面 */
    inst('roof', cone4, new THREE.MeshLambertMaterial({ color: '#ffffff' }), true, true);
    /* the round pieces of the scenery landmarks (mapScenery.ts): cylinders, cones, domes — one draw each, one shared material */
    { const round = new THREE.MeshLambertMaterial({ color: '#ffffff' }); inst('sCyl', new THREE.CylinderGeometry(0.5, 0.5, 1, 14), round, true); inst('sCone', new THREE.ConeGeometry(0.5, 1, 14), round, true); inst('sDome', new THREE.SphereGeometry(0.5, 16, 7, 0, Math.PI * 2, 0, Math.PI / 2), round, true); }
    // 地上的影子：一块贴地的半透明黑片，不参与光照
    { const flat = new THREE.PlaneGeometry(1, 1); flat.rotateX(-Math.PI / 2); inst('shadow', flat, new THREE.MeshBasicMaterial({ color: '#0b1020', transparent: true, opacity: 0.17, depthWrite: false }), false); }
    return { meshes, baseMeshes, flatGeo, pins, homes, roofHeights, lots: lotTops(lotsAt, groups) };
  })();
}

/** 镜头看着的那个点不许拖出地图去，不然能一直拖到只剩一片天。范围盖住陆地和四周的海岛（拉开之前的坐标：西到中央岛、东到皮克灵湖岸外面的小岛、北到新的湖岸、南到水牛城） */
const MAP_BOX = { x0: -1100 * MAP_K, x1: 1250 * MAP_K, z0: -1130 * MAP_K, z1: 560 * MAP_K };
function keepOnMap(e?: { target: unknown }) {
  const c = e?.target as { target: THREE.Vector3; object: THREE.Object3D } | undefined; if (!c?.target || !c.object) return;
  const x = Math.max(MAP_BOX.x0, Math.min(MAP_BOX.x1, c.target.x)), z = Math.max(MAP_BOX.z0, Math.min(MAP_BOX.z1, c.target.z));
  const dx = x - c.target.x, dz = z - c.target.z; if (!dx && !dz) return;
  c.target.x = x; c.target.z = z; c.object.position.x += dx; c.object.position.z += dz; /* 镜头跟着一起挪回来，视角不变 */
}
/** 各个区的名字：浮在那一片的上空，一眼看出哪里是市中心、哪里是东约克 */
const AREAS: [string, number, number][] = [
  ['Downtown', 30, 108], ['Midtown', 60, -60], ['York', -140, -84], ['Etobicoke', -330, -64], ['Mississauga', -560, 100], ['North York', -70, -232],
  ['East York', 262, -30], ['Scarborough', 480, -80], ['Markham', 340, -400], ['Vaughan', -230, -400], ['Brampton', -720, -420], ['Richmond Hill', 60, -470],
  ['Pickering', 880, 40], ['Ajax', 952, 122], ['Whitby', 1000, -24], ['Oshawa', 1094, 66], ['Oakville', -800, 118], ['Lake Ontario', -420, 330], ['Toronto Islands', -40, 292],
];
/** The icon on each district's marker */
const STREET_ICON: Record<string, string> = { village: '🏘️', hqb: '🛍️', tech: '💻', cbd: '🏛️', bay: '⛵', dongmen: '🧺', longhua: '🏙️', meisha: '🏖️', shekou: '⚓', oct: '🏰', airport: '✈️', dapeng: '🏡', dafen: '🎨', nantou: '🧱', zhongying: '🥟', gankeng: '⛪', shuibei: '💍', yantian: '🚢', hk: '🇺🇸' };
/** Road and river names lying on the map (before spread; they are on the base layer, so they scale with the roads) */
const ROAD_LABELS: [string, number, number][] = [
  /* 2026-11-27: only the main ones, one name each, so the map stays calm. Plain text (Label kind "road"): names of roads and rivers cannot be tapped.
     The expressways (401, 407, 400, 427, 404, DVP, Gardiner, QEW) are not in this list: they carry route shields instead (highways.ts SHIELDS, drawn by MapHighways.tsx) */
  ['Yonge St', ROADS_X[2], -70], ['Bloor St', -110, AVE_Z], ['Danforth Ave', 262, AVE_Z], ['Kingston Rd', 540, AVE_Z],
  ['Queen St', 40, 74], ['King St', -150, 99], ['Dundas St W', -300, -28], ['College St', -190, 46.5], ['Spadina Ave', -126.5, 108], ['Bathurst St', -172.5, -90], ['University Ave', -80.5, 108],
  ['Eglinton Ave', -150, -63.5], ['Lawrence Ave', 400, -86.5], ['Sheppard Ave', 290, -178.5], ['Finch Ave', -130, -247.5], ['Steeles Ave', 400, -316.5],
  ['Don River', 191, 40], ['Humber River', -338, -190], ['Rouge River', 700, -170], ['Toronto Harbour', -40, 226],
];
export default function CityScene() {
  const { meshes, baseMeshes, flatGeo, pins, homes, roofHeights, lots } = useCity();
  const flatMat = useMemo(() => new THREE.MeshLambertMaterial({ vertexColors: true }), []);
  /* 镜头先对着哪儿：刚从楼里出来回到原来的镜头；不然对着人站的那一片（刷新以后也是），那一片没有地名就对着家那一片（mapStart.ts） */
  const start0 = useMemo(() => { const s = get(); return mapStart(peekMapView(), pinOf(s.district, pins), homePin(s.home, pins)); }, [pins]), target0 = start0.target;
  const { camera } = useThree();
  /* 名字牌：右上角的按钮能整个关掉；开着的时候，小地标（白底的）要拉近了才显示——默认的远景只留街（黄色）和大地标（深色），不然满屏都是字 */
  const names = useMapNames(), [zoomedIn, setZoomedIn] = useState(false), lookAt = useThree((s) => s.controls) as unknown as { target: THREE.Vector3 } | null, since = useRef(0);
  useFrame((_, dt) => { if ((since.current += dt) < 0.3 || !lookAt) return; since.current = 0; const now = camera.position.distanceTo(lookAt.target) < MINOR_LABEL_DIST; if (now !== zoomedIn) setZoomedIn(now); });
  useEffect(() => {
    const c = camera as THREE.PerspectiveCamera;
    /* 刚从一栋楼里出来：镜头回到进去之前的地方；不然对着人站的那一片（start0 上面算好了） */
    setTimeout(clearMapView, 0); /* 存着的镜头下一拍再清：开发模式下这里会装两次，两次都要拿得到 */
    c.position.set(...start0.pos); /* 站高一点、远一点：平安、CN 塔这些高楼要整栋看得见（往哪退多少见 mapStart.ts 的 MAP_EYE） */ c.fov = 42;
    /* 近平面推到 10：大地图的镜头离地面最近也有几十米，用不着看清 1 米以内的东西。近平面越近，远处两层贴着的东西（屏面和边框、路和路上的线、海和沙滩）
       显卡越分不清谁在前，拖地图的时候就一闪一闪的。从 1 推到 10，分辨前后的本事是原来的十倍。检查：node tools/headless/flicker-check.mjs */
    c.near = 10; c.far = 7000; c.updateProjectionMatrix();
  }, [camera, start0]);
  return (
    <>
      {/* 底图（地、海、路）整体放大；街区和楼在上面一层，大小不变 */}
      <group scale={[MAP_K, 1, MAP_K]}><Baked name="city:base">{baseMeshes}</Baked><mesh name="base:flat" geometry={flatGeo} material={flatMat} /><MapTerrain /></group>
      <Baked name="city:blocks">{meshes}</Baked>
      <SceneProps />
      <CityExtras />
      <MapHighways labels={names} />{/* the 401 and the 407: dark asphalt bands and barriers over the laid roads, overpasses, ramps, moving traffic, green guide signs, route shields (scenery and labels — nothing to tap) */}
      <AdBoard />
      <MapFlag />
      {pins.map((p, i) => {
        /* Every marker can be entered (pin() above only keeps districts and the landmarks that are in the game): tap it to go there */
        const sp = SPOT_BY_PIN[p.name], to: District | undefined = p.to || (sp ? sp.id : undefined);
        /* Markers: a district is a white pill with its icon and name; a landmark is a round icon bubble from far away and a pill once you zoom in; the islands are plain text */
        const far = !!sp && !p.to && !zoomedIn, icon = p.to ? STREET_ICON[p.to] : sp?.icon, y = Math.min(p.y, sp && !p.to ? 40 : 60);
        return (
          /* 2026-11-28 (owner, after the reference game): a marker is a round icon bubble; the name shows when the pointer is over it, and a tap goes in.
             With "Names" switched on (top right) the names stay up: districts always, landmarks once you zoom in or when people are there */
          <MapPin key={i} position={[p.x, y, p.z]} icon={icon} text={PIN_ALIAS[p.name] || p.name} named={names && !far} px={p.to ? 34 : 30}
            onClick={() => { if (!to) return; dropArrive(); stamp(`m:${p.name}`); goStreet(to); /* 人就在那儿：直接进去；别的地方：先选怎么去 */ }} />
        );
      })}
      <Landmarks />
      <LocalLife />
      <MapPromos />
      <MapWalk pins={pins} homes={homes} lots={lots} />{/* picked "Walk" in the travel sheet: the player's avatar walks across the map (walkMap.ts) */}
      <MyPlaces pins={pins} homes={homes} />{/* 我的出租屋、我买下的小楼：记号一直挂着 */}<PlaceMarks pins={pins} labels={names} />{/* 街里面、地图上没有名字的店（车城 4S 店、电动车行）：跟着“名字”开关走，点了坐车过去、到了直接进门 */}
      <MapHomes spots={homes} roofs={roofHeights} labels={names} />{/* 已有屋主的住宅一直亮着绿灯；门牌跟着“名字”开关走 */}
      {names && zoomedIn && ROAD_LABELS.map(([name, x, z], i) => <Label key={'road:' + i} position={[x * MAP_K, 6, z * MAP_K]} text={name} kind="road" px={15} />)}{/* road names show once you zoom in */}
      {names && AREAS.map(([name, x, z]) => <Label key={'area:' + name} position={[x * MAP_K, 96, z * MAP_K]} text={name} kind="area" px={22} />)}
      <MapControls makeDefault enableRotate={false} target={target0} minDistance={90} maxDistance={1500} maxPolarAngle={1.25} zoomSpeed={0.9} onChange={keepOnMap} />
    </>
  );
}

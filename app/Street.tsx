'use client';
import { Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import Label from './Label';
import * as THREE from 'three';
import { GLB, TAXI_TINT, wallsRoofBox } from './Models';
import { B, Inst, Scooter, mats, type Item, type V3 } from './CityExtras';
import { glowMat, litMat, litTex, textTex, winPair, winTex } from './night';
import { bump, enterPlace, finishRide, get, hit, input, offerErrand, rideHit, rideTarget, set, useGame, type District, talkNeighbor, toast, dayOf } from './store';
import { DISTRICTS, PLACE_DEFS as PLACES } from './data';
import { clearStreetSpot, peekStreetSpot } from './inside';
import { streetLines } from './talk';
import Residents from './StreetResidents';
import { peers, reportState, useNet } from './net';
import OnlineDot from './OnlineDot';
import { messagePlayer } from './phone/navigation';
import Person, { lookOf, type Anim } from './Person';
import { LAYOUTS, acUnits, decoSeed, endBanner, seeded, type Bld, type Layout } from './layouts';
import { streetBlocked, streetSpawn } from './streetWalk';
import type { RefObject } from 'react';
import { myPos } from './voice';
import StreetTO from './StreetTO'; import { CasaLoma, PearsonApron, PortCreditHarbour } from './StreetWestMarks';
import StreetDeco from './StreetDeco'; import HqbStreet from './HqbStreet'; import { GuildGarden, LeutyBeach, OutletSigns, PickeringChurch } from './StreetEast';
import { openMe } from './meUi';
import SpotScene, { FarBridge } from './SpotScene';
import { SPOTS } from './spots'; import { roomOfDoor } from './doorRoom'; import { stayPut } from './moveDo';
import { StreetPromo } from './Promos';
import { isLite } from './lite';
import { useShadowFlags } from './shadows';
import { AIM_Y, KEY_YAW, SPOT_START, STREET_LIMITS, STREET_START, camOffset, followK, startOrbit, turnOrbit, type Orbit } from './camRig'; import { loadZoom, saveZoom, useOrbitInput, wasDrag } from './camInput';
import { localLineId, rememberInPerson, rememberLines } from './localConversations';
import { NEIGHBORS, nbLine } from './neighbors';

const PI = Math.PI;
/** 位置同步里的 mv：0 站着、1 走、2 跑，3 以上是动作表情 */
const EMOTE_ANIM: Record<number, Anim> = { 3: 'Clapping', 4: 'Sitting', 5: 'Jump' };
// ── 楼 ──
type Tex = { tan: THREE.Texture; glass: THREE.Texture; mkt: THREE.Texture; lit: THREE.Texture; front: THREE.MeshLambertMaterial; door: THREE.Material; floor: THREE.Material };
/** Brick walls with sash windows, one texture per brick colour (red, buff, painted…) */
const BRICK = new Map<string, THREE.Texture>();
const brickTex = (c: string) => { let t = BRICK.get(c); if (!t) { t = winTex(c, '#2b303b'); BRICK.set(c, t); } return t; };
function Building({ b, T, enter, d }: { b: Bld; T: Tex; enter?: () => void; /** which street this is (for the door's own name) */ d?: string }) {
  const body = useMemo(() => {
    if (b.tex === 'plain') return new THREE.MeshLambertMaterial({ color: b.color || '#eeeeee' });
    const [a, l] = winPair(b.tex === 'brick' ? brickTex(b.color || '#a4553f') : T[b.tex], T.lit, Math.max(1, Math.max(b.w, b.d) / 8), Math.max(1, b.h / 15));
    const s = litMat(a, l, '#ffffff', 1.15); const r = new THREE.MeshLambertMaterial({ color: '#b9b2a2' });
    return [s, r];
  }, [b, T]);
  // 带窗户的楼用“墙 + 顶”两组的盒子：画两次而不是六次
  const shell = useMemo(() => (Array.isArray(body) ? wallsRoofBox(b.w, b.h, b.d) : null), [body, b.w, b.h, b.d]);
  const sign = useMemo(() => (b.sign ? textTex(b.signColor || '#c62828', b.sign, '#fff', 512, 112) : null), [b.sign, b.signColor]);
  const zf = b.z + b.face * (b.d / 2); const ry = b.face < 0 ? PI : 0; const sw = Math.min(b.w - 0.8, Math.max(5, (b.sign?.length || 4) * 1.25));
  /* the roof of a low Toronto building: a gable facing the street (bay-and-gable houses), a heavy cornice (old storefront blocks) or a dark mansard */
  const gable = useMemo(() => { if (b.roof !== 'gable') return null; const gh = Math.min(3.6, b.w * 0.42), s = new THREE.Shape(); s.moveTo(-b.w / 2, 0); s.lineTo(b.w / 2, 0); s.lineTo(0, gh); s.closePath(); const g = new THREE.ExtrudeGeometry(s, { depth: b.d, bevelEnabled: false }); g.translate(0, 0, -b.d / 2); return g; }, [b.roof, b.w, b.d]);
  return (
    <group>
      {gable && <mesh position={[b.x, b.h, b.z]} geometry={gable}><meshLambertMaterial color={b.tex === 'brick' ? b.color || '#a4553f' : '#8a7f72'} /></mesh>}
      {gable && <mesh position={[b.x, b.h + Math.min(3.6, b.w * 0.42) * 0.5, b.z]} rotation={[0, 0, 0]}><boxGeometry args={[0.3, 0.2, b.d + 0.4]} /><meshLambertMaterial color="#3c3f46" /></mesh>}
      {b.roof === 'cornice' && <mesh position={[b.x, b.h + 0.3, b.z]}><boxGeometry args={[b.w + 0.5, 0.6, b.d + 0.5]} /><meshLambertMaterial color="#e8e2d5" /></mesh>}
      {b.roof === 'mansard' && <mesh position={[b.x, b.h + 1, b.z]}><boxGeometry args={[b.w - 0.4, 2, b.d - 0.4]} /><meshLambertMaterial color="#3c3f46" /></mesh>}
      <group onClick={enter ? (e) => { if (e.delta > 6 || wasDrag()) return; e.stopPropagation(); enter(); } : undefined}>{shell ? <mesh position={[b.x, b.h / 2, b.z]} material={body} geometry={shell} /> : <mesh position={[b.x, b.h / 2, b.z]} material={body}><boxGeometry args={[b.w, b.h, b.d]} /></mesh>}</group>
      {b.face !== 0 && (
        <>
          {b.tex !== 'plain' && <B p={[b.x, 1.7, b.z]} s={[b.w + 0.16, 3.4, b.d + 0.16]} m={T.floor} />}
          <mesh position={[b.x - b.w * 0.16, 1.5, zf + b.face * 0.12]} rotation={[0, ry, 0]} material={T.front}><planeGeometry args={[b.w * 0.5, 2.1]} /></mesh>
          <mesh position={[b.x + b.w * 0.3, 1.3, zf + b.face * 0.12]} rotation={[0, ry, 0]} material={T.door}><planeGeometry args={[1.5, 2.6]} /></mesh>
          <B p={[b.x, 3.25, zf + b.face * 0.7]} s={[b.w, 0.18, 1.4]} m={T.floor} />
          {sign && <mesh position={[b.x, 4.25, zf + b.face * 0.2]} rotation={[0, ry, 0]}><planeGeometry args={[sw, 1.35]} /><meshBasicMaterial map={sign} /></mesh>}
          {/* a name tag = a door you can enter (budget.ts). The name is the door's own where the sign says more than the card ("Momo House", not "Family Restaurant") */}
          {b.place && <Label position={[b.x + b.w * 0.3, 5.4, zf + b.face * 1.2]} kind="tag" px={26} text={`${PLACES[b.place]?.icon} ${(d && roomOfDoor(b.place, b.sign, d)?.title) || PLACES[b.place]?.name}`} />}
          {/* and a warm yellow frame behind the door leaf, so the doors that open stand out from the scenery */}
          {b.place && <mesh position={[b.x + b.w * 0.3, 1.45, zf + b.face * 0.1]} rotation={[0, ry, 0]}><planeGeometry args={[1.9, 2.95]} /><meshBasicMaterial color="#ffd54a" /></mesh>}
        </>
      )}
    </group>
  );
}

/** 跑单的目标点：一根看得见的光柱 */
function RideBeacon() {
  const at = useGame((s) => s.ride?.at), kind = useGame((s) => s.ride?.kind); const ref = useRef<THREE.Mesh>(null!);
  useFrame((st) => { if (ref.current) ref.current.scale.x = ref.current.scale.z = 1 + Math.sin(st.clock.elapsedTime * 5) * 0.12; });
  if (!at) return null;
  return (
    <group position={[at[0], 0, at[1]]}>
      <mesh ref={ref} position={[0, 7, 0]}><cylinderGeometry args={[1.1, 1.1, 14, 16, 1, true]} /><meshBasicMaterial color={kind === 'pick' ? '#ffd23f' : '#4cd964'} transparent opacity={0.42} side={THREE.DoubleSide} depthWrite={false} fog={false} /></mesh>
      <mesh rotation={[-PI / 2, 0, 0]} position={[0, 0.06, 0]}><ringGeometry args={[1.6, 2.4, 28]} /><meshBasicMaterial color={kind === 'pick' ? '#ffd23f' : '#4cd964'} transparent opacity={0.85} /></mesh>
      <Label position={[0, 4.2, 0]} kind="tag" px={30} text={kind === 'pick' ? '🍱 Pick up' : '📦 Drop off'} />
    </group>
  );
}

// ── 玩家 + 第三人称相机 ──
/** 同一条街上的其他真人玩家 */
function Other({ id }: { id: string }) {
  const ref = useRef<THREE.Group>(null!); const body = useRef<THREE.Group>(null!); const first = useRef(true);
  const open = () => { const person = peers.get(id); if (person) messagePlayer(person); };
  const [anim, setAnim] = useState<Anim>('Idle'); const [look, setLook] = useState(peers.get(id)?.look || 0);
  useFrame((st, dt) => {
    const p = peers.get(id), g = ref.current; if (!p || !g) return;
    if (first.current) { g.position.set(p.x, 0, p.z); g.rotation.y = p.ry; first.current = false; }
    const k = Math.min(1, dt * 9);
    g.position.x += (p.x - g.position.x) * k; g.position.z += (p.z - g.position.z) * k;
    /* 朝向差折回到 ±180° 以内。以前是用循环一圈一圈减，别人发来一个天文数字的朝向，这个循环就永远减不完，整条街的人都卡死 */
    const raw = p.ry - g.rotation.y, d = Math.atan2(Math.sin(raw), Math.cos(raw)); if (Number.isFinite(d)) g.rotation.y += d * k;
    const want: Anim = EMOTE_ANIM[p.mv] || (p.mv === 2 ? 'Run' : p.mv ? 'Walk' : 'Idle'); if (want !== anim) setAnim(want); if (p.look !== look) setLook(p.look);
  });
  return (
    <group ref={ref} onClick={(e) => { e.stopPropagation(); if (!wasDrag()) open(); }}>
      <group ref={body}><Person look={look} anim={anim} /></group>
      <mesh geometry={mats().disc} position={[0, 0.04, 0]} scale={0.7}><meshBasicMaterial color="#39c3ff" transparent opacity={0.7} /></mesh>
      <OnlineDot position={[0, 2.15, 0]} onClick={open} />
    </group>
  );
}
function Others() {
  const ids = useNet((s) => s.peerIds);
  return <>{(ids ? ids.split(',') : []).map((id) => <Other key={id} id={id} />)}</>;
}

function Player({ L, solids, scene, target }: { target: RefObject<[number, number] | null>; L: Layout; solids: [number, number, number, number, number][]; scene: string }) {
  const myLook = useGame((s) => s.look); const [anim, setAnim] = useState<Anim>('Idle'); const animRef = useRef<Anim>('Idle');
  const ref = useRef<THREE.Group>(null!); const body = useRef<THREE.Group>(null!);
  const { camera, size } = useThree(); const riding = useGame((s) => !!s.ride);
  // 出生点带一点随机偏移，免得几个人同时进街叠在一起（不超出街道范围）。刚从这条街的一栋楼里出来的话，回到进楼之前站的地方
  const back = useMemo(() => peekStreetSpot(scene.replace('street:', '')), [scene]); useEffect(() => { clearStreetSpot(); }, []); /* 位置是按片区名记的（saveStreetSpot(district, …)），scene 是「street:片区名」：去掉前缀再找，不然出门总回到街口 */
  const spawn = useMemo<[number, number, number]>(() => {
    const near: [number, number] = back ? [back.x, back.z] : [L.start[0] + (Math.random() - 0.5) * 5, L.start[1] + (Math.random() - 0.5) * Math.min(4, L.half)];
    const [x, z] = streetSpawn(near, L.start, L.bounds, solids);
    return [x, 0, z];
  }, [L, back, solids]);
  /* 2026-11-28: the shared orbit camera (camRig.ts / camInput.ts): drag orbits 360 and tilts, wheel / pinch zooms, Q / E turns; the orbit's yaw is also the
     direction WASD and the joystick walk in, as before. The zoom is remembered for the session */
  const orbit = useRef<Orbit>(startOrbit(L.yaw, L.landmark === 'plane' ? { pitch: 7 * PI / 180, dist: 7 } : L.spot ? SPOT_START : STREET_START, STREET_LIMITS, loadZoom('street'))), keys = useRef<Record<string, boolean>>({}), camKeys = useRef<Record<string, boolean>>({}), phase = useRef(0), camD = useRef(5);
  useOrbitInput(orbit, STREET_LIMITS, 'street', camKeys);
  useEffect(() => {
    const c = camera as THREE.PerspectiveCamera;
    // Keep a full aircraft in view when the terminal walkway is seen in portrait.
    const apronFov = THREE.MathUtils.radToDeg(2 * Math.atan(Math.tan(22 * PI / 180) * size.height / Math.max(1, size.width)));
    c.fov = L.landmark === 'plane' ? THREE.MathUtils.clamp(apronFov, 55, 90) : 55;
    c.near = 0.3; c.far = 700; c.updateProjectionMatrix();
  }, [camera, L.landmark, size.width, size.height]);
  useEffect(() => {
    const c = camera as THREE.PerspectiveCamera;
    c.position.set(L.start[0] - Math.sin(L.yaw) * 9, 6, L.start[1] - Math.cos(L.yaw) * 9);
    const typing = (e: KeyboardEvent) => { const t = e.target as HTMLElement | null; return !!t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT'); };
    const kd = (e: KeyboardEvent) => { if (typing(e)) return; const k = e.key.toLowerCase(); keys.current[k] = true; if (k === 'e' && get().near && !get().panel && !stayPut()) enterPlace(get().near!); if (k === 'escape') set({ panel: null }); };
    const ku = (e: KeyboardEvent) => { keys.current[e.key.toLowerCase()] = false; };
    /* 按着 W 的时候切走窗口（或者弹出别的窗口），松开键的那一下页面收不到，小人会一直自己往前走：窗口一失去焦点就把按键全清掉 */
    const clear = () => { keys.current = {}; };
    addEventListener('keydown', kd); addEventListener('keyup', ku); addEventListener('blur', clear); document.addEventListener('visibilitychange', clear);
    return () => { removeEventListener('keydown', kd); removeEventListener('keyup', ku); removeEventListener('blur', clear); document.removeEventListener('visibilitychange', clear); };
  }, [camera, L]);
  const inside = (x: number, z: number, pad: number) => streetBlocked(x, z, solids, pad);
  useFrame((_, dt0) => {
    const dt = Math.min(dt0, 0.05), p = ref.current.position, K = keys.current;
    let ix = input.x, iz = input.y;
    if (K.w || K.arrowup) iz -= 1; if (K.s || K.arrowdown) iz += 1; if (K.a || K.arrowleft) ix -= 1; if (K.d || K.arrowright) ix += 1;
    const CK = camKeys.current; if ((CK.q || CK.e) && !(CK.e && get().near)) { orbit.current = turnOrbit(orbit.current, ((CK.e ? 1 : 0) - (CK.q ? 1 : 0)) * KEY_YAW * dt, STREET_LIMITS); saveZoom('street', orbit.current); } /* E at a shop door enters it (keydown above), elsewhere it turns */
    const o = orbit.current, len = Math.hypot(ix, iz), fx = Math.sin(o.yaw), fz = Math.cos(o.yaw);
    if (len > 0.05 || get().panel) target.current = null;
    const goal = target.current;
    let mvNow = 0;
    if ((len > 0.05 || goal) && !get().panel) {
      const riding = !!get().ride;
      const run = input.run || K.shift; let sp = (riding ? 15 : run ? 11 : 5.5) * (goal ? 1 : Math.min(1, len)) * dt;
      const dx = goal ? goal[0] - p.x : fx * -iz - fz * ix, dz = goal ? goal[1] - p.z : fz * -iz + fx * ix;
      const distance = Math.hypot(dx, dz), mx = dx / (distance || 1), mz = dz / (distance || 1);
      if (goal) sp = Math.min(sp, distance);
      const fromX = p.x, fromZ = p.z;
      const nx = THREE.MathUtils.clamp(p.x + mx * sp, L.bounds[0], L.bounds[1]); if (!inside(nx, p.z, 0.55)) p.x = nx;
      const nz = THREE.MathUtils.clamp(p.z + mz * sp, L.bounds[2], L.bounds[3]); if (!inside(p.x, nz, 0.55)) p.z = nz;
      const facing = Math.atan2(mx, mz); let d = facing - ref.current.rotation.y; while (d > PI) d -= 2 * PI; while (d < -PI) d += 2 * PI;
      ref.current.rotation.y += d * Math.min(1, dt * 12);
      if (goal && (distance <= sp + 0.05 || (p.x === fromX && p.z === fromZ))) target.current = null;
      mvNow = p.x === fromX && p.z === fromZ ? 0 : run ? 2 : 1;
    }
    // 跑单：没有目标就在街上挑一家店门口（离自己远一点的）；到了就算；时间到收工
    const ride = get().ride;
    if (ride) {
      if (performance.now() > ride.end) finishRide();
      else if (!ride.at) {
        const doors = L.blds.filter((b) => b.face !== 0).map((b) => [b.x, b.z + b.face * (b.d / 2 + 1.6)] as [number, number]).filter(([x, z]) => x > L.bounds[0] && x < L.bounds[1] && z > L.bounds[2] - 0.5 && z < L.bounds[3] + 0.5);
        const far = doors.filter(([x]) => Math.abs(x - p.x) > 18); const pool = far.length ? far : doors;
        if (pool.length) { const [x, z] = pool[Math.floor(Math.random() * pool.length)]; rideTarget(x, THREE.MathUtils.clamp(z, L.bounds[2], L.bounds[3])); }
      } else if (Math.hypot(p.x - ride.at[0], p.z - ride.at[1]) < 2.6) rideHit();
      if (mvNow) mvNow = 2;
    }
    // 动作表情：一走动就打断；到时间自己停
    if (mvNow || (input.until && performance.now() > input.until)) { input.emote = 0; input.until = 0; }
    if (!mvNow && input.emote) mvNow = input.emote;
    const wantAnim: Anim = EMOTE_ANIM[mvNow] || (mvNow === 2 ? 'Run' : mvNow ? 'Walk' : 'Idle'); if (wantAnim !== animRef.current) { animRef.current = wantAnim; setAnim(wantAnim); }
    // 相机：跟在身后；被楼挡住就拉近
    const mode = get().cam; body.current.visible = mode !== 'eyes';
    if (mode === 'eyes') {
      // 第一人称：相机在眼睛的位置，朝前看
      camera.position.set(p.x + fx * 0.25, 1.72, p.z + fz * 0.25); camera.lookAt(p.x + fx * 6, 1.6, p.z + fz * 6);
    } else if (mode === 'above') {
      // 俯视：从斜上方看整条街
      const k = Math.min(1, dt * 7);
      camera.position.x += (p.x - fx * 9 - camera.position.x) * k; camera.position.z += (p.z - fz * 9 - camera.position.z) * k; camera.position.y += (17 - camera.position.y) * k;
      camera.lookAt(p.x + fx * 2, 0.5, p.z + fz * 2);
    } else {
      const hz = Math.cos(o.pitch); let want = o.dist; for (const d of [o.dist, 5, 3.6, 2.4].filter((x) => x <= o.dist + 1e-6)) { want = d; if (!inside(p.x - fx * d * hz, p.z - fz * d * hz, 0.7)) break; } /* the camera only pulls in when it would end up inside a building (0.7 m pad); the awning zone in front of buildings is handled by keeping the camera low (below) */
      camD.current += (want - camD.current) * Math.min(1, dt * 8);
      const cd = camD.current, k = followK(dt, 9), aimY = L.spot ? 1.7 : AIM_Y, [ox, oy, oz] = camOffset(o, cd); /* 地标场景里看的那一点抬高一点：站在高楼脚下是要仰着头看的 */
      camera.position.x += (p.x + ox - camera.position.x) * k;
      camera.position.z += (p.z + oz - camera.position.z) * k;
      /* within 2 m of a building front is the zone of door canopies and awnings (1.4-1.9 m deep, 2.7-3.4 m up): there the camera stays below them instead of looking down through them */
      const wantY = inside(camera.position.x, camera.position.z, 2) ? Math.min(aimY + oy, 2.55) : aimY + oy;
      camera.position.y += (wantY - camera.position.y) * k;
      camera.lookAt(p.x, aimY, p.z);
    }
    // 走到店门口：给 HUD 一个“进入”按钮
    let near: string | null = null, best = 4.6;
    for (const b of L.blds) { if (!b.place) continue; const d = Math.hypot(p.x - (b.x + b.w * 0.3), p.z - (b.z + b.face * (b.d / 2 + 1))); if (d < best) { best = d; near = b.place; } }
    if (L.board && Math.hypot(p.x - L.board[0], p.z - L.board[1]) < 4) near = 'jobs';
    if (L.placeAt) for (const [id, at] of Object.entries(L.placeAt)) if (Math.hypot(p.x - at[0], p.z - at[1]) < 5) near = id;
    if (near !== get().near) set({ near });
    // 把自己的位置报给服务器（内部限流），街头语音按这个位置算远近
    myPos.x = p.x; myPos.z = p.z;
    reportState(scene, p.x, p.z, ref.current.rotation.y, mvNow);
  });
  return (
    <group name="street-player" ref={ref} position={spawn} rotation={[0, L.yaw, 0]}>
      <group ref={body}><Person look={myLook} anim={riding ? 'Sitting' : anim} />{riding && <group position={[0, 0, 0.15]}><Scooter color="#ffd23f" rider={false} scale={0.8} /></group>}</group>
      <mesh geometry={mats().disc} position={[0, 0.04, 0]} scale={0.75}><meshBasicMaterial color="#ffd23f" transparent opacity={0.75} /></mesh>
      {/* 点自己：打开“我的资料”。小人是蒙皮模型，点不准，所以套一个看不见的圆柱来接点击 */}
      <mesh position={[0, 1, 0]} onClick={(e) => { e.stopPropagation(); openMe('needs'); }}><cylinderGeometry args={[0.42, 0.42, 2, 8]} /><meshBasicMaterial transparent opacity={0} depthWrite={false} /></mesh>
    </group>
  );
}

/** 站在街上的街坊：点一下会跟你搭句话 */
function Npc({ i, x, z, r, lines }: { i: number; x: number; z: number; r: number; lines: string[] }) {
  const [say, setSay] = useState(''); const last = useRef(0);
  useEffect(() => { if (!say) return; const h = setTimeout(() => setSay(''), 5200); return () => clearTimeout(h); }, [say]);
  const talk = () => {
    // 三成的机会，路人有事拜托你
    const ask = Math.random() < 0.3 ? offerErrand() : null;
    const line = ask || lines[Math.floor(Math.random() * lines.length)]; setSay(line); toast(line);
    const district = get().district;
    rememberLines('passer:' + district + ':' + i, 'Passerby ' + (i+1) + ' · ' + DISTRICTS[district].name,
      [{ id: localLineId(), at: Date.now(), text: line }]);
    hit('talk');
    if (Date.now() - last.current > 20000) { last.current = Date.now(); bump('social', 4); } // 聊多了不重复加
  };
  return (
    <group position={[x, 0, z]} rotation={[0, r, 0]}>
      <Person look={lookOf(i)} anim={say ? 'Clapping' : 'Idle'} scale={0.39} />
      <mesh position={[0, 1, 0]} onClick={(e) => { e.stopPropagation(); if (!wasDrag()) talk(); }} onPointerOver={() => { document.body.style.cursor = 'pointer'; }} onPointerOut={() => { document.body.style.cursor = ''; }}>
        <cylinderGeometry args={[0.55, 0.55, 2, 8]} /><meshBasicMaterial transparent opacity={0} depthWrite={false} />
      </mesh>
    </group>
  );
}

/** 有名字的街坊：站在 TA 常在的那条街上，头顶挂着名字。点一下当面聊；今天聊过了就再说一句闲话 */
function NeighborNpc({ id, x, z }: { id: string; x: number; z: number }) {
  const talked = useGame((s) => s.nb[id]?.talk === dayOf(s.mins));
  const [say, setSay] = useState('');
  useEffect(() => { if (!say) return; const h = setTimeout(() => setSay(''), 5200); return () => clearTimeout(h); }, [say]);
  const talk = () => {
    if (!talked) { const line = talkNeighbor(id); if (line) setSay(line); return; }
    const g = get(), line = nbLine(id, g.nb[id]?.v || 0, dayOf(g.mins) + 1);
    setSay(line); toast(line); rememberInPerson(NEIGHBORS[id].name, line);
  };
  return (
    <group position={[x, 0, z]} rotation={[0, z < 0 ? 0 : PI, 0]}>
      <Person look={lookOf(id.charCodeAt(0) * 7 + id.length * 13)} anim={say ? 'Clapping' : 'Idle'} scale={0.41} />
      <mesh geometry={mats().disc} material={mats().shadow} position={[0, 0.05, 0]} scale={0.55} />
      <mesh position={[0, 1, 0]} onClick={(e) => { e.stopPropagation(); if (!wasDrag()) talk(); }} onPointerOver={() => { document.body.style.cursor = 'pointer'; }} onPointerOut={() => { document.body.style.cursor = ''; }}>
        <cylinderGeometry args={[0.6, 0.6, 2.1, 8]} /><meshBasicMaterial transparent opacity={0} depthWrite={false} />
      </mesh>
    </group>
  );
}

/** 来回走动的路人 */
function Walkers({ L }: { L: Layout }) {
  const refs = useRef<(THREE.Group | null)[]>([]);
  const list = useMemo(() => { const r = seeded(11); return Array.from({ length: isLite() ? 3 : 6 }, (_, i) => ({ z: (r() - 0.5) * (L.half * 1.5), sp: 1.6 + r() * 1.6, off: r() * 200, dir: i % 2 ? 1 : -1 })); }, [L]);
  useFrame((st) => {
    const span = L.bounds[1] - L.bounds[0] - 6;
    list.forEach((w, i) => { const g = refs.current[i]; if (!g) return; const u = (w.off + st.clock.elapsedTime * w.sp) % (span * 2); const fwd = u < span; const x = L.bounds[0] + 3 + (fwd ? u : span * 2 - u); g.position.set(x, Math.abs(Math.sin(st.clock.elapsedTime * 7 + i)) * 0.1, w.z); g.rotation.y = (fwd ? 1 : -1) * w.dir * 0 + (fwd ? PI / 2 : -PI / 2); });
  });
  return <>{list.map((_, i) => <group key={i} ref={(el) => { refs.current[i] = el; }}><Person look={lookOf(i + 40)} anim="Walk" scale={0.39} /><mesh geometry={mats().disc} material={mats().shadow} position={[0, 0.05, 0]} scale={0.5} /></group>)}</>;
}

// ── Far landmarks of four east-downtown streets (block art, scenery only, nothing collides) ──
// 'flatiron' = St. Lawrence Market: the Gooderham flatiron building at Church St, St. James Cathedral's spire, the market hall's arched window.
// 'distillery' = Distillery District: the brick smokestack, the red heart sculpture, string lights over the lane, patio umbrellas.
// 'harbour' = Harbourfront: a wave deck, a tour boat, a tall ship and the island ferry on the lake, the dome beside the CN Tower.
// 'freighter' = Port Lands: a lake freighter at the dock wall, grain silos across the ship channel, the Cherry St lift bridge, the Hearn stack.
type Blk = [x: number, y: number, z: number, w: number, h: number, d: number, c: string];
const Blks = ({ list }: { list: Blk[] }) => <>{list.map(([x, y, z, w, h, d, c], i) => <mesh key={i} position={[x, y, z]}><boxGeometry args={[w, h, d]} /><meshLambertMaterial color={c} emissive={c} emissiveIntensity={0.3} /></mesh>)}</>; /* a little self-light: these are mostly seen from their shaded side */
const Cyl = ({ p, r, top, h, c, seg = 12 }: { p: V3; r: number; top?: number; h: number; c: string; seg?: number }) => <mesh position={p}><cylinderGeometry args={[top ?? r, r, h, seg]} /><meshLambertMaterial color={c} emissive={c} emissiveIntensity={0.3} /></mesh>;
// Tank House Lane's love-lock installation. The padlocks share geometry across all four letters.
function DistilleryLocks() {
  const M = mats();
  const letters = ['100/100/100/100/111', '111/101/101/101/111', '101/101/101/101/010', '111/100/110/100/111'];
  const locks: Item[] = [], brass: Item[] = [], frame: Blk[] = [];
  for (const [index, glyph] of letters.entries()) {
    glyph.split('/').forEach((row, y) => [...row].forEach((cell, x) => {
      if (cell !== '1') return;
      for (let k = 0; k < 4; k++) {
        const px = index * 1.7 + x * .37 + (k % 2) * .16;
        const py = 2.15 - y * .36 - Math.floor(k / 2) * .15;
        const item: Item = { p: [px, py, .1], s: [.138, .147, .09], r: [0, 0, Math.sin(px * 13 + py) * .21] };
        ((x + y + k) % 4 === 0 ? locks : brass).push(item);
      }
    }));
  }
  for (const x of [-.23, 2.03, 4.28, 6.23]) frame.push([x, 1.18, 0, .055, 2.36, .07, '#3e3834']);
  for (let y = .4; y < 2.4; y += .18) frame.push([3, y, 0, 6.47, .018, .03, '#554e45']);
  return <group name="Tank House Lane love locks" position={[-48, 0, -6.42]}><Blks list={frame} /><Inst geo={M.box} mat={M.grey} items={locks} /><Inst geo={M.box} mat={M.skin} items={brass} /></group>;
}
function EastLandmarks({ L }: { L: Layout }) {
  const M = mats(); const [x0, x1] = L.bounds, h = L.half, kind = L.landmark;
  const bulbMat = useMemo(() => glowMat('#ffe2a0', 1), []);
  /* string lights over the Distillery lane: a wire across every 7 m, five warm bulbs sagging on each */
  const lights = useMemo(() => {
    const wires: Item[] = [], bulbs: Item[] = []; if (kind !== 'distillery') return { wires, bulbs };
    for (let x = x0 + 5, n = 0; x < x1; x += 7, n++) { const skew = n % 2 ? 0.32 : -0.32; wires.push({ p: [x, 6.7, 0], s: [0.04, 0.04, h * 2.1], r: [0, skew, 0] }); for (let i = -2; i <= 2; i++) bulbs.push({ p: [x + Math.sin(skew) * i * h * 0.4, 6.6 - (2 - Math.abs(i)) * 0.16, i * h * 0.4 * Math.cos(skew)], s: 0.22 }); }
    return { wires, bulbs };
  }, [kind, x0, x1, h]);
  if (kind === 'flatiron') {
    const hall = L.blds.find((b) => b.place === 'snack'); const brickC = '#a4553f', copper = '#5f8f7a';
    /* the flatiron is a wedge: a three-sided prism squeezed thin, its sharp end (with the round tower) pointing east at the street */
    const wedge = (y: number, ht: number, k: number, c: string) => <mesh position={[0, y, 0]} rotation={[0, PI / 2, 0]} scale={[0.5 * k, 1, k]}><cylinderGeometry args={[14, 14, ht, 3]} /><meshLambertMaterial color={c} emissive={c} emissiveIntensity={0.3} /></mesh>;
    return (
      <group name="street:landmark-flatiron">
        <group position={[x0 - 34, 0, -1]}>
          {wedge(8.5, 17, 1, brickC)}{[3.6, 7, 10.4, 13.8].map((y) => <group key={y}>{wedge(y, 0.3, 1.02, '#d8cdb8')}{wedge(y + 1.6, 1.3, 1.012, '#3a3340')}</group>)}
          {wedge(17.5, 1, 1.05, copper)}{wedge(18.8, 1.8, 0.86, copper)}
          <Cyl p={[12.6, 9.5, 0]} r={2.7} h={19} c={brickC} /><Cyl p={[12.6, 19.3, 0]} r={3} h={0.6} c="#d8cdb8" /><mesh position={[12.6, 22.4, 0]}><coneGeometry args={[3, 5.6, 12]} /><meshLambertMaterial color={copper} /></mesh>
        </group>
        {/* St. James Cathedral's spire, north of the street on King St */}
        <group position={[x0 + 34, 0, -56]}><Blks list={[[0, 16, 0, 7, 32, 7, '#c9a36b'], [0, 8, 14, 14, 16, 22, '#c9a36b']]} /><mesh position={[0, 46, 0]} rotation={[0, PI / 4, 0]}><coneGeometry args={[4.6, 28, 4]} /><meshLambertMaterial color={copper} /></mesh></group>
        {/* the market hall: the big arched window over the entrance, a flag on the gable */}
        {hall && (
          <group position={[hall.x, 0, hall.z + hall.face * (hall.d / 2 + 0.06)]} rotation={[0, hall.face < 0 ? PI : 0, 0]}>
            <mesh position={[0, 6.4, 0]}><circleGeometry args={[5.4, 20, 0, PI]} /><meshLambertMaterial color="#e8e2d5" /></mesh>
            <mesh position={[0, 6.4, 0.03]}><circleGeometry args={[4.7, 20, 0, PI]} /><meshLambertMaterial color="#2b303b" /></mesh>
            <Blks list={[[0, 8.7, 0.06, 0.3, 4.6, 0.06, '#e8e2d5'], [-2.4, 8.2, 0.06, 0.25, 3.6, 0.06, '#e8e2d5'], [2.4, 8.2, 0.06, 0.25, 3.6, 0.06, '#e8e2d5'], [0, hall.h + 5.6, -1, 0.14, 4, 0.14, '#e8eaec'], [0.9, hall.h + 7, -1, 1.7, 0.9, 0.05, '#d3222a']]} />
          </group>
        )}
      </group>
    );
  }
  if (kind === 'distillery') {
    const patios = L.blds.filter((b) => b.face !== 0 && /Patio|Taproom|Tacos|Oyster/.test(b.sign || ''));
    return (
      <group name="street:landmark-distillery">
        <DistilleryLocks />
        {/* the smokestack, behind the malt house at the Trinity St end (seen down the lane) */}
        <group position={[x0 - 24, 0, -9]}><Blks list={[[0, 5, 0, 6, 10, 6, '#8a4536']]} /><Cyl p={[0, 29, 0]} r={2.3} top={1.5} h={38} c="#a4553f" seg={10} /><Cyl p={[0, 48.4, 0]} r={1.75} h={0.9} c="#3c3f46" seg={10} /></group>
        {/* the red heart at the Cherry St end */}
        <group position={[x1 + 4.5, 0, 0]}>
          <Blks list={[[0, 0.4, 0, 1.6, 0.8, 3.4, '#8d9399']]} />
          <mesh position={[0, 2.5, 0]} rotation={[PI / 4, 0, 0]}><boxGeometry args={[0.7, 2.2, 2.2]} /><meshLambertMaterial color="#e53935" emissive="#b71c1c" emissiveIntensity={0.7} /></mesh>
          {[-0.78, 0.78].map((z) => <mesh key={z} position={[0, 3.28, z]} rotation={[0, 0, PI / 2]}><cylinderGeometry args={[1.1, 1.1, 0.7, 20]} /><meshLambertMaterial color="#e53935" emissive="#b71c1c" emissiveIntensity={0.7} /></mesh>)}
        </group>
        {lights.bulbs.length > 0 && <><Inst geo={M.box} mat={M.dark} items={lights.wires} /><Inst geo={M.sph} mat={bulbMat} items={lights.bulbs} /></>}
        {/* patio umbrellas and tables in front of the restaurants and the taproom */}
        {patios.flatMap((b, i) => [-2.4, 2.4].map((dx) => (
          <group key={i + ':' + dx} position={[b.x - b.w * 0.1 + dx * 0.8, 0, b.z + b.face * (b.d / 2 + 2.5)]}>
            <Cyl p={[0, 1.25, 0]} r={0.04} h={2.5} c="#5f6368" seg={6} /><Cyl p={[0, 0.72, 0]} r={0.5} h={0.06} c="#e9e4d6" />
            <mesh position={[0, 2.6, 0]}><coneGeometry args={[1.25, 0.55, 8]} /><meshLambertMaterial color={['#b23a3a', '#2f6f8f', '#3f7d55', '#c98a2b'][i % 4]} /></mesh>
          </group>
        )))}
      </group>
    );
  }
  if (kind === 'harbour') return (
    <group name="street:landmark-harbour">
      {/* a wave deck: a wooden deck that rolls up and down at the head of the slip */}
      {[0, 1, 2, 3, 4].map((i) => <mesh key={i} position={[-4, 0.55 + Math.sin(i * 1.3) * 0.3, h + 1.5 + i * 1.3]} rotation={[Math.cos(i * 1.3) * 0.22, 0, 0]}><boxGeometry args={[22, 0.25, 1.35]} /><meshLambertMaterial color="#b08a5a" /></mesh>)}
      {/* a tour boat */}
      <group position={[24, 0, h + 20]}><Blks list={[[0, 1.2, 0, 26, 2.4, 6, '#f7f9fa'], [0, 0.7, 0, 26.1, 0.6, 6.1, '#1565c0'], [-1, 3.5, 0, 18, 2.2, 5, '#f5f5f5'], [-1, 3.6, 0, 18.1, 0.9, 5.1, '#263238'], [-2, 5.7, 0, 14, 0.25, 5, '#d32f2f']]} /></group>
      {/* a tall ship: dark hull, three masts, furled cream sails */}
      <group position={[-40, 0, h + 22]}>
        <Blks list={[[0, 1.1, 0, 22, 2.2, 4.6, '#27384a'], [0, 2.1, 0, 22.1, 0.3, 4.7, '#f5f5f5'], [13, 2.6, 0, 6, 0.2, 0.2, '#6d4c41']]} />
        {[-6, 0, 6].map((x, i) => <group key={x}><Cyl p={[x, 11, 0]} r={0.2} h={20} c="#6d4c41" seg={6} /><Blks list={[[x + 2.2, 9 + i * 0.5, 0, 4.6, 9.5, 0.12, '#efe8d6']]} /></group>)}
      </group>
      {/* the island ferry, far out */}
      <group position={[76, 0, h + 78]}><Blks list={[[0, 2.2, 0, 24, 4.4, 9, '#f7f9fa'], [0, 5.4, 0, 18, 2, 7, '#f7f9fa'], [0, 7.6, 0, 2.4, 2.6, 2.4, '#263238']]} /></group>
      {/* the stadium dome, right beside the CN Tower */}
      {L.cnTower && <group position={[L.cnTower[0] - 62, 0, L.cnTower[1] + 6]}><Cyl p={[0, 8, 0]} r={45} h={16} c="#bfc5ca" seg={24} /><mesh position={[0, 16, 0]} scale={[44, 21, 44]} geometry={M.sph}><meshLambertMaterial color="#e9ecef" fog={false} /></mesh></group>}
    </group>
  );
  if (kind === 'freighter') return (
    <group name="street:landmark-freighter">
      {/* a lake freighter tied up at the dock wall: wheelhouse at the bow, hatches down the deck, cabins and the funnel at the stern */}
      <group position={[22, 0, h + 26]}>
        <Blks list={[[0, 4.4, 0, 112, 5.2, 14, '#3a4048'], [0, 1, 0, 112.2, 2, 14.2, '#8e2a22'], [46, 10, 0, 9, 6, 12, '#f4f4f1'], [46, 14.2, 0, 7, 2.6, 13.4, '#f4f4f1'], [-46, 11, 0, 15, 8, 12.6, '#f4f4f1'], [-46, 16.4, 0, 10, 3, 10, '#f4f4f1']]} />
        {Array.from({ length: 9 }, (_, i) => <mesh key={i} position={[-30 + i * 8.2, 7.4, 0]}><boxGeometry args={[6.6, 0.8, 10.5]} /><meshLambertMaterial color="#7d5a45" /></mesh>)}
        <Cyl p={[-49, 21, 0]} r={1.8} h={6.5} c="#c62828" /><Cyl p={[-49, 24.6, 0]} r={1.85} h={1} c="#22262b" />
      </group>
      {/* the far bank of the ship channel with the concrete grain silos */}
      <Blks list={[[0, 0.7, h + 92, 420, 1.4, 64, '#8f8a7e'], [-64, 37, h + 84, 46, 6, 9, '#c7c0b0'], [-88, 26, h + 84, 9, 52, 10, '#bdb6a6']]} />
      {Array.from({ length: 10 }, (_, i) => <Cyl key={i} p={[-82 + (i % 5) * 9.2, 18, h + 79.5 + Math.floor(i / 5) * 9.2]} r={4.6} h={34} c="#d6cfbf" seg={14} />)}
      {/* the Cherry St lift bridge at the east end: green steel towers, the counterweight overhead, truss sides along the deck */}
      <group position={[x1 + 16, 0, 0]}>
        <Blks list={[...[-1, 1].flatMap((s): Blk[] => [[-6, 13, s * (h + 1.6), 2.2, 26, 2.2, '#5c9a7c'], [6, 13, s * (h + 1.6), 2.2, 26, 2.2, '#5c9a7c'], [0, 25, s * (h + 1.6), 14.4, 2, 2.2, '#5c9a7c'], [14, 3.4, s * (h + 0.4), 30, 5, 0.6, '#5c9a7c']]), [-6, 25, 0, 2.2, 2, h * 2 + 5.4, '#5c9a7c'], [6, 25, 0, 2.2, 2, h * 2 + 5.4, '#5c9a7c'], [0, 20.5, 0, 9, 5, h * 2 + 1.6, '#a8a69f']]} />
      </group>
      {/* the Hearn generating station and its tall stack, off to the east */}
      <group position={[x1 + 170, 0, 86]}><Blks list={[[0, 16, 0, 90, 32, 40, '#9a7b63']]} /><Cyl p={[-30, 80, 10]} r={5.5} top={3.4} h={160} c="#c2bbae" seg={12} /></group>
    </group>
  );
  return null;
}

export default function StreetScene({ district }: { district: District }) {
  const L = useMemo(() => LAYOUTS[district](), [district]);
  const target = useRef<[number, number] | null>(null);
  useEffect(() => { target.current = null; }, [district]);
  const T = useMemo<Tex>(() => ({
    tan: winTex('#dcc097', '#3a3550'), glass: winTex('#7fbfdd', '#d8f0fb'), mkt: winTex('#c9c2b4', '#39404f'), lit: litTex(13),
    front: litMat(null, null, '#bcd7e6', 0.6, '#ffd9a0'), door: new THREE.MeshLambertMaterial({ color: '#3b2f2a' }), floor: new THREE.MeshLambertMaterial({ color: "#8f8894" }),
  }), []);
  const solids = useMemo(() => {
    const s: [number, number, number, number, number][] = L.blds.map((b) => [b.x - b.w / 2, b.x + b.w / 2, b.z - b.d / 2, b.z + b.d / 2, b.h]);
    if (L.board) s.push([L.board[0] - 1.6, L.board[0] + 1.6, L.board[1] - 0.3, L.board[1] + 0.3, 3]);
    return s;
  }, [L]);
  const deco = useMemo(() => {
    const rnd = seeded(decoSeed(district));
    const bulbs: Item[] = [], pools: Item[] = [], doorGlow: Item[] = [], sky: Bld[] = [];
    /* 老公寓外墙上的空调外机：位置在 layouts.ts 里算，广告横幅找位置的时候用同一份，好让开它们 */
    const ac: Item[] = acUnits(L, rnd);
    L.blds.forEach((b) => { if (b.face !== 0) doorGlow.push({ p: [b.x, 0.06, b.z + b.face * (b.d / 2 + 1.6)], s: [b.w * 0.8, 1, 3.4] }); });
    L.lamps.forEach(([x, z, r]) => { const oz = Math.cos(r) * 2.35; bulbs.push({ p: [x, 7.05, z + oz], s: 0.5 }); pools.push({ p: [x, 0.07, z + oz], s: [11, 1, 11] }); });
    // 远处的天际线（湖边那一侧不放楼）
    for (let x = -110; x <= 110; x += 24) {
      if (!L.sea && !L.open) sky.push({ x: x + rnd() * 6, z: -84 - rnd() * 24, w: 16, d: 16, h: 46 + rnd() * 70, tex: rnd() < 0.6 ? 'glass' : 'tan', face: 0 });
      if (!L.sea && !L.open) sky.push({ x: x + rnd() * 6, z: 52 + rnd() * 24, w: 16, d: 16, h: 40 + rnd() * 60, tex: rnd() < 0.6 ? 'glass' : 'tan', face: 0 });
    }
    // 车道线
    const lanes: Item[] = []; if (L.road) for (let x = L.bounds[0]; x <= L.bounds[1]; x += 7) lanes.push({ p: [x, 0.04, 0], s: [3.4, 0.02, 0.22] });
    return { ac, bulbs, pools, doorGlow, sky, lanes };
  }, [L, district]);
  const M = mats();
  const glow = useMemo(() => ({ door: glowMat('#ffc978', 0.2), bulb: glowMat('#ffe2a0', 1), pool: glowMat('#ffd98a', 0.24) }), []);
  const boardTex = useMemo(() => textTex('#f5f0e1', 'Now Hiring\nLabour · Clerk · Courier', '#c62828', 384, 256), []);
  const led = useMemo(() => textTex('#101426', L.led, '#ffd23f', 1024, 160), [L]), banner = useMemo(() => endBanner(L), [L]);
  const finchTex = useMemo(() => textTex('#d3222a', 'FINCH STATION', '#ffffff', 768, 96), []); /* the red band on Finch Station's front (landmark 'station') */
  const dogTex = useMemo(() => textTex('#2e7d32', 'Dog Park\nOff-Leash Area', '#ffffff', 256, 128), []);
  useEffect(() => () => { set({ near: null }); }, []);
  // 真实影子：人、树、车、摊位这些矮的东西投影；11 米以上的（楼）只受影不投影
  const rootRef = useRef<THREE.Group>(null!); useShadowFlags(rootRef, 11);
  return (
    <group ref={rootRef}>
      {/* 山顶的场景不要这块铺到天边的平地：平台以外是往下的山坡 */}
      {!(L.spot && SPOTS[L.spot].kind === 'hill') && <mesh rotation={[-PI / 2, 0, 0]}><planeGeometry args={[650, 650]} /><meshLambertMaterial color="#7f7b86" /></mesh>}
      <mesh name="street-pavement" rotation={[-PI / 2, 0, 0]} position={[0, 0.02, 0]} onClick={e => {
        if (district !== 'zhongying' || wasDrag() || get().panel) return;
        const {x, z} = e.point;
        target.current = streetSpawn([x, z], L.start, L.bounds, solids);
      }}><planeGeometry args={[L.len + 20, L.half * 2]} /><meshLambertMaterial color={L.paving} /></mesh>
      {/* Only the doors with a name tag can be entered (budget.ts): every other building is scenery, tapping it does nothing */}
      {L.blds.map((b, i) => <Building key={i} b={b} T={T} d={district} />)}
      {deco.sky.map((b, i) => <Building key={'s' + i} b={b} T={T} />)}
      <Inst geo={M.box} mat={M.ac} items={deco.ac} />
      <Inst geo={M.sph} mat={glow.bulb} items={deco.bulbs} />
      <Inst geo={M.disc} mat={glow.pool} items={deco.pools} />
      <Inst geo={M.flat} mat={glow.door} items={deco.doorGlow} />
      <Inst geo={M.box} mat={M.zebra} items={deco.lanes} />
      {district === 'zhongying' && <group name="Spadina outdoor intersections">
        {[-1,1].map(side => <group key={side}>
          <mesh position={[side*94,-.06,0]} rotation={[-PI/2,0,0]}><planeGeometry args={[42,19]}/><meshLambertMaterial color="#5c5d61"/></mesh>
          <mesh position={[side*79,-.04,0]} rotation={[-PI/2,0,0]}><planeGeometry args={[10,90]}/><meshLambertMaterial color="#68676a"/></mesh>
          {[-7,-5,-3,-1,1,3,5,7].map(z=><mesh key={z} position={[side*73,.018,z]} rotation={[-PI/2,0,0]}><planeGeometry args={[2.4,.66]}/><meshLambertMaterial color="#f0e9d5"/></mesh>)}
        </group>)}
      </group>}
      <StreetTO L={L} />
      <StreetDeco L={L} district={district} />{L.bays && <HqbStreet L={L} />}{/* 太古广场：临街一格格的档口、路中间编号的摊棚、拿着货的人、楼上的大屏（HqbStreet.tsx） */}
      {L.spot && <SpotScene id={L.spot} />}
      <RideBeacon />
      {/* 海：安大略湖。栏杆、对岸的山、远处的大桥 */}
      {L.sea && (
        <group>
          <mesh rotation={[-PI / 2, 0, 0]} position={[0, 0.01, -(L.half + 143)]}><planeGeometry args={[600, 286]} /><meshLambertMaterial color="#8fc46a" /></mesh>
          <mesh rotation={[-PI / 2, 0, 0]} position={[0, 0.03, L.half + 153]}><planeGeometry args={[900, 306]} /><meshLambertMaterial color="#3f9fd0" /></mesh>
          {!L.beach && <><B p={[0, 0.5, L.half + 0.3]} s={[L.len + 20, 1, 0.5]} m={M.concrete} /><B p={[0, 1.15, L.half + 0.3]} s={[L.len + 20, 0.12, 0.12]} m={M.grey} /></>}{/* a beach runs straight into the water: no sea wall */}
          {[-120, -40, 50, 130].map((x, i) => <mesh key={i} position={[x, 8 + i * 3, 250]} scale={[90, 26 + i * 6, 40]} geometry={M.sph}><meshLambertMaterial color="#4f7f5f" /></mesh>)}
          {/* 远处的亨伯湾拱桥：只有安大略湖和信贷港看得到（伍德拜恩沙滩、皮克灵、士嘉堡那边的海上没有这座桥）。在安大略湖它在西边，在信贷港它在东边 */}
          {district === 'shekou' && <FarBridge x={24} z={150} />}
        </group>
      )}
      {/* 立牌的场所（沙滩、观景点） */}
      {L.placeAt && Object.entries(L.placeAt).map(([id, at]) => (
        <group key={id} position={[at[0], 0, at[1]]}>
          <B p={[0, 1.1, 0]} s={[0.16, 2.2, 0.16]} m={M.grey} /><B p={[0, 2.3, 0]} s={[2.4, 0.9, 0.12]} m={M.metroBand} />
          <Label position={[0, 3.2, 0]} kind="tag" px={26} text={`${PLACES[id]?.icon} ${PLACES[id]?.name}`} />
        </group>
      ))}
      {/* 沙滩上的遮阳伞 */}
      {L.beach && ['#ef5350', '#42a5f5', '#ffee58', '#66bb6a', '#ab47bc', '#ff8a65', '#26c6da', '#ec407a'].map((c, i) => (
        <group key={c} position={[-56 + i * 16, 0, 3.5 + (i % 2) * 2.2]}>
          <B p={[0, 1.3, 0]} s={[0.1, 2.6, 0.1]} m={M.grey} /><mesh position={[0, 2.7, 0]}><coneGeometry args={[1.9, 0.9, 10]} /><meshLambertMaterial color={c} /></mesh>
        </group>
      ))}
      {/* Casa Loma (the castle on its rise), Pearson (control tower, airliner, parking garage) and Port Credit (lighthouse, marina, the old freighter): StreetWestMarks.tsx */}
      {L.landmark === 'casaloma' && <CasaLoma />}
      {L.landmark === 'plane' && <PearsonApron half={L.half} />}
      {L.landmark === 'lighthouse' && <PortCreditHarbour half={L.half} />}
      {/* Woodbine Beach (boardwalk, Leuty Lifeguard Station), Pickering Village (heritage church), Guild Park (stone columns and arches), Buffalo (outlet pylon, I-190 signs): StreetEast.tsx */}
      {L.landmark === 'leuty' && <LeutyBeach L={L} />}
      {L.landmark === 'pickering' && <PickeringChurch L={L} />}
      {L.landmark === 'guild' && <GuildGarden L={L} />}
      {L.landmark === 'outlets' && <OutletSigns L={L} />}
      {/* Unionville (streets/gankeng.ts): the white clapboard church with its steeple over the roofs of Main St, lawns all around, and Toogood Pond beyond the Carlton Rd end */}
      {L.landmark === 'steeple' && (() => {
        const [cx, cz] = L.landmarkAt || [L.bounds[1] + 26, 0], lam = (c: string) => <meshLambertMaterial color={c} />;
        return (
          <group name="street:steeple">
            <mesh rotation={[-PI / 2, 0, 0]} position={[0, 0.01, 0]}><planeGeometry args={[650, 650]} />{lam('#86b06c')}</mesh>
            <group position={[cx, 0, cz]} rotation={[0, -PI / 2, 0]}>{/* the church closes the view down the street: its door and tower face west, towards the walker */}
              {/* the nave with a dark pitched roof, pointed windows down the side */}
              <mesh position={[0, 4.5, -4]}><boxGeometry args={[9, 9, 16]} />{lam('#f4f1e8')}</mesh>
              <mesh position={[0, 10.6, -4]} rotation={[0, 0, PI / 4]}><boxGeometry args={[6.6, 6.6, 16.6]} />{lam('#4a4d55')}</mesh>
              {[-8, -4, 0].map((z) => <mesh key={z} position={[4.52, 4.6, z]}><boxGeometry args={[0.06, 3.4, 1.2]} />{lam('#3b5a7a')}</mesh>)}
              {/* the tower over the door, the belfry, the spire and its cross */}
              <mesh position={[0, 8, 5.5]}><boxGeometry args={[4.4, 16, 4.4]} />{lam('#f4f1e8')}</mesh>
              <mesh position={[0, 2, 7.72]}><boxGeometry args={[1.8, 3.2, 0.06]} />{lam('#6d4c41')}</mesh>
              <mesh position={[0, 13, 7.72]}><boxGeometry args={[1.4, 2.4, 0.06]} />{lam('#3c3f46')}</mesh>
              <mesh position={[0, 16.5, 5.5]}><boxGeometry args={[5, 1, 5]} />{lam('#e2ded2')}</mesh>
              <mesh position={[0, 23, 5.5]} rotation={[0, PI / 4, 0]}><coneGeometry args={[3.2, 12, 4]} />{lam('#4a4d55')}</mesh>
              <mesh position={[0, 30, 5.5]}><boxGeometry args={[0.18, 2.4, 0.18]} />{lam('#d9c27a')}</mesh>
              <mesh position={[0, 30.5, 5.5]}><boxGeometry args={[1.1, 0.18, 0.18]} />{lam('#d9c27a')}</mesh>
            </group>
            {/* Toogood Pond: water with a reedy bank, past the west end of the street */}
            <mesh position={[L.bounds[0] - 40, 0.02, -6]}><cylinderGeometry args={[27, 27, 0.02, 28]} />{lam('#6f9a58')}</mesh>
            <mesh position={[L.bounds[0] - 40, 0.04, -6]}><cylinderGeometry args={[24, 24, 0.02, 28]} />{lam('#4f93c4')}</mesh>
          </group>
        );
      })()}      {/* 自由村：一高一矮两栋楼，中间三道连廊连着（园区里最好认的那一对） */}
      {L.landmark === 'stack' && (() => {
        /* Liberty Village (streets/tech.ts): the old carpet-factory smokestack in yellow brick with its boiler house, and the fenced off-leash dog park in the gap in front of it */
        const [sx, sz] = L.landmarkAt || [L.bounds[0] + 44, -(L.half + 22)], pz = -(L.half + 6.6), lam = (c: string) => <meshLambertMaterial color={c} />;
        return (
          <group name="street:stack">
            <mesh position={[sx, 17, sz]}><cylinderGeometry args={[1.5, 2.3, 34, 12]} />{lam('#c9a36b')}</mesh>
            {[8, 20, 30].map((y) => <mesh key={y} position={[sx, y, sz]}><cylinderGeometry args={[2.4 - y * 0.0235, 2.42 - y * 0.0235, 0.5, 12]} />{lam('#6b5138')}</mesh>)}
            <mesh position={[sx, 34.3, sz]}><cylinderGeometry args={[1.75, 1.6, 0.9, 12]} />{lam('#5a4330')}</mesh>
            <mesh position={[sx + 6, 4, sz - 1]}><boxGeometry args={[9, 8, 8]} />{lam('#8a4536')}</mesh>
            <mesh position={[sx + 6, 8.3, sz - 1]}><boxGeometry args={[9.5, 0.6, 8.5]} />{lam('#e8e2d5')}</mesh>
            {/* the dog park: lawn, a black fence with a gate gap at the sidewalk, a bench, a sign, two dogs */}
            <mesh position={[sx, 0.06, pz]}><boxGeometry args={[13, 0.08, 12]} />{lam('#6fa55a')}</mesh>
            {[-4.05, 4.05].map((x) => <mesh key={x} position={[sx + x, 0.6, pz + 6]}><boxGeometry args={[4.9, 1.1, 0.08]} /><meshLambertMaterial color="#2f3238" transparent opacity={0.55} /></mesh>)}
            {[-6.5, 6.5].map((x) => <mesh key={x} position={[sx + x, 0.6, pz]}><boxGeometry args={[0.08, 1.1, 12]} /><meshLambertMaterial color="#2f3238" transparent opacity={0.55} /></mesh>)}
            <mesh position={[sx, 0.6, pz - 6]}><boxGeometry args={[13, 1.1, 0.08]} />{lam('#2f3238')}</mesh>
            {[-6.5, -1.6, 1.6, 6.5].map((x) => <mesh key={x} position={[sx + x, 0.7, pz + 6]}><boxGeometry args={[0.14, 1.4, 0.14]} />{lam('#1f2226')}</mesh>)}
            <mesh position={[sx - 4.2, 1.9, pz + 5.9]}><planeGeometry args={[2.4, 1.2]} /><meshBasicMaterial map={dogTex} /></mesh>
            <mesh position={[sx - 4.2, 1, pz + 5.86]}><boxGeometry args={[0.1, 2, 0.06]} />{lam('#1f2226')}</mesh>
            <mesh position={[sx + 4.6, 0.42, pz - 3.5]}><boxGeometry args={[1.8, 0.12, 0.5]} />{lam('#8d6e63')}</mesh>
            <mesh position={[sx + 4.6, 0.2, pz - 3.5]}><boxGeometry args={[1.5, 0.4, 0.1]} />{lam('#3a3d45')}</mesh>
            {([[-1.5, -1, '#8d5a2b'], [2.2, 1.6, '#f1ece0']] as [number, number, string][]).map(([x, z, c]) => (
              <group key={c} position={[sx + x, 0, pz + z]}>
                <mesh position={[0, 0.34, 0]}><boxGeometry args={[0.7, 0.3, 0.26]} />{lam(c)}</mesh><mesh position={[0.42, 0.52, 0]}><boxGeometry args={[0.26, 0.26, 0.24]} />{lam(c)}</mesh>
                {[-0.25, 0.25].map((lx) => <mesh key={lx} position={[lx, 0.12, 0]}><boxGeometry args={[0.08, 0.24, 0.22]} />{lam(c)}</mesh>)}
              </group>
            ))}
          </group>
        );
      })()}
      {/* 北约克：远处芬治总站的大拱顶（很多人来多伦多的第一站） */}
      {L.landmark === 'station' && (
        <group position={[L.bounds[1] + 19, 0, 0]} rotation={[0, -PI / 2, 0]} scale={[0.6, 1, 1]}>
          <mesh position={[0, 0, 0]} rotation={[0, 0, PI / 2]}><cylinderGeometry args={[17, 17, 96, 20, 1, true, 0, PI]} /><meshLambertMaterial color="#f1f4f6" side={2} /></mesh>
          <mesh position={[0, 4, 16]}><boxGeometry args={[96, 8, 0.6]} /><meshLambertMaterial color="#7fb3d5" /></mesh>
          {[-36, -12, 12, 36].map((x) => <B key={x} p={[x, 7.3, 17]} s={[1.2, 14.6, 1.2]} m={M.white} />)}
          <B p={[0, 16.6, 17.4]} s={[30, 4, 0.5]} m={M.red} />{/* above the street's own banner (10.3–13.7 m up) */}
          <mesh position={[0, 16.6, 17.67]}><planeGeometry args={[28, 3.4]} /><meshBasicMaterial map={finchTex} /></mesh>
        </group>
      )}
      {/* St. Lawrence Market, Distillery District, Harbourfront, Port Lands: their far landmarks (EastLandmarks, above) */}
      <EastLandmarks L={L} />
      {/* 市政厅的“双弧塔楼”屋顶 */}
      {L.landmark === 'oldcityhall' && (() => {
        /* Financial District (streets/cbd.ts): Old City Hall's sandstone clock tower with its copper roof, on the building signed "Old City Hall";
           and City Hall's two curved towers with the saucer-shaped council chamber, behind / on the podium that holds the service counter */
        const o = L.blds.find((b) => b.sign === 'Old City Hall'), c = L.blds.find((b) => b.place === 'civic'), lam = (col: string) => <meshLambertMaterial color={col} />;
        const stone = '#b9976b', copper = '#5f9482', conc = '#d8d4ca';
        return (
          <group name="street:oldcityhall">
            {o && (
              <group position={[o.x, 0, o.z + o.d / 2 - 3.4]}>
                <mesh position={[0, 21, 0]}><boxGeometry args={[6, 42, 6]} />{lam(stone)}</mesh>
                {[26, 37.5].map((y) => <mesh key={y} position={[0, y, 0]}><boxGeometry args={[6.7, 0.8, 6.7]} />{lam('#8f734e')}</mesh>)}
                {/* the clock: a pale face on three sides, two dark hands */}
                {([[0, 3.06, 0], [3.06, 0, PI / 2], [-3.06, 0, -PI / 2]] as [number, number, number][]).map(([x, z, r]) => (
                  <group key={r} position={[x, 32, z]} rotation={[0, r, 0]}>
                    <mesh><circleGeometry args={[2.2, 24]} /><meshBasicMaterial color="#f4efe2" /></mesh>
                    <mesh position={[0, 0.7, 0.03]}><planeGeometry args={[0.18, 1.6]} /><meshBasicMaterial color="#22242a" /></mesh>
                    <mesh position={[0.5, 0, 0.03]}><planeGeometry args={[1.1, 0.2]} /><meshBasicMaterial color="#22242a" /></mesh>
                  </group>
                ))}
                {[[-2.7, -2.7], [2.7, -2.7], [-2.7, 2.7], [2.7, 2.7]].map(([x, z]) => <mesh key={x + ':' + z} position={[x, 43.6, z]}><coneGeometry args={[0.8, 3.4, 4]} />{lam(copper)}</mesh>)}
                <mesh position={[0, 47.5, 0]} rotation={[0, PI / 4, 0]}><coneGeometry args={[4.4, 11, 4]} />{lam(copper)}</mesh>
                {/* steep pavilion roofs over the two ends of the building */}
                {[-1, 1].map((s) => <mesh key={s} position={[s * (o.w / 2 - 4.2), o.h + 4.4, -(o.d / 2 - 3.4)]} rotation={[0, PI / 4, 0]}><coneGeometry args={[5.2, 5, 4]} />{lam('#56606a')}</mesh>)}
              </group>
            )}
            {c && (
              <group position={[c.x, 0, c.z]}>
                {([[60, 0.75], [48, 3.89]] as [number, number][]).map(([h, a]) => (
                  <group key={h} position={[0, h / 2, -(c.d / 2 + 13)]}>
                    <mesh><cylinderGeometry args={[15, 15, h, 20, 1, true, a, 1.64]} />{lam(conc)}</mesh>
                    <mesh><cylinderGeometry args={[15, 15, h, 20, 1, true, a, 1.64]} /><meshLambertMaterial color="#7fa6bf" side={THREE.BackSide} /></mesh>
                  </group>
                ))}
                <mesh position={[0, c.h + 2, 0]}><cylinderGeometry args={[7.5, 4.6, 4, 20]} />{lam(conc)}</mesh>
                <mesh position={[0, c.h + 4, 0]} scale={[1, 0.28, 1]}><sphereGeometry args={[7.3, 18, 10]} />{lam('#eceae3')}</mesh>
              </group>
            )}
          </group>
        );
      })()}
      {/* 招聘广告栏 */}
      {L.board && <group position={[L.board[0], 0, L.board[1]]}>
        <B p={[-1.3, 1.2, 0]} s={[0.14, 2.4, 0.14]} m={M.grey} /><B p={[1.3, 1.2, 0]} s={[0.14, 2.4, 0.14]} m={M.grey} />
        <mesh position={[0, 1.9, -0.08]} rotation={[0, PI, 0]}><planeGeometry args={[3, 2]} /><meshBasicMaterial map={boardTex} /></mesh>
        <B p={[0, 1.9, 0]} s={[3.1, 2.1, 0.1]} m={M.grey} />
        <Label position={[0, 3.6, 0]} kind="tag" px={26} text={`${PLACES.jobs.icon} ${PLACES.jobs.name}`} />
      </group>}
      {/* 街口头顶的广告横幅（有投放才挂） */}
      <StreetPromo district={district} L={L} />
      {/* 街口的大屏 */}
      {/* It hangs on the wall of the block that closes the east end. Streets that end in open view (Casa Loma, Pearson, the lakefront…) have no such wall, so no banner: it used to float in mid-air there */}
      {!L.spot && banner && <mesh position={[banner.x, banner.y, 0]} rotation={[0, -PI / 2, 0]}><planeGeometry args={[L.half * 2 + 6, 3.4]} /><meshBasicMaterial map={led} /></mesh>}
      <Suspense fallback={null}>
        {L.lamps.map(([x, z, r], i) => <GLB key={'l' + i} url="/models/lamp.glb" position={[x, 0, z]} rotation={[0, r, 0]} scale={1.3} />)}
        {/* 这条街上的街坊：沿街错开站在路边 */}
        {Object.entries(NEIGHBORS).filter(([, n]) => n.where === district).map(([id], k) => <NeighborNpc key={id} id={id} x={L.bounds[0] + (L.bounds[1] - L.bounds[0]) * (0.3 + k * 0.28)} z={(k % 2 ? 1 : -1) * (L.half - 1.6)} />)}
        {/* 省电模式：站着的路人只留一半（带骨骼的人物是最费的东西） */}
        {L.people.map(([x, z, r], i) => (!isLite() || i % 2 === 0) && <Npc key={'p' + i} i={i} x={x} z={z} r={r} lines={streetLines(district)} />)}
        {L.stalls.map(([x, z, r], i) => <GLB key={'t' + i} url="/models/stall.glb" position={[x, 0, z]} rotation={[0, r, 0]} scale={1.9} />)}
        {L.trees.map(([x, z, sc], i) => <GLB key={'r' + i} url="/models/tree.glb" position={[x, 0, z]} scale={sc} />)}
        {/* 路边停的车：隔一辆是一台蓝色的士，车顶有灯 */}
        {L.road && [-48, -22, 6, 34, 58].map((x, i) => { const z = (i % 2 ? -1 : 1) * (L.half - 2.3), taxi = i % 2 === 1; return (
          <group key={'car' + i}>
            <GLB url="/models/car.glb" position={[x, 0, z]} rotation={[0, i % 2 ? -PI / 2 : PI / 2, 0]} scale={1.25} tint={taxi ? TAXI_TINT : undefined} />
            {taxi && <mesh position={[x, 1.42, z]}><boxGeometry args={[0.5, 0.16, 0.22]} /><meshBasicMaterial color="#ffe14d" /></mesh>}
          </group>
        ); })}
        <Walkers L={L} />
        {/* 街上的居民：按各自的作息来来去去，点一下能聊天（residents.ts） */}
        <Residents place={district} L={L} />
        <Others />
        <Player L={L} solids={solids} scene={'street:' + district} target={target} />
      </Suspense>
      {L.scooters.map(([x, z, r, c], i) => <group key={'sc' + i} position={[x, 0, z]} rotation={[0, r, 0]}><Scooter color={c} rider={false} scale={0.8} /></group>)}
    </group>
  );
}

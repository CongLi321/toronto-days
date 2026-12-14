'use client';
import { messageResident } from './phone/navigation';
import { lakeshoreRoad } from './rooms/donegalPub';
import { CanadianFlagpole } from './NationalFlag';
import { ISLAND_FLAG_BASE } from './rooms/sixtyRooms';
// 楼里面：地图上的小楼、街上的店和楼、能进去的场所（健身房、网吧、银行……）、大地图上的写字楼，点进去看到的那间屋子。
// 像打开一个玩具屋的正面：一间屋、里面的摆设、这会儿在屋里的人（谁在见 households.ts）。点一个人就和他聊。
// 屋里摆什么不在这里定：venues.ts 定“这是哪一种屋子”，venueRooms.ts 出每一种屋子的摆设，这里只管照着画。
// 2026-11-28: you walk around inside (RoomSpots.tsx) and the camera is a close third-person orbit around you (RoomCam.tsx); the room's look (textures, light, shadows) is RoomShell.tsx + roomLook.ts. The place card starts collapsed (venueSheet.ts); when it is open it docks on the right and the picture shifts left.
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
/** Stand-in plan for the hooks before a room is known (they must run in the same order every render) */
const EMPTY_PLAN: RoomPlan = { kind: 'shop', v: '', w: 1, d: 1, h: 1, wall: '#ffffff', floor: '#ffffff', door: 0, items: [], stand: [], extras: [], light: { amb: 1, point: 1, tint: '#ffffff' }, movers: [], walls: 'none' };
import { useFrame } from '@react-three/fiber';
import RoomCam, { camNow } from './RoomCam'; import RoomShell from './RoomShell'; import { castsShadow, lookOf } from './roomLook'; import { segHitsBox } from './camRig'; import { useShadowFlags } from './shadows'; import { wasDrag } from './camInput'; import { useVenueOpen } from './venueSheet';
import * as THREE from 'three';
import Person from './Person';
import { hashKey, peopleFor, type Inside } from './households';
import { useInside } from './inside';
import { indoorSpotPlace } from './placeInside';
import { isLite } from './lite';
import OnlineDot from './OnlineDot';
import { RESIDENT_COUNT, STAFF_BASE, cityHour, cityWeekend, people } from './residents';
import { useResidentChat } from './residentChat';
import { hasApronWindows } from './pearsonApron';
import { Suspense } from 'react';
import GalleryHang from './GalleryHang';
import RoomExtras, { playersShown } from './RoomExtras'; import RoomBeyond from './RoomBeyond'; import { districtOfRoom, settingOf } from './rooms/settings'; import SceneBoards from './SceneBoards'; import { boardSpace, sceneBoards } from './billboards'; import { GAP, boxOf as spaceOf, clearOf, hits } from './rooms/around';
import { RESIDENTS_SHOWN } from './StreetResidents';
import { setAmb } from './sfx';
import { get, useGame } from './store'; import { isWorkRoom, seatPlan } from './workPost';
import { roomPlan, boxOf, type Part, type RoomPlan, type Stand } from './venueRooms'; import { dressOf, openFloor } from './roomDress'; import RoomPlate, { VenueSign, PLATE_TOP } from './RoomPlate';
import { ROOM_REFS, busy, soundOf } from './venues';
import { shutNow } from './roomDo'; import { SHUT_MAX, guardStand } from './shutRoom';
import { aisleWalk } from './roomUse';
import { clearOfPeople } from './roomWay';

const shownOnStreet = () => (isLite() ? Math.ceil(RESIDENTS_SHOWN / 2) : RESIDENTS_SHOWN);
/** 这间屋子的摆设：原来的屋子加上这栋楼自己的装扮（左右对调、两件摆设、地垫、色调，见 roomDress.ts），同一栋楼每次进去都一样，格局相同的两栋楼不一样 */
const hasVenueGrounds = (v: {kind: string; v?: string}) => (v.kind === 'arena' && (v.v === 'nathan' || v.v === 'ballpark' || v.v === 'raptors' || v.v === 'cedarfarm')) || (v.kind === 'pier' && (v.v === 'beach' || v.v === 'niagara' || v.v === 'pinelake' || v.v === 'lookout'));
export function planOf(v: Inside): RoomPlan {
  const fixedInterior = v.place === 'sp_baoan' || v.place === 'sp_velodrome' || v.place === 'sp_motormuseum' || v.place === 'sp_casino' || v.place === 'bar' || v.place === 'sp_rebel' || v.place === 'sp_ballroom' || v.place === 'sp_comedy';
  return fixedInterior || hasVenueGrounds(v) ? roomPlan(v, 0) : openFloor(dressOf(v));
}
/** 把人安排到屋里的位置上：上班的先占留给他们的位置（柜台后面、前台），其余的人站客人的位置；位置不够的就不进来了 */
export function seatPeople(plan: RoomPlan, who: number[]): { i: number; s: Stand }[] {
  const staff = plan.stand.filter((s) => s.staff), guest = plan.stand.filter((s) => !s.staff), out: { i: number; s: Stand }[] = [];
  for (const i of who) { const s = (i >= STAFF_BASE ? staff.shift() : undefined) || guest.shift(); if (s) out.push({ i, s }); }
  return out;
}
/* 开发时在浏览器控制台里可用 __rooms（正式构建不暴露）：refs 是全部屋子的单子；fill 设成 true，屋里每个位置都站上人——tools/headless/venue-shot.mjs 用它一间间拍 */
const DEV: { refs: unknown; fill: boolean } | null = typeof window !== 'undefined' && process.env.NODE_ENV !== 'production' ? ((window as unknown as { __rooms?: { refs: unknown; fill: boolean } }).__rooms ??= { refs: ROOM_REFS, fill: false }) : null;
/**
 * 这间屋这会儿关着门没有：场所有营业时间、现在不在营业时间里（roomDo.ts 的 shutNow，和场所那张卡上的「没开门」是同一句）。
 * 关着门的屋里只留一位值班的、不画背景人（shutRoom.ts）。开发时屋里站满人拍照（__rooms.fill）的时候不算关门
 */
export const roomShut = (v: Inside): boolean => !DEV?.fill && !!v.place && shutNow(v.place);
/** 这间屋里这会儿有谁、各在哪 */
export function placedInside(v: Inside, ms: number) {
  /* 地标本身就是一栋楼的（健身房、网吧……）：外面的广场不画了，来这儿的街坊全在屋里；别的地方，街上画出来的那几位不算进屋 */
  const [tag, d, pl] = v.id.split(':'), plan = planOf(v), shut = roomShut(v), who = peopleFor(v, ms, tag === 'p' && indoorSpotPlace(d) === pl ? 0 : shownOnStreet(), shut);
  if (DEV?.fill) for (let i = 0; who.length < plan.stand.length + 2 && i < 40; i++) if (!who.includes(i)) who.push(i);
  const sp = seatPlan(v, plan, get()); /* 上班的时候玩家占着自己的位置：原来站那儿的人让到别处 */
  if (shut) { const s = guardStand(sp.stand); return s ? who.slice(0, SHUT_MAX).map((i) => ({ i, s })) : []; } /* 关着门：值班的那一位站一个平常的位置，不拿讲解员的话筒、不坐评委席 */
  return seatPeople(sp, who);
}
/** 这间屋里这会儿有谁（人的编号） */
export const peopleInside = (v: Inside, ms: number): number[] => placedInside(v, ms).map((x) => x.i);
/**
 * 屋里的背景人：这个钟点来了哪几位、各是什么长相。来多少看这种地方这个钟点有多热闹（venues.ts 的 busy），
 * 谁来按屋子的名字和钟点定——同一间屋子两个钟头换一拨，不会一眨眼换一批人。max：最多画几位（省电模式少画）
 */
export function extrasNow(plan: RoomPlan, key: string, ms: number, max: number): { s: Stand; look: number }[] {
  const f = DEV?.fill ? 1 : busy(plan.kind, cityHour(ms), cityWeekend(ms)), slot = Math.floor(ms / 7200000), all = people(), out: { s: Stand; look: number }[] = [];
  plan.extras.forEach((s, k) => { if (out.length < max && hashKey(`${key}:${k}:${slot}`) % 1000 < f * 1000) out.push({ s, look: all[hashKey(`${key}:look:${k}:${slot}`) % RESIDENT_COUNT].look }); });
  return out;
}
/** 这间屋这会儿画哪些背景人：关着门的时候一个不画（半夜的音乐厅里没有乐团和观众），开着门见 extrasNow */
export const extrasInside = (v: Inside, plan: RoomPlan, ms: number, max: number): { s: Stand; look: number }[] => (roomShut(v) ? [] : extrasNow(plan, v.id, ms, max));

/** 工服：把这个人的上衣换成这个地方的颜色（厂里一色的蓝、医院的白、工地的橙……），别的不变。wear 是 Person.tsx 上衣色表里的第几个 */
export const wearing = (look: number, wear?: number): number => (wear === undefined ? look : look + ((wear % 10) - (Math.floor(look / 10) % 10)) * 10);

// ── 戴在头上、拿在手里的小东西：挂在骨头上，人怎么动它都跟着 ──
/* 所有小东西共用这三个形状和一份按颜色分的材质（标了 keep：换场景不释放） */
const UNIT = { box: new THREE.BoxGeometry(1, 1, 1), cyl: new THREE.CylinderGeometry(1, 1, 1, 14), sph: new THREE.SphereGeometry(1, 12, 8) };
const SOLID = new Map<string, THREE.Material>();
const solid = (c: string, glow = false): THREE.Material => {
  const key = c + (glow ? '*' : ''); let m = SOLID.get(key);
  if (!m) { m = glow ? new THREE.MeshBasicMaterial({ color: c }) : new THREE.MeshLambertMaterial({ color: c }); m.userData.keep = true; SOLID.set(key, m); }
  return m;
};
/** 一小块：形状、位置（米，相对那根骨头：x 右、y 上、z 前）、大小、颜色 */
type Bit = ['box' | 'cyl' | 'sph', number, number, number, number, number, number, string];
/** 帽子。原点在头的关节（大约下巴的高度） */
const HATS: Record<string, (c: string) => Bit[]> = {
  helmet: (c) => [['sph', 0, 0.2, 0.01, 0.15, 0.115, 0.16, c], ['cyl', 0, 0.165, 0.02, 0.18, 0.018, 0.19, c]],
  cap: (c) => [['cyl', 0, 0.215, 0, 0.135, 0.075, 0.145, c], ['box', 0, 0.19, 0.17, 0.2, 0.018, 0.13, c]],
  chef: () => [['cyl', 0, 0.3, 0, 0.115, 0.2, 0.115, '#ffffff'], ['sph', 0, 0.41, 0, 0.15, 0.07, 0.15, '#ffffff']],
  nurse: () => [['box', 0, 0.3, -0.03, 0.2, 0.07, 0.09, '#ffffff']],
};
/** 手里拿的。手的骨头：y 朝指尖（胳膊垂着的时候朝下），x 朝身后。box（抱着的箱子）挂在胸口那根骨头上 */
const HOLDS: Record<string, { bones: string[]; bits: Bit[] }> = {
  dumbbell: { bones: ['MiddleHandL', 'MiddleHandR'], bits: [['box', 0, 0.06, 0, 0.26, 0.035, 0.035, '#8a9099'], ['box', -0.11, 0.06, 0, 0.05, 0.12, 0.12, '#15171c'], ['box', 0.11, 0.06, 0, 0.05, 0.12, 0.12, '#15171c']] },
  mic: { bones: ['MiddleHandR'], bits: [['box', -0.05, 0.05, 0, 0.16, 0.03, 0.03, '#15171c'], ['sph', -0.15, 0.05, 0, 0.035, 0.035, 0.035, '#cfd3d8']] },
  bag: { bones: ['MiddleHandL'], bits: [['box', 0, 0.24, 0, 0.1, 0.26, 0.28, '#e53935'], ['box', 0, 0.08, 0, 0.02, 0.1, 0.16, '#f4f4f1']] },
  basket: { bones: ['MiddleHandL'], bits: [['box', 0, 0.22, 0, 0.2, 0.18, 0.32, '#43a047'], ['box', 0, 0.09, 0, 0.02, 0.1, 0.2, '#2e7d32']] },
  racket: { bones: ['MiddleHandR'], bits: [['box', 0, 0.2, 0, 0.022, 0.36, 0.022, '#22252b'], ['sph', 0, 0.5, 0, 0.012, 0.15, 0.11, '#ffd23f']] },
  wrench: { bones: ['MiddleHandR'], bits: [['box', 0, 0.14, 0, 0.03, 0.3, 0.03, '#8a9099'], ['box', 0, 0.3, 0, 0.03, 0.06, 0.09, '#8a9099']] },
  phone: { bones: ['MiddleHandR'], bits: [['box', 0, 0.07, 0, 0.012, 0.14, 0.075, '#15171c']] },
  cup: { bones: ['MiddleHandR'], bits: [['cyl', 0, 0.05, 0, 0.04, 0.12, 0.04, '#fff3e0']] },
  box: { bones: ['Torso'], bits: [['box', 0, 0.0, 0.3, 0.42, 0.3, 0.32, '#c9a36b'], ['box', 0, 0.152, 0.3, 0.06, 0.004, 0.33, '#8d6e63']] },
};
function Gear({ s, children }: { s: Stand; children: ReactNode }) {
  const g = useRef<THREE.Group>(null!);
  useEffect(() => {
    const root = g.current; if (!root || (!s.hat && !s.hold)) return;
    const hung: { bone: THREE.Object3D; node: THREE.Group }[] = [], v = new THREE.Vector3();
    const hang = (name: string, bits: Bit[]) => {
      let bone: THREE.Object3D | null = null; root.traverse((n) => { if (!bone && (n as THREE.Bone).isBone && n.name === name) bone = n; });
      if (!bone) return; const b = bone as THREE.Object3D; b.updateWorldMatrix(true, false);
      const node = new THREE.Group(); node.name = 'gear'; node.scale.setScalar(1 / (b.getWorldScale(v).x || 1)); /* 骨头自己放大了几十倍：缩回来，下面的尺寸就都是米 */
      for (const [geo, x, y, z, sx, sy, sz, c] of bits) { const m = new THREE.Mesh(UNIT[geo], solid(c)); m.position.set(x, y, z); m.scale.set(sx, sy, sz); m.frustumCulled = false; node.add(m); }
      b.add(node); hung.push({ bone: b, node });
    };
    if (s.hat) { const [kind, c] = s.hat.split(':'); hang('Head', (HATS[kind] || HATS.cap)(c || '#1e88e5')); }
    const h = s.hold ? HOLDS[s.hold] : null; if (h) for (const b of h.bones) hang(b, h.bits);
    return () => { for (const { bone, node } of hung) bone.remove(node); };
  }, [s]);
  return <group ref={g}>{children}{s.hold === 'box' && <BoxArms root={g} />}</group>;
}
/**
 * 抱着箱子的人：箱子挂在胸口那根骨头上，动画里两只胳膊却是垂着的，看着像箱子贴在胸前飘着。
 * 动画每帧把胳膊放下来以后（Person 在它前面，那一帧的动画先算完），这里把两只小臂转到朝前平伸，手正好落在箱子两边，才是“抱着”。
 */
function BoxArms({ root }: { root: React.RefObject<THREE.Group | null> }) {
  const arms = useRef<[THREE.Object3D, THREE.Object3D][] | null>(null);
  const t = useMemo(() => ({ e: new THREE.Vector3(), h: new THREE.Vector3(), f: new THREE.Vector3(), q: new THREE.Quaternion(), p: new THREE.Quaternion(), d: new THREE.Quaternion() }), []);
  useFrame(() => {
    const r = root.current; if (!r) return;
    if (!arms.current) { const by: Record<string, THREE.Object3D> = {}; r.traverse((n) => { if ((n as THREE.Bone).isBone) by[n.name] = n; }); if (!by.LowerArmL || !by.MiddleHandL || !by.LowerArmR || !by.MiddleHandR) return; arms.current = [[by.LowerArmL, by.MiddleHandL], [by.LowerArmR, by.MiddleHandR]]; }
    r.getWorldQuaternion(t.q); t.f.set(0, 0, 1).applyQuaternion(t.q); /* 人模型朝 +z：这就是“朝前” */
    for (const [fore, hand] of arms.current) {
      fore.updateWorldMatrix(true, true); fore.getWorldPosition(t.e); hand.getWorldPosition(t.h);
      t.d.setFromUnitVectors(t.h.sub(t.e).normalize(), t.f); if (!fore.parent) continue; fore.parent.getWorldQuaternion(t.p);
      fore.quaternion.premultiply(t.q.copy(t.p).invert().multiply(t.d).multiply(t.p)); /* 世界里的这一下转动换算到骨头自己的坐标里：先转回父骨头的朝向，转，再转回去 */
    }
  });
  return null;
}

/** 举铁的人：身子一蹲一起，肩上（或者手里）的杠铃跟着动。蹲下去的时候腿沉到地板下面去——从上往下看正好像是蹲着 */
function Lift({ s, children }: { s: Stand; children: ReactNode }) {
  const g = useRef<THREE.Group>(null!), bar = s.bar ?? 1.42, deep = bar > 1.2 ? 0.3 : 0.34, phase = (s.x * 1.7 + s.z * 2.3) % 6.28;
  useFrame((st) => { if (g.current) g.current.position.y = -deep * (0.5 - 0.5 * Math.cos(st.clock.elapsedTime * 2.1 + phase)); });
  return (
    <group ref={g}>
      {children}
      <group position={[0, bar, bar > 1.2 ? -0.1 : 0.22]}>
        <mesh dispose={null} geometry={UNIT.box} material={solid('#cfd3d8')} scale={[1.7, 0.045, 0.045]} />
        {[-1, 1].map((k) => <group key={k} position={[k * 0.72, 0, 0]}><mesh dispose={null} geometry={UNIT.box} material={solid('#15171c')} scale={[0.06, 0.44, 0.44]} /><mesh dispose={null} geometry={UNIT.box} material={solid('#c62828')} position={[k * 0.07, 0, 0]} scale={[0.05, 0.32, 0.32]} /></group>)}
      </group>
    </group>
  );
}
/** 一个人的身子：平常就是那个小人（穿着这个地方的工服、戴着帽子、拿着东西）；举铁的时候外面包一层（上下动、带杠铃）；moving 是正沿着自己那条线走 */
export function Body({ s, look, idle, moving }: { s: Stand; look: number; idle: 'Idle' | 'Clapping'; moving?: boolean }) {
  const l = wearing(look, s.wear), anim = moving ? 'Walk' : s.a === 'Squat' ? 'Idle' : s.a || idle;
  const person = <Gear s={s}><Person look={l} anim={anim} scale={0.4} /></Gear>;
  return s.a === 'Squat' ? <Lift s={s}>{person}</Lift> : person;
}
/** A cheer or jump has pauses between bursts, while seats, exercise equipment and player actions keep their own poses. */
function RoomPerson({ s, look, moving, chatting = false }: { s: Stand; look: number; moving: boolean; chatting?: boolean }) {
  if (s.a === 'Clapping' || s.a === 'Jump') return <Gesture s={s} look={look} moving={moving} paused={chatting} />;
  return <Body s={s} look={look} idle="Idle" moving={moving} />;
}
function Gesture({ s, look, moving, paused }: { s: Stand; look: number; moving: boolean; paused: boolean }) {
  const [active, setActive] = useState(false);
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    const seed = Math.abs(s.x * 2.1 + s.z + look % 19);
    const rest = () => { setActive(false); timer = setTimeout(play, 5200 + (seed % 5) * 900); };
    const play = () => { setActive(true); timer = setTimeout(rest, s.a === 'Jump' ? 900 : 2100); };
    timer = setTimeout(play, 350 + (seed % 8) * 750);
    return () => clearTimeout(timer);
  }, [s.x, s.z, s.a, look]);
  const resting = useMemo(() => ({ ...s, a: undefined }), [s]);
  return <Body s={active && !paused ? s : resting} look={look} idle="Idle" moving={moving} />;
}
/**
 * 沿着一条线来回走的人（巡线的线长、理货的、逛的）：走到头站一会儿，再走回来。
 * 把位置写到 g 上、朝向写到 turn 上；返回这会儿是不是在走——身子用它换“走 / 站”的动作。没有路线的人原地不动。
 */
function useRoam(s: Stand, g: React.RefObject<THREE.Group | null>, turn: React.RefObject<THREE.Group | null>, paused = false): boolean {
  const [moving, setMoving] = useState(false), was = useRef(false);
  const x2 = s.walk?.[0], z2 = s.walk?.[1];
  const route = useMemo(() => {
    if (x2 === undefined || z2 === undefined) return null;
    const dx = x2 - s.x, dz = z2 - s.z, len = Math.hypot(dx, dz);
    if (!len) return null;
    const seed = Math.abs(s.x * 7.3 + s.z * 3.9);
    return { dx: dx / len, dz: dz / len, len, distance: 0, direction: 1, wait: seed % 0.65, blocked: 0, visits: 0, speed: 0.72 + seed % 0.25 };
  }, [s.x, s.z, x2, z2]);
  useFrame((_, delta) => {
    const actor = g.current, body = turn.current, dt = Math.min(delta, 0.15);
    let mv = false;
    if (route && actor && body && !paused) {
      if (route.wait > 0) {
        route.wait -= dt;
        const face = route.distance === route.len ? s.walk?.[2] : route.distance === 0 ? s.ry : undefined;
        if (face !== undefined) {
          const diff = face - body.rotation.y;
          body.rotation.y += Math.atan2(Math.sin(diff), Math.cos(diff)) * Math.min(1, dt * 6);
        }
      }
      else {
        const next = THREE.MathUtils.clamp(route.distance + dt * route.speed * route.direction, 0, route.len);
        const x = s.x + route.dx * next, z = s.z + route.dz * next;
        if (clearOfPeople(actor.parent?.children || [], actor, x, z)) {
          mv = Math.abs(next - route.distance) > 0.00001;
          route.distance = next; route.blocked = 0;
          actor.position.x = x; actor.position.z = z;
          const face = Math.atan2(route.direction * route.dx, route.direction * route.dz), diff = face - body.rotation.y;
          body.rotation.y += Math.atan2(Math.sin(diff), Math.cos(diff)) * Math.min(1, dt * 9);
          if (next === 0 || next === route.len) {
            route.direction *= -1;
            route.wait = 1.4 + ((++route.visits * 1.73 + route.len) % 2.8);
          }
        } else if ((route.blocked += dt) >= 1.2) {
          route.direction *= -1; route.blocked = 0; route.wait = 0.4;
        }
      }
    }
    if (mv !== was.current) { was.current = mv; setMoving(mv); }
  });
  return moving;
}

function Who({ i, s, v, shut = false }: { i: number; s: Stand; v: Inside; shut?: boolean }) {
  const p = people()[i], chatting = useResidentChat((st) => st.open === i);
  const g = useRef<THREE.Group>(null), turn = useRef<THREE.Group>(null), moving = useRoam(s, g, turn, chatting);
  const open = () => messageResident(i);
  const over = () => { document.body.style.cursor = 'pointer'; }, out = () => { document.body.style.cursor = ''; };
  useEffect(() => out, []);
  if (!p) return null;
  const sit = s.a === 'Sitting', top = sit ? 1.75 : 2.2;
  return (
    <group ref={g} position={[s.x, s.y || 0, s.z]} name={'in:' + i}>
      <group ref={turn} rotation={[0, s.ry ?? Math.atan2(-s.x * 0.12, 1), 0]}><RoomPerson s={s} look={p.look} moving={moving} chatting={chatting} /></group>
      <mesh position={[0, top / 2, 0]} onClick={(e) => { e.stopPropagation(); if (!wasDrag()) open(); }} onPointerOver={over} onPointerOut={out}>
        <cylinderGeometry args={[0.55, 0.55, top, 8]} /><meshBasicMaterial transparent opacity={0} depthWrite={false} />
      </mesh>
      {i < RESIDENT_COUNT && <OnlineDot ai position={[0, top, 0]} onClick={open} />}
    </group>
  );
}

/** 一个背景人：不挂名字、点不了，只是在那儿干这个地方该干的事 */
function Extra({ s, look }: { s: Stand; look: number }) {
  const g = useRef<THREE.Group>(null), turn = useRef<THREE.Group>(null), moving = useRoam(s, g, turn);
  return <group ref={g} position={[s.x, s.y || 0, s.z]} name="extra"><group ref={turn} rotation={[0, s.ry ?? Math.atan2(-s.x * 0.12, 1), 0]}><RoomPerson s={s} look={look} moving={moving} /></group></group>;
}

/** 屋里会动的东西（流水线上的货、进站的列车、吊扇、转灯）：一样一个小组，各走各的线。数量很少，不用实例化 */
function Movers({ plan }: { plan: RoomPlan }) {
  const made = useMemo(() => plan.movers.flatMap((m) => Array.from({ length: m.n || 1 }, (_, k) => {
    const grp = new THREE.Group(); grp.name = 'mover';
    for (const p of m.parts) { const mesh = new THREE.Mesh(UNIT[p.g], solid(p.c, !!p.glow)); mesh.position.set(...p.p); mesh.rotation.order = 'YXZ'; mesh.rotation.set(p.rx || 0, p.ry || 0, p.rz || 0); mesh.scale.set(...p.s); mesh.frustumCulled = false; grp.add(mesh); }
    return { m, k, grp };
  })), [plan]);
  useFrame((st) => {
    const t = st.clock.elapsedTime;
    for (const { m, k, grp } of made) {
      let u = (t / m.t + (k + (m.off || 0)) / (m.n || 1)) % 1;
      if (m.mode === 'swing') u = 0.5 - 0.5 * Math.cos(u * Math.PI * 2);
      else if (m.mode === 'stop') { u = u < 0.3 ? u / 0.3 : u < 0.55 ? 1 : u < 0.85 ? 1 - (u - 0.55) / 0.3 : 0; u = u * u * (3 - 2 * u); } /* 走到头停一会儿再回去（进站的车、叉车） */
      grp.position.set(m.a[0] + (m.b[0] - m.a[0]) * u, m.a[1] + (m.b[1] - m.a[1]) * u, m.a[2] + (m.b[2] - m.a[2]) * u);
      if (m.spin) grp.rotation.y = t * m.spin;
    }
  });
  return <>{made.map(({ grp }, i) => <primitive key={i} object={grp} />)}</>;
}

/** One piece of furniture's place in the instanced meshes: which mesh, which instance, and its normal matrix (to put back after hiding) */
type Slot = { m: THREE.InstancedMesh; i: number; mat: THREE.Matrix4 };
const ZERO = new THREE.Matrix4().makeScale(0, 0, 0);
/**
 * 屋里的摆设：同一种形状、发不发亮、投不投影子各放进一个实例化网格，整间屋子最多画九次。
 * hidden (2026-11-28): the furniture that is hidden right now (tall and between the camera and you,
 * see useHidden); those instances are shrunk to nothing until they are clear again. Shadows: lit (non-glowing) furniture receives;
 * it casts when roomLook.ts castsShadow says so (and never in lite mode).
 */
function Parts({ plan, hidden, lite }: { plan: RoomPlan; hidden: React.RefObject<{ v: number; set: Set<number> }>; lite: boolean }) {
  const made = useMemo(() => {
    const geo = { box: new THREE.BoxGeometry(1, 1, 1), cyl: new THREE.CylinderGeometry(1, 1, 1, 18), sph: new THREE.SphereGeometry(1, 14, 10) };
    const d = new THREE.Object3D(), col = new THREE.Color(), casters = lookOf(plan).casters, meshes: THREE.InstancedMesh[] = [], slots: Slot[][] = plan.items.map(() => []);
    const all: { p: Part; k: number; cast: boolean }[] = plan.items.flatMap((it, k) => {
      const cast = !lite && castsShadow(it, casters);
      const parts = it.parts.filter((p) => {
        if (it.layer !== 'wall' || plan.walls !== 'all') return true;
        const b = boxOf(p);
        const onOpenX = p.p[0] > plan.w / 2 - 0.65 && b[3] - b[0] < 0.65;
        const onOpenZ = p.p[2] > plan.d / 2 - 0.65 && b[5] - b[2] < 0.65;
        // Corner trim attached to a standing wall stays with it.
        return !(onOpenX && p.p[2] > -plan.d / 2 + 0.24) && !(onOpenZ && p.p[0] > -plan.w / 2 + 0.24);
      });
      return parts.map((p) => ({ p, k, cast }));
    });
    for (const g of ['box', 'cyl', 'sph'] as const) for (const glow of [false, true]) for (const cast of glow ? [false] : [false, true]) {
      const list = all.filter((x) => x.p.g === g && !!x.p.glow === glow && (glow || x.cast === cast)); if (!list.length) continue;
      const m = new THREE.InstancedMesh(geo[g], glow ? new THREE.MeshBasicMaterial({ color: '#ffffff' }) : new THREE.MeshLambertMaterial({ color: '#ffffff' }), list.length);
      list.forEach(({ p, k }, i) => { d.position.set(...p.p); d.rotation.set(p.rx || 0, p.ry || 0, p.rz || 0); d.scale.set(...p.s); d.updateMatrix(); m.setMatrixAt(i, d.matrix); slots[k].push({ m, i, mat: d.matrix.clone() }); m.setColorAt(i, col.set(p.c === '@sky' ? '#bfe3f7' : p.c)); });
      m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true; m.frustumCulled = false; m.name = 'room:' + g + (glow ? ':glow' : '') + (cast ? ':cast' : '');
      m.castShadow = cast; m.receiveShadow = !glow && !lite; m.userData.sh = 1; /* shadows.ts leaves it as set here */ meshes.push(m);
    }
    return { geo, meshes, slots };
  }, [plan, lite]);
  /* 换了一间屋子：上一间的网格自己收拾掉（整个场景卸载的时候 SceneRoot 会再扫一遍，重复释放没有关系） */
  useEffect(() => () => { made.meshes.forEach((m) => { (m.material as THREE.Material).dispose(); m.dispose(); }); Object.values(made.geo).forEach((g) => g.dispose()); }, [made]);
  /* Hide / show furniture when the hidden set changes */
  const seen = useRef<{ v: number; set: Set<number>; made: unknown }>({ v: -1, set: new Set(), made: null });
  useFrame(() => {
    const h = hidden.current, s = seen.current; if (!h || (h.v === s.v && s.made === made)) return;
    const dirty = new Set<THREE.InstancedMesh>();
    for (const k of s.made === made ? s.set : []) if (!h.set.has(k)) for (const x of made.slots[k] || []) { x.m.setMatrixAt(x.i, x.mat); dirty.add(x.m); }
    for (const k of h.set) if (s.made !== made || !s.set.has(k)) for (const x of made.slots[k] || []) { x.m.setMatrixAt(x.i, ZERO); dirty.add(x.m); }
    for (const m of dirty) m.instanceMatrix.needsUpdate = true;
    seen.current = { v: h.v, set: new Set(h.set), made };
  });
  return <>{made.meshes.map((m) => <primitive key={m.uuid} object={m} />)}</>;
}

/**
 * Which furniture to hide this moment (2026-11-28), so nothing stands between the camera and you:
 * - anything standing or hung that reaches above 1.3 m (shelves, fridges, partitions, machines, the door) that the line from the camera to your head or hips passes through, or that stands within a metre of the camera;
 * - (not furniture) the other people standing on that line, nearer the camera than you.
 * Checked ten times a second; the set only changes (and Parts only redraws) when something enters or leaves it.
 */
function useHidden(plan: RoomPlan, room: React.RefObject<THREE.Group | null>) {
  const info = useMemo(() => plan.items.map((it) => {
    const bs = it.parts.map(boxOf), b = [0, 1, 2].map((k) => Math.min(...bs.map((x) => x[k]))).concat([3, 4, 5].map((k) => Math.max(...bs.map((x) => x[k])))) as [number, number, number, number, number, number];
    return { box: b, tall: it.layer === 'std' && b[4] > 1.3 };
  }), [plan]);
  const out = useRef({ v: 0, set: new Set<number>() }), t = useRef(0);
  useFrame((st) => {
    if (st.clock.elapsedTime - t.current < 0.1) return; t.current = st.clock.elapsedTime;
    const c = camNow, cam: [number, number, number] = [c.x, c.y, c.z], head: [number, number, number] = [c.tx, c.ty + 0.65, c.tz], hips: [number, number, number] = [c.tx, c.ty - 0.1, c.tz], next = new Set<number>();
    info.forEach((x, k) => {
      if (x.tall && !c.overview) {
        const b = x.box, m = 1, nearCam = c.x > b[0] - m && c.x < b[3] + m && c.z > b[2] - m && c.z < b[5] + m && c.y < b[4] + 0.3; /* right beside the lens: it would fill half the screen */
        if (!(c.tx > b[0] && c.tx < b[3] && c.tz > b[2] && c.tz < b[5]) && (nearCam || segHitsBox(cam, head, b) || segHitsBox(cam, hips, b))) next.add(k);
      }
    });
    /* people (named 'in:<n>' and 'extra') standing on the line between the camera and you, nearer the camera: hidden while they are in the way */
    const dx = c.tx - c.x, dz = c.tz - c.z, L2 = dx * dx + dz * dz || 1;
    for (const o of room.current?.children || []) {
      if (!(o.name.startsWith('in:') || o.name === 'extra')) continue;
      const u = ((o.position.x - c.x) * dx + (o.position.z - c.z) * dz) / L2, px = c.x + dx * u - o.position.x, pz = c.z + dz * u - o.position.z;
      o.visible = c.overview || !(u > -0.05 && u < 0.88 && px * px + pz * pz < 0.5 * 0.5);
    }
    const cur = out.current.set; if (next.size === cur.size && [...next].every((k) => cur.has(k))) return;
    out.current = { v: out.current.v + 1, set: next };
  });
  return out;
}
export default function InteriorScene() {
  const v = useInside((s) => s.at);
  const onPost = useGame((s) => !!v && !!s.shift && isWorkRoom(v, s.job)), open = useVenueOpen(), docked = (useGame((s) => !!v?.place && s.panel === v.place) && open) || onPost; /* 场所的那张卡开着：它靠在右边，屋子往左让；在自己公司上班时上班的卡也靠右 */
  /* 人会回家、会出门：半分钟看一次现在屋里是谁 */
  const [tick, setTick] = useState(0);
  useEffect(() => { const h = setInterval(() => setTick((x) => x + 1), 30000); return () => clearInterval(h); }, []);
  const plan = useMemo(() => (v ? planOf(v) : null), [v]);
  // eslint-disable-next-line react-hooks/exhaustive-deps -- tick 就是为了隔一阵重算一次
  const residents = useMemo(() => (v ? placedInside(v, Date.now()) : []), [v, tick, onPost]);
  const extraLimit = isLite() ? Math.max(4, 8 - playersShown()) : 24;
  // eslint-disable-next-line react-hooks/exhaustive-deps -- tick 就是为了隔一阵重算一次
  const background = useMemo(() => (v && plan ? extrasInside(v, plan, Date.now(), extraLimit) : []), [v, plan, tick, extraLimit]);
  // eslint-disable-next-line react-hooks/exhaustive-deps -- tick 变了顺便看一眼关门了没有
  const shut = useMemo(() => (v ? roomShut(v) : false), [v, tick]);
  const hasPatrol = residents.some(({ s }) => s.walk);
  const aisle = useMemo(() => v && plan && !hasPatrol ? aisleWalk(plan, hashKey(v.id)) : undefined, [v, plan, hasPatrol]);
  const { who, extras } = useMemo(() => {
    if (!aisle || !v) return { who: residents, extras: background };
    const guest = residents.find(({ i, s }) => i < STAFF_BASE && !s.on) ?? residents.find(({ i }) => i < STAFF_BASE);
    const floorStaff = [...residents].reverse().find(({ s }) => !s.on && !s.y && (!s.a || s.a === 'Idle'));
    const walker = shut ? residents[0] : guest ?? floorStaff;
    if (walker) {
      const who = residents.map((p) => p === walker ? { ...p, s: { ...aisle, wear: p.s.wear, hat: p.s.hat } } : p);
      return { who, extras: background };
    }
    if (shut || v.kind === 'home' || background.some(({ s }) => s.walk)) return { who: residents, extras: background };
    const walkerLook = people()[hashKey(v.id + ':aisle') % RESIDENT_COUNT].look;
    return { who: residents, extras: [{ s: aisle, look: walkerLook }, ...background.slice(0, extraLimit - 1)] };
  }, [v, aisle, residents, background, shut, extraLimit]);
  const taken = useMemo(() => [...who.map((p) => p.s), ...extras.map((p) => p.s)], [who, extras]);
  const room = useRef<THREE.Group>(null);
  /* 这个地方该有的声音：进屋响起来，出门就停 */
  const roomSound = plan ? soundOf(plan.kind, plan.v) : null;
  useEffect(() => { setAmb(roomSound); return () => setAmb(null); }, [roomSound]);
  const lite = isLite(), hidden = useHidden(plan || EMPTY_PLAN, room);
  /* the real place behind this room: the landmark of its district (rooms/settings.ts), for rooms that stand on the usual pad */
  const setting = useMemo(() => (v && plan && !hasVenueGrounds(plan) ? (v.place === 'bar' ? lakeshoreRoad(plan.d) : settingOf(districtOfRoom(v.id), plan.w, plan.d)) : []), [v, plan]);
  /* nothing passes through anything (2026-11-29): the billboards only stand where the backdrop is not, and the generated surroundings (cars, trees, buildings, people on the pad)
     give way to both — every object of plan.beyond that would meet the backdrop or a board is left out (rooms/around.ts clearOf) */
  const boards = useMemo(() => { if (!v || !plan || hasVenueGrounds(plan) || hasApronWindows(plan) || (plan.kind === 'lobby' && plan.v === 'cntower')) return []; const d0 = districtOfRoom(v.id); if (!d0) return []; const sb = setting.map(spaceOf); return sceneBoards(plan.w, plan.d, d0).filter((b) => !boardSpace(b).some((x) => sb.some((s) => hits(spaceOf(x as Part), s, GAP)))); }, [v, plan, setting]);
  const openPlan = useMemo(() => {
    if (!plan?.beyond || hasVenueGrounds(plan)) return plan;
    const district = districtOfRoom(v?.id || '');
    const bay = district === 'shekou' && v?.place !== 'bar';
    // Keep generated city blocks out of the view between the entrance and the landmark.
    const hasLandmark = setting.length > 0 || (district && plan.beyond.parts.some(p => !p.o && p.p[1] > 2));
    const depth = bay ? 112 : 34;
    const view: Part[] = hasLandmark || bay ? [{
      g: 'box', p: [0, 35, -plan.d / 2 - depth / 2], s: [bay ? 230 : plan.w * 1.15, 72, depth], c: '',
    }] : [];
    return { ...plan, beyond: { ...plan.beyond, parts: clearOf(plan.beyond.parts,
      [...view, ...setting, ...boards.flatMap(b => boardSpace(b) as Part[])]) } };
  }, [v, plan, setting, boards]);
  useShadowFlags(room, 2.4); /* people cast real shadows (the walls are taller than 2.4 m: they only receive); furniture is set up in Parts */
  if (!v || !plan) return null;
  return (
    <group name="room" ref={room}>
      {/* The camera (RoomCam.tsx): a close orbit around your own character. The shell and light (RoomShell.tsx, looks from roomLook.ts):
          textured floor and walls, fixed walls and open sides, a warm key light with soft shadows, fill and lamps */}
      <RoomCam plan={plan} room={room} docked={docked} />
      <RoomShell plan={plan} lite={lite} />
      <Parts plan={plan} hidden={hidden} lite={lite} />
      <RoomBeyond plan={openPlan || plan} extra={setting} />
      {v.v === 'cntower' && <group name="island-airport-flag" position={ISLAND_FLAG_BASE}>
        <CanadianFlagpole height={24} length={14} base={4} yaw={0.32} />
      </group>}
      {boards.length > 0 && <SceneBoards list={boards} />}{/* billboards round the pad (billboards.ts sceneBoards); not on the CN Tower deck, which has no pad */}{/* what lies beyond the walkable floor: no scene ends at its walls */}
      {!hasVenueGrounds(plan) && <RoomPlate v={v} plan={plan} />}{/* 后墙顶上的名字牌：店名和地址，一眼认得出这是哪一家 */}
      {v.place === 'trip_guanlan' && <Suspense fallback={null}><GalleryHang plan={plan}/></Suspense>}
      {v.place === 'sp_comedy' && <VenueSign plan={plan} item="club sign face" text="COMEDY BAR" />}
      {v.place === 'sp_velodrome' && <VenueSign plan={plan} item="timing board" text="MILTON  •  250 m" />}
      {v.place === 'sp_motormuseum' && <VenueSign plan={plan} item="collection sign" text="CANADIAN AUTOMOTIVE MUSEUM" />}
      {v.place === 'sp_casino' && <><VenueSign plan={plan} item="resort sign face" text="GREAT CANADIAN" /><VenueSign plan={plan} item="theatre sign face" text="THE THEATRE" left /></>}
      <Movers plan={plan} />
      {who.map(({ i, s }) => <Who key={v.id + ':' + i} i={i} s={s} v={v} shut={shut} />)}
      {extras.map(({ s, look }, k) => <Extra key={`${s.x},${s.z},${k}`} s={s} look={look} />)}
      {/* 屋里另外多画的东西（能用的家具上的小标、玩家自己的小人……）都挂在 RoomExtras.tsx 里；taken 是这会儿屋里的人各占着哪个位置 */}
      <RoomExtras v={v} plan={plan} taken={taken} />
    </group>
  );
}

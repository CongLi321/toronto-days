'use client';
// Render the other connected players in this venue. Clients on older releases provide
// a seat and furniture activity. Newer clients also share their current floor position.
import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { useFrame } from '@react-three/fiber';
import type * as THREE from 'three';
import OnlineDot from './OnlineDot';
import { messagePlayer } from './phone/navigation';
import { wasDrag } from './camInput';
import { Body } from './Interior';
import { isLite } from './lite';
import { whereKey } from './buildings';
import type { Inside } from './households';
import { getNet, onMsg, send, useNet } from './net';
import type { RoomExtrasProps } from './RoomExtras';
import { DO_MS, homeRy, meAt, meGoal, useRoomUi, type Goal, type MePhase } from './roomUi';
import { spotsOf, visitorSpots, type Spot } from './roomUse';
import { freeOf, wayOf, type P2 } from './roomWay';
import type { RoomPlan, Stand } from './venueRooms';
import { ASK_MS, MATES_SHOWN, MATES_SHOWN_LITE, REFRESH_MS, askMates, seatMates, takeMates, tellUse } from '../server/inroom.mjs';

/** 收下来的一位同屋玩家：账号编号、名字、形象、在用第几个点，和他在用家具的那一段（见 inroom.mjs 的 stepUse） */
type Seen = NonNullable<ReturnType<typeof takeMates>>[number];
/** 正在问的是哪栋楼（门牌）、那栋楼里还有谁。不存档、不进 store.ts：出了门就清掉 */
type Mates = { at: string; list: Seen[] };
const NOBODY: Mates = { at: '', list: [] };
let mates: Mates = NOBODY;
const subs = new Set<() => void>();
const putMates = (m: Mates) => { mates = m; subs.forEach((f) => f()); };
const sub = (f: () => void) => { subs.add(f); return () => { subs.delete(f); }; };
const useMates = (): Mates => useSyncExternalStore(sub, () => mates, () => NOBODY);

/* 服务器的回话登记在 net.ts 的 onMsg 上（裁定 3：新的消息类型各在自己的文件里登记，net.ts 的 switch 里不加 case）。只认正在问的那栋楼的回话 */
onMsg.set('at.peers', (m) => {
  if (!mates.at) return;
  const n = getNet(), list = takeMates(m, mates.at, n.me?.id ?? '', n.blocked, mates.list, Date.now());
  if (list) putMates({ at: mates.at, list });
});

/* 这会儿屋里画出来了几位别的玩家。RoomExtras.tsx 的 playersShown 把它加进去：省电模式下屋里带骨骼的人有上限，多画一位玩家就少画一位背景人 */
let shown = 0;
/** 这会儿屋里画出来了几位别的玩家（不算自己） */
export function roomiesShown(): number { return shown; }

/** Discover peers on entry and reconnect, and relay active furniture interactions. */
export function useRoomies(v: Inside | null): void {
  const at = useMemo(() => (v ? whereKey(v) : ''), [v]);
  const many = useNet((n) => askMates(n.status === 'on', at, n.roomCounts));
  const connected = useNet(n => n.status === 'on');
  const doing = useRoomUi((s) => (v && s.id === v.id ? s.doing : null));
  useEffect(() => {
    if (!at || !connected) { if (mates !== NOBODY) putMates(NOBODY); return; }
    if (mates.at !== at) putMates({ at, list: [] });
    const ask = () => { send({ t: 'at.who' }); };
    ask(); const h = setInterval(ask, many ? 900 : ASK_MS);
    return () => clearInterval(h);
  }, [many, at, connected]);
  useEffect(() => {
    if (!many || !doing) return;
    const i = tellUse(doing, Date.now(), DO_MS); if (i === null) return;
    send({ t: 'at.use', i });
    if (i < 0 || doing.until - doing.start <= DO_MS) return;
    const h = setInterval(() => { if (doing.until > Date.now()) send({ t: 'at.use', i }); }, REFRESH_MS);
    return () => clearInterval(h);
  }, [doing, many]);
}

/** 一位同屋的玩家。home 是他平常站的空位；spot 是他这会儿在用的那个点（没在用、或者这边的图纸里没有这个编号，就是 undefined） */
function Mate({ p, home, seat, free, plan, spot, taken }: { seat: number; free: (x: number, z: number) => boolean; p: Seen; home: P2; plan: RoomPlan; spot: Spot | undefined; taken: Stand[] }) {
  const start = p.act?.start ?? 0, until = p.act?.until ?? 0;
  /* 这一趟去哪、走哪条路：开始的那一刻定下来（那一刻椅子有没有人坐），做完以前不变；taken 每半分钟换一份，只认开始的那一刻 */
  const goal = useMemo<Goal | null>(() => (spot ? meGoal(spot, taken) : null), [spot, start]);
  const way = useMemo<P2[] | undefined>(() => { if (!spot || !goal) return undefined; const w: P2[] = wayOf(plan, home, spot.at, taken); return goal.on ? [...w, [goal.x, goal.z]] : w; }, [goal, home, plan]);
  const g = useRef<THREE.Group>(null), turn = useRef<THREE.Group>(null);
  const [phase, setPhase] = useState<MePhase>('home');
  useFrame((_, dt) => {
    const q = meAt(home, goal, start, until, Date.now(), way);
    if (p.pos && !goal && g.current) {
      const me = g.current.parent?.getObjectByName('me');
      const together = me && Math.hypot(me.position.x - p.pos.x, me.position.z - p.pos.z) < 0.65;
      let { x, z } = p.pos;
      // People enter through the same door. Show them one step apart when their floor positions coincide.
      if (together) {
        const angle = Math.atan2(-z, -x) + (seat - 1) * Math.PI / 3;
        for (let i = 0; i < 6; i++) {
          const a = angle + i * Math.PI / 3;
          const nx = x + 1.3 * Math.cos(a), nz = z + 1.3 * Math.sin(a);
          if (free(nx, nz)) { x = nx; z = nz; break; }
          if (i === 5) { [x, z] = home; }
        }
      }
      const k = 1 - Math.exp(-10 * dt);
      q.x = g.current.position.x + (x - g.current.position.x) * k;
      q.z = g.current.position.z + (z - g.current.position.z) * k;
      q.ry = p.pos.ry;
      if (Math.hypot(x-q.x, z-q.z) > 0.08) q.phase = 'walk';
    }
    if (g.current) g.current.position.set(q.x, q.y, q.z);
    if (turn.current) turn.current.rotation.y = q.ry;
    if (q.phase !== phase) setPhase(q.phase);
  });
  const doingNow = phase === 'do' ? goal : null; /* 正在家具那儿做着 */
  const pose = doingNow?.a, hold = doingNow ? spot?.thing.hold : undefined;
  /* 身子用的“位置”只取姿势和手里的东西（位置、朝向由外面两层组管），只在这两样变了的时候换 */
  const s = useMemo<Stand>(() => ({ x: 0, z: 0, a: pose, hold }), [pose, hold]);
  const sit = pose === 'Sitting', on = !!doingNow?.on;
  return (
    <group ref={g} position={[home[0], 0, home[1]]} name={'mate:' + p.id} onClick={(e) => { e.stopPropagation(); if (!wasDrag()) messagePlayer(p); }}>
      <group ref={turn} rotation={[0, homeRy(home[0]), 0]}><Body s={s} look={p.look} idle="Idle" moving={phase === 'walk' || phase === 'back'} /></group>
      {!on && <mesh position={[0, 0.02, 0]} rotation={[-Math.PI / 2, 0, 0]}><circleGeometry args={[0.42, 20]} /><meshBasicMaterial color="#39c3ff" transparent opacity={0.7} depthWrite={false} /></mesh>}
      <OnlineDot position={[0, sit ? 1.75 : 2.2, 0]} />
    </group>
  );
}

/** 屋里画出来的同屋玩家。挂在 RoomExtras.tsx 里，和自己的小人分开画（上班的时候自己坐在工位上，别人照样画在空位上） */
export default function Roomies({ v, plan, taken }: RoomExtrasProps) {
  const m = useMates(), at = useMemo(() => whereKey(v), [v]), cap = isLite() ? MATES_SHOWN_LITE : MATES_SHOWN;
  const free = useMemo(() => freeOf(plan, taken), [plan, taken]);
  const homes = useMemo(() => visitorSpots(plan, cap + 1), [plan, cap]); /* 第 0 个是自己的 */
  /* 别人报的编号是在他那边的 spotsOf 里数的（省电模式只要前 4 个，前几个和全的 6 个是同一批、同一个编号），所以这里拿全的 */
  const spots = useMemo(() => spotsOf(plan), [plan]);
  const seated = useMemo(() => (at && m.at === at ? seatMates(m.list, homes.length, cap) : []), [m, at, homes, cap]);
  useEffect(() => { shown = seated.length; return () => { shown = 0; }; }, [seated.length]);
  return <>{seated.map((p) => <Mate key={p.id} p={p} home={homes[p.home]} seat={p.home} free={free} plan={plan} spot={p.act ? spots[p.act.i] : undefined} taken={taken} />)}</>;
}

'use client';
// 屋里 3D 的那一半：能用的家具上方各浮一个只有图标的小标（点它就是选中），和玩家自己的小人。挂在 RoomExtras.tsx 里。
// 为什么不加看不见的点击方块：每多一个网格多画一次，省电模式下屋里一帧只有 120 次的预算；网吧里人坐在电脑前，方块还会抢走点街坊的那一下。小标本来就要画，点它就够了。
// 自己的小人平常站在门这一侧前排的空位上（脚下蓝色圆片、头上绿底的名字）；做一件事的时候走到那件家具那儿做 6 秒，再走回来。
// 点位是 roomUse.ts 只按图纸算的；这里算好交给 roomUi.ts，屏幕左下角那一条（RoomUseBar.tsx）读的就是同一份。
import { reportRoomPose } from './net';
import { whereKey } from './buildings';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useFrame } from '@react-three/fiber';
import type * as THREE from 'three';
import Label from './Label';
import { Body } from './Interior';
import { isLite } from './lite';
import type { RoomExtrasProps } from './RoomExtras';
import { meAt, meGoal, pickSpot, setRoomSpots, useRoomUi, type Goal, type MePhase } from './roomUi';
import { spotsOf, visitorSpots, type Spot } from './roomUse';
import { clearOfPeople, freeOf, startOf, wayOf, type P2 } from './roomWay';
import { camNow } from './RoomCam'; import { moveDir } from './camRig'; import { typing } from './camInput';
import { get, input, useGame } from './store';
import type { RoomPlan, Stand } from './venueRooms';

/** 自己的小人画几个：每间屋都画一个（找不到空位就站门口前排），所以在屋里就是 1。RoomExtras.tsx 的 playersShown 用它给背景人让位置 */
export const SELF_SHOWN = 1;
/** 平常站哪：visitorSpots 的第 0 个（门这一侧的前排）。真找不到空位的屋子（今晚 81 间都找得到），就站在门这一侧靠前的地方 */
const homeOf = (plan: RoomPlan): [number, number] => visitorSpots(plan, 1)[0] ?? [Math.max(0, plan.w / 2 - 1.6), Math.max(0, plan.d / 2 - 0.8)];

/** WASD / arrow keys (and Shift to hurry) held down, for walking in a room. Cleared when the window loses focus so you never walk on by yourself */
function useWalkKeys() {
  const keys = useRef<Record<string, boolean>>({});
  useEffect(() => {
    const kd = (e: KeyboardEvent) => { if (!typing(e)) keys.current[e.key.toLowerCase()] = true; };
    const ku = (e: KeyboardEvent) => { keys.current[e.key.toLowerCase()] = false; };
    const clear = () => { keys.current = {}; };
    addEventListener('keydown', kd); addEventListener('keyup', ku); addEventListener('blur', clear); document.addEventListener('visibilitychange', clear);
    return () => { removeEventListener('keydown', kd); removeEventListener('keyup', ku); removeEventListener('blur', clear); document.removeEventListener('visibilitychange', clear); };
  }, []);
  return keys;
}

/** 自己的小人。taken：这会儿屋里画出来的人各占着哪个位置（椅子、跑步机被人占着，就站在旁边做） */
function Me({ plan, spots, taken, placeId, at: address }: { at: string; plan: RoomPlan; spots: Spot[]; taken: Stand[]; /** the place this room belongs to: its card being open does not stop you walking */ placeId?: string }) {
  const look = useGame((s) => s.look);
  const doing = useRoomUi((s) => s.doing), wear = useRoomUi((s) => s.wear);
  const home = useMemo(() => homeOf(plan), [plan]);
  /* 2026-11-28: you can walk around the room (WASD / arrows / the joystick, relative to the camera). `here` is where you stand when you
     are not busy at a piece of furniture; a trip to furniture starts from there and comes back there. You start a couple of steps into
     the room from the door-side spot (if that is free), facing in, so the camera behind you looks into the room */
  const free = useMemo(() => freeOf(plan, taken.filter((s) => !s.walk)), [plan, taken]);
  // eslint-disable-next-line react-hooks/exhaustive-deps -- only the room decides where you start, not who walks past later
  const start = useMemo<[number, number]>(() => startOf(plan, home, free), [home]);
  const here = useRef<{ x: number; z: number; ry: number; at: unknown }>({ x: start[0], z: start[1], ry: Math.PI, at: start });
  useEffect(() => { here.current = { x: start[0], z: start[1], ry: Math.PI, at: start }; }, [start]);
  const keys = useWalkKeys();
  const skating = plan.v === 'celebration' && plan.items.some(it=>it.n==='seasonal basin' && it.parts[0].c==='#c7e6ed');
  const glide = useRef({x:0,z:0});
  /* 这一趟去哪：开始做的那一刻定下来（那一刻椅子有没有人坐），做完以前不变 */
  // eslint-disable-next-line react-hooks/exhaustive-deps -- taken 每半分钟换一份，只认开始做的那一刻
  const goal = useMemo<Goal | null>(() => { const sp = doing ? spots[doing.i] : undefined; return sp ? meGoal(sp, taken) : null; }, [doing, spots]);
  /* 走哪条路也在开始做的那一刻定下来：绕开家具和这会儿站着的人走到用家具时站的点；要坐上去 / 站上去的，最后一步再从那儿上去。起点是这会儿站的地方 */
  // eslint-disable-next-line react-hooks/exhaustive-deps -- 和 goal 一样，只认开始做的那一刻
  const way = useMemo<P2[] | undefined>(() => { const sp = doing ? spots[doing.i] : undefined; if (!sp || !goal) return undefined; const w: P2[] = wayOf(plan, [here.current.x, here.current.z], sp.at, taken); return goal.on ? [...w, [goal.x, goal.z]] : w; }, [goal]);
  const thing = doing ? spots[doing.i]?.thing : undefined;
  const g = useRef<THREE.Group>(null), turn = useRef<THREE.Group>(null);
  const [phase, setPhase] = useState<MePhase>('home'), [wearOn, setWearOn] = useState(false), [walking, setWalking] = useState(false);
  useFrame((_, dt0) => {
    const now = Date.now(), h = here.current, p = meAt([h.x, h.z], goal, doing?.start ?? 0, doing?.until ?? 0, now, way);
    let mv = false;
    if (p.phase === 'home') {
      /* walking: the joystick (input, shared with the street) plus WASD / arrows; blocked while another panel than this place's card is open */
      const K = keys.current, panel = get().panel, dt = Math.min(dt0, 0.05);
      let ix = input.x, iz = input.y; if (K.w || K.arrowup) iz -= 1; if (K.s || K.arrowdown) iz += 1; if (K.a || K.arrowleft) ix -= 1; if (K.d || K.arrowright) ix += 1;
      const onIce = skating && Math.abs(h.x)<5.4 && Math.abs(h.z-5)<2.4 && (!panel || panel===placeId);
      if(onIce) {
        const blend=1-Math.exp(-dt*(Math.hypot(ix,iz)>.05?5.5:2.2));
        glide.current.x+=(ix-glide.current.x)*blend; glide.current.z+=(iz-glide.current.z)*blend;
        ix=glide.current.x; iz=glide.current.z;
      } else { glide.current.x=0; glide.current.z=0; }
      const len = Math.hypot(ix, iz);
      if (len > 0.05 && (!panel || panel === placeId)) {
        const yaw = Math.atan2(camNow.tx - camNow.x, camNow.tz - camNow.z), [mx, mz] = moveDir(yaw, ix, iz), sp = (onIce ? 3.9 : input.run || K.shift ? 3.4 : 1.9) * Math.min(1, len) * dt;
        const nx = h.x + mx * sp, nz = h.z + mz * sp, stuck = !free(h.x, h.z); /* standing somewhere not free (a chair just pulled up): any step out is allowed */
        const actor = g.current, peopleClear = (x: number, z: number) => !actor?.parent || clearOfPeople(actor.parent.children, actor, x, z);
        const ox = h.x, oz = h.z;
        if ((free(nx, h.z) || stuck) && peopleClear(nx, h.z)) h.x = nx;
        if ((free(h.x, nz) || stuck) && peopleClear(h.x, nz)) h.z = nz;
        mv = Math.hypot(h.x - ox, h.z - oz) > 0.00001;
        let d = Math.atan2(mx, mz) - h.ry; d = Math.atan2(Math.sin(d), Math.cos(d)); h.ry += d * Math.min(1, dt * 12);
      }
      p.x = h.x; p.z = h.z; p.ry = h.ry;
    }
    reportRoomPose(address, p.x, p.z, p.ry);
    if (mv !== walking) setWalking(mv);
    if (g.current) g.current.position.set(p.x, p.y, p.z);
    if (turn.current) turn.current.rotation.y = p.ry;
    if (p.phase !== phase) setPhase(p.phase);
    const w = !!wear && now < wear.until; if (w !== wearOn) setWearOn(w); /* 试穿的颜色到点就换回来 */
  });
  const at = phase === 'do' ? goal : null; /* 正在家具那儿做着 */
  /* 身子用的“位置”：只取姿势、手里的东西、试穿的颜色（位置和朝向由外面两层组管）。Body 里挂小东西的那一步认这个对象，所以只在这几样变了的时候换 */
  const pose = at?.a, hold = at ? thing?.hold : undefined, c = wearOn && wear ? wear.c : undefined;
  const s = useMemo<Stand>(() => ({ x: 0, z: 0, a: pose, hold, wear: c }), [pose, hold, c]);
  const on = !!at?.on;
  return (
    <group ref={g} position={[start[0], 0, start[1]]} name="me">
      <group ref={turn} rotation={[0, Math.PI, 0]}><Body s={s} look={look} idle="Idle" moving={phase === 'walk' || phase === 'back' || walking} /></group>
      {!on && <mesh position={[0, 0.02, 0]} rotation={[-Math.PI / 2, 0, 0]}><circleGeometry args={[0.42, 20]} /><meshBasicMaterial color="#1e88e5" transparent opacity={0.55} depthWrite={false} /></mesh>}
    </group>
  );
}

export default function RoomSpots({ v, plan, taken }: RoomExtrasProps) {
  const spots = useMemo(() => spotsOf(plan, isLite() ? 4 : 6), [plan]); /* 省电模式只要前 4 个：拿到的就是平常那 6 个的前 4 个，编号不变 */
  useEffect(() => { setRoomSpots(v.id, spots); return () => setRoomSpots(null, []); }, [v.id, spots]);
  const sel = useRoomUi((s) => (s.id === v.id ? s.sel : -1)), busy = useGame((s) => !!s.shift || !!s.mini || !!s.ride);
  return (
    <>
      {!busy && spots.map((sp) => <Label key={sp.i} position={[sp.c[0], sp.top + 0.3, sp.c[1]]} kind={sel === sp.i ? 'go' : 'tag'} px={26} text={sp.thing.icon} ui onClick={() => pickSpot(sel === sp.i ? -1 : sp.i)} />)}
      <Me plan={plan} spots={spots} taken={taken} placeId={v.place} at={whereKey(v)} />
    </>
  );
}

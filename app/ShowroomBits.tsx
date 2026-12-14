'use client';
// The Auto Mall hall's moving 3D bits (2026-11-28), hung in RoomExtras.tsx: a name-and-price tag over every display car (tap it to open the car's card;
// walking up to a car and stopping opens it too),
// and the delivery bay: the car under its silver cover and big red bow; after you buy, the cover lifts off with a burst of sparkles and your new car rolls out of the bay.
// Only in the showroom hall (kind showroom, no variant). Positions come from the dressed plan, so a mirrored room still lines up.
import { useEffect, useMemo, useRef, useState } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import Label from './Label';
import { CARS } from './data';
import { MOTORCYCLES, isMotorcycle } from './motorcycles';
import { USED_CARS, fmtMoney } from './carShop';
import { carSlotsOf, carUiNow, clearDelivery, gapTo, inspectCar, setShowroomPlan, useCarUi, type CarSlot } from './carShopUi';
import { carBody, coveredCar } from './rooms/autoMall';
import type { RoomExtrasProps } from './RoomExtras';
import type { Part } from './roomKit';
import { footOf } from './venueRooms';

const UNIT = { box: new THREE.BoxGeometry(1, 1, 1), cyl: new THREE.CylinderGeometry(1, 1, 1, 18), sph: new THREE.SphereGeometry(1, 14, 10) };
/** One group of meshes from block parts; the materials are this group's own (thrown away with it) */
function groupOf(parts: Part[], mats: THREE.Material[], opacity = 1): THREE.Group {
  const g = new THREE.Group(), byKey = new Map<string, THREE.Material>();
  for (const p of parts) {
    const key = p.c + (p.glow ? '*' : ''); let m = byKey.get(key);
    if (!m) { m = p.glow ? new THREE.MeshBasicMaterial({ color: p.c, transparent: opacity < 1, opacity }) : new THREE.MeshLambertMaterial({ color: p.c, transparent: opacity < 1, opacity }); byKey.set(key, m); mats.push(m); }
    const mesh = new THREE.Mesh(UNIT[p.g], m); mesh.position.set(...p.p); mesh.rotation.order = 'YXZ'; mesh.rotation.set(p.rx || 0, p.ry || 0, p.rz || 0); mesh.scale.set(...p.s); g.add(mesh);
  }
  return g;
}
const ease = (u: number) => { const v = Math.max(0, Math.min(1, u)); return v * v * (3 - 2 * v); };
/** How the hand-over plays (seconds after you pay): the cover lifts, then the car rolls out */
const LIFT = [0.4, 2.0] as const, ROLL = [2.2, 7.0] as const, ROLL_M = 4.4;

function DeliveryBay({ x, z, dir }: { x: number; z: number; dir: 1 | -1 }) {
  const delivery = useCarUi((s) => s.delivery);
  const made = useMemo(() => {
    const mats: THREE.Material[] = [];
    const cover = groupOf(coveredCar(), mats); cover.rotation.y = Math.PI / 2;
    const car = delivery ? groupOf(carBody(delivery.id), mats) : null; if (car) car.rotation.y = dir > 0 ? Math.PI / 2 : -Math.PI / 2;
    const spark = groupOf(Array.from({ length: 14 }, (_, i) => ({ g: 'sph' as const, p: [Math.cos(i * 0.9) * 2.4, 0.6 + (i % 4) * 0.45, Math.sin(i * 0.9) * 1.6] as [number, number, number], s: [0.07, 0.07, 0.07] as [number, number, number], c: ['#ffe082', '#ffffff', '#ff8a80', '#80d8ff'][i % 4], glow: true })), mats);
    return { mats, cover, car, spark };
  }, [delivery, dir]);
  useEffect(() => () => { made.mats.forEach((m) => m.dispose()); }, [made]);
  useFrame(() => {
    const t = delivery ? (Date.now() - delivery.at) / 1000 : -1, { cover, car, spark } = made;
    if (!delivery || t < 0) { cover.visible = true; cover.position.set(0, 0.06, 0); cover.scale.setScalar(1); spark.visible = false; return; }
    const lift = ease((t - LIFT[0]) / (LIFT[1] - LIFT[0])), roll = ease((t - ROLL[0]) / (ROLL[1] - ROLL[0]));
    cover.visible = lift < 1; cover.position.set(0, 0.06 + lift * 3.2, 0); cover.scale.set(1 - lift * 0.5, 1 - lift * 0.6, 1 - lift * 0.5);
    if (car) car.position.set(dir * roll * ROLL_M, 0.06, 0);
    spark.visible = t > LIFT[0] && t < ROLL[1] + 1.5; spark.position.set(dir * roll * ROLL_M, 0, 0); spark.rotation.y = t * 1.6; spark.scale.setScalar(0.7 + 0.3 * Math.sin(t * 5));
  });
  return (
    <group position={[x, 0, z]}>
      <primitive object={made.cover} />{made.car && <primitive object={made.car} />}<primitive object={made.spark} />
      <Label position={[0, 2.5, 0]} kind="tag" px={18} text={delivery ? '🎉 Your new car' : '🎀 Delivery bay'} ui />
    </group>
  );
}

/** Walking up to a car opens its card: stand still within WALK_UP metres of a plinth (or the turntable) for a moment. It opens once per approach: walk away and come back to open it again */
const WALK_UP = 0.9, AWAY = 2.0, STILL_S = 0.4;
function WalkUp({ slots }: { slots: CarSlot[] }) {
  const scene = useThree((s) => s.scene);
  const st = useRef({ t: 0, me: null as THREE.Object3D | null, x: NaN, z: NaN, still: 0, done: new Set<string>() });
  useFrame((_, dt) => {
    const k = st.current; k.t += dt; if (k.t < 0.2) return; const step = k.t; k.t = 0;
    if (!k.me || !k.me.parent) k.me = scene.getObjectByName('me') ?? null; /* your own figure (RoomSpots.tsx names it 'me') */
    const me = k.me; if (!me) return;
    const first = Number.isNaN(k.x), x = me.position.x, z = me.position.z, moved = !(Math.hypot(x - k.x, z - k.z) < 0.02); k.x = x; k.z = z;
    let best: CarSlot | null = null, gap = Infinity;
    for (const s of slots) { const g = gapTo(s, x, z); if (g < gap) { gap = g; best = s; } if (first && g <= WALK_UP) k.done.add(s.id); /* you came in standing next to it: that is not walking up */ else if (k.done.has(s.id) && g > AWAY) k.done.delete(s.id); }
    if (!best || gap > WALK_UP) { k.still = 0; return; }
    if (carUiNow().view) { k.done.add(best.id); return; } /* a sheet is open (or you just closed it here): this approach is used up */
    k.still = moved ? 0 : k.still + step;
    if (k.still >= STILL_S && !k.done.has(best.id)) { k.done.add(best.id); inspectCar(best.id); }
  });
  return null;
}

export default function ShowroomBits({ plan }: RoomExtrasProps) {
  const [hovered, setHovered] = useState<string | null>(null);
  const hall = plan.kind === 'showroom' && !plan.v;
  useEffect(() => { if (!hall) return; setShowroomPlan(plan); return () => { setShowroomPlan(null); clearDelivery(); }; }, [hall, plan]);
  const slots = useMemo(() => (hall ? carSlotsOf(plan) : []), [hall, plan]);
  const pad = useMemo(() => { const it = hall ? plan.items.find((i) => i.n === 'delivery pad') : undefined; if (!it) return null; const f = footOf(it); const x = (f[0] + f[2]) / 2; return { x, z: (f[1] + f[3]) / 2, dir: (x < 0 ? 1 : -1) as 1 | -1 }; }, [hall, plan]);
  if (!hall) return null;
  return (
    <group>
      {slots.map(s => {
        const model = isMotorcycle(s.id) ? MOTORCYCLES[s.id].name : CARS[s.id].name;
        const price = isMotorcycle(s.id) ? MOTORCYCLES[s.id].price : USED_CARS[s.id].price;
        return <group key={s.id} onPointerOver={() => setHovered(s.id)} onPointerOut={() => setHovered(null)}>
          <Label position={[s.x, s.top + 0.65, s.z]} kind={s.hero ? 'go' : 'tag'} px={18}
            text={`${s.hero ? '★ ' : ''}${model}${hovered === s.id ? ' · ' + fmtMoney(price) : ''}`} ui onClick={() => inspectCar(s.id)} />
        </group>;
      })}
      {pad && <DeliveryBay x={pad.x} z={pad.z} dir={pad.dir} />}
      <WalkUp slots={slots} />
    </group>
  );
}

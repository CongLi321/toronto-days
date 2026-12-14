'use client';
// What lies beyond the floor you can walk on (RoomPlan.beyond, 2026-11-28): the owner's rule is that your area is limited but the scene has no ending.
// One instanced mesh per shape and per "glows or not" (six draw calls at most, however many parts), no shadows, never hidden by the camera rule;
// the scene's fog is set to the plan's distances while the room is open, so the far parts dissolve into the horizon colour instead of stopping at an edge.
import { useEffect, useMemo } from 'react';
import { useThree } from '@react-three/fiber';
import * as THREE from 'three';
import type { Part, RoomPlan } from './roomKit';

/** extra: more scenery for this very place, on top of the plan's own: the real landmark that stands behind it (rooms/settings.ts) */
export default function RoomBeyond({ plan, extra }: { plan: RoomPlan; extra?: Part[] }) {
  const b = plan.beyond, { scene, camera } = useThree();
  const parts = useMemo(() => (extra?.length ? [...(b?.parts || []), ...extra] : b?.parts || []), [b, extra]);
  /* how far you can see: the room's own distances while it is open, the scene's again afterwards; the camera has to reach that far too */
  useEffect(() => {
    const fog = scene.fog as THREE.Fog | null, want = b?.fog; if (!fog || !want) return;
    const was: [number, number] = [fog.near, fog.far], cam = camera as THREE.PerspectiveCamera, farWas = cam.far;
    fog.near = want[0]; fog.far = want[1]; if (cam.far < want[1] + 50) { cam.far = want[1] + 50; cam.updateProjectionMatrix(); }
    return () => { fog.near = was[0]; fog.far = was[1]; if (cam.far !== farWas) { cam.far = farWas; cam.updateProjectionMatrix(); } };
  }, [scene, camera, b]);
  return <SceneryParts name="room:beyond" parts={parts} />;
}

/** Render fixed scenery in batches grouped by shape and lighting. */
export function SceneryParts({ parts, name }: { parts: Part[]; name: string }) {
  const made = useMemo(() => {
    if (!parts.length) return null;
    const geo = { box: new THREE.BoxGeometry(1, 1, 1), cyl: new THREE.CylinderGeometry(1, 1, 1, 20), sph: new THREE.SphereGeometry(1, 16, 10) };
    const d = new THREE.Object3D(), col = new THREE.Color(), meshes: THREE.InstancedMesh[] = []; d.rotation.order = 'YXZ';
    for (const g of ['box', 'cyl', 'sph'] as const) for (const glow of [false, true]) {
      const list = parts.filter((p) => p.g === g && !!p.glow === glow); if (!list.length) continue;
      const m = new THREE.InstancedMesh(geo[g],
        glow ? new THREE.MeshBasicMaterial({ color: '#ffffff' }) : new THREE.MeshLambertMaterial({ color: '#ffffff' }), list.length);
      list.forEach((p, i) => { d.position.set(...p.p); d.rotation.set(p.rx || 0, p.ry || 0, p.rz || 0); d.scale.set(...p.s); d.updateMatrix(); m.setMatrixAt(i, d.matrix);
        /* '@sky' = sky colour; '@lit:#day' = a window: use its daylight glass colour */
        m.setColorAt(i, col.set(p.c === '@sky' ? '#bfe3f7' : p.c.startsWith('@lit:') ? p.c.slice(5) : p.c)); });
      m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true; m.frustumCulled = false; m.name = name + ':' + g + (glow ? ':glow' : '');
      m.castShadow = false; m.receiveShadow = false; m.userData.sh = 1; meshes.push(m);
    }
    return { geo, meshes };
  }, [parts, name]);
  useEffect(() => () => { if (!made) return; made.meshes.forEach((m) => { (m.material as THREE.Material).dispose(); m.dispose(); }); Object.values(made.geo).forEach((g) => g.dispose()); }, [made]);
  if (!made) return null;
  return <group name={name}>{made.meshes.map((m) => <primitive key={m.uuid} object={m} />)}</group>;
}

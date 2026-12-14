'use client';
import { useEffect, useMemo } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { gradientTex } from './roomLook';

const HORIZON = '#aee0ff';

/** All scenes share morning sunlight. Venues can supply their own daytime backdrop and fog. */
export default function DayNight({ fog: [near, far], ambient = 1, shadow = false, sunK = 1 }: { fog: [number, number]; ambient?: number; shadow?: boolean; sunK?: number }) {
  const { scene } = useThree();
  const sky = useMemo(() => gradientTex('#96caff', HORIZON) ?? new THREE.Color(HORIZON), []);
  useEffect(() => {
    scene.fog = new THREE.Fog(HORIZON, near, far);
  }, [scene, near, far]);
  useFrame(() => {
    scene.background = scene.userData.bg ?? sky;
    scene.fog?.color.set(scene.userData.fogTint ?? HORIZON);
  });
  return (
    <>
      <hemisphereLight name="daylight:sky" args={[HORIZON, '#8aa06a', ambient]} />
      <directionalLight name="daylight:sun" position={[120, 220, 80]} intensity={1.3 * sunK} color="#fff6e0" castShadow={shadow}
        shadow-mapSize={[2048, 2048]} shadow-bias={-0.0006} shadow-normalBias={0.35} shadow-intensity={0.62}
        shadow-camera-left={-105} shadow-camera-right={105} shadow-camera-top={70} shadow-camera-bottom={-70} shadow-camera-near={20} shadow-camera-far={640} />
    </>
  );
}

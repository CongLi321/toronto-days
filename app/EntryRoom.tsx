'use client';
import { useFrame } from '@react-three/fiber';
import GameCanvas from './GameCanvas';
import { Suspense } from 'react';
import Room from './Room';
import PortraitMaker from './PortraitMaker';
import { usePortraitJob } from './portrait';

// The room stays still while Continue is on screen. The thumbnail needs a few rendered frames.
function PortraitFrames() {
  const job = usePortraitJob();
  useFrame(({ invalidate }) => { if (job !== null) invalidate(); });
  return null;
}

export default function EntryRoom() {
  return <GameCanvas preview frameloop="demand" camera={{ position: [18, 18, 18], fov: 47 }}>
    <color attach="background" args={['#c7e4f6']} />
    <hemisphereLight args={['#fff9ed', '#c3cdc4', 2.1]} />
    <directionalLight position={[12, 20, 7]} intensity={2.15} />
    <Suspense fallback={null}><Room preview /><PortraitMaker /><PortraitFrames /></Suspense>
  </GameCanvas>;
}

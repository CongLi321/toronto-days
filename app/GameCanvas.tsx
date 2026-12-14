'use client';
import { useCallback, useEffect, useState, type ComponentProps } from 'react';
import { Canvas } from '@react-three/fiber';
import { PerformanceMonitor } from '@react-three/drei';
import { canvasDpr, graphicsMode, isLite, mobileDisplay } from './lite';
import { probeQuery } from './perfStats';

const frameBounds = (): [number, number] => [27, 48];

export default function GameCanvas({ preview = false, children, ...props }: ComponentProps<typeof Canvas> & { preview?: boolean }) {
  const [mode] = useState(graphicsMode);
  const mobile = typeof navigator !== 'undefined' && mobileDisplay(navigator.userAgent, navigator.maxTouchPoints);
  const weak = typeof navigator !== 'undefined' && ((navigator.hardwareConcurrency || 8) <= 2 || ((navigator as Navigator & {deviceMemory?:number}).deviceMemory ?? 8) <= 2);
  const lean = isLite();
  const measure = useCallback(() => {
    if (typeof window === 'undefined') return 1;
    return canvasDpr({mode, mobile, lean, weak, native: window.devicePixelRatio || 1,
      width: window.innerWidth, height: window.innerHeight, preview});
  }, [mode, mobile, lean, weak, preview]);
  const [ceiling, setCeiling] = useState(measure);
  const [factor, setFactor] = useState(1);
  const [probeDpr] = useState(() => !preview && typeof location !== 'undefined' ? probeQuery(location.search)?.dpr : null);
  useEffect(() => {
    const resize = () => setCeiling(measure());
    resize();
    window.addEventListener('resize', resize);
    return () => window.removeEventListener('resize', resize);
  }, [measure]);

  const adaptive = mobile && mode === 'auto' && !preview && probeDpr == null;
  const floor = Math.min(ceiling, weak ? 1.25 : 1.5);
  const dpr = probeDpr ?? (adaptive ? floor + (ceiling - floor) * factor : ceiling);
  const saver = mode === 'saver' || (!mobile && lean);
  return <Canvas {...props} dpr={dpr} gl={{alpha: !preview, antialias: !saver, powerPreference: saver ? 'low-power' : mobile && mode === 'auto' ? 'default' : 'high-performance'}}>
    {adaptive && <PerformanceMonitor factor={1} step={0.5} ms={600} iterations={8} threshold={0.75}
      bounds={frameBounds} onChange={result => setFactor(result.factor)} />}
    {children}
  </Canvas>;
}

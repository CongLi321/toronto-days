'use client';
// 头顶的小绿灯：此刻在场的人头上都有一盏——别的在线玩家、街上和楼里可互动的居民。
// 屏幕上大小恒定（和名字牌一样是贴图 Sprite），永远画在最上面，隔着楼也看得见那里有人。
import { useMemo } from 'react';
import { useThree } from '@react-three/fiber';
import { wasDrag } from './camInput';
import * as THREE from 'three';

let neighbour: THREE.CanvasTexture | null = null;
let shared: THREE.CanvasTexture | null = null;
/** 一张绿色的圆点贴图：中间亮、外面一圈柔和的光晕。所有绿灯共用这一张（标了 keep，换场景的时候不释放） */
function neighbourTex() {
  if (neighbour) return neighbour;
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const g = c.getContext('2d')!;
  g.translate(32,32); g.rotate(Math.PI / 4);
  g.fillStyle = '#fff'; g.fillRect(-13,-13,26,26);
  g.fillStyle = '#8860d2'; g.fillRect(-10,-10,20,20);
  neighbour = new THREE.CanvasTexture(c); neighbour.colorSpace = THREE.SRGBColorSpace;
  neighbour.userData.keep = true;
  return neighbour;
}
export function dotTex(): THREE.CanvasTexture {
  if (shared) return shared;
  const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d')!;
  const halo = g.createRadialGradient(32, 32, 6, 32, 32, 31); halo.addColorStop(0, 'rgba(46,213,115,.55)'); halo.addColorStop(1, 'rgba(46,213,115,0)');
  g.fillStyle = halo; g.fillRect(0, 0, 64, 64);
  g.fillStyle = '#ffffff'; g.beginPath(); g.arc(32, 32, 15, 0, Math.PI * 2); g.fill();
  g.fillStyle = '#22c55e'; g.beginPath(); g.arc(32, 32, 12.5, 0, Math.PI * 2); g.fill();
  shared = new THREE.CanvasTexture(c); shared.colorSpace = THREE.SRGBColorSpace; shared.userData.keep = true; return shared;
}
/** 绿灯在屏幕上多大（像素，连光晕） */
export const ONLINE_DOT_PX = 26;

export default function OnlineDot({ position, ai = false, px = ONLINE_DOT_PX, onClick }: { position: [number, number, number]; ai?: boolean; px?: number; onClick?: () => void }) {
  const { camera, size } = useThree(); const tex = useMemo(() => ai ? neighbourTex() : dotTex(), [ai]);
  const fov = (camera as THREE.PerspectiveCamera).fov || 45, s = (px / size.height) * 2 * Math.tan((fov * Math.PI) / 360);
  return <sprite name={ai ? "ai-neighbour" : "online-dot"} onClick={onClick ? (e) => { e.stopPropagation(); if (!wasDrag()) onClick(); } : undefined} position={position} scale={[s, s, 1]} renderOrder={10}><spriteMaterial map={tex} sizeAttenuation={false} depthTest={false} depthWrite={false} transparent /></sprite>;
}

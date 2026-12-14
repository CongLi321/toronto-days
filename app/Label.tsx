'use client';
import { useEffect, useMemo, useRef } from 'react';
import { useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { nameTags } from './shot';

const STYLE = {
  lab: { bg: 'rgba(255,255,255,.95)', fg: '#2b2540' },
  big: { bg: 'rgba(255,255,255,.97)', fg: '#1f2433' },
  go: { bg: '#16864f', fg: '#ffffff' },
  tag: { bg: 'rgba(255,255,255,.95)', fg: '#1f2433' },
  area: { bg: 'rgba(214,48,49,.88)', fg: '#ffffff' },
  /** Road, river and lake names on the city map: plain text, no box (drawn separately below) */
  road: { bg: 'transparent', fg: '#343e4e' },
  /** 我的地方（我的出租屋、我买下的小楼）：绿底白字 */
  mine: { bg: '#12a05c', fg: '#ffffff' },
  /** Map markers: a white pill with an icon and a name (districts, landmarks when zoomed in) */
  pill: { bg: '#ffffff', fg: '#1f2433' },
  /** Map markers: a round white bubble with just an icon (landmarks from far away) */
  bubble: { bg: '#ffffff', fg: '#1f2433' },
};

/** 浮在 3D 物体上方、屏幕上大小恒定的文字标签（贴图 Sprite，不用 DOM） */
export default function Label({ position, text, kind = 'lab', px = 24, onClick, dot = false, ui = false, icon }: {
  /** an emoji drawn before the text (pill) or alone (bubble) */ icon?: string;
  position: [number, number, number]; text: string; kind?: keyof typeof STYLE; px?: number; onClick?: () => void;
  /** 名字前面亮一盏小绿灯：这个人此刻在场（在线的玩家、街上和楼里的居民） */ dot?: boolean;
  /** 界面上的小标（屋里家具上方“能做什么”的图标）：不是画面里的东西，拍分享图的时候和带绿灯的名字牌一起藏起来 */ ui?: boolean;
}) {
  const { camera, size } = useThree();
  const { tex, aspect } = useMemo(() => {
    const c = document.createElement('canvas'); const g = c.getContext('2d')!;
    if (kind === 'bubble' || kind === 'pill') {
      /* a soft drop shadow under a white shape; the icon is an emoji drawn by the system font */
      const H = 64, font2 = '600 27px "Plus Jakarta Sans","Segoe UI","PingFang SC",sans-serif', emoji = '32px "Segoe UI Emoji","Apple Color Emoji","Noto Color Emoji",sans-serif';
      g.font = font2; const tw = kind === 'pill' ? Math.ceil(g.measureText(text).width) : 0, iw = icon ? 40 : 0;
      const W = kind === 'bubble' ? H : tw + iw + 38; c.width = W + 8; c.height = H + 10;
      g.shadowColor = 'rgba(20,24,40,.28)'; g.shadowBlur = 6; g.shadowOffsetY = 3; g.fillStyle = '#ffffff'; g.beginPath(); g.roundRect(4, 3, W, H - 8, (H - 8) / 2); g.fill(); g.shadowColor = 'transparent';
      g.textBaseline = 'middle';
      if (icon) { g.font = emoji; g.textAlign = 'center'; g.fillText(icon, kind === 'bubble' ? 4 + W / 2 : 4 + 16 + 16, 3 + (H - 8) / 2 + 2); }
      if (kind === 'pill') { g.font = font2; g.fillStyle = '#1f2433'; g.textAlign = 'left'; g.fillText(text, 4 + 18 + iw, 3 + (H - 8) / 2 + 2); }
      const t2 = new THREE.CanvasTexture(c); t2.colorSpace = THREE.SRGBColorSpace; return { tex: t2, aspect: c.width / c.height };
    }
    if (kind === 'area') {
      /* neighbourhood names: no box, pale spaced capitals lying over the map */
      const font3 = '800 30px "Plus Jakarta Sans","Segoe UI",sans-serif', up = text.toUpperCase().split('').join('\u200a');
      g.font = font3; const W = Math.ceil(g.measureText(up).width) + 24; c.width = W; c.height = 46; g.font = font3; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.lineWidth = 5; g.strokeStyle = 'rgba(40,60,40,.35)'; g.strokeText(up, W / 2, 24); g.fillStyle = 'rgba(255,255,255,.88)'; g.fillText(up, W / 2, 24);
      const t3 = new THREE.CanvasTexture(c); t3.colorSpace = THREE.SRGBColorSpace; return { tex: t3, aspect: W / 46 };
    }
    if (kind === 'road') {
      /* road, river and lake names: no box, small dark italic letters with a pale halo. They cannot be tapped — only boxed markers (pill, bubble, tag) can be entered */
      const font4 = 'italic 600 26px "Plus Jakarta Sans","Segoe UI",sans-serif';
      g.font = font4; const W = Math.ceil(g.measureText(text).width) + 20; c.width = W; c.height = 40; g.font = font4; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.lineWidth = 5; g.lineJoin = 'round'; g.strokeStyle = 'rgba(255,255,255,.8)'; g.strokeText(text, W / 2, 21); g.fillStyle = 'rgba(52,62,78,.92)'; g.fillText(text, W / 2, 21);
      const t4 = new THREE.CanvasTexture(c); t4.colorSpace = THREE.SRGBColorSpace; return { tex: t4, aspect: W / 40 };
    }
    const font = '600 28px "Plus Jakarta Sans","Segoe UI","PingFang SC",sans-serif';
    const pad = dot ? 30 : 0; /* 绿灯占的宽度 */
    g.font = font; const w = Math.ceil(g.measureText(text).width) + 36 + pad, h = 52; c.width = w; c.height = h;
    const s = STYLE[kind]; g.fillStyle = s.bg; g.beginPath(); g.roundRect(1, 1, w - 2, h - 2, 22); g.fill();
    if (dot) { const glow = g.createRadialGradient(28, h / 2, 4, 28, h / 2, 17); glow.addColorStop(0, 'rgba(34,197,94,.5)'); glow.addColorStop(1, 'rgba(34,197,94,0)'); g.fillStyle = glow; g.fillRect(8, 6, 40, h - 12); g.fillStyle = '#22c55e'; g.beginPath(); g.arc(28, h / 2, 9, 0, Math.PI * 2); g.fill(); }
    g.font = font; g.fillStyle = s.fg; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, (w + pad) / 2, h / 2 + 2);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return { tex: t, aspect: w / h };
  }, [text, kind, dot, icon]);
  // 标签消失或者文字变了：把旧的那张贴图释放掉
  useEffect(() => () => tex.dispose(), [tex]);
  /* 带绿灯的名字牌和界面上的小标记到 shot.ts 的名单里：拍分享图的那一帧要把它们藏起来 */
  const me = useRef<THREE.Sprite>(null);
  useEffect(() => { const s = me.current; if (!(dot || ui) || !s) return; nameTags.add(s); return () => { nameTags.delete(s); }; }, [dot, ui]);
  const fov = (camera as THREE.PerspectiveCamera).fov || 45;
  const sy = (px / size.height) * 2 * Math.tan((fov * Math.PI) / 360);
  return (
    <sprite ref={me} position={position} scale={[sy * aspect, sy, 1]} center={[0.5, 0]} renderOrder={10}
      onClick={onClick ? (e) => { e.stopPropagation(); onClick(); } : undefined}
      onPointerOver={onClick ? () => { document.body.style.cursor = 'pointer'; } : undefined}
      onPointerOut={onClick ? () => { document.body.style.cursor = ''; } : undefined}>
      <spriteMaterial map={tex} sizeAttenuation={false} depthTest={false} transparent />
    </sprite>
  );
}

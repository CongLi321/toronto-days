'use client';
// 头像：一个圆，里面是这个人的上半身（portrait.ts 拍的）；图还没拍好的时候，先用衣服的颜色做底、写名字的头一个字。
import type { CSSProperties } from 'react';
import { PALETTE, unpackLook } from './Person';
import { usePortrait } from './portrait';

export default function Face({ look, name, className, style }: { look: number; name: string; className?: string; style?: CSSProperties }) {
  const url = usePortrait(look), shirt = PALETTE.shirt[unpackLook(look).shirt] || '#5b8fd0';
  return (
    <span className={className} style={{ background: url ? 'linear-gradient(170deg,#eaf3ff,#cfe0f5)' : shirt, overflow: 'hidden', ...style }}>
      {url ? <img className="face-img" src={url} alt="" draggable={false} /> : [...(name || 'T')][0]}
    </span>
  );
}

'use client';
import { useEffect, useMemo } from 'react';
import { useLoader } from '@react-three/fiber';
import * as THREE from 'three';
import { wasDrag } from './camInput';
import { galleryAtlas, galleryWorks, selectArtwork } from './galleryWorks';
import type { RoomPlan } from './roomKit';

export default function GalleryHang({plan}: {plan: RoomPlan}) {
  const atlas = useLoader(THREE.TextureLoader, galleryAtlas);
  const geometry = useMemo(() => {
    atlas.colorSpace = THREE.SRGBColorSpace;
    const pos: number[] = [], uv: number[] = [], indices: number[] = [];
    galleryWorks.forEach((_, i) => {
      const top = i < 4, x = (top ? i - 1.5 : i - 6) * 2.55, y = top ? 4.13 : 1.93;
      const col = i % 3, row = Math.floor(i / 3), u = col / 3, v = 1 - row / 3, inset = .0018;
      pos.push(x-1.14,y-.76,0, x+1.14,y-.76,0, x+1.14,y+.76,0, x-1.14,y+.76,0);
      uv.push(u+inset,v-1/3+inset,u+1/3-inset,v-1/3+inset,u+1/3-inset,v-inset,u+inset,v-inset);
      const j = 4*i; indices.push(j,j+1,j+2,j,j+2,j+3);
    });
    const g = new THREE.BufferGeometry();
    g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3)); g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2)); g.setIndex(indices);
    return g;
  },[atlas]);
  useEffect(() => () => geometry.dispose(), [geometry]);
  const base = plan.items.find(it => it.n === 'gallery wall')?.parts[0];
  if (!base) return null;
  return <mesh name="gallery:works" geometry={geometry} position={[base.p[0],0,base.p[2]+.56]} onClick={e=>{
    e.stopPropagation();
    if (!wasDrag() && e.faceIndex != null) selectArtwork(Math.floor(e.faceIndex/2));
  }}><meshBasicMaterial map={atlas} toneMapped={false}/></mesh>;
}

'use client';
import { useEffect, useMemo } from 'react';
import * as THREE from 'three';
import {beachUmbrellas,coastUmbrella} from './rooms/woodbineCoast';

// World-space colours span both the playable beach and its horizon, including at grazing angles.
function shorelineGeometry() {
  const rows: [number,string][]=[[-360,'#aad1e1'],[-100,'#91bdd4'],[-38,'#78b2ce'],[-12,'#80c1d3'],
    [-4,'#9cd5d8'],[-2.98,'#b5d4c9'],[-2.69,'#e1e8d6'],[-2.56,'#e9ecdc'],
    [-2.49,'#c6b38f'],[-2.11,'#d6c29a'],[-1.48,'#e5d0a8'],[18,'#e4cdab'],[90,'#d9c6a6']];
  const pts:number[]=[],colors:number[]=[],uv:number[]=[],idx:number[]=[];
  const n=256;
  for(let row=0;row<rows.length;row++){
    const [z,hex]=rows[row], base=new THREE.Color(hex);
    for(let i=0;i<=n;i++){
      const x=(i/n-.5)*520, curve=.46*Math.sin(x*.12)+.21*Math.sin(x*.37);
      const shoreZ=z+curve*Math.exp(-Math.abs(z+2.6)/9);
      pts.push(x,-.002,shoreZ);uv.push(x/5,shoreZ/5);colors.push(base.r,base.g,base.b);
      if(row&&i<n){const k=row*(n+1)+i;idx.push(k,k+1,k-n-1,k+1,k-n,k-n-1);}
    }
  }
  const g=new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.Float32BufferAttribute(pts,3));
  g.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
  g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.setIndex(idx);
  return g;
}
function grain(){
  const c=document.createElement('canvas');c.width=c.height=256;
  const g=c.getContext('2d')!, img=g.createImageData(256,256);
  let seed=8127;
  for(let i=0;i<img.data.length;i+=4){
    seed=(Math.imul(seed,1664525)+1013904223)>>>0;
    const value=238+(seed>>>28);
    img.data.set([value,value,value,255],i);
  }
  g.putImageData(img,0,0);
  const t=new THREE.CanvasTexture(c);
  t.wrapS=t.wrapT=THREE.RepeatWrapping;t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=4;return t;
}
function parasolCanopies(){
  const xyz:number[]=[],rgb:number[]=[];
  const umbrellas=[...beachUmbrellas.map(u=>({...u,height:2.45,r:1.26})),
    ...Array.from({length:22},(_,i)=>({...coastUmbrella(i),height:1.95,r:1.04}))];
  for(const {x,z,color,height,r} of umbrellas)for(let i=0;i<12;i++){
    const at=(k:number,rad:number,y:number)=>[x+rad*Math.cos(k*Math.PI/6),height+y,z+rad*Math.sin(k*Math.PI/6)];
    const sector=new THREE.Color(i%2?'#faf2de':color);
    const a=at(i,.53*r,-.06),b=at(i+1,.53*r,-.06),e=at(i,r,-.39),f=at(i+1,r,-.39);
    for(const pt of [[x,height,z],a,b,a,e,f,a,f,b]){xyz.push(...pt);rgb.push(sector.r,sector.g,sector.b);}
  }
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(xyz,3));
  g.setAttribute('color',new THREE.Float32BufferAttribute(rgb,3));g.computeVertexNormals();return g;
}
export default function WoodbineGround(){
  const geometry=useMemo(shorelineGeometry,[]), texture=useMemo(grain,[]), parasols=useMemo(parasolCanopies,[]);
  useEffect(()=>()=>{geometry.dispose();texture.dispose();parasols.dispose();},[geometry,texture,parasols]);
  return <><mesh name="striped-parasols" geometry={parasols}><meshBasicMaterial vertexColors side={THREE.DoubleSide}/></mesh>
  <mesh name="woodbine-lakeshore" geometry={geometry}>
    <meshBasicMaterial vertexColors map={texture} side={THREE.DoubleSide}/>
  </mesh></>;
}


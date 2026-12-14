'use client';
import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';

/** Fractions of one lap, written by the timing console and read by the two riders. */
export const riding = { active:false, progress:0, ghost:null as number|null };
function point(a:number,lane:number):[number,number,number] {
  const bank=.24+.81*Math.cos(a)**2;
  return [(6.05+2.8*lane)*Math.cos(a),.22+lane*bank,-2.8+(2.8+2.35*lane)*Math.sin(a)];
}
function buildTrack() {
  const vertices:number[]=[], colours:number[]=[];
  const band=(start:number,end:number,colour:string)=>{
    const c=new THREE.Color(colour);
    for(let i=0;i<96;i++){
      const a=i*Math.PI/48,b=(i+1)*Math.PI/48;
      const corners=[point(a,start),point(b,start),point(a,end),point(b,end)];
      for(const idx of [0,1,2,2,1,3]) {vertices.push(...corners[idx]); colours.push(c.r,c.g,c.b);}
    }
  };
  band(0,.16,'#81c3d1');
  for(let i=0;i<24;i++) band(.16+.84*i/24,.16+.84*(i+1)/24,['#d6ae75','#e6c694','#dbba86'][i%3]);
  for(const [lane,colour] of [[.23,'#333d40'],[.34,'#b94343'],[.61,'#397caa'],[.983,'#f3e7d0']] as const){
    const c=new THREE.Color(colour);
    for(let i=0;i<96;i++){
      const a=i*Math.PI/48,b=(i+1)*Math.PI/48;
      for(const [angle,l] of [[a,lane],[b,lane],[a,lane+.012],[a,lane+.012],[b,lane],[b,lane+.012]]){
        const [x,y,z]=point(angle,l); vertices.push(x,y+.012,z); colours.push(c.r,c.g,c.b);
      }
    }
  }
  const geo=new THREE.BufferGeometry();
  geo.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));
  geo.setAttribute('color',new THREE.Float32BufferAttribute(colours,3));
  geo.computeVertexNormals();return geo;
}
function Rider({ghost=false}:{ghost?:boolean}){
  const ref=useRef<THREE.Group>(null);
  useFrame(()=>{
    if(!ref.current)return;
    ref.current.visible=!ghost || (riding.active && riding.ghost!==null);
    const f=ghost?riding.ghost||0:riding.progress, lane=ghost?.61:.37;
    const a=Math.PI/2+f*Math.PI*2;
    ref.current.position.set(...point(a,lane));
    ref.current.rotation.y=Math.atan2(-(6.05+2.8*lane)*Math.sin(a),(2.8+2.35*lane)*Math.cos(a));
  });
  return <group ref={ref} scale={.77}>
    {[-.43,.43].map(z=><mesh key={z} position={[0,.27,z]} rotation={[0,Math.PI/2,0]}><torusGeometry args={[.25,.039,6,16]}/><meshStandardMaterial color="#31383b"/></mesh>)}
    <mesh position={[0,.39,0]} rotation={[.38,0,0]}><boxGeometry args={[.075,.12,.86]}/><meshStandardMaterial color="#eab856"/></mesh>
    <mesh position={[0,.75,.05]} rotation={[.56,0,0]}><capsuleGeometry args={[.14,.28,3,7]}/><meshStandardMaterial color={ghost?'#e7ae43':'#237a93'}/></mesh>
    <mesh position={[0,.98,.25]}><sphereGeometry args={[.13,8,6]}/><meshStandardMaterial color={ghost?'#f9d376':'#e5f6f3'}/></mesh>
  </group>;
}
export default function MiltonTrack(){
  const geometry=useMemo(buildTrack,[]);
  useEffect(()=>()=>geometry.dispose(),[geometry]);
  return <group name="Milton timber velodrome"><mesh geometry={geometry}><meshStandardMaterial vertexColors side={THREE.DoubleSide} roughness={.79}/></mesh>
    <mesh position={[0,.393,1.35]} rotation={[-.103,0,0]}><boxGeometry args={[.10,.035,1.75]}/><meshStandardMaterial color="#faf4e5"/></mesh>
    <Rider/><Rider ghost/></group>;
}


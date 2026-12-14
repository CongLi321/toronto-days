'use client';
import { useEffect, useMemo } from 'react';
import * as THREE from 'three';
import { SceneryParts } from './RoomBeyond';
import { bx, type Part } from './roomKit';
import { baseballField, crowdArt, mapleCourt, stadiumScreen } from './stadiumArt';
import type { Stadium } from './rooms/stadiumDistrict';

type Point = [number, number, number];
const steps = 128;

// The same perimeter indexes the seating decks, concourses and outside cladding.
function rim(venue: Stadium, i: number, spread: number, y: number): Point {
  const a=i/steps*2*Math.PI, x=Math.cos(a), z=Math.sin(a), p=venue==='raptors'?.43:.66;
  return [Math.sign(x)*Math.pow(Math.abs(x),p)*(19.5+spread), y,
    Math.sign(z)*Math.pow(Math.abs(z),p)*((venue==='raptors'?14.5:18)+spread)];
}

function band(venue: Stadium, start: number, y0: number, finish: number, y1: number, repeat=1, openFront=false) {
  const xyz:number[]=[], uv:number[]=[], indices:number[]=[];
  let distance=0;
  const points=Array.from({length:steps+1},(_,i)=>rim(venue,i,start,y0));
  const u=points.map((p,i)=>{if(i)distance+=Math.hypot(p[0]-points[i-1][0],p[2]-points[i-1][2]);return distance;});
  points.forEach((p,i)=>{
    xyz.push(...p,...rim(venue,i,finish,y1)); const tx=u[i]/distance*repeat; uv.push(tx,0,tx,1);
    if(i<steps && (!openFront || rim(venue,i,0,0)[2]<7)){const j=i*2;indices.push(j,j+1,j+2,j+1,j+3,j+2);}
  });
  const geo=new THREE.BufferGeometry();
  geo.setAttribute('position',new THREE.Float32BufferAttribute(xyz,3));geo.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
  geo.setIndex(indices);geo.computeVertexNormals();return geo;
}

function girder(a:Point,b:Point,w:number,color:string):Part {
  const dx=b[0]-a[0],dy=b[1]-a[1],dz=b[2]-a[2],d=Math.hypot(dx,dy,dz);
  return {g:'box',p:[(a[0]+b[0])/2,(a[1]+b[1])/2,(a[2]+b[2])/2],s:[w,w,d],c:color,rx:-Math.asin(dy/d),ry:Math.atan2(dx,dz)};
}

function stadiumSteel(venue:Stadium):Part[] {
  const steel:Part[]=[];
  for(let k=0;k<32;k++){
    const p=rim(venue,k*4,10,10.6), next=rim(venue,(k+1)*4,10,10.6);
    steel.push(girder(p,next,.25,'#bfc8cf'));
    if(k%2===0 && p[2]<12){
      const [x,,z]=p, yaw=Math.atan2(x,z);
      steel.push(bx(x,10.6,z,.16,1.4,.16,'#687582'),bx(x,12,z,2.45,.38,.36,'#505963',{ry:yaw}),
        bx(x-.2*Math.sin(yaw),12.03,z-.2*Math.cos(yaw),2.34,.29,.06,'#fff5d6',{ry:yaw,glow:true}));
    }
  }
  if(venue==='raptors'){
    for(const s of [-1,1]){
      steel.push(girder([-25,15,s*12],[25,15,s*12],.12,'#777e89'));
      for(const x of [-3,3]) steel.push(girder([x,8.88,s*2],[x,15,s*12],.055,'#464e56'));
    }
  }else{
    // The open movable roof parks behind left field. The steel ribs follow the vaulted panels.
    const roofStart=steel.length;
    const roof=(t:number,z:number):Point=>[-31+49*t,10.8+10*Math.sin(Math.PI*t),z];
    const bays=22;
    for(let j=0;j<=4;j++){
      const z=-18.5-j*2.6;
      for(let i=0;i<bays;i++){
        const t=i/bays, u=(i+1)/bays, a=roof(t,z), b=roof(u,z);
        const low:Point=[a[0],a[1]-.92,a[2]], lowB:Point=[b[0],b[1]-.92,b[2]];
        steel.push(girder(a,b,.14,'#c6d4df'),girder(low,lowB,.1,'#8c9ca9'),girder(low,b,.08,'#a4b1bc'));
        if(j<4){
          const skin=girder(a,b,.1,j%2?'#9aadc6':'#a6b9d0');
          skin.s=[skin.s[2]+.06,.16,2.64];skin.p[2]-=1.3;skin.p[1]+=.16;
          skin.rx=0;skin.ry=0;skin.rz=Math.atan2(b[1]-a[1],b[0]-a[0]);steel.push(skin);
          if(i%2===0)steel.push(girder(low,roof(t,z-2.6),.095,'#8a9ba9'));
        }
      }
    }
    const angle=.57;
    for(const part of steel.slice(roofStart)){
      const [x,,z]=part.p;
      part.p[0]=x*Math.cos(angle)+z*Math.sin(angle);
      part.p[2]=z*Math.cos(angle)-x*Math.sin(angle);
      part.ry=(part.ry||0)+angle;
    }
    steel.push(bx(-6.5,4,-19.6,.35,5,.35,'#475765'),bx(3.5,4,-19.6,.35,5,.35,'#475765'),
      bx(-1.5,8.3,-19.8,14,5.2,.48,'#162b42'));
  }
  return steel;
}

export default function StadiumView({venue}:{venue:Stadium}){
  const hoops=venue==='raptors';
  const art=useMemo(()=>({fans:crowdArt(venue),board:stadiumScreen(venue),court:hoops?mapleCourt():baseballField()}),[venue,hoops]);
  const steel=useMemo(()=>stadiumSteel(venue),[venue]);
  const rings=useMemo(()=>{
    const team=hoops?'#a9213f':'#2464a2', structure='#58616b';
    return [
      {g:band(venue,0,-.22,0,.65),c:team},
      {g:band(venue,0,.65,4.6,4.2,12),crowd:true},
      {g:band(venue,4.6,4.2,5.1,4.23),c:'#979da1'},
      {g:band(venue,5.1,4.23,5.1,5.22),c:'#27333f'},
      {g:band(venue,5.1,5.22,5.1,5.65),c:team},
      {g:band(venue,5.1,5.65,10,10.3,16),crowd:true},
      {g:band(venue,10,10.3,10.4,10.5),c:'#9caab4'},
      {g:band(venue,10.4,10.5,10.4,-.24),c:structure},
      ...(hoops?[{g:band(venue,10.4,10.5,10.4,13.3,1,true),c:'#30343b'},
        {g:band(venue,10.4,13.3,6.1,13.0,1,true),c:'#49515b'},
        {g:band(venue,6.1,13,6.1,12.85,1,true),c:'#d1d2cf'}]:[])
    ];
  },[venue,hoops]);
  useEffect(()=>()=>{art.fans.dispose();art.board.dispose();art.court.dispose();},[art]);
  useEffect(()=>()=>rings.forEach(r=>r.g.dispose()),[rings]);
  const faces: [Point, number, number][] = hoops ? [
    [[0,7.28,2.22],0,6.25],[[0,7.28,-2.22],Math.PI,6.25],
    [[3.17,7.28,0],Math.PI/2,4.36],[[-3.17,7.28,0],-Math.PI/2,4.36]
  ] : [[[-1.5,10.9,-19.54],0,13.6]];
  return <group name={hoops?'scotiabank-arena-bowl':'rogers-centre-bowl'}>
    {rings.map((r,i)=><mesh key={i} geometry={r.g}>
      <meshBasicMaterial map={r.crowd?art.fans:null} color={r.c||'white'} side={THREE.DoubleSide}/>
    </mesh>)}
    <SceneryParts parts={steel} name={hoops?'arena-lighting-rig':'open-retractable-roof'}/>
    {faces.map(([p,angle,w],i)=><mesh key={i} name="stadium-video-screen" position={p} rotation={[0,angle,0]}>
      <planeGeometry args={[w,hoops?2.72:4.88]}/><meshBasicMaterial map={art.board} toneMapped={false}/>
    </mesh>)}
    <mesh name={hoops?"raptors-maple-court":"blue-jays-diamond"} position={[0,.083,0]} rotation={[-Math.PI/2,0,0]} receiveShadow>
      <planeGeometry args={hoops?[27.95,14.95]:[36,32]}/><meshLambertMaterial map={art.court}/>
    </mesh>
  </group>;
}


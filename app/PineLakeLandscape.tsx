'use client';
import { useEffect, useMemo } from 'react';
import * as THREE from 'three';

type V = [number,number,number];
function lakeLandform(){
  const xyz:number[]=[],colors:number[]=[];
  const tri=(a:V,b:V,c:V,ca:THREE.Color,cb=ca,cc=ca)=>{
    xyz.push(...a,...b,...c);colors.push(ca.r,ca.g,ca.b,cb.r,cb.g,cb.b,cc.r,cc.g,cc.b);
  };
  const palette=(hex:string,shade:number)=>new THREE.Color(hex).multiplyScalar(shade);
  const noise=(i:number)=>{const h=Math.sin(i*73.71+19.5)*7423.31;return h-Math.floor(h);};
  const ledge=(x:number)=>-6.9-.55*Math.sin(x*.41)-.63*Math.sin(x*.17);
  const bank=(x:number)=>-39-9*Math.sin(.065*x+.5)-6*Math.cos(x*.111);
  // Columns run from the walkable rock shelf to the far ridge. The whole cove shares one mesh.
  const col=(x:number,i:number):V[]=>{
    const z=bank(x),crest=5+15*Math.exp(-((x+28)**2)/245)+3*Math.sin(x*.16)+1.7*noise(i);
    return [[x,-.02,-5.99],[x,-.13,ledge(x)],[x,-.19,ledge(x)-.42],
      [x,-.21,ledge(x)-3.3],[x,-.21,z+3.2],[x,-.21,z+.3],[x,.24,z],[x,1.9+noise(i)*1.1,z-4],
      [x,crest*.66,z-8],[x,crest,z-14],[x,crest*.64,z-23],[x,crest*.55+3,z-38]];
  };
  const shades=['#a49b88','#adc0a6','#79aca0','#347d87','#508e91','#c2be9b','#879271','#979387','#b6ad99','#848a78','#85968a'];
  const cells=100;
  for(let i=0;i<cells;i++){
    const x=(i-cells/2)*2.6,a=col(x,i),b=col(x+2.6,i+1);
    for(let j=0;j<a.length-1;j++){
      if(j>=1 && j<=5){
        const water=['#b3b49c','#a8bda3','#78a99b','#3d8587','#367b83','#71a199','#c2be9b'];
        const near=palette(water[j],1),far=palette(water[j+1],1);
        tri(a[j],b[j],a[j+1],near,near,far);tri(b[j],b[j+1],a[j+1],near,far,far);
        continue;
      }
      const crag=j>=7;
      const color=palette(shades[j],crag?.84+.19*noise(i*13+j):1);
      tri(a[j],b[j],a[j+1],color);tri(b[j],b[j+1],a[j+1],crag?color.clone().multiplyScalar(.90+.13*noise(i+j)):color);
    }
  }
  // A continuous shelf of sun-bleached granite runs under the player's feet and out to the cove.
  const shelf=(i:number,j:number):V=>[(i-29)*3.6+(j%2)*1.2,.012,-5.98+j*2.85];
  const stone=(i:number,j:number)=>palette('#b0ad9c',.82+.18*noise(i*17+j*43));
  for(let i=0;i<58;i++)for(let j=0;j<10;j++){
    const a=shelf(i,j),b=shelf(i+1,j),c=shelf(i,j+1),d=shelf(i+1,j+1);
    const sa=stone(i,j),sb=stone(i+1,j),sc=stone(i,j+1),sd=stone(i+1,j+1);
    tri(a,b,c,sa,sb,sc);tri(b,d,c,sb,sd,sc);
  }
  function boulder(x:number,y:number,z:number,w:number,h:number,d:number,seed:number){
    const edge:V[]=[],top:V[]=[],n=8;
    for(let i=0;i<n;i++){
      const a=i*Math.PI*2/n+.21, r=.88+.21*noise(seed+i);
      edge.push([x+Math.cos(a)*w*r,y-.13,z+Math.sin(a)*d*r]);
      top.push([x+Math.cos(a)*w*.62,y+h*(.53+.29*noise(seed+i+17)),z+Math.sin(a)*d*.63]);
    }
    for(let i=0;i<n;i++){
      const k=(i+1)%n,col=palette('#a9a394',.65+.34*noise(seed+2*i));
      tri(edge[i],edge[k],top[i],col);tri(edge[k],top[k],top[i],col);
      tri(top[i],top[k],[x-w*.13,y+h,z+d*.06],palette('#b9b29f',.83+.18*noise(i+seed)));
    }
  }
  boulder(3.6,-.19,-17,3.1,2.05,2.0,319);boulder(-10,-.21,-25,1.2,.62,.95,80);
  boulder(6.1,-.2,-17.6,.78,.44,.67,26);
  for(let i=0;i<70;i++){
    const x=(noise(i+270)-.5)*52,z=-5.7+noise(i+390)*11;
    const w=.045+noise(i+92)*.15;
    boulder(x,.014,z,w,.028+w*.14,w*.62,400+i);
  }
  for(let i=0;i<105;i++){
    const x=(i%45-22)*2.65+noise(i)*1.8,z=bank(x);
    boulder(x,.08,z-1.8+noise(i+9)*3.3,.35+noise(i)*1.4,.25+noise(i+12),.55+noise(i+33),i*7);
  }
  function pine(x:number,y:number,z:number,h:number,seed:number){
    const brown=palette('#745e4a',1);
    for(let i=0;i<5;i++){
      const a=i*2*Math.PI/5,b=(i+1)*2*Math.PI/5;
      const pa:V=[x+Math.cos(a)*h*.024,y,z+Math.sin(a)*h*.024],pb:V=[x+Math.cos(b)*h*.024,y,z+Math.sin(b)*h*.024];
      tri(pa,pb,[x,y+h*.84,z],brown);
    }
    for(let level=0;level<3;level++)for(let i=0;i<7;i++){
      const angle=(i:number)=>i*2*Math.PI/7+seed*.47+level*.39;
      const r=h*(.18-level*.035),base=y+h*(.20+level*.21);
      const at=(i:number):V=>[x+r*Math.cos(angle(i)),base+h*.037*noise(i+seed),z+r*Math.sin(angle(i))];
      tri(at(i),at(i+1),[x+.05*level,y+h*(.62+level*.19),z],palette(['#33584e','#42685a','#507362'][level],.81+.25*noise(seed+i)));
    }
  }
  for(let i=0;i<175;i++){
    const x=(i%64-32)*1.7+noise(i)*2,depth=noise(i*9)*3;
    pine(x,.56+depth*.39,bank(x)-1-depth*1.5,2+noise(i+42)*4.6,i);
  }
  for(const [x,z,h] of [[-17,-2,5.2],[15,-4,4.4],[18,1,5.1],[-22,1,6],[22,7,4.3],[-27,6,5.8]])pine(x,0,z,h,x+91);
  // Very short, broken glints keep the rock and the float legible on a small screen.
  const ripple=palette('#85b5b1',1);
  for(let i=0;i<475;i++){
    const x=(noise(i*3)-.5)*135,z=bank(x)+4+noise(i+324)*(ledge(x)-bank(x)-5);
    const w=.12+noise(i+532)*.74;
    tri([x,-.195,z],[x+w,-.195,z+.025],[x+.23*w,-.195,z+.06],ripple);
  }
  const geom=new THREE.BufferGeometry();geom.setAttribute('position',new THREE.Float32BufferAttribute(xyz,3));
  geom.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));geom.computeVertexNormals();return geom;
}
export default function PineLakeLandscape(){
  const g=useMemo(lakeLandform,[]);useEffect(()=>()=>g.dispose(),[g]);
  return <mesh name="pine-ridge-cove" geometry={g}><meshBasicMaterial vertexColors side={THREE.DoubleSide}/></mesh>;
}


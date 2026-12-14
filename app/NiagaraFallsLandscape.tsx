'use client';
import {useEffect,useMemo} from 'react';
import {useFrame} from '@react-three/fiber';
import * as THREE from 'three';
import {fallsLip} from './rooms/niagara';

type Point=[number,number,number];
const noise=(i:number)=>{const v=Math.sin(i*43.171+2.37)*7893.63;return v-Math.floor(v);};
function makeTerrain(){
  const xyz:number[]=[],rgb:number[]=[];
  function tri(a:Point,b:Point,c:Point,color:string,brightness=1){
    const tint=new THREE.Color(color).multiplyScalar(brightness);
    xyz.push(...a,...b,...c);for(let i=0;i<3;i++)rgb.push(tint.r,tint.g,tint.b);
  }
  function quad(a:Point,b:Point,c:Point,d:Point,color:string,factor=1){tri(a,b,c,color,factor);tri(c,b,d,color,factor);}
  // The crest and the broad upper river meet at exactly the same points.
  for(let i=0;i<104;i++){
    const [x,z]=fallsLip(i/104),[xx,zz]=fallsLip((i+1)/104);
    quad([x,.75,z],[xx,.75,zz],[x,.75,-82],[xx,.75,-82],'#337e7c');
  }
  // Whitecaps where the upper river gathers speed towards the lip.
  for(let i=0;i<540;i++){
    const x=(noise(i*7)-.5)*53.8,t=.5+Math.asin(x/27)/Math.PI;
    const lip=fallsLip(t)[1],z=lip-.8-noise(i+311)*(76+lip),length=.18+noise(i+51)*1.15;
    tri([x,.767,z],[x+.08,.767,z+length],[x+.18+noise(i+77)*.28,.767,z+length*.31],i%3?'#62a49a':'#a5c8b8');
  }
  // A stratified gorge wall on either side, then the drop immediately beneath the visitor railing.
  function cliff(edge:(t:number)=>[number,number],outer:(t:number)=>[number,number],n:number,top:number){
    const colors=['#687156','#93947b','#6d756c','#929181','#727b75','#827d70','#676c65','#526f62'];
    for(let i=0;i<n;i++){
      const [x,z]=edge(i/n),[xx,zz]=edge((i+1)/n),[ox,oz]=outer(i/n),[ex,ez]=outer((i+1)/n);
      quad([x,top,z],[xx,top,zz],[ox,top,oz],[ex,top,ez],'#789661',.97+.07*noise(i));
      for(let j=0;j<8;j++){
        const point=(t:number,h:number):Point=>{
          const [a,b]=edge(t/n),[outX,outZ]=outer(t/n);
          const inset=.013*Math.sin(h*1.7+t*.6)+.004*h;
          return [a+(outX-a)*inset,top-h*1.88+.20*Math.sin(t*.54+h*.8),b+(outZ-b)*inset];
        };
        quad(point(i,j),point(i+1,j),point(i,j+1),point(i+1,j+1),colors[j],.88+.17*noise(i*19+j));
      }
    }
  }
  for(const s of [-1,1])cliff(t=>[s*(27+t*70),-17+1.8*Math.sin(t*6)],t=>[s*(27+t*70),-82],29,.74);
  cliff(t=>[-73+146*t,-6.0],t=>[-73+146*t,6],52,-.29);
  // Break up the distant water with rock islands and a low wooded horizon.
  function mound(x:number,y:number,z:number,w:number,h:number,d:number,color:string,seed:number){
    for(let j=0;j<9;j++){const point=(k:number):Point=>[x+w*Math.cos(k*2*Math.PI/9),y,z+d*Math.sin(k*2*Math.PI/9)];
      tri(point(j),point(j+1),[x+.06*w,y+h,z-.12*d],color,.83+.26*noise(j+seed));}
  }
  function canopy(x:number,y:number,z:number,w:number,h:number,color:string,seed:number){
    const point=(j:number,level:number):Point=>{
      const a=j*2*Math.PI/8,radius=[.72,1,.61][level]*w*(.88+noise(seed+j)*.22);
      return [x+radius*Math.cos(a),y+h*[0,.46,.84][level],z+radius*.79*Math.sin(a)];
    };
    for(let j=0;j<8;j++){
      for(let l=0;l<2;l++)quad(point(j,l),point((j+1)%8,l),point(j,l+1),point((j+1)%8,l+1),color,.79+.12*l+.13*noise(seed+j));
      tri(point(j,2),point((j+1)%8,2),[x,y+h,z],color,1.05);
    }
  }
  for(let i=0;i<103;i++){
    const x=-102+(i%59)*3.55+noise(i)*3.2,z=-72-7*Math.floor(i/59)+4*Math.sin(i*.41);
    canopy(x,.74,z,2.6+noise(i*5)*2.3,1.8+noise(i)*2.8,i%3?'#537c62':'#769063',i+150);
  }
  for(const side of [-1,1])for(let i=0;i<27;i++){
    const z=-19-i*2.02,x=side*(29+1.5*Math.sin(i*.54)+noise(i)*2.9);
    mound(x,.75,z,4.8,.69,2.3,'#838978',820+i);
    if(i%2===0)canopy(x,.91,z,1.9+noise(i),1.0+noise(i*7)*1.4,'#67815c',i+900);
  }
  for(const [x,z,w] of [[-9,-49,3.4],[19,-60,4],[23,-46,1.4]]){
    mound(x,.74,z,w,.8,w*.44,'#93927a',7);mound(x,.95,z,w*.78,.9,w*.34,'#718a58',15);
  }
  const geom=new THREE.BufferGeometry();
  geom.setAttribute('position',new THREE.Float32BufferAttribute(xyz,3));geom.setAttribute('color',new THREE.Float32BufferAttribute(rgb,3));geom.computeBoundingSphere();return geom;
}

const randomField=`
float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float field(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);}
`;
const curtainVertex=`varying vec2 st;void main(){st=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`;
const curtainFragment=`uniform float clock;varying vec2 st;`+randomField+`
void main(){
 float t=clock*.53, v=st.y;
 float wide=field(vec2(st.x*62.+.15*sin(v*7.+st.x*11.),v*2.2-t));
 float thread=field(vec2(st.x*390.+wide*1.25,v*8.-t*4.));
 float broken=smoothstep(.34,.85,wide*.55+thread*.5);
 float white=clamp(.07+broken*.72+smoothstep(.12,.92,v)*.41,0.,1.);
 vec3 col=mix(vec3(.078,.41,.37),vec3(.91,.98,.94),white);
 col+=.09*exp(-pow((v-.065)/.036,2.));
 gl_FragColor=vec4(col,1.);
 #include <colorspace_fragment>
}`;
function makeCurtain(){
  const xyz:number[]=[],uv:number[]=[],indices:number[]=[];
  const stages=[[.0,.75,-.55],[.032,.74,-.08],[.075,.47,.23],[.17,-.62,.47],[.47,-4.72,.61],[1,-13.24,1.16]];
  for(let i=0;i<=140;i++){
    const t=i/140,[x,z]=fallsLip(t),a=(t-.5)*Math.PI;
    for(const [v,y,over] of stages){
      const depth=over+(v*.15)*noise(i);
      xyz.push(x-Math.sin(a)*depth,y,z+Math.cos(a)*depth);uv.push(t,v);
    }
    if(i)for(let j=0;j<stages.length-1;j++){const k=(i-1)*stages.length+j,l=k+stages.length;indices.push(k,l,k+1,k+1,l,l+1);}
  }
  const geom=new THREE.BufferGeometry();geom.setIndex(indices);
  geom.setAttribute('position',new THREE.Float32BufferAttribute(xyz,3));geom.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));return geom;
}
// One transparent draw for the whole plume. Corners expand in camera space and stay soft at every orbit angle.
function makeSpray(){
  const xyz:number[]=[],uv:number[]=[],params:number[]=[],ids:number[]=[];
  for(let i=0;i<108;i++){
    const midPlume=i>=75;
    const t=midPlume ? .50+(noise(i*9)-.5)*.29 : .015+.97*(i+.5)/75;
    const [x,z]=fallsLip(t),center=1-Math.abs(t-.5)*1.8;
    const y=-12.5+noise(i+58)*2, phase=noise(i+9);
    const size=midPlume ? 4.2+noise(i)*3.8 : 2.3+center*2.8+noise(i)*1.9;
    const lift=midPlume ? 15+noise(i+34)*4 : 2+center*7;
    for(const [u,v] of [[0,0],[1,0],[0,1],[1,1]]){xyz.push(x*(.89+.08*noise(i+4)),y,z+2+noise(i+3)*4);uv.push(u,v);params.push(size,phase,lift);}
    const k=i*4;ids.push(k,k+1,k+2,k+2,k+1,k+3);
  }
  const g=new THREE.BufferGeometry();g.setIndex(ids);g.setAttribute('position',new THREE.Float32BufferAttribute(xyz,3));
  g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.setAttribute('plume',new THREE.Float32BufferAttribute(params,3));return g;
}
const sprayVertex=`uniform float clock;attribute vec3 plume;varying vec2 st;varying float life;varying float seed;
void main(){st=uv;seed=plume.y;life=fract(plume.y+clock*.14);vec3 p=position;p.y+=life*plume.z;p.x+=life*3.2;
vec4 eye=modelViewMatrix*vec4(p,1.);eye.xy+=(uv-.5)*plume.x*(1.2+life)*length(modelMatrix[0].xyz);gl_Position=projectionMatrix*eye;}`;
const sprayFragment=`varying vec2 st;varying float life;varying float seed;`+randomField+`
void main(){float d=length((st-.5)*2.);float p=field(st*4.2+vec2(seed*61.,life*2.));
float a=(1.-smoothstep(.22,.98,d+.24*(p-.5)))*sin(life*3.14159)*(.22+.22*p);
gl_FragColor=vec4(.83,.93,.92,a);
#include <colorspace_fragment>
}`;
const poolFragment=`uniform float clock;varying vec2 st;`+randomField+`
void main(){vec2 p=(st-.5)*vec2(156.,96.);float n=field(p*vec2(.39,1.8)+vec2(0.,clock*.42));
 float arcs=sin(length((p-vec2(0.,4.))*vec2(.64,1.))*3.4-clock*1.5+n*3.);
 float streak=smoothstep(.89,.995,arcs)*smoothstep(.45,.84,n);
 gl_FragColor=vec4(mix(vec3(.044,.286,.30),vec3(.63,.84,.79),streak*.57+n*.17),1.);
 #include <colorspace_fragment>
}`;

export default function NiagaraFallsLandscape(){
  const terrain=useMemo(makeTerrain,[]),curtain=useMemo(makeCurtain,[]),spray=useMemo(makeSpray,[]);
  const uniforms=useMemo(()=>({clock:{value:0}}),[]);
  useEffect(()=>()=>{terrain.dispose();curtain.dispose();spray.dispose();},[terrain,curtain,spray]);
  useFrame((_,dt)=>{uniforms.clock.value=(uniforms.clock.value+Math.min(dt,.1))%6000;});
  return <group name="canadian-horseshoe-falls">
    <mesh geometry={terrain}><meshBasicMaterial vertexColors side={THREE.DoubleSide}/></mesh>
    <mesh name="lower-niagara-river" position={[0,-13.05,-32]} rotation={[-Math.PI/2,0,0]}><planeGeometry args={[156,96]}/><shaderMaterial uniforms={uniforms} vertexShader={curtainVertex} fragmentShader={poolFragment}/></mesh>
    <mesh name="horseshoe-water-curtain" geometry={curtain}><shaderMaterial uniforms={uniforms} vertexShader={curtainVertex} fragmentShader={curtainFragment} side={THREE.DoubleSide}/></mesh>
    <mesh name="falls-mist" geometry={spray} frustumCulled={false} renderOrder={2}><shaderMaterial uniforms={uniforms} vertexShader={sprayVertex} fragmentShader={sprayFragment} transparent depthWrite={false}/></mesh>
  </group>;
}

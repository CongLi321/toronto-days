'use client';
import { useEffect,useState } from 'react';
import { CanvasTexture, SRGBColorSpace } from 'three';
import { drawMeetCard } from './meetCard';
import { usePlans } from './meetPlans';
import { useNet,type Visit } from './net';

export default function MemoryFrame({x,z,visit}:{x:number;z:number;visit:Visit|null}){
  const id=useNet(s=>s.me?.id||''), {rows}=usePlans();
  const memory=visit?visit.memory:rows.find(r=>r.done&&r.pinned.includes(id));
  const [texture,setTexture]=useState<CanvasTexture|null>(null);
  useEffect(()=>{
    let active=true, tex:CanvasTexture|undefined;setTexture(null);
    if(memory)void drawMeetCard(memory).then(canvas=>{
      if(active){tex=new CanvasTexture(canvas);tex.colorSpace=SRGBColorSpace;setTexture(tex);}
    }).catch(()=>{});
    return()=>{active=false;tex?.dispose();};
  },[memory]);
  if(!memory||!texture)return null;
  return <group position={[x,3.1,z]} rotation={[0,Math.PI/2,0]}><mesh><boxGeometry args={[2.5,2,.09]}/><meshStandardMaterial color="#483325"/></mesh><mesh position={[0,0,.055]}><planeGeometry args={[2.34,1.82]}/><meshBasicMaterial map={texture}/></mesh></group>;
}


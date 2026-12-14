'use client';
import { useEffect, useState } from 'react';

// TikTok's web uploader accepts video. Give a still game card a short MP4 version.
export function useShareClip(src?: string) {
  const [result,setResult] = useState<{src:string; clip:{url:string; ext:string} | null}>();
  useEffect(()=>{
    if (!src) return;
    let disposed=false, recorder:MediaRecorder | undefined, stream:MediaStream | undefined, url='', timer:ReturnType<typeof setInterval> | undefined;
    const finish=(clip:{url:string;ext:string}|null)=>{ if (!disposed) setResult({src,clip}); };
    const record=async()=>{
      const type = typeof MediaRecorder === 'function' && ['video/mp4;codecs=avc1.42001E','video/mp4'].find(t=>MediaRecorder.isTypeSupported(t));
      if (!type) {finish(null);return;}
      const img=new Image(); img.src=src; await img.decode(); if(disposed)return;
      const scale=Math.min(1,960/Math.max(img.width,img.height));
      const canvas=document.createElement('canvas');
      canvas.width=Math.max(2,2*Math.round(img.width*scale/2)); canvas.height=Math.max(2,2*Math.round(img.height*scale/2));
      const ctx=canvas.getContext('2d'); if(!ctx||!canvas.captureStream){finish(null);return;}
      const draw=()=>ctx.drawImage(img,0,0,canvas.width,canvas.height);
      draw(); stream=canvas.captureStream(12);
      recorder=new MediaRecorder(stream,{mimeType:type,videoBitsPerSecond:1400000});
      const chunks:BlobPart[]=[];
      recorder.ondataavailable=e=>{if(e.data.size)chunks.push(e.data);};
      recorder.onerror=()=>finish(null);
      recorder.onstop=()=>{
        clearInterval(timer);stream?.getTracks().forEach(t=>t.stop());
        if(disposed||!chunks.length){finish(null);return;}
        url=URL.createObjectURL(new Blob(chunks,{type:'video/mp4'}));finish({url,ext:'mp4'});
      };
      recorder.start();const until=performance.now()+3600;
      timer=setInterval(()=>{draw();if(performance.now()>=until && recorder?.state==='recording')recorder.stop();},80);
    };
    void record().catch(()=>finish(null));
    return ()=>{disposed=true;clearInterval(timer);if(recorder?.state==='recording')recorder.stop();stream?.getTracks().forEach(t=>t.stop());if(url)URL.revokeObjectURL(url);};
  },[src]);
  return result?.src===src ? result?.clip : undefined;
}

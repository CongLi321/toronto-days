import { activities,cover,type Plan } from './meetPlans';
import { imgUrl } from './net';

function loadPicture(src:string):Promise<HTMLImageElement|null> {
  return new Promise(resolve=>{if(!src){resolve(null);return;}const image=new Image();image.crossOrigin='anonymous';image.onload=()=>resolve(image);image.onerror=()=>resolve(null);image.src=src;});
}
export type MemoryPrint=Pick<Plan,'kind'|'host'|'guest'|'done'|'photo'|'turns'>;
export async function drawMeetCard(plan:MemoryPrint, faces:(string|null)[]=[]) {
  const canvas=document.createElement('canvas');canvas.width=800;canvas.height=620;
  const ctx=canvas.getContext('2d');if(!ctx)throw Error('Canvas unavailable');
  const [scene,...portraits]=await Promise.all([plan.photo?imgUrl(plan.photo):cover(plan.kind),...faces.map(s=>s||'')].map(loadPicture));
  ctx.fillStyle='#192e33';ctx.fillRect(0,0,800,620);
  if(scene){const k=Math.max(800/scene.width,342/scene.height);ctx.save();ctx.beginPath();ctx.rect(0,0,800,342);ctx.clip();ctx.drawImage(scene,(800-k*scene.width)/2,(342-k*scene.height)/2,scene.width*k,scene.height*k);ctx.restore();}
  ctx.fillStyle='#c2e7bf';ctx.font='bold 20px system-ui';ctx.fillText('HOODHI  /  TORONTO ALBUM',30,383);
  ctx.fillStyle='white';ctx.font='bold 38px system-ui';ctx.fillText(activities[plan.kind].title,30,432,735);
  const date=new Date(plan.done).toLocaleDateString('en-CA',{year:'numeric',month:'short',day:'numeric',timeZone:'America/Toronto'});
  ctx.fillStyle='#d0dfdf';ctx.font='21px system-ui';ctx.fillText((plan.kind==='home'?plan.host.name+'’s home':activities[plan.kind].place)+'  ·  '+date,30,471,740);
  [plan.host,plan.guest].forEach((p,i)=>{if(!p)return;const x=28+i*385, y=534;
    ctx.save();ctx.beginPath();ctx.arc(x+26,y,26,0,2*Math.PI);ctx.clip();ctx.fillStyle='#e9dcff';ctx.fillRect(x,y-26,52,52);
    if(portraits[i])ctx.drawImage(portraits[i]!,x,y-26,52,52);else{ctx.fillStyle='#242136';ctx.font='bold 25px system-ui';ctx.fillText(Array.from(p.name)[0]||'?',x+14,y+9);}ctx.restore();
    ctx.fillStyle='#fff';ctx.font='bold 23px system-ui';ctx.fillText(p.name,x+64,y-2,290);
    ctx.fillStyle='#c2e7bf';ctx.font='18px system-ui';ctx.fillText(plan.turns[p.id]||'',x+64,y+27,290);
  });
  return canvas;
}


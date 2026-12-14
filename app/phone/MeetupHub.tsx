'use client';
import { useEffect,useState } from 'react';
import { Head } from './ui';
import { openPhone } from './navigation';
import { activities,kinds,meetupLandmark,meetAction,usePlans,cover,type Kind,type Plan } from '../meetPlans';
import { drawMeetCard } from '../meetCard';
import { usePortrait } from '../portrait';
import { act,useNet } from '../net';
import { goPlace } from '../placeGo';
import { tapHome,stayPut } from '../moveDo';
import { onDuty,pauseShift,toast,useGame } from '../store';
import { useInside } from '../inside';
import { bare,shot } from '../shot';
import { useShareOffer } from '../shareBonus';
import SocialTargets from '../SocialTargets';
import './meetups.css';

const label:Record<Kind,string>={arena:'Courtside photo',lake:'Fishing challenge',home:'Housewarming',square:'Celebration Square photo'};
function InviteLink({plan}:{plan:Plan}){
  const origin=process.env.NODE_ENV==='production'?'https://app.torontodays.com':location.origin;
  const offer=useShareOffer(origin+'/invite/'+plan.code);
  return <details><summary>Send invitation link</summary><p>One friend can claim this invitation within seven days.</p>
    <input aria-label="Invitation link" readOnly value={offer.link} onFocus={e=>e.target.select()}/>
    <SocialTargets caption={activities[plan.kind].invite} link={offer.link} hint={offer.hint} onShared={offer.sent} filename="Toronto Days-invite.png" linkFirst/>
    {typeof navigator.share==='function'&&<button onClick={async()=>{try{await navigator.share({title:activities[plan.kind].title,text:activities[plan.kind].invite,url:offer.link});offer.sent();}catch(error){if((error as Error).name!=='AbortError')toast('Copy the link to send this invitation.');}}}>Send with device menu</button>}
    <button onClick={async()=>{try{await navigator.clipboard.writeText(offer.link);toast('Invitation link copied.');}catch{toast('Select the link above to copy it.');}}}>Copy invitation link</button>
  </details>;
}
function Memory({r,id}:{r:Plan;id:string}){
  const [sharing,setSharing]=useState(false), [again,setAgain]=useState(false);
  const [card,setCard]=useState<{url:string;file:File|null}>();
  const a=usePortrait(r.host.look),b=usePortrait(r.guest?.look||0);
  const offer=useShareOffer('https://app.torontodays.com/');
  useEffect(()=>{let active=true, url='';void drawMeetCard(r,[a,b]).then(canvas=>canvas.toBlob(blob=>{
    if(active&&blob){url=URL.createObjectURL(blob);setCard({url,file:new File([blob],'Toronto Days-memory.png',{type:'image/png'})});}
  },'image/png')).catch(()=>{});return()=>{active=false;if(url)URL.revokeObjectURL(url);};},[r,a,b]);
  const pinned=r.pinned.includes(id),other=r.host.id===id?r.guest:r.host;
  return <article className="meet-memory">{card && <img src={card.url} alt={activities[r.kind].title+' with '+other?.name}/>}
    <div className="meet-actions"><button onClick={()=>setSharing(!sharing)}>Share card</button><button onClick={()=>meetAction('pin',{code:r.code,pin:!pinned})}>{pinned?'Unpin at home':'Pin at home'}</button>
    <button onClick={()=>setAgain(!again)}>Invite {other?.name} again</button></div>
    {again&&<div className="meet-actions">{kinds.map(kind=><button key={kind} onClick={()=>{meetAction('create',{kind,again:r.code});setAgain(false);openPhone('meetups');}}>{label[kind]}</button>)}</div>}
    {sharing&&card&&<SocialTargets caption={r.host.name+' and '+r.guest?.name+' · '+activities[r.kind].title+' in Toronto Days.'} link={offer.link} hint={offer.hint} onShared={offer.sent} image={card} filename="Toronto Days-memory.png"/>}
  </article>;
}
function ActivePlan({r,id}:{r:Plan;id:string}){
  const [pose,setPose]=useState('Wave');
  const busy=useGame(onDuty), mode=useGame(s=>s.mode);
  const visiting=useNet(s=>s.visit?.id),place=useInside(s=>s.at?.place);
  const host=r.host.id===id, at=r.kind==='home'?mode==='room'&&(host?!visiting:visiting===r.host.id):place==='sp_'+meetupLandmark(r.kind);
  const go=()=>{if(stayPut())return;if(r.kind==='home'){if(host)tapHome();else act({t:'room.get',id:r.host.id,meet:r.code});}else goPlace('sp_'+meetupLandmark(r.kind));};
  return <article className="meet-plan"><b>{label[r.kind]}</b><p>{r.guest?r.host.name+' & '+r.guest.name:'Waiting for a friend'} · {r.kind==='home'?r.host.name+'’s place':activities[r.kind].place}</p>
    {r.guest&&r.later&&<small>Saved for later</small>}
    {host&&!r.guest&&<InviteLink plan={r}/>}
    {r.turns[id]?<p>Your turn is saved. Waiting for your partner.</p>:at&&!busy&&r.kind!=='lake'&&r.guest?<div className="meet-actions"><select aria-label="Your pose" value={pose} onChange={e=>setPose(e.target.value)}>{['Wave','Cheer','Smile'].map(p=><option key={p}>{p}</option>)}</select><button onClick={()=>meetAction('turn',{code:r.code,pose,image:bare(()=>shot.small?.())})}>Take my photo</button></div>:
      at&&!busy&&r.kind==='lake'?<p>Land a fish here and add it to this challenge from the catch screen.</p>:
      busy?<p>Pause or finish your shift to join. <button onClick={pauseShift}>Pause shift</button></p>:(!at&&<button onClick={go}>Go to {r.kind==='home'?'the house':activities[r.kind].place}</button>)}
    <details><summary>Manage plan</summary>{!host&&<button onClick={()=>meetAction('accept',{code:r.code,later:!r.later})}>{r.later?'Meet now':'Save for later'}</button>} <button onClick={()=>meetAction('cancel',{code:r.code})}>Cancel plan</button></details>
  </article>;
}
export default function MeetupHub({back,album=false,peer}:{back:()=>void;album?:boolean;peer?:{id:string;name:string}|null}){
  const {rows,offers}=usePlans(),id=useNet(s=>s.me?.id||''),online=useNet(s=>s.status==='on');
  const memories=rows.filter(r=>r.done), active=rows.filter(r=>!r.done);
  return <div className="ph-app"><Head title={album?'Toronto album':'Meetups'} sub={album?'Memories you made together':'Invite a friend to meet in Toronto'} onBack={back}/><div className="ph-body meet-hub">
    <nav><button aria-pressed={!album} onClick={()=>openPhone('meetups')}>Plans</button><button aria-pressed={album} onClick={()=>openPhone('memories')}>Album · {memories.length}</button></nav>
    <a className="meet-plan" href={album?'/roommates?account=album':'/roommates'} target="_blank" rel="noopener">{album?'Open saved roommate cards':'Pick a Toronto roommate'} ↗</a>
    {!online?<p>Connecting to your plans…</p>:album?<>{!memories.length&&<p>Finish a plan together to add your first memory.</p>}{memories.map(r=><Memory key={r.code} r={r} id={id}/>)}</>:<>
      {offers.filter(o=>!rows.some(r=>r.code===o.code)).map(o=><article key={o.code} className="meet-plan"><b>{o.host} invited you</b><p>{activities[o.kind].invite}</p><button onClick={()=>meetAction('accept',{code:o.code})}>Accept</button> <button onClick={()=>meetAction('accept',{code:o.code,later:true})}>Save for later</button></article>)}
      {active.map(r=><ActivePlan key={r.code} r={r} id={id}/>)}
      <h3>{peer?'Invite '+peer.name:'Make a plan'}</h3>{kinds.map(kind=><button className="meet-new" key={kind} onClick={()=>meetAction('create',{kind,to:peer?.id})}><img src={cover(kind)} alt=""/><span><b>{label[kind]}</b><small>{activities[kind].invite}</small></span></button>)}
    </>}
  </div></div>;
}


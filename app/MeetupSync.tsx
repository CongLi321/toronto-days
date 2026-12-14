'use client';
import { useEffect, useRef } from 'react';
import { onMsg,send,useNet } from './net';
import { toast,useGame } from './store';
import { clearPlans,meetAction,updatePlans,usePlans,type Offer,type Plan } from './meetPlans';
import { openPhone } from './phone/navigation';
import { useInside } from './inside';

export default function MeetupSync() {
  const id=useNet(s=>s.me?.id), online=useNet(s=>s.status==='on');
  const {rows}=usePlans(), place=useInside(s=>s.at?.place);
  const panel=useGame(s=>s.panel), mode=useGame(s=>s.mode), payday=useGame(s=>s.lastShiftDay);
  const previous=useRef(payday);
  useEffect(()=>{
    if (previous.current!==payday && rows.some(r=>r.guest&&!r.done)) toast('Payday! Your meetups are in Messages.');
    previous.current=payday;
  },[payday,rows]);
  useEffect(()=>{
    clearPlans();
    if(!online||!id) return;
    const url=new URL(location.href), pending=url.searchParams.get('meet');
    let requested=false;
    const clearLink=()=>{const current=new URL(location.href);current.searchParams.delete('meet');current.searchParams.delete('later');history.replaceState(history.state,'',current);};
    const handlers:Record<string,(m:Record<string,unknown>)=>void>={
      'meet.list':m=>{
        const plans=m.rows as Plan[];
        updatePlans({rows:plans});
        if(pending && new URL(location.href).searchParams.get('meet')===pending){
          if(plans.some(r=>r.code===pending)){clearLink();openPhone('meetups');}
          else if(!requested){requested=true;meetAction('accept',{code:pending,later:url.searchParams.get('later')==='1'});}
        }
      },
      'meet.offers':m=>updatePlans({offers:m.offers as Offer[]}),
      'meet.offer':()=>{send({t:'meet.list'});toast('You have an invitation in Messages.');},
      'meet.created':()=>toast('Invitation ready in Messages → Meetups.'),
      'meet.error':m=>{toast(String(m.message));if(requested&&new URL(location.href).searchParams.has('meet'))clearLink();}
    };
    for(const [name,fn] of Object.entries(handlers)) onMsg.set(name,fn);
    const refresh=()=>{if(!document.hidden)send({t:'meet.list'});};
    send({t:'meet.list'});document.addEventListener('visibilitychange',refresh);
    const timer=setInterval(refresh,300000);
    return ()=>{for(const key of Object.keys(handlers))onMsg.delete(key);document.removeEventListener('visibilitychange',refresh);clearInterval(timer);};
  },[online,id]);
  const here=mode==='room'?'home':place==='sp_baoan'?'square':place==='sp_raptors'?'arena':place==='sp_pinelake'?'lake':null;
  if(!here||!online||panel==='phone'||(panel && panel!==place))return null;
  return <button className="meet-scene" onClick={()=>openPhone('meetups')}>{rows.some(r=>!r.done&&r.kind===here)?'Open your meetup':'Invite a friend'}</button>;
}


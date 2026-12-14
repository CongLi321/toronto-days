'use client';
import { recordPlay } from './activityPlay';
import { useEffect, useRef, useState } from 'react';
import { BEAT_MS, LAP_METRES, challengeTime, decadeOf, exhibits, finishTime, inCadence, metresAt, rinkSeason, seconds, strokeBeat, type Exhibit } from './gtaOutings';
import { riding } from './MiltonTrack';
import { onRun } from './roomDo';
import { openShare } from './shareUi';
import { useShareOffer } from './shareBonus';
import { meetAction } from './meetPlans';
import { openPhone } from './phone/navigation';
import { getNet } from './net';
import { get } from './store';
import './gtaActivities.css';

function takeParam(name:string){
  const url=new URL(location.href),value=url.searchParams.get(name);
  if(value!==null){url.searchParams.delete(name);history.replaceState(history.state,'',url.pathname+url.search+url.hash);}
  return value;
}
function SendLink({path,caption,label}:{path:string;caption:string;label:string}){
  const offer=useShareOffer('https://app.torontodays.com/'+path);
  const [feedback,setFeedback]=useState('');
  const [showLink,setShowLink]=useState(false);
  async function send(){
    if(navigator.share){
      try{await navigator.share({title:'Toronto Days',text:caption,url:offer.link});offer.sent();return;}
      catch(err){if((err as Error).name==='AbortError')return;}
    }
    try{await navigator.clipboard.writeText(offer.link);setFeedback('Link copied.');}
    catch{setShowLink(true);}
  }
  return <><button type="button" onClick={()=>void send()}>{label}</button>
    {showLink&&<input aria-label="Share link" readOnly value={offer.link} onFocus={e=>e.target.select()}/>}
    {feedback&&<small role="status">{feedback}</small>}</>;
}
export function SquareActivities(){
  const [open,setOpen]=useState(false);
  const ref=useRef<HTMLDialogElement>(null);
  useEffect(()=>{const a=onRun('squareMeet',()=>setOpen(true)),b=onRun('squarePhoto',()=>openShare('photo'));return ()=>{a();b();};},[]);
  useEffect(()=>{if(open){const el=ref.current!;el.showModal();return ()=>el.close();}},[open]);
  if(!open)return null;
  return <dialog ref={ref} className="gta-outing" onCancel={()=>setOpen(false)} aria-labelledby="sq-name">
    <button className="gta-close" aria-label="Close meetup" onClick={()=>setOpen(false)}>×</button>
    <h2 id="sq-name">Meet at the square</h2><p>{rinkSeason()?'The rink is open. Step onto the ice and glide past the stage.':'Meet on the festival lawn or walk through the fountain jets.'}</p>
    <div className="gta-actions"><SendLink path="?visit=baoan" caption="Meet me at the stage in Celebration Square." label="Invite to this square"/>
    {getNet().status==='on'&&<button onClick={()=>{setOpen(false);meetAction('create',{kind:'square'});openPhone('meetups');}}>Plan a two-person photo</button>}</div>
  </dialog>;
}

export function MuseumLabels(){
  const [car,setCar]=useState<Exhibit|null>(null),[answer,setAnswer]=useState<number|null>(null);
  const ref=useRef<HTMLDialogElement>(null);
  useEffect(()=>{
    const select=(v:Exhibit)=>{recordPlay('game:museum','selected');setAnswer(null);setCar(v);};
    const actions=['exhibitGalt','exhibitSpecial','exhibitBricklin'].map((run,i)=>onRun(run,()=>select(exhibits[i])));
    const requested=exhibits.find(e=>e.id===new URL(location.href).searchParams.get('exhibit'));
    if(requested){takeParam('exhibit');select(requested);}
    return ()=>actions.forEach(off=>off());
  },[]);
  const open=!!car;
  useEffect(()=>{if(open){const el=ref.current!;el.showModal();return ()=>el.close();}},[open]);
  if(!car)return null;
  return <dialog ref={ref} className="gta-outing gta-exhibit" style={{borderTopColor:car.colour}} onCancel={()=>setCar(null)} aria-labelledby="car-name">
    <button className="gta-close" aria-label="Close exhibit" onClick={()=>setCar(null)}>×</button>
    <small>Canadian Automotive Museum</small><h2 id="car-name">{car.name}</h2><p>{car.clue}</p>
    {answer===null?<><h3>Which decade?</h3><div className="gta-decades">{[1910,1920,1950,1970].map(d=><button key={d} onClick={()=>{recordPlay('game:museum');setAnswer(d);}}>{d}s</button>)}</div></>:
    <><p role="status"><b>{answer===decadeOf(car.year)?'You got it.':'The label gives it away.'}</b> This one is from {car.year}.</p>
      <div className="gta-actions"><button onClick={()=>{setCar(null);openShare('photo',{id:car.id});}}>Make a collector card</button>
      <SendLink path={'?visit=motormuseum&exhibit='+car.id} caption={'Can you date the '+car.name+' in Oshawa?'} label="Challenge a friend"/></div></>}
    <nav aria-label="Gallery cars">{exhibits.filter(x=>x!==car).map(x=><button key={x.id} onClick={()=>{setAnswer(null);setCar(x);}}>{x.name} →</button>)}</nav>
  </dialog>;
}

export function LapConsole(){
  const [open,setOpen]=useState(false),[started,setStarted]=useState(false),[elapsed,setElapsed]=useState(0);
  const [result,setResult]=useState<number|null>(null),[target,setTarget]=useState<number|null>(null),[feedback,setFeedback]=useState('');
  const [best,setBest]=useState<number|null>(null);
  const clock=useRef(0), strokes=useRef<number[]>([]), lastBeat=useRef(-1);
  const bestKey='td-milton-best-v1:'+encodeURIComponent(getNet().me?.id||get().name||'guest');
  useEffect(()=>{
    const pending=challengeTime(new URL(location.href).searchParams.get('lap'));
    if(pending!==null){takeParam('lap');setTarget(pending);setOpen(true);}
    try{setBest(challengeTime(localStorage.getItem(bestKey)));}catch{}
    return onRun('miltonLap',()=>{recordPlay('sport:cycling','selected');setOpen(true);});
  },[bestKey]);
  useEffect(()=>{
    if(!started)return;
    let frame=0, displayed=-1;
    const tick=()=>{
      const ms=performance.now()-clock.current;
      const distance=metresAt(ms,strokes.current);
      riding.progress=Math.min(1,distance/LAP_METRES);
      riding.ghost=target===null?null:Math.min(1,ms/target);
      if(distance>=LAP_METRES){
        const score=finishTime(strokes.current);
        recordPlay('sport:cycling','finish');
        setResult(score);setStarted(false);
        setBest(previous=>{const next=Math.min(previous??score,score);try{localStorage.setItem(bestKey,String(next));}catch{}return next;});
        return;
      }
      if(ms-displayed>=40){displayed=ms;setElapsed(ms);}
      frame=requestAnimationFrame(tick);
    };
    frame=requestAnimationFrame(tick);
    return ()=>{cancelAnimationFrame(frame);riding.active=false;riding.progress=0;riding.ghost=null;};
  },[started,target,bestKey]);
  function start(){
    recordPlay('sport:cycling','start');
    strokes.current=[];lastBeat.current=-1;clock.current=performance.now();
    riding.active=true;riding.progress=0;riding.ghost=target!==null?0:null;
    setElapsed(0);setFeedback('');setResult(null);setStarted(true);
  }
  function pedal(){
    const ms=performance.now()-clock.current, beat=strokeBeat(ms);
    if(!inCadence(ms)){setFeedback('Wait for green');return;}
    if(beat===lastBeat.current)return;
    strokes.current.push(ms);lastBeat.current=beat;setFeedback('On cadence');
  }
  if(!open)return null;
  return <section className="gta-outing gta-lap" role="region" aria-labelledby="lap-name">
    <button className="gta-close" aria-label="Leave track console" onClick={()=>{setOpen(false);setStarted(false);}}>×</button>
    <small>Milton velodrome · 250 m</small><h2 id="lap-name">{started?'Flying lap':result?'Finish line':'Ride a flying lap'}</h2>
    {started?<><div className="gta-clock"><b>{seconds(elapsed)}</b><span>{Math.min(250,Math.floor(metresAt(elapsed,strokes.current)))} m</span></div>
      <progress aria-label="Lap distance" max={250} value={metresAt(elapsed,strokes.current)}/>
      <button className={'gta-pedal'+(inCadence(elapsed)?' ready':'')} onClick={pedal}>{inCadence(elapsed)?'Pedal now':'Hold cadence'}</button>
      <small aria-live="off">{feedback||'Tap on green'}</small></>:
    <>{result?<p role="status"><strong>{seconds(result)}</strong>{target!==null?' · '+(result<target?'You beat the ghost!':result===target?'A dead heat.':'The ghost finished ahead.') : ' over 250 metres.'}</p>:
    <p>Tap on green to gain speed through the turns.{target!==null?' The gold rider is your friend’s ghost.':''}</p>}
    {(target!==null||best!==null)&&<div className="gta-records">{target!==null&&<span>To beat <b>{seconds(target)}</b></span>}{best!==null&&<span>Personal best <b>{seconds(best)}</b></span>}</div>}
    <div className="gta-actions"><button onClick={start}>{result?'Race again':'Start lap'}</button>
    {result&&<SendLink path={'?visit=velodrome&lap='+result} caption={'Beat my '+seconds(result)+' flying lap in Milton.'} label="Challenge a friend"/>}</div></>}
  </section>;
}


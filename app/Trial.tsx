'use client';
import { useEffect, useState } from 'react';
import { advance, addSms, bump, createCharacter, dayOf, get, go, pay, set, takeJob, toast, useGame, remember, gainSkill } from './store';
import { tapWork } from './moveDo';
import { syncProfile } from './net';
import { config, metric } from './trialMetrics';
import { forecast, settleTea } from './trialRules';

function start(home:string) {
  if (get().created) return;
  createCharacter({name:'New in the 6ix',look:get().look,traits:[],dream:'house',start:home},true);
  set({seenIntro:true}); syncProfile();
}

export function TrialOpening() {
  const {arm}=config();
  const housing=arm==='B'||arm==='mixed';
  const tea=arm==='C';
  function choose(first:boolean) {
    if(get().created) return;
    metric('choice');
    start(housing && !first?'qinghu':'bunk');
    if(housing) {
      go('room');
      addSms('Mrs. Kowalski (Landlord)',first?'The bunk key is on the table. You\'ll have to leave early tomorrow to get into the city.':'Keep the room key safe. Tomorrow morning you leave from Sheppard station.');
      remember('housing',first?'Signed for the Finch Bunk Bed, weekly rent $200':'Moved into the Sheppard Basement Room, weekly rent $500');
    } else {
      go('street','hqb');
      if(tea) {
        takeJob('tea');
        if(first) { advance(20); bump('energy',-4); }
        else { pay(-8,'Tasting samples'); advance(5); }
        remember(first?'trained':'sample',first?'Spent twenty minutes practising with a coworker':'Spent $8 to let the customer taste first');
        tapWork();
      } else {
        advance(first?30:10); bump('energy',first?-5:-2);
        gainSkill(first?'code':'biz',0.25);
        pay(first?30:-12,first?'Model check pay':'Sample cost');
        remember(first?'verified':'promised',first?'Checked the model numbers on ten parts and got $30':'Paid $12 of your own for a sample and promised the booth owner you\'d be back to deliver');
      }
    }
    metric('consequence');
  }
  return <section className="create"><h1>{housing?'Where to sleep tonight':tea?'Last cup before closing':'First order at Pacific Mall'}</h1><p>{housing?'The landlord puts two keys on the table.':tea?'Your coworker asks you to make the last three teas.':'The booth owner hands you two cables that look almost the same. A customer is waiting for ten parts.'}</p>
  <button onClick={()=>choose(true)}>{housing?'Finch Bunk Bed · start with $1,500 · weekly rent $200':tea?'Practise with a coworker · 20 min and 4 Energy':'Check the model numbers · 30 min and 5 Energy · pay $30'}</button>
  <button onClick={()=>choose(false)}>{housing?'Sheppard Basement Room · start with $1,300 · weekly rent $500':tea?'Let the customer taste first · $8 and 5 min':'Keep a sample first · $12 and 10 min · come back to deliver'}</button></section>;
}

export function TrialTools(){
  const cfg=config(), g=useGame(s=>s);
  const [stock,S]=useState(6),[price,P]=useState(8),[careful,Q]=useState(true),[covered,L]=useState(false);
  const [feedback,F]=useState('');
  const day=dayOf(g.mins), has=(tag:string)=>g.trialNotes.some(x=>x.startsWith(tag+'|'));
  const weather=forecast(day,g.event.day===day?g.event.id:null);
  const result=settleTea(stock,price,careful,covered,has('regular'+(day-1)),weather);
  function trade(){
    if(get().money<result.cost || has('stall'+day))return;
    pay(-result.cost,'Lemon tea supplies and space'); pay(result.revenue,'Lemon tea business income');
    const text='Sold '+result.sold+' cups, '+result.leftover+' left; revenue $'+result.revenue+', cost $'+result.cost+', net $'+result.net+'。'+(careful?'Slow pounding caps you at seven cups. The customers say they\'ll come back tomorrow.':'The cups came out fast, and the customers made their ride.');
    remember('stall'+day,text); if(result.returning) remember('regular'+day,'A customer promised to come back tomorrow');
    gainSkill('biz',0.25); advance(90); bump('energy',-8); F(text); metric('secondAction');
  }
  function follow(){
    if(has('follow'))return;
    const sample=has('promised');
    advance(20); pay(sample?44:24,'Repeat order pay from the booth owner');
    remember('follow',sample?'You came back with the sample, and the booth owner paid $44':'The booth owner remembered you had checked the models, asked you to recheck, and paid $24');
    addSms('Kevin (Booth Owner)','Next time, I\'ll hold the model list for this batch for you first.'); metric('secondAction');
  }
  if(!cfg.enabled || !g.created || !g.seenIntro)return null;
  return <details className="trial-desk" open={cfg.arm==='mixed' && has('housing') && !has('commute') ? true : undefined}><summary>Neighbourhood notes</summary>
    {cfg.on('memory') && !has('follow') && (has('verified')||has('promised')) && <button onClick={follow}>Kevin held the order · 20 more min to deliver</button>}
    {cfg.arm==='mixed' && has('housing') && !has('commute') && ['tea','daily'].map(job=><button key={job} onClick={()=>{const cost=g.home==='qinghu'?3:6;if(get().money<cost)return toast('Not enough for the fare'); pay(-cost,'First commute'); advance(cost*5);go('street',job==='tea'?'hqb':'village');takeJob(job); remember('commute','Rushed from home to your first job: '+(job==='tea'?'Bubble Tea Shop':'Day Labourer'));metric('secondAction');}}>{job==='tea'?'Go to the tea shop':'Go haul boxes'} · fare ${g.home==='qinghu'?3:6}</button>)}
    {cfg.on('memory') && (has('trained')||has('sample')) && !has('colleague') && <button onClick={()=>{advance(10);bump('social',8);remember('colleague','Your coworker remembered your first shift and left you a tip about stall traffic');addSms('Tea shop coworker','On rainy days customers head for the stalls with a canopy, and people rushing for a ride like their cups fast.');metric('secondAction');}}>Ask a coworker about night market traffic · 10 min</button>}
    {cfg.on('memory') && cfg.arm==='B' && has('housing') && !has('landlord') && <button onClick={()=>{advance(15);bump('social',6);remember('landlord','Spent fifteen minutes handing over keys for Mrs. Kowalski, and she left you a meal');bump('hunger',15);addSms('Mrs. Kowalski (Landlord)','The keys got there, thank you. Dinner\'s on the table. Eat it while it\'s hot.');metric('secondAction');}}>Hand over keys for Mrs. Kowalski · 15 min</button>}
    {cfg.on('stall') && <fieldset><legend>Night market lemon tea trial stall</legend><p>{weather.rain?'Rain': 'No rain'} · {weather.rush?'Rush hour':'Steady traffic'}{has('regular'+(day-1))?' · repeat customers':''}</p>
    <label>Prep <select value={stock} onChange={e=>S(+e.target.value)}><option>6</option><option>12</option></select> cups</label>
    <label>Price $<select value={price} onChange={e=>P(+e.target.value)}><option>8</option><option>12</option></select></label>
    <label><input type="checkbox" checked={covered} onChange={e=>L(e.target.checked)}/>Neighbourhood canopy (otherwise the GO station entrance)</label>
    <label><input type="checkbox" checked={careful} onChange={e=>Q(e.target.checked)}/>Pound each cup slowly (seven cups max)</label>
    <button disabled={has('stall'+day)||g.money<result.cost||g.energy<8} onClick={trade}>Open the stall · ${result.cost} · 90 min · 8 Energy</button><output>{feedback}</output></fieldset>}
    {cfg.on('story') && <><h3>My Toronto Diary</h3>{g.trialNotes.map(n=><p key={n}>{n.split('|').slice(1).join(' · ')}</p>)}<button onClick={async()=>{if(!navigator.share)return F('This browser has no system share');try{await navigator.share({text:g.trialNotes.map(n=>n.split('|').slice(1).join(' · ')).join('\n')});metric('shareAccepted');F('The system accepted the share request.');if(window.confirm('Did you actually send it to someone just now?'))metric('shareReported')}catch{/* user dismissed */}}}>Share the diary (optional)</button></>}
    {cfg.on('metrics') && <button onClick={()=>{metric('restartIntent');F('Noted: you\'d like to try another path.')}}>I want to try another life</button>}
    <small aria-live="polite">{feedback}</small></details>;
}
export function TrialClock(){
  useEffect(()=>{
    if(!config().on('metrics'))return;
    metric('start'); let active=0;
    let lastInput=Date.now();
    const input=()=>{lastInput=Date.now();};
    window.addEventListener('pointerdown',input);window.addEventListener('keydown',input);
    const timer=setInterval(()=>{if(!document.hidden && document.hasFocus() && ++active>=300 && Date.now()-lastInput<=60000)metric('fiveActiveMinutes');},1000);
    return ()=>{clearInterval(timer);window.removeEventListener('pointerdown',input);window.removeEventListener('keydown',input);};
  },[]);return null;
}


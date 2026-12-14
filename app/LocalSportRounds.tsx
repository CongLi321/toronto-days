'use client';
import { useEffect, useRef, useState } from 'react';
interface SportProps { start(): void; finish(score: number, detail: string): void }
type FloatState = 'ready' | 'waiting' | 'nibble' | 'bite' | 'ended';

export function FishingRound({start,finish}: SportProps) {
  const [phase,setPhase]=useState<FloatState>('ready'),[casts,setCasts]=useState(0),[landed,setLanded]=useState(0),[note,setNote]=useState('');
  const state=useRef<FloatState>('ready');
  const timers=useRef<ReturnType<typeof setTimeout>[]>([]);
  const clear=()=>{timers.current.forEach(clearTimeout);timers.current=[];};
  useEffect(()=>clear,[]);
  function change(next:FloatState){state.current=next;setPhase(next);}
  function settle(caught:boolean,message:string){
    if(state.current==='ready'||state.current==='ended')return;
    clear();change('ended');
    const total=landed+Number(caught);
    if(casts===2)return finish(Math.round(total*100/3),total+' fish landed in three casts.');
    setNote(message);setLanded(total);setCasts(casts+1);change('ready');
  }
  function cast(){
    if(state.current!=='ready')return;
    start();
    setNote('Watch the water.');change('waiting');
    const nibble=850+Math.random()*700, bite=nibble+850+Math.random()*1300;
    timers.current=[setTimeout(()=>{change('nibble');setNote('Ripples… wait for the float.');},nibble),
      setTimeout(()=>{change('bite');setNote('Float under! Set the hook.');},bite),
      setTimeout(()=>settle(false,'The fish let go.'),bite+1200)];
  }
  return <><p>Cast {casts+1}/3 · {landed} landed</p><div className="lg-water" data-phase={phase}><span>🎣</span><i/></div>
    <p aria-live="polite">{note||'Cast when you are ready.'}</p><button className="lg-primary" onClick={phase==='ready'?cast:()=>settle(state.current==='bite',state.current==='bite'?'Landed it!':'Too early — the fish swam away.')}>{phase==='ready'?'Cast line':'Set hook'}</button></>;
}

const pins=Array.from({length:4},(_,row)=>Array.from({length:row+1},(_,i)=>({x:i-row/2,y:row}))).flat();
function contact(standing:number[],line:number,spin:number) {
  const hit=new Set<number>();
  for(const i of standing){
    const p=pins[i], track=line+spin*p.y*.24;
    if(Math.abs(track-p.x)<=.34)hit.add(i);
    else if(standing.some(j=>hit.has(j)&&pins[j].y===p.y-1&&Math.abs(pins[j].x-p.x)<=.51 &&
      (Math.sign(p.x-pins[j].x)===Math.sign(spin)||Math.abs(track-p.x)<.88)))hit.add(i);
  }
  return standing.filter(i=>!hit.has(i));
}
const rack=()=>pins.map((_,i)=>i);
export function BowlingRound({start,finish}:SportProps){
  const [standing,setStanding]=useState(rack),[line,setLine]=useState(0),[spin,setSpin]=useState(0),[frame,setFrame]=useState(1),[ball,setBall]=useState(1),[total,setTotal]=useState(0),[note,setNote]=useState('');
  function roll(){
    start();
    const left=contact(standing,line/10,spin),knocked=standing.length-left.length,next=total+knocked;
    if(!left.length||ball===2){
      if(frame===3)return finish(Math.round(next*100/30),next+' of 30 pins cleared across three frames.');
      setNote(!left.length?(ball===1?'Strike!':'Spare!'):'Frame complete. '+left.length+' left standing.');
      setFrame(frame+1);setBall(1);setStanding(rack());
    }else{setStanding(left);setBall(2);setNote(knocked+' down. Adjust your line for the spare.');}
    setTotal(next);
  }
  return <><p>Frame {frame}/3 · Ball {ball}/2 · {total} pins</p><div className="lg-lane">{pins.map((pin,i)=><i key={i} data-standing={standing.includes(i)} style={{left:(50+pin.x*16)+'%',top:(44-pin.y*10)+'%'}}/>)}<b style={{left:(50+line*1.6)+'%'}}>●</b></div>
    <label className="lg-power">Aim<input aria-label="Bowling line" type="range" min="-15" max="15" value={line} onChange={e=>setLine(Number(e.target.value))}/></label>
    <div className="lg-spin">{['Left hook','Straight','Right hook'].map((s,i)=><button key={s} aria-pressed={spin===i-1} onClick={()=>setSpin(i-1)}>{s}</button>)}</div>
    <p role="status">{note||'Line up with the pocket.'}</p><button className="lg-primary" onClick={roll}>Roll ball</button></>;
}

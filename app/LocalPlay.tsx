'use client';
import { recordPlay, roundActivity } from './activityPlay';
import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import { useInside } from './inside';
import { useGame, hit } from './store';
import { useNet } from './net';
import { useRide } from './trip';
import { useVenueOpen } from './venueSheet';
import { DISTRICTS } from './data';
import { DISTRICT_SCENE } from './placeInside';
import { doorGames, landmarkGames, streetGames, type LocalGame } from './localGames';
import './localPlay.css';

const Rounds = lazy(() => import('./LocalGameRounds'));
interface Choice { game: LocalGame; place: string; key: string }

function VenueRound({ choice, finish }: { choice: Choice; finish(score: number, detail: string): void }) {
  const [activity] = useState(() => roundActivity(choice.key));
  return <Rounds game={choice.game} start={activity.start} finish={(score, detail) => {
    activity.finish(score);
    finish(score, detail);
  }} />;
}

function PlayHere({ choices }: { choices: Choice[] }) {
  const [active,setActive]=useState<Choice|null>(null);
  const [result,setResult]=useState<{score:number;detail:string}|null>(null);
  const [attempt,setAttempt]=useState(0);
  const dialog=useRef<HTMLDialogElement>(null);
  useEffect(()=>{
    if(!active)return;
    const el=dialog.current;
    if(!el)return;
    el.showModal();
    return ()=>el.close();
  },[active]);
  function start(choice: Choice) {
    recordPlay(choice.key, 'selected');
    setResult(null);setAttempt(n=>n+1);setActive(choice);
  }
  const primary=choices[0];
  return <><button className="lg-launch" aria-label={'Play '+primary.game.title} onClick={()=>start(primary)}><span aria-hidden="true">▶</span> {primary.game.title}</button>
    {active && <dialog ref={dialog} className="lg-dialog" aria-labelledby="lg-title" onCancel={()=>setActive(null)} onClick={e=>{if(e.target===dialog.current)setActive(null);}} onKeyDown={e=>e.stopPropagation()} onKeyUp={e=>e.stopPropagation()}>
      <section><header><small>{active.place}</small><button aria-label="Close game" onClick={()=>setActive(null)}>×</button></header>
      <h2 id="lg-title">{active.game.title}</h2>
      {result ? <div className="lg-result" aria-live="polite"><strong>{result.score}<small> / 100</small></strong><p>{result.detail}</p>
        <button className="lg-primary" onClick={()=>start(active)}>Play again</button><button className="lg-quiet" onClick={()=>setActive(null)}>Back to scene</button></div> :
      <><p className="lg-goal">{active.game.goal}</p><Suspense fallback={<p>Opening game…</p>}><VenueRound key={attempt} choice={active} finish={(score,detail)=>{hit('game');setResult({score,detail});}}/></Suspense></>}
      {choices.length>1&&<footer>{choices.filter(c=>c.game!==active.game).map(c=><button key={c.game.title} onClick={()=>start(c)}>Play {c.game.title} <span>↗</span></button>)}</footer>}
      </section></dialog>}
  </>;
}

export default function LocalPlay() {
  const district=useGame(s=>s.district), mode=useGame(s=>s.mode), panel=useGame(s=>s.panel);
  const occupied=useGame(s=>!!(s.shift||s.mini||s.ride||s.placing));
  const at=useInside(s=>s.at), ride=useRide(), sheet=useVenueOpen(), visiting=useNet(s=>!!s.visit);
  if(occupied||ride||mode==='map'&&!at||sheet&&at||panel&&panel!==at?.place)return null;
  const street={key:'street:'+district,game:streetGames[district],place:DISTRICTS[district]?.name};
  const choices: Choice[]=[];
  if(at?.kind==='home'||mode==='room'&&!at) choices.push({key:'door:home',game:doorGames.home,place:at?.title || (visiting?'Neighbour’s home':'My home')});
  else if(landmarkGames[district] && mode==='street') choices.push({key:'landmark:'+district,game:landmarkGames[district],place:DISTRICTS[district].name});
  else if(at?.place&&doorGames[at.place]) {
    choices.push({key:'door:'+at.place,game:doorGames[at.place],place:at.title});
    if(street.game&&DISTRICT_SCENE[district]===at.place)choices.push(street);
  } else if(mode==='street'&&!at&&street.game) choices.push(street);
  if(!choices.length)return null;
  return <PlayHere key={[district,mode,at?.id].join('/')} choices={choices}/>;
}

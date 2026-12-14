'use client';
import { useEffect, useRef, useState } from 'react';
import { FishingRound, BowlingRound } from './LocalSportRounds';
import { c4Ai, c4Drop, c4Winner } from './miniGames';
import type { LocalGame } from './localGames';
import { adjacent, measureRound, shuffled, timingPoint, trailRound } from './localGameRules';

interface RoundProps { start(): void; game: LocalGame; finish: (score: number, detail: string) => void }
const range = (n: number) => Array.from({ length:n },(_,i)=>i);

function Recall({ game, start, finish }: RoundProps) {
  const [level,setLevel] = useState(0);
  const [seq,setSeq] = useState(() => shuffled(game.pieces).slice(0,3));
  const [beat,setBeat] = useState(0), [entered,setEntered] = useState(0);
  const showing = beat < seq.length * 2;
  useEffect(() => {
    if (!showing) return;
    const id = setTimeout(() => setBeat(n=>n+1),beat % 2 ? 210 : 820);
    return () => clearTimeout(id);
  },[beat,showing]);
  function play(word: string) {
    if (showing) return;
    start();
    if (word !== seq[entered]) return finish(Math.round(([0,3,7][level] + entered) / 12 * 100),'The next cue was '+seq[entered]+'.');
    if (entered+1 < seq.length) return setEntered(entered+1);
    if (level === 2) return finish(100,'All three sequences, from memory.');
    setLevel(level+1); setSeq([...seq,game.pieces[Math.floor(Math.random()*game.pieces.length)]]); setBeat(0); setEntered(0);
  }
  return <><p aria-live="polite">{showing ? 'Watch the cues' : 'Your turn'} · Sequence {level+1}/3 · {showing ? seq.length+' cues' : entered+'/'+seq.length}</p>
    <div className="lg-cue" aria-live="polite">{showing ? beat%2 ? '·' : seq[Math.floor(beat/2)] : entered ? seq[entered-1] : 'Your turn'}</div>
    <div className="lg-tiles">{game.pieces.map((w,i)=><button key={w} data-tone={i} disabled={showing} onClick={()=>play(w)}>{w}</button>)}</div></>;
}

function Pairs({ game,start,finish }: RoundProps) {
  const [deck] = useState(()=>shuffled(game.pieces.flatMap((word,i)=>[
    {pair:word,label:word},{pair:word,label:game.clues?.[i]??word},
  ])));
  const [open,setOpen] = useState<number[]>([]), [found,setFound] = useState<string[]>([]), [tries,setTries] = useState(0);
  useEffect(()=>{
    if (open.length !== 2) return;
    const timer = setTimeout(()=>setOpen([]),900);
    return ()=>clearTimeout(timer);
  },[open]);
  function flip(i: number) {
    if (found.includes(deck[i].pair) || open.includes(i) || open.length===2) return;
    start();
    if (!open.length) return setOpen([i]);
    setTries(tries+1);
    if (deck[open[0]].pair !== deck[i].pair) return setOpen([...open,i]);
    if (found.length+1===game.pieces.length) return finish(Math.max(10,100-6*(tries+1-game.pieces.length)), 'Matched all '+game.pieces.length+' pairs in '+(tries+1)+' turns.');
    setFound([...found,deck[i].pair]); setOpen([]);
  }
  return <><p aria-live="polite">{found.length}/{game.pieces.length} pairs · {tries} turns</p><div className="lg-cards">{deck.map(({pair,label},i)=>{
    const known = found.includes(pair), face = known || open.includes(i);
    return <button key={i} aria-label={face ? label : 'Turn card '+(i+1)} data-face={face} disabled={known} onClick={()=>flip(i)}>{face ? label : i+1}</button>;
  })}</div></>;
}

function Order({ game,start,finish }: RoundProps) {
  const [options] = useState(()=>{const words=shuffled(game.pieces);return words.every((w,i)=>w===game.pieces[i])?words.reverse():words;});
  const [step,setStep]=useState(0),[miss,setMiss]=useState<string[]>([]),[mistakes,setMistakes]=useState(0);
  function choose(word: string) {
    start();
    if(word!==game.pieces[step]) { setMiss([...miss,word]); setMistakes(mistakes+1); return; }
    if(step+1===game.pieces.length) return finish(Math.max(20,100-mistakes*12),'Completed all '+game.pieces.length+' steps with '+mistakes+' corrections.');
    setStep(step+1);setMiss([]);
  }
  return <><p aria-live="polite">{miss.length ? 'That step comes later. Try another.' : 'Choose the next step.'} · {step}/{options.length}</p>
    <ol className="lg-order">{game.pieces.slice(0,step).map(w=><li key={w}>{w}</li>)}</ol>
    <div className="lg-tiles">{options.map(w=><button key={w} disabled={miss.includes(w)||game.pieces.indexOf(w)<step} onClick={()=>choose(w)}>{w}</button>)}</div></>;
}

function Sum({game,start,finish}: RoundProps) {
  const [round,setRound]=useState(()=>measureRound()), [values,setValues]=useState<number[]>([]), [done,setDone]=useState(0),[errors,setErrors]=useState(0),[hint,setHint]=useState('');
  const total=values.reduce((a,b)=>a+b,0), unit=game.pieces[0];
  function check() {
    if(total!==round.target) {setHint(total>round.target?'Over target. Remove a tile.':'Under target. Add a tile.');setErrors(errors+1);return;}
    if(done===2) return finish(Math.max(10,100-8*errors),'Balanced three targets.');
    setDone(done+1);setRound(measureRound());setValues([]);setHint('');
  }
  return <><p>Order {done+1}/3 · Pick tiles to total <strong>{round.target} {unit}</strong></p>
    <div className="lg-cue">{total} / {round.target}</div><div className="lg-tiles lg-numbers">{round.order.map(n=><button key={n} aria-pressed={values.includes(n)} onClick={()=>{start();setHint('');setValues(values.includes(n)?values.filter(i=>i!==n):[...values,n]);}}>{n}</button>)}</div>
    <p role="status">{hint}</p><button className="lg-primary" disabled={!values.length} onClick={check}>Check total</button></>;
}

function Route({game,start,finish}:RoundProps) {
  const [map]=useState(()=>trailRound()),[pos,setPos]=useState(0),[has,setHas]=useState(false),[steps,setSteps]=useState(0);
  function move(i:number) {
    if(!map.paths.has(i)||!adjacent(i,pos,5)) return;
    start();
    if(i===24 && has) return finish(Math.round(100*map.shortest/(steps+1)),'Arrived in '+(steps+1)+' moves. Shortest route: '+map.shortest+'.');
    if(i===map.pickup) setHas(true);
    setPos(i);setSteps(steps+1);
  }
  const [actor,parcel,end,wall]=game.pieces;
  return <><p>{has?'Reach '+end:'Collect '+parcel+' first'} · {steps} moves</p><div className="lg-maze" aria-label="Route map">{range(25).map(i=>{
    const passable=map.paths.has(i), next=passable&&adjacent(i,pos,5);
    return <button key={i} disabled={!next} data-path={passable} aria-label={'Row '+(1+Math.floor(i/5))+', column '+(i%5+1)+(i===map.pickup&&!has?', pickup':i===24?', destination':'')} onClick={()=>move(i)}>{i===pos?actor:i===map.pickup&&!has?parcel:i===24?end:!passable?wall:next?'•':''}</button>;
  })}</div><small>Tap an adjacent lit square to move.</small></>;
}

function Timing({game,start,finish}: RoundProps) {
  const [target,setTarget]=useState(()=>.28+Math.random()*.45), [round,setRound]=useState(0), [points,setPoints]=useState(0),[last,setLast]=useState('');
  const marker=useRef<HTMLSpanElement>(null), started=useRef(0);
  const hash=Array.from(game.title).reduce((n,c)=>n+c.charCodeAt(0),0);
  const period=2100+(hash%5)*180-round*135, width=.17+(hash%3)*.02;
  useEffect(()=>{
    started.current=performance.now();let id=0;
    function frame(now:number){if(marker.current)marker.current.style.left=(100*timingPoint(now-started.current,period))+'%';id=requestAnimationFrame(frame);}
    id=requestAnimationFrame(frame);return ()=>cancelAnimationFrame(id);
  },[period,round]);
  function tap(){
    start();
    const error=Math.abs(timingPoint(performance.now()-started.current,period)-target);
    const gain=error<=width/2?100:error<=width?50:0;
    const msg=gain===100?'Right on the mark.':gain===50?'Close to the mark.':'Wide of the mark.';
    if(round===2)return finish(Math.round((points+gain)/3),msg+' Three attempts complete.');
    setPoints(points+gain);setLast(msg);setRound(round+1);setTarget(.15+Math.random()*.7);
  }
  return <><p>Attempt {round+1}/3</p><div className="lg-meter"><i style={{left:(target-width/2)*100+'%',width:width*100+'%'}}/><span ref={marker}/></div><p role="status">{last||'Aim for the highlighted band.'}</p><button className="lg-primary" onClick={tap}>{game.pieces[0]}</button></>;
}

function Four({start,finish}:RoundProps) {
  const [board,setBoard]=useState<number[]>(()=>Array(42).fill(0));
  function drop(col:number) {
    const mine=c4Drop(board,col,1)?.board;if(!mine)return;
    start();
    if(c4Winner(mine)===1)return finish(100,'You connected four.');
    if(c4Winner(mine)===3)return finish(75,'The board is full. A draw!');
    const next=c4Drop(mine,c4Ai(mine,2),2)!.board;
    if(c4Winner(next)===2)return finish(0,'The house connected four.');
    if(next.every(Boolean))return finish(75,'The board is full. A draw!');
    setBoard(next);
  }
  return <><p>You play coral. The house plays blue. Pick a column.</p><div className="lg-four">{range(7).map(col=><button key={col} disabled={!!board[col]} aria-label={'Drop in column '+(col+1)} onClick={()=>drop(col)}>{range(6).map(row=><i key={row} data-player={board[row*7+col]}/>)}</button>)}</div></>;
}

function Hoops({start,finish}:RoundProps) {
  const [distance,setDistance]=useState(()=>46+Math.floor(Math.random()*23)),[power,setPower]=useState(63),[made,setMade]=useState(0),[shot,setShot]=useState(0),[flight,setFlight]=useState(false),[feedback,setFeedback]=useState('');
  const ball=useRef<HTMLSpanElement>(null), frame=useRef(0);
  useEffect(()=>()=>cancelAnimationFrame(frame.current),[]);
  function launch(){
    if(flight)return;
    start();
    setFlight(true);
    const launchTime=performance.now(), rangeX=power*.98, rimX=distance;
    // At t=.75 the descending ball is level with the rim; adjust power for horizontal reach.
    const good=Math.abs(rangeX*.75-rimX)<=3.5;
    function animate(now:number) {
      const t=Math.min(1,(now-launchTime)/850);
      if(ball.current){ball.current.style.left=(6+t*rangeX)+'%';ball.current.style.bottom=(11+180*t*(1-t))+'%';}
      if(t<1){frame.current=requestAnimationFrame(animate);return;}
      const n=made+Number(good);
      if(shot===4){finish(n*20,n+' baskets from five shots.');return;}
      setMade(n);setShot(shot+1);setFeedback(good?'Swish!':rangeX*.75<rimX?'Short — add power.':'Long — use less power.');setDistance(46+Math.floor(Math.random()*23));setFlight(false);
      if(ball.current){ball.current.style.left='6%';ball.current.style.bottom='11%';}
    }
    frame.current=requestAnimationFrame(animate);
  }
  return <><p>Shot {shot+1}/5 · {made} baskets</p><div className="lg-court"><span ref={ball}>🏀</span><i style={{left:(6+distance)+'%'}}/></div>
    <label className="lg-power">Power {power}%<input aria-label="Shot power" type="range" min="45" max="100" value={power} disabled={flight} onChange={e=>setPower(Number(e.target.value))}/></label><p role="status">{feedback}</p><button className="lg-primary" disabled={flight} onClick={launch}>Shoot</button></>;
}

const rounds = { recall:Recall,pairs:Pairs,timing:Timing,route:Route,order:Order,sum:Sum,four:Four,hoops:Hoops,fishing:FishingRound,bowling:BowlingRound };
export default function LocalGameRounds(props: RoundProps) { const Round=rounds[props.game.kind];return <Round {...props}/>; }

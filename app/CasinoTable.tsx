'use client';
import { recordPlay, roundActivity } from './activityPlay';
import { useCallback, useEffect, useRef, useState } from 'react';
import { onRun } from './roomDo';
import { dealRound, handTotal, playCard, rankOf, type Round } from './practiceBlackjack';
import './casinoTable.css';

const ranks=['A','2','3','4','5','6','7','8','9','10','J','Q','K'];
const suits=['♣','♦','♥','♠'];
function Hand({ title, cards, concealed=false }: { title:string; cards:number[]; concealed?:boolean }) {
  const visible=concealed ? cards.slice(0,1) : cards;
  return <section className="wd-hand"><h3>{title} <small>{handTotal(visible)}</small></h3><div>
    {visible.map(card=>{
      const suit=Math.floor(card/13);
      return <span className={'wd-playing-card'+(suit===1 || suit===2 ? ' red' : '')} key={card}>{ranks[rankOf(card)-1]}<b>{suits[suit]}</b></span>;
    })}
    {concealed && <span className="wd-card-back" aria-label="Face-down card" />}
  </div></section>;
}

export default function CasinoTable() {
  const [round,setRound]=useState<Round|null>(null);
  const dialog=useRef<HTMLDialogElement>(null);
  const [activity] = useState(() => roundActivity('game:casino'));
  const deal = useCallback(() => {
    recordPlay('game:casino', 'selected'); activity.reset();
    activity.start();
    setRound(dealRound());
  },[activity]);
  useEffect(()=>onRun('practice21',deal),[deal]);
  useEffect(()=>{if(round?.result) activity.finish();},[round,activity]);
  const open=round!==null;
  useEffect(()=>{
    if(!open) return;
    const el=dialog.current!;
    el.showModal();
    return ()=>el.close();
  },[open]);
  if(!round) return null;
  return <dialog ref={dialog} className="wd-table" aria-labelledby="wd-title" onCancel={()=>setRound(null)}>
    <header><h2 id="wd-title">Blackjack practice</h2><button aria-label="Leave table" onClick={()=>setRound(null)}>×</button></header>
    <p>Get closer to 21 than the dealer. Free play.</p>
    <div className="wd-felt"><Hand title="Dealer" cards={round.dealer} concealed={!round.result}/><Hand title="Your hand" cards={round.player}/></div>
    <div aria-live="polite">{round.result || 'Hit for another card, or stand to let the dealer play.'}</div>
    <footer>{round.result ? <button onClick={deal}>Deal again</button> : <>
      <button onClick={()=>setRound(current=>current && playCard(current,'hit'))}>Hit</button>
      <button onClick={()=>setRound(current=>current && playCard(current,'stand'))}>Stand</button></>}</footer>
  </dialog>;
}

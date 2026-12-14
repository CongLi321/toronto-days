'use client';
import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { partyPhase, square } from '../server/firstParty.mjs';
import { partyDate, partyURL, timeLabel } from './partyTime';
import { send, useNet } from './net';
import { SPOT_OF_PLACE } from './spots';
import { VIRTUAL_POP } from './residents';
import { openPhone } from './phone/navigation';
import { joinPublicPlace, openSocialSquare } from './socialSquare';
import { onRun } from './roomDo';
import { openShare } from './shareUi';

import s from './square.module.css';

function consumeInvite() {
  const url = new URL(location.href);
  let invited = url.searchParams.get('party') === 'first';
  try {
    const age = Date.now() - Number(sessionStorage.getItem('td:party'));
    invited ||= age >= 0 && age < 3600000;
    sessionStorage.removeItem('td:party');
  } catch { /* storage disabled */ }
  if (url.searchParams.has('party')) {
    url.searchParams.delete('party');
    history.replaceState(history.state, '', url);
  }
  return invited && !['visit','meet','game','room','invite','arcade','billboard','billboardAd','exhibit','lap'].some(key => url.searchParams.has(key));
}

export function SquarePanel() {
  useEffect(() => {
    const meet = onRun('nathanMeet', openSocialSquare);
    const photo = onRun('nathanPhoto', () => openShare('photo'));
    return () => { meet(); photo(); };
  }, []);
  const [open, show] = useState(false), [now, tick] = useState(0), [copy, copied] = useState('');
  const ref = useRef<HTMLDialogElement>(null);
  const connected = useNet(n => n.status === 'on'), founder = useNet(n => n.me?.founder);
  const spots = useNet(n => n.publicSpots), offset = useNet(n => n.squareClockOffset || 0);
  useEffect(() => {
    const display = () => { copied(''); show(true); };
    window.addEventListener('td-open-square', display);
    // Wait for the game entry gate, including returning players pressing Continue.
    const t = setTimeout(() => { if (consumeInvite() && !joinPublicPlace(square)) display(); }, 150);
    return () => { clearTimeout(t); window.removeEventListener('td-open-square', display); };
  }, []);
  useEffect(() => {
    const update = () => tick(Date.now() + offset);
    update(); const id = setInterval(update, 15000);
    return () => clearInterval(id);
  }, [offset]);
  useEffect(() => {
    if (!open || !connected) return;
    const ask = () => send({ t:'square.list' });
    ask(); const id = setInterval(ask, 8000);
    return () => clearInterval(id);
  }, [open, connected]);
  useEffect(() => {
    const dialog = ref.current;
    if (!dialog || !open) return;
    dialog.showModal();
    return () => dialog.close();
  }, [open]);
  const phase = partyPhase(now), ended = phase === 'after';
  const others = Object.entries(spots || {}).filter(([id]) => id !== square && SPOT_OF_PLACE[id]).sort((a,b) => b[1]-a[1]);
  function go(place:string) { show(false); joinPublicPlace(place); }
  async function share() {
    const text = ended ? 'Meet me at the TORONTO sign in Toronto Days.' : 'Meet me at the TORONTO sign in Toronto Days! ' + partyDate;
    try {
      if (navigator.share) await navigator.share({title:'Toronto Days', text, url:partyURL});
      else { await navigator.clipboard.writeText(text+' '+partyURL); copied('Invite copied'); }
    } catch (e) { if ((e as Error).name !== 'AbortError') copied(partyURL); }
  }
  return <>
    <button className="pop" type="button" onClick={openSocialSquare} aria-haspopup="dialog" title="Meet other players at Nathan Phillips Square">{phase === 'live' ? 'Party live' : 'Square'}</button>
    {open && createPortal(<dialog ref={ref} className={s.dialog} aria-labelledby="square-title" onCancel={() => show(false)} onClick={e => { if(e.target === ref.current) show(false); }} onKeyDown={e => e.stopPropagation()}>
      <div className={s.inner}>
        <header><h2 id="square-title">Meet in Toronto</h2><button aria-label="Close" onClick={() => show(false)}>×</button></header>
        <section className={s.ticket}>
          <strong>{ended ? 'CITY MEETING POINT' : timeLabel(now)}</strong>
          <h3>Meet at the TORONTO sign</h3>
          <p>Nathan Phillips Square</p>
          {!ended && <p>{partyDate}</p>}
          {founder ? <b>★ Founding Resident · Earned</b> : !ended && <p>Be here during our first meetup to earn the Founding Resident badge.</p>}
          <button onClick={() => go(square)}>Go to the square · Free</button>
          {connected && spots && <small>{spots[square] ? spots[square] + (spots[square] === 1 ? ' other player here' : ' other players here') : 'No other players at the sign yet.'}</small>}
        </section>
        <div className={s.actions}><button onClick={share}>Invite a friend</button><button onClick={() => { show(false); openPhone('meetups'); }}>Make plans</button></div>
        {copy && <p role="status">{copy}</p>}
        <h3>Where people are playing</h3>
        <p>Tap a green dot to chat with a player. Purple diamonds mark AI neighbours. The {VIRTUAL_POP} AI neighbours are separate from the player count.</p>
        {!connected ? <p>Waiting for the city connection…</p> : !spots ? <p>Checking public landmarks…</p> : others.length ? others.map(([id,n]) => <button key={id} className={s.place} onClick={() => go(id)}>{SPOT_OF_PLACE[id].name} · {n}<b>Join →</b></button>) : <p>No other public landmarks are busy yet. Send a friend the square link to meet here.</p>}
      </div>
    </dialog>, document.body)}
  </>;
}

'use client';
import { useEffect, useState } from 'react';
import { partyPhase, partyStart } from '../../server/firstParty.mjs';
import { partyURL, timeLabel } from '../partyTime';
import s from './party.module.css';

function useClock(){
  const [now, set] = useState<number | null>(null);
  useEffect(() => { const tick = () => set(Date.now()); tick(); const id=setInterval(tick,15000); return () => clearInterval(id); }, []);
  return now;
}
export function PartyLink(){
  const now = useClock(), phase = partyPhase(now || 0);
  if (phase === 'after') return null;
  return <a className={s.link} href="/party">{phase === 'live' ? 'Live now' : 'Dec 11 · 8 PM ET'} &nbsp; Meet at the TORONTO sign →</a>;
}
export function PartyInvite(){
  const now = useClock(), ended = partyPhase(now || 0) === 'after';
  const [message, set] = useState('');
  const play = (process.env.NODE_ENV === 'development' ? '/play' : 'https://app.torontodays.com/')+'?party=first';
  async function invite(){
    const text = ended ? 'Meet me in Toronto Days at the TORONTO sign.' : 'Meet me at the TORONTO sign in Toronto Days on Friday, Dec 11 at 8 PM Toronto time. It’s in the game!';
    try {
      if(navigator.share) await navigator.share({title:'Toronto Days',text,url:partyURL});
      else { await navigator.clipboard.writeText(text+' '+partyURL); set('Invite copied. Send it to a friend!'); }
    } catch(e) { if((e as Error).name!=='AbortError') set(partyURL); }
  }
  return <main className={s.page}>
    <nav><a href="/">Toronto Days</a><a href="/guide">Player guide ↗</a></nav>
    <article>
      <div className={s.copy}>
        <span className={s.tag}>{now ? timeLabel(now) : 'First city meetup'}</span>
        <h1>Meet at the <em>Toronto sign.</em></h1>
        <p>Nathan Phillips Square, inside Toronto Days</p>
        {!ended && <><h2>Friday, December 11, 2026<br />8–9 PM Toronto time</h2>
        {now && Intl.DateTimeFormat().resolvedOptions().timeZone !== 'America/Toronto' && <small>Starts {new Date(partyStart).toLocaleString(undefined,{weekday:'short',month:'short',day:'numeric',hour:'numeric',minute:'2-digit',timeZoneName:'short'})} where you are.</small>}</>}
        <p>{ended ? 'The first party is over. The square is always open. Pick a time with a friend and use this link to meet there.' : 'Come solo or bring a friend. Spend a few minutes at the sign, meet someone and pick your next stop together. Drop in during the hour to earn a permanent Founding Resident badge.'}</p>
        <a className={s.play} href={play}>Enter the square <span>↗</span></a>
        <small>Free in your browser · Sign in with Google</small>
        <div className={s.links}><button onClick={invite}>Invite a friend</button>{!ended && <a href="/first-meetup.ics" download>Add to calendar</a>}</div>
        <span role="status">{message}</span>
      </div>
      <div className={s.photos}>
        <div className={s.art} role="img" aria-label="Toronto Days moving day illustration" />
        <div className={s.square} role="img" aria-label="In-game view of the colourful TORONTO sign, fountain arches and City Hall"><span>Where we’ll meet · In the game</span></div>
      </div>
    </article>
    <section><div><b>01 &nbsp; Find the sign</b><p>Use the link above, sign in and create or continue your character. Already playing? Tap Square at the top.</p></div>
    <div><b>02 &nbsp; Say hi</b><p>Tap a player with a green dot to chat. Purple diamonds mark AI neighbours. Try asking which Toronto spot they’d show a visitor.</p></div>
    <div><b>03 &nbsp; Make a plan</b><p>Open Square and choose Make plans. Invite someone to explore together or arrange another time to meet.</p></div></section>
    <footer>Virtual gathering only · No physical event at Nathan Phillips Square. &nbsp; <a href="/guide#community">Community guidelines</a></footer>
  </main>;
}

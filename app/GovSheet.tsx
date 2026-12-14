'use client';
// "Who runs this place": weekly municipal elections in Toronto.
// Opened from the map (the 🏛️ button). 2026-11-29: the seats are real now (server/gov.mjs): a player can stand for one seat with a line of their own,
// everyone has one vote per seat, the week's race is counted every Monday (Toronto time) and the winners hold the seat for the week after.
// Only real players run and vote: the residents of the game do neither, and no vote is ever made up.
import { useEffect, useState, useSyncExternalStore } from 'react';
import { act, send, useNet, type GovSeat } from './net';
import { LEVELS, holderText, untilText } from './govText';
import './travel.css'; import './gov.css';

let open = false; const subs = new Set<() => void>();
export const toggleGov = (v?: boolean) => { open = v ?? !open; subs.forEach((f) => f()); };
const sub = (f: () => void) => { subs.add(f); return () => { subs.delete(f); }; };

function Seat({ id, icon, name, what, s, me, online }: { id: string; icon: string; name: string; what: string; s: GovSeat | undefined; me: string; online: boolean }) {
  const [more, setMore] = useState(id === 'mayor'), [pitch, setPitch] = useState('');
  const held = !!s && s.holders.length > 0, cands = s?.cands || [];
  return (
    <div className={'gov-seat' + (more ? ' open' : '')}>
      <button className="gov-row" aria-expanded={more} onClick={() => setMore(!more)}>
        <i>{icon}</i><div><b>{name}</b><small>{what}</small></div><em className={held ? 'held' : undefined}>{online && s ? holderText(s) : online ? 'Loading…' : 'Offline'}</em>
      </button>
      {more && (
        <div className="gov-race">
          {held && s!.n > 1 && <p className="gov-who">Sitting now: {s!.holders.map((h) => h.name).join(', ')}</p>}
          {!online && <p className="gov-note">Not connected to the server, so the race cannot be shown.</p>}
          {online && s && !cands.length && <p className="gov-note">Nobody is running for this seat yet this week.</p>}
          {cands.map((c) => (
            <div className="gov-cand" key={c.id}>
              <div><b>{c.name}{c.id === me ? ' (you)' : ''}</b>{c.pitch && <small>“{c.pitch}”</small>}</div>
              <span className="gov-votes">{c.votes} vote{c.votes === 1 ? '' : 's'}</span>
              <button className={s?.mine === c.id ? 'on' : undefined} disabled={s?.mine === c.id} onClick={() => act({ t: 'gov.vote', seat: id, cand: c.id })}>{s?.mine === c.id ? '✓ Your vote' : 'Vote'}</button>
            </div>
          ))}
          {online && !s && <p className="gov-note">Loading the ballot…</p>}
          {online && s && (s.running
            ? <button className="gov-run ghost" onClick={() => act({ t: 'gov.withdraw' })}>Withdraw from this race</button>
            : <form className="gov-form" onSubmit={(e) => { e.preventDefault(); if (act({ t: 'gov.run', seat: id, pitch })) setPitch(''); }}>
                <input value={pitch} maxLength={80} placeholder="Your line to the voters (optional)" onChange={(e) => setPitch(e.target.value)} />
                <button className="gov-run" type="submit">{id === 'mayor' ? 'Run for mayor' : 'Run for this seat'}</button>
              </form>)}
        </div>
      )}
    </div>
  );
}

export default function GovSheet() {
  const on = useSyncExternalStore(sub, () => open, () => false);
  const gov = useNet((s) => s.gov), online = useNet((s) => s.status === 'on'), me = useNet((s) => s.me?.id || '');
  const [now, setNow] = useState(() => Date.now());
  /* ask for the picture when the sheet opens, and again every half minute while it is up (votes come in, the week may turn over) */
  useEffect(() => { if (!on || !online) return; setNow(Date.now()); send({ t: 'gov.get' }); const h = setInterval(() => { send({ t: 'gov.get' }); setNow(Date.now()); }, 30000); return () => clearInterval(h); }, [on, online]);
  useEffect(() => {
    if (!on) return;
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') toggleGov(false); };
    document.addEventListener('keydown',key);
    return () => document.removeEventListener('keydown',key);
  }, [on]);
  if (!on) return null;
  const seat = (id: string) => gov?.seats.find((x) => x.id === id), running = gov?.seats.find((x) => x.running);
  return (
    <div className="tvs-scrim" onClick={() => toggleGov(false)}>
      <div className="tvs gov" role="dialog" aria-modal="true" aria-label="Toronto elections" onClick={(e) => e.stopPropagation()}>
        <i className="tvs-grip" aria-hidden="true" />
        <div className="tvs-h"><div><b>Toronto elections</b><small>City Hall · Weekly player ballot</small></div><button aria-label="Close" onClick={() => toggleGov(false)}>✕</button></div>
        <p className="tvs-blurb">Stand for mayor, share a campaign line and cast your ballot. You can vote for yourself or another candidate.</p>
        <p className="gov-term">{online && gov ? <>🗳️ This week's election closes in <b>{untilText(gov.endsAt - now)}</b>. Ballots close Monday at midnight in Toronto. You can run for one seat at a time{running ? ' (you are running now)' : ''}.</> : '🗳️ Elections run every week. Connect to the server to vote or to run.'}</p>
        {LEVELS.map((l) => (
          <section key={l.title}><h3>{l.title}</h3>
            <div className="gov-box">{l.seats.map(([id, icon, name, what]) => <Seat key={id} id={id} icon={icon} name={name} what={what} s={seat(id)} me={me} online={online} />)}</div>
          </section>
        ))}
        <p className="gov-foot">Winners hold their seat for the following week. Only players vote and run; a seat nobody won stays open.</p>
      </div>
    </div>
  );
}

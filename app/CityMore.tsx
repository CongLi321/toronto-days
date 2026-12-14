'use client';
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import lots from '../server/houseLots.json';
import { HOMES } from './data';
import Face from './Face';
import { toggleGov } from './GovSheet';
import { homeInside } from './households';
import { HOME_HOOD, hoodAt } from './housePrice';
import { goInto, stayPut } from './moveDo';
import { act, send, useNet } from './net';
import { openPhone, messageResident } from './phone/Phone';
import { residents, awayAt } from './residents';
import { dayOf, set, todayEvent, todayGem, useGame } from './store';
import './cityMore.css';

const menuIcons = {
  Billboards: 'M3 5h18v12H3z M8 21v-4m8 4v-4 M6 13l4-4 3 3 2-2 3 3',
  Neighbours: 'M15 20v-2a5 5 0 0 0-10 0v2 M10 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7 M17 4a3.5 3.5 0 0 1 0 7m1 3a5 5 0 0 1 3 4v2',
  Government: 'M3 9l9-6 9 6H3z M5 20h14 M3 22h18 M6 10v8m4-8v8m4-8v8m4-8v8',
  Live: 'M12 21s7-6 7-12A7 7 0 0 0 5 9c0 6 7 12 7 12z M12 11a2 2 0 1 0 0-4 2 2 0 0 0 0 4',
  Settings: 'M3 6h8m4 0h6 M3 12h3m4 0h11 M3 18h11m4 0h3 M11 3v6M7 9v6m8 0v6'
} as const;
type Option = keyof typeof menuIcons;
type Page = 'Neighbours' | 'Live';
type Close = { close: () => void };

export default function CityMore() {
  const [menu,setMenu] = useState(false), [page,setPage] = useState<Page | null>(null);
  const trigger = useRef<HTMLButtonElement>(null), anchor = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    if (!menu) return;
    const outside = (e: PointerEvent) => { if (!anchor.current?.contains(e.target as Node)) setMenu(false); };
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') { setMenu(false); trigger.current?.focus(); } };
    document.addEventListener('pointerdown',outside); document.addEventListener('keydown',key);
    return () => { document.removeEventListener('pointerdown',outside); document.removeEventListener('keydown',key); };
  }, [menu]);
  function select(item: Option) {
    setMenu(false);
    if (item === 'Government') toggleGov(true);
    else if (item === 'Billboards' || item === 'Settings') set({panel: item === 'Billboards' ? 'ad' : 'menu'});
    else setPage(item);
  }
  const close = () => { setPage(null); trigger.current?.focus(); };
  return <span className="city-more" ref={anchor}>
    <button ref={trigger} className={'top2-btn' + (menu ? ' on' : '')} aria-expanded={menu} aria-controls="city-more-links" onClick={() => setMenu(!menu)}>▦ More</button>
    {menu && <span id="city-more-links" className="city-menu">{(Object.keys(menuIcons) as Option[]).map(label => <button key={label} onClick={() => select(label)}><svg aria-hidden="true" viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><path d={menuIcons[label]} /></svg>{label}</button>)}</span>}
    {page && createPortal(<CitySheet title={page === 'Live' ? 'Live now' : page} close={close}>
      {page === 'Neighbours' ? <Neighbours close={close} /> : <Live close={close} />}
    </CitySheet>,document.body)}
  </span>;
}

function CitySheet({ title, children, close }: Close & { title: string; children: ReactNode }) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => { const el = dialog.current!; el.showModal(); return () => el.close(); }, []);
  return <dialog className="city-sheet" ref={dialog} aria-label={title} onCancel={close} onClick={e => { if (e.target === e.currentTarget) close(); }}>
    <div><header><h2>{title}</h2><button onClick={close} aria-label="Close">×</button></header>{children}</div>
  </dialog>;
}

function Neighbours({ close }: Close) {
  const [openOnly,tab] = useState(false), [query,search] = useState(''), [page,turn] = useState(0), [count,more] = useState(12);
  const online = useNet(s => s.status === 'on'), directory = useNet(s => s.directory);
  const [now,setNow] = useState(Date.now);
  const q = query.trim().toLowerCase();
  const filters = useMemo(() => ({q,openOnly,page}),[q,openOnly,page]);
  useEffect(() => {
    const refresh = () => { setNow(Date.now()); if (online) send({t:'homes.list',...filters}); };
    const start = setTimeout(refresh,180), timer = setInterval(refresh,30000);
    return () => { clearTimeout(start); clearInterval(timer); };
  },[online,filters]);
  const data = online && directory?.q === q && directory.openOnly === openOnly && directory.page === page ? directory : null;
  const locals = useMemo(() => openOnly ? [] : residents().filter(r => r.name.toLowerCase().includes(q)),[openOnly,q]);
  const visit = (id: string) => { if (!stayPut() && act({t:'room.get',id})) close(); };
  return <>
    <div className="city-tabs" aria-label="Home directory">{['Neighbours','Open homes'].map((name,i) =>
      <button aria-pressed={openOnly === !!i} key={name} onClick={() => { tab(!!i); turn(0); more(12); }}>{name}</button>)}</div>
    <input className="city-search" aria-label="Find a neighbour" placeholder="Search by name" value={query} maxLength={40} onChange={e => { search(e.target.value); turn(0); more(12); }} />
    {openOnly && <div className="city-feature"><div><b>My home</b><small>{data ? (data.myOpen ? 'Open for visits' : 'Closed to public visits') + ' · ' + data.myStars + ' stars' : online ? 'Loading your home…' : 'Connect to open your home'}</small></div>
      {data && <button disabled={!data.hasRoom} onClick={() => act({t:'homes.open',open:!data.myOpen,...filters})}>{data.myOpen ? 'Close home' : 'Open home'}</button>}</div>}
    {data?.rows.map((h,i) => <div className="city-person" key={h.id}>
      {openOnly && <em>{page * 24 + i + 1}</em>}<span className={'city-face' + (h.on ? ' online' : '')}><Face look={h.look} name={h.name}/></span>
      <div><b>{h.name}</b><small>{HOMES[h.home]?.name || 'Home'} · {HOME_HOOD[h.home] || 'Toronto'} · {h.items} items</small></div>
      {openOnly && <button className="city-star" aria-label={(h.starred ? 'Remove star for ' : 'Star ') + h.name} aria-pressed={h.starred} onClick={() => act({t:'homes.star',id:h.id,on:!h.starred,...filters})}>★ {h.stars}</button>}
      <button onClick={() => visit(h.id)}>Visit</button></div>)}
    {data && (page > 0 || (page+1)*24 < data.total) && <div className="city-pager"><button disabled={!page} onClick={() => turn(page-1)}>Previous</button><button disabled={(page+1)*24 >= data.total} onClick={() => turn(page+1)}>Next</button></div>}
    {openOnly && data && !data.total && <p className="city-empty">{q ? 'No open homes match this name.' : 'No homes are open for visits yet.'}</p>}
    {openOnly && !online && <p className="city-empty">The open-home directory is available when connected.</p>}
    {!openOnly && locals.slice(0,count).map(r => {
      const [x,z] = lots[r.i], atHome = !awayAt(r.i,now);
      return <div className="city-person" key={r.id}><span title={atHome ? 'At home' : 'Out in the city'} className={'city-face' + (atHome ? ' online' : '')}><Face look={r.look} name={r.name}/></span>
        <div><b>{r.name}</b><small>{hoodAt(x,z)} · {atHome ? 'At home' : 'Out in the city'}</small></div>
        <button onClick={() => { close(); if (atHome) goInto(x,z,homeInside(r.i)); else messageResident(r.i); }}>{atHome ? 'Visit' : 'Chat'}</button></div>;
    })}
    {!openOnly && !locals.length && data && !data.total && <p className="city-empty">No neighbours match this name.</p>}
    {locals.length > count && <button className="city-wide" onClick={() => more(count+24)}>Show more neighbours</button>}
  </>;
}

function Live({close}: Close) {
  const [help,setHelp] = useState(false);
  const day = useGame(s => dayOf(s.mins)), gem = useGame(s => s.gem), event = useGame(s => s.event);
  const online = useNet(s => s.status === 'on'), parties = useNet(s => s.parties), me = useNet(s => s.me?.id);
  const [now,tick] = useState(Date.now);
  useEffect(() => { const refresh = () => { tick(Date.now()); if (online) send({t:'party.list'}); }; refresh(); const t = setInterval(refresh,30000); return () => clearInterval(t); },[online]);
  const today = event.day === day ? todayEvent() : null, found = gem.day === day && gem.found;
  return <><button className="city-help" aria-expanded={help} onClick={() => setHelp(!help)}>How it works {help ? '−' : '+'}</button>
    {help && <p className="city-note">Follow the daily clue to a place in Toronto. Walk inside to collect the gem. When a friend hosts a party, you can join it here until it ends.</p>}
    {today && <div className="city-feature"><div><small>City event</small><b>{today.name}</b><p>{today.text}</p></div></div>}
    <div className="city-feature"><div><small>Daily treasure hunt</small><b>{found ? 'Gem collected' : 'Find today’s gem'}</b><p>{found ? 'The next clue arrives tomorrow.' : todayGem().riddle}</p></div><button onClick={() => { close(); openPhone('task'); }}>Details</button></div>
    <h3>House parties</h3>{parties.filter(p => p.until > now).length ? parties.filter(p => p.until > now).map(p => <div className="city-person" key={p.id}><div><b>{p.name}’s party</b><small>{Math.ceil((p.until-now)/60000)} min left</small></div>{p.id !== me && <button onClick={() => { if (!stayPut() && act({t:'room.get',id:p.id})) close(); }}>Join</button>}</div>)
      : <p className="city-empty">{online ? 'No friends are hosting right now.' : 'Connect to see friends’ parties.'}</p>}
  </>;
}

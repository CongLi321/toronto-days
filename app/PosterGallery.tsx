'use client';
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { slotOf } from '../server/adslots.mjs';
import { useNet } from './net';
import { AD_EMAIL } from './billboardCopy';
import { POSTERS, POSTER_ROTATION_MS, isBellBlackFriday, posterAt, watchPosterSchedule } from './billboardPosters';
import { DISTRICTS, type DistrictId } from './data';

export function boardName(location: string): string {
  const slot = slotOf(location);
  if (slot) return slot.name;
  const [kind, district] = location.split('.');
  if ((kind === 'scene' || kind === 'street') && Object.hasOwn(DISTRICTS,district)) return DISTRICTS[district as DistrictId].name;
  return location || 'Toronto';
}

export function AdvertiseHere({location, contact}: {location: string; contact?: string}) {
  const subject = encodeURIComponent('Billboard advertising · ' + location);
  return <footer className="board-advertise">
    <a href={'mailto:'+AD_EMAIL+'?subject='+subject} aria-label={'Contact '+AD_EMAIL+' to add your ad'}><span><strong>Add your ad here</strong><small>{AD_EMAIL}</small></span><b aria-hidden="true">↗</b></a>
    {contact && !contact.includes(AD_EMAIL) && <p>{contact}</p>}
  </footer>;
}

export default function PosterGallery({initial = 0, board = ''}: {initial?: number; board?: string}) {
  const track = useRef<HTMLDivElement>(null);
  const [index, setIndex] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [feedback, setFeedback] = useState('');
  const [manualLink, setManualLink] = useState('');
  const seasonal = useSyncExternalStore(watchPosterSchedule, isBellBlackFriday, () => false);
  const posterLinks = useNet(n => n.posterLinks);
  const posters = POSTERS.map((_, i) => posterAt((initial + i) % POSTERS.length, seasonal));

  const go = useCallback((i: number) => {
    const el = track.current;
    const card = el?.children[i] as HTMLElement | undefined;
    if (el && card) el.scrollLeft = card.offsetLeft;
  }, []);
  useEffect(() => {
    const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
    const update = () => setPlaying(!motion.matches);
    update();
    motion.addEventListener('change', update);
    return () => motion.removeEventListener('change', update);
  }, []);
  useEffect(() => {
    if (!playing) return;
    const timer = window.setInterval(() => {
      if (!document.hidden) go((index + 1) % POSTERS.length);
    }, POSTER_ROTATION_MS);
    return () => window.clearInterval(timer);
  }, [index, playing, go]);

  async function share(id: string) {
    const link = new URL('https://app.torontodays.com/');
    if (slotOf(board)) link.searchParams.set('billboard', board);
    link.searchParams.set('billboardAd', id);
    setFeedback('');
    setManualLink('');
    try {
      if (navigator.share) await navigator.share({title:'Toronto Days · '+boardName(board),url:link.href});
      else { await navigator.clipboard.writeText(link.href); setFeedback('Billboard link copied.'); }
    } catch (error) {
      if ((error as Error).name !== 'AbortError') setManualLink(link.href);
    }
  }

  return <section className="board-gallery" aria-label="Browse billboard posters">
    <div className="board-status"><strong><i /> On air</strong><span>{posters.length} ads · {POSTER_ROTATION_MS / 1000}s each</span>
      <button type="button" onClick={() => setPlaying(!playing)} aria-label={playing ? 'Pause rotation' : 'Resume rotation'}>{playing ? 'Pause' : 'Play'}</button>
    </div>
    <div className="board-track" ref={track} onPointerDown={() => setPlaying(false)} onFocus={() => setPlaying(false)}
      onKeyDown={e => {
        if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
        e.preventDefault(); setPlaying(false);
        const next = (index + (e.key === 'ArrowRight' ? 1 : -1) + posters.length) % posters.length;
        go(next);
        (track.current?.children[next] as HTMLElement | undefined)?.querySelector('a')?.focus({preventScroll:true});
      }}
      onScroll={e => {
        const el = e.currentTarget;
        const step = (el.children[1] as HTMLElement).offsetLeft;
        if (step) setIndex(Math.max(0, Math.min(posters.length - 1, Math.round(el.scrollLeft / step))));
      }}>
      {posters.map(p => <article key={p.id} className="board-campaign" data-campaign={p.id} aria-label={p.brand}>
        <a className="board-art" href={p.image} target="_blank" rel="noopener noreferrer" aria-label={'View full poster · '+p.title} style={{backgroundColor:p.paper}}>
          <img src={p.image} alt={p.title} /><span aria-hidden="true">⛶</span>
        </a>
        <div className="board-attribution"><b>{p.brand}</b><small>{p.link.category}</small></div>
        <a className="board-offer" href={posterLinks[p.id] || p.link.url} target="_blank" rel="noopener noreferrer">{p.link.label}<span aria-hidden="true">↗</span></a>
        <button className="board-share" type="button" onClick={() => void share(p.id)}>Share this billboard</button>
      </article>)}
    </div>
    <div className="board-pages" role="group" aria-label="Choose a campaign">{posters.map((p,i) =>
      <button key={p.id} type="button" aria-label={p.brand} aria-pressed={index === i} onClick={() => {setPlaying(false); go(i);}}><span /></button>)}</div>
    {feedback && <small role="status">{feedback}</small>}
    {manualLink && <input aria-label="Billboard share link" readOnly value={manualLink} onFocus={e => e.currentTarget.select()} />}
  </section>;
}

'use client';
// The furniture catalog sheet (opened from the sofa tab at home, or the used furniture shop on the street).
// Pill tabs scroll sideways; every card has a drawn thumbnail of the real 3D prop, price, effect chips and "Buy & place".
import { useEffect, useMemo, useRef, useState } from 'react';
import { FLOORS, FURN, WALLS } from './data';
import { STYLE_SETS, TABS, TAB_NAMES, fxChips, idsIn, metaOf, thumbOf, CATS, type StyleSet, type Tab } from './furnCatalog';
import { MOTORCYCLES, ownedMotorcycle } from './motorcycles';
import { drawThumb } from './furnThumb';
import { buyFurn, set, setSkin, useGame } from './store';
import './furnShop.css';

const money = (n: number) => '$' + Math.round(n).toLocaleString('en-US');

function Thumb({ id }: { id: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const parts = useMemo(() => thumbOf(id), [id]);
  useEffect(() => { if (ref.current && parts) drawThumb(ref.current, parts); }, [id, parts]);
  if (!parts) return <div className="fs-ico">{metaOf(id).icon}</div>;
  return <canvas ref={ref} width={220} height={160} className="fs-thumb" aria-label={FURN[id]?.name} />;
}

function Card({ id, atHome, onPlace }: { id: string; atHome: boolean; onPlace?: () => void }) {
  const f = FURN[id], cash = useGame((s) => s.money), have = useGame((s) => s.owned[id] || 0), placed = useGame((s) => s.furn.filter((x) => x.t === id).length);
  if (!f) return null;
  const m = metaOf(id);
  const buy = () => { if (cash < f.price) return; buyFurn(id); if (atHome) { set({ panel: null, placing: id }); onPlace?.(); } };
  return (
    <div className="fs-card">
      <Thumb id={id} />
      <b className="fs-name">{f.name}</b>
      <div className="fs-sub">{TAB_NAMES[m.cat]}{m.style ? ' · ' + STYLE_SETS[m.style].name : ''}{m.wall ? ' · wall' : ''}</div>
      <div className="fs-chips">{fxChips(id).map((c) => <span key={c}>{c}</span>)}</div>
      {(have > 0 || placed > 0) && <div className="fs-own">{placed ? `${placed} placed` : ''}{placed && have ? ' · ' : ''}{have ? `${have} in storage` : ''}</div>}
      <button className="fs-buy" disabled={cash < f.price} onClick={buy}><span>{money(f.price)}</span>{atHome ? 'Buy & place' : 'Buy'}</button>
    </div>
  );
}

function Finishes() {
  const wall = useGame((s) => s.wall), floor = useGame((s) => s.floor), skins = useGame((s) => s.skins), cash = useGame((s) => s.money);
  return (
    <>
      <h4 className="fs-h">Wall paint</h4>
      <div className="fs-swatches">
        {Object.entries(WALLS).map(([id, w]) => { const has = !w.price || skins.includes('wall:' + id), on = wall === id; return (
          <button key={id} className={'fs-sw' + (on ? ' on' : '')} disabled={on || (!has && cash < w.price)} onClick={() => setSkin('wall', id)}>
            <i style={{ background: w.color }} /><b>{w.name.replace(' (included)', '')}</b><small>{on ? 'In use' : has ? 'Owned · use' : money(w.price)}</small>
          </button>); })}
      </div>
      <h4 className="fs-h">Flooring</h4>
      <div className="fs-swatches">
        {Object.entries(FLOORS).map(([id, f]) => { const has = !f.price || skins.includes('floor:' + id), on = floor === id; return (
          <button key={id} className={'fs-sw' + (on ? ' on' : '')} disabled={on || (!has && cash < f.price)} onClick={() => setSkin('floor', id)}>
            <i style={{ background: `repeating-linear-gradient(0deg, ${f.cols[0]} 0 6px, ${f.cols[1]} 6px 12px, ${f.cols[2]} 12px 18px)` }} /><b>{f.name.replace(' (included)', '')}</b><small>{on ? 'In use' : has ? 'Owned · use' : money(f.price)}</small>
          </button>); })}
      </div>
      <h4 className="fs-h">Rugs, curtains &amp; wall panels</h4>
    </>
  );
}

export default function FurnShop({ atHome, onPlace }: { atHome: boolean; onPlace?: () => void }) {
  const [tab, setTab] = useState<Tab>('all');
  const bike = useGame(s => s.ebike > 0 ? ownedMotorcycle(s.motorcycle) : null);
  const parked = useGame(s => s.furn.some(f => f.t === bike));
  const grid = (ids: string[]) => <div className="fs-grid">{ids.map((id) => <Card key={id} id={id} atHome={atHome} onPlace={onPlace} />)}</div>;
  let body;
  if (tab === 'all') body = CATS.map((c) => <section key={c}><h4 className="fs-h">{TAB_NAMES[c]}</h4>{grid(idsIn(c))}</section>);
  else if (tab === 'styles') body = (Object.keys(STYLE_SETS) as StyleSet[]).map((st) => (
    <section key={st}><h4 className="fs-h">{STYLE_SETS[st].name}</h4><div className="fs-blurb">{STYLE_SETS[st].blurb}</div>{grid(CATS.flatMap((c) => idsIn(c)).filter((id) => metaOf(id).style === st))}</section>
  ));
  else if (tab === 'design') body = <><Finishes />{grid(idsIn('design'))}</>;
  else body = grid(idsIn(tab));
  return (
    <div className="fs">
      <div className="fs-tabs" role="tablist">
        {TABS.map((t) => <button key={t} role="tab" aria-selected={tab === t} className={tab === t ? 'on' : ''} onClick={() => setTab(t)}>{TAB_NAMES[t]}</button>)}
      </div>
      <div className="note">{atHome ? 'Buy & place, then tap the floor (wall pieces snap to the back wall). Tap a placed piece to use it.' : 'Pieces you buy here wait in storage until you go home and place them.'}{' Comfort points (lighting, art, luxury) lift your mood.'}</div>
      {bike && tab === 'all' && <div className="fs-vehicle">
        <div><strong>{MOTORCYCLES[bike].name}</strong><small>{parked ? 'On display at home' : 'Your motorcycle'}</small></div>
        {atHome ? <button className="fs-buy" onClick={() => { set({placing:bike,panel:null}); onPlace?.(); }}>{parked ? 'Move motorcycle' : 'Place motorcycle'}</button> : <small>Place it when you get home.</small>}
      </div>}
      {body}
    </div>
  );
}

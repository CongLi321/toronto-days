'use client';
// "How to get there": tap a place and this sheet comes up first — Walk (free) · Motorcycle · GO Train / GO Train · Uber · Drive (transit.ts WAYS order),
// what each costs, how long it takes and what it is like;
// 选好了点“出发”，就上路：一段真的在路上走的画面（RideScene.tsx），到了才扣钱、过时间。
// 算术在 transit.ts，扣钱过时间在 store.ts 的 travelBy。
import { useEffect, useMemo, useState } from 'react';
import { DISTRICTS, HOMES, PLACE_DEFS } from './data'; import { LAYOUTS } from './layouts';
import { todOf } from './realClock';
import { nbOk, set, travelBy, useGame } from './store';
import { WAIT_MS, defaultWay, isRush, travelKm, rideMs, trips, type Trip, type Way } from './transit';
import { closeTrip, startRide, tripWhy, useTrip } from './trip'; import { walkOnMap } from './walkMap';
import { afterTrip, borderNote } from './moveDo'; import { whyLine } from './moveRule'; import './move.css'; import { placeLine } from './placeGo';
import { getNet, leaveVisit } from './net';
import './travel.css';

const fx = (t: Trip) => [t.fx.energy ? `Energy ${t.fx.energy > 0 ? '+' : ''}${t.fx.energy}` : '', t.fx.fun ? `Mood ${t.fx.fun > 0 ? '+' : ''}${t.fx.fun}` : '', t.fx.hygiene ? `Hygiene ${t.fx.hygiene}` : '', t.fit ? 'Fitness up a bit' : ''].filter(Boolean).join(' · ');

export default function TravelSheet() {
  const to = useTrip();
  const homeTrip = tripWhy() === 'home';
  const home = useGame(s => s.home);
  const district = useGame((s) => s.district), money = useGame((s) => s.money), ebike = useGame((s) => s.ebike), car = useGame((s) => s.car), mins = useGame((s) => s.mins);
  const [pick, setPick] = useState<Way | null>(null);
  useEffect(() => { setPick(null); }, [to]);
  /* what there is to do there: one chip for each kind of place on that street */
  const chips = useMemo(() => { if (!to || !LAYOUTS[to]) return []; const seen = new Set<string>(); for (const b of LAYOUTS[to]().blds) if (b.place && PLACE_DEFS[b.place] && b.place !== 'home') seen.add(b.place); return [...seen].slice(0, 12).map((id) => PLACE_DEFS[id]); }, [to]);
  if (!to || !DISTRICTS[to]) return null;
  const hour = todOf(mins) / 60, list = trips(district, to, hour, { money, ebike, car, taxiOff: nbOk('deng') }, homeTrip);
  const choosing = homeTrip && pick === null;
  const way = pick ?? defaultWay(list), t = list.find((x) => x.way === way)!, d = DISTRICTS[to], km = travelKm(district, to, homeTrip), fromName = DISTRICTS[district]?.name || 'here', border = borderNote(to);
  /* 出发：上路。车费和时间到了才算（中途刷新页面的话，人还在原地，钱没动） */
  const start = () => {
    if (choosing || !t.ok) return; const dest = to, way = t.way;
    const why = tripWhy(); /* 关单子之前先记下：这一趟是去上班、回家，还是去某栋楼（到了要做的事不一样） */
    closeTrip(); set({ panel: null }); /* 路上就是路上：出发时把还开着的卡（老街区那扇门的「回家 · 怎么去」之类）一起收起来，不然它会一直盖在路上的画面上 */
    if (homeTrip && getNet().visit) leaveVisit();
    const arrive = () => { afterTrip(why, travelBy(way, dest, homeTrip)); };
    const toName = homeTrip ? 'Home · '+d.name : d.name;
    if (way === 'walk') { walkOnMap(dest, toName, arrive, homeTrip); return; }
    startRide({ way, to: dest, fromName, toName, mins: t.mins, fare: t.fare, crowded: !!t.crowded, car, ms: rideMs(way, t.mins), waitMs: WAIT_MS[way] }, arrive);
  };
  return (
    <div className="tvs-scrim" onClick={closeTrip}>
      <div className="tvs" onClick={(e) => e.stopPropagation()}>
        <i className="tvs-grip" aria-hidden="true" />
        <div className="tvs-h"><div><b>{homeTrip ? 'Go home' : d.name}</b><small>{homeTrip ? [HOMES[home]?.name, d.name].filter(Boolean).join(' · ') : d.line}</small></div><button aria-label="Can't go" onClick={closeTrip}>✕</button></div>
        {!homeTrip && <p className="tvs-blurb">{d.blurb}</p>}
        {!homeTrip && chips.length > 0 && <div className="tvs-chips">{chips.map((p) => <span key={p.name}>{p.icon} {p.name}</span>)}</div>}
        <div className="tvs-from">From {fromName} · about {km} km{isRush(hour) ? <em>Rush hour now</em> : null}{border ? <em style={{ display: 'inline-block' }}>{border}</em> : null}</div>{/* 刚在水牛城过了关：那句提示被这张单子盖住了，过境的钱写在出发的地方旁边（moveDo.ts 的 borderNote）；整块换行，不从中间断开 */}
        {(placeLine(to, tripWhy()) || whyLine(tripWhy())) && <div className="tvs-why">{placeLine(to, tripWhy()) || whyLine(tripWhy())}</div>}{/* 记着到了进哪一家（手机「找地方」、地图上的店牌、航站楼）就写那一家，比“到了直接进去”清楚 */}
        <div className="tvs-ways">
          {list.map((x) => (
            <button key={x.way} data-way={x.way} aria-pressed={!choosing && x.way === way} className={(!choosing && x.way === way ? 'on' : '') + (x.ok ? '' : ' no')} onClick={() => setPick(x.way)}>
              <span>{x.icon}</span><b>{x.name}</b><small>{x.way === 'walk' ? 'Free' : !x.ok && (x.way === 'ebike' || x.way === 'car') && !x.why.startsWith('Costs') ? 'None' : x.fare ? '$' + x.fare : 'Free'}</small>
            </button>
          ))}
        </div>
        {!choosing && <div className="tvs-card">
          <div className="tvs-big">{t.icon}</div>
          <div className="tvs-info"><b>{t.name} · {t.mins} min · {t.fare ? '$' + t.fare : 'Free'}</b><small>{t.note}</small>{fx(t) && <i>{fx(t)}</i>}</div>
        </div>}
        <button className="tvs-go" data-go disabled={choosing || !t.ok} onClick={start}>{choosing ? 'Choose how to get home' : t.ok ? `Go · ${t.name}${t.fare ? ' $' + t.fare : ''}` : t.why}</button>
      </div>
    </div>
  );
}

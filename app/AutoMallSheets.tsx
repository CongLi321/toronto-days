'use client';
// The Auto Mall's sheets (2026-11-28): buying a car should feel like buying a home, so it is a walk-through, not a one-tap row.
//   the model list → a car's inspection card (specs, what it does in the game) → compare up to three side by side → the checkout sheet (every dollar you pay today,
//   what you keep paying after) → pay → the key handover: confetti, the keys passed over, the car rolls out of the delivery bay, a card to share.
// The 3D side (price tags over the cars, the delivery bay) is ShowroomBits.tsx; the numbers are carShop.ts; the open sheet is carShopUi.ts. Mounted in SheetBits.tsx.
import { useEffect, useMemo } from 'react';
import Face from './Face';
import { MOTORCYCLES, MOTORCYCLE_IDS, isMotorcycle, motorcycleCredit, ownedMotorcycle, type MotorcycleId } from './motorcycles';
import { motorcycleBody } from './rooms/motorcycleBody';
import { CARS, PLATE_PRICE } from './data';
import { CAR_MODELS, HERO_CAR } from './carModels';
import { USED_CARS, COMPARE_MAX, FINANCE_NOTE, LICENCE_FEE, carQuote, compareRows, fmtMoney, gameRows, readyToBuy, specRows, tradeInOf, HST_RATE } from './carShop';
import { SHOW_ORDER, celebrate, closeCarShop, carNear, inspectCar, openCarList, openCheckout, openUsedCars, openUsedBikes, openCompare, showroomPlan, toggleCmp, useCarUi } from './carShopUi';
import { carBody } from './rooms/autoMall';
import { nextRung, rungBold } from './bigGoal';
import { onRun } from './roomDo';
import { openShare, shareCardOf } from './shareUi';
import { buyCar, buyUsedMotorcycle, plateEbike, get, useGame } from './store';
import './carshop.css';

/** A side view of the block-art body, drawn from the same parts the showroom uses (boxes as rectangles, wheels as circles) */
export function CarProfile({ id, className }: { id: string; className?: string }) {
  const shapes = useMemo(() => {
    const parts = (isMotorcycle(id) ? motorcycleBody(id) : carBody(id)).filter((p) => p.p[0] + p.s[0] / 2 >= -0.05 || p.g !== 'box').sort((a, b) => (a.g === 'cyl' ? 1 : 0) - (b.g === 'cyl' ? 1 : 0) || a.p[0] - b.p[0]);
    return parts.map((p, i) => {
      if (p.g === 'cyl' && p.rz) return p.p[0] >= 0 ? <circle key={i} cx={p.p[2]} cy={-p.p[1]} r={p.s[0]} fill={p.c} /> : null;
      if (p.g === 'sph') return <circle key={i} cx={p.p[2]} cy={-p.p[1]} r={p.s[1]} fill={p.c} />;
      if (p.g !== 'box' || p.rx || p.rz) return null;
      return <rect key={i} x={p.p[2] - p.s[2] / 2} y={-(p.p[1] + p.s[1] / 2)} width={p.s[2]} height={p.s[1]} fill={p.c} rx={0.04} />;
    });
  }, [id]);
  return <svg className={className} viewBox={isMotorcycle(id) ? "-1.6 -1.6 3.2 1.7" : "-3 -2.1 6 2.2"} aria-hidden="true"><rect x={-3} y={-0.02} width={6} height={0.04} fill="rgba(0,0,0,.12)" />{shapes}</svg>;
}

const name = (id: string) => CARS[id]?.name ?? id;

function ListSheet() {
  const car = useGame((s) => s.car), cmp = useCarUi((s) => s.compare);
  return (
    <div className="cs-scrim" onClick={closeCarShop}>
      <div className="cs-modal" onClick={(e) => e.stopPropagation()}>
        <button className="cs-x" aria-label="Close" onClick={closeCarShop}>✕</button>
        <div className="cs-h"><b>🚗 Auto Mall · the showroom floor</b><small>Eight models, all electric. Tap one to inspect it, add up to {COMPARE_MAX} to compare, then choose.</small></div>
        <div className="cs-grid">
          {SHOW_ORDER.map((id) => (
            <button key={id} className={'cs-tile' + (car === id ? ' mine' : '') + (cmp.includes(id) ? ' cmp' : '')} onClick={() => inspectCar(id)}>
              <CarProfile id={id} className="cs-tile-car" />
              <b>{id === HERO_CAR ? '★ ' : ''}{name(id)}</b><small>{CAR_MODELS[id]?.bodyName} · {CAR_MODELS[id]?.seats} seats</small><em>{car === id ? 'You drive this' : fmtMoney(CARS[id].price)}</em>
            </button>
          ))}
        </div>
        <div className="cs-btns"><button className="ghost" disabled={cmp.length < 2} onClick={openCompare}>⚖️ Compare ({cmp.length}/{COMPARE_MAX})</button></div>
      </div>
    </div>
  );
}

function InspectCard({ id }: { id: string }) {
  const car = useGame((s) => s.car), cmp = useCarUi((s) => s.compare), c = CARS[id], m = CAR_MODELS[id], q = carQuote(id, car);
  const i = SHOW_ORDER.indexOf(id), step = (k: number) => inspectCar(SHOW_ORDER[(i + k + SHOW_ORDER.length) % SHOW_ORDER.length]);
  if (!c || !m || !q) return null;
  const inCmp = cmp.includes(id);
  return (
    <div className="cs-side" role="dialog" aria-label={`${c.name} details`}>
      <button className="cs-x" aria-label="Close" onClick={closeCarShop}>✕</button>
      <div className="cs-h"><b>{id === HERO_CAR ? '★ ' : ''}{c.name}</b><small>{m.bodyName} · {m.seats} seats · electric</small></div>
      <div className="cs-hero" style={{ ['--paint' as string]: m.color }}>
        <CarProfile id={id} className="cs-hero-car" />
        <div className="cs-price"><span>Price</span><b>{fmtMoney(c.price)}</b><small>Total today {fmtMoney(q.total)} with HST, plates and insurance{q.tradeIn ? ` (after your trade-in)` : ''}</small></div>
      </div>
      <p className="cs-desc">{c.desc}</p>
      <div className="cs-sec">Specs</div>
      <dl className="cs-dl">{specRows(id).map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
      <div className="cs-sec">In the game</div>
      <dl className="cs-dl">{gameRows(id).map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
      <div className="cs-btns">
        <button className="ghost nav" aria-label="Previous model" onClick={() => step(-1)}>‹</button>
        <button className={'ghost' + (inCmp ? ' on' : '')} data-act="cmp" onClick={() => toggleCmp(id)}>{inCmp ? '✓ Comparing' : '＋ Compare'}</button>
        <button className="ghost" data-act="cmp-open" disabled={cmp.length < 2} onClick={openCompare}>⚖️ {cmp.length}/{COMPARE_MAX}</button>
        <button className="ghost nav" aria-label="Next model" onClick={() => step(1)}>›</button>
      </div>
      <div className="cs-btns"><button disabled={car === id} onClick={() => openCheckout(id, true)}>Buy used · {fmtMoney(USED_CARS[id].price)}</button></div>
      <div className="cs-btns"><button data-act="choose" disabled={car === id} onClick={() => openCheckout(id)}>{car === id ? 'You drive this one' : 'Choose new →'}</button></div>
      <button className="cs-link" onClick={openCarList}>See all eight models</button>
    </div>
  );
}

function CompareSheet() {
  const car = useGame((s) => s.car), cmp = useCarUi((s) => s.compare), rows = compareRows(cmp, car);
  return (
    <div className="cs-scrim" onClick={closeCarShop}>
      <div className="cs-modal wide" onClick={(e) => e.stopPropagation()}>
        <button className="cs-x" aria-label="Close" onClick={closeCarShop}>✕</button>
        <div className="cs-h"><b>⚖️ Compare side by side</b><small>Green is the best value in each row. Pick up to {COMPARE_MAX} models.</small></div>
        <div className="cs-chips">{SHOW_ORDER.map((id) => <button key={id} className={cmp.includes(id) ? 'on' : ''} onClick={() => toggleCmp(id)}>{cmp.includes(id) ? '✓ ' : ''}{name(id)}</button>)}</div>
        {cmp.length === 0 ? <p className="cs-desc">Pick models above to compare them.</p> : (
          <div className="cs-tablewrap">
            <table className="cs-table">
              <thead><tr><th />{cmp.map((id) => <th key={id}><CarProfile id={id} className="cs-th-car" /><b>{name(id)}</b><small>{CAR_MODELS[id]?.bodyName}</small></th>)}</tr></thead>
              <tbody>
                {rows.map((r) => <tr key={r.label}><th>{r.label}</th>{r.cells.map((v, k) => <td key={k} className={r.best[k] ? 'best' : ''}>{v}</td>)}</tr>)}
                <tr><th />{cmp.map((id) => <td key={id}><button className="cs-mini" data-act={'choose-' + id} disabled={car === id} onClick={() => openCheckout(id)}>{car === id ? 'Yours' : 'Choose'}</button> <button className="cs-mini ghost" onClick={() => inspectCar(id)}>Details</button></td>)}</tr>
              </tbody>
            </table>
          </div>
        )}
        <p className="cs-fine">Monthly cost is the weekly insurance × 52 ÷ 12; parking is extra every drive. Drive times are the same for every model.</p>
      </div>
    </div>
  );
}

function UsedCarsSheet({ bikes }: { bikes: boolean }) {
  const car = useGame((s) => s.car);
  const bike = useGame((s) => s.ebike ? ownedMotorcycle(s.motorcycle) : null);
  return (
    <div className="cs-scrim" onClick={closeCarShop}>
      <section className="cs-modal" role="dialog" aria-label="Used Car Sales" onClick={(e) => e.stopPropagation()}>
        <button className="cs-x" aria-label="Close" onClick={closeCarShop}>✕</button>
        <div className="cs-h"><b>Used Car Sales</b><small>Financial District · Auto Mall</small></div>
        <div className="cs-chips" aria-label="Vehicle type">
          <button className={!bikes ? 'on' : ''} aria-pressed={!bikes} onClick={openUsedCars}>Cars ({SHOW_ORDER.length})</button>
          <button className={bikes ? 'on' : ''} aria-pressed={bikes} onClick={openUsedBikes}>Motorcycles ({MOTORCYCLE_IDS.length})</button>
        </div>
        <div className="cs-grid">{(bikes ? MOTORCYCLE_IDS : SHOW_ORDER).map(id => {
          const motor = isMotorcycle(id), offer = motor ? MOTORCYCLES[id] : USED_CARS[id];
          const owned = motor ? bike === id : car === id;
          return <button key={id} className="cs-tile" disabled={!motor && owned} onClick={() => motor ? inspectCar(id) : openCheckout(id, true)}>
            <CarProfile id={id} className="cs-tile-car" />
            <b>{offer.year} {motor ? MOTORCYCLES[id].name : name(id)}</b>
            <small>{motor ? MOTORCYCLES[id].body : CAR_MODELS[id].bodyName} · {offer.km.toLocaleString('en-CA')} km</small>
            <em>{owned ? 'Yours' : fmtMoney(offer.price)}</em>
          </button>;
        })}</div>
      </section>
    </div>
  );
}

function MotorcycleCard({ id }: { id: MotorcycleId }) {
  const bike = MOTORCYCLES[id], status = useGame(s => s.ebike), cash = useGame(s => s.money);
  const current = useGame(s => s.ebike ? ownedMotorcycle(s.motorcycle) : null);
  const mine = current === id, credit = motorcycleCredit(current), due = bike.price - credit;
  return <div className="cs-scrim" onClick={closeCarShop}><section className="cs-modal" role="dialog" aria-label={bike.name} onClick={e => e.stopPropagation()}>
    <button className="cs-x" aria-label="Close" onClick={closeCarShop}>✕</button>
    <div className="cs-h"><b>{bike.name}</b><small>{bike.year} · {bike.body} · {bike.km.toLocaleString('en-CA')} km</small></div>
    <div className="cs-hero"><CarProfile id={id} className="cs-hero-car" /></div>
    <p className="cs-desc">{bike.detail}</p>
    {mine ? <>
      <p className="cs-desc" role="status">Your motorcycle. Choose Motorcycle when you travel.{status === 2 ? ' Your M2 licence and plate are ready.' : ''}</p>
      {status === 1 && <div className="cs-btns"><button disabled={cash < PLATE_PRICE} onClick={plateEbike}>Get M2 licence and plate · {fmtMoney(PLATE_PRICE)}</button></div>}
    </> : <>
      <dl className="cs-dl"><div><dt>Asking price</dt><dd>{fmtMoney(bike.price)}</dd></div>
        {current && <div><dt>Trade in {MOTORCYCLES[current].name}</dt><dd>−{fmtMoney(credit)}</dd></div>}
        <div><dt>{due < 0 ? 'Cash back' : 'Due today'}</dt><dd>{fmtMoney(Math.abs(due))}</dd></div></dl>
      <p className="cs-fine">A licence and plate for this motorcycle cost {fmtMoney(PLATE_PRICE)} after purchase.</p>
      <div className="cs-btns"><button disabled={cash < due} onClick={() => buyUsedMotorcycle(id)}>{cash < due ? 'Insufficient cash' : current ? 'Confirm trade-in' : 'Buy motorcycle'}</button></div>
    </>}
    <button className="cs-link" onClick={openUsedBikes}>Back to motorcycles</button>
  </section></div>;
}

function CheckoutSheet({ id, used = false }: { id: string; used?: boolean }) {
  const car = useGame((s) => s.car), money = useGame((s) => s.money), bank = useGame((s) => s.bank);
  const q = carQuote(id, car, used); if (!q) return null;
  const ready = readyToBuy(q, { money, bank });
  const pay = () => { const first = !get().car; if (buyCar(id, used)) celebrate(id, first); };
  return (
    <div className="cs-scrim" onClick={closeCarShop}>
      <div className="cs-modal" onClick={(e) => e.stopPropagation()}>
        <button className="cs-x" aria-label="Close" onClick={closeCarShop}>✕</button>
        <div className="cs-h"><b>🧾 Checkout · {name(id)}</b><small>{used ? `Pre-owned · ${USED_CARS[id].year} · ${USED_CARS[id].km.toLocaleString('en-CA')} km` : 'Everything you pay today, and what it costs to keep.'}</small></div>
        <CarProfile id={id} className="cs-co-car" />
        <div className="cs-bill">
          <div><span>Vehicle price</span><b>{fmtMoney(q.price)}</b></div>
          {q.tradeIn > 0 && car && <div><span>Trade-in: your {name(car)} (70%)</span><b>−{fmtMoney(q.tradeIn)}</b></div>}
          <div><span>HST {Math.round(HST_RATE * 100)}%{q.tradeIn ? ' (on the price after trade-in)' : ''}</span><b>{fmtMoney(q.hst)}</b></div>
          <div><span>Licence plates & registration</span><b>{fmtMoney(LICENCE_FEE)}</b></div>
          <div><span>First week of insurance</span><b>{fmtMoney(q.insurance)}</b></div>
          <div className="tot"><span>{q.total < 0 ? 'You get back today' : 'Total today'}</span><b>{fmtMoney(Math.abs(q.total))}</b></div>
        </div>
        <div className="cs-sec">After today</div>
        <div className="cs-bill small">
          <div><span>Insurance, every week with your rent</span><b>{fmtMoney(q.weekly)} / week</b></div>
          <div><span>Parking, every time you drive somewhere</span><b>{fmtMoney(q.parking)} / drive</b></div>
          <div><span>Dealer buyback (70% of new list price)</span><b>{fmtMoney(tradeInOf(id))}</b></div>
        </div>
        <div className="cs-sec">Payment</div>
        <p className="cs-fine">{FINANCE_NOTE}</p>
        <div className="cs-have"><span>Cash on hand <b>{fmtMoney(money)}</b></span><span>Savings <b>{fmtMoney(bank)}</b></span></div>
        {ready.lines.map((l) => <div key={l.why} className="cs-need"><b>⚠️ {l.why}</b><small>{l.how}</small></div>)}
        <div className="cs-btns"><button className="ghost" onClick={() => used ? openUsedCars() : inspectCar(id)}>‹ Back</button><button data-act="pay" disabled={!ready.ok} onClick={pay}>{ready.ok ? `Pay ${fmtMoney(q.total)} · take the keys` : 'Not yet'}</button></div>
      </div>
    </div>
  );
}

const CONFETTI = ['#d52b1e', '#ffd23f', '#22c55e', '#4fa3e0', '#ff8a3d', '#ffffff'];
function DoneCard({ id, first }: { id: string; first: boolean }) {
  const look = useGame((s) => s.look), me = useGame((s) => s.name), mins = useGame((s) => s.mins), w = useGame((s) => s);
  const rung = useMemo(() => nextRung(w), [w]), day = Math.floor(mins / 1440) + 1, inHall = !!showroomPlan();
  const share = () => { const ach = shareCardOf('ach', { id: 'car' }); openShare(ach ? 'ach' : 'life', ach ? { id: 'car' } : {}); };
  return (
    <div className="cs-party" role="dialog" aria-label="You bought a car">
      <div className="cs-confetti" aria-hidden="true">{Array.from({ length: 48 }, (_, k) => <i key={k} style={{ left: `${(k * 37) % 100}%`, background: CONFETTI[k % CONFETTI.length], animationDelay: `${(k % 12) * 0.12}s`, animationDuration: `${2.4 + (k % 5) * 0.35}s` }} />)}</div>
      <div className="cs-done">
        <div className="cs-keys" aria-hidden="true"><span className="who">🧑‍💼</span><span className="key">🔑</span><Face look={look} name={me || 'Me'} className="cs-me" /></div>
        <small className="cs-tag">{first ? 'Milestone · Day ' + day : 'New ride · Day ' + day}</small>
        <b className="cs-big">{first ? 'You bought your first car!' : 'You traded up!'}</b>
        <CarProfile id={id} className="cs-done-car" />
        <div className="cs-model">{name(id)}<small>{CAR_MODELS[id]?.bodyName} · green Ontario plates</small></div>
        <ul className="cs-list">
          {inHall && <li>🎀 Watch the delivery bay: it&apos;s rolling out now.</li>}
          <li>🏠 It&apos;ll be parked outside your home. Pick 🚗 Drive when you travel.</li>
          <li>😊 Mood +{CARS[id]?.mood} for as long as you own it.</li>
          {rung && <li>{rungBold(rung)}</li>}
        </ul>
        <div className="cs-btns"><button className="ghost" onClick={share}>📣 Share</button><button onClick={closeCarShop}>Drive it home</button></div>
      </div>
    </div>
  );
}

export default function CarShop() {
  const view = useCarUi((s) => s.view);
  /* "Inspect" on a display car (roomUse.ts run 'carlook'): you walk up to it and its card opens */
  useEffect(() => onRun('carlook', (spot) => { const p = showroomPlan(); const id = p ? carNear(p, spot.c[0], spot.c[1]) : null; if (!id) return false; inspectCar(id); }), []);
  if (!view) return null;
  if (view.k === 'used') return <UsedCarsSheet bikes={!!view.bikes} />;
  if (view.k === 'bike') return <MotorcycleCard id={view.id} />;
  if (view.k === 'list') return <ListSheet />;
  if (view.k === 'inspect') return <InspectCard id={view.id} />;
  if (view.k === 'compare') return <CompareSheet />;
  if (view.k === 'checkout') return <CheckoutSheet id={view.id} used={view.used} />;
  return <DoneCard id={view.id} first={view.first} />;
}

'use client';
// 点大地图上的一栋小楼弹出来的卡：
//   街坊的家——是谁家、他这会儿在不在（地图绿点表示已有屋主）、和他聊天、看他的资料。别人家不能敲门进去（2026-11-28 主人定的：只可以聊天）；
//   空房——在哪个区、卖多少钱、买下以后每周收多少租，够钱就能买；
//   你买下的——进去、看收租。
import { DISTRICTS } from './data';
import Face from './Face';
import { closeHouse, useHouse } from './houseUi';
import { plotArea, plotKey, plotPrice, plotRent, plotState } from './plots';
import { fmtRent, hoodAt, houseQuote } from './housePrice';
import { openResident } from './residentChat';
import { awayAt, people } from './residents';
import { messageResident, openPhone } from './phone/Phone';
import { requestHousePurchase, useNet } from './net';
import { useGame } from './store';
import './house.css';

const yuan = (n: number) => '$' + Math.round(n).toLocaleString('en-US');

export default function HouseCard() {
  const h = useHouse(); const money = useGame((s) => s.money), plots = useGame((s) => s.plots);
  const owners = useNet(s=>s.plotOwners), me = useNet(s=>s.me);
  const market = useNet(s=>s.status==='on' && s.plotMarket);
  if (!h) return null;
  const key = plotKey(h.x,h.z), owner = owners[key];
  const state = plotState(h.k, h.x, h.z, plots), area = plotArea(h.x, h.z), go = () => { const f = h.enter; closeHouse(); f(); };
  let body;
  if (state === 'resident') {
    const o = people()[h.k], away = awayAt(h.k, Date.now()), out = away ? (away.d as keyof typeof DISTRICTS) : null;
    body = (
      <>
        <div className="hc-h"><b>🏠 {o.name}’s home</b><small>{hoodAt(h.x, h.z)} ({area}) · House with a yard</small></div>
        <div className="hc-who">
          <Face look={o.look} name={o.name} className={'hc-face' + (out === null ? ' on' : '')} />
          <div><b>{o.name}</b><small>{o.job} · From {o.from} · {o.years > 0 ? `${o.years} years in Toronto` : 'New to Toronto this year'}</small>
            <em className={out === null ? 'on' : ''}>{out === null ? '● Home right now' : away?.why === 'work' ? `○ At work in ${DISTRICTS[out]?.name || 'town'}` : `○ Out, currently in ${DISTRICTS[out]?.name || 'town'}`}</em></div>
        </div>
        <p>You can message {o.name} even when they’re out.</p>
        <div className="hc-btns"><button onClick={() => { closeHouse(); messageResident(h.k); }}>💬 Chat with them</button><button className="ghost" onClick={() => { closeHouse(); openResident(h.k); }}>View their profile</button></div>
      </>
    );
  } else if (owner && owner.id !== me?.id) {
    body = <><div className="hc-h"><b>🏠 {owner.name}’s home</b><small>{hoodAt(h.x,h.z)} · Privately owned</small></div>
      <div className="hc-btns"><button onClick={()=>{closeHouse(); openPhone('wx',{...owner,no:'',bio:'',where:'',on:false});}}>💬 Chat with owner</button></div></>;
  } else if (state === 'sale' && !owner) {
    const price = plotPrice(h.x, h.z), short = Math.max(0, price - money), q = houseQuote(h.x, h.z);
    body = (
      <>
        <div className="hc-h"><b>🏷️ House for sale</b><small>{q.hood} ({area}) · Residential property · Move-in ready</small></div>
        <div className="hc-price"><span>Asking price · CAD</span><b>{yuan(price)}</b><small>Rental income after you buy: about {fmtRent(plotRent(price))}, counted in your net worth</small></div>
        <p>{q.line}.{q.extras.length > 1 ? ` Also: ${q.extras.map((e) => `${e.why} ${e.pct < 0 ? '−' : '+'}${Math.abs(e.pct)}%`).join(', ')}.` : ''} Paid in full, no mortgage.</p>
        <div className="hc-btns">
          <button disabled={short > 0 || !market} onClick={() => { requestHousePurchase(key); }}>{!market ? 'Connect to buy' : short > 0 ? `Buy · ${yuan(short)} short` : `Buy ${yuan(price)}`}</button>
        </div>
      </>
    );
  } else {
    const mine = plots.find((p) => p.key === plotKey(h.x, h.z)), q = houseQuote(h.x, h.z);
    body = (
      <>
        <div className="hc-h"><b>🏡 My house</b><small>{q.hood} ({area}) · Residential property</small></div>
        <div className="hc-price"><span>Bought for</span><b>{yuan(mine?.paid || owner?.paid || 0)}</b><small>Rental income {fmtRent(plotRent(mine?.paid || owner?.paid || 0))} · Market value today {yuan(q.price)}</small></div>
        <div className="hc-btns"><button onClick={go}>🚪 Enter</button></div>
      </>
    );
  }
  return (
    <div className="hc-scrim" onClick={closeHouse}>
      <div className="hc" role="dialog" aria-label="Property details" onClick={(e) => e.stopPropagation()}>
        <button className="hc-x" aria-label="Close" onClick={closeHouse}>✕</button>
        {body}
      </div>
    </div>
  );
}

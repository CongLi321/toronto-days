'use client';
import { LOT, STOCKS, changeAt, history, indexAt, isOpen, priceAt } from '../stocks';
import { buyStock, sellStock, useGame } from '../store';
import { Head } from './ui';

const money = (n: number) => '$' + Math.round(n).toLocaleString('en-US');
// North American convention: green is up, red is down
const col = (v: number) => (v > 0 ? '#0a8f4e' : v < 0 ? '#d93025' : '#8a86a0');

function Spark({ data, color }: { data: number[]; color: string }) {
  const lo = Math.min(...data), hi = Math.max(...data), span = hi - lo || 1;
  const pts = data.map((v, i) => `${(i / (data.length - 1)) * 60},${22 - ((v - lo) / span) * 20}`).join(' ');
  return <svg width="60" height="24" viewBox="0 0 60 24" aria-hidden><polyline points={pts} fill="none" stroke={color} strokeWidth="1.6" strokeLinejoin="round" /></svg>;
}

/** 多村证券：游戏里的虚拟股市 */
export default function StockApp({ back }: { back: () => void }) {
  const mins = useGame((s) => s.mins), cash = useGame((s) => s.money), hold = useGame((s) => s.stocks);
  const open = isOpen(mins), idx = indexAt(mins), day = Math.floor(mins / 1440);
  const value = Object.entries(hold).reduce((a, [id, h]) => a + priceAt(id, mins) * h.n, 0), cost = Object.values(hold).reduce((a, h) => a + h.cost, 0);
  return (
    <div className="ph-app">
      <Head title="Bay Street Securities" sub={open ? '● Market open' : 'Market closed · Weekdays 9:30–11:30 AM, 1:00–3:00 PM'} onBack={back} />
      <div className="ph-body">
        <div className="stk-top"><div><small>6ix Index</small><b style={{ color: col(idx - 3000) }}>{idx.toFixed(2)}</b></div><div><small>Holdings value</small><b>{money(value)}</b></div><div><small>Unrealized P/L</small><b style={{ color: col(value - cost) }}>{value - cost >= 0 ? '+' : ''}{money(value - cost).replace('$-', '-$')}</b></div></div>
        {Object.entries(STOCKS).map(([id, s]) => { const p = priceAt(id, mins), ch = changeAt(id, mins), h = hold[id]; const need = Math.round(p * LOT); return (
          <div className="stk" key={id}>
            <div className="stk-h"><div><b>{s.name}</b><small>{s.code}</small></div><Spark data={history(id, mins)} color={col(ch)} /><div className="stk-p" style={{ color: col(ch) }}><b>{p.toFixed(2)}</b><small>{ch > 0 ? '+' : ''}{ch.toFixed(2)}%</small></div></div>
            <small className="stk-d">{s.desc}{h ? ` Holding ${h.n} shares, cost ${(h.cost / h.n).toFixed(2)}, P/L ${Math.round(p * h.n - h.cost) >= 0 ? '+' : ''}${Math.round(p * h.n - h.cost)}` : ''}</small>
            <div className="stk-b">
              <button disabled={!open || cash < need} onClick={() => buyStock(id, 1)}>Buy {LOT} shares {money(need)}</button>
              <button disabled={!open || !h || h.day === day} onClick={() => sellStock(id, 1)}>{h && h.day === day ? 'Sell tomorrow' : `Sell ${LOT} shares`}</button>
            </div>
          </div>
        ); })}
        <p className="tip" style={{ padding: '0 12px 16px' }}>Orders are in blocks of {LOT} shares. A stock can move at most 10% in a day, shares bought today can be sold from tomorrow, and each trade has a 0.1% commission. The companies and prices here are all made up for the game. They have nothing to do with real markets and are not investment advice.</p>
      </div>
    </div>
  );
}

'use client';
import { useMemo, useState } from 'react';
import { GUIDE } from '../guide';
import { Empty, Head } from './ui';

export default function GuideApp({ back }: { back: () => void }) {
  const [q, setQ] = useState(''); const [open, setOpen] = useState('');
  const total = useMemo(() => GUIDE.reduce((n, c) => n + c.items.length, 0), []);
  const key = q.trim();
  const shown = useMemo(() => GUIDE.map((c) => ({ ...c, items: key ? c.items.filter(([a, b]) => a.includes(key) || b.includes(key)) : c.items })).filter((c) => c.items.length), [key]);
  return (
    <>
      <Head title="Newcomer Guide" sub={`${total} entries · Look here when you're not sure how to play`} onBack={back} />
      <div className="ph-body">
        <div className="list">
          <input className="guide-q" value={q} maxLength={12} placeholder="Search, e.g. status, stall, friends" onChange={(e) => setQ(e.target.value)} />
          {shown.map((c) => (
            <div key={c.cat}>
              <h4>{c.icon} {c.cat}</h4>
              {c.items.map(([a, b]) => { const id = c.cat + a, on = open === id || !!key; return (
                <div className={'guide-item' + (on ? ' on' : '')} key={a} onClick={() => setOpen(open === id ? '' : id)}>
                  <b>{a}<i>{on ? '−' : '+'}</i></b>
                  {on && <p>{b}</p>}
                </div>
              ); })}
            </div>
          ))}
          {!shown.length && <Empty>Nothing found. Try another word, or ask Maple, the AI on your phone.</Empty>}
        </div>
      </div>
    </>
  );
}

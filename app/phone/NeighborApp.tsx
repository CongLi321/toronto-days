'use client';
import { DISTRICTS, GIFTS } from '../data';
import { NB_MAX, NB_PERK_AT, NEIGHBORS, nbLabel } from '../neighbors';
import { dayOf, giftNeighbor, set, talkNeighbor, useGame } from '../store';
import { openTrip } from '../trip';
import { Head } from './ui';

/** 街坊：几位有名字的 NPC，当面聊天、送东西，处出交情 */
export default function NeighborApp({ back }: { back: () => void }) {
  const nb = useGame((s) => s.nb), day = useGame((s) => dayOf(s.mins)), cash = useGame((s) => s.money);
  const here = useGame((s) => (s.mode === 'street' ? s.district : ''));
  return (
    <>
      <Head title="Neighbours" sub="Each day you can chat once in person and give one gift" onBack={back} />
      <div className="ph-body">
        <div className="list">
          {Object.entries(NEIGHBORS).map(([id, n]) => {
            const s = nb[id] || { v: 0, talk: -1, gift: -1 }; const near = here === n.where; const g = GIFTS[n.likes];
            return (
              <div className="nbcard" key={id}>
                <div className="li" style={{ background: 'none', padding: 0 }}>
                  <span className="ava sq">{n.icon}</span>
                  <div><b>{n.name} <em className="badge">{nbLabel(s.v)} {s.v}</em></b><small style={{ whiteSpace: 'normal' }}>{n.role}. Usually in {DISTRICTS[n.where].name}.</small></div>
                </div>
                <div className="bar" style={{ margin: '6px 0 2px' }}><span style={{ width: 'auto' }}>Bond</span><div><i style={{ width: `${(s.v / NB_MAX) * 100}%`, background: s.v >= NB_PERK_AT ? '#ff7043' : '#ffb74d' }} /></div><em>{s.v}</em></div>
                <small className="tip" style={{ margin: '2px 0 6px' }}>{s.v >= NB_PERK_AT ? '✅ ' : `🔒 At bond ${NB_PERK_AT}: `}{n.perk}{g ? ` · Likes ${g.name}` : ''}</small>
                <div className="prof-acts" style={{ margin: 0 }}>
                  {near ? (
                    <>
                      <button className="primary" disabled={s.talk === day} onClick={() => talkNeighbor(id)}>{s.talk === day ? 'Chatted today' : '💬 Chat'}</button>
                      {g && <button disabled={s.gift === day || cash < g.price} onClick={() => giftNeighbor(id, n.likes)}>{s.gift === day ? 'Gift given today' : `${g.icon} Give ${g.name} $${g.price}`}</button>}
                    </>
                  ) : <button onClick={() => { set({ panel: null }); openTrip(n.where); }}>🧭 Go to {DISTRICTS[n.where].name} to find them</button>}
                </div>
              </div>
            );
          })}
          <small className="tip">Neighbours have to be met in person: go to their usual district first, then open this. At bond {NB_PERK_AT} you get a perk that never expires.</small>
        </div>
      </div>
    </>
  );
}

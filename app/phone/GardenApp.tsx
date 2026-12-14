'use client';
import { useState } from 'react';
import { CROPS, POTS } from '../data';
import { dayOf, harvest, plant, useGame } from '../store';
import { Head } from './ui';

/** 阳台菜园：出租屋阳台上的几个泡沫箱。买种子种下去，过几天熟了拿去楼下卖 */
export default function GardenApp({ back }: { back: () => void }) {
  const garden = useGame((s) => s.garden), cash = useGame((s) => s.money), day = useGame((s) => dayOf(s.mins));
  const [pick, setPick] = useState<number | null>(null);
  return (
    <>
      <Head title="Balcony Garden" sub={`${POTS} planter boxes · Sell what you grow when it's ripe`} onBack={back} />
      <div className="ph-body">
        <div className="list">
          {Array.from({ length: POTS }, (_, i) => {
            const g = garden[i]; const c = g ? CROPS[g.crop] : null;
            const left = g && c ? Math.max(0, c.days - (day - g.day)) : 0;
            return (
              <div className="li" key={i}>
                <span className="ava sq">{c ? (left ? '🌱' : c.icon) : '🪴'}</span>
                <div><b>{c ? c.name : `Planter ${i + 1}`}</b><small style={{ whiteSpace: 'normal' }}>{c ? (left ? `${left} more days to ripen` : `Ripe. Sells for about $${c.sell}`) : 'Empty. Pick a seed to plant'}</small></div>
                {c ? <button disabled={left > 0} onClick={() => harvest(i)}>{left ? 'Growing' : 'Harvest'}</button> : <button className={pick === i ? 'ghost' : ''} onClick={() => setPick(pick === i ? null : i)}>{pick === i ? 'Hide' : 'Plant'}</button>}
              </div>
            );
          })}
          {pick !== null && !garden[pick] && (
            <>
              <h4>What to plant</h4>
              {Object.entries(CROPS).map(([id, c]) => (
                <div className="li" key={id}>
                  <span className="ava sq">{c.icon}</span>
                  <div><b>{c.name} <em className="badge">{c.days} days to ripen</em></b><small style={{ whiteSpace: 'normal' }}>{c.desc} Sells ripe for about ${c.sell} .</small></div>
                  <button disabled={cash < c.seed} onClick={() => { plant(pick, id); setPick(null); }}>Seeds ${c.seed}</button>
                </div>
              ))}
            </>
          )}
          <small className="tip">Toronto summers are warm and veggies grow fast. A blizzard will wreck them, so harvest ahead of time. The higher your Cooking, the better your produce looks.</small>
        </div>
      </div>
    </>
  );
}

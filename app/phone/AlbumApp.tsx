'use client';
import { ALBUM, ALBUM_REWARD, STAMP_REWARD, STAMP_TOTAL } from '../album';
import { useGame } from '../store';
import { Head } from './ui';
import { openPhone } from './navigation';

/** 打卡集邮：三组章，集齐有奖 */
export default function AlbumApp({ back }: { back: () => void }) {
  const got = useGame((s) => s.stamps);
  return (
    <div className="ph-app">
      <Head title="Stamp Album" sub={`${got.length} / ${STAMP_TOTAL} stamps collected`} onBack={back} />
      <div className="ph-body"><button className="meet-inbox" onClick={()=>openPhone('memories')}>Open your Toronto photo album →</button>
        {ALBUM.map((set) => { const n = set.stamps.filter((x) => got.includes(x.key)).length; return (
          <div key={set.id}>
            <h4 className="alb-h">{set.name} <small>{n}/{set.stamps.length}{n === set.stamps.length ? ' · Complete ✓' : ` · Set bonus \$${set.reward}`}</small></h4>
            <div className="alb">
              {set.stamps.map((x) => { const on = got.includes(x.key); return (
                <div key={x.key} className={'alb-s' + (on ? ' on' : '')}><span>{on ? x.icon : '❔'}</span><b>{x.name}</b><small>{on ? x.fact : x.hint}</small></div>
              ); })}
            </div>
          </div>
        ); })}
        <p className="tip" style={{ padding: '0 12px 16px' }}>Each stamp pays ${STAMP_REWARD}.{ALBUM.length} sets: complete them all for another ${ALBUM_REWARD} and the "Toronto Insider" title.</p>
      </div>
    </div>
  );
}

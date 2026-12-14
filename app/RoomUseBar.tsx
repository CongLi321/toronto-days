'use client';
// 屏幕左下角（底栏上方）那一块：一个 44 像素的圆按钮「🖐」（右上角的小数字是这间屋能做几件事），点开是一列小按钮；
// 选中一件以后出一条：「🏃 跑步机 · 跑十分钟 · $3 · 10 分钟　〔跑十分钟〕　✕」。给手机上用拇指的人：屋里的小标太小，点不准也能从这里点。
// 挂在 InsideExtras.tsx 里（那里挂到 body 上，场所的卡靠右的时候，roomx.css 让这一块留在卡的左边）。
// 这里永远不改 panel：在场所的屋里，谁把 panel 改掉或清掉，人就被弹出屋（见 InsideBar.tsx）。
import { useEffect, useMemo, useState } from 'react';
import type { Inside } from './households';
import { costOf, doThing, whyNot } from './roomDo';
import { buttonOf, isDoing, menuOf, pickSpot, toggleList, useRoomUi } from './roomUi';
import { barLine, type Spot } from './roomUse';
import { enterPlace, useGame } from './store';
import { expandVenue } from './venueSheet';
import { otherPlaces } from './placeInside';
import { linkedPlaces } from './roomLinks';
import { PLACE_DEFS } from './data';
import { stayPut } from './moveDo';
import { SquareActivities, LapConsole, MuseumLabels } from './GtaActivities';
import CasinoTable from './CasinoTable';
import { openUsedCars } from './carShopUi';

const NONE: Spot[] = [];

export default function RoomUseBar({ v, onExit }: { v: Inside; onExit: () => void }) {
  const spots = useRoomUi((s) => (s.id === v.id ? s.spots : NONE)), sel = useRoomUi((s) => s.sel), list = useRoomUi((s) => s.list), doing = useRoomUi((s) => s.doing);
  /* 钱、精力、钟点变了，按钮上的「钱不够」「太累了」「没开门」跟着变 */
  const money = useGame((s) => s.money), energy = useGame((s) => s.energy), mins = useGame((s) => s.mins);
  const busy = useGame((s) => !!s.shift || !!s.mini || !!s.ride); /* 在上班答题、摆摊、跑单：这一块先收起来 */
  /* 做着的那 6 秒一过，按钮要自己亮回来 */
  const [, setTick] = useState(0);
  useEffect(() => { if (!doing) return; const left = doing.until - Date.now(); if (left <= 0) return; const h = setTimeout(() => setTick((x) => x + 1), left + 30); return () => clearTimeout(h); }, [doing]);
  const menu = useMemo(() => menuOf(spots), [spots]);
  const district = useGame(s => s.district);
  const others = v.place ? [...new Set([...otherPlaces(district, v.place), ...linkedPlaces(district, v.place)])] : [];
  if (busy) return null;
  const choose = (action: () => void) => { toggleList(false); action(); };
  const pick = sel >= 0 ? spots[sel] : undefined, now = Date.now();
  const doingThing = isDoing(now) && doing ? spots[doing.i]?.thing ?? null : null;
  const btn = pick ? buttonOf(pick.thing, whyNot(pick.thing, { money, energy, mins }, v.place), doingThing) : null;
  return (
    <>
      {v.place === 'sp_baoan' && <SquareActivities key={v.id} />}
      {v.place === 'sp_velodrome' && <LapConsole key={v.id} />}
      {v.place === 'sp_motormuseum' && <MuseumLabels key={v.id} />}
      {v.place === 'sp_casino' && <CasinoTable key={v.id} />}
      {list && (
        <div className="rx-list" role="menu" aria-label="Things to do here">
          {v.place && <button role="menuitem" onClick={() => choose(expandVenue)}>Venue activities</button>}
          {v.place === 'cars' && <button role="menuitem" onClick={() => choose(openUsedCars)}>Used inventory</button>}
          {v.place === 'trip_guanlan' && <button role="menuitem" onClick={() => choose(() => window.dispatchEvent(new CustomEvent('gallery-art', { detail: 0 })))}>View art</button>}
          {others.map(id => <button key={id} role="menuitem" onClick={() => choose(() => { if (!stayPut()) enterPlace(id); })}>{PLACE_DEFS[id].name}</button>)}
          <button role="menuitem" onClick={() => choose(onExit)}>{district === 'airport' ? 'View apron' : 'Go out'}</button>
          {menu.map((sp) => <button key={sp.i} role="menuitem" className={pick?.thing.label === sp.thing.label ? 'on' : ''} onClick={() => pickSpot(sp.i)}>{sp.thing.icon} {sp.thing.label}</button>)}
        </div>
      )}
      <div className="rx-use">
        <button className={'rx-hand' + (list ? ' on' : '')} aria-label="Things to do here" aria-expanded={list} onClick={() => toggleList()}>🖐</button>
        {pick && btn && (
          <div className="rx-bar">
            <span>{barLine(pick.thing, costOf(pick.thing))}</span>
            <button className="rx-go" disabled={btn.off} onClick={() => doThing(pick)}>{btn.text}</button>
            <button className="rx-x" aria-label="Cancel" onClick={() => pickSpot(-1)}>✕</button>
          </div>
        )}
      </div>
    </>
  );
}

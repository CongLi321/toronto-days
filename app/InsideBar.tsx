'use client';
// Synchronize the scene and venue panel even when no venue controls are visible.
import { useEffect, useRef } from 'react';
import { doorOf } from './buildings';
import { PLACE_DEFS } from './data';
import { clearStreetSpot, enterInside, insideNow, leaveInside, saveStreetSpot, useInside } from './inside';
import InsideExtras, { useInsideExtras } from './InsideExtras';
import { indoorSpotPlace, insideOfPlace } from './placeInside';
import { pendingNow } from './mapGo';
import RoomOnline from './RoomOnline';
import { enterPlace, get, go, set, useGame } from './store';
import { stayPut } from './moveDo';
import { myPos } from './voice';
import './venue.css'; import './insidecam.css';
import { Stick } from './Hud';
import { collapseVenue, useVenueOpen } from './venueSheet';

export default function InsideBar() {
  const v = useInside((s) => s.at), mode = useGame((s) => s.mode), district = useGame((s) => s.district), panel = useGame((s) => s.panel), busy = useGame((s) => !!s.shift);
  useInsideExtras(v); /* 屋里屏幕上另外多出来的东西（InsideExtras.tsx）要一直跑的那一部分：不在屋里也要跑，所以放在下面那句提前返回的前面 */
  /* 在屋里的时候点了底下的按钮去别处（回家、看地图、换一条街）：就算出了门 */
  const was = useRef(mode + ':' + district), seen = useRef(v);
  useEffect(() => {
    const now = mode + ':' + district;
    if (seen.current !== v) { seen.current = v; was.current = now; return; } /* 刚进了一间屋子（比如坐车到了公司，一到就进去打卡）：这一次换地方不算出门 */
    if (now !== was.current) { was.current = now; leaveInside(); }
  }, [mode, district, v]);
  /* 进场所：卡开了，就进到它的屋里；卡关了，就出门。上班的那一会儿卡是收起来的，人还在屋里，下了班卡再打开 */
  const worked = useRef(false);
  const onPearsonApron = useRef(false);
  // The district default opens a panel one render before we enter its room.
  // Carry that cause only to the matching door, never to a later visit.
  const autoDoor = useRef<string | null>(null);
  const hasApron = mode === 'street' && district === 'airport';
  useEffect(() => { if (!hasApron) onPearsonApron.current = false; }, [hasApron]);
  useEffect(() => {
    const at = insideNow(), s0 = get();
    /* 到了一栋楼跟前（健身房、网吧、银行……这些地标本身就是一栋楼）：直接进屋，不在门口的广场上站着。跑单、上班的那一会儿除外 */
    const automatic = autoDoor.current === district + ':' + panel;
    autoDoor.current = null;
    if (!at && !panel && pendingNow()?.district !== district && !onPearsonApron.current && mode === 'street' && !s0.ride && !s0.shift && !s0.mini) {
      const main = indoorSpotPlace(district);
      if (main) { autoDoor.current = district + ':' + main; enterPlace(main); return; }
    }
    if (panel && !at && mode === 'street') {
      const into = insideOfPlace(district, panel, undefined, doorOf(district, panel, myPos.x, myPos.z));
      if (into) { saveStreetSpot(district, myPos.x, myPos.z); enterInside({ ...into, entry: automatic ? 'auto' : 'venue' }); }
    }
    else if (at?.place && panel && panel !== 'phone' && panel !== at.place && mode === 'street' && (!busy || !!PLACE_DEFS[panel])) { const into = insideOfPlace(district, panel); /* 上班中开手机、开设置不算去别家（不然一开手机人就被请出公司）；不上班的时候照旧 */ if (into) enterInside(into); else leaveInside(); } /* 在屋里又开了别的场所的卡（比如一键去吃饭） */
    else if (at?.place && !panel) { if (busy) worked.current = true; else if (worked.current && PLACE_DEFS[at.place]) { worked.current = false; set({ panel: at.place }); } else { if (hasApron) onPearsonApron.current = true; leaveInside(); if (!hasApron && mode === 'street' && indoorSpotPlace(district)) go('map'); /* 这栋楼没有“门口”可站：出了门就回大地图 */ } }
    if (!at?.place) worked.current = false;
  }, [panel, busy, mode, district, v, hasApron]);
  const docked = !!v?.place && panel === v.place;
  useEffect(() => { document.body.classList.toggle('is-inside', !!v); return () => document.body.classList.remove('is-inside'); }, [v]);
  useEffect(() => { document.body.classList.toggle('is-venue', docked); return () => document.body.classList.remove('is-venue'); }, [docked]);
  const open = useVenueOpen(), vid = v?.id;
  useEffect(() => { collapseVenue(); }, [vid]);
  useEffect(() => { document.body.classList.toggle('venue-min', docked && !open); return () => document.body.classList.remove('venue-min'); }, [docked, open]);
  if (!v) return null;
  const out = () => {
    if (stayPut()) return;
    if (hasApron) {
      if (!onPearsonApron.current) clearStreetSpot();
      onPearsonApron.current = true;
    }
    if (v.place && get().panel === v.place) set({ panel: null });
    leaveInside();
    if (!hasApron && v.place && mode === 'street' && indoorSpotPlace(district)) go('map');
  };
  return (
    <>
      <RoomOnline v={v} />
      <InsideExtras v={v} onExit={out} />
      <div className="inside-walk"><Stick /></div>
    </>
  );
}

'use client';
// 手机「找地方」：要办的事去哪儿办。每一行：哪家、在哪一片、去干什么、从人站的地方坐车大约多久，一个按钮“去”（就在这一片的是“进去”）。
// 主人 2026-11-27 08:35「4s店在哪呢 找不到4s店」：藏在街里面的店地图上没名字，这一页把要办事的地方列在一起。表和算术在 findPlaces.ts。
// 点了照「人在哪就是在哪」去（placeGo.ts）：远的先弹“怎么去”坐车，到了直接进门；上班、跑单、摆摊的时候走不开，最上面写着那一句。
// 第一行是打开大地图：手机底下那排的这个位置原来就是「地图」。不引样式表（测试要在 Node 里画它），样式全用手机现成的类。
import { useState } from 'react';
import { MAP_LANDMARKS, isOpenDoor } from '../budget';
import { DISTRICTS, type DistrictId } from '../data';
import { indoorSpotPlace } from '../placeInside';
import { FIND, FIND_GROUPS, FIND_LINES, estimate, hintOf, openHours, pickAt, rowIcon, rowName, whereName } from '../findPlaces';
import { tapMap, whereNow } from '../moveDo';
import { busyLine, standsIn } from '../moveRule';
import { useNet } from '../net';
import { goPlace } from '../placeGo';
import { todOf } from '../realClock';
import { useRung } from '../rungUi';
import { get, nbOk, useGame } from '../store';
import { Head } from './ui';

/** 最底下那一句：先说清楚点“去”会发生什么（先看价钱和时间、到了才算钱、到了直接进门），免得以为是瞬移 */
export const FIND_TIP = 'Tap "Go" and "How to get there" pops up: pick a way and ride over. Fare and time only count once you arrive, and you walk straight in. For places in your current district, tap "Enter" to walk right in. You can\'t leave while you\'re at work, on a delivery run or running a stall.';
/** 第一行「看大地图」下面那句小字 */
export const MAP_SUB = 'Every marker on the map is a place you can enter: pills are neighbourhoods, round icons are landmarks';

/**
 * Can this place be walked into in this district right now? Read from the live enter budget (budget.ts), never from a list kept here:
 * a door that is open on that street (OPEN_DOORS), or the main venue of a landmark that is on the city map (MAP_LANDMARKS).
 * Maps only lists rows whose "Go" would really end inside: a row that points at a door the budget has closed is left out until the tables agree again.
 */
export function canEnterAt(d: DistrictId, place: string): boolean { return isOpenDoor(d, place) || (MAP_LANDMARKS.includes(d) && indoorSpotPlace(d) === place); }

export default function FindApp({ back }: { back: () => void }) {
  /* 人站在哪、走不走得开，这几样一变就重画（判断本身在 moveRule.ts）；刚说过的那一句也只在这几样没变的时候留着 */
  const pose = useGame((s) => `${s.mode}:${s.district}:${s.home}:${!!s.shift}:${!!s.ride}:${s.mini || ''}`), visit = useNet((s) => !!s.visit), at = pose + (visit ? ':visit' : '');
  const money = useGame((s) => s.money), ebike = useGame((s) => s.ebike), car = useGame((s) => s.car), mins = useGame((s) => s.mins), sick = useGame((s) => s.sick), rung = useRung();
  const [said, setSaid] = useState<{ at: string; line: string } | null>(null);
  const w = whereNow(), from = standsIn(w), line = (said?.at === at ? said.line : '') || busyLine(w), hour = todOf(mins) / 60, rider = { money, ebike, car, taxiOff: nbOk('deng') };
  /* 点了“去”：走不开、在水牛城第一下只提醒的时候手机不收，把刚说的那一句留在最上面；人挪了地方、下了班，那一句就不算了（不然下了班橙条还写着“正在上班”）。
     只认这一下新说的话（toastId 变了）：没说话就没动的时候，不把屏幕上早先那句不相干的提示搬上来 */
  const tap = (place: string) => {
    const id0 = get().toastId, k = goPlace(place), s = get();
    setSaid((k === 'no' || k === 'stay') && s.toastId !== id0 && s.toast ? { at, line: s.toast } : null);
  };
  return (
    <div className="ph-app">
      <Head title="Maps" sub={`From ${DISTRICTS[from]?.name || 'here'} · Where to get things done`} onBack={back} />
      <div className="ph-body"><div className="list">
        {line && <div className="ph-offline" data-find-say="">{line}</div>}
        <div className="li" data-find="map"><span className="ava sq">🗺️</span><div><b>Open the city map</b><small style={{ whiteSpace: 'normal' }}>{MAP_SUB}</small></div><button onClick={() => tapMap()}>Open</button></div>
        {FIND_GROUPS.map((g) => { const rows = FIND.filter((r) => r.g === g && canEnterAt(pickAt(r, from), r.place)); return !rows.length ? null : (
          <div key={g}>
            <h4>{g}</h4>
            {rows.map((r) => {
              const d = pickAt(r, from), hint = hintOf(r.place, { sick, rung }), hrs = openHours(d);
              return (
                <div className="li" key={r.place} data-find={r.place}>
                  <span className="ava sq">{rowIcon(r)}</span>
                  <div><b>{rowName(r)}{hint && <em className="badge">{hint}</em>}</b><small style={{ whiteSpace: 'normal' }}>{whereName(d)}{hrs ? ` · ${hrs}` : ''} · {r.does}</small><small data-find-eta="">{estimate(from, d, hour, rider)}</small></div>
                  <button data-go={r.place} onClick={() => tap(r.place)}>{d === from ? FIND_LINES.walkIn : FIND_LINES.go}</button>
                </div>
              );
            })}
          </div>
        ); })}
        <small className="tip">{FIND_TIP}</small>
      </div></div>
    </div>
  );
}

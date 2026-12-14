'use client';
// 去上班：上班要到公司去（每份工在哪上班见 workplaces.ts）。
// 人不在公司那一片：弹“怎么去”的单子（地铁、公交、打车……），路上走完就自动打卡开工，不用再点一次；
// 已经在那一片了：直接进公司开工。满城跑的活（骑手、快递、网约车……）不用去哪儿，先站到街上再开工（在家就是家那一片的街，在楼里就出楼）。
// 开工以后镜头在公司里面（工位、车间、柜台……），下了班人还在公司，卡片重新打开。
import { JOBS } from './data';
import { DAILY_SHIFT_HOURS } from './pay';
import { clearStreetSpot, enterInside, leaveInside, saveStreetSpot } from './inside';
import { insideOfPlace } from './placeInside';
import { get, go, set, todayEvent, work, travelBy, shiftComplete, toast, NEXT_SHIFT } from './store'; import { workRefusal } from './moveRule';
import { walkOnMap } from './walkMap';
import { myPos } from './voice';
import { hereOf, workAt, workDistrict, workName } from './workplaces';

/** 打卡开工。fromStreet：人本来就站在这条街上（出门的时候回到原来站的地方）；不是的话是刚到，出门就在街口 */
function clockIn(fromStreet: boolean) {
  const s = get(), job = s.job, at = workAt(job); if (!job || !at) return;
  work(DAILY_SHIFT_HOURS); if (!get().shift) return; /* 没上成（太累、太饿、暴风雪天）：store 已经说了为什么 */
  const d = workDistrict(at, s.district), into = at.place ? insideOfPlace(d, at.place, at.room) : null; if (!into) return; /* 在外面干的活：就在街上 */
  if (fromStreet) saveStreetSpot(d, myPos.x, myPos.z); else clearStreetSpot();
  enterInside({ ...into, title: workName(job), sub: `Work · ${JOBS[job]?.name || ''}` });
}

/** 点了“去上班” */
export function goWork() {
  const s = get(), at = workAt(s.job);
  if (shiftComplete(s)) return toast(NEXT_SHIFT);
  if (!at) { if (!workRefusal({ job: s.job, energy: s.energy, hunger: s.hunger, sick: s.sick, typhoon: !!todayEvent()?.noWork })) { leaveInside(); if (s.mode !== 'street') go('street', hereOf(s)); } return work(DAILY_SHIFT_HOURS); } /* 满城跑的活：先出门站到街上再开工（不在床上、不在别人店里开工）；上不了班的就别先把人挪出去 */
  const here = hereOf(s), d = workDistrict(at, here);
  if (here !== d) {
    if (s.mode === 'room' && s.district !== here) set({ district: here });
    walkOnMap(d, workName(s.job), () => {
      if (travelBy('walk', d) && get().job === s.job) afterCommute();
    });
    return;
  }
  const onStreet = s.mode === 'street' && s.district === d;
  if (!onStreet) go('street', d);
  clockIn(onStreet);
}
/** 路上走完了（TravelSheet 在到站的时候叫它）：这一趟是去上班的，到了就打卡 */
export function afterCommute() { const s = get(), at = workAt(s.job); if (at && s.mode === 'street' && s.district === workDistrict(at, s.district)) clockIn(false); }

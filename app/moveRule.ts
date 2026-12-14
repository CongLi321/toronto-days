// 「人在哪就是在哪，要去哪就得真的去一趟」（主人 2026-11-27 早上的两句话，规格见草稿目录的 spec-move.md）。
// 这里只做判断：人现在算站在哪一片、点了“家 / 去上班 / 街上 / 地图上的地名 / 地图上的楼”该怎么办、上班中拦下时说哪一句。
// 纯的：不碰浏览器、不碰存档、不碰 React，测试见 moveRule.test.ts；真的去做（弹单子、进屋、打卡）在 moveDo.ts。
import { ABROAD, DISTRICTS, JOBS, MASH_JOBS, PLACE_DEFS, SCREW_JOBS, STREET_IDS, type DistrictId } from './data';
import { PLACE_XZ } from './placeXZ';
import { plotArea } from './plots';
import { MAP_K } from './spread';
import type { TripWhy } from './trip';
import { HOME_AT, workAt, workDistrict } from './workplaces';

export type { TripWhy } from './trip';
/** 判断要看的那几样，抽成一张快照（moveDo.ts 的 whereNow 从存档、屋里、串门、路上拼出来；测试直接给） */
export interface Where {
  mode: 'map' | 'street' | 'room'; district: DistrictId; home: string; job: string | null;
  inside: { id: string; place?: string; title: string } | null; visit: boolean;
  /** 在上班（答题、打螺丝、柠檬茶）；在跑单；在摆摊；坐着车在路上 */ shift: boolean; rideJob: boolean; stall: boolean; riding: boolean;
  /** 这一班从哪、几点开始的（moveDo 记的）；没记到是 null */ from: { key: string; name: string | null; t: number } | null;
  now: number; shiftUntil?:number;
}
/** 要去哪：家、去上班、大地图、出门（屋里的“✓ 出门”）、某一片的街、某一片的某栋楼 */
export type Target = { t: 'home' } | { t: 'work' } | { t: 'map' } | { t: 'out' } | { t: 'street'; d: DistrictId } | { t: 'into'; d: DistrictId };
/** 怎么办：就在这儿，直接去；要坐一趟车（border = 人在水牛城，先要过境）；不行，说这一句 */
export type Verdict = { k: 'ok' } | { k: 'trip'; to: DistrictId; why: TripWhy; border: boolean } | { k: 'no'; say: string };

/** 玩家看得到的字都放在这里（规格三·7），测试逐句查 */
export const LINES = {
  left: '💼 You left your workplace. This shift doesn\'t pay.',
  already: '💼 You\'re already at work.',
  rider: '🛵 You\'re on a delivery run. Tap "Pause shift" to leave and resume later today.',
  stall: '🧺 You\'re running your stall. Pack up before you leave.',
  riding: 'You\'re on the way. Wait until you arrive.',
  hkRoam: 'You\'re in Buffalo. Cross the border back to Toronto before you start work.',
  abroad: 'To get to Buffalo, cross the border from Union Station in St. Lawrence',
  home: 'You\'re home.',
};

const OK: Verdict = { k: 'ok' };
const no = (say: string): Verdict => ({ k: 'no', say });
const trip = (to: DistrictId, why: TripWhy, border: boolean): Verdict => ({ k: 'trip', to, why, border });
const ownRoom = (w: Pick<Where, 'mode' | 'visit'>) => w.mode === 'room' && !w.visit;

/** 人现在算站在哪一片：在自己屋里（没在串门）是家那一片，别的时候就是 district。
 *  和 workplaces.ts 的 hereOf 只差在串门：串门不挪人，串门的时候人还算在原来那一片 */
export function standsIn(w: Pick<Where, 'mode' | 'district' | 'home' | 'visit'>): DistrictId {
  return ownRoom(w) && HOME_AT[w.home] ? HOME_AT[w.home] : w.district;
}
/** 在自己屋里的时候 district 该是哪一片（家那一片）；别的时候（串门、街上、地图、水牛城）是 null，不用改 */
export function normalDistrict(w: Pick<Where, 'mode' | 'district' | 'home' | 'visit'>): DistrictId | null {
  return ownRoom(w) && HOME_AT[w.home] ? HOME_AT[w.home] : null;
}
/** 人在哪的一个编号：在某间屋里是屋的编号，不然是“模式:片区”。上班开工以后这个编号一变，就是人离开了上班的地方 */
export function placeKey(w: Pick<Where, 'mode' | 'district' | 'inside'>): string {
  return w.inside ? w.inside.id : `${w.mode}:${w.district}`;
}
/** 拦下那句话里的{地方}：在屋里是那个场所的名字（名字里带“招”的是楼下的招聘栏，人其实在楼上的公司里，写“公司”）；在街上是那一片的名字 */
export function placeName(inside: Where['inside'], district: DistrictId): string {
  const def = inside?.place ? PLACE_DEFS[inside.place] : null;
  const name = def ? def.name : inside ? inside.title : DISTRICTS[district]?.name || 'here';
  return name.includes('Job Board') ? 'Office' : name;
}
/** 一个班的卡最多多久（Hud.tsx 上班卡里的 / 16000）：拦下时说“还有几秒下班”按它算 */
export const SHIFT_MS = 16000;
/** 拦下那句话的尾巴：打螺丝、柠檬茶是做完那一板才下班；别的是“还有 N 秒下班。”（用现实里的秒：顶上的钟是现实的钟，四个钟是下班那一刻一下记上的） */
export function shiftTail(job: string | null, t0: number, now: number, until?:number): string {
  if(until!==undefined) return Math.max(0,Math.ceil((until-now)/60000))+' min until payday.';
  if (job && SCREW_JOBS.includes(job)) return "Finish this batch and you're off.";
  if (job && MASH_JOBS.includes(job)) return "Finish these last few cups and you're off.";
  const left = Math.ceil((SHIFT_MS - (now - t0)) / 1000);
  return `${Math.max(1, Number.isFinite(left) ? Math.min(left, SHIFT_MS / 1000) : SHIFT_MS / 1000)} seconds until your shift ends.`;

}
/** 这会儿走不走得开：'' = 走得开；不然是拦下的那一句 */
export function busyLine(w: Where): string {
  if (w.shift) {
    const tail = shiftTail(w.job, w.from?.t ?? w.now, w.now, w.shiftUntil);
    if (w.shiftUntil !== undefined) return `💼 On shift. Finish your task, then tap Pause shift to leave. ${tail}`;
    if (!workAt(w.job)) return `💼 You're on shift. Finish it before you leave. ${tail}`; /* 满城跑的活没有“上班的地方” */
    return `💼 You're on shift and can't leave ${w.from?.name || placeName(w.inside, w.district)} until it ends. ${tail}`;
  }
  if (w.rideJob) return LINES.rider;
  if (w.stall) return LINES.stall;
  if (w.riding) return LINES.riding;
  return '';
}

/** 点了去某个地方，怎么办（规格四 W1 第 1 条的顺序） */
export function verdict(w: Where, to: Target): Verdict {
  const busy = busyLine(w);
  if (busy) return no(to.t === 'work' && w.shift ? LINES.already + ' ' + shiftTail(w.job, w.from?.t ?? w.now, w.now, w.shiftUntil) : busy);
  if (to.t === 'map' || to.t === 'out') return OK;
  const here = standsIn(w), abroad = ABROAD.includes(here);
  if (to.t === 'home') {
    if (ownRoom(w) && !w.inside) return OK;
    return trip(HOME_AT[w.home] ?? HOME_AT.baishizhou, 'home', abroad);
  }
  if (to.t === 'work') {
    const at = workAt(w.job); if (!w.job || !JOBS[w.job]) return OK; /* 还没工作：让 store.work() 自己说那一句 */
    if (!at) return abroad ? no(LINES.hkRoam) : OK; /* 满城跑的活：在多伦多哪儿都能开工 */
    const d = workDistrict(at, here);
    if (abroad) return trip(d, 'work', true);
    return here === d ? OK : trip(d, 'work', false);
  }
  const d = to.d, why: TripWhy = to.t === 'into' ? 'into' : null;
  if (ABROAD.includes(d)) return here === d ? OK : no(LINES.abroad);
  if (abroad) return trip(d, why, true);
  return here === d ? OK : trip(d, why, false);
}

/** 上不了班的原因：和 store.ts 的 work() 一字不差、顺序一样；'' = 上得了。出发之前先看，免得坐车到了公司才听到“太累了” */
export function workRefusal(s: { job: string | null; energy: number; hunger: number; sick: string | null; typhoon: boolean }): string {
  if (!s.job || !JOBS[s.job]) return 'No job yet. Check the job ads board or the Jobs app on your phone';
  if (s.typhoon) return 'The whole city is shut down for the blizzard. No work today';
  if (s.energy < 25) return 'Too tired. Go back to your room and sleep first';
  if (s.hunger < 10) return 'Too hungry to work. Go eat something first';
  if (s.sick === 'stomach') return 'Stomach flu, and you can barely stand. See a walk-in clinic first';
  return '';
}
/** “怎么去”单子上那一行：这一趟去干什么、到了会怎样 */
export function whyLine(why: TripWhy): string {
  return why === 'work' ? '💼 Go to work · Clocks you in on arrival' : why === 'home' ? '🏠 Go home · Walk right in on arrival' : why === 'into' ? '🚪 Walk right in on arrival' : '';
}

/** 能坐车到的街（水牛城要过境，不算） */
const STREETS = STREET_IDS.filter((d) => !ABROAD.includes(d) && Object.hasOwn(PLACE_XZ, d));
/** 地图上 (x, z)（拉开以后的坐标）这栋楼归哪条街：同一个区里最近的那条；这个区一条街都没有，就是全城最近的。
 *  只取最近的会出怪事：士嘉堡区的小楼离皮克灵的街最近，坐车去皮克灵再进士嘉堡的房子说不通 */
export function plotDistrict(x: number, z: number): DistrictId {
  const area = plotArea(x, z), pos = (d: string) => PLACE_XZ[d].map((v) => v * MAP_K) as [number, number];
  const same = STREETS.filter((d) => plotArea(...pos(d)) === area), pool = same.length ? same : STREETS;
  let best = pool[0], bd = Infinity;
  for (const d of pool) { const [px, pz] = pos(d), dist = Math.hypot(px - x, pz - z); if (dist < bd) { bd = dist; best = d; } }
  return best;
}

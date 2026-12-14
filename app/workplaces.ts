// 上班要到公司去：每一份工在哪一片、哪个地方上班；住的地方又在哪一片（从家里出门上班，路是从家那边算起的）。
// 像真的过日子一样：住在北约克、在自由村上班，每天就要跨半个城。纯数据和纯算术，测试见 workplaces.test.ts；
// “去上班”这个动作（弹怎么去的单子、到了打卡、进公司）在 commute.ts。
import { DISTRICTS, PLACE_DEFS, type DistrictId } from './data';
import type { RoomRef } from './venues';

export interface WorkAt {
  /** 在哪一片（一条街，或者一个地标） */ d: DistrictId;
  /** 那一片的哪个场所；没写的是在街上干的活（发传单、站岗） */ place?: string;
  /** 干活的屋子和那个场所平常的样子不一样的时候另写（外贸公司的招聘栏立在楼下，上班是在楼上的办公室） */ room?: RoomRef;
  /** 别的片区也有同样的地方、在那儿也能上这份工（家庭诊所护士：人在哪家家庭诊所附近，就在哪家上班） */ also?: DistrictId[];
}
const at = (d: string, place?: string, room?: RoomRef): WorkAt => ({ d: d as DistrictId, ...(place ? { place } : {}), ...(room ? { room } : {}) });
/** 每份工在哪上班。null：满城跑的活（骑手、快递、网约车、抢修、地铁安检），人在哪儿都能开工 */
export const WORK_AT: Record<string, WorkAt | null> = {
  /* 2026-11-27, the enter budget (budget.ts): a job's workplace is one of the sixty places that can still be entered; a job whose old workplace
     is scenery now (the parcel depot, the realty office, the removed landmarks) is done out on that street instead — no room, the shift runs on the street. */
  // Parkdale
  daily: at('village'), sort: at('village'), waiter: at('dongmen', 'mcd'), flyer: at('village'), guard: at('village'), agent: at('village'), stocker: at('village', 'store'),
  // Pacific Mall (Markham)
  cs: at('hqb', 'market'), pc: at('hqb', 'market'), boss: at('hqb', 'market'), hardware: at('hqb', 'phones'), ecom: at('hqb', 'market'), streamer: at('hqb', 'market'), shopguide: at('hqb', 'market'), netadmin: at('hqb', 'market'),
  // Liberty Village
  dev: at('tech', 'office'), pm: at('tech', 'office'), designer: at('tech', 'office'), intern: at('tech', 'office'), senior: at('tech', 'office'), qa: at('tech', 'office'), ops: at('tech', 'office'), chip: at('tech', 'office'), algo: at('tech', 'office'), pilot: at('tech'), barista: at('tech', 'luckin'),
  // Financial District
  sales: at('cbd', 'cars'), mechanic: at('cbd', 'cars'), teacher: at('cbd', 'school'), trade: at('cbd'), trademgr: at('cbd'),
  // Chinatown, St. Lawrence, Little India
  tea: at('zhongying', 'tea'), dimsum: at('dongmen', 'snack'), stallhand: at('dongmen', 'snack'), jewel: at('shuibei', 'goldmkt'),
  // North York
  line: at('longhua', 'factory'), forklift: at('longhua', 'factory'), carline: at('longhua', 'factory'),
  // the airport, Port Credit, Harbourfront, the Port Lands
  ground: at('airport', 'checkin'), cabin: at('airport', 'checkin'), water: at('shekou'), site: at('bay'), crane: at('bay'), port: at('yantian'), plant: at('yantian'),
  // Casa Loma, the east end
  guide: at('oct', 'themepark'), painter: at('dafen', 'artshop'), lifeguard: at('meisha', 'beach'), receptionist: at('dapeng', 'inn'), scrubber: at('dapeng', 'inn'),
  // the landmarks
  coach: at('fitness', 'gym'), nurse: at('hospital', 'clinic'), teller: at('bankhall', 'bank'), analyst: at('bankhall', 'bank'), usher: at('longhua', 'cinema'),
  // all over the city
  rider: null, courier: null, driver: null, elec: null, security: null,
};
export const workAt = (job: string | null | undefined): WorkAt | null => (job && WORK_AT[job]) || null;
/** 人在 here 这一片，这份工在哪一片上：就在这儿能上的话是这儿，不然是它本来的那一片 */
export const workDistrict = (w: WorkAt, here: DistrictId): DistrictId => (w.also?.includes(here) ? here : w.d);
/** 在哪上班，写给人看的：“自由村 · 科技大厦”；满城跑的活是“全城” */
export function workName(job: string | null | undefined): string {
  const w = workAt(job); if (!w) return 'City-wide';
  const d = DISTRICTS[w.d]?.name || '', p = w.place ? PLACE_DEFS[w.place]?.name || '' : '';
  return p && p !== d && !p.includes('Job Board') ? `${d} · ${p}` : d;
}
/** 接在“上班：某某工”后面的一小截：“ · 在自由村”；满城跑的活不写 */
export const workWhere = (job: string | null | undefined): string => { const w = workAt(job); return w ? ` · in ${DISTRICTS[w.d]?.name || ''}` : ''; };

/** 每种住处在哪一片（data.ts 的 HOMES 里写着“北约克 · 雪柏”“怡陶碧谷 · 帕克代尔”……）：在家的时候点“去上班”，路从这里算起 */
export const HOME_AT: Record<string, DistrictId> = { bunk: 'longhua', qinghu: 'longhua', baishizhou: 'village', shangsha: 'cbd', keji: 'tech', bay: 'bay', gongzu: 'nantou' /* Regent Park is beside the Distillery District */ } as Record<string, DistrictId>;
/** 人现在算在哪一片：在自己屋里的时候算在家那一片，别的时候就是所在的那条街 */
export function hereOf(s: { mode: string; district: DistrictId; home: string }): DistrictId { return s.mode === 'room' && HOME_AT[s.home] ? HOME_AT[s.home] : s.district; }

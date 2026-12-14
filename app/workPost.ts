// 上班的时候自己站在公司哪儿：每份有屋子的工记一个位置——那间屋图纸里第 0 / 第 1 个店员位置，或者第一张有人坐的工位（'seat'）。
// 姿势、手里拿的、工服颜色、帽子都抄那个位置本身（roomKit.ts 的 Stand），不另写一张工服表：这样你和站在旁边的同事永远穿得一样，
// 别人重搭了屋子也跟着变。位置按“第几个”认，不按坐标认：装扮以后（roomDress.ts 的对调、换色）站位的先后不变，换了配色种子也不变（测试逐间核）。
// 纯数据和纯算术：不碰 three、不碰浏览器、不碰存档。WorkSelf.tsx 用它画上班的自己，Interior.tsx 用 seatPlan 让原来站那儿的街坊让开。测试见 workPost.test.ts。
import type { DistrictId } from './data';
import { unpackLook } from './lookCode';
import { insideOfPlace } from './placeInside';
import type { RoomPlan, Stand } from './roomKit';
import { workAt, workDistrict } from './workplaces';

/**
 * 每份有屋子的工站哪：0 / 1 = 第几个店员位置（ROOM_INFO[kind].roles 里那个人平常站的地方），'seat' = 第一个坐着的客人位置（工位、流水线、控制台）。
 * 在街上干的活（发传单、保安……）和满城跑的活（骑手、快递……）没有屋子，这里没有它们。全城 60 份工里 42 份有屋子；以后加一份有屋子的工没写在这里，workPost.test.ts 会红。
 * 2026-11-27, the sixty places (workplaces.ts WORK_AT was rewritten): the jobs whose workplace is scenery now work out on the street and were taken out of this table on purpose
 * (daily, sort, agent, pilot, trade, trademgr, water, plant); the tour guide and the lifeguard work in a room now (Casa Loma's great hall, the beach) and were added.
 * E-commerce and livestream sellers moved to the Pacific Mall atrium, which has no seated desk, so they stand at the second stall position; the usher and the hotel front desk
 * take the position whose role carries their name in the room they moved to (arena/ballpark slot 1 "Usher", inn slot 1 "Guesthouse front desk").
 */
export const POST: Record<string, 0 | 1 | 'seat'> = {
  /* 饭馆、茶楼、奶茶、咖啡、电子市场、金铺、菜市场 */
  waiter: 1, dimsum: 1, tea: 0, barista: 0, boss: 0, pc: 1, cs: 1, jewel: 1, stallhand: 1, ecom: 1, streamer: 1,
  /* 写字楼里的人坐工位（办公室的两个店员位置是前台和行政专员）；流水线普工坐在线上 */
  dev: 'seat', pm: 'seat', designer: 'seat', sales: 'seat', analyst: 'seat', intern: 'seat', senior: 'seat', qa: 'seat', algo: 'seat', line: 'seat',
  /* 车厂、物流园、汽修厂、家庭诊所、夜校、创客中心、芯片、画室 */
  carline: 1, forklift: 1, mechanic: 1, nurse: 0, teacher: 0, hardware: 0, chip: 0, painter: 0,
  /* 出发大厅、云计算中心 */
  ground: 0, cabin: 1, ops: 1,
  /* 去玩、去办事的地方也是上班的地方 */
  coach: 0, netadmin: 0, teller: 0, receptionist: 1, shopguide: 0, usher: 1, stocker: 0, scrubber: 0, guide: 0, lifeguard: 0,
};
/* 只认自己写进去的键：工的名字是从存档里读出来的字符串，不让 constructor 这种名字摸到对象自带的东西 */
const postOf = (job: string | null): 0 | 1 | 'seat' | undefined => (job !== null && Object.prototype.hasOwnProperty.call(POST, job) ? POST[job] : undefined);

/* 每份工在每一片上班的那间屋：全城就几十种组合，算一次记住（InsideBar、Interior 每画一次都要问） */
const ROOM_ID = new Map<string, string | null>();
/** 人在 district 这一片的话，这份工上班的那间屋的编号（commute.ts 打卡时进的就是它）；没有屋子的工、没有工是 null */
export function workRoomId(job: string | null, district: string): string | null {
  if (!job) return null;
  const key = `${job}@${district}`; if (ROOM_ID.has(key)) return ROOM_ID.get(key) ?? null;
  const at = workAt(job), id = at?.place ? insideOfPlace(workDistrict(at, district as DistrictId), at.place, at.room)?.id ?? null : null;
  ROOM_ID.set(key, id); return id;
}
/** v 就是这份工上班的那间屋：同一栋楼里别的场所不算，同一家店从别的门进去的那一间也不算（打卡永远进的是 workRoomId 那一间）。片区按 v.id 里写的算 */
export function isWorkRoom(v: { id: string }, job: string | null): boolean {
  const [tag, d] = v.id.split(':'); if (tag !== 'p' || !d) return false;
  return workRoomId(job, d) === v.id;
}

/** 这份工在这张图纸里站哪个位置：plan.stand 的下标；-1 = 这份工没有屋子，或者这间屋里找不到那个位置 */
export function postIndex(plan: RoomPlan, job: string | null): number {
  const p = postOf(job); if (p === undefined) return -1;
  if (p === 'seat') return plan.stand.findIndex((s) => !s.staff && !!s.on && s.a === 'Sitting');
  let k = -1;
  for (let i = 0; i < plan.stand.length; i++) if (plan.stand[i].staff && ++k === p) return i;
  return -1;
}

/* 同一张图纸、同一份工给同一个对象：Body 挂帽子、拿东西的那一步认这个对象，每次给新的就会每画一次重挂一次 */
const STANDS = new WeakMap<RoomPlan, Map<string, Stand | null>>();
/** 那个位置本身（姿势、手里拿的、工服、帽子都在上面），去掉来回走的路线：上班的自己站在起点不走（夜校老师就站在讲台那一头）。找不到是 null */
export function postStand(plan: RoomPlan, job: string | null): Stand | null {
  let m = STANDS.get(plan); if (!m) { m = new Map(); STANDS.set(plan, m); }
  const key = job ?? '', hit = m.get(key); if (hit !== undefined) return hit;
  const i = postIndex(plan, job); let out: Stand | null = null;
  if (i >= 0) { const s: Stand = { ...plan.stand[i] }; delete s.walk; out = s; }
  m.set(key, out); return out;
}

/* 去掉那个位置的图纸：按原图纸和下标记住，同样的输入给同一个对象（Interior.tsx 半分钟重排一次人，不用每次重抄） */
const SEATED = new WeakMap<RoomPlan, Map<number, RoomPlan>>();
/**
 * 给 Interior.tsx 的 seatPeople 用的图纸：正在上班、而且人就在自己公司这间屋里的时候，去掉玩家占着的那个位置——
 * 原来站那儿的街坊让到别处（店员让到客人的位置去，白天两个店员位置都有人，总有一位让开）。别的时候原样返回同一个对象。
 */
export function seatPlan(v: { id: string }, plan: RoomPlan, s: { shift: unknown; job: string | null }): RoomPlan {
  if (!s.shift || !isWorkRoom(v, s.job)) return plan;
  const i = postIndex(plan, s.job); if (i < 0) return plan;
  let m = SEATED.get(plan); if (!m) { m = new Map(); SEATED.set(plan, m); }
  let out = m.get(i); if (!out) { out = { ...plan, stand: plan.stand.filter((_, k) => k !== i) }; m.set(i, out); }
  return out;
}

/**
 * 上班的自己画成什么长相：那个位置有工帽（安全帽、厨师帽、护士帽……）的话，摘掉自己形象里戴的帽子（lookCode.ts 的“头上戴的”），
 * 不然两顶帽子叠在一起。工服的颜色不在这里换：Body 照位置的 wear 换上衣，和画同事是同一步。
 */
export function postLook(look: number, s: Stand): number {
  const own = unpackLook(look).hat;
  return s.hat && own ? look - own * 100000000 : look;
}

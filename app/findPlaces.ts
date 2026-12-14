// 「找地方」：要办事的那些地方在哪一片、去那儿干什么、从人站的地方过去大约多久。主人 2026-11-27 08:35：「4s店在哪呢 找不到4s店」。
// 修的是一类：藏在某条街里的店（车城 4S 店是金融区 街南边第五栋）地图上没有名字，游戏自己的话又叫人去那儿办事。
// 纯的：不碰浏览器、存档、React。手机「找地方」（phone/FindApp.tsx）、大地图上的店牌（PlaceMarks.tsx）、梯子的「去办」都从这里取；真的去（坐车、进门）在 placeGo.ts。
import type { Rung } from './bigGoal';
import { ABROAD, DISTRICTS, EBIKE_PRICE, PLACE_DEFS, PLATE_PRICE, type DistrictId } from './data';
import { SPOTS } from './spots';
import { defaultWay, kmBetween, trips, type Rider } from './transit';

/** 手机「找地方」里的四组，按这个先后排 */
export const FIND_GROUPS = ['Car · Paperwork · Banking', 'Health · Work · School', 'Travel', 'Daily life'] as const;
export type FindGroup = (typeof FIND_GROUPS)[number];
/** 一行：哪个场所（PLACE_DEFS 的编号，也是这一行的编号）、在哪几片有（有几处的挑离人最近的）、归哪一组、去那儿干什么 */
export interface FindRow { place: string; at: readonly DistrictId[]; g: FindGroup; does: string }
const yuan = (n: number) => '$' + n.toLocaleString('en-US');
const [BUY, CARE, FAR, LIFE] = FIND_GROUPS;

/* 每一行都核过：进去有屋、街上有门（或者就是那栋地标楼的主场所），到了能直接进（findPlaces.test.ts 第 1 条）。
   “去干什么”里的数都是游戏里真的：电鸡价、上牌价从 data.ts 取；“当场结钱”是芬治的日结；“工资多 8%”是夜校卡上的原话；“全城就这一处”是 data.ts 里医院那行的注释 */
export const FIND: readonly FindRow[] = [
  { place: 'cars', at: ['cbd'], g: BUY, does: `Buy new or used cars, sell or trade in. Motorcycles ${yuan(EBIKE_PRICE)}, M2 licence and plate ${yuan(PLATE_PRICE)}` },
  { place: 'civic', at: ['cbd'], g: BUY, does: 'Check immigration points, apply for PR, get a US visa, join the community housing waitlist' },
  { place: 'bank', at: ['bankhall'], g: BUY, does: 'Deposits, withdrawals, term deposits and loans, same as "Bay Street Bank" on your phone; plus a short money class' },
  { place: 'clinic', at: ['hospital'], g: CARE, does: 'See a doctor (cold, food poisoning, heartburn) or get a checkup; the only one in the city' },
  { place: 'sanhe', at: ['longhua'], g: CARE, does: 'Pick up day jobs (haul freight 6 hours, paid on the spot), find assembly line and security work' },
  { place: 'school', at: ['cbd'], g: CARE, does: 'Night school to raise your education: each level adds 8% pay and more immigration points' },
  { place: 'trip_szu', at: ['szu'], g: CARE, does: 'Study in the library corner, take the same courses as night school, log volunteer hours for immigration points' },
  { place: 'checkin', at: ['airport'], g: FAR, does: 'Fly home to see your parents, watch the planes' },
  { place: 'port', at: ['dongmen'], g: FAR, does: 'Cross the border to Buffalo (get a US visa at City Hall first)' },
  { place: 'mcd', at: ['dongmen'], g: LIFE, does: 'Order a burger, fries or a soft-serve cone' },
  { place: 'luckin', at: ['tech'], g: LIFE, does: 'Pick up a double-double and Timbits' },
  { place: 'tea', at: ['zhongying'], g: LIFE, does: 'Order bubble tea' },
  { place: 'bar', at: ['shekou'], g: LIFE, does: 'Grab a drink and request a song' },
  { place: 'cinema', at: ['longhua'], g: LIFE, does: 'Watch a movie and get popcorn' },
  { place: 'mahjong', at: ['zhongying'], g: LIFE, does: 'Sit down for a round of board games' },
  { place: 'ktv', at: ['zhongying'], g: LIFE, does: 'Book a room and sing' },
  { place: 'gym', at: ['fitness'], g: LIFE, does: 'Lift weights and train your Fitness' },
  { place: 'store', at: ['village'], g: LIFE, does: 'Shop for snacks and everyday supplies' },
  { place:'sp_baoan',at:['baoan'],g:LIFE,does:'Meet friends at Celebration Square in downtown Mississauga' },
  { place:'sp_velodrome',at:['velodrome'],g:LIFE,does:'Race a timed cycling lap and challenge a friend in Milton' },
  { place:'sp_motormuseum',at:['motormuseum'],g:LIFE,does:'Guess the decade and collect classic car photos in Oshawa' },
  { place:'sp_casino',at:['casino'],g:LIFE,does:'Play practice blackjack or tour the gaming floor at Woodbine in Rexdale' },
  { place:'sp_rebel',at:['rebel'],g:LIFE,does:'Dance under the LED rings at REBEL on Polson Pier' },
  { place:'sp_ballroom',at:['ballroom'],g:LIFE,does:'Bowl ten-pin on John Street or watch from the sofas' },
  { place:'sp_comedy',at:['comedy'],g:LIFE,does:'Catch a stand-up set or try the open mic on Bloor West' },
  { place: 'fishing', at: ['bay'], g: LIFE, does: 'Fishing: tap an empty spot on the pier to start, one rod each' },
];
/** 界面上的几句固定的话（测试逐句查） */
export const FIND_LINES = { here: 'Right in this district, a short walk away', hk: 'You\'re in Buffalo: cross back to Toronto first, then ride over', hkGate: 'You\'re in Buffalo: cross the border and you\'re at St. Lawrence, no ride needed', go: 'Go', walkIn: 'Enter', ladder: '🎯 Next step on the ladder', sick: '🤒 Sick right now' };
/** 从水牛城过境回来落在哪一片（store.ts 的 go、moveDo.ts 的 guard 都落在圣劳伦斯）：人在水牛城时按这一片挑店、写坐车多久 */
const GATE: DistrictId = 'dongmen';

/** 按编号找一行；不在表里的是 null */
export function findRow(place: string): FindRow | null { return FIND.find((r) => r.place === place) || null; }
/** 这一行的名字、图标都从 PLACE_DEFS 取：对房间的单元以后改了名字，这里跟着变 */
export const rowName = (r: FindRow): string => PLACE_DEFS[r.place]?.name || r.place;
export const rowIcon = (r: FindRow): string => PLACE_DEFS[r.place]?.icon || '📍';

/**
 * 一个场所在几片都有（理发店、服装档口）的时候去哪一家：人就在其中一片就是那一片；不然挑离得最近的，一样近取前一个。
 * 人在水牛城按圣劳伦斯算：过了关人就在圣劳伦斯，而水牛城不在位置表里、到哪都是估的 8 公里，不这么算会挑到老街区。
 */
export function pickAt(r: FindRow, from: DistrictId): DistrictId {
  const here = ABROAD.includes(from) ? GATE : from;
  if (r.at.includes(here)) return here;
  let best = r.at[0], bd = Infinity;
  for (const d of r.at) { const km = kmBetween(here, d); if (km < bd) { bd = km; best = d; } }
  return best;
}
/** 「在哪」：地标写它的区（银行「东约克」、医院「北约克」）；街写片区名（「金融区」「老街区」） */
export function whereName(d: DistrictId): string { return SPOTS[d]?.area || DISTRICTS[d]?.name || d; }
/** 地标有开门时间的（不是全天）写一句「9:00–17:00 开门」；街和全天开的地标是 '' */
export function openHours(d: DistrictId): string {
  const h = SPOTS[d]?.hours; if (!h || (h[0] <= 0 && h[1] >= 24)) return '';
  return `Open ${h[0]}:00–${h[1]}:00`;
}
/**
 * 从 from 坐车去 to 大约多久，和“怎么去”单子默认那一档同一个算法（有车开车、有电鸡骑电鸡、不然地铁，transit.ts 的 defaultWay）。
 * 人就在那一片、人在水牛城另有一句；没有车费时显示免费步行的预计时间。
 */
export function estimate(from: DistrictId, to: DistrictId, hour: number, r: Rider): string {
  if (from === to) return FIND_LINES.here;
  if (ABROAD.includes(from)) return to === GATE ? FIND_LINES.hkGate : FIND_LINES.hk;
  const list = trips(from, to, hour, r), t = list.find((x) => x.way === defaultWay(list)) || list[0], km = kmBetween(from, to);
  return `${t.icon} ${t.name} about ${t.mins} min · ${t.fare ? '$' + t.fare : 'Free'} · ${km} km`;
}
/** 梯子上这一档要去哪儿办：买车要人走到 4S 店；房、房贷、小楼还是在手机里办（null） */
export function rungPlace(r: Pick<Rung, 'kind'> | null): string | null { return r?.kind === 'car' ? 'cars' : null; }
/** 这一行要不要带一个提示：梯子上眼下这一档够了、要去的就是这家；生病的时候的医院。没有是 '' */
export function hintOf(place: string, s: { sick: string | null; rung: Pick<Rung, 'kind' | 'ready'> | null }): string {
  if (s.rung?.ready && place === rungPlace(s.rung)) return FIND_LINES.ladder;
  if (place === 'clinic' && s.sick) return FIND_LINES.sick;
  return '';
}

/** 地图上挂店牌的几家：游戏自己的话里叫人去找、地图上又没有名字的（都在 FIND 里，第一个片区都是有黄色地名牌的街） */
export const MAP_MARKS: readonly string[] = ['cars', 'mcd', 'luckin', 'tea', 'bar', 'cinema', 'mahjong', 'ktv', 'store'];
/** 店牌在那一片黄色地名牌的哪儿：往镜头那边挪 MARK_DZ、比它低 MARK_DY（地图拉开以后的单位）。看画面的人只改这两个。
 *  2026-11-27 在画面上量过（look-4-find）：原来的 36 / 8 在 844 × 390 的默认远景里压着地名牌一个像素，老街区那根细柱还从广告屏上穿过去；
 *  56 / 4 两个屏幕的默认远景都隔开了（1280 × 720 隔 29 像素、844 × 390 隔 6 像素），两根细柱都落在空地上。拉到最远所有牌子本来就挤在一起，不算 */
export const MARK_DZ = 56, MARK_DY = 4;
/** 店牌挂在哪：竖着看在地名牌下面一点，不和地名牌、家的绿牌（右上方）、「📍 你在这里」（左上方）叠着；最低不贴地 */
export function markSpot(pin: { x: number; y: number; z: number }): [number, number, number] { return [pin.x, Math.max(6, pin.y - MARK_DY), pin.z + MARK_DZ]; }

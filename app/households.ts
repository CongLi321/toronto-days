// 楼里有谁：地图上的小楼、街上的楼、地图上那些写字楼和居民楼，点进去以后屋里站着哪几个人。
// 纯算术（不碰 three、不碰浏览器），能单独测（households.test.ts）。人是 residents.ts 里的那一套：
//   街上的 300 位居民——在外面的时候出现在街上，不在外面的时候就在自己家里；
//   住在小楼里、不怎么出门的人（每栋小楼一两位：家人或者合租的室友），什么时候去都在；
//   在楼里上班的人（前台、保安、物业……），白班一拨、夜班一拨。
// 所以每一栋楼什么时候进去都至少有一个人可以说话。
import { HOME_BASE, HOME_MAX, HOME_SLOTS, RESIDENT_COUNT, ROOM_MAX, STAFF_BASE, STAFF_COUNT, WORKER_BASE, WORKER_EACH, cityHour, h01, people, presentIn, awayAt, visitorsIn, workersIn } from './residents';
import { ROOM_INFO, infoOf, roleSlot, type RoomKind } from './venues';
import { nightGuard, shutHello, shutWhere } from './shutRoom';

/** 把一个名字（比如 "s:cbd:7"）变成一个固定的数 */
export const hashKey = (s: string): number => { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return (h >>> 0) % 1000003; };

/** 屋里是什么样子：home = 一户人家的客厅；lobby = 写字楼、居民楼的大堂；别的是各种场所（健身房、网吧、银行……，见 venues.ts） */
export type InsideKind = RoomKind;
/**
 * 进了哪：样子（kind 加一个变体 v）、名字、副标题、从哪进来的（出门的时候回哪）。
 * place：这间屋子是哪个场所的（data.ts 的 PLACE_DEFS）——屋里能做的事就是那个场所的那张卡。
 * id 的写法：h:小楼编号 / s:街:第几栋:一共几栋 / p:街:场所:第几栋:一共几栋 / t:地图上的位置 / w:街:哪份工
 */
export interface Inside { kind: InsideKind; v?: string; id: string; title: string; sub: string; from: 'map' | 'street'; place?: string; entry?: 'auto' | 'venue' }

/** 地图上第 k 栋小楼：头 300 栋一位居民一栋；再多出来的是空房，挂牌出售，玩家可以买（plots.ts）。mine = 这一栋是玩家买下的 */
export function homeInside(k: number, mine = false): Inside {
  if (!(k >= 0 && k < RESIDENT_COUNT)) return { kind: 'home', id: 'h:' + k, title: mine ? 'My house' : 'Empty house', sub: mine ? 'The house you bought' : 'Listed for sale, nobody living here yet', from: 'map' };
  const o = people()[k];
  return { kind: 'home', id: 'h:' + k, title: `${o.name}'s home`, sub: `${o.job} · from ${o.from} · ${o.years} years in Toronto`, from: 'map' };
}
/** 第 k 栋小楼里这会儿有谁（人的编号）：户主在家就有户主，加上一两位同住的。空房（头 300 栋以外的）里没有人 */
export function homePeople(k: number, ms: number): number[] {
  if (!(k >= 0 && k < RESIDENT_COUNT)) return [];
  const out: number[] = []; if (awayAt(k, ms) === null) out.push(k); /* 出门了、去上班了，都不在家 */
  const a = HOME_BASE + (((k % HOME_MAX) + HOME_MAX) % HOME_MAX) * HOME_SLOTS; out.push(a); if (h01(k, 77) < 0.6) out.push(a + 1);
  return out;
}
/** 这会儿是不是夜班（晚上九点到早上七点，多伦多时间） */
export const nightShift = (ms: number): boolean => { const h = cityHour(ms); return h >= 21 || h < 7; };
/** 一栋楼里上班的人：白天两位（前台、保安这些），夜里一位值班的。key 是这栋楼的名字 */
export function staffPeople(key: string, ms: number): number[] {
  const h = hashKey(key), night = nightShift(ms), at = (j: number) => STAFF_BASE + ((h + j * 131 + (night ? 307 : 0)) % STAFF_COUNT);
  return night ? [at(0)] : h % 3 === 0 ? [at(0)] : [at(0), at(1)];
}
/**
 * 街上一栋楼里这会儿有谁。
 * 大堂（lobby）：在这上班的人，加上来这条街逛、但没站在街上的居民里分到这栋楼的几位（街上最多只站 shown 位，其余的算进了楼）。
 * 人家（home）：从“不怎么出门的人”里按楼的名字固定挑一两位。
 */
export function bldPeople(kind: InsideKind, district: string, bld: number, nBlds: number, ms: number, shown: number, place?: string, v?: string): number[] {
  const key = `s:${district}:${bld}`;
  if (kind === 'home') { const a = HOME_BASE + (hashKey(key) % (HOME_MAX * HOME_SLOTS - 1)); return hashKey(key + '!') % 5 < 3 ? [a, a + 1] : [a]; }
  /* 来这条街、没站在街上的人：没有特别要去哪的，按楼分一分。冲着某个场所来的（来吃饭、来健身、来办事）不在街上，直接在那个场所里（residents.ts 的 visitorsIn） */
  const here = presentIn(district, ms).slice(Math.max(0, shown));
  const drift = here.filter((i) => Math.floor(h01(i, 53) * Math.max(1, nBlds)) === bld).slice(0, 4);
  if (!place) return [...venueStaff(kind, key, ms, v), ...drift];
  /* 一个具体的场所：在这儿上班的居民（没出门、正在班上的）排在前面，然后是冲着这儿来的，最后才是随便逛进来的 */
  return [...venueStaff(kind, key, ms, v), ...[...workersIn(district, place, ms), ...visitorsIn(district, place, ms), ...drift].slice(0, ROOM_MAX)];
}/**
 * 一个场所里上班的人：健身房是教练和前台，网吧是网管和收银……白天两位都在，夜里只留第一位值班（另一个人）。
 * 大堂（lobby）没有自己的行当，用的是楼里原来那一批人（前台、保安……）。
 */
/** A room's own trades and lines when its variant has them (venues.ts VARIANT_INFO); a home has none */
const roomInfo = (kind: InsideKind, v?: string) => (kind === 'home' ? ROOM_INFO[kind] : infoOf(kind as RoomKind, v));
export function venueStaff(kind: InsideKind, key: string, ms: number, v?: string): number[] {
  const roles = roomInfo(kind, v).roles as string[]; if (!roles.length) return staffPeople(key, ms);
  const h = hashKey(key), night = nightShift(ms), at = (j: number) => WORKER_BASE + roleSlot(roles[j], (h + j * 2 + (night ? 3 : 0)) % WORKER_EACH, WORKER_EACH); /* the scene's own trade when it has one (venues.ts VARIANT_INFO) */
  return night ? [at(0)] : [at(0), at(1)];
}
/**
 * 这间屋里这会儿有谁（人的编号，上班的排在前面）。shown：这条街上画出来了几位居民——其余在这条街的人算进了楼。
 * shut：这个场所这会儿关着门（Interior.tsx 用 roomDo.ts 的 shutNow 算好传进来）。关着门的场所里只有一位值班的保安或者保洁（shutRoom.ts），
 * 在这儿上班的、冲着这儿来的、逛进来的街坊都不在。人家、大堂不看这个（它们没有营业时间）
 */
export function peopleFor(v: Inside, ms: number, shown: number, shut = false): number[] {
  const [tag, a, b, c, d] = v.id.split(':');
  if (tag === 'h') return homePeople(+a, ms);
  if (tag === 's') return bldPeople(v.kind, a, +b, +c || 1, ms, shown, undefined, v.v);
  if (tag === 'p') return shut ? [nightGuard(hashKey(`s:${a}:${+c || 0}`))] : bldPeople(v.kind, a, +c || 0, +d || 1, ms, shown, b, v.v); /* 值班的人按这栋楼挑：和 bldPeople 认的是同一个楼名 */
  return venueStaff(v.kind, v.id, ms, v.v);
}
/** 地图上一栋普通的楼（不是小楼、不是地标）里这会儿有谁：在这上班的人 */
export const towerPeople = (key: string, ms: number): number[] => staffPeople(key, ms);

/** 进了屋，这个人开口的第一句（玩家点他的时候显示）。人不一样、地方不一样，话不一样。shut：这个场所关着门，值班的人说的是“关门了” */
export function hello(kind: InsideKind, i: number, title: string, shut = false, v?: string): string {
  const p = people()[i]; if (!p) return '';
  if (shut && i >= STAFF_BASE) return shutHello(hashKey(title + i));
  const info = roomInfo(kind, v);
  if (i >= WORKER_BASE) return info.staff.length ? info.staff[hashKey(title + i) % info.staff.length] : 'Hi, how can I help you?'; /* 在这个场所上班的人：说的是这一行的话 */
  if (i >= STAFF_BASE) return ['Hi, who are you looking for?', 'Welcome. How can I help?', 'Visitors sign in first, please.', 'Elevators are over there. Which floor?', 'You can rest your feet, just don\'t stay too long.'][hashKey(title + i) % 5];
  if (kind === 'lobby' && info.guest === ROOM_INFO.lobby.guest) return ['You\'re here on business too?', 'It\'s nice and warm in here. Come in out of the cold.', 'I\'m waiting for someone. You?'][hashKey(title + i) % 3];
  if (kind !== 'home' && info.guest.length) return info.guest[hashKey(title + i) % info.guest.length]; /* 来这儿的客人：正在这儿干的那件事 */
  if (i < RESIDENT_COUNT) return ['You\'re here. Sit anywhere. Tea?', 'Well, look who it is. Have you eaten?', 'Door\'s open. Come in, sit.'][hashKey(title + i) % 3];
  return ['Who are you looking for? Have a seat first.', 'Come in and sit. Don\'t just stand there.', 'The place is a bit of a mess. Don\'t mind it.'][hashKey(title + i) % 3];
}
/** 给聊天接口的一句背景：这个人现在在哪、玩家是怎么来的。shut：这个场所关着门（值班的人知道已经关门了） */
export function insideCtx(v: Inside, i: number, shut = false): string {
  const info = roomInfo(v.kind, v.v);
  const where = shut && v.kind !== 'home' && i >= STAFF_BASE ? shutWhere(v.title) : v.kind === 'home' ? (i < RESIDENT_COUNT && v.id === 'h:' + i ? 'You are in your own home' : `You are in ${v.title}; you live here`)
    : v.kind === 'lobby' ? (i >= STAFF_BASE ? `You work at ${v.title} and are in the lobby right now` : `You are in the lobby of ${v.title}`)
    : i >= STAFF_BASE ? `You work at ${v.title} and are on shift right now` : `You are in ${v.title}, ${info.doing}`;
  return `${where}. The player just walked in from outside and is talking to you face to face.`;
}

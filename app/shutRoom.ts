// 关着门的屋子。为什么要有这个文件：半夜走进城市博物馆、音乐厅，卡上已经写着「没开门」，屋里却还坐满观众、乐团还在台上、讲解员还带着人（look-3-rooms 第 9 条）。
// 主人定的默认：关门以后屋里只留一位值班的（保安或者保洁），不画背景人，冲着这儿来的、在这儿上班的街坊都不在。
// 关没关门不在这里定：roomDo.ts 的 hoursOf / shutNow 定（和场所那张卡上的「没开门」是同一句）。这里只管关了门以后屋里是什么样。
// 纯算术：不碰 three、不碰浏览器。households.ts（屋里有谁、开口说什么）、Interior.tsx（值班的站哪）用它，测试见 shutRoom.test.ts。
import type { Stand } from './roomKit';
import { STAFF_BASE, STAFF_COUNT, people } from './residents';

/** 关门以后留下来值班的人干的是哪一行（residents.ts 里在楼里上班的那一批人的行当） */
export const GUARD_JOBS: readonly string[] = ['Security guard', 'Cleaning lady'];
/** 关着门的屋里最多几位：一位值班的 */
export const SHUT_MAX = 1;

/** 这栋楼关门以后值班的那一位（人的编号）：从在楼里上班的那一批人里，按 seed 往后找第一位保安或者保洁。同一栋楼每次都是同一位 */
export function nightGuard(seed: number): number {
  const all = people(), s = Number.isFinite(seed) ? ((Math.floor(seed) % STAFF_COUNT) + STAFF_COUNT) % STAFF_COUNT : 0;
  for (let k = 0; k < STAFF_COUNT; k++) { const i = STAFF_BASE + ((s + k) % STAFF_COUNT); if (GUARD_JOBS.includes(all[i]?.job)) return i; }
  return STAFF_BASE + s; /* 一位保安保洁都没有（不会发生）：就是排到的这一位 */
}

/** 值班的人开口的第一句：关门了，开门再来。保安、保洁说都不别扭，几点关门都说得通 */
export const SHUT_HELLO: readonly string[] = ['We\'re closed. Come back tomorrow.', 'Not open right now. The hours are posted at the door.', 'Nobody else is in here. Just me on duty.', 'We\'re closed, eh. I\'m heading out too once I finish tidying up here.', 'Please don\'t touch anything. Come back when we\'re open.'];
/** 值班的人开口的第一句（seed 按人和地方定，同一个人在同一个地方说的是同一句） */
export const shutHello = (seed: number): string => SHUT_HELLO[(((Math.floor(seed) || 0) % SHUT_HELLO.length) + SHUT_HELLO.length) % SHUT_HELLO.length];
/** 给聊天接口的那句背景里“现在在哪”的一截：在这儿值班、已经关门、没有客人 */
export const shutWhere = (title: string): string => `You are on duty at ${title}. It is closed now and there are no customers inside`;

/** 一个位置是不是“平常站着”的：不坐、不踩在家具上、不垫高、不举铁、不做别的动作 */
const plain = (s: Stand): boolean => !s.on && !s.y && !s.bar && (!s.a || s.a === 'Idle');
/**
 * 值班的人站哪：先找上班的位置，再找客人的位置，挑第一个平常站着的（来回走的也行，就是巡一圈）。
 * 那个位置上原来的帽子、手里的东西、工服都不要：讲解员的话筒、厨师的帽子是白天那份工的，值班的人穿自己的衣服。
 * 一个平常站着的位置都没有（今晚没有这样的屋子，测试钉着）才用第一个上班的位置原样站。屋里一个位置都没有返回 undefined。
 */
export function guardStand(stands: readonly Stand[]): Stand | undefined {
  const s = stands.find((x) => x.staff && plain(x)) || stands.find(plain) || stands.find((x) => x.staff) || stands[0]; if (!s) return undefined;
  const out: Stand = { x: s.x, z: s.z, staff: true };
  if (s.ry !== undefined) out.ry = s.ry; if (s.walk) out.walk = s.walk;
  if (!plain(s)) { if (s.a) out.a = s.a; if (s.on) out.on = s.on; if (s.y) out.y = s.y; } /* 只有找不到平常位置的时候才会走到这里：坐着的照样坐着，不站到椅子里去 */
  return out;
}

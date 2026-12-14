// 街头小事：语料包里的 24 个双选项事件（docs/shenzhen/shenzhen_game_examples.json）。
// 语料包只给了题面和两个选项，效果是空的（“由开发者结合现有游戏经济系统配置”）。下面这张表就是配的效果：
//   · 幅度照着游戏里已有的动作来（去公园走一圈大概娱乐 +20、上一节课技能 +0.2、一顿饭十几二十块）；
//   · 钱只有小数目，是游戏里的钱，不代表现实里的工资、房租或者补贴；
//   · 两个选项各有取舍，没有“选了就亏”的陷阱：不拿生活里的难处当笑料，也不靠烟酒、赌钱给奖励；
//   · 讲政策的那几条（青年驿站、合同权益）只说“去官方渠道查”，不编具体条件。
import { CORPUS_EVENTS, fitsDistrict, hotNow, TERM_BY_ID, termOk, type CorpusEvent } from './corpus';
import type { Need, Skill } from './data';

export interface CevFx { /** 钱：正数是赚、负数是花 */ money?: number; need?: Partial<Record<Need, number>>; skill?: [Skill, number]; /** 花掉多少分钟 */ mins?: number; /** 选完以后说的一句话 */ text: string }

export const CEV_FX: Record<string, [CevFx, CevFx]> = {
  event_001: [{ need: { fun: 10, social: 4 }, mins: 10, text: 'A few people were lined up at the sign. When your turn came, the person behind you offered to take your photo.' }, { skill: ['talk', 0.1], need: { energy: -6 }, mins: 40, text: 'You saw two rooms with the agent. You noted the light, the noise from downstairs, and how many minutes to the GO train.' }],
  event_002: [{ need: { energy: 6, fun: -4 }, text: 'It really is close, but it\'s a basement and you need the lights on even in the daytime. At least you get to sleep in a bit.' }, { need: { fun: 6, energy: -6 }, text: 'The room is bright and laundry dries fast. You just have to squeeze through a few more stops every day.' }],
  event_003: [{ skill: ['talk', 0.1], mins: 30, text: 'First and last, who pays hydro, how much notice to move out: you asked point by point and had the landlord write it into the lease.' }, { need: { energy: -6 }, mins: 40, text: 'You saw three more places. Your legs ache, but now you know what\'s out there.' }],
  event_004: [{ money: 25, need: { energy: -12 }, text: 'The night-shift premium is written into the contract. The first few days you can\'t sleep in the daytime, and your eyes are red.' }, { need: { energy: 4, social: 4 }, text: 'Day shifts, and you can still grab wings after work with your co-workers.' }],
  event_005: [{ skill: ['talk', 0.1], text: 'You said an agency isn\'t allowed to charge workers a fee, and asked for their licence. They hemmed and hawed and walked off.' }, { skill: ['biz', 0.1], mins: 30, text: 'You went to the Employment Ontario centre. Signing up is free, and job postings cover an entire wall.' }],
  event_006: [{ skill: ['talk', 0.1], mins: 20, text: 'The staff said the requirements and quotas are whatever is officially published, and to check the official channels. You copied down the website.' }, { need: { energy: -6 }, mins: 40, text: 'You kept looking on your own. Five places saved in the rental app, and viewings booked for tomorrow.' }],
  event_007: [{ need: { energy: -6 }, text: 'You left twenty minutes early, and there was actually room to stand up straight on the train.' }, { skill: ['talk', 0.1], need: { social: 3 }, text: 'You messaged ahead to explain. Your supervisor replied with one word: Noted.' }],
  event_008: [{ money: -18, need: { hunger: 35, social: 10 }, mins: 30, text: 'Shawarma plates all around, garlic sauce over the rice. Your co-worker gossiped about the boss the whole lunch.' }, { skill: ['cook', 0.1], need: { hunger: 25 }, mins: 20, text: 'Five people in line for the microwave. A home-cooked lunch, and one meal\'s money saved.' }],
  event_009: [{ money: 30, skill: ['biz', 0.2], mins: 30, text: 'You matched the model numbers one by one. Ten parts, and a small markup earned.' }, { skill: ['biz', 0.1], text: 'You said you\'d confirm the supply before answering. The customer said: sure, I\'ll wait to hear from you.' }],
  event_010: [{ skill: ['biz', 0.15], need: { energy: -6 }, mins: 40, text: 'It took three booths to get everything. A bit pricier, but the order went out on time.' }, { skill: ['talk', 0.15], need: { social: 3 }, text: 'You told the truth about being out of stock and gave a new date. The customer said: you\'re straight with me, so I\'m not worried.' }],
  event_011: [{ skill: ['code', 0.2], need: { energy: -8 }, mins: 60, text: 'You went through the test logs from start to finish. The problem was one wire connection.' }, { skill: ['code', 0.1], need: { social: 6 }, mins: 30, text: 'You asked the veteran engineer from the next team to take a look. Ten minutes to find the fault, and you picked up a trick along the way.' }],
  event_012: [{ skill: ['biz', 0.2], mins: 30, text: 'Quantity, delivery date, payment terms: you put each one in an email and asked them to confirm.' }, { skill: ['biz', 0.1], text: 'You wrote back that you\'d check capacity first and send a quote tomorrow.' }],
  event_013: [{ skill: ['biz', 0.15], text: 'You capped today\'s orders. A little less money, but shipping and replies can keep up.' }, { money: -30, skill: ['biz', 0.2], text: 'You hired two temps. It cost a bit, but no bad reviews showed up.' }],
  event_014: [{ skill: ['talk', 0.15], mins: 30, text: 'Both sides put the instalments and the dates in writing, one copy each.' }, { skill: ['biz', 0.15], need: { fun: -4 }, text: 'You listed what you could cut this month and dropped two items to start.' }],
  event_015: [{ skill: ['talk', 0.1], mins: 30, text: 'You dug out your employment contract and went through it clause by clause, noting what you didn\'t understand so you could ask.' }, { skill: ['biz', 0.05], need: { energy: -6 }, mins: 40, text: 'You reworked your resumé and sent out five.' }],
  event_016: [{ skill: ['fit', 0.1], need: { fun: 18, social: 10, energy: -6 }, mins: 90, text: 'You walked a big loop along the lake. Nobody brought up work.' }, { need: { energy: 14, fun: 4 }, mins: 90, text: 'You pulled the curtains and took a nap. When you woke up it was almost dark.' }],
  event_017: [{ need: { hygiene: 8, energy: -4 }, mins: 20, text: 'You shut the windows, ran the dehumidifier and mopped the floor. There\'s a little less condensation on the walls.' }, { skill: ['talk', 0.05], need: { social: 2 }, mins: 10, text: 'You sent the landlord photos. The landlord said: I\'ll bring someone by on the weekend.' }],
  event_018: [{ need: { energy: 6 }, text: 'You crossed out today\'s plans. Outside, the rain is coming down in white sheets.' }, { money: -15, need: { fun: 10 }, mins: 60, text: 'You moved it indoors. It\'s pouring outside, and inside nothing missed a beat.' }],
  event_019: [{ skill: ['fit', 0.2], need: { social: 10, fun: 10, energy: -12 }, mins: 60, text: 'An hour on the court. Losers bought the drinks, and you agreed to play again next week.' }, { need: { energy: 4, social: 2 }, text: 'You said you\'re just too tired this week. The reply: fine, but next week you\'re not getting out of it.' }],
  event_020: [{ need: { fun: 8, hygiene: 4 }, text: 'You scrubbed your shoes snow-white and headed out. Several people on the GO train were dressed just like you.' }, { need: { fun: 4 }, text: 'Flip-flops, same as always. Comfort comes first.' }],
  event_021: [{ money: 20, skill: ['talk', 0.15], mins: 40, text: 'You asked about budget and use first, then walked them through three shops. The customer found the right thing and tipped you a little for your trouble.' }, { skill: ['biz', 0.05], need: { social: 6 }, text: 'You passed the customer to a friend who knows that line. Both of them will remember the favour.' }],
  event_022: [{ skill: ['biz', 0.2], text: 'Order less next time and clear this batch at a discount. Getting the cash back comes first.' }, { skill: ['biz', 0.15], mins: 30, text: 'You stood by the door all afternoon counting: the thing people asked for most was exactly what wasn\'t on the shelf.' }],
  event_023: [{ skill: ['biz', 0.15], need: { social: 6 }, mins: 40, text: 'You got five real users to try it. Three got stuck in the same spot.' }, { skill: ['code', 0.2], need: { energy: -8 }, mins: 60, text: 'Another evening of polishing, and the core feature finally runs smoothly.' }],
  event_024: [{ money: -30, skill: ['talk', 0.15], need: { fun: 8 }, mins: 60, text: 'You signed up for an evening class. You met three classmates in the very first session.' }, { need: { fun: 2 }, mins: 15, text: 'You saved the schedule and the location for when this busy stretch is over.' }],
};

/** 现在是什么情形：人在哪个片区、是不是在自己屋里、今天是什么天气（每日事件的编号）、最近碰到过哪几件 */
export interface CevCtx { district: string; inRoom: boolean; today: string | null; seen: string[]; now?: number }
const AT_HOME = ['Rented room', 'Home'];
const RAINY = ['rain', 'typhoon', 'longzhou'];
/** 这件事现在会不会碰上 */
export function cevFits(e: CorpusEvent, c: CevCtx): boolean {
  if (!CEV_FX[e.id] || e.choices.length < 2 || c.seen.includes(e.id)) return false;
  if (e.seasonal && !hotNow(c.now)) return false;
  if (!e.slang_ids.every((id) => { const t = TERM_BY_ID.get(id); return !!t && termOk(t, { now: c.now }); })) return false;
  if (AT_HOME.includes(e.place) !== c.inRoom) return false; /* 屋里的事只在屋里碰上，街上的事只在街上碰上 */
  if (e.id === 'event_017' && c.today !== 'huinan') return false; /* 冰雨天那天才有 */
  if (e.id === 'event_018' && !RAINY.includes(c.today || '')) return false; /* 下大雨那天才有 */
  return c.inRoom ? e.district === 'City-wide' : fitsDistrict(e, c.district);
}
/** 挑一件。写明了这个地点的事比全市通用的优先一些（多放一份进抽签的池子） */
export function pickCev(c: CevCtx, rnd: () => number = Math.random): CorpusEvent | null {
  const pool = CORPUS_EVENTS.filter((e) => cevFits(e, c)); if (!pool.length) return null;
  const weighted = pool.flatMap((e) => (e.district === 'City-wide' ? [e] : [e, e]));
  return weighted[Math.min(weighted.length - 1, Math.floor(rnd() * weighted.length))];
}
export const cevById = (id: string | null) => CORPUS_EVENTS.find((e) => e.id === id) || null;

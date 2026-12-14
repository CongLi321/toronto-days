// “我的资料”那张单子上要算的几样东西（纯算术，界面在 MeSheet.tsx）：
//   · 心情是从哪来的：把 store.ts 的 moodOf 拆开，一条一条列出来（住处、存款、欠款、生病、车、宠物……各加减多少）。
//     拆法和 moodOf 一模一样；meView.test.ts 拿随机的存档核对“六项需求的平均 + 这几条 = 心情”，moodOf 改了这里没跟上测试会叫。
//   · 梦想走到哪了：和 checkDream 的达成条件一个口径。
//   · 大事记：只列已经发生的事（按存档里真的有的东西），不编日期。
import { CARS, DREAMS, HOMES, HUKOU_NEED, JOBS, NEEDS, SICK, type Need } from './data';
import type { State } from './store';

export const NEED_LIST = Object.keys(NEEDS) as Need[];
/** 六项需求的平均：心情的底子 */
export const needsAvg = (s: Pick<State, Need>): number => NEED_LIST.reduce((a, k) => a + s[k], 0) / NEED_LIST.length;

export interface Feeling { icon: string; name: string; line: string; /** 给心情加减多少 */ v: number }
/** 某一项快见底的时候说的话 */
const LOW: Record<Need, [string, string]> = {
  hunger: ['Starving', 'Go eat something first'], energy: ['Can\'t keep your eyes open', 'Go home and sleep'], fun: ['Bored stiff', 'Find some fun, even just a bit of TV'],
  social: ['Haven\'t talked to anyone in ages', 'Chat with a neighbour'], hygiene: ['Sticky all over', 'Go home and shower'], bladder: ['Can\'t hold it', 'Find a washroom, fast'],
};
/** 心情的来源（除了六项需求的平均以外的每一条）。day = 今天是第几天（宠物喂没喂要看） */
export function feelings(s: State, day: number): Feeling[] {
  const out: Feeling[] = [];
  if (s.money < 50) out.push({ icon: '💸', name: 'Short on cash', line: 'Less than fifty bucks in your pocket, and it\'s making you anxious', v: -8 });
  if (s.money + s.bank >= 20000) out.push({ icon: '💰', name: 'Has savings', line: 'Over twenty grand in the bank feels solid', v: 6 });
  if (s.owed > 0) out.push({ icon: '📄', name: 'In debt', line: 'Unpaid debts are keeping you up at night', v: -12 });
  const home = HOMES[s.home], comfort = home?.comfort ?? 0;
  if (comfort) out.push({ icon: '🏠', name: home.name, line: comfort > 0 ? 'A comfortable place: you relax the moment you\'re home' : 'Cramped place, just somewhere to sleep', v: comfort });
  const furn = Math.min(10, s.furn.length * 1.2);
  if (furn > 0) out.push({ icon: '🛋️', name: 'Furnished room', line: `${s.furn.length} pieces of furniture, and it feels like home`, v: furn });
  for (const k of NEED_LIST) if (s[k] < 15) out.push({ icon: NEEDS[k].icon, name: LOW[k][0], line: LOW[k][1], v: -5 });
  if (s.sick) out.push({ icon: SICK[s.sick].icon, name: SICK[s.sick].name, line: SICK[s.sick].cure, v: s.sick === 'heat' ? -8 : -14 });
  if (s.car) { const v = CARS[s.car]?.mood ?? 0; if (v) out.push({ icon: '🚗', name: CARS[s.car].name, line: 'Your own car makes everywhere easy', v }); }
  if (s.pet) out.push(day - s.pet.fed <= 1 ? { icon: '🐾', name: s.pet.name, line: 'Fed, and circling your feet the moment you walk in', v: 3 + Math.round(s.pet.love / 25) } : { icon: '🐾', name: s.pet.name, line: 'It\'s hungry, and that weighs on you too', v: -6 });
  return out;
}
/** 按上面的拆法把心情加回去（0–100）：应该和 moodOf 一样 */
export const moodFrom = (s: State, day: number): number => Math.max(0, Math.min(100, needsAvg(s) + feelings(s, day).reduce((a, f) => a + f.v, 0)));

export interface DreamView { id: string; name: string; desc: string; /** 0–100 */ pct: number; /** 现在到哪了（一句话） */ now: string; done: boolean }
/** 梦想走到哪了。worth = 身家；friends = 好友数；points = 移民积分 */
export function dreamView(s: Pick<State, 'dream' | 'dreamDone' | 'owns' | 'job' | 'xp' | 'skills' | 'furn' | 'hukou'>, worth: number, friends: number, points: number): DreamView | null {
  const d = Object.hasOwn(DREAMS, s.dream) ? DREAMS[s.dream] : null; if (!d) return null;
  const cap = (v: number) => Math.max(0, Math.min(100, Math.floor(v)));
  /* 当上某份工：经验和技能两头都要够，按差得多的那一头算 */
  const toJob = (id: string): [number, string] => { const j = JOBS[id]; if (s.job === id) return [100, 'Already there']; const a = j.needXp ? s.xp / j.needXp : 1, b = j.skill ? s.skills[j.skill[0]] / j.skill[1] : 1; return [cap(Math.min(a, b) * 100), `XP ${Math.floor(s.xp)}/${j.needXp}`]; };
  let pct = 0, now = '';
  if (s.dream === 'house') { pct = s.owns.length ? 100 : cap(worth / 1000); now = s.owns.length ? 'You already own a home' : `Net worth $${Math.round(worth).toLocaleString('en-US')} / $100,000, or buy any home`; }
  else if (s.dream === 'boss') [pct, now] = toJob('boss');
  else if (s.dream === 'coder') [pct, now] = toJob('dev');
  else if (s.dream === 'friends') { pct = cap(friends / 5 * 100); now = `${friends} / 5 friends`; }
  else if (s.dream === 'hukou') { pct = s.hukou ? 100 : cap(points / HUKOU_NEED * 100); now = s.hukou ? 'You already have PR status' : `Immigration points ${points} / ${HUKOU_NEED}`; }
  else { pct = cap(s.furn.length / 10 * 100); now = `${s.furn.length} / 10 pieces of furniture`; }
  return { id: s.dream, name: d.name, desc: d.desc, pct: s.dreamDone ? 100 : pct, now, done: s.dreamDone };
}

export interface Moment { icon: string; text: string }
/** 大事记：来多伦多以后已经发生的大事（只看存档里真的有的东西，没有的不写） */
export function moments(s: Pick<State, 'mins' | 'job' | 'xp' | 'owns' | 'car' | 'pet' | 'hukou' | 'permit' | 'dreamsDone' | 'ach' | 'edu' | 'loan' | 'stamps'>, extra: { friends: number; partner: string; married: boolean; company: boolean }): Moment[] {
  const out: Moment[] = [{ icon: '🧳', text: `Day ${Math.floor(s.mins / 1440) + 1} in Toronto` }];
  if (s.job) out.push({ icon: '💼', text: `Working as ${JOBS[s.job]?.name || 'a job'}` }); else if (s.xp > 0) out.push({ icon: '💼', text: 'Has worked, between jobs now' });
  if (s.edu > 0) out.push({ icon: '🎓', text: s.edu >= 2 ? 'Finished a bachelor\'s degree at night school' : 'Finished a college diploma at night school' });
  for (const id of s.owns) if (HOMES[id]) out.push({ icon: '🏡', text: `Bought "${HOMES[id].name}"` });
  if (s.owns.length && s.loan <= 0) out.push({ icon: '🎈', text: 'Paid off the mortgage' });
  if (s.car && CARS[s.car]) out.push({ icon: '🚗', text: `New wheels: ${CARS[s.car].name}` });
  if (s.pet) out.push({ icon: '🐾', text: `Adopted ${s.pet.name}` });
  if (s.hukou) out.push({ icon: '🪪', text: 'Got PR status' });
  if (s.permit) out.push({ icon: '📘', text: 'Got a US visa' });
  if (extra.company) out.push({ icon: '🏪', text: 'Started my own company' });
  if (extra.partner) out.push({ icon: extra.married ? '💍' : '💕', text: extra.married ? `Married ${extra.partner}` : `Got together with ${extra.partner}` });
  if (extra.friends > 0) out.push({ icon: '🤝', text: `Made ${extra.friends} friend${extra.friends === 1 ? '' : 's'}` });
  for (const id of s.dreamsDone) if (Object.hasOwn(DREAMS, id)) out.push({ icon: '🏆', text: `Dream achieved: ${DREAMS[id].name}` });
  if (s.ach.length) out.push({ icon: '🎖️', text: `Earned ${s.ach.length} achievement${s.ach.length === 1 ? '' : 's'}` });
  const stamps = Array.isArray(s.stamps) ? s.stamps.length : 0; if (stamps) out.push({ icon: '📍', text: `Checked in at ${stamps} place${stamps === 1 ? '' : 's'}` });
  return out;
}

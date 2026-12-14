// 喜事（2026-11-27）：比较前后两份存档，认出六种值得告诉别人的事，写出那一句话。只有算术和字，不碰浏览器、不引 store.ts。
// 认出来以后在底栏上方问一句「告诉大家？」是 BragAsk.tsx 的事；「眼下这件喜事」存在 bragUi.ts。
// 规矩：玩家自己点了才发；这件事不给钱、不给亲密度；街坊（AI 居民）不发也不道喜。发出去就是一条带「喜报」话题的普通动态。
import { CARS, HOMES } from './data';
import { plotArea } from './plots';

/** 喜报帖的话题。要和服务器 showoff.mjs 的 BRAG_TAG 是同一个词（brag.test.ts 钉着），不然「你不在的时候」认不出哪条是喜报 */
export const BRAG_TAG = 'Good News';
export type BragKind = 'home' | 'car' | 'plot' | 'loan' | 'hukou' | 'degree';
/** 六种喜事；同一下认出两种时，排在前面的先说 */
export const BRAG_KINDS: readonly BragKind[] = ['home', 'car', 'plot', 'loan', 'hukou', 'degree'];
/** 一件喜事。id：买下的房、提的车的编号，小楼是地契上的记号；另外三种是空的。day 是屏幕上的第几天（从 1 数起）。line 是要发出去的那句话 */
export interface Brag { kind: BragKind; id: string; line: string; day: number }
/** 认喜事要看的那几样，都是存档里现成的（直接传 store 的 get() 就行） */
export interface BragSave { created: boolean; mins: number; owns: readonly string[]; car: string | null; plots: readonly { key: string }[]; loan: number; hukou: boolean; edu: number }

// ── 界面上的原话（BragAsk.tsx、Feed.tsx 用；字只写在这一处） ──
export const BRAG_ASK = '📣 Tell everyone?';
/** 那一条上的按钮。「请朋友来坐坐」只在买房那一种出现（打开现成的开派对面板） */
export const BRAG_BTN = { moments: 'Post on Chirp (friends)', red: 'Post on Chirp (public)', no: 'No thanks', party: '🎉 Have friends over' } as const;
export const BRAG_SENT = 'Posted.';
/** 那一条出来以后多久自己收起（毫秒） */
export const BRAG_SHOW_MS = 20000;
/** 喜报帖的点赞按钮：`👏 道喜 3`，还没人点是 `👏 道喜` */
export const bragLike = (likes: number): string => (likes > 0 ? `👏 Congrats ${Math.floor(likes)}` : '👏 Congrats');

const has = (table: object, id: unknown): id is string => typeof id === 'string' && Object.hasOwn(table, id);
/** 屏幕上的第几天：和顶栏、「我的人生」一个算法 */
export const bragDay = (mins: number): number => Math.max(1, Math.floor((Number.isFinite(mins) ? mins : 0) / 1440) + 1);
/** 小楼在哪个区：地契上的记号是「p:横:纵」（plots.ts 的 plotKey）；读不出来返回空 */
export function plotAreaOf(key: string): string {
  const m = /^p:(-?\d+):(-?\d+)$/.exec(typeof key === 'string' ? key : ''); return m ? plotArea(+m[1], +m[2]) : '';
}

/**
 * 那一句话。id 见 Brag；swap 只对车有用：真 = 换了一辆更好的（「换车了」），假 = 第一辆（「提车了」）。不认识的房、车返回空。
 * 六句都过得了服务器的发言检查（公开场合那一档），每句不超过 120 个字——「你不在的时候」那张卡转述喜报时只留 120 个字（英文比中文长，原来是 80）。
 */
export function bragLine(kind: BragKind, id: string, day: number, swap = false): string {
  const at = `Day ${Number.isFinite(day) ? Math.max(1, Math.floor(day)) : 1} in Toronto`; /* 天数不是个正常的数（NaN、无穷大）时按第 1 天写，话里不出现「Infinity」 */
  if (kind === 'home') return has(HOMES, id) ? `🏠 ${at}, bought "${HOMES[id].name}". On the property ladder!` : '';
  if (kind === 'car') return !has(CARS, id) ? '' : swap ? `🚗 New ride: ${CARS[id].name}.` : `🚗 ${at}, picked up my car: ${CARS[id].name}.`;
  if (kind === 'plot') return `🏡 ${at}, bought a place in ${plotAreaOf(id) || 'Toronto'}.`;
  if (kind === 'loan') return `🎉 Mortgage paid off. ${at}, debt-free at last.`;
  if (kind === 'hukou') return `🪪 ${at}, got PR status. New Torontonian reporting in.`;
  return `🎓 Finished my night-school bachelor's degree. ${at}.`;
}

/** 后一份比前一份多出来的那几样；前一份里有、后一份里没有（东西少了）返回 null */
const added = (a: readonly string[], b: readonly string[]): string[] | null => (a.every((x) => b.includes(x)) ? [...new Set(b)].filter((x) => !a.includes(x)) : null);

/**
 * 从前一刻到这一刻，发生了哪件喜事；没有返回 null。一次只说一件（BRAG_KINDS 的顺序）。
 * 不算喜事的：
 *   · 前一刻或这一刻不是建好的角色——刚开页面、刚建好角色、从云端拉回存档（只在没有角色时才拉）、重新开始；
 *   · 时间倒着走了，名下的房或小楼少了，或者一下多出两套——那是换了一份存档；
 *   · 卖车、换了一辆更便宜的车；没有房却「还清了房贷」。
 */
export function bragOf(prev: BragSave | null | undefined, next: BragSave | null | undefined): Brag | null {
  if (!prev || !next || !prev.created || !next.created || !(next.mins >= prev.mins)) return null;
  const homes = added(prev.owns, next.owns), plots = added(prev.plots.map((p) => p.key), next.plots.map((p) => p.key));
  if (!homes || !plots || homes.length > 1 || plots.length > 1) return null;
  const day = bragDay(next.mins), mk = (kind: BragKind, id: string, swap = false): Brag | null => { const line = bragLine(kind, id, day, swap); return line ? { kind, id, line, day } : null; };
  if (homes.length) return mk('home', homes[0]);
  if (next.car !== prev.car && has(CARS, next.car)) {
    if (!prev.car) return mk('car', next.car);
    if (has(CARS, prev.car) && CARS[next.car].price > CARS[prev.car].price) return mk('car', next.car, true);
  }
  if (plots.length) return mk('plot', plots[0]);
  if (prev.loan > 0 && !(next.loan > 0) && next.owns.length > 0) return mk('loan', '');
  if (!prev.hukou && next.hukou) return mk('hukou', '');
  if (prev.edu < 2 && next.edu >= 2) return mk('degree', '');
  return null;
}

/** 把要看的那几样抄一份出来（存档对象会被整个换掉，留着引用也行，抄一份是为了以后有人原地改数组时这里不跟着变） */
export function bragSnap(s: BragSave): BragSave {
  return { created: !!s.created, mins: s.mins, owns: [...s.owns], car: s.car, plots: s.plots.map((p) => ({ key: p.key })), loan: s.loan, hukou: !!s.hukou, edu: s.edu };
}
/** 一个短记号：认喜事要看的那几样有一样变了，它就变（时间不算）。盯存档的人拿它当「要不要比一次」的开关，不用每过一分钟就比 */
export function bragKey(s: BragSave): string {
  return [s.created ? 1 : 0, s.owns.join(','), s.car || '', s.plots.length, s.loan > 0 ? 1 : 0, s.hukou ? 1 : 0, s.edu >= 2 ? 1 : 0].join('|');
}

/** 盯存档的人手里记着的：上一回比的时候的记号，和那时候的样子 */
export interface BragSeen { key: string; snap: BragSave }
/**
 * 盯存档的一步（bragUi.ts 的 useBragWatch 每次记号变了走一步）：记号没变就什么都不做；变了就拿上一回的样子和现在比，记下现在的。
 * 头一回（seen 是 null）只记不比：刚打开页面读出来的存档不是喜事。
 */
export function bragStep(seen: BragSeen | null, s: BragSave): { seen: BragSeen; brag: Brag | null } {
  const key = bragKey(s); if (seen && seen.key === key) return { seen, brag: null };
  const snap = bragSnap(s); return { seen: { key, snap }, brag: seen ? bragOf(seen.snap, snap) : null };
}

/** 发出去的那条消息：就是一条普通动态，话题是「喜报」。app：moments = 朋友圈（好友看），red = 小橙书（公开） */
export function bragPost(b: Brag, app: 'red' | 'moments'): { t: 'feed.post'; app: 'red' | 'moments'; text: string; tag: string } {
  return { t: 'feed.post', app, text: b.line, tag: BRAG_TAG };
}

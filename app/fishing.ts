// 钓鱼的算术：咬钩的是什么、等多久、提竿算不算数、遛鱼的张力怎么走、鱼多长、卖多少钱，还有钓鱼面板上的每一句原话。
// 纯数据和纯算术，不碰浏览器、不碰存档（store.ts）：界面（FishGame.tsx）每一帧拿这里的函数算下一步，测试也只测这里。
// 定下来的几件事（2026-11-27）：
//   · 一竿固定 $3，不能加注、没有倍数；咬钩的占比写在鱼讯牌上，付钱之前就看得到；上不上得来、鱼多长全看手。
//   · 手最稳的人一个游戏小时净赚十块上下，不到日结工的一半：钓鱼是歇着的事，不是工作，也不是赌。
//   · 鱼按大小叫名字（南桥到底钓得到什么鱼没核实，所以不写真鱼名）；现实里核实过的只有“南桥能钓、北桥禁钓、一人一杆”。
// 手感（提竿的窗口、张力的快慢）没在真手机上试过：太难就改下面 CATCHES 的 hook 和 FIGHT 里的数，只有这一处。

export type CatchId = 'tiny' | 'palm' | 'jin' | 'big' | 'junk';
/** 一种鱼获。day / eve：白天、傍晚到夜里咬钩的占比（百分数，各自加起来是 100）；hook：浮漂沉下去以后几秒之内提竿才算数；fight：要在绿段里遛够几秒；len：最短、最长（厘米）；price：渔具摊收的基础价；cook：能不能带回家做菜 */
export interface Catch { id: CatchId; name: string; day: number; eve: number; hook: number; fight: number; len: [number, number] | null; price: number; cook: boolean }
export const CATCHES: Catch[] = [
  { id: 'tiny', name: 'Small Fry', day: 50, eve: 38, hook: 1.0, fight: 4, len: [8, 14], price: 2, cook: false },
  { id: 'palm', name: 'Palm Fish', day: 30, eve: 30, hook: 0.9, fight: 7, len: [15, 22], price: 6, cook: false },
  { id: 'jin', name: 'One-Pounder', day: 13, eve: 20, hook: 0.8, fight: 10, len: [25, 38], price: 14, cook: true },
  { id: 'big', name: 'Big One', day: 4, eve: 8, hook: 0.6, fight: 14, len: [40, 60], price: 25, cook: true },
  { id: 'junk', name: 'Junk', day: 3, eve: 4, hook: 1.2, fight: 0, len: null, price: 0, cook: false }, /* 旧拖鞋、塑料袋：不用遛，渔具摊不收 */
];
export const catchOf = (id: string): Catch | undefined => CATCHES.find((c) => c.id === id);
/** 钓上来的杂物（带量词，直接接在“钓上来”后面） */
export const JUNK = ['an old flip-flop', 'a plastic bag'];
/** 抛一竿：鱼饵的钱、游戏里过多少分钟、涨多少娱乐和社交（竿是摊上借的，不收钱） */
export const CAST = { cost: 3, mins: 30, fun: 8, social: 2 };
/** 每钓上来一条鱼再涨的娱乐；放回海里涨的娱乐；把杂物带走扔掉涨的娱乐 */
export const LAND_FUN = 4, FREE_FUN = 2, TRASH_FUN = 2;
/** 渔获卡上写的地点 */
export const FISH_SPOT = 'Harbourfront Fishing Deck';

const u01 = (x: number): number => (x >= 0 ? Math.min(x, 0.999999) : 0); /* 随机数只认 0–1；乱七八糟的（负数、NaN）当成 0 */
const share01 = (x: number): number => (x >= 0 ? Math.min(x, 1) : 0);

/** 傍晚到夜里：多伦多时间 18 点到早上 6 点（h 是城市的钟上的小时，可以带小数） */
export const isEvening = (h: number): boolean => h >= 18 || h < 6;
/** 这一竿咬钩的是哪一种。u 是 0–1 的随机数；结果只看 u 和白天黑夜，和钱、之前钓到什么都没有关系 */
export function pickCatch(u: number, evening: boolean): Catch {
  const x = u01(u); let cum = 0;
  for (const c of CATCHES) { cum += evening ? c.eve : c.day; if (x < cum / 100) return c; }
  return CATCHES[CATCHES.length - 1];
}

/** 假动的规矩：抛下去 head 秒以后才会动；两次之间、最后一次和真咬钩之间都隔 gap 秒以上（不然分不清哪一下是真的） */
const FAKE = { head: 0.5, gap: 0.8 };
/** 一竿的等口：wait 秒以后浮漂沉下去（真咬钩）；fakes 是之前浮漂轻轻点一下的时刻（0–2 次，从小到大） */
export interface Cast { wait: number; fakes: number[] }
export function newCast(rnd: () => number): Cast {
  const wait = 2 + 4 * u01(rnd()), room = wait - FAKE.head - FAKE.gap; /* 假动只能落在 head 到（真咬钩前 gap 秒）这一段里 */
  const n = Math.min(Math.floor(u01(rnd()) * 3), 2, 1 + Math.floor((room + 1e-9) / FAKE.gap)), free = room - FAKE.gap * Math.max(0, n - 1), fakes: number[] = [];
  let t = FAKE.head;
  for (let k = 0; k < n; k++) { t += (u01(rnd()) * free) / n + (k ? FAKE.gap : 0); fakes.push(t); }
  return { wait, fakes };
}

/** 提竿的这一下算什么。t：浮漂沉下去以后过了几秒（还没沉就点是负数）。early 点早了，late 点晚了（一直没点、过了窗口也是它） */
export function hookAt(c: Catch, t: number): 'early' | 'ok' | 'late' { return !(t >= 0) ? 'early' : t <= c.hook ? 'ok' : 'late'; }
export const hookOk = (c: Catch, t: number): boolean => hookAt(c, t) === 'ok';

/**
 * 遛鱼的数：按住收线每秒涨 reel，松开放线每秒掉 slack，鱼每隔 yankMin–yankMax 秒猛拽一下（涨 yank）。
 * 指针在 green 这一段里才算数；高过 snapAt 连着 snapSecs 秒断线，低于 slipAt 连着 slipSecs 秒脱钩。
 * maxDt：一步最多按这么多秒算——手机掉帧的那一下不会把线一下子绷断。
 */
export const FIGHT = { start: 50, reel: 38, slack: 30, yank: 12, yankMin: 1.2, yankMax: 2.2, green: [35, 70] as [number, number], snapAt: 90, snapSecs: 0.6, slipAt: 15, slipSecs: 1.2, maxDt: 0.05 };
/** on 还在遛；land 上岸；snap 断线；slip 脱钩 */
export type FightOut = 'on' | 'land' | 'snap' | 'slip';
/** 遛鱼的状态：need 要在绿段里待够几秒；tension 张力（0–100）；t 遛了多久；green 其中在绿段里的时间；over / under 连着绷太紧、太松了多久；yank 离下一次猛拽还有几秒 */
export interface Fight { need: number; tension: number; t: number; green: number; over: number; under: number; yank: number; out: FightOut }
const nextYank = (rnd: () => number): number => FIGHT.yankMin + (FIGHT.yankMax - FIGHT.yankMin) * u01(rnd());
/** 提竿成功，开始遛。杂物不用遛：一提就上来 */
export function newFight(c: Catch, rnd: () => number): Fight { return { need: c.fight, tension: FIGHT.start, t: 0, green: 0, over: 0, under: 0, yank: nextYank(rnd), out: c.fight > 0 ? 'on' : 'land' }; }
/** 往前走一步（dt 秒，held：这会儿按没按住）。返回新的状态，不改传进来的那个；已经有结果的原样返回 */
export function stepFight(f: Fight, dt: number, held: boolean, rnd: () => number): Fight {
  if (f.out !== 'on') return f;
  const d = dt > 0 ? Math.min(dt, FIGHT.maxDt) : 0; if (!d) return f;
  let tension = f.tension + (held ? FIGHT.reel : -FIGHT.slack) * d, yank = f.yank - d;
  if (yank <= 0) { tension += FIGHT.yank; yank = nextYank(rnd); }
  tension = Math.min(100, Math.max(0, tension));
  const t = f.t + d, green = f.green + (tension >= FIGHT.green[0] && tension <= FIGHT.green[1] ? d : 0), over = tension > FIGHT.snapAt ? f.over + d : 0, under = tension < FIGHT.slipAt ? f.under + d : 0, eps = 1e-9; /* eps：一步一步加出来的小数会差一点点，不让它多走一步 */
  const out: FightOut = over >= FIGHT.snapSecs - eps ? 'snap' : under >= FIGHT.slipSecs - eps ? 'slip' : green >= f.need - eps ? 'land' : 'on';
  return { need: f.need, tension, t, green, over, under, yank, out };
}
/** 在绿段里的时间 ÷ 遛鱼的总时间（0–1）：遛得越稳越大，鱼就越长 */
export const fightShare = (f: Fight): number => (f.t > 0 ? share01(f.green / f.t) : 0);
/** 遛到几成了（0–1），给进度条用。上了岸就是满的（一步一步加出来的小数会差一点点，不让进度条停在 99%） */
export const fightProgress = (f: Fight): number => (f.out === 'land' || f.need <= 0 ? 1 : share01(f.green / f.need));

/** 鱼多长（整厘米）：最短 +（最长 − 最短）× 份额。杂物没有长度，是 0 */
export function lengthOf(c: Catch, share: number): number { return c.len ? Math.round(c.len[0] + (c.len[1] - c.len[0]) * share01(share)) : 0; }
/** 渔具摊收多少钱（整块）：基础价 × 0.8–1.1，份额越大越贵。杂物不收，是 0 */
export function priceOf(c: Catch, share: number): number { return c.price > 0 ? Math.max(1, Math.round(c.price * (0.8 + 0.3 * share01(share)))) : 0; }
/** 从量出来的厘米数反推份额（界面上只留着“18 厘米”这个数的时候，按它算价钱） */
export function shareOfLength(c: Catch, cm: number): number { return c.len && c.len[1] > c.len[0] ? share01((cm - c.len[0]) / (c.len[1] - c.len[0])) : 0; }
export const sizeText = (cm: number): string => `${Math.round(cm)} cm`;

/** 一竿平均净赚多少：landRate 十竿上几竿（0–1），share 遛得多稳（0–1）。减掉鱼饵的钱 */
export function netPerCast(evening: boolean, landRate = 1, share = 1): number {
  return CATCHES.reduce((sum, c) => sum + ((evening ? c.eve : c.day) / 100) * priceOf(c, share), 0) * share01(landRate) - CAST.cost;
}
/** 手最稳的人（竿竿都上、都遛到最长）一个游戏小时净赚多少。测试钉着它：不超过 13，而且夜里比白天多 */
export const perfectNetPerHour = (evening: boolean): number => (60 / CAST.mins) * netPerCast(evening, 1, 1);

// ── 面板上的原话（设计 2.6）。数字从上面的表里拿，话和数对不上的事就不会有 ──
export const FISH_TEXT = {
  title: '🎣 Harbourfront Fishing Deck · One rod each',
  before: `Bait is $${CAST.cost} a portion, one per cast (the rod is borrowed from the stand). A cast takes about half an hour.`,
  tips: 'Bigger fish come out from evening into the night. Landing one is up to your hands: lift the rod once the float sinks, and keep the line neither too tight nor too slack.',
  cast: `Cast $${CAST.cost}`, broke: 'Not enough for bait',
  wait: 'Waiting for a bite…', early: 'Too early. The fish hadn\'t taken it yet.', late: 'Too slow. The bait\'s all gone.',
  bite: 'A bite!', hook: 'Lift rod',
  fight: 'Hold to reel in, release to let line out: keep the needle in the green zone.',
  snap: 'Too tight. The line snapped.', slip: 'Too slack. It slipped the hook.',
  cook: 'Take home to cook', cooked: 'Cleaned and bagged. It\'ll come in handy when you cook at home.', full: 'Your food storage at home is full',
  free: 'Release it', freed: 'You let it go. A flick of the tail and it was gone.',
  bin: 'Take it to a bin', binned: 'You took it with you. One less piece of garbage in the lake.',
  skunk: 'Skunked. The fish off the deck are small; what you really caught was the afternoon.',
  save: 'Save as image',
};
/** 鱼讯牌上的那句占比（开钓之前就摆着） */
export const oddsLine = (evening: boolean): string => 'Likely biting now: ' + CATCHES.map((c) => `${c.name} ${evening ? c.eve : c.day}%`).join(' · ');
/** 上岸的那一句：「钓到一条巴掌鱼，18 厘米！」 */
export const landedLine = (c: Catch, cm: number): string => `You caught a ${c.name}, ${sizeText(cm)}!`;
/** 钓上来的是哪件杂物（u 是 0–1 的随机数），和那一句：「钓上来一只旧拖鞋。」 */
export const junkOf = (u: number): string => JUNK[Math.floor(u01(u) * JUNK.length)];
export const junkLine = (thing: string): string => `You reeled in ${thing}.`;
/** 卖鱼的按钮和卖掉以后的那一句 */
export const sellLabel = (price: number): string => `Sell to the tackle stand $${price}`;
export const soldLine = (price: number): string => `The tackle stand owner weighed it: $${price}.`;
/** 关面板时说不说“空军”那一句：抛了三竿以上、一条鱼都没上（杂物不算鱼） */
export const skunkLine = (casts: number, fish: number): string | null => (casts >= 3 && fish <= 0 ? FISH_TEXT.skunk : null);
/** 鱼讯牌下面那一行：「你钓到过：小杂鱼 12 · 巴掌鱼 3」。一条都没钓到过就是空字符串 */
export function caughtLine(n: Partial<Record<CatchId, number>>): string {
  const got = CATCHES.filter((c) => c.len && (n[c.id] || 0) > 0).map((c) => `${c.name} ${n[c.id]}`);
  return got.length ? 'You\'ve caught: ' + got.join(' · ') : '';
}

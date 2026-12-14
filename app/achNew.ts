// 2026-11-27 加的 21 张成就卡，加上钓鱼落地以后补的两张（开竿、钓鱼佬），一共 23 张。老的 34 张还在 store.ts 的成就表里，一个字没动；这里的卡用一句 ...newCards({ worthOf }) 接在那张表的末尾。
// 新卡一分钱不发（reward 全是 0）：19 张给一个称号（字在 achTitles.ts，按卡的 id 查），4 张送一件现成的家具（gift，直接进家具库存，卖不掉）。
// 没有一张卡的条件是分享、发帖、登录、连续多少天或者加好友；计数只在花了时间、精力或者钱的动作里涨（上完一个班、花钱吃了一样东西、走进一扇门、把当天的任务清完、花饵钱钓上一条鱼）。
// 这个文件只引 store.ts 的类型（编译以后那一行就没了），所以 store.ts 反过来引它不会成环；身家怎么算由 store.ts 传进来。
// 每张卡单独占一行、开头的写法和 store.ts 的成就表一样：tools/stats.mjs 是按那个开头数张数的，别在这个文件的别处（包括注释）写出同样的开头。
import type { State } from './store';
import { BIZ, DREAMS, FOODS, JOBS, SHIFTS_PER_MONTH, STARTER } from './data';
import { BUYABLE } from './homeGoal';
import { NB_PERK_AT, NEIGHBORS } from './neighbors';
import { TALLY0, tallyKinds, tallyN, type Tally } from './tally';

/** 一张新卡：和 store.ts 成就表里的一项同一个形状，多一个可选的 gift（送一件家具，FURN 里的编号） */
export type NewCard = { id: string; icon: string; name: string; desc: string; reward: number; gift?: string; ok: (s: State, friends: number, soc: { partner?: boolean; married?: boolean }) => boolean };

const NONE: Tally = TALLY0();
/* 存档里的累计数。测试里手搭的、这一版以前的存档对象可能根本没有这个字段：当成空的，不让查成就的那一圈抛错。 */
const tallyOf = (s: State): Tally => (s as State & { tally?: Tally }).tally ?? NONE;
const has = (o: object, k: string): boolean => Object.prototype.hasOwnProperty.call(o, k);

/** 一共上过几个班。老存档从这一版才开始一个一个记，所以再拿两个查得到的数兜底：现在这份工作上了几个班、交过CPP的班（满 6 个算一个月）。三个里取最大的，是“至少这么多”。 */
export const shiftsOf = (s: State): number => Math.max(tallyN(tallyOf(s), 'shift'), s.jobShifts || 0, (s.shebao || 0) * SHIFTS_PER_MONTH + (s.shebaoWork || 0));
/** 进过几家不同的店和场所：按“片区:场所”算，同一扇门进多少次都只算一次 */
export const doorsOf = (s: State): number => tallyKinds(tallyOf(s), 'in').length;
/** How many different places to visit for the three door achievements. 2026-11-27: the game has 40 rooms to go into now (33 doors and 6 indoor landmarks, and the airport's inner halls), not hundreds — the goals were 10 / 40 / 100 */
export const DOOR_GOALS = [10, 20, 36] as const;
/** 吃过喝过几种不同的东西：只认食物表里有的；感冒药不算吃的 */
export const eatenOf = (s: State): number => tallyKinds(tallyOf(s), 'eat').filter((id) => id !== 'med' && has(FOODS, id)).length;

/** 钓上来的鱼一共几条：钓鱼面板（fishUi.ts）每上岸一条鱼记一次 'fish'；钓上来的杂物不记在这里（带走时记的是 'trash'），所以旧拖鞋不算鱼 */
export const fishOf = (s: State): number => tallyN(tallyOf(s), 'fish');

/** 新卡：今晚的 21 张，加上钓鱼的两张接在最后。h.worthOf 是 store.ts 的身家算法（传进来，不引 store.ts 的值）。每次调用给一份新的。 */
export function newCards(h: { worthOf: (s: State) => number }): NewCard[] {
  return [
    // 打工
    { id: 'wage1', icon: '💵', name: 'First Paycheque', desc: 'Finish your first shift', reward: 0, ok: (s) => shiftsOf(s) >= 1 },
    { id: 'shift30', icon: '🔩', name: 'Thirty Shifts', desc: 'Work 30 shifts in total', reward: 0, ok: (s) => shiftsOf(s) >= 30 },
    { id: 'shift100', icon: '🐂', name: 'A Hundred Shifts', desc: 'Work 100 shifts in total', reward: 0, ok: (s) => shiftsOf(s) >= 100 },
    { id: 'topjob', icon: '🎖️', name: 'Top of the Ladder', desc: 'Land a top-tier job (base pay from $130.00/hr)', reward: 0, ok: (s) => !!s.job && has(JOBS, s.job) && JOBS[s.job].wage * 4 >= 520 },
    // 搞钱
    { id: 'million', icon: '💎', name: 'Millionaire', desc: 'Reach a net worth of $1,000,000', reward: 0, ok: (s) => h.worthOf(s) >= 1000000 },
    { id: 'biz6', icon: '🏪', name: 'Six Businesses', desc: 'Get all six businesses up and running', reward: 0, ok: (s) => Object.keys(BIZ).every((id) => (s.biz[id] || 0) > 0) },
    // 安家
    { id: 'plot', icon: '🏡', name: 'My House on the Map', desc: 'Buy a home on the city map', reward: 0, ok: (s) => s.plots.length >= 1 },
    { id: 'homes5', icon: '🏘️', name: 'Five Homes', desc: 'All five homes you can buy are in your name', reward: 0, ok: (s) => BUYABLE.every((id) => s.owns.includes(id)) },
    // 座驾
    { id: 'quota', icon: '🟢', name: 'Green Plates', desc: 'Register a car at the dealership', reward: 0, ok: (s) => !!s.car || !!s.quota },
    { id: 'topcar', icon: '🏎️', name: 'Top-Trim Ride', desc: 'Drive the priciest car at the dealership', reward: 0, ok: (s) => s.car === 'lux' },
    // 人情
    { id: 'nb12', icon: '🏮', name: 'Twelve Neighbours', desc: 'Get to know all twelve neighbours well', reward: 0, ok: (s) => Object.keys(NEIGHBORS).every((id) => (s.nb[id]?.v || 0) >= NB_PERK_AT) },
    // 逛多伦多
    { id: 'door10', icon: '🚪', name: 'Every Open Door', desc: `Visit ${DOOR_GOALS[0]} different shops and venues`, reward: 0, gift: 'plant', ok: (s) => doorsOf(s) >= DOOR_GOALS[0] },
    { id: 'door40', icon: '🗝️', name: 'Street Explorer', desc: `Visit ${DOOR_GOALS[1]} different shops and venues`, reward: 0, ok: (s) => doorsOf(s) >= DOOR_GOALS[1] },
    { id: 'door100', icon: '🗺️', name: 'No Door Unopened', desc: `Visit ${DOOR_GOALS[2]} different shops and venues`, reward: 0, ok: (s) => doorsOf(s) >= DOOR_GOALS[2] },
    { id: 'albumall', icon: '📮', name: 'Stamp Book Complete', desc: 'Collect every stamp in the check-in stamp book', reward: 0, ok: (s) => s.stampSets.includes('all') },
    // 吃喝
    { id: 'eat10', icon: '🍜', name: 'Peckish', desc: 'Try 10 different foods and drinks', reward: 0, ok: (s) => eatenOf(s) >= 10 },
    { id: 'eat30', icon: '🥢', name: 'Taste of Toronto', desc: 'Try 30 different foods and drinks', reward: 0, gift: 'teatable', ok: (s) => eatenOf(s) >= 30 },
    // 扎根
    { id: 'starter', icon: '🎒', name: 'Finding Your Feet', desc: 'Finish all twenty starter tasks', reward: 0, gift: 'moneytree', ok: (s) => s.starter.step >= STARTER.length },
    { id: 'clear7', icon: '✅', name: 'Done for the Day', desc: 'Clear all three daily tasks on 7 days in total (any days count)', reward: 0, ok: (s) => tallyN(tallyOf(s), 'clear') >= 7 },
    { id: 'dream1', icon: '🌠', name: 'First Dream', desc: 'Achieve your first dream', reward: 0, ok: (s) => s.dreamsDone.length >= 1 },
    { id: 'dream6', icon: '🏆', name: 'Six Dreams', desc: 'Achieve all six dreams', reward: 0, ok: (s) => Object.keys(DREAMS).every((id) => s.dreamsDone.includes(id)) },
    // 钓鱼（安大略湖南桥的钓台落地以后补的，接在最后：老存档里已经拿到的卡排第几张不变）
    { id: 'fish1', icon: '🎣', name: 'First Cast', desc: 'Catch your first fish', reward: 0, gift: 'fishtank', ok: (s) => fishOf(s) >= 1 },
    { id: 'fish20', icon: '🐟', name: 'Fishing Nut', desc: 'Catch 20 fish in total', reward: 0, ok: (s) => fishOf(s) >= 20 },
  ];
}

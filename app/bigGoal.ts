// 梯子：买房计划（homeGoal.ts）后面接着的那一串「下一步」。2026-11-27 加。
// 为什么要有：买房计划只认房——手上有房贷时它还指着一套银行不批的房；五套买齐以后目标条直接没了；车和小楼从来没有人指过路。
// 这里在 goalView 外面包一层：车 → 还清房贷 → 下一套 → … → 小楼 → 走完。homeGoal.ts 一行不改（它的测试钉着「买齐了返回 null」）；
// 没有房贷、还有房没买的时候，数字就是 goalView 的原数，新玩家看不出任何变化。
// 只做算术，不碰存档。价钱全是 data.ts / plots.ts 里现成的；什么叫「够了」跟着 store.ts 里各自的购买函数走：
//   房 buyHome：现金 + 存款 + RRSP（goalView 现成的）；
//   车 buyCar、小楼 buyPlot：只收现金；一次还清房贷 payLoan：只认现金。
// 界面上的原话（左上角的条、顶栏的目标条、回来卡）也在这里拼，免得几个组件各拼各的。
import { CARS } from './data';
import { carQuote } from './carShop';
import { BUYABLE, goalView, shiftsLeft, type GoalView, type Wallet } from './homeGoal';
import { PLOT_MIN } from './plots';

/** 梯子上的一档：眼下该办的那一件 */
export interface Rung {
  kind: 'home' | 'car' | 'loan' | 'plot';
  /** 房或车的编号；别的是空的 */ id: string;
  /** 房名或车名；别的是空的 */ name: string;
  /** 🏡 房 · 🚗 车 · 🏦 房贷 · 🏘️ 小楼 */ icon: string;
  /** 攒「雪柏单间」的首付 / 提第一辆车「…」/ 换一辆「…」/ 还清房贷 / 买一栋带院子的小楼 */ title: string;
  /** 这一档的价钱：房是总价（和 goalView 的 price 一样）；车是要掏的钱（换车是补的差价）；房贷是还剩多少；小楼是起步价 */ price: number;
  /** 进度对着哪个数算：房是首付，别的就是 price */ need: number;
  /** 已经有的：房是现金 + 存款 + RRSP；车和小楼是现金 + 存款；房贷只看现金 */ saved: number;
  /** 还差多少（不会是负数） */ left: number; /** 0–100 */ pct: number;
  /** 现在就能去办 */ ready: boolean;
  /** 顶栏目标条上「够了」时写的三四个字：可以买了 / 可以提车了 / 可以还清了 */ readyText: string;
  /** 小字那一行：没够时说价钱和大约还要几个班，够了说去哪办 */ how: string;
  /** 数够了却办不了的原因（没有就是空的），比如钱在存款里 */ blocked: string;
}
/** 算梯子要看的东西（store 的 State 里都有，可以整个传进来）。job 不给也行，只是小字里不写「还要几个班」 */
export interface RungWallet extends Wallet { loanPay: number; car: string | null; plots: readonly unknown[]; job?: string | null }

/** 走到头以后「买房计划」里的那句话 */
export const LADDER_END = 'You\'ve bought everything Toronto has for sale. What comes next isn\'t about price: show a new friend around your place, throw a party.';
/** 有房贷时「买房计划」里多出来的那张卡「眼下这一步」的第一句 */
export const WHILE_LOAN = 'The bank won\'t approve another home while you have a mortgage. For now, work on this:';
/** 五档车，从便宜到贵。2026-11-28: the showroom has eight models now, but the ladder keeps the five classic steps (a trade-up every few thousand dollars would be a chore) */
export const CAR_STEPS: string[] = ['mini', 'suv', 'audi', 'bmw', 'lux'].filter((id) => Object.hasOwn(CARS, id)).sort((a, b) => CARS[a].price - CARS[b].price);
/** The next ladder step above the car you drive (any of the eight): the first classic step that costs more */
const stepAbove = (car: string): string | null => CAR_STEPS.find((id) => CARS[id].price > CARS[car].price) ?? null;

const IN_BANK = 'The money is in your savings. Withdraw it at the bank first', SHOP = 'Downtown Auto Mall';
const yuan = (n: number): string => '$' + Math.round(n).toLocaleString('en-US');
/* 坏掉的存档里可能是 NaN、无穷大、大得加起来会溢出的数：前两种当 0，再夹在正负一千万亿以内，条上才不会冒出 NaN。正常的存档不受影响 */
const num = (x: unknown): number => (typeof x === 'number' && Number.isFinite(x) ? Math.max(-1e15, Math.min(1e15, x)) : 0);
type Count = Pick<Rung, 'price' | 'need' | 'saved' | 'left' | 'pct' | 'ready' | 'blocked'>;

/** 只收现金的两档（车、小楼）：进度看现金加存款；现金不够、加上存款才够，就说钱在存款里 */
function cashCount(w: RungWallet, price: number): Count {
  const cash = num(w.money), saved = Math.max(0, Math.floor(cash + num(w.bank))), left = Math.max(0, price - saved);
  const blocked = left <= 0 && cash < price ? IN_BANK : '';
  return { price, need: price, saved, left, pct: price > 0 ? Math.min(100, Math.floor((saved / price) * 100)) : 100, ready: left <= 0 && !blocked, blocked };
}

function homeRung(v: GoalView, job: string | null | undefined): Rung {
  const n = shiftsLeft(v.left, job);
  const how = v.ready ? 'In the phone\'s "Home Plan", tap "Buy it now"' : [`Down payment ${yuan(v.down)}`, n > 0 ? `about ${n} more shifts at your current pay` : '', 'tap to see the plan'].filter(Boolean).join(' · ');
  return { kind: 'home', id: v.id, name: v.name, icon: '🏡', title: `Save the down payment for "${v.name}"`, price: v.price, need: v.down, saved: v.saved, left: v.left, pct: v.pct, ready: v.ready, readyText: 'Ready to buy', how, blocked: v.blocked };
}
/** 提 id 这辆车；have 是现在开的那辆（旧车按七折抵，和 buyCar 一个算法），没有车就是第一辆 */
function carRung(w: RungWallet, id: string, have: string | null): Rung {
  /* the money is the dealer's "total today" (carShop.ts): price − trade-in + HST + plates + first week of insurance, the same number buyCar takes */
  const c = CARS[id], m = cashCount(w, Math.ceil(carQuote(id, have)?.total ?? c.price)), n = shiftsLeft(m.left, w.job);
  const how = m.ready ? (have ? `Trade up at the ${SHOP}: your old car counts for 70%, cash only` : `Pick up your car at the ${SHOP}, cash only`)
    : have ? `Pay the difference, ${yuan(m.price)} with tax and plates (old car counts for 70%)` : [`${yuan(m.price)} with tax and plates, cash only`, n > 0 ? `about ${n} more shifts` : ''].filter(Boolean).join(' · ');
  return { kind: 'car', id, name: c.name, icon: '🚗', title: have ? `Trade up to a "${c.name}"` : `Pick up your first car, "${c.name}"`, ...m, readyText: 'Ready to pick up', how };
}
function loanRung(w: RungWallet, loan: number): Rung {
  const price = Math.ceil(loan), saved = Math.max(0, Math.floor(num(w.money))), left = Math.max(0, price - saved), ready = left <= 0, each = Math.round(num(w.loanPay));
  /* 「一次还清」的按钮在手机「找房」最上面那一行（Screens.tsx 的 House），不在「多村银行」里。五套都买了就没有「下一套」，那半句不说 */
  const more = BUYABLE.some((id) => !w.owns.includes(id));
  const how = ready ? 'In the phone\'s "Find a Home", tap "Pay off in full" on the top row' : `${each > 0 ? `${yuan(each)} is taken automatically every week. ` : ''}With enough cash you can pay it off in full in the phone's "Find a Home"${more ? '; the bank approves the next one only after this is paid off' : ''}`;
  return { kind: 'loan', id: '', name: '', icon: '🏦', title: 'Pay off the mortgage', price, need: price, saved, left, pct: Math.min(100, Math.floor((saved / price) * 100)), ready, readyText: 'Ready to pay off', how, blocked: '' };
}
function plotRung(w: RungWallet): Rung {
  const m = cashCount(w, PLOT_MIN);
  const how = m.ready ? `Zoom in on the city map and tap a small house with a "🏷️ Vacant" sign to buy it, from ${yuan(PLOT_MIN)}, paid in full` : `From ${yuan(PLOT_MIN)}, paid in full. Tap a listed house on the city map to see its price`;
  return { kind: 'plot', id: '', name: '', icon: '🏘️', title: 'Buy a home on the map', ...m, readyText: 'Ready to buy', how };
}

/** 眼下这一步是哪一档。从上往下，第一条中了就是它；全走完了返回 null（那时显示 LADDER_END） */
export function nextRung(w: RungWallet): Rung | null {
  const car = typeof w.car === 'string' && Object.hasOwn(CARS, w.car) ? w.car : null;
  /* 下一档车：没车就是最便宜的那档；已经是顶配就没有了 */
  const up = car ? stepAbove(car) : CAR_STEPS[0];
  const loan = num(w.loan);
  if (loan > 0) {
    /* 手上有房贷，银行不批下一套：这段时间先办车的事；下一档车的差价不比剩下的房贷少，就不如先把房贷还清 */
    if (!car) return carRung(w, CAR_STEPS[0], car);
    if (up && (carQuote(up, car)?.total ?? Infinity) < loan) return carRung(w, up, car);
    return loanRung(w, loan);
  }
  /* 没有房贷、还有房没买：就是原来的买房计划（玩家点过「盯这套」也照旧） */
  const v = goalView({ ...w, money: num(w.money), bank: num(w.bank), gjj: num(w.gjj) }); if (v) return homeRung(v, w.job);
  /* 五套买齐：车一档一档换到顶 → 一栋带院子的小楼 → 走完 */
  if (up) return carRung(w, up, car);
  return Array.isArray(w.plots) && w.plots.length > 0 ? null : plotRung(w);
}

/** 「·」后面那半句：还差多少 / 房贷还剩多少；数够了就写卡在哪，没卡住写「可以…了」 */
function tail(r: Rung): string {
  if (r.left <= 0) return r.blocked || r.readyText;
  return r.kind === 'loan' ? `${yuan(r.price)} left` : `${yuan(r.left)} to go`;
}
/** 左上角那条、回来卡上的粗体一行。小屏幕只显示这一行，所以要紧的数字都在里面 */
export const rungBold = (r: Rung): string => (r.ready ? `🎯 You have the money: ${r.title}` : `🎯 Next: ${r.title} · ${tail(r)}`);
/** 刚进账时闪 2.5 秒的那一行；got 是这一笔进了多少（r 要是进账之后的那一档）。这一行前面没有标题，所以房贷要自己说明是房贷 */
export const rungFlash = (r: Rung, got: number): string => `+${yuan(num(got))} · ${r.kind === 'loan' && r.left > 0 ? 'Mortgage: ' : ''}${tail(r)}`;
/** 顶栏目标条上的字：没够写百分比，够了写「可以…了」（房那一档和原来的目标条一字不差：钱在存款里时也写「可以买了」） */
export const rungChip = (r: Rung): string => (r.left > 0 ? r.pct + '%' : r.readyText);
/** 顶栏目标条的悬停说明。房那一档和原来一字不差 */
export const rungTip = (r: Rung): string => (r.kind === 'home' ? `Home Plan: ${r.name}, down payment ${yuan(r.need)}, ${r.left > 0 ? `${yuan(r.left)} to go` : 'down payment covered'}` : `Next: ${r.title}, ${tail(r)}`);

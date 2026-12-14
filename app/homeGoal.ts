// 买房计划：这个游戏的大目标——在多伦多挣到一套自己的房。
// 这里只做算术（盯着哪一套、首付多少、攒了多少、还差多少、到了哪个里程碑、照现在的工资还要上多少个班），
// 钱怎么挣、房怎么买都在 store.ts（上班 finishShift、买房 buyHome）。不编数字：进度只看你账上真的有多少钱。
import { DOWN_RATE, HOMES, JOBS, homePrice } from './data';

/** 能买的房，从便宜到贵（床位不卖；政府廉租房只租不卖） */
export const BUYABLE: string[] = Object.keys(HOMES).filter((id) => homePrice(id) > 0 && !HOMES[id].pub).sort((a, b) => homePrice(a) - homePrice(b));
/** 算进度要看的几样东西（store 的 State 里都有） */
export interface Wallet { money: number; bank: number; gjj: number; owns: string[]; loan: number; owed?: number; goal?: string | null }

/** 现在盯着哪一套：自己选过就用选的（已经买下的不算）；没选过就盯“还没买的里面最便宜的那套”。全买齐了返回 null */
export function goalHome(w: Wallet): string | null {
  if (w.goal && BUYABLE.includes(w.goal) && !w.owns.includes(w.goal)) return w.goal;
  return BUYABLE.find((id) => !w.owns.includes(id)) ?? null;
}
export interface GoalView {
  id: string; name: string; area: string; price: number; /** 首付（三成） */ down: number;
  /** 能拿来付首付的钱：现金 + 存款 + RRSP */ saved: number; /** 还差多少 */ left: number; /** 攒到百分之几（封顶 100） */ pct: number;
  /** 现在就能去签：首付够、没有别的房贷、不欠钱 */ ready: boolean; /** 钱够了却还不能买的原因（没有就是空的） */ blocked: string;
}
export function goalView(w: Wallet): GoalView | null {
  const id = goalHome(w); if (!id) return null;
  const h = HOMES[id], price = homePrice(id), down = Math.round(price * DOWN_RATE);
  const saved = Math.max(0, Math.floor((w.money || 0) + (w.bank || 0) + (w.gjj || 0))), left = Math.max(0, down - saved);
  const pct = down > 0 ? Math.min(100, Math.floor((saved / down) * 100)) : 0;
  /* buyHome 的规矩：首付先用RRSP，剩下的要现金（存款得先取出来）；有房贷没还清、有欠款，银行不批 */
  const blocked = left > 0 ? '' : w.loan > 0 ? 'The bank won\'t lend again until your current mortgage is paid off' : (w.owed || 0) > 0 ? 'You still owe money. Pay off your debt first' : (w.money || 0) + Math.floor(w.gjj || 0) < down ? 'The money is in your savings. Withdraw it at the bank first' : '';
  return { id, name: h.name, area: h.area, price, down, saved, left, pct, ready: left <= 0 && !blocked, blocked };
}

/** 里程碑：攒到首付的百分之几。每到一个，游戏里庆祝一下（只是一句话和一条短信，不发钱——发钱等于白送进度） */
export const MILESTONES = [10, 25, 50, 75, 100] as const;
/** 现在的进度跨过了哪个还没庆祝过的里程碑（取最高的那个）；没有就是 0 */
export function newMilestone(pct: number, hit: number): number {
  let best = 0; for (const m of MILESTONES) if (pct >= m && m > hit) best = m; return best;
}
/** 到了里程碑说的那句话 */
export function milestoneLine(m: number, name: string): string {
  return m >= 100 ? `🏡 The down payment for "${name}" is ready! Sign at "Find a Home" on your phone, and the place is yours`
    : m >= 75 ? `🏡 The down payment for "${name}" is three-quarters there. The end is in sight`
    : m >= 50 ? `🏡 The down payment for "${name}" is halfway there. When you first came to Toronto, you never thought you'd get this far`
    : m >= 25 ? `🏡 The down payment for "${name}" is a quarter of the way there. Steady now` : `🏡 You have 10% of the down payment for "${name}". Starting is the hardest part, and you've started`;
}
/** 家里人发来的那条短信（只在 25、50、100 发，免得吵） */
export function milestoneSms(m: number, name: string): string {
  return m >= 100 ? `You really saved the whole down payment?! "${name}", right? Mom looked it up on the map. Read the contract carefully when you sign. Don't rush.` : m >= 50 ? 'Your dad says you\'re saving for a home and you\'re halfway there. Don\'t just scrimp. Eat properly.' : m >= 25 ? 'I hear you\'re saving for a down payment? Take it slow. Your health comes first.' : '';
}

/** 一个班大概到手多少（4 小时，按基础工资算，不算加成、不算扣的CPP）。没工作是 0 */
export const shiftPay = (job: string | null | undefined): number => (job && JOBS[job] ? JOBS[job].wage * 4 : 0);
/** 照现在这份工，把差的钱挣出来还要上多少个班（不吃不喝的算法，所以只当个参考）。没工作、或者已经够了，返回 0 */
export function shiftsLeft(left: number, job: string | null | undefined): number { const p = shiftPay(job); return p > 0 && left > 0 ? Math.ceil(left / p) : 0; }

/** 挣得更快的路：先是“现在就能去、工资比手上这份高”的里面最高的那个，再是工资更高、眼下还够不着的两个（按工资从低到高，离得最近的先说）。
 *  can(id) = 这份工现在能不能去（store 的 canTake 说了算） */
export function betterJobs(job: string | null | undefined, can: (id: string) => boolean, n = 3): string[] {
  const now = job && JOBS[job] ? JOBS[job].wage : 0, up = Object.keys(JOBS).filter((id) => JOBS[id].wage > now).sort((a, b) => JOBS[a].wage - JOBS[b].wage);
  const open = up.filter(can).pop(), floor = open ? JOBS[open].wage : now;
  const locked = up.filter((id) => !can(id) && JOBS[id].wage > floor).slice(0, open ? n - 1 : n);
  return open ? [open, ...locked] : locked;
}

// 出身签上的字：抽签页的说明、签面、签面下面的落脚点、还要等多久、重开的确认。
// 全是纯函数和写死的句子，界面（OriginDraw.tsx、RestartRow.tsx）只管摆；每一句都有测试钉着（originCard.test.ts）。
//
// 两条不能破的规矩：
// 1. 只写“每次抽中的机会”，永远不写“全服前 2%”“一百个人里两个”这类话——我们只知道每次抽中的机会，不知道玩家里实际有多少人是这支签。
// 2. 句子里的数都从数据里取（比例、房租、起步的钱、多久出一支新签），不另写一份：数据改了，字跟着变，不会对不上。
import { FURN, HOMES, STARTS } from './data';
import { ORIGINS, ORIGIN_TOTAL, originOdds, originOf, startingCash, type Origin, type OriginId } from './origins';
import { REDRAW_MS } from '../server/originLot.mjs';
import { goalOf } from './originBeats';

/** 钱的写法：$4,380；欠着的写成 -$1,900；坏掉的数按 0 写，不让“NaN”露到屏幕上 */
const yuan = (n: number) => { const v = Math.round(n) || 0; return (v < 0 ? '-' : '') + '$' + Math.abs(v).toLocaleString('en-US'); };
/** 多久出一支新签，按小时说（现在是 24） */
const HOURS = Math.round(REDRAW_MS / 3600e3);
/** 放下一支签以后按它开局的那一种：白手起家 */
const PLAIN = ORIGINS.poor;
const pctOf = (o: Origin) => Math.round((o.weight / ORIGIN_TOTAL) * 100);

/** 抽签页和重开确认里写死的句子和按钮 */
export const LOT_TEXT = {
  /** 抽之前：标题、说明、比例下面的小字、规矩、按钮 */
  title: 'Before Toronto',
  intro: 'Draw a backstory to discover who’s in your corner and what you bring to the city.',
  oddsNote: 'Percentages show the chance of drawing each backstory. All amounts are in game CAD.',
  rules: `Each account can draw a new backstory when starting over after ${HOURS} hours. Draws are free. Paying, sharing or inviting friends never earns another draw. You can always choose “${PLAIN.name}” instead.`,
  draw: 'Reveal my backstory',
  /** 签面下面：自己选落脚点的签，三个选项上面的那一句 */
  pickHome: 'Choose your first place',
  /** 签面的两个按钮，和点了“放下”以后的确认 */
  take: 'Move in',
  down: `Set this backstory aside and start with "${PLAIN.name}"`,
  downAsk: `Once set aside, there's no going back for this draw's ${HOURS} hours: money and housing follow "${PLAIN.name}", and you learn ${Math.round((PLAIN.learn - 1) * 100)}% faster.`,
  downYes: 'Set aside',
  downNo: 'Think it over',
  /** 没连上服务器、在本机抽的签 */
  local: 'Not connected to the server, so this draw was made on this device. Other players can\'t see your origin badge.',
  /** 重开确认的两个按钮 */
  restartYes: 'Wipe and restart',
  restartNo: 'Think it over',
};

/** 抽之前给玩家看的比例，一行：从多到少，中间用间隔号隔开 */
export const oddsLine = (): string => originOdds().map((o) => `${o.icon} ${o.name} ${o.pct}%`).join(' · ');

/** 签面：标题、每次抽中的机会、带来什么、签上第一关（originBeats.ts）、家里安排的住处那一句（自己选落脚点的签是空的） */
export interface LotCard { id: OriginId; icon: string; name: string; title: string; odds: string; brings: string; gift: string; goal: string; home: string }

const CN = ['', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten'];
/** 家里先付了多久的房租：整周的说“头四周”，不是整周的说“头 10 天” */
const paidSpan = (days: number) => (days === 7 ? 'First week' : days % 7 === 0 && days / 7 < CN.length ? `First ${CN[days / 7]} weeks` : `First ${days} days`);
/** 家里安排的住处那一句。第一次交租比平常的一周晚，就是家里先付了一段 */
function homeLine(o: Origin): string {
  const h = o.home ? HOMES[o.home] : null; if (!h) return '';
  return `Your family arranged your housing: ${h.name} (${h.area}). ` + (o.rentDays > 7 ? `${paidSpan(o.rentDays)}: rent paid by your family. After that, ${yuan(h.rent)} a week.` : `Weekly rent ${yuan(h.rent)}. First payment is due in ${o.rentDays} days.`);
}

/** 这支签的签面；认不出的签（空的、坏掉的记录）回 null */
export function cardOf(id: string): LotCard | null {
  const o = originOf(id); if (!o) return null;
  return { id: o.id, icon: o.icon, name: o.name, title: o.name, odds: `Chance on each draw: ${pctOf(o)}%`, brings: o.tip, gift: FURN[o.gift].name, goal: goalOf(o.id), home: homeLine(o) };
}

/** 这支签在这个落脚点的起步现金，和 store.ts 的 createCharacter 是同一个算法。认不出的签按白手起家算，认不出的落脚点按帕克代尔算 */
export function startCashOf(id: string, start: string): number {
  const origin = originOf(id) || PLAIN;
  const place = Object.prototype.hasOwnProperty.call(STARTS, start) ? STARTS[start] : STARTS.baishizhou;
  return startingCash(origin, place.cash);
}

/** The draw happens before the player picks housing, so show the possible cash range. */
export function startingFundsLabel(origin: Origin): string {
  const amounts = Object.values(STARTS).map(place => startingCash(origin, place.cash));
  const min = Math.min(...amounts), max = Math.max(...amounts);
  const cash = min === max ? yuan(min) : `${yuan(min)}–${yuan(max)}`;
  const loan = origin.debt ? ` · Loan owed ${yuan(origin.debt.amt)}` : '';
  return `Starting cash ${cash}${loan}`;
}

/** 签面下面的一个落脚点选项 */
export interface StartChoice { id: string; cash: number; title: string; sub: string }
/** 签面下面的落脚点：自己选住处的签回三个选项，写法和原来建角色那一页一样，现金是这支签下的真数；家里安排住处的签和认不出的签回空的 */
export function startChoices(id: string): StartChoice[] {
  const o = originOf(id); if (!o || o.home) return [];
  return Object.entries(STARTS).map(([k, s]) => { const h = HOMES[s.home], cash = startCashOf(o.id, k); return { id: k, cash, title: `${h.name} · Weekly rent ${yuan(h.rent)}`, sub: `${h.area} · Starting cash ${yuan(cash)} · ${h.desc}` }; });
}

/** 下一支新签还要等多久（next、now 都是毫秒）。不到一小时按分钟说，其余按小时说，都往上取整：宁可让人多等一会儿，也不说一个到了点还抽不了的数。已经到点了回空的 */
export function waitText(next: number, now: number): string {
  const ms = next - now; if (!(ms > 0)) return '';
  const mins = Math.ceil(ms / 60000);
  return `Next new draw in ${mins < 60 ? mins + ' min' : Math.ceil(mins / 60) + ' h'}.`;
}

/** 签面上方的那句交代：这支签放下过，或者不是这一次新抽的。刚抽出来的签不用交代，回空的 */
export function lotNote(v: { id: string; next: number; down?: boolean; fresh?: boolean }, now: number): string {
  const o = originOf(v.id); if (!o) return '';
  const wait = waitText(v.next, now);
  if (v.down && o.id !== PLAIN.id) return `You set this draw (${o.name}) aside, so your backstory is "${PLAIN.name}". ${wait}`.trimEnd();
  if (v.fresh) return '';
  return ((wait ? `You already drew in the last ${HOURS} hours` : 'This account has already drawn') + `, so your backstory is still "${o.name}". ${wait}`).trimEnd(); /* 等的时间已经过了却没出新签，是账号在云端还有存档：这时不能再说“24 小时内” */
}

/**
 * 重开第二下的确认。day 是屏幕上显示的第几天（dayOf(mins) + 1），worth 是身家，lot 是本机记的那支签（没有就传 null）。
 * 签还在 24 小时里：说清楚重开拿到的还是哪一支（放下过的还是按白手起家）；满了 24 小时或者没抽过：会抽一支新的。时钟倒退按没满算，和服务器的规则一样。
 * 本机抽的签（by 是 'local'）不能打包票：服务器上没有它的记录，重开时连上了服务器，拿到的是服务器抽的那支。服务器重启之前所有的签都是本机抽的，所以这一句用得上。
 */
export function restartText(day: number, worth: number, lot: { id: string; at: number; down?: boolean; by?: string } | null | undefined, now: number): string {
  const head = `Restart for sure? This wipes this life (Day ${Math.max(1, Math.round(day) || 1)}, net worth ${yuan(worth)}): money, home, car and job all start over. Friends and chat history stay. `;
  const o = lot ? originOf(lot.id) : null;
  if (!lot || !o || !Number.isFinite(lot.at) || (Number.isFinite(now) && now - lot.at >= REDRAW_MS)) return head + 'After a restart you\'ll get a new origin draw.';
  const down = !!lot.down && o.id !== PLAIN.id;
  if (lot.by === 'local') return head + `Only one origin draw every ${HOURS} hours. This draw (${o.name}) was made on this device${down ? ', and you set it aside once' : ''}. If you're connected to the server when you restart, the server's draw counts instead.`;
  if (down) return head + `Only one origin draw every ${HOURS} hours. You set this draw (${o.name}) aside, so your backstory after restarting will still be "${PLAIN.name}".`;
  return head + `Only one origin draw every ${HOURS} hours. Restarting now still gives you "${o.name}".`;
}

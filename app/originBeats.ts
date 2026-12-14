// 签上第一关（2026-11-27，规格 spec-start 3.1「头几个小时的第一幕」和 S10）。
// 每支出身签在头几个游戏日里多一条短信（家里人、老乡、辅导员或者银行），再给一个小目标。一个游戏日约是现实 12 分钟，所以这些大多落在头三个小时里。
// 过了关：个人页「我是谁」那一行的出身后面多「立住了」，弹一条提示，家里回一条短信。没过：什么都不说，那行目标到期后自己消失。
//
// 几条不能破的规矩：
// - 不发钱、不扣钱、不加经验：这里只回短信、提示和存档里的一个数 ob，别的一样都不碰。
// - 没有倒计时、没有惩罚。只在规定的那几天看；一次跳过很多天（开发工具、测试）时不会补判成过境，过了期限就算到期。
// - 句子里的数（房租日、要守住的身家、债的天数）都从 origins.ts、data.ts 里取，数据改了，字跟着变。
// 纯的：不引 store.ts（store.ts 换日时调这里，引回去就绕圈了），只读传进来的存档；要改的东西由 runOriginBeat 交给 store.ts 自己的 set、addSms、toast。
// 天数按代码里从 0 起的算法（屏幕上显示的「第几天」要加一）。
import { HOMES, JOBS } from './data';
import { headStart, receivedGrant } from './headStart';
import { ORIGINS, originOf, type OriginId } from './origins';

/** 存档里 ob 的三个位：第二条短信发过了、过境了、到期没过 */
export const OB_SMS = 1, OB_PASS = 2, OB_GONE = 4;

/** 这里要读的那几样，store.ts 的 State 全都有。写成结构类型，就不用引 store.ts */
export interface BeatState { created: boolean; origin: string; familyGrant?: number | null; ob: number; owed: number; job: string | null; debt: { amt: number; due: number } | null; mins: number }

/** 一支签的第一幕 */
export interface Beat {
  /** 第二条短信在第几天发 */ smsDay: number;
  /** 第二条短信：谁发、说什么。这一天不该发（比如债已经还了）就回 null */ sms: (s: BeatState, day: number) => [string, string] | null;
  /** 签上第一关那句目标（不带「签上第一关：」） */ goal: (grant: number) => string;
  /** 从第几天看到第几天（两头都算） */ from: number; to: number;
  /** 过境的条件；worth 是那一刻的身家 */ ok: (s: BeatState, worth: number) => boolean;
  /** 过境时家里回的话：谁、说什么 */ reply: [string, string];
}

const yuan = (n: number) => '$' + Math.round(n).toLocaleString('en-US');
const O = ORIGINS;
/** 白手起家、家里有点底：第一次交租那天的第二天看（交租在换日以后才扣，所以要隔一天才看得到交没交上） */
const AFTER_RENT = (id: 'poor' | 'rich') => O[id].rentDays + 1;
const lakeRent = O.wealthy.home ? HOMES[O.wealthy.home]?.rent ?? 0 : 0;
/** 背债出国：几天后自动扣款 */
const DEBT_DAYS = O.debt.debt?.days ?? 14;
/** 应届毕业生：半个月内 */
const GRAD_DAYS = 15;

/** 五支签的第一幕。原话照规格 3.1 那张表 */
export const BEATS: Record<OriginId, Beat> = {
  poor: {
    smsDay: 1, sms: () => ['Mina', 'Settled in? The café near your place has a help-wanted sign in the window.'],
    goal: () => 'Get through your first rent day without owing the landlord a cent', from: AFTER_RENT('poor'), to: AFTER_RENT('poor'),
    ok: (s) => s.owed === 0, reply: ['Mina', 'First rent paid! Next coffee is on me.'],
  },
  grad: {
    smsDay: 1, sms: () => ['Co-op advisor', 'The campus job board is still open to grads. Put your placement supervisor down as a reference.'],
    goal: () => 'Within two weeks, land a job that requires a college diploma', from: 0, to: GRAD_DAYS,
    ok: (s) => !!s.job && (JOBS[s.job]?.edu ?? 0) >= 1, reply: ['Mom', 'You landed it! Call after your first day and tell me about the team.'],
  },
  debt: {
    /* 债还在才发，钱数和还剩几天都取存档里的：玩家提前还过、又借了一笔的话，说的就是手上这一笔 */
    smsDay: DEBT_DAYS - 7, sms: (s, day) => (s.debt && s.debt.amt > 0 && s.debt.due > day ? ['Bay Street Bank', `[Bay Street Bank] Your small loan of $${Math.round(s.debt.amt)}.00 will be withdrawn automatically in ${s.debt.due - day} days. Please keep enough in your account.`] : null),
    goal: () => 'Pay it off yourself before the withdrawal date', from: 0, to: DEBT_DAYS,
    /* 换日时先看这一关、再自动扣款（store.ts 里的顺序），所以这里看到债没了，就是玩家自己还的 */
    ok: (s) => s.debt === null, reply: ['Dad', 'I hear you paid that money back yourself. Well done.'],
  },
  rich: {
    smsDay: O.rich.rentDays - 1, sms: () => ['Cousin Jo', 'The Spadina rent is due tomorrow. I left the details on the fridge.'],
    goal: grant => `Pay the rent on your first rent day and keep your net worth at or above ${yuan(grant)}`, from: AFTER_RENT('rich'), to: AFTER_RENT('rich'),
    ok: (s, worth) => s.owed === 0 && worth >= receivedGrant(s), reply: ['Cousin Jo', 'Sounds like you have the sublet sorted. How is the plant doing?'],
  },
  wealthy: {
    smsDay: O.wealthy.rentDays - 7, sms: () => ['Aunt Rae', 'One week left on the prepaid rent. Check your budget before the next payment.'],
    goal: grant => `When the four rent-free weeks end, be worth one week's rent more than when you arrived (at least ${yuan(grant + lakeRent)})`, from: O.wealthy.rentDays, to: O.wealthy.rentDays,
    ok: (s, worth) => worth >= receivedGrant(s) + lakeRent, reply: ['Aunt Rae', 'A whole month already! Pick a record for me next time I visit.'],
  },
};

/** 过境时弹的那一条提示 */
export const BEAT_TOAST = 'First test of your draw passed: on your feet';
/** 过了关以后，出身后面那三个字 */
export const BEAT_DONE = 'On your feet';

/** 存档里的 ob：坏掉的数（负数、小数、不是数）当成 0 */
const obOf = (s: BeatState) => (Number.isInteger(s.ob) && s.ob >= 0 ? s.ob & 7 : 0);
/** 这个存档对应的第一幕；没建角色、出身认不出来（老存档）就没有 */
const beatOf = (s: BeatState): Beat | null => { if (!s.created) return null; const o = originOf(s.origin); return o ? BEATS[o.id] : null; };

/** 签面上那一行：「签上第一关：……」；认不出的签回空的 */
export const goalOf = (id: string): string => { const o = originOf(id); return o ? `First milestone · ${BEATS[o.id].goal(headStart(id))}` : ''; };

/** 这一天要做的事：发哪几条短信、弹什么提示、ob 改成多少 */
export interface BeatOut { ob: number; sms: [string, string][]; toast: string }

/**
 * 换日时看一次（store.ts 的 rollDay，在自动扣小额贷之前）。day 是新的这一天（从 0 起），worth 是这一刻的身家。
 * 没什么要做的回 null。同一天看两次不会重复：发过的、判过的都记在 ob 里。
 */
export function originBeat(s: BeatState, day: number, worth: number): BeatOut | null {
  const b = beatOf(s); if (!b || !Number.isInteger(day) || day < 0) return null;
  const was = obOf(s); let ob = was; const sms: [string, string][] = []; let toast = '';
  if (day === b.smsDay && !(ob & OB_SMS)) { const m = b.sms(s, day); if (m) { sms.push(m); ob |= OB_SMS; } }
  if (!(ob & (OB_PASS | OB_GONE))) {
    if (day >= b.from && day <= b.to && b.ok(s, Number.isFinite(worth) ? worth : 0)) { ob |= OB_PASS; sms.push(b.reply); toast = BEAT_TOAST; }
    else if (day >= b.to) ob |= OB_GONE; /* 最后一天没过，或者一下跳过了最后一天：到期，什么都不说 */
  }
  return ob === was && !sms.length ? null : { ob, sms, toast };
}

/**
 * 个人页「我是谁」那一行出身后面接的话：还没到期的目标是「签上第一关：……」，过了关是「立住了」，到期没过、没建角色、认不出的出身是空的。
 * 到期以后、下一次换日以前（ob 还没记上到期）也已经是空的：看的是存档里的钟。
 */
export function goalLine(s: BeatState): string {
  const b = beatOf(s); if (!b) return '';
  const ob = obOf(s); if (ob & OB_PASS) return BEAT_DONE;
  if (ob & OB_GONE || Math.floor(s.mins / 1440) > b.to) return '';
  return `First milestone · ${b.goal(receivedGrant(s))}`;
}
/** 直接接在「🧳 白手起家」后面、句号前面的那一段：「，立住了」「。签上第一关：……」或者空的 */
export function goalTail(s: BeatState): string {
  const g = goalLine(s); return !g ? '' : g === BEAT_DONE ? ', ' + g.toLowerCase() : '. ' + g;
}

/** store.ts 交进来的三个改存档的办法；later 是把提示往后放的办法（测试里传一个马上执行的） */
export interface BeatIO { set: (p: { ob: number }) => void; addSms: (from: string, text: string) => void; toast: (t: string) => void; later?: (f: () => void) => void }
/* 提示只有一格，后来的盖掉先来的。同一次换日里后面还有事件、自动扣款、交房租的提示（家里有矿那一关就落在交房租那天），
   所以过境的提示等这一轮结算全部做完再弹，不然玩家几乎看不到。短信和 ob 是马上写的，不受影响 */
const nextTick = (f: () => void) => { if (typeof queueMicrotask === 'function') queueMicrotask(f); else void Promise.resolve().then(f); };

/** store.ts 换日时调的那一句：看一次，把结果写回存档。只写 ob、加短信、弹提示，不碰钱 */
export function runOriginBeat(s: BeatState, day: number, worth: number, io: BeatIO): void {
  const b = originBeat(s, day, worth); if (!b) return;
  io.set({ ob: b.ob });
  for (const [from, text] of b.sms) io.addSms(from, text);
  if (b.toast) (io.later ?? nextTick)(() => io.toast(b.toast));
}

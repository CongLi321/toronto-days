// 账号页、「找回角色」卡片、提醒短信要用的纯规则（规格 accounts T5）。不碰浏览器、什么都不引，所以能在 Node 里直接测。
// 以后的 acct.ts 只管副作用（发消息、读写 localStorage、刷新页面），能算的都在这里：它要引 net.ts，而 net.ts 在 Node 里引不引得进来没人试过。
// 邮箱的整理和 server/acctcore.mjs 的 normEmail 一模一样（测试拿同一张样本表核两边），改一边就要改另一边。

/** 服务器上的发信器是什么状态：没开通、开发模式（信写在服务器的文件里）、真的发信 */
export type MailMode = 'off' | 'dev' | 'on';

/** 一个邮箱地址最长几个字符（整理以后） */
export const EMAIL_MAX = 254;
/* 地址的形状：本地部分只收常见的几种字符，域名是用点分开的至少两段。只收 ASCII，带空格、回车、两个 @ 的都过不了 */
const EMAIL_RE = /^[a-z0-9._%+-]{1,64}@[a-z0-9-]+(?:\.[a-z0-9-]+)+$/;

/** 把玩家输入的邮箱整理成服务器认的写法（去首尾空白 → 全角换半角 → 小写 → 看长度和形状）；不合格是空字符串 */
export function cleanEmail(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  const t = raw.trim();
  /* 太长的先不做 NFKC：反正超过 254 个字符 */
  if (t.length > 1024) return '';
  const e = t.normalize('NFKC').toLowerCase();
  return e.length <= EMAIL_MAX && EMAIL_RE.test(e) ? e : '';
}

/** 像不像一个邮箱地址：客户端先拦一道，省一次来回（服务器还会再查一遍） */
export const looksLikeEmail = (raw: unknown): boolean => cleanEmail(raw) !== '';

/** 整理好的 6 位验证码（全角数字、首尾空白整理掉）；不像验证码是空字符串 */
export function cleanCode(raw: unknown): string {
  if (typeof raw !== 'string' || raw.length > 64) return '';
  const c = raw.normalize('NFKC').trim();
  return /^[0-9]{6}$/.test(c) ? c : '';
}

/** 「重发」按钮还要等几秒：sentAt 是收到「发出去了」的时刻（毫秒），wait 是服务器说的间隔（秒）。到 0 就能点，不会是负数 */
export function resendLeft(sentAt: number, wait: number, now: number): number {
  if (!Number.isFinite(sentAt) || !Number.isFinite(wait) || !Number.isFinite(now)) return 0;
  return Math.max(0, Math.ceil((sentAt + wait * 1000 - now) / 1000));
}

/**
 * 来多伦多第几天（第一天是 1）：游戏里的分钟数换成天数，和「来多伦多第 N 天」那几处说法一致。
 * 名字故意不叫 dayOf：store.ts 已经有一个从 0 数起的 dayOf，同名不同义，两个都引的文件会用错。
 */
export const lifeDay = (mins: number): number => (Number.isFinite(mins) && mins > 0 ? Math.floor(mins / 1440) + 1 : 1);

/** 提醒短信的发件人 */
export const NUDGE_FROM = 'System message';
/**
 * 提醒短信的原话（施工总表裁定 17：云端其实每 45 秒存一次，丢的是这台设备上的钥匙，所以不能说「人生只存在这台设备上」）。
 * day 写实际的天数：邮箱可能是玩家第 5 天才开通的，那时再写「第 2 天」就不对了。
 */
export const nudgeText = (day: number): string => `Day ${Math.max(1, Math.floor(Number.isFinite(day) ? day : 1))} in Toronto. The key to this life lives only on this device, and clearing your browser loses it for good. Link an email and you can get it back after a new phone or a cleared cache: Phone → Settings → Account. You can keep playing without one.`;

/**
 * 该不该发那条只发一次的提醒：建了角色、来多伦多第 2 天起、服务器的邮箱开通了（开发模式也算）、没绑、这台设备没提醒过。
 * 服务器没说邮箱开没开（老服务器），当成没开：提醒玩家去绑一个绑不了的邮箱就是添乱。
 */
export function shouldNudge(o: { created: boolean; day: number; mail: unknown; mask: unknown; nudged: boolean }): boolean {
  return !!o && o.created === true && Number.isFinite(o.day) && o.day >= 2 && (o.mail === 'on' || o.mail === 'dev') && !o.mask && !o.nudged;
}

/** 换账号前存下的那个身份（localStorage 的 szlife3d_prev）：换回去要用的钥匙，和给玩家看的名字、天数 */
export type Prev = { id: string; secret: string; name: string; day: number; t: number };
/** 换账号以后，原来那段人生留多少天可以换回来 */
export const PREV_DAYS = 30;
const DAY_MS = 24 * 3600e3;

/** 读出存下的身份（JSON 字符串或者已经解析好的对象都行）；残缺的、坏的一律是 null */
export function prevOf(raw: unknown): Prev | null {
  let o: unknown = raw;
  if (typeof raw === 'string') { try { o = JSON.parse(raw); } catch { return null; } }
  if (!o || typeof o !== 'object' || Array.isArray(o)) return null;
  const p = o as Record<string, unknown>;
  /* 钥匙的长度和迁移码那一处（net.ts 的 redeemTransferCode）、服务器建号时的要求一样 */
  if (typeof p.id !== 'string' || !p.id || p.id.length > 64) return null;
  if (typeof p.secret !== 'string' || p.secret.length < 16 || p.secret.length > 128) return null;
  if (typeof p.t !== 'number' || !Number.isFinite(p.t) || p.t <= 0) return null;
  const name = typeof p.name === 'string' ? p.name.slice(0, 24) : '';
  const day = typeof p.day === 'number' && Number.isFinite(p.day) && p.day > 0 ? Math.floor(p.day) : 0;
  return { id: p.id, secret: p.secret, name, day, t: p.t };
}

/** 原来那段人生还能不能换回去：内容齐全、存下来没超过 30 天（时间在将来一天以上的当成坏数据） */
export function prevUsable(prev: unknown, now: number): boolean {
  const p = prevOf(prev);
  if (!p || !Number.isFinite(now)) return false;
  return p.t <= now + DAY_MS && now - p.t <= PREV_DAYS * DAY_MS;
}

/** 走到哪一步：idle 还没开始（或者绑好了、或者退回来了）、sent 验证码发出去了、found 邮箱里是另一个角色、in 换成邮箱里的角色了（马上刷新） */
export type AcctStep = 'idle' | 'sent' | 'found' | 'in';
/** 服务器回的错：why 是原因的代号，msg 是服务器给的原话（原样显示），wait 是要等几秒，left 是还能试几次 */
export type AcctErr = { why: string; msg: string; wait?: number; left?: number };
/** 验码时发现邮箱里是另一个角色：票据（换进去要用）、打了码的地址、那边的名字、第几天（0 是还没建角色） */
export type Found = { provider?: 'clerk'; ticket: string; mask: string; name: string; day: number };
/** 账号页的状态 */
export type AcctState = {
  /** 服务器的发信器开没开 */ mail: MailMode;
  /** 这个账号绑的邮箱（打了码）；没绑是空的 */ mask: string;
  /** 现在几台设备登录着 */ devices: number;
  clerkLinked?: boolean;
  step: AcctStep;
  /** 验证码发到了哪（打了码） */ to: string;
  /** 什么时候收到「发出去了」（毫秒），重发的倒计时从这里算 */ sentAt: number;
  /** 重发要隔几秒、验证码几秒内有效 */ wait: number; ttl: number;
  /** 开发模式：信没有真的发出去 */ dev: boolean;
  found: Found | null;
  err: AcctErr | null;
  /** 这一回刚绑好（显示「绑好了」那句） */ done: boolean;
  /** 换进去的那个账号的号 */ inId: string;
  /** 这台设备被退出了（账号在别处换了钥匙） */ kicked: boolean;
};
/** 一开始的样子：没连上服务器之前当成没开通 */
export const ACCT0: AcctState = { mail: 'off', mask: '', devices: 0, step: 'idle', to: '', sentAt: 0, wait: 60, ttl: 600, dev: false, found: null, err: null, done: false, inId: '', kicked: false };

/* 服务器发来的东西一律当成不可信的：字符串截长度，数字要是有限的非负数 */
const str = (v: unknown, max: number) => (typeof v === 'string' ? v.slice(0, max) : '');
const nat = (v: unknown, dflt: number) => (typeof v === 'number' && Number.isFinite(v) && v >= 0 ? Math.floor(v) : dflt);
const mailOf = (v: unknown): MailMode => (v === 'on' || v === 'dev' ? v : 'off');
/** 服务器没给话时的兜底（正常情况下每一条错都带着服务器的原话） */
const ERR_FALLBACK = 'Something went wrong. Try again in a bit';

/**
 * 收到一条消息以后账号页变成什么样（纯函数，不改传进来的状态；不认得的消息原样返回同一个对象）。
 * 认的消息：{ t: 'welcome', acct }（登录时服务器带的账号情况）、acct.sent、acct.ok、acct.found、acct.in、acct.err，
 * 以及客户端自己发的两条：{ t: 'kicked' }（这台设备被退出了）、{ t: 'acct.back' }（点了「先不换」或者想换个邮箱，回到开头）。
 * now 是收到消息的时刻（毫秒），只用来记「什么时候发出去的」。
 */
export function reduceAcct(state: AcctState | null | undefined, msg: unknown, now: number = Date.now()): AcctState {
  const s = state ?? ACCT0;
  if (!msg || typeof msg !== 'object') return s;
  const m = msg as Record<string, unknown>;
  switch (m.t) {
    case 'welcome': {
      /* 老服务器不带 acct：当成没开通 */
      const a = m.acct && typeof m.acct === 'object' ? (m.acct as Record<string, unknown>) : {};
      return { ...s, mail: mailOf(a.mail), mask: str(a.mask, 254), devices: nat(a.devices, 0), clerkLinked: a.clerkLinked === true, kicked: false };
    }
    case 'acct.clerk.ok':
      return { ...s, clerkLinked: true, step: 'idle', found: null, err: null };
    case 'acct.sent':
      return { ...s, step: 'sent', to: str(m.mask, 254), sentAt: Number.isFinite(now) ? now : 0, wait: nat(m.wait, 60), ttl: nat(m.ttl, 600), dev: m.dev === true, err: null, found: null, done: false };
    case 'acct.ok': {
      const mask = str(m.mask, 254) || s.to;
      return { ...s, mask, step: 'idle', to: '', err: null, found: null, done: true };
    }
    case 'acct.found': {
      const ticket = str(m.ticket, 200);
      if (!ticket) return { ...s, err: { why: 'bad', msg: ERR_FALLBACK } };
      return { ...s, step: 'found', found: { ticket, ...(m.provider === 'clerk' ? { provider: 'clerk' as const } : {}), mask: str(m.mask, 254), name: str(m.name, 24), day: nat(m.day, 0) }, err: null };
    }
    case 'acct.in':
      return { ...s, step: 'in', inId: str(m.id, 64), found: null, err: null };
    case 'acct.err': {
      const why = str(m.why, 20) || 'bad', msg = str(m.msg, 200) || ERR_FALLBACK;
      const err: AcctErr = { why, msg };
      if (typeof m.wait === 'number' && Number.isFinite(m.wait) && m.wait >= 0) err.wait = Math.ceil(m.wait);
      if (typeof m.left === 'number' && Number.isFinite(m.left) && m.left >= 0) err.left = Math.floor(m.left);
      /* 票据过期了、邮箱里没有角色：回到开头重新输邮箱；别的错留在原来那一步（还能改了再试、或者重发） */
      if (why === 'ticket' || why === 'none') return { ...s, step: 'idle', to: '', found: null, err };
      return { ...s, err };
    }
    case 'kicked':
      return { ...s, kicked: true };
    case 'acct.back':
      return { ...s, step: 'idle', to: '', found: null, err: null, done: false };
    default:
      return s;
  }
}

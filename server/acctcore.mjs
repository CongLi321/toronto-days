// 邮箱账号的纯逻辑：整理邮箱地址、打码、验证码、次数表、登录票据、一个账号的几把钥匙。
// 这里不碰文件、不发消息、不认识 ws，只引 node:crypto，所以每一样都能用假的时钟单独测（app/acctcore.test.ts）。
// 账号服务（server/accounts.mjs）按这里的函数拼出「要验证码 → 验码 → 绑定或找回」的流程；数字照规格 accounts 3.5。
// app/ 下除了测试，谁都不能引这个文件：它用了 node: 模块，被 net.ts 引到的服务器文件会打进浏览器的包。
import { createHash, randomBytes, randomInt, timingSafeEqual } from 'node:crypto';

/** 一个邮箱地址最长几个字符（整理以后） */
export const EMAIL_MAX = 254;
/** 验证码多久过期：10 分钟 */
export const CODE_TTL = 10 * 60e3;
/** 一个验证码能错几次，错满就作废 */
export const CODE_TRIES = 5;
/** 内存里最多同时记几个验证码 */
export const CODE_CAP = 5000;
/** 次数表最多记几个键 */
export const LIMIT_CAP = 20000;
/** 次数表里的一条记录留多久：最长的窗口是「一天」 */
export const LIMIT_KEEP = 24 * 3600e3;
/** 登录票据多久过期：5 分钟 */
export const TICKET_TTL = 5 * 60e3;
/** 一个账号除了最初那把钥匙，邮箱登录最多再加几把 */
export const KEYS_MAX = 5;

/* 地址的形状：本地部分只收常见的几种字符，域名是用点分开的至少两段。只收 ASCII，带空格、回车、两个 @ 的都过不了 */
const EMAIL_RE = /^[a-z0-9._%+-]{1,64}@[a-z0-9-]+(?:\.[a-z0-9-]+)+$/;
/* 一个键上最多留几条记录：真正的上限都是个位数、十几，留多了只是占内存 */
const PER_KEY = 200;

/**
 * 把玩家输入的邮箱整理成一个固定的写法：去掉首尾空白 → NFKC（全角换半角）→ 小写 → 不超过 254 个字符 → 形状对。
 * 不合格的返回空字符串。a.b@gmail.com 和 ab@gmail.com 当成两个地址：各家邮箱的规矩不一样，不替玩家合并。
 * app/acctRules.ts 的 cleanEmail 和这里一模一样（测试拿同一张样本表核两边），改一边就要改另一边。
 * @param {unknown} raw 玩家输入的东西（别人发来的消息，什么样都有）
 * @returns {string}
 */
export function normEmail(raw) {
  if (typeof raw !== 'string') return '';
  const t = raw.trim();
  /* 太长的先不做 NFKC：反正超过 254 个字符，省得替垃圾消息白算 */
  if (t.length > 1024) return '';
  const e = t.normalize('NFKC').toLowerCase();
  return e.length <= EMAIL_MAX && EMAIL_RE.test(e) ? e : '';
}

/**
 * 打了码的地址：本地部分只留第一个字符，如 qwerty@qq.com → q***@qq.com。界面和服务器窗口里只出现这个写法。
 * @param {unknown} email
 * @returns {string} 地址不合格时是空字符串
 */
export function maskEmail(email) {
  const e = normEmail(email);
  return e ? e[0] + '***' + e.slice(e.indexOf('@')) : '';
}

/**
 * 是不是 6 位数字的验证码（全角数字、首尾空白先整理掉）。格式都不对的不算「错了一次」：不然乱发的消息会把真验证码耗光。
 * @param {unknown} code
 * @returns {string} 整理好的 6 位数字；不像验证码时是空字符串
 */
export function cleanCode(code) {
  if (typeof code !== 'string' || code.length > 64) return '';
  const c = code.normalize('NFKC').trim();
  return /^[0-9]{6}$/.test(c) ? c : '';
}

/* 存的是指纹不是验证码本身：内存被看到了也拿不到能用的码 */
const codeHash = (email, code) => createHash('sha256').update(email + '|' + code).digest();

/**
 * 验证码表。一个邮箱同时只有一个有效的验证码，新的顶掉旧的；只认当初要验证码的那个账号。
 * @param {{ now?: () => number, cap?: number }} [o] now 是时钟（测试用假的），cap 是最多记几个
 */
export function createCodes({ now = Date.now, cap = CODE_CAP } = {}) {
  /** @type {Map<string, { h: Buffer, uid: string, at: number, tries: number }>} 邮箱 → 这个邮箱现在的验证码 */
  const map = new Map();
  /* 满了先扔过期的，再从最早发的扔起：Map 按放进去的先后排，重发时先删再放，所以最前面的就是最早的 */
  const room = () => {
    if (map.size < cap) return;
    const t = now();
    for (const [k, v] of map) if (t - v.at >= CODE_TTL) map.delete(k);
    while (map.size >= cap && map.size) { const first = map.keys().next().value; if (first === undefined) break; map.delete(first); }
  };
  return {
    /**
     * 给这个邮箱发一个新验证码（旧的作废），返回 6 位数字。发信失败时调用方要 drop 掉它。
     * @param {string} email 整理好的地址
     * @param {string} uid 要验证码的那个账号
     * @returns {string}
     */
    issue(email, uid) {
      const e = String(email), code = String(randomInt(0, 1000000)).padStart(6, '0');
      map.delete(e); room();
      map.set(e, { h: codeHash(e, code), uid: String(uid), at: now(), tries: 0 });
      return code;
    },
    /**
     * 核对验证码。对了就作废（只能用一次）；错一次少一次机会，错满 5 次作废；过了 10 分钟作废。
     * 别的账号拿来核，一律当没有：不告诉它对不对，也不占主人的次数。
     * @param {string} email 整理好的地址
     * @param {unknown} code 玩家输入的验证码
     * @param {string} uid 来核对的账号
     * @returns {{ ok: true } | { ok: false, why: 'none' | 'expired' | 'wrong' | 'format', left: number }}
     */
    check(email, code, uid) {
      const e = String(email), v = map.get(e);
      if (!v || v.uid !== String(uid)) return { ok: false, why: 'none', left: 0 };
      if (now() - v.at >= CODE_TTL) { map.delete(e); return { ok: false, why: 'expired', left: 0 }; }
      const c = cleanCode(code);
      if (!c) return { ok: false, why: 'format', left: CODE_TRIES - v.tries };
      if (timingSafeEqual(v.h, codeHash(e, c))) { map.delete(e); return { ok: true }; }
      v.tries++;
      const left = Math.max(0, CODE_TRIES - v.tries);
      if (!left) map.delete(e);
      return { ok: false, why: 'wrong', left };
    },
    /**
     * 作废这个邮箱的验证码（发信失败、绑定成功以后）
     * @param {string} email
     */
    drop(email) { map.delete(String(email)); },
    /** 现在记着几个验证码（测试看上限用） */
    get size() { return map.size; },
  };
}

/**
 * 次数表：某个键（邮箱、账号、网络）在一段时间里发生过几次、离上一次多久。
 * 用法是「先看够不够，真的发成功了再记」：count 和 waitMs 只看不记，add 才记一次。
 * @param {{ now?: () => number, cap?: number, keep?: number }} [o] cap 是最多记几个键；keep 是一条记录留多久（默认一天）
 */
export function createLimiter({ now = Date.now, cap = LIMIT_CAP, keep = LIMIT_KEEP } = {}) {
  /** @type {Map<string, number[]>} 键 → 发生过的时刻，从早到晚 */
  const map = new Map();
  /* 满了先扔整条都过期的键，再从最久没记过的键扔起（记一次就挪到最后） */
  const room = () => {
    if (map.size < cap) return;
    const old = now() - keep;
    for (const [k, a] of map) if (!a.length || a[a.length - 1] <= old) map.delete(k);
    while (map.size >= cap && map.size) { const first = map.keys().next().value; if (first === undefined) break; map.delete(first); }
  };
  return {
    /**
     * 最近 windowMs 毫秒里记过几次（正好 windowMs 以前的那次不算，所以「一小时 5 封」到点就能再发）
     * @param {string} key
     * @param {number} windowMs
     * @returns {number}
     */
    count(key, windowMs) {
      const a = map.get(String(key)); if (!a) return 0;
      const from = now() - windowMs; let n = 0;
      for (let i = a.length - 1; i >= 0 && a[i] > from; i--) n++;
      return n;
    },
    /**
     * 记一次（现在）
     * @param {string} key
     */
    add(key) {
      const k = String(key), t = now();
      let a = map.get(k);
      if (a) map.delete(k); else { a = []; room(); }
      const old = t - keep;
      while (a.length && a[0] <= old) a.shift();
      a.push(t);
      if (a.length > PER_KEY) a.splice(0, a.length - PER_KEY);
      map.set(k, a);
    },
    /**
     * 离上一次还要等多少毫秒才满 gapMs（没记过、已经满了都是 0）
     * @param {string} key
     * @param {number} gapMs
     * @returns {number}
     */
    waitMs(key, gapMs) {
      const a = map.get(String(key));
      return a && a.length ? Math.max(0, a[a.length - 1] + gapMs - now()) : 0;
    },
    /**
     * 把这个键的记录清掉（锁过了以后重新数）
     * @param {string} key
     */
    clear(key) { map.delete(String(key)); },
    /** 现在记着几个键 */
    get size() { return map.size; },
  };
}

/**
 * 登录票据：验码时发现邮箱是别的账号的，先发一张票，玩家看过「那边是谁、第几天」点了「换成邮箱里的」才拿票来换钥匙。
 * 票只能用一次、5 分钟过期、只认拿到它的那个账号。
 * @param {{ now?: () => number, rid?: (bytes: number) => string, cap?: number }} [o] rid(字节数) 生成随机串（index.mjs 里有现成的）
 */
export function createTickets({ now = Date.now, rid = (n) => randomBytes(n).toString('base64url'), cap = CODE_CAP } = {}) {
  /** @type {Map<string, { uid: string, target: string, at: number }>} 票 → 谁拿的、换哪个账号 */
  const map = new Map();
  const room = () => {
    if (map.size < cap) return;
    const t = now();
    for (const [k, v] of map) if (t - v.at >= TICKET_TTL) map.delete(k);
    while (map.size >= cap && map.size) { const first = map.keys().next().value; if (first === undefined) break; map.delete(first); }
  };
  return {
    /**
     * 开一张票
     * @param {string} uid 拿票的账号（这台设备现在的身份）
     * @param {string} target 要换进去的账号
     * @returns {string}
     */
    make(uid, target) {
      room();
      let tk = String(rid(18));
      /* 撞上了就再要一个；随机串 18 字节几乎不会撞。传进来的 rid 坏了老给同一个串，就在后面加序号，绝不盖掉别人的票 */
      for (let i = 0; map.has(tk) && i < 8; i++) tk = String(rid(18));
      for (let i = 1, base = tk; map.has(tk); i++) tk = base + '~' + i;
      map.set(tk, { uid: String(uid), target: String(target), at: now() });
      return tk;
    },
    /**
     * 用票。成功返回要换进去的账号，并作废这张票；不成就是空字符串。别的账号拿来用不作废：票的主人还能用
     * @param {unknown} ticket
     * @param {string} uid 来用票的账号
     * @returns {string}
     */
    take(ticket, uid) {
      if (typeof ticket !== 'string' || !ticket) return '';
      const v = map.get(ticket); if (!v) return '';
      if (now() - v.at >= TICKET_TTL) { map.delete(ticket); return ''; }
      if (v.uid !== String(uid)) return '';
      map.delete(ticket);
      return v.target;
    },
    /** 现在有几张没用的票 */
    get size() { return map.size; },
  };
}

/**
 * 给账号加一把钥匙（存的是钥匙的哈希）。返回新数组，不改传进来的。
 * 同一个哈希不重复加，只把它的时间改成现在；超过 max 把最久没用的挤掉（刚加的那把不挤）。
 * @param {unknown} keys 账号现在的 u.keys（可能是坏的）
 * @param {string} h 新钥匙的哈希
 * @param {number} t 现在
 * @param {number} [max]
 * @returns {{ h: string, t: number }[]}
 */
export function addKey(keys, h, t, max = KEYS_MAX) {
  /** @type {{ h: string, t: number }[]} */
  const list = [];
  for (const k of Array.isArray(keys) ? keys : []) {
    if (k && typeof k === 'object' && typeof k.h === 'string' && k.h && !list.some((x) => x.h === k.h)) list.push({ h: k.h, t: Number.isFinite(k.t) ? k.t : 0 });
  }
  if (typeof h !== 'string' || !h) return list;
  const same = list.find((x) => x.h === h);
  if (same) { same.t = t; return list; }
  list.push({ h, t });
  while (list.length > Math.max(1, max)) {
    let j = 0;
    for (let i = 1; i < list.length - 1; i++) if (list[i].t < list[j].t) j = i;
    list.splice(j, 1);
  }
  return list;
}

/**
 * 这把钥匙能不能登这个账号：是最初那把（u.hash），或者是邮箱登录加进来的某一把（u.keys）。
 * 命中 u.keys 时顺手把那一把的时间改成现在（挤钥匙时按它算「最久没用」），调用方记得存盘。
 * @param {unknown} u 账号记录
 * @param {unknown} h 这台设备钥匙的哈希
 * @param {number} t 现在
 * @returns {boolean}
 */
export function unlock(u, h, t) {
  if (!u || typeof u !== 'object' || typeof h !== 'string' || !h) return false;
  const r = /** @type {{ hash?: unknown, keys?: unknown }} */ (u);
  if (typeof r.hash === 'string' && r.hash === h) return true;
  if (!Array.isArray(r.keys)) return false;
  const k = r.keys.find((x) => x && typeof x === 'object' && x.h === h);
  if (!k) return false;
  k.t = t;
  return true;
}

// 邮箱账号服务（规格 accounts 3.3–3.5、T6）：把 acctcore.mjs 的纯逻辑和发信器拼成三条消息的流程——要验证码（acct.code）、验码（acct.verify）、换进邮箱里的角色（acct.enter）。
// 设备永远先是游客，三条消息都在 hello 之后才收，所以登录那道门只换一处判断：unlock(u, 钥匙的哈希)。
// 邮箱 → 账号的对照表单独存在 DATA_DIR/accounts.json：不进 db.json，不会每 3 秒整个重写、不进那 10 份备份，后台也看不到地址原文；玩家记录上只有打了码的 u.mail。
// 验证码、票据、各种次数只在内存里：不写盘、不进备份、不进日志，服务器重启全部作废，玩家重新要一次就行。
// 发信是异步的，而 index.mjs 外面那层 try 接不住 Promise 里的错，Node 遇到没人接的拒绝会整个退出：所以三个处理函数返回的 Promise 永远不拒绝，错都在这里接住。
// 今晚还没接进 index.mjs（规格 T7）。app/ 下除了测试，谁都不能引这个文件：它用了 node: 模块。
import { createHash } from 'node:crypto';
import { copyFileSync, existsSync, mkdirSync, readFileSync, renameSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { privateContacts } from './privateContacts.mjs';
import { CODE_TTL, KEYS_MAX, addKey, cleanCode, createCodes, createLimiter, createTickets, maskEmail, normEmail, unlock as keyUnlock } from './acctcore.mjs';
import { createMailer } from './mailer.mjs';

/** 邮箱对照表的文件名（在数据目录下） */
export const ACCT_FILE = 'accounts.json';
/** 对照表的上一版 */
export const ACCT_BAK = 'accounts.bak.json';
/** 备份多久换一次：备份不存在或者超过一天，写新文件前先把旧文件拷一份 */
export const BAK_EVERY = 24 * 3600e3;
/** 同一个邮箱两次要验证码至少隔多久 */
export const RESEND_GAP = 60e3;
/** 同一个邮箱一小时最多几封 */
export const MAIL_HOUR = 5;
/** 同一个邮箱一天最多几封：一天最多被猜 50 次，猜中的机会是两万分之一 */
export const MAIL_DAY = 10;
/** 同一个账号一小时最多要几次验证码 */
export const USER_HOUR = 5;
/** 同一个网络一小时最多几封（环境变量 ACCT_PER_IP_HOUR 可以改，自测里放宽） */
export const IP_HOUR = 10;
/** 同一个网络一小时输错几次验证码就锁 */
export const BAD_PER_IP = 10;
/** 锁多久 */
export const LOCK_MS = 15 * 60e3;
/** 一封信最多等多久：过了就当没发出去，验证码作废 */
export const SEND_TIMEOUT = 8000;

const HOUR = 3600e3, DAY = 24 * HOUR;

/** 给玩家的话（规格 3.1 的出错表和提示），客户端原样显示。带数字的几句是函数 */
export const ACCT_MSG = {
  off: 'Email isn\'t set up yet. To switch devices, use a transfer code for now',
  email: 'That email doesn\'t look right. Check it again',
  code: 'The code is 6 digits',
  /** @param {number} s 还要等几秒 */
  wait: (s) => `Too soon. You can send again in ${s} seconds`,
  mailHour: 'Too many codes requested for this email. Try again in an hour',
  mailDay: 'This email has used up today\'s codes. Try again tomorrow. Devices already signed in aren\'t affected',
  tooMany: 'You\'re requesting codes too often. Try again in an hour',
  quota: 'Today\'s verification emails are all used up. Come back tomorrow. Your progress isn\'t affected',
  send: 'The email couldn\'t be sent. Try again in a bit',
  /** @param {number} n 还能试几次 */
  wrong: (n) => `Wrong code. ${n} tries left`,
  dead: 'Too many wrong tries. This code is void, so send a new one',
  expired: 'That code has expired. Send a new one',
  /** @param {number} min 还要锁几分钟（刚锁上时是 15） */
  locked: (min) => `Too many tries. Come back in ${min} minutes`,
  none: 'No character is linked to this email yet. Did you use a different email back then?',
  /** @param {string} mask 这个角色已经绑的邮箱（打了码） */
  bound: (mask) => `This character is already linked to ${mask}. Changing the email will be available later`,
  ticket: 'That took too long. Request a new code',
  banned: 'This account has been suspended',
  old: 'Your game version is out of date. Refresh the page and try again',
  elsewhere: 'This character was just signed in by email on another device. If that wasn\'t you: Phone → Settings → Get a new key, and every other device will be signed out.',
};

/**
 * 验证码邮件（规格 3.1）。没有链接，永远不放链接：信里只要出现链接，就有人照着做一封钓鱼信。
 * @param {string} code 6 位数字
 * @returns {{ subject: string, text: string }}
 */
export const codeMail = (code) => ({ subject: `Toronto Days verification code ${code}`, text: `Your verification code is ${code}, valid for 10 minutes. Enter it only in the game and don't share it with anyone. If this wasn't you, just ignore this email.` });

/**
 * @typedef {{ h: string, t: number }} AcctKey
 * @typedef {{ id: string, name?: string, hash?: string, keys?: AcctKey[], banned?: boolean, save?: { mins?: number, t?: number }, clerkLinked?: boolean, mail?: { mask: string, at: number } }} AcctUser
 * @typedef {{ ip?: string }} AcctSock
 * @typedef {{ to: string, subject: string, text: string }} AcctMail
 * @typedef {{ mode: string, send: (mail: AcctMail) => unknown, warn?: string[] }} AcctMailer
 * @typedef {Record<string, unknown>} AcctMsg
 * @typedef {{ uid: string, at: number }} MailRow
 */

/* 别人发来的消息里取一个字段：消息本身可能是 null、数组、字符串，字段名也可能撞上原型上的东西 */
const field = (/** @type {unknown} */ m, /** @type {string} */ k) => (m && typeof m === 'object' && !Array.isArray(m) && Object.hasOwn(m, k) ? /** @type {Record<string, unknown>} */ (m)[k] : undefined);
/* 那个账号来多伦多第几天（和界面上「第 N 天」一样从 1 数）；没有云存档就是还没建角色，回 0 */
const lifeDayOf = (/** @type {AcctUser} */ t) => { const mins = t.save && typeof t.save === 'object' ? Number(t.save.mins) : NaN; return t.save ? (Number.isFinite(mins) && mins > 0 ? Math.floor(mins / 1440) + 1 : 1) : 0; };
/* 一个账号现在有几台设备登录着：最初那把钥匙算一台，邮箱登录加进来的每一把各算一台 */
const devicesOf = (/** @type {AcctUser} */ u) => 1 + (Array.isArray(u.keys) ? u.keys.filter((k) => k && typeof k === 'object' && typeof k.h === 'string' && k.h).length : 0);

/**
 * 读出一份对照表。形状不对就抛错（调用方当成「读不出来」处理）；单条坏掉的直接丢掉，不连累整份。
 * 键必须本来就是整理过的地址：不是的话说明文件被手改过，留着只会对不上。
 * @param {string} text
 * @returns {Record<string, MailRow>} 没有原型的对象
 */
function parseTable(text) {
  const o = JSON.parse(text);
  if (!o || typeof o !== 'object' || Array.isArray(o) || !o.mail || typeof o.mail !== 'object' || Array.isArray(o.mail)) throw new Error('That doesn\'t look like an email lookup table');
  /** @type {Record<string, MailRow>} */
  const out = Object.create(null);
  for (const [k, v] of Object.entries(o.mail)) {
    if (normEmail(k) !== k || !v || typeof v !== 'object' || typeof v.uid !== 'string' || !v.uid) continue;
    out[k] = { uid: v.uid, at: Number.isFinite(v.at) ? v.at : 0 };
  }
  return out;
}

/**
 * 建账号服务。服务器启动时、db 读完以后调一次。
 * @param {{ db?: { users: Record<string, AcctUser> }, save?: () => void, now?: () => number, rid?: (bytes: number) => string, sha?: (s: string) => string,
 *   send?: (ws: AcctSock, m: AcctMsg) => void, sendTo?: (uid: string, m: AcctMsg) => void, env?: Record<string, string | undefined>, dataDir?: string,
 *   clerk?: ((token: unknown, uid: string) => Promise<{ playerId?: string, conflict?: boolean, email?: string | null }>) | null, mailer?: AcctMailer, log?: (line: string) => void, timeoutMs?: number }} [o]
 *   db / save / now / rid / sha / send / sendTo 就是 index.mjs 里现成的那几个；mailer 不给就照 env 自己建一个；log 是往服务器窗口打一行（测试里换成收集）；
 *   timeoutMs 是一封信最多等多久（测试里改短）。
 */
export function createAccounts({ db = { users: Object.create(null) }, save = () => {}, now = Date.now, rid, sha = (s) => createHash('sha256').update(String(s)).digest('hex'), send = () => {}, sendTo = () => {}, env = {}, dataDir = '', mailer, clerk = null, log = (line) => console.error(line), timeoutMs = SEND_TIMEOUT } = {}) {
  /** @type {string[]} 启动时要在服务器窗口说的话（index.mjs 逐条 console.warn） */
  const warn = [];
  /* 往窗口打字本身出错也不能拖垮处理函数 */
  const say = (/** @type {string} */ line) => { try { log(line); } catch { /* 打不出来就算了 */ } };
  /** @type {AcctMailer} */
  let mail0;
  if (mailer && typeof mailer === 'object' && typeof mailer.send === 'function') mail0 = mailer;
  else { const made = createMailer({ env, dataDir, now }); warn.push(...made.warn); mail0 = made; }
  const mode = typeof mail0.mode === 'string' && mail0.mode ? mail0.mode : 'off';
  /** @type {'off' | 'dev' | 'on'} 给客户端看的发信状态：服务商的名字不往外说 */
  const mailView = mode === 'off' ? 'off' : mode === 'dev' ? 'dev' : 'on';

  let ipHour = IP_HOUR;
  {
    const raw = env && typeof env === 'object' && typeof env.ACCT_PER_IP_HOUR === 'string' ? env.ACCT_PER_IP_HOUR.trim() : '';
    if (raw) { const n = Number(raw); if (Number.isInteger(n) && n >= 1 && n <= 100000) ipHour = n; else warn.push(`ACCT_PER_IP_HOUR must be an integer from 1 to 100000; using ${IP_HOUR} emails per hour for now`); }
  }

  const codes = createCodes({ now });
  const limits = createLimiter({ now });
  const tickets = createTickets({ now, rid });
  const contacts = privateContacts(dataDir);
  const clerkTickets = createTickets({ now, rid });
  /** @type {Map<string, number>} 正在发信的那几封占着的名额：信发出去之前还没记进次数表，不占着的话同一时刻连发几条就都能过 */
  const busy = new Map();

  /* 每次都现取 db.users：以后后台要是整张换掉（恢复备份），这里不会拿着旧的那张 */
  const users = () => (db && db.users && typeof db.users === 'object' ? db.users : /** @type {Record<string, AcctUser>} */ (Object.create(null)));
  /** @returns {AcctUser | undefined} */
  const userOf = (/** @type {unknown} */ id) => { const all = users(); return typeof id === 'string' && id && Object.hasOwn(all, id) ? all[id] : undefined; };

  // ── 对照表和它的文件 ──
  const file = dataDir ? join(dataDir, ACCT_FILE) : '', bak = dataDir ? join(dataDir, ACCT_BAK) : '';
  /** @type {Record<string, MailRow>} 邮箱 → 账号。没有原型：键是玩家输入的地址，「__proto__@qq.com」这种合法写法也只是普通的键 */
  let table = Object.create(null);
  /** @type {Map<string, string>} 账号 → 它绑的邮箱（反查用，从 table 算出来） */
  const byUid = new Map();
  /* 主文件读不出来、又没能改名挪走：下一次写之前不能拿它去盖备份 */
  let mainBad = false;
  let dirty = false;
  /* 上一次拷备份的时刻（启动时取备份文件的修改时间） */
  let bakAt = -Infinity;
  if (!file) warn.push('The account service was given no data directory: email links are kept in memory only and will be lost when the server restarts');
  else {
    try { if (existsSync(bak)) bakAt = statSync(bak).mtimeMs; } catch { /* 读不到就当没有备份 */ }
    if (existsSync(file)) {
      try { table = parseTable(readFileSync(file, 'utf8')); }
      catch (e) {
        /* 读不出来先把坏文件改名留着（不能下一次保存就把它盖掉，那样连人工抢救的机会都没了），再改读上一版 */
        const keep = `${file}.corrupt-${now()}`;
        try { renameSync(file, keep); say(`Couldn't read accounts.json (${e instanceof Error ? e.message : String(e)}); the original file was saved as ${keep}`); }
        catch { mainBad = true; say(`Couldn't read accounts.json and couldn't rename it out of the way: not overwriting the backup with it for now`); }
        let fromBak = false;
        try { if (existsSync(bak)) { table = parseTable(readFileSync(bak, 'utf8')); fromBak = true; } } catch { /* 备份也坏了，下面说 */ }
        if (fromBak) { say('Reading the backup accounts.bak.json instead: emails linked after the backup need to be linked again'); dirty = true; }
        else say('The backup is missing or unreadable too: email links start from empty (device keys and transfer codes still work)');
      }
    }
  }

  /**
   * 把对照表写回文件：先写临时文件再改名，写一半断电也不会留下半个文件。写之前，备份不存在或者超过一天就先把旧文件拷一份。
   * 写不进去不抛错：记着「还有改动没写」，下一次有改动（或者 flush）时再试。
   * @returns {boolean} 写进去了没有
   */
  const persist = () => {
    if (!file) { dirty = false; return true; }
    try {
      mkdirSync(dataDir, { recursive: true });
      if (!mainBad && existsSync(file) && (!existsSync(bak) || now() - bakAt >= BAK_EVERY)) { copyFileSync(file, bak + '.tmp'); renameSync(bak + '.tmp', bak); bakAt = now(); }
      writeFileSync(file + '.tmp', JSON.stringify({ v: 1, mail: table }));
      renameSync(file + '.tmp', file);
      mainBad = false; dirty = false;
      return true;
    } catch (e) {
      dirty = true; say(`Failed to save accounts.json; will retry on the next change: ${e instanceof Error ? e.message : String(e)}`);
      return false;
    }
  };

  /** 账号不在了的、一个账号绑了两个邮箱的（只留最新的那个）都清掉；玩家记录上打了码的地址照对照表改对 */
  const sweep = () => {
    let changed = false;
    byUid.clear();
    for (const [e, row] of Object.entries(table)) {
      if (!userOf(row.uid)) { delete table[e]; changed = true; continue; }
      const had = byUid.get(row.uid);
      if (had === undefined) { byUid.set(row.uid, e); continue; }
      changed = true;
      if (table[had].at <= row.at) { delete table[had]; byUid.set(row.uid, e); } else delete table[e];
    }
    let touched = false;
    for (const u of Object.values(users())) {
      if (!u || typeof u !== 'object') continue;
      const e = byUid.get(u.id);
      if (e !== undefined) { const mask = maskEmail(e), at = table[e].at; if (!u.mail || u.mail.mask !== mask || u.mail.at !== at) { u.mail = { mask, at }; touched = true; } }
      else if (u.mail !== undefined) { delete u.mail; touched = true; }
    }
    if (touched) save();
    if (changed || dirty) persist();
  };
  sweep();

  /** 查一个邮箱绑的是谁。对应的账号已经被后台删了：当这个邮箱是空的，顺手删掉那一条（不用改 adminops.mjs） */
  const rowOf = (/** @type {string} */ e) => {
    const row = table[e];
    if (!row) return undefined;
    if (userOf(row.uid)) return row;
    delete table[e];
    if (byUid.get(row.uid) === e) byUid.delete(row.uid);
    persist();
    return undefined;
  };
  /** 把邮箱绑到这个账号上：先写对照表，再在玩家记录上留打了码的地址 */
  const bind = (/** @type {string} */ e, /** @type {AcctUser} */ u) => {
    const at = now();
    table[e] = { uid: u.id, at }; byUid.set(u.id, e);
    u.mail = { mask: maskEmail(e), at }; save();
    persist();
  };

  // ── 回话 ──
  const reply = (/** @type {AcctSock} */ ws, /** @type {AcctMsg} */ m) => { try { send(ws, m); } catch (e) { say(`Account service failed to reply: ${e instanceof Error ? e.message : String(e)}`); } };
  const fail = (/** @type {AcctSock} */ ws, /** @type {string} */ why, /** @type {string} */ msg, /** @type {AcctMsg} */ extra = {}) => reply(ws, { t: 'acct.err', why, msg, ...extra });
  /**
   * 跑一个处理函数：同步的错、异步的错都在这里接住，返回的 Promise 永远不拒绝
   * @param {string} name
   * @param {() => unknown} fn
   * @returns {Promise<void>}
   */
  const run = (name, fn) => Promise.resolve().then(fn).then(() => undefined, (e) => { say(`Account service error while handling ${name}: ${e instanceof Error ? e.message : String(e)}`); });
  const ipOf = (/** @type {AcctSock} */ ws) => (ws && typeof ws === 'object' && typeof ws.ip === 'string' ? ws.ip : '');
  const uidOf = (/** @type {AcctUser} */ u) => (u && typeof u === 'object' && typeof u.id === 'string' && u.id ? u.id : '');
  const hold = (/** @type {string[]} */ keys, /** @type {number} */ d) => { for (const k of keys) { const n = (busy.get(k) || 0) + d; if (n > 0) busy.set(k, n); else busy.delete(k); } };
  /**
   * 发一封信，最多等 timeoutMs。发信器抛错、拒绝、回的不是 ok、一直不回，都变成 { ok: false, why }，不会冒出没人接的拒绝
   * @param {AcctMail} m
   * @returns {Promise<{ ok: true } | { ok: false, why: string }>}
   */
  const deliver = (m) => new Promise((done) => {
    const timer = setTimeout(() => done({ ok: false, why: 'timeout' }), timeoutMs);
    Promise.resolve().then(() => mail0.send(m)).then(
      (r) => { clearTimeout(timer); const o = r && typeof r === 'object' ? /** @type {{ ok?: unknown, why?: unknown }} */ (r) : {}; done(o.ok === true ? { ok: true } : { ok: false, why: typeof o.why === 'string' ? o.why : 'fail' }); },
      () => { clearTimeout(timer); done({ ok: false, why: 'fail' }); });
  });

  return {
    ownerEmail(id) { return contacts.get(id) || byUid.get(id) || null; },
    forgetContact(id) { contacts.set(id, null); },
    async clerk(ws, u, m) {
      if (!clerk) return fail(ws, 'clerk', 'Account sign-in is temporarily unavailable.');
      const token = field(m, 'token');
      if (typeof token !== 'string' || token.length > 12000 || !uidOf(u) || u.banned) return fail(ws, 'clerk', 'Could not sign in.');
      try {
        const result = await clerk(token, u.id);
        if ((ws.readyState !== undefined && ws.readyState !== 1) || userOf(u.id) !== u || u.banned) return;
        if (result.conflict) return fail(ws, 'clerk', 'This character is already linked to another account.');
        const target = userOf(result.playerId);
        if (!target || target.banned) return fail(ws, 'clerk', 'This character is unavailable.');
        if (result.email !== undefined) contacts.set(target.id, result.email);
        if (target.id === u.id) {
          u.clerkLinked = true; save();
          const attempt = field(m, 'attempt');
          return reply(ws, { t: 'acct.clerk.ok', ...(typeof attempt === 'string' && attempt.length <= 64 && { attempt }) });
        }
        return reply(ws, { t: 'acct.found', ticket: clerkTickets.make(u.id, target.id), provider: 'clerk', name: target.name || '', day: lifeDayOf(target) });
      } catch {
        return fail(ws, 'clerk', 'Sign-in could not be verified. Please try again.');
      }
    },
    /** 发信器的状态：'off'、'dev' 或服务商的名字 */
    mode,
    warn,
    /**
     * welcome 里带的账号情况（规格 3.4）
     * @param {AcctUser} u
     * @returns {{ mail: 'off' | 'dev' | 'on', mask: string, devices: number, clerkLinked?: boolean }}
     */
    view(u) {
      const id = uidOf(u), e = id ? byUid.get(id) : undefined;
      return { mail: mailView, mask: e ? maskEmail(e) : '', devices: id ? devicesOf(u) : 0, ...(u?.clerkLinked ? { clerkLinked: true } : {}) };
    },
    /**
     * hello 用：这把钥匙（的哈希）能不能登这个账号。是最初那把，或者是邮箱登录加进来的某一把；命中后者时记下「刚用过」并存盘
     * @param {AcctUser | null | undefined} u
     * @param {unknown} hash
     * @returns {boolean}
     */
    unlock(u, hash) {
      try {
        if (!u || typeof u !== 'object' || typeof hash !== 'string' || !hash) return false;
        if (u.hash === hash) return true;
        const ok = keyUnlock(u, hash, now());
        if (ok) save();
        return ok;
      } catch { return false; }
    },
    /**
     * acct.code { email }：要一个验证码。不管这个邮箱绑没绑过角色，回的东西和发的信都一样（不让人试出谁注册过）
     * @param {AcctSock} ws
     * @param {AcctUser} u
     * @param {unknown} m
     * @returns {Promise<void>} 回完话才 resolve；永远不拒绝
     */
    code(ws, u, m) {
      return run('acct.code', async () => {
        const uid = uidOf(u); if (!uid) return;
        /* 没开通就老实说没开通：不生成验证码，不假装发了 */
        if (mode === 'off') return fail(ws, 'off', ACCT_MSG.off);
        const e = normEmail(field(m, 'email'));
        if (!e) return fail(ws, 'format', ACCT_MSG.email);
        const mk = 'mail:' + e, uk = 'uid:' + uid, ik = 'ip:' + ipOf(ws);
        /* 先看够不够，信真的发出去了才记：发信失败的那次不占名额 */
        const gap = busy.has(mk) ? RESEND_GAP : limits.waitMs(mk, RESEND_GAP);
        if (gap > 0) { const s = Math.ceil(gap / 1000); return fail(ws, 'wait', ACCT_MSG.wait(s), { wait: s }); }
        if (limits.count(mk, HOUR) >= MAIL_HOUR) return fail(ws, 'busy', ACCT_MSG.mailHour);
        if (limits.count(mk, DAY) >= MAIL_DAY) return fail(ws, 'busy', ACCT_MSG.mailDay);
        if (limits.count(uk, HOUR) + (busy.get(uk) || 0) >= USER_HOUR) return fail(ws, 'busy', ACCT_MSG.tooMany);
        if (limits.count(ik, HOUR) + (busy.get(ik) || 0) >= ipHour) return fail(ws, 'busy', ACCT_MSG.tooMany);
        const code = codes.issue(e, uid);
        const held = [mk, uk, ik];
        hold(held, 1);
        /** @type {{ ok: true } | { ok: false, why: string }} */
        let r;
        try { r = await deliver({ to: e, ...codeMail(code) }); } finally { hold(held, -1); }
        if (r.ok) {
          for (const k of held) limits.add(k);
          return reply(ws, { t: 'acct.sent', mask: maskEmail(e), wait: RESEND_GAP / 1000, ttl: CODE_TTL / 1000, ...(mode === 'dev' ? { dev: true } : {}) });
        }
        /* 没发出去（或者超时、不知道发没发出去）：这个验证码作废，免得一个玩家根本没收到的码还能被猜 */
        codes.drop(e);
        if (r.why === 'quota') return fail(ws, 'quota', ACCT_MSG.quota);
        if (r.why === 'off') return fail(ws, 'off', ACCT_MSG.off);
        return fail(ws, 'send', ACCT_MSG.send);
      });
    },
    /**
     * acct.verify { email, code, why }：why 是 'bind'（从设置里来）或 'find'（从「找回角色」来）。
     * 邮箱是空的：bind 就绑到当前账号，find 回 none；邮箱已经是当前账号的：ok；是别的账号的：发一张票，回那边的名字和天数（不回地址原文）
     * @param {AcctSock} ws
     * @param {AcctUser} u
     * @param {unknown} m
     * @returns {Promise<void>}
     */
    verify(ws, u, m) {
      return run('acct.verify', () => {
        const uid = uidOf(u); if (!uid) return;
        if (mode === 'off') return fail(ws, 'off', ACCT_MSG.off);
        const ik = 'ip:' + ipOf(ws);
        const lock = limits.waitMs('lock:' + ik, LOCK_MS);
        if (lock > 0) return fail(ws, 'locked', ACCT_MSG.locked(Math.ceil(lock / 60e3)), { wait: Math.ceil(lock / 1000) });
        const why = field(m, 'why');
        if (why !== 'bind' && why !== 'find') return fail(ws, 'format', ACCT_MSG.old);
        /* 格式都不对的不算错一次：不然乱发的消息会把本机的网络锁住 */
        const e = normEmail(field(m, 'email'));
        if (!e) return fail(ws, 'format', ACCT_MSG.email);
        const c = cleanCode(field(m, 'code'));
        if (!c) return fail(ws, 'format', ACCT_MSG.code);
        const r = codes.check(e, c, uid);
        if (!r.ok) {
          if (r.why === 'wrong') {
            limits.add('bad:' + ik);
            if (limits.count('bad:' + ik, HOUR) >= BAD_PER_IP) {
              /* 锁上的同时把错的次数清零：锁过了重新数，不然一开锁又是满的 */
              limits.clear('bad:' + ik); limits.add('lock:' + ik);
              return fail(ws, 'locked', ACCT_MSG.locked(Math.ceil(LOCK_MS / 60e3)), { wait: LOCK_MS / 1000 });
            }
            return r.left > 0 ? fail(ws, 'code', ACCT_MSG.wrong(r.left), { left: r.left }) : fail(ws, 'code', ACCT_MSG.dead, { left: 0 });
          }
          if (r.why === 'format') return fail(ws, 'format', ACCT_MSG.code);
          /* 没有这个验证码（用过了、被新的顶掉了、错满作废了、是别的账号要的）和过期了，对玩家都是同一件事：重新发一个 */
          return fail(ws, 'expired', ACCT_MSG.expired);
        }
        const row = rowOf(e);
        if (!row) {
          if (why === 'find') return fail(ws, 'none', ACCT_MSG.none);
          const had = byUid.get(uid);
          if (had !== undefined) return fail(ws, 'bound', ACCT_MSG.bound(maskEmail(had)));
          bind(e, u);
          return reply(ws, { t: 'acct.ok', mask: maskEmail(e) });
        }
        if (row.uid === uid) {
          if (!u.mail) { u.mail = { mask: maskEmail(e), at: row.at }; save(); }
          return reply(ws, { t: 'acct.ok', mask: maskEmail(e) });
        }
        const t = userOf(row.uid);
        if (!t) return fail(ws, 'none', ACCT_MSG.none);
        if (t.banned) return fail(ws, 'banned', ACCT_MSG.banned);
        const ticket = tickets.make(uid, t.id);
        return reply(ws, { t: 'acct.found', ticket, mask: maskEmail(e), name: typeof t.name === 'string' ? t.name : '', day: lifeDayOf(t) });
      });
    },
    /**
     * acct.enter { ticket, secret }：secret 是这台设备新生成的钥匙。把它的哈希加进那个账号的 keys，回 acct.in { id }；
     * 那个账号已经在线的设备收到一条提示（不踢它们：分享链接点开的门最容易丢，换一次门就踢掉上一个，留不住人）
     * @param {AcctSock} ws
     * @param {AcctUser} u
     * @param {unknown} m
     * @returns {Promise<void>}
     */
    enter(ws, u, m) {
      return run('acct.enter', () => {
        const uid = uidOf(u); if (!uid) return;
        const secret = field(m, 'secret');
        /* 钥匙的长度和 hello 建号时的要求一样；不对的先不动票，正常的客户端不会走到这里 */
        if (typeof secret !== 'string' || secret.length < 16 || secret.length > 128) return fail(ws, 'format', ACCT_MSG.old);
        const ticket = field(m, 'ticket');
        const external = clerkTickets.take(ticket, uid);
        const target = external || tickets.take(ticket, uid);
        const t = target ? userOf(target) : undefined;
        if (!t) return fail(ws, 'ticket', ACCT_MSG.ticket);
        if (t.banned) return fail(ws, 'banned', ACCT_MSG.banned);
        t.keys = addKey(t.keys, sha(secret), now(), KEYS_MAX); save();
        reply(ws, { t: 'acct.in', id: t.id });
        try { sendTo(t.id, { t: 'ok', msg: external ? 'This character was signed in on another device through your Toronto Days account.' : ACCT_MSG.elsewhere }); } catch (e) { say(`Account service failed to notify the old device: ${e instanceof Error ? e.message : String(e)}`); }
      });
    },
    /** 进程要退出了：还有没写进文件的改动就当场写 */
    flush() { if (dirty) persist(); },
    /** 内存里现在记着多少东西（以后的后台、测试看上限用）：验证码、票据、次数表的键、绑了邮箱的账号 */
    stats() { return { codes: codes.size, tickets: tickets.size, limits: limits.size, bound: byUid.size }; },
  };
}

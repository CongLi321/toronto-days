// 发验证码邮件的发信器。发信服务商还没选，所以做成可换的（规格 accounts 3.7）：
//   - 默认「没开通」：MAIL_MODE 不设就是 off，界面老实写还没开通，不生成验证码、不假装发了；
//   - 本机开发用 MAIL_MODE=dev：信追加进数据目录的 outbox.jsonl，同时在服务器窗口打一行。验证码不经过网络发给浏览器。
//     只要像是一台对外的服务器（NODE_ENV=production、设了 TRUST_PROXY、设了 ALLOWED_ORIGINS，有一样就算），dev 就不认，按 off 处理并在启动时警告；
//   - 以后主人选了服务商：加一个 server/mail-<服务商>.mjs，凭证只从环境变量读，在 index.mjs 里通过 adapters 交给这里，这个文件不用改。
// send 永远不抛错，回 { ok: true } 或 { ok: false, why }；全站每天最多发 MAIL_DAILY_MAX 封（按多伦多时间的一天 / a Toronto calendar day，默认 90），这是花钱的上限。
// app/ 下除了测试，谁都不能引这个文件（用了 node: 模块）。
import { appendFile, mkdir } from 'node:fs/promises';
import { join } from 'node:path';
import { maskEmail, normEmail } from './acctcore.mjs';
import { cityDay } from './cityClock.mjs';

/** 全站每天最多发几封，不设时用这个：核实过的两家免费额度里小的那个是每天 100 封 */
export const MAIL_DAILY_DEFAULT = 90;
/** MAIL_DAILY_MAX 能设的范围 */
export const MAIL_DAILY_RANGE = [1, 100000];
/** 一封信最多等多久（毫秒）：过了就回 timeout */
export const MAIL_TIMEOUT = 8000;
/** 开发发件箱的文件名（在数据目录下） */
export const OUTBOX = 'outbox.jsonl';

/* The date in Toronto, like 2026-11-27 (server/cityClock.mjs): the daily cap rolls over at Toronto midnight */
const torontoDay = (t) => cityDay(t);
/* 环境变量的值：没设、空白都当没设 */
const envOf = (env, k) => { const v = env && typeof env === 'object' ? env[k] : undefined; return typeof v === 'string' ? v.trim() : ''; };

/**
 * @typedef {{ to: string, subject: string, text: string }} Mail
 * @typedef {{ ok: true } | { ok: false, why: 'off' | 'quota' | 'fail' | 'timeout' }} SendResult
 */

/**
 * 建发信器。启动时调一次，把 warn 里的每一条 console.warn 出来。
 * @param {{ env?: Record<string, string | undefined>, dataDir?: string, now?: () => number, log?: (line: string) => void, adapters?: Record<string, (mail: Mail) => unknown>, timeoutMs?: number }} [o]
 *   env 是环境变量（传 process.env）；dataDir 是数据目录（dev 的发件箱写在这里）；log 是往服务器窗口打一行（测试里换成收集）；
 *   adapters 是以后接的服务商：{ 名字: async (信) => ({ ok: true }) }，MAIL_MODE 等于哪个名字就用哪个。
 * @returns {{ mode: string, max: number, warn: string[], send: (mail: unknown) => Promise<SendResult> }}
 *   mode 是 'off'、'dev' 或某个服务商的名字；max 是每天最多几封
 */
export function createMailer({ env = {}, dataDir = '', now = Date.now, log = (line) => console.log(line), adapters = {}, timeoutMs = MAIL_TIMEOUT } = {}) {
  /** @type {string[]} */
  const warn = [];
  const want = envOf(env, 'MAIL_MODE').toLowerCase();
  let mode = 'off';
  if (!want || want === 'off') mode = 'off';
  else if (want === 'dev') {
    /* 这三样说明它是一台对外的服务器：在那上面「发信成功」却谁也没收到，比老实说没开通更糟 */
    const pub = [];
    if (envOf(env, 'NODE_ENV') === 'production') pub.push('NODE_ENV=production');
    if (envOf(env, 'TRUST_PROXY')) pub.push('TRUST_PROXY is set');
    if (envOf(env, 'ALLOWED_ORIGINS')) pub.push('ALLOWED_ORIGINS is set');
    if (pub.length) warn.push(`MAIL_MODE=dev is for local development only, and this server looks public (${pub.join(', ')}): treating email as "not set up"`);
    else if (!dataDir) warn.push('MAIL_MODE=dev needs a data directory to write the outbox: treating email as "not set up"');
    else mode = 'dev';
  } else if (adapters && Object.hasOwn(adapters, want) && typeof adapters[want] === 'function') mode = want;
  else warn.push(`No such mail method yet: MAIL_MODE=${want.slice(0, 40)}; treating email as "not set up"`);

  let max = MAIL_DAILY_DEFAULT;
  const rawMax = envOf(env, 'MAIL_DAILY_MAX');
  if (rawMax) {
    const n = Number(rawMax);
    if (Number.isInteger(n) && n >= MAIL_DAILY_RANGE[0] && n <= MAIL_DAILY_RANGE[1]) max = n;
    else warn.push(`MAIL_DAILY_MAX must be an integer from ${MAIL_DAILY_RANGE[0]} to ${MAIL_DAILY_RANGE[1]}; using ${MAIL_DAILY_DEFAULT} emails per day for now`);
  }

  /* 开发发件箱：一行一封，写完才在服务器窗口打那一行（写不进去就不说发了） */
  const devSend = async (/** @type {Mail} */ m) => {
    await mkdir(dataDir, { recursive: true });
    await appendFile(join(dataDir, OUTBOX), JSON.stringify({ at: now(), to: m.to, subject: m.subject, text: m.text }) + '\n', 'utf8');
    log(`[Dev-mode email] To ${maskEmail(m.to)}: ${m.subject}`);
    return { ok: true };
  };
  /* 等一封信：成功是 true，失败（抛错、拒绝、回的不是 ok）是 false，超时是 'timeout'。拒绝一定有人接，不会变成没人接的 Promise 拒绝 */
  const deliver = (/** @type {Mail} */ m) => new Promise((done) => {
    const timer = setTimeout(() => done('timeout'), timeoutMs);
    Promise.resolve().then(() => (mode === 'dev' ? devSend(m) : adapters[mode](m))).then(
      (r) => { clearTimeout(timer); done(!!(r && typeof r === 'object' && /** @type {{ ok?: unknown }} */ (r).ok === true)); },
      () => { clearTimeout(timer); done(false); });
  });

  let day = '', used = 0;
  return {
    mode, max, warn,
    /**
     * 发一封信。永远不抛错。
     * @param {unknown} mail { to, subject, text }：to 要是合格的地址，标题里不能有回车换行（防止往邮件头里塞东西）
     * @returns {Promise<SendResult>}
     */
    async send(mail) {
      try {
        if (mode === 'off') return { ok: false, why: 'off' };
        const m = mail && typeof mail === 'object' ? /** @type {{ to?: unknown, subject?: unknown, text?: unknown }} */ (mail) : {};
        const to = normEmail(m.to), subject = m.subject, text = m.text;
        if (!to || typeof subject !== 'string' || !subject || subject.length > 200 || /[\r\n]/.test(subject) || typeof text !== 'string' || !text || text.length > 5000) return { ok: false, why: 'fail' };
        const d = torontoDay(now());
        if (d !== day) { day = d; used = 0; }
        if (used >= max) return { ok: false, why: 'quota' };
        /* 先占一个名额再发：同时发好几封也不会超过上限 */
        used++;
        const r = await deliver({ to, subject, text });
        /* 超时的那封可能其实发出去了，名额不退（这是花钱的上限，宁可少发）；确定没发出去的才退 */
        if (r === 'timeout') return { ok: false, why: 'timeout' };
        if (!r) { if (day === d && used > 0) used--; return { ok: false, why: 'fail' }; }
        return { ok: true };
      } catch {
        return { ok: false, why: 'fail' };
      }
    },
  };
}

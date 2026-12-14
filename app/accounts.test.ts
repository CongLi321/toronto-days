// 邮箱账号服务的测试（server/accounts.mjs，规格 accounts T6 的十条，外加垃圾输入）：绑定、找回、换进别的角色、票据、错码和锁、各种次数、发信器坏掉、文件的读写备份和清扫。
// 一律用假的 db、假的 send、假的时钟、假的（或开发模式的）发信器、临时目录，不碰 server/data。运行：npx tsx --test app/accounts.test.ts
import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { ACCT_BAK, ACCT_FILE, ACCT_MSG, BAK_EVERY, BAD_PER_IP, IP_HOUR, LOCK_MS, MAIL_DAY, MAIL_HOUR, RESEND_GAP, SEND_TIMEOUT, USER_HOUR, codeMail, createAccounts } from '../server/accounts.mjs';
import { OUTBOX, createMailer } from '../server/mailer.mjs';

/* 没人接的 Promise 拒绝会让服务器整个退出：这一份测试从头到尾都不许出现一次 */
let unhandled = 0;
process.on('unhandledRejection', () => { unhandled++; });

const HOUR = 3600e3, DAY = 24 * HOUR;
type U = { id: string; name?: string; hash?: string; keys?: { h: string; t: number }[]; banned?: boolean; save?: { mins?: number; t?: number }; mail?: { mask: string; at: number } };
type Sock = { ip?: string };
type Msg = Record<string, unknown>;
type Mail = { to: string; subject: string; text: string };
const sha = (s: string) => createHash('sha256').update(String(s)).digest('hex');
const tmp = () => mkdtempSync(join(tmpdir(), 'szlife-accounts-'));
/** 假的时钟，从现在起步（备份按文件的修改时间算，起点离真时间太远会对不上），测试里自己往前拨 */
const clock = (t0 = Date.now()) => { let t = t0; return { now: () => t, go: (ms: number) => { t += ms; } }; };
/** 故意传错类型的时候用：服务器收到的东西是别人发来的，什么样都有 */
const bad = <T,>(v: unknown) => v as T;
const SECRET = 'n'.repeat(32);
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
/** 一个一定不对的验证码 */
const wrongOf = (c: string) => (c === '000000' ? '111111' : '000000');

/** 三个人：阿明第 3 天、小芳第 12 天、一个刚连上还没建角色的游客 */
function people(): Record<string, U> {
  const u: Record<string, U> = Object.create(null);
  u.a = { id: 'a', name: 'Ah Ming', hash: sha('key-a'), save: { mins: 2 * 1440 + 30, t: 1 } };
  u.b = { id: 'b', name: 'Xiao Fang', hash: sha('key-b'), save: { mins: 11 * 1440 + 5, t: 1 } };
  u.g = { id: 'g', name: '多漂0001', hash: sha('key-g') };
  return u;
}
const addUser = (users: Record<string, U>, id: string) => { users[id] = { id, name: 'Newcomer ' + id, hash: sha('key-' + id) }; return users[id]; };

/** 一套测试环境：默认发信器是假的开发模式（收下每封信、回 ok），sendMail 可以换成别的行为 */
function rig(o: { dir?: string; mode?: string; sendMail?: (m: Mail) => unknown; realDev?: boolean; env?: Record<string, string>; users?: Record<string, U>; timeoutMs?: number; c?: ReturnType<typeof clock> } = {}) {
  const dir = o.dir ?? tmp();
  const c = o.c ?? clock();
  const users = o.users ?? people();
  const out: { ws: Sock; m: Msg }[] = [], told: { uid: string; m: Msg }[] = [], mails: Mail[] = [], logs: string[] = [];
  let saves = 0;
  const fake = { mode: o.mode ?? 'dev', send: (m: Mail) => { mails.push(m); return o.sendMail ? o.sendMail(m) : Promise.resolve({ ok: true }); } };
  const acc = createAccounts({
    db: { users }, save: () => { saves++; }, now: c.now, sha, dataDir: dir, env: o.env ?? {}, timeoutMs: o.timeoutMs ?? 50, log: (l) => { logs.push(l); },
    send: (ws, m) => { out.push({ ws, m }); }, sendTo: (uid, m) => { told.push({ uid, m }); },
    mailer: o.realDev ? createMailer({ env: { MAIL_MODE: 'dev' }, dataDir: dir, now: c.now, log: () => {} }) : fake,
  });
  const ws = (ip = '10.0.0.1'): Sock => ({ ip });
  const last = (s: Sock) => { const x = out.filter((r) => r.ws === s); return x.length ? x[x.length - 1].m : undefined; };
  /** 最后一封信里的验证码（标题的最后 6 位） */
  const codeOf = () => (mails.length ? mails[mails.length - 1].subject.slice(-6) : '');
  const ask = async (s: Sock, u: U, email: unknown) => { await acc.code(s, u, { t: 'acct.code', email }); return last(s); };
  const check = async (s: Sock, u: U, email: unknown, code: unknown, why: unknown = 'bind') => { await acc.verify(s, u, { t: 'acct.verify', email, code, why }); return last(s); };
  const enter = async (s: Sock, u: U, ticket: unknown, secret: unknown = SECRET) => { await acc.enter(s, u, { t: 'acct.enter', ticket, secret }); return last(s); };
  /** 要码、验码一气呵成（绑定或者拿票） */
  const bindNow = async (s: Sock, u: U, email: string, why = 'bind') => { const r = await ask(s, u, email); assert.equal(r?.t, 'acct.sent', JSON.stringify(r)); return check(s, u, email, codeOf(), why); };
  const file = join(dir, ACCT_FILE), bak = join(dir, ACCT_BAK);
  const tableOf = (p = file) => JSON.parse(readFileSync(p, 'utf8')) as { v: number; mail: Record<string, { uid: string; at: number }> };
  const done = () => rmSync(dir, { recursive: true, force: true });
  return { acc, dir, c, users, out, told, mails, logs, saves: () => saves, ws, last, codeOf, ask, check, enter, bindNow, file, bak, tableOf, done };
}

const SENT = { t: 'acct.sent', mask: 'q***@qq.com', wait: 60, ttl: 600, dev: true };

test('数字照规格 3.5', () => {
  assert.deepEqual([RESEND_GAP, MAIL_HOUR, MAIL_DAY, USER_HOUR, IP_HOUR, BAD_PER_IP, LOCK_MS, SEND_TIMEOUT, BAK_EVERY], [60e3, 5, 10, 5, 10, 10, 15 * 60e3, 8000, DAY]);
  assert.deepEqual([ACCT_MSG.wait(58), ACCT_MSG.wrong(3), ACCT_MSG.locked(15), ACCT_MSG.bound('q***@qq.com')], ['Too soon. You can send again in 58 seconds', 'Wrong code. 3 tries left', 'Too many tries. Come back in 15 minutes', 'This character is already linked to q***@qq.com. Changing the email will be available later'], '规格 3.1 的原话');
  assert.equal(ACCT_MSG.elsewhere, 'This character was just signed in by email on another device. If that wasn\'t you: Phone → Settings → Get a new key, and every other device will be signed out.');
  assert.deepEqual(codeMail('483920'), { subject: 'Toronto Days verification code 483920', text: 'Your verification code is 483920, valid for 10 minutes. Enter it only in the game and don\'t share it with anyone. If this wasn\'t you, just ignore this email.' });
});

test('1. 绑定全程：要码 → 发件箱里有信（有验证码、没有链接）→ 验码 → acct.ok，玩家记录和文件里都有这一条', async () => {
  const r = rig({ realDev: true, timeoutMs: 3000 });
  try {
    const s = r.ws();
    assert.deepEqual(await r.ask(s, r.users.a, '  Qwerty@QQ.com '), SENT, '地址整理过、回的是打了码的');
    const lines = readFileSync(join(r.dir, OUTBOX), 'utf8').split('\n').filter(Boolean);
    assert.equal(lines.length, 1, '发件箱多一封');
    const mail = JSON.parse(lines[0]) as Mail;
    assert.equal(mail.to, 'qwerty@qq.com');
    assert.match(mail.subject, /^Toronto Days verification code [0-9]{6}$/);
    const code = mail.subject.slice(-6);
    assert.equal(mail.text, codeMail(code).text, '正文里有同一个验证码');
    assert.ok(!/http|www\.|:\/\//i.test(lines[0]), '信里没有链接');
    assert.deepEqual(await r.check(s, r.users.a, 'qwerty@qq.com', code), { t: 'acct.ok', mask: 'q***@qq.com' });
    assert.deepEqual(r.users.a.mail, { mask: 'q***@qq.com', at: r.c.now() }, '玩家记录上只有打了码的地址');
    assert.deepEqual(r.tableOf(), { v: 1, mail: { 'qwerty@qq.com': { uid: 'a', at: r.c.now() } } });
    assert.ok(!readFileSync(r.file, 'utf8').includes(code), '验证码不写盘');
    assert.ok(r.saves() >= 1, '改了玩家记录就要存盘');
    assert.deepEqual(r.acc.view(r.users.a), { mail: 'dev', mask: 'q***@qq.com', devices: 1 });
    assert.deepEqual(r.acc.view(r.users.b), { mail: 'dev', mask: '', devices: 1 });
    assert.deepEqual(await r.check(s, r.users.a, 'qwerty@qq.com', code), { t: 'acct.err', why: 'expired', msg: 'That code has expired. Send a new one' }, '验证码只能用一次');
    assert.equal(r.acc.stats().bound, 1);
  } finally { r.done(); }
});

test('2. 绑过的邮箱和没绑过的邮箱：acct.sent 长得一样，各发一封一样的信', async () => {
  const r = rig();
  try {
    assert.deepEqual(await r.bindNow(r.ws(), r.users.a, 'qa@qq.com'), { t: 'acct.ok', mask: 'q***@qq.com' });
    r.c.go(RESEND_GAP + 1000);
    const s = r.ws(), before = r.mails.length;
    const bound = await r.ask(s, r.users.g, 'qa@qq.com');
    const c1 = r.codeOf();
    const fresh = await r.ask(s, r.users.g, 'qb@qq.com');
    const c2 = r.codeOf();
    assert.deepEqual(bound, SENT);
    assert.deepEqual(fresh, bound, '回的东西一模一样，试不出谁注册过');
    assert.equal(r.mails.length, before + 2, '各发一封');
    assert.deepEqual(r.mails.slice(-2), [{ to: 'qa@qq.com', ...codeMail(c1) }, { to: 'qb@qq.com', ...codeMail(c2) }]);
  } finally { r.done(); }
});

test('3. 用 find 找一个没绑过的邮箱：回 none，什么都不绑；再找一次还是 none', async () => {
  const r = rig();
  try {
    const s = r.ws();
    const NONE = { t: 'acct.err', why: 'none', msg: 'No character is linked to this email yet. Did you use a different email back then?' };
    assert.deepEqual(await r.bindNow(s, r.users.g, 'nobody@qq.com', 'find'), NONE);
    assert.equal(existsSync(r.file), false, '文件里没有多出一条（连文件都没写）');
    assert.equal(r.users.g.mail, undefined);
    assert.equal(r.acc.view(r.users.g).mask, '');
    r.c.go(RESEND_GAP + 1000);
    assert.deepEqual(await r.bindNow(s, r.users.g, 'nobody@qq.com', 'find'), NONE, '没有被顺手绑上');
    assert.equal(r.acc.stats().bound, 0);
  } finally { r.done(); }
});

test('4. 别的账号的邮箱 → acct.found（名字、天数，没有地址原文）→ enter → 目标多一把钥匙、老设备收到提示、回 acct.in', async () => {
  const r = rig();
  try {
    await r.bindNow(r.ws(), r.users.a, 'qwerty@qq.com');
    r.c.go(RESEND_GAP + 1000);
    const s = r.ws('10.0.0.2');
    const found = await r.bindNow(s, r.users.b, 'QWERTY@qq.com');
    assert.equal(found?.t, 'acct.found');
    const { ticket, ...rest } = found as { ticket: string } & Msg;
    assert.ok(typeof ticket === 'string' && ticket.length >= 16, '票是一串随机字符');
    assert.deepEqual(rest, { t: 'acct.found', mask: 'q***@qq.com', name: 'Ah Ming', day: 3 });
    assert.ok(!JSON.stringify(found).includes('qwerty'), '不回地址原文');
    assert.equal(r.users.b.mail, undefined, '拿票不等于绑上');
    assert.deepEqual(await r.enter(s, r.users.b, ticket), { t: 'acct.in', id: 'a' });
    assert.deepEqual(r.users.a.keys, [{ h: sha(SECRET), t: r.c.now() }], '存的是新钥匙的哈希');
    assert.deepEqual(r.told, [{ uid: 'a', m: { t: 'ok', msg: 'This character was just signed in by email on another device. If that wasn\'t you: Phone → Settings → Get a new key, and every other device will be signed out.' } }]);
    assert.equal(r.acc.unlock(r.users.a, sha(SECRET)), true, '新钥匙登得上');
    assert.equal(r.acc.unlock(r.users.a, sha('key-a')), true, '老钥匙也还登得上：不踢人');
    assert.equal(r.acc.unlock(r.users.a, sha('别的')), false);
    assert.equal(r.acc.view(r.users.a).devices, 2, '现在有 2 台设备登录着');
    assert.equal(r.users.b.keys, undefined, '小芳那边什么都没动');
    /* 还没建角色（没有云存档）的那边：天数是 0；从「找回角色」来的（find）也一样拿票 */
    await r.bindNow(r.ws('10.0.0.3'), r.users.g, 'g0@163.com');
    r.c.go(RESEND_GAP + 1000);
    const n = addUser(r.users, 'n');
    const f2 = await r.bindNow(r.ws('10.0.0.4'), n, 'g0@163.com', 'find');
    assert.deepEqual({ ...f2, ticket: '' }, { t: 'acct.found', ticket: '', mask: 'g***@163.com', name: '多漂0001', day: 0 });
  } finally { r.done(); }
});

test('5. 票据：用第二次不行；换一个账号拿去不行；过 5 分钟不行；目标被封停不行；钥匙不像样的不动票', async () => {
  const r = rig();
  try {
    await r.bindNow(r.ws(), r.users.a, 'qwerty@qq.com');
    const s = r.ws('10.0.0.2');
    const TICKET = { t: 'acct.err', why: 'ticket', msg: 'That took too long. Request a new code' };
    const fresh = async () => { r.c.go(RESEND_GAP + 1000); const f = await r.bindNow(s, r.users.b, 'qwerty@qq.com'); assert.equal(f?.t, 'acct.found'); return String(f?.ticket); };
    const t1 = await fresh();
    assert.deepEqual(await r.enter(r.ws('10.0.0.9'), r.users.g, t1), TICKET, '换一个账号拿去不行');
    assert.deepEqual(await r.enter(s, r.users.b, t1, 'short'), { t: 'acct.err', why: 'format', msg: 'Your game version is out of date. Refresh the page and try again' });
    assert.deepEqual(await r.enter(s, r.users.b, t1, 12345), { t: 'acct.err', why: 'format', msg: 'Your game version is out of date. Refresh the page and try again' });
    assert.deepEqual(await r.enter(s, r.users.b, t1), { t: 'acct.in', id: 'a' }, '别人拿去试过、钥匙不像样的那两次都没把票用掉');
    assert.deepEqual(await r.enter(s, r.users.b, t1), TICKET, '用第二次不行');
    const t2 = await fresh();
    r.c.go(5 * 60e3);
    assert.deepEqual(await r.enter(s, r.users.b, t2), TICKET, '过 5 分钟不行');
    const t3 = await fresh();
    r.users.a.banned = true;
    assert.deepEqual(await r.enter(s, r.users.b, t3), { t: 'acct.err', why: 'banned', msg: 'This account has been suspended' });
    assert.equal(r.users.a.keys?.length, 1, '封停的账号没有多钥匙');
    r.c.go(RESEND_GAP + 1000);
    assert.deepEqual(await r.bindNow(s, r.users.b, 'qwerty@qq.com'), { t: 'acct.err', why: 'banned', msg: 'This account has been suspended' }, '验码时就说封停了，不发票');
    assert.equal(r.told.length, 1, '只有成功的那一次提醒了老设备');
  } finally { r.done(); }
});

test('6. 错码：提示还能试几次，第 5 次作废；格式不对的不算；同一个网络错 10 次锁 15 分钟，过了就开', async () => {
  const r = rig();
  try {
    const s = r.ws(), g = r.users.g;
    await r.ask(s, g, 'e1@qq.com');
    const c1 = r.codeOf(), w1 = wrongOf(c1);
    assert.deepEqual(await r.check(s, g, 'e1@qq.com', w1), { t: 'acct.err', why: 'code', msg: 'Wrong code. 4 tries left', left: 4 });
    for (const junk of ['12345', '1234567', 'abcdef', '', null, 123456, ['123456'], 'x'.repeat(5000)]) {
      assert.deepEqual(await r.check(s, g, 'e1@qq.com', junk), { t: 'acct.err', why: 'format', msg: 'The code is 6 digits' }, JSON.stringify(junk).slice(0, 20));
    }
    assert.deepEqual(await r.check(s, g, 'bad@', c1), { t: 'acct.err', why: 'format', msg: 'That email doesn\'t look right. Check it again' });
    assert.deepEqual(await r.check(s, g, 'e1@qq.com', w1), { t: 'acct.err', why: 'code', msg: 'Wrong code. 3 tries left', left: 3 }, '格式不对的那几次不算');
    assert.equal((await r.check(s, g, 'e1@qq.com', w1))?.left, 2);
    assert.equal((await r.check(s, g, 'e1@qq.com', w1))?.left, 1);
    assert.deepEqual(await r.check(s, g, 'e1@qq.com', w1), { t: 'acct.err', why: 'code', msg: 'Too many wrong tries. This code is void, so send a new one', left: 0 });
    assert.deepEqual(await r.check(s, g, 'e1@qq.com', c1), { t: 'acct.err', why: 'expired', msg: 'That code has expired. Send a new one' }, '作废以后对的码也不认');
    /* 另一个网络先要一个码，等会儿看锁只锁那一个网络 */
    const s2 = r.ws('10.0.0.2');
    await r.ask(s2, g, 'e3@qq.com');
    const c3 = r.codeOf();
    /* 同一个网络再错 5 次：第 10 次就锁 */
    await r.ask(s, g, 'e2@qq.com');
    const w2 = wrongOf(r.codeOf());
    for (let i = 4; i >= 1; i--) assert.equal((await r.check(s, g, 'e2@qq.com', w2))?.left, i);
    const LOCKED15 = { t: 'acct.err', why: 'locked', msg: 'Too many tries. Come back in 15 minutes', wait: 900 };
    assert.deepEqual(await r.check(s, g, 'e2@qq.com', w2), LOCKED15, '一小时里第 10 次错就锁');
    assert.deepEqual(await r.check(s, g, 'e3@qq.com', c3), LOCKED15, '锁着的时候对的码也不收');
    r.c.go(9 * 60e3);
    assert.deepEqual(await r.check(s, g, 'e3@qq.com', c3), { t: 'acct.err', why: 'locked', msg: 'Too many tries. Come back in 6 minutes', wait: 360 }, '说的是还剩几分钟');
    assert.deepEqual(await r.check(s2, g, 'e3@qq.com', wrongOf(c3)), { t: 'acct.err', why: 'code', msg: 'Wrong code. 4 tries left', left: 4 }, '别的网络不受影响');
    r.c.go(6 * 60e3);
    assert.deepEqual(await r.check(s, g, 'e3@qq.com', c3), { t: 'acct.err', why: 'expired', msg: 'That code has expired. Send a new one' }, '15 分钟过了就开（这个码 10 分钟就过期了）');
    await r.ask(s, g, 'e4@qq.com');
    assert.equal((await r.check(s, g, 'e4@qq.com', wrongOf(r.codeOf())))?.why, 'code', '锁过以后错的次数重新数，错一次不会又锁上');
    assert.deepEqual(await r.check(s, g, 'e4@qq.com', r.codeOf()), { t: 'acct.ok', mask: 'e***@qq.com' });
  } finally { r.done(); }
});

test('7. 次数：60 秒间隔、同一邮箱一小时 5 封一天 10 封、同一账号一小时 5 封、同一网络一小时 10 封；发信失败的不占名额', async () => {
  {
    const r = rig();
    try {
      const s = r.ws();
      assert.deepEqual(await r.ask(s, r.users.g, 'q@qq.com'), SENT);
      assert.deepEqual(await r.ask(s, r.users.g, 'q@qq.com'), { t: 'acct.err', why: 'wait', msg: 'Too soon. You can send again in 60 seconds', wait: 60 });
      r.c.go(30e3 + 500);
      assert.deepEqual(await r.ask(r.ws('10.0.0.2'), r.users.b, 'q@qq.com'), { t: 'acct.err', why: 'wait', msg: 'Too soon. You can send again in 30 seconds', wait: 30 }, '间隔按邮箱算，换个账号也一样');
      r.c.go(29.5e3);
      assert.deepEqual(await r.ask(s, r.users.g, 'q@qq.com'), SENT, '满 60 秒就能再发');
    } finally { r.done(); }
  }
  {
    /* 同一个邮箱：每次换一个账号，免得撞上账号的上限 */
    const r = rig();
    try {
      const s = r.ws();
      let k = 0;
      const next = () => addUser(r.users, 'p' + k++);
      for (let i = 0; i < MAIL_HOUR; i++) { assert.deepEqual(await r.ask(s, next(), 'q@qq.com'), SENT, `第 ${i + 1} 封`); r.c.go(RESEND_GAP + 1000); }
      assert.deepEqual(await r.ask(s, next(), 'q@qq.com'), { t: 'acct.err', why: 'busy', msg: 'Too many codes requested for this email. Try again in an hour' }, '一小时第 6 封');
      r.c.go(HOUR);
      for (let i = 0; i < MAIL_DAY - MAIL_HOUR; i++) { assert.deepEqual(await r.ask(s, next(), 'q@qq.com'), SENT, `第 ${MAIL_HOUR + i + 1} 封`); r.c.go(RESEND_GAP + 1000); }
      r.c.go(HOUR);
      assert.deepEqual(await r.ask(s, next(), 'q@qq.com'), { t: 'acct.err', why: 'busy', msg: 'This email has used up today\'s codes. Try again tomorrow. Devices already signed in aren\'t affected' }, '一天第 11 封');
      r.c.go(DAY);
      assert.deepEqual(await r.ask(s, next(), 'q@qq.com'), SENT, '窗口滚过去就恢复');
    } finally { r.done(); }
  }
  {
    const r = rig();
    const TOO = { t: 'acct.err', why: 'busy', msg: 'You\'re requesting codes too often. Try again in an hour' };
    try {
      const s = r.ws();
      for (let i = 0; i < USER_HOUR; i++) assert.deepEqual(await r.ask(s, r.users.g, `q${i}@qq.com`), SENT);
      assert.deepEqual(await r.ask(r.ws('10.0.0.7'), r.users.g, 'q9@qq.com'), TOO, '同一账号一小时第 6 封，换了网络也不行');
      /* 同一个网络：两个账号各 5 封，第三个账号的第 1 封就是这个网络的第 11 封 */
      const n = r.ws('10.0.0.5');
      for (const id of ['x1', 'x2']) { const u = addUser(r.users, id); for (let i = 0; i < 5; i++) assert.deepEqual(await r.ask(n, u, `${id}${i}@qq.com`), { ...SENT, mask: 'x***@qq.com' }); }
      const x3 = addUser(r.users, 'x3');
      assert.deepEqual(await r.ask(n, x3, 'x3@qq.com'), TOO, '同一网络一小时第 11 封');
      assert.equal((await r.ask(r.ws('10.0.0.6'), x3, 'x3@qq.com'))?.t, 'acct.sent', '换个网络就行：拦的是网络，不是账号');
    } finally { r.done(); }
    const wide = rig({ env: { ACCT_PER_IP_HOUR: '100' } });
    try {
      const n = wide.ws('10.0.0.5');
      for (const id of ['x1', 'x2', 'x3']) { const u = addUser(wide.users, id); for (let i = 0; i < 4; i++) assert.equal((await wide.ask(n, u, `${id}${i}@qq.com`))?.t, 'acct.sent', `${id} ${i}`); }
      assert.deepEqual(wide.acc.warn, []);
    } finally { wide.done(); }
    for (const v of ['abc', '0', '1.5', '100001']) assert.deepEqual(createAccounts({ env: { ACCT_PER_IP_HOUR: v }, mailer: { mode: 'off', send: () => ({ ok: false }) }, log: () => {} }).warn.filter((w) => w.startsWith('ACCT')), ['ACCT_PER_IP_HOUR must be an integer from 1 to 100000; using 10 emails per hour for now'], v);
  }
  {
    let ok = false;
    const r = rig({ sendMail: () => Promise.resolve(ok ? { ok: true } : { ok: false, why: 'fail' }) });
    try {
      const s = r.ws();
      for (let i = 0; i < 7; i++) assert.deepEqual(await r.ask(s, r.users.g, 'q@qq.com'), { t: 'acct.err', why: 'send', msg: 'The email couldn\'t be sent. Try again in a bit' }, `失败第 ${i + 1} 次：不用等、不算次数`);
      assert.equal(r.acc.stats().codes, 0, '没发出去的验证码作废');
      ok = true;
      assert.deepEqual(await r.ask(s, r.users.g, 'q@qq.com'), SENT, '失败的那 7 次一个名额都没占');
      assert.equal((await r.ask(s, r.users.g, 'q@qq.com'))?.why, 'wait', '成功的那次才记');
    } finally { r.done(); }
  }
});

test('7b. 同一时刻连发：信还没发完，名额先占着', async () => {
  const waiting: ((v: unknown) => void)[] = [];
  const r = rig({ sendMail: () => new Promise((res) => { waiting.push(res); }), timeoutMs: 5000 });
  try {
    const s1 = r.ws(), s2 = r.ws('10.0.0.2');
    const p1 = r.acc.code(s1, r.users.g, { t: 'acct.code', email: 'q@qq.com' });
    await sleep(5);
    assert.equal(waiting.length, 1);
    await r.acc.code(s2, r.users.b, { t: 'acct.code', email: 'q@qq.com' });
    assert.deepEqual(r.last(s2), { t: 'acct.err', why: 'wait', msg: 'Too soon. You can send again in 60 seconds', wait: 60 }, '同一个邮箱正在发，第二条要等');
    waiting[0]({ ok: true });
    await p1;
    assert.deepEqual(r.last(s1), SENT);
    /* 一个账号同时要 6 个邮箱：前 5 个占着名额在发，第 6 个当场被拦 */
    const ps = [0, 1, 2, 3, 4, 5].map((i) => r.acc.code(s2, r.users.b, { t: 'acct.code', email: `b${i}@qq.com` }));
    await ps[5];
    assert.deepEqual(r.last(s2), { t: 'acct.err', why: 'busy', msg: 'You\'re requesting codes too often. Try again in an hour' });
    await sleep(5);
    assert.equal(waiting.length, 6);
    for (const w of waiting.slice(1)) w({ ok: true });
    await Promise.all(ps);
    assert.equal(r.out.filter((x) => x.ws === s2 && x.m.t === 'acct.sent').length, 5);
  } finally { for (const w of waiting) w({ ok: true }); r.done(); }
});

test('8. 发信器没开通、满额、抛错、拒绝、永不返回：都老实回话，验证码作废，进程里没有没人接的拒绝', async () => {
  const off = rig({ mode: 'off' });
  try {
    const s = off.ws();
    assert.deepEqual(await off.ask(s, off.users.g, 'q@qq.com'), { t: 'acct.err', why: 'off', msg: 'Email isn\'t set up yet. To switch devices, use a transfer code for now' });
    assert.equal(off.mails.length, 0, '没开通就不发信');
    assert.equal(off.acc.stats().codes, 0, '也不生成验证码');
    assert.deepEqual(await off.check(s, off.users.g, 'q@qq.com', '123456'), { t: 'acct.err', why: 'off', msg: 'Email isn\'t set up yet. To switch devices, use a transfer code for now' });
    assert.deepEqual(off.acc.view(off.users.g), { mail: 'off', mask: '', devices: 1 });
  } finally { off.done(); }
  /* 不给发信器：照环境变量自己建一个，默认没开通 */
  assert.equal(createAccounts({ log: () => {} }).mode, 'off');
  const d = tmp();
  try { assert.equal(createAccounts({ env: { MAIL_MODE: 'dev' }, dataDir: d, log: () => {} }).mode, 'dev'); } finally { rmSync(d, { recursive: true, force: true }); }
  const named = rig({ mode: 'resend' });
  try { assert.equal(named.acc.view(named.users.g).mail, 'on', '服务商的名字不往外说，只说开通了'); } finally { named.done(); }
  const quota = rig({ sendMail: () => ({ ok: false, why: 'quota' }) });
  try {
    assert.deepEqual(await quota.ask(quota.ws(), quota.users.g, 'q@qq.com'), { t: 'acct.err', why: 'quota', msg: 'Today\'s verification emails are all used up. Come back tomorrow. Your progress isn\'t affected' });
    assert.equal(quota.acc.stats().codes, 0);
  } finally { quota.done(); }
  const behaviours: [string, () => unknown][] = [
    ['同步抛错', () => { throw new Error('连不上'); }],
    ['拒绝', () => Promise.reject(new Error('被拒了'))],
    ['回的不是 ok', () => 'ok'],
    ['回 null', () => null],
    ['永不返回', () => new Promise(() => {})],
  ];
  for (const [name, fn] of behaviours) {
    const r = rig({ sendMail: fn, timeoutMs: 40 });
    try {
      const s = r.ws(), t0 = Date.now();
      assert.deepEqual(await r.ask(s, r.users.g, 'q@qq.com'), { t: 'acct.err', why: 'send', msg: 'The email couldn\'t be sent. Try again in a bit' }, name);
      assert.ok(Date.now() - t0 < 2000, `${name}：按给的时间放弃`);
      assert.deepEqual(await r.check(s, r.users.g, 'q@qq.com', r.codeOf()), { t: 'acct.err', why: 'expired', msg: 'That code has expired. Send a new one' }, `${name}：信里那个码已经作废`);
      assert.equal((await r.ask(s, r.users.g, 'q@qq.com'))?.why, 'send', `${name}：不算次数，不用等`);
    } finally { r.done(); }
  }
  assert.equal(SEND_TIMEOUT, 8000, '默认等 8 秒');
  await sleep(20);
  assert.equal(unhandled, 0, '没有一个没人接的 Promise 拒绝');
});

test('9. 文件：重开读得回来；一天备份一次；写坏的文件改名、改读备份；账号不在了的条目启动时和查的时候都清掉', async () => {
  const c = clock(), users = people(), dir = tmp();
  const h = addUser(users, 'h');
  try {
    const r1 = rig({ dir, c, users });
    await r1.bindNow(r1.ws(), users.a, 'a1@qq.com');
    assert.equal(existsSync(r1.bak), false, '第一次写的时候还没有旧文件可拷');
    await r1.bindNow(r1.ws(), users.g, 'g1@qq.com');
    assert.deepEqual(Object.keys(r1.tableOf(r1.bak).mail), ['a1@qq.com'], '写新文件前把旧的拷成备份');
    await r1.bindNow(r1.ws(), users.b, 'b1@qq.com');
    assert.deepEqual(Object.keys(r1.tableOf(r1.bak).mail), ['a1@qq.com'], '一天之内不再换备份');
    c.go(BAK_EVERY);
    await r1.bindNow(r1.ws(), h, 'h1@qq.com');
    assert.deepEqual(Object.keys(r1.tableOf(r1.bak).mail).sort(), ['a1@qq.com', 'b1@qq.com', 'g1@qq.com'], '满一天换一次备份');
    assert.deepEqual(Object.keys(r1.tableOf().mail).sort(), ['a1@qq.com', 'b1@qq.com', 'g1@qq.com', 'h1@qq.com']);

    /* 重开一个实例：读得回来，查邮箱认得出是谁的 */
    const r2 = rig({ dir, c, users });
    assert.equal(r2.acc.view(users.a).mask, 'a***@qq.com');
    assert.equal(r2.acc.stats().bound, 4);
    c.go(RESEND_GAP + 1000);
    assert.equal((await r2.bindNow(r2.ws('10.0.0.8'), addUser(users, 'n'), 'a1@qq.com', 'find'))?.name, 'Ah Ming');

    /* 主文件写坏了：改名留着，改读备份（备份之后绑的 h1 要重新绑），主文件重新写好 */
    writeFileSync(r2.file, '{"v":1,"mail":{"a1@qq.com":');
    const r3 = rig({ dir, c, users });
    const corrupt = `${r3.file}.corrupt-${c.now()}`;
    assert.equal(readFileSync(corrupt, 'utf8'), '{"v":1,"mail":{"a1@qq.com":', '坏文件改名留着');
    assert.deepEqual(Object.keys(r3.tableOf().mail).sort(), ['a1@qq.com', 'b1@qq.com', 'g1@qq.com'], '改读备份，并写回主文件');
    assert.ok(r3.logs.some((l) => l.includes('backup')), '在服务器窗口说了');
    assert.equal(r3.acc.view(h).mask, '', '备份之后绑的那个没有了');
    assert.equal(h.mail, undefined, '玩家记录上打了码的地址照对照表改对');

    /* 主文件和备份都坏了：空着启动，不抛错 */
    writeFileSync(r3.file, 'not json');
    writeFileSync(r3.bak, '[]');
    c.go(1000);
    const r4 = rig({ dir, c, users });
    assert.equal(r4.acc.stats().bound, 0);
    assert.equal(users.a.mail, undefined);
    assert.ok(r4.logs.some((l) => l.includes('start from empty')));
    assert.ok(existsSync(`${r4.file}.corrupt-${c.now()}`));

    /* 启动清扫：账号不在了的条目、键没整理过的条目、一个账号两个邮箱（只留新的）；绑着的玩家记录补上打码地址 */
    writeFileSync(r4.file, JSON.stringify({ v: 1, mail: { 'a1@qq.com': { uid: 'a', at: 5 }, 'zz@qq.com': { uid: 'zz', at: 6 }, 'Bad@QQ.com': { uid: 'b', at: 7 }, 'g-old@qq.com': { uid: 'g', at: 1 }, 'g-new@qq.com': { uid: 'g', at: 9 }, 'x@qq.com': 'junk', '__proto__@qq.com': { uid: 'b', at: 3 } } }));
    const r5 = rig({ dir, c, users });
    assert.deepEqual(r5.tableOf().mail, { 'a1@qq.com': { uid: 'a', at: 5 }, 'g-new@qq.com': { uid: 'g', at: 9 }, '__proto__@qq.com': { uid: 'b', at: 3 } });
    assert.deepEqual([users.a.mail, users.g.mail, users.b.mail], [{ mask: 'a***@qq.com', at: 5 }, { mask: 'g***@qq.com', at: 9 }, { mask: '_***@qq.com', at: 3 }]);
    assert.equal(Object.prototype.hasOwnProperty.call(Object.prototype, 'uid'), false, '「__proto__@qq.com」只是普通的键，没有污染原型');

    /* 查的时候顺手清：账号被后台删了，这个邮箱就当是空的 */
    delete users.g;
    c.go(RESEND_GAP + 1000);
    assert.equal((await r5.bindNow(r5.ws('10.0.0.9'), users.n, 'g-new@qq.com', 'find'))?.why, 'none');
    assert.equal(Object.hasOwn(r5.tableOf().mail, 'g-new@qq.com'), false, '那一条从文件里删掉了');
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test('10. 已经绑了邮箱的账号再绑一个空邮箱 → bound；再绑自己那个 → ok', async () => {
  const r = rig();
  try {
    await r.bindNow(r.ws(), r.users.a, 'qwerty@qq.com');
    assert.deepEqual(await r.bindNow(r.ws(), r.users.a, 'other@163.com'), { t: 'acct.err', why: 'bound', msg: 'This character is already linked to q***@qq.com. Changing the email will be available later' });
    assert.deepEqual(Object.keys(r.tableOf().mail), ['qwerty@qq.com'], '没有多绑一个');
    r.c.go(RESEND_GAP + 1000);
    assert.deepEqual(await r.bindNow(r.ws(), r.users.a, 'qwerty@qq.com'), { t: 'acct.ok', mask: 'q***@qq.com' });
    assert.deepEqual(await r.ask(r.ws(), r.users.a, 'QWERTY@QQ.COM'), { t: 'acct.err', why: 'wait', msg: 'Too soon. You can send again in 60 seconds', wait: 60 }, '要码也还是守间隔');
  } finally { r.done(); }
});

test('unlock：最初那把、邮箱加进来的那几把能登；命中后者记下时间并存盘；坏东西一律 false', () => {
  const r = rig();
  try {
    const a = r.users.a;
    a.keys = [{ h: 'k1', t: 1 }, { h: 'k2', t: 2 }];
    const n0 = r.saves();
    assert.equal(r.acc.unlock(a, sha('key-a')), true);
    assert.equal(r.saves(), n0, '最初那把不用存盘');
    r.c.go(1000);
    assert.equal(r.acc.unlock(a, 'k2'), true);
    assert.deepEqual(a.keys, [{ h: 'k1', t: 1 }, { h: 'k2', t: r.c.now() }]);
    assert.equal(r.saves(), n0 + 1);
    for (const h of ['', 'k3', null, undefined, 42, ['k1'], { h: 'k1' }]) assert.equal(r.acc.unlock(a, h), false, JSON.stringify(h));
    for (const u of [null, undefined, bad<U>('a'), bad<U>([]), bad<U>({ id: 'z', keys: 'k1' })]) assert.equal(r.acc.unlock(u, 'k1'), false);
    assert.equal(r.acc.view(bad<U>(null)).devices, 0);
    assert.equal(r.acc.view(bad<U>({ id: 'z', keys: 'junk' })).devices, 1);
  } finally { r.done(); }
});

test('输入什么垃圾都不抛错：null、数组、对象、__proto__、5000 个字符', async () => {
  const r = rig();
  try {
    const JUNK: unknown[] = [null, undefined, [], {}, '__proto__', 'constructor', 'x'.repeat(5000), 42, NaN, true, ['a@qq.com'], { toString: () => 'a@qq.com' }];
    const s = r.ws();
    for (const v of JUNK) {
      for (const m of [v, { t: 'acct.code', email: v }]) await r.acc.code(s, r.users.g, m);
      for (const m of [v, { t: 'acct.verify', email: v, code: v, why: v }, { t: 'acct.verify', email: 'a@qq.com', code: v, why: 'bind' }, { t: 'acct.verify', email: 'a@qq.com', code: '123456', why: v }]) await r.acc.verify(s, r.users.g, m);
      for (const m of [v, { t: 'acct.enter', ticket: v, secret: v }, { t: 'acct.enter', ticket: v, secret: SECRET }]) await r.acc.enter(s, r.users.g, m);
      await r.acc.code(bad<Sock>(v), bad<U>(v), { email: 'a@qq.com' });
      await r.acc.verify(bad<Sock>(v), bad<U>(v), { email: 'a@qq.com', code: '123456', why: 'bind' });
      await r.acc.enter(bad<Sock>(v), bad<U>(v), { ticket: 'x', secret: SECRET });
    }
    const whys = new Set(r.out.map((x) => String(x.m.why)));
    assert.deepEqual([...whys].sort(), ['format', 'ticket'], '垃圾只换来「格式不对」和「票不对」');
    assert.ok(r.out.every((x) => x.m.t === 'acct.err' && typeof x.m.msg === 'string' && x.m.msg !== ''), '每一条都是带原话的 acct.err');
    assert.deepEqual(r.logs.filter((l) => l.includes('error')), [], '处理函数里一次都没抛错');
    assert.equal(r.mails.length, 0);
    assert.equal(r.acc.stats().codes, 0);
    /* 能绑上的最怪的合法地址：「__proto__@qq.com」 */
    assert.deepEqual(await r.bindNow(s, r.users.g, '__proto__@qq.com'), { t: 'acct.ok', mask: '_***@qq.com' });
    assert.equal(Object.prototype.hasOwnProperty.call(Object.prototype, 'uid'), false);
    await sleep(10);
    assert.equal(unhandled, 0);
  } finally { r.done(); }
});

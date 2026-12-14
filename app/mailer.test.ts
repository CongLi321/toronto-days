// 发信器的测试（server/mailer.mjs）：默认没开通、开发模式只在本机认、全站每天的上限、发不出去时老实回话而且永远不抛错。
// 数据目录一律用临时目录，不碰 server/data。运行：npx tsx --test app/mailer.test.ts
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { MAIL_DAILY_DEFAULT, MAIL_TIMEOUT, OUTBOX, createMailer } from '../server/mailer.mjs';

/* 没人接的 Promise 拒绝会让服务器整个退出：这一份测试从头到尾都不许出现一次 */
let unhandled = 0;
process.on('unhandledRejection', () => { unhandled++; });

const tmp = () => mkdtempSync(join(tmpdir(), 'szlife-mailer-'));
/** 假的时钟：2026-11-27 多伦多时间 10:00（冬令时，UTC−5） */
const clock = (t0 = Date.UTC(2026, 10, 27, 15, 0, 0)) => { let t = t0; return { now: () => t, go: (ms: number) => { t += ms; } }; };
/** 规格 3.1 里那封信的样子 */
const MAIL = { to: 'Qwerty@QQ.com', subject: 'Toronto Days verification code 483920', text: 'Your verification code is 483920, valid for 10 minutes. Enter it only in the game and don\'t share it with anyone. If this wasn\'t you, just ignore this email.' };
const outLines = (dir: string) => (existsSync(join(dir, OUTBOX)) ? readFileSync(join(dir, OUTBOX), 'utf8').split('\n').filter(Boolean) : []);

test('不设 MAIL_MODE 就是没开通：回 off，不写文件，也不警告', async () => {
  const dir = tmp();
  try {
    for (const env of [{}, { MAIL_MODE: '' }, { MAIL_MODE: '  ' }, { MAIL_MODE: 'off' }, { MAIL_MODE: 'OFF' }]) {
      const m = createMailer({ env, dataDir: dir, log: () => assert.fail('没开通不该往窗口打字') });
      assert.equal(m.mode, 'off', JSON.stringify(env));
      assert.deepEqual(m.warn, []);
      assert.deepEqual(await m.send(MAIL), { ok: false, why: 'off' });
    }
    assert.equal(existsSync(join(dir, OUTBOX)), false, '没开通不写发件箱');
    assert.equal(createMailer().mode, 'off', '什么都不传也是没开通');
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test('MAIL_MODE=dev 在本机认；三样「对外的服务器」的迹象各自都会让它不认，并给出警告', () => {
  const dir = tmp();
  try {
    assert.equal(createMailer({ env: { MAIL_MODE: 'dev' }, dataDir: dir }).mode, 'dev');
    assert.deepEqual(createMailer({ env: { MAIL_MODE: 'dev' }, dataDir: dir }).warn, []);
    assert.equal(createMailer({ env: { MAIL_MODE: ' Dev ' }, dataDir: dir }).mode, 'dev', '大小写、首尾空白不算');
    assert.equal(createMailer({ env: { MAIL_MODE: 'dev', NODE_ENV: 'development' }, dataDir: dir }).mode, 'dev', '开发环境照样认');
    const cases: [Record<string, string>, string][] = [
      [{ NODE_ENV: 'production' }, 'NODE_ENV=production'],
      [{ TRUST_PROXY: '1' }, 'TRUST_PROXY'],
      [{ ALLOWED_ORIGINS: 'https://example.com' }, 'ALLOWED_ORIGINS'],
    ];
    for (const [extra, word] of cases) {
      const m = createMailer({ env: { MAIL_MODE: 'dev', ...extra }, dataDir: dir });
      assert.equal(m.mode, 'off', word);
      assert.equal(m.warn.length, 1, word);
      assert.ok(m.warn[0].includes(word) && m.warn[0].includes('not set up'), `警告里要说出原因：${m.warn[0]}`);
    }
    const all = createMailer({ env: { MAIL_MODE: 'dev', NODE_ENV: 'production', TRUST_PROXY: '1', ALLOWED_ORIGINS: 'x' }, dataDir: dir });
    assert.equal(all.mode, 'off');
    assert.equal(all.warn[0], 'MAIL_MODE=dev is for local development only, and this server looks public (NODE_ENV=production, TRUST_PROXY is set, ALLOWED_ORIGINS is set): treating email as "not set up"');
    assert.equal(createMailer({ env: { MAIL_MODE: 'dev', TRUST_PROXY: '' }, dataDir: dir }).mode, 'dev', '设成空的不算设了');
    const noDir = createMailer({ env: { MAIL_MODE: 'dev' } });
    assert.equal(noDir.mode, 'off', '没有数据目录写不了发件箱');
    assert.ok(noDir.warn[0].includes('data directory'));
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test('别的 MAIL_MODE 当成没开通，启动时警告「还没有这种发信方式」', async () => {
  for (const want of ['sendgrid', 'smtp', '__proto__', 'constructor', 'toString']) {
    const m = createMailer({ env: { MAIL_MODE: want }, dataDir: tmpdir() });
    assert.equal(m.mode, 'off', want);
    assert.deepEqual(m.warn, [`No such mail method yet: MAIL_MODE=${want.toLowerCase()}; treating email as "not set up"`]);
    assert.deepEqual(await m.send(MAIL), { ok: false, why: 'off' });
  }
});

test('dev 发一封：发件箱多一行、内容对，服务器窗口打一行打了码的', async () => {
  const dir = tmp(), c = clock(), lines: string[] = [];
  try {
    const m = createMailer({ env: { MAIL_MODE: 'dev' }, dataDir: dir, now: c.now, log: (l) => lines.push(l) });
    assert.deepEqual(await m.send(MAIL), { ok: true });
    const out = outLines(dir);
    assert.equal(out.length, 1);
    assert.deepEqual(JSON.parse(out[0]), { at: c.now(), to: 'qwerty@qq.com', subject: MAIL.subject, text: MAIL.text }, '地址是整理过的');
    assert.deepEqual(lines, ['[Dev-mode email] To q***@qq.com: Toronto Days verification code 483920']);
    assert.deepEqual(await m.send({ ...MAIL, to: 'b@163.com' }), { ok: true });
    assert.equal(outLines(dir).length, 2, '追加，不是覆盖');
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test('dev 的数据目录还没建：自己建出来', async () => {
  const dir = tmp();
  try {
    const sub = join(dir, 'a', 'b');
    const m = createMailer({ env: { MAIL_MODE: 'dev' }, dataDir: sub, log: () => {} });
    assert.deepEqual(await m.send(MAIL), { ok: true });
    assert.equal(outLines(sub).length, 1);
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test('全站每天 90 封：第 91 封回 quota；多伦多时间换了一天就恢复', async () => {
  const dir = tmp(), c = clock(Date.UTC(2026, 10, 28, 4, 0, 0));
  try {
    assert.equal(MAIL_DAILY_DEFAULT, 90);
    const m = createMailer({ env: { MAIL_MODE: 'dev' }, dataDir: dir, now: c.now, log: () => {} });
    assert.equal(m.max, 90);
    for (let i = 0; i < 90; i++) assert.deepEqual(await m.send(MAIL), { ok: true }, `第 ${i + 1} 封`);
    assert.deepEqual(await m.send(MAIL), { ok: false, why: 'quota' }, '第 91 封');
    assert.equal(outLines(dir).length, 90, '超了的那封没写');
    /* 现在是多伦多时间 23:00；过 59 分 59 秒还是同一天 */
    c.go(3600e3 - 1000);
    assert.deepEqual(await m.send(MAIL), { ok: false, why: 'quota' }, '多伦多时间 23:59:59 还是同一天');
    c.go(1000);
    assert.deepEqual(await m.send(MAIL), { ok: true }, '多伦多时间零点换日');
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test('MAIL_DAILY_MAX：1 到 100000 的整数才认，别的按 90 并警告', async () => {
  const dir = tmp();
  try {
    const two = createMailer({ env: { MAIL_MODE: 'dev', MAIL_DAILY_MAX: '2' }, dataDir: dir, log: () => {} });
    assert.deepEqual([two.max, two.warn], [2, []]);
    assert.deepEqual([(await two.send(MAIL)).ok, (await two.send(MAIL)).ok], [true, true]);
    assert.deepEqual(await two.send(MAIL), { ok: false, why: 'quota' });
    assert.equal(createMailer({ env: { MAIL_DAILY_MAX: '100000' } }).max, 100000);
    assert.equal(createMailer({ env: { MAIL_DAILY_MAX: '1' } }).max, 1);
    for (const v of ['0', '100001', '-5', '1.5', 'abc', '1e3x']) {
      const m = createMailer({ env: { MAIL_DAILY_MAX: v } });
      assert.equal(m.max, 90, v);
      assert.deepEqual(m.warn, ['MAIL_DAILY_MAX must be an integer from 1 to 100000; using 90 emails per day for now'], v);
    }
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test('数据目录写不进去：回 fail，不抛错，名额退回', async () => {
  const dir = tmp();
  try {
    /* 拿一个文件当数据目录：建不了目录、写不了发件箱 */
    const file = join(dir, 'not-a-dir');
    writeFileSync(file, 'x');
    const lines: string[] = [];
    const m = createMailer({ env: { MAIL_MODE: 'dev', MAIL_DAILY_MAX: '1' }, dataDir: file, log: (l) => lines.push(l) });
    assert.equal(m.mode, 'dev');
    assert.deepEqual(await m.send(MAIL), { ok: false, why: 'fail' });
    assert.deepEqual(await m.send(MAIL), { ok: false, why: 'fail' }, '名额退回了，所以不是 quota');
    assert.deepEqual(lines, [], '没写进去就不在窗口里说发了');
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test('信不像样不发：地址不对、标题带换行、缺正文，一律回 fail，不占名额', async () => {
  const dir = tmp();
  try {
    const m = createMailer({ env: { MAIL_MODE: 'dev', MAIL_DAILY_MAX: '1' }, dataDir: dir, log: () => {} });
    const bad: unknown[] = [null, undefined, 42, 'a@qq.com', [], { ...MAIL, to: 'a@@qq.com' }, { ...MAIL, to: 'a@qq.com\r\nBcc: x@y.com' }, { ...MAIL, subject: '验证码\r\nBcc: x@y.com' }, { ...MAIL, subject: '' }, { ...MAIL, text: '' }, { ...MAIL, text: 7 }, { to: MAIL.to }, { ...MAIL, subject: 'x'.repeat(201) }];
    for (const x of bad) assert.deepEqual(await m.send(x), { ok: false, why: 'fail' }, JSON.stringify(x));
    assert.equal(outLines(dir).length, 0);
    assert.deepEqual(await m.send(MAIL), { ok: true }, '名额还在');
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test('接上的服务商：成功、失败、抛错、拒绝、永不返回，都老实回话；超时的名额不退', async () => {
  let calls = 0;
  const adapters = {
    good: async () => { calls++; return { ok: true }; },
    no: async () => ({ ok: false }),
    junk: () => 'ok',
    boom: () => { throw new Error('连不上'); },
    reject: () => Promise.reject(new Error('被拒了')),
    hang: () => new Promise(() => {}),
  };
  const make = (mode: string, max = '5') => createMailer({ env: { MAIL_MODE: mode, MAIL_DAILY_MAX: max }, adapters, timeoutMs: 30 });
  const good = make('good');
  assert.equal(good.mode, 'good');
  assert.deepEqual(good.warn, []);
  assert.deepEqual(await good.send(MAIL), { ok: true });
  assert.equal(calls, 1);
  for (const mode of ['no', 'junk', 'boom', 'reject']) {
    const m = make(mode, '1');
    assert.deepEqual(await m.send(MAIL), { ok: false, why: 'fail' }, mode);
    assert.deepEqual(await m.send(MAIL), { ok: false, why: 'fail' }, `${mode}：失败的名额退回，所以不是 quota`);
  }
  const hang = make('hang', '1');
  const t0 = Date.now();
  assert.deepEqual(await hang.send(MAIL), { ok: false, why: 'timeout' });
  assert.ok(Date.now() - t0 < 2000, '按给的时间超时');
  assert.deepEqual(await hang.send(MAIL), { ok: false, why: 'quota' }, '超时的那封可能发出去了，名额不退');
  assert.equal(MAIL_TIMEOUT, 8000, '默认等 8 秒');
  /* 让被拒绝的 Promise 有机会冒出来 */
  await new Promise((r) => setTimeout(r, 20));
  assert.equal(unhandled, 0, '没有一个没人接的 Promise 拒绝');
});

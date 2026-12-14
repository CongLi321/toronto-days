// 账号客户端纯规则的测试（app/acctRules.ts）：客户端先拦的邮箱和服务器的结论一致、提醒只在该提醒的时候发、倒计时不出负数、
// 换回原来那段人生只在 30 天里能用、账号页收到每种回话以后的样子。运行：npx tsx --test app/acctRules.test.ts
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { normEmail, cleanCode as serverCode } from '../server/acctcore.mjs';
import { ACCT0, NUDGE_FROM, PREV_DAYS, cleanCode, cleanEmail, lifeDay, looksLikeEmail, nudgeText, prevOf, prevUsable, reduceAcct, resendLeft, shouldNudge, type AcctState } from './acctRules';

const DAY = 24 * 3600e3;
const wide = (s: string) => [...s].map((c) => String.fromCharCode(c.charCodeAt(0) + 0xfee0)).join('');
const L254 = 'x'.repeat(64) + '@' + 'a'.repeat(63) + '.' + 'b'.repeat(63) + '.' + 'c'.repeat(57) + '.com';
/** 和 app/acctcore.test.ts 同一张样本表：两边对每一条的结论都要一样 */
const SAMPLES: unknown[] = ['qwerty@qq.com', 'Alice.Wang@QQ.COM', '  bob@163.com \t', wide('abc@qq.com'), 'a+tag_1%x@mail.example.co', 'a.b@gmail.com', 'ab@gmail.com',
  'a@qq.com\n', 'a@qq.com\r\nBcc: x@y.com', 'a\n@qq.com', 'a@qq.com\rx', 'a b@qq.com', 'a@@qq.com', 'a@b@qq.com', '@qq.com', 'a@', 'a@qq', 'a@.com', 'a@qq..com', 'a@qq.com.',
  '张三@qq.com', 'a@例子.中国', 'a@例子.com', 'a@xn--fiqs8s.com', '"a"@qq.com', 'a<b>@qq.com', 'x'.repeat(64) + '@qq.com', 'x'.repeat(65) + '@qq.com', L254, L254 + 'x', L254.toUpperCase(),
  'a@qq.com' + ' '.repeat(5000), 'a'.repeat(5000) + '@qq.com', '', '   ', null, undefined, 123, ['a@qq.com'], { toString: () => 'a@qq.com' }, '__proto__@qq.com'];

test('客户端先拦的邮箱和服务器的 normEmail 在同一张样本表上结论一致，整理出来的写法也一样', () => {
  let yes = 0;
  for (const s of SAMPLES) {
    assert.equal(looksLikeEmail(s), normEmail(s) !== '', `结论不一致：${JSON.stringify(s)?.slice(0, 60)}`);
    assert.equal(cleanEmail(s), normEmail(s), `写法不一致：${JSON.stringify(s)?.slice(0, 60)}`);
    if (looksLikeEmail(s)) yes++;
  }
  assert.ok(yes >= 10 && yes <= SAMPLES.length - 20, '样本表里收的和不收的都要有一大把');
  for (const c of ['483920', ' 012345 ', wide('483920'), '48392', 'abcdef', '', null, 483920]) assert.equal(cleanCode(c), serverCode(c), `验证码：${String(c)}`);
});

test('提醒：建了角色、第 2 天起、邮箱开通、没绑、没提醒过，五样都满足才发；每样反一次都不发', () => {
  const ok = { created: true, day: 2, mail: 'on', mask: '', nudged: false };
  assert.equal(shouldNudge(ok), true);
  assert.equal(shouldNudge({ ...ok, mail: 'dev' }), true, '开发模式也算开通');
  assert.equal(shouldNudge({ ...ok, day: 40 }), true);
  const off: [string, object][] = [['没建角色', { created: false }], ['第 1 天', { day: 1 }], ['邮箱没开通', { mail: 'off' }], ['老服务器没说邮箱开没开', { mail: undefined }],
    ['已经绑了', { mask: 'q***@qq.com' }], ['提醒过了', { nudged: true }], ['天数坏了', { day: NaN }]];
  for (const [why, x] of off) assert.equal(shouldNudge({ ...ok, ...x }), false, why);
});

test('提醒短信的原话（裁定 17：丢的是钥匙，不是「人生只存在这台设备上」）', () => {
  assert.equal(NUDGE_FROM, 'System message');
  assert.equal(nudgeText(2), 'Day 2 in Toronto. The key to this life lives only on this device, and clearing your browser loses it for good. Link an email and you can get it back after a new phone or a cleared cache: Phone → Settings → Account. You can keep playing without one.');
  assert.ok(nudgeText(5).startsWith('Day 5 in Toronto. '), '写实际的天数');
  assert.ok(!/(^|[.!?] )(This|Your) life (exists|is stored|is saved|lives) only on this device/i.test(nudgeText(2)), '老说法不属实，不能再出现');
  assert.ok(nudgeText(NaN).startsWith('Day 1 in Toronto. '));
});

test('重发的倒计时：按秒往上取整，到 0 为止，不出负数', () => {
  assert.equal(resendLeft(0, 60, 0), 60);
  assert.equal(resendLeft(0, 60, 1000), 59);
  assert.equal(resendLeft(0, 60, 1001), 59);
  assert.equal(resendLeft(0, 60, 59_001), 1);
  assert.equal(resendLeft(0, 60, 60_000), 0);
  assert.equal(resendLeft(0, 60, 999_999), 0, '过了很久也不是负数');
  assert.equal(resendLeft(NaN, 60, 0), 0);
  assert.equal(resendLeft(0, NaN, 0), 0);
});

test('来多伦多第几天：从 1 数起，和「来多伦多第 N 天」的说法一致', () => {
  assert.equal(lifeDay(0), 1);
  assert.equal(lifeDay(8 * 60 + 20), 1, '开局是第一天早上 8:20');
  assert.equal(lifeDay(1439), 1);
  assert.equal(lifeDay(1440), 2);
  assert.equal(lifeDay(11 * 1440 + 5), 12);
  assert.equal(lifeDay(NaN), 1);
  assert.equal(lifeDay(-50), 1);
});

test('换回原来那段人生：第 29 天能换、第 31 天不能，内容残缺的不能', () => {
  const now = 1_764_000_000_000, prev = { id: 'abc123', secret: 'f'.repeat(32), name: 'Ah Ming', day: 3, t: now };
  assert.equal(PREV_DAYS, 30);
  assert.equal(prevUsable(prev, now + 29 * DAY), true);
  assert.equal(prevUsable(prev, now + 30 * DAY), true, '正好 30 天还算');
  assert.equal(prevUsable(prev, now + 31 * DAY), false);
  assert.equal(prevUsable(JSON.stringify(prev), now + DAY), true, '直接给 localStorage 里的字符串也行');
  assert.deepEqual(prevOf(JSON.stringify(prev)), prev);
  assert.deepEqual(prevOf({ id: 'abc123', secret: 'f'.repeat(32), t: now }), { id: 'abc123', secret: 'f'.repeat(32), name: '', day: 0, t: now }, '名字、天数只是给人看的，没有也能换');
  const broken: unknown[] = [null, undefined, '', '{', 'null', '[]', 42, [prev], { ...prev, id: '' }, { ...prev, id: 7 }, { ...prev, id: undefined }, { ...prev, secret: 'short' }, { ...prev, secret: undefined },
    { ...prev, secret: 'f'.repeat(129) }, { ...prev, t: undefined }, { ...prev, t: 'yesterday' }, { ...prev, t: NaN }, { ...prev, t: 0 }];
  for (const x of broken) assert.equal(prevUsable(x, now), false, `残缺：${JSON.stringify(x)}`);
  assert.equal(prevUsable({ ...prev, t: now + 2 * DAY }, now), false, '存的时间在将来，是坏数据');
  assert.equal(prevUsable(prev, NaN), false);
});

test('账号页：登录时服务器说的账号情况；老服务器不带就当没开通', () => {
  const s = reduceAcct(ACCT0, { t: 'welcome', acct: { mail: 'on', mask: 'q***@qq.com', devices: 2 } });
  assert.deepEqual([s.mail, s.mask, s.devices], ['on', 'q***@qq.com', 2]);
  assert.deepEqual(ACCT0.mail, 'off', '不改传进来的状态');
  const old = reduceAcct(s, { t: 'welcome' });
  assert.deepEqual([old.mail, old.mask, old.devices], ['off', '', 0]);
  const junk = reduceAcct(ACCT0, { t: 'welcome', acct: { mail: 'yes', mask: 42, devices: -3 } });
  assert.deepEqual([junk.mail, junk.mask, junk.devices], ['off', '', 0], '乱给的字段一律不认');
  assert.equal(reduceAcct({ ...ACCT0, kicked: true }, { t: 'welcome', acct: { mail: 'dev' } }).kicked, false, '重新登录上了就不算被退出');
});

test('账号页：验证码发出去了 → 记下发到哪、什么时候发的、开发模式', () => {
  const s = reduceAcct({ ...ACCT0, mail: 'dev', err: { why: 'format', msg: 'That email doesn\'t look right. Check it again' } }, { t: 'acct.sent', mask: 'q***@qq.com', wait: 60, ttl: 600, dev: true }, 5000);
  assert.deepEqual([s.step, s.to, s.sentAt, s.wait, s.ttl, s.dev, s.err], ['sent', 'q***@qq.com', 5000, 60, 600, true, null]);
  assert.equal(resendLeft(s.sentAt, s.wait, 7000), 58, '倒计时从收到的那一刻算');
  const d = reduceAcct(ACCT0, { t: 'acct.sent', mask: 'q***@qq.com' }, 1);
  assert.deepEqual([d.wait, d.ttl, d.dev], [60, 600, false], '没给就按规格的 60 秒、10 分钟，不是开发模式');
});

test('账号页：acct.ok 之后有打了码的地址，显示「绑好了」', () => {
  const sent = reduceAcct(ACCT0, { t: 'acct.sent', mask: 'q***@qq.com' }, 1);
  const s = reduceAcct(sent, { t: 'acct.ok', mask: 'q***@qq.com' });
  assert.deepEqual([s.mask, s.step, s.done, s.err, s.found, s.to], ['q***@qq.com', 'idle', true, null, null, '']);
  assert.equal(reduceAcct(sent, { t: 'acct.ok' }).mask, 'q***@qq.com', '服务器没带地址就用发验证码的那个');
});

test('账号页：acct.found 之后有那边的名字和天数，没有地址原文', () => {
  const s = reduceAcct({ ...ACCT0, step: 'sent' }, { t: 'acct.found', ticket: 'tk-1', mask: 'q***@qq.com', name: 'Xiao Fang', day: 12, email: 'qwerty@qq.com' });
  assert.equal(s.step, 'found');
  assert.deepEqual(s.found, { ticket: 'tk-1', mask: 'q***@qq.com', name: 'Xiao Fang', day: 12 });
  assert.ok(!JSON.stringify(s).includes('qwerty@qq.com'), '多带的字段不进状态');
  assert.equal(reduceAcct(ACCT0, { t: 'acct.found', ticket: 'tk', name: 'Ah Ming' }).found?.day, 0, '那边还没建角色是第 0 天');
  const noTicket = reduceAcct({ ...ACCT0, step: 'sent' }, { t: 'acct.found', name: 'Xiao Fang', day: 12 });
  assert.deepEqual([noTicket.step, noTicket.found, noTicket.err?.msg], ['sent', null, 'Something went wrong. Try again in a bit'], '没有票据换不进去：不假装找到了');
  const back = reduceAcct(s, { t: 'acct.back' });
  assert.deepEqual([back.step, back.found, back.err], ['idle', null, null], '「先不换」回到开头');
});

test('账号页：acct.in 之后记下换进去的号', () => {
  const s = reduceAcct({ ...ACCT0, step: 'found', found: { ticket: 't', mask: 'q***@qq.com', name: 'Xiao Fang', day: 12 } }, { t: 'acct.in', id: 'u123' });
  assert.deepEqual([s.step, s.inId, s.found], ['in', 'u123', null]);
});

test('账号页：acct.err 之后状态里有服务器的那句原话、还能试几次、要等几秒', () => {
  const sent: AcctState = { ...ACCT0, step: 'sent', to: 'q***@qq.com', sentAt: 1 };
  const code = reduceAcct(sent, { t: 'acct.err', why: 'code', msg: 'Wrong code. 3 tries left', left: 3 });
  assert.deepEqual(code.err, { why: 'code', msg: 'Wrong code. 3 tries left', left: 3 });
  assert.equal(code.step, 'sent', '错了还停在输验证码那一步');
  const wait = reduceAcct(ACCT0, { t: 'acct.err', why: 'wait', msg: 'Too soon. You can send again in 42 seconds', wait: 41.2 });
  assert.deepEqual(wait.err, { why: 'wait', msg: 'Too soon. You can send again in 42 seconds', wait: 42 });
  const ticket = reduceAcct({ ...sent, step: 'found', found: { ticket: 't', mask: 'q***@qq.com', name: 'Xiao Fang', day: 12 } }, { t: 'acct.err', why: 'ticket', msg: 'That took too long. Request a new code' });
  assert.deepEqual([ticket.step, ticket.found, ticket.err?.msg], ['idle', null, 'That took too long. Request a new code'], '票据过期回到开头');
  const none = reduceAcct(sent, { t: 'acct.err', why: 'none', msg: 'No character is linked to this email yet. Did you use a different email back then?' });
  assert.deepEqual([none.step, none.to], ['idle', ''], '邮箱里没有角色：回去换个邮箱');
  const bare = reduceAcct(sent, { t: 'acct.err' });
  assert.deepEqual(bare.err, { why: 'bad', msg: 'Something went wrong. Try again in a bit' }, '服务器没给话也有一句兜底');
  assert.equal(reduceAcct(sent, { t: 'acct.err', why: 'code', msg: 'x', left: -1, wait: 'soon' }).err?.left, undefined, '乱给的数字不认');
});

test('账号页：被退出；不认得的消息原样返回同一个对象', () => {
  assert.equal(reduceAcct(ACCT0, { t: 'kicked' }).kicked, true);
  for (const m of [null, undefined, 'acct.ok', 42, [], {}, { t: 'chat' }, { t: '__proto__' }, { t: 'toString' }]) assert.equal(reduceAcct(ACCT0, m), ACCT0, JSON.stringify(m));
  assert.equal(reduceAcct(null, { t: 'chat' }), ACCT0, '没有状态时从一开始的样子算');
});

test('这个文件是纯规则：什么都不引，不碰浏览器', () => {
  const src = readFileSync(join(import.meta.dirname, 'acctRules.ts'), 'utf8');
  assert.ok(!/^\s*import\b/m.test(src), '不引任何文件');
  assert.ok(!/\b(window|document|localStorage|location)\b/.test(src.replace(/\/\/.*$|\/\*[\s\S]*?\*\//gm, '')), '不碰浏览器');
});

// 账号页、找回卡片背后那一层（app/acct.ts，规格 accounts T8）的检查：在 Node 里把真的 net.ts、store.ts 跑起来，只把浏览器的三样换成假的——
// localStorage（一张表）、location（记刷新了几次）、WebSocket（记下发出去的每一条，服务器的回话由这里塞进去）。
// 钉的是规格答应玩家的事：界面上的原话一字不差（「游客」那句按施工总表裁定 17）；验证码、绑定、找回的每一步发出去的消息；
// 换账号之前先把进度传上云、云端不收就不换；「原来那段人生」30 天内换得回来、换的时候两边对调；提醒短信只发一次；被退出以后能回到开头。
// net.ts 的接线（hooks.acct / kicked / saved、save.ok 那一行）由总装的人加。没加之前这里替 net.ts 调那几个口子；加了以后另有几条走真的消息，没加就跳过。
// 这些检查一个接一个跑，共用同一份模块状态，顺序不能乱。
import test, { mock } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

// ── 假的浏览器 ──
const kv = new Map<string, string>();
const fakeStorage = { getItem: (k: string) => (kv.has(k) ? kv.get(k)! : null), setItem: (k: string, v: string) => { kv.set(k, String(v)); }, removeItem: (k: string) => { kv.delete(k); } };
const loc = { search: '', protocol: 'http:', hostname: 'localhost', reloads: 0, reload() { loc.reloads++; } };
type Sent = Record<string, unknown>;
class FakeWS {
  static last: FakeWS | null = null;
  readyState = 1; sent: Sent[] = [];
  onopen: (() => void) | null = null; onmessage: ((e: { data: string }) => void) | null = null; onclose: ((e: { code: number }) => void) | null = null; onerror: (() => void) | null = null;
  constructor() { FakeWS.last = this; }
  send(d: string) { this.sent.push(JSON.parse(d) as Sent); }
  close() { /* 测试里不用真的关 */ }
}
Object.assign(globalThis, { localStorage: fakeStorage, location: loc, WebSocket: FakeWS });
process.env.NEXT_PUBLIC_WS_URL = 'ws://test.invalid';

const ROOT = import.meta.dirname;
/** net.ts 接上账号这一块没有（总装的人加 hooks.acct 那一行以后才有） */
const WIRED = /hooks\.acct\?\.\(/.test(readFileSync(join(ROOT, 'net.ts'), 'utf8'));

const load = async () => ({ net: await import('./net'), acct: await import('./acct'), store: await import('./store'), sync: await import('./saveSync'), rules: await import('./acctRules') });
type Mods = Awaited<ReturnType<typeof load>>;
type AcctHooks = { acct?: (m: unknown) => void; kicked?: () => void; saved?: (ok: boolean) => void };
const ws = () => FakeWS.last!;
const deliver = (m: Sent) => ws().onmessage!({ data: JSON.stringify(m) });
/** 从某一刻起发出去的、某一种类型的消息 */
const sentOf = (t: string, from = 0) => ws().sent.slice(from).filter((m) => m.t === t);
const idNow = () => JSON.parse(kv.get('szlife3d_id') || 'null') as { id: string; secret: string } | null;
const S1 = 'a'.repeat(32);

/** 服务器的 welcome：真的走 net.ts；net.ts 还没接上 hooks.acct 的话，替它把账号那一段交给 acct.ts */
function welcome(M: Mods, acct: Sent, me = 'u1') {
  deliver({ t: 'welcome', me: { id: me, no: '10000001', name: 'Ah Ming', look: 0, bio: '', on: true, where: '' }, online: 1, today: 1, rooms: {}, hasSave: true, saveAt: 0, saveMins: 0, acct });
  if (!WIRED) (M.net.hooks as typeof M.net.hooks & AcctHooks).acct!({ t: 'welcome', acct });
}
/** 云存档的回话：接上了走真的消息；没接上替 net.ts 调 saveSync 和 hooks.saved */
function saveReply(M: Mods, m: Sent) {
  if (WIRED) return deliver(m);
  M.sync.gotSave(m); (M.net.hooks as typeof M.net.hooks & AcctHooks).saved!(m.t === 'save.ok');
}

const DAY = 24 * 3600e3;
test('准备：连上服务器，有一个第 3 天的角色，服务器的邮箱是开发模式；本机记着一个 31 天前换走的号', async () => {
  kv.set('szlife3d_id', JSON.stringify({ id: 'u1', secret: S1 }));
  kv.set('szlife3d_prev', JSON.stringify({ id: 'u0', secret: 'c'.repeat(32), name: '旧号', day: 5, t: Date.now() - 31 * DAY }));
  const M = await load();
  assert.equal(M.acct.getAcct().prev?.id, 'u0', '一加载就读出 szlife3d_prev');
  M.store.set({ created: true, name: 'Ah Ming', mins: 2 * 1440 + 60 });
  M.net.connect(); ws().onopen!();
  assert.equal(sentOf('hello')[0].secret, S1, '用的是本机那把钥匙');
  welcome(M, { mail: 'dev', mask: '', devices: 1 });
  assert.equal(M.net.getNet().status, 'on');
  const s = M.acct.getAcct();
  assert.equal(s.mail, 'dev'); assert.equal(s.mask, ''); assert.equal(s.devices, 1); assert.equal(s.step, 'idle');
  if (WIRED) assert.equal(kv.get('szlife3d_saveat'), '0', '接上以后：老玩家第一次登录，本机分钟数比云端大，当成自己传的、照常上传');
});

test('换回去：超过 30 天的不认，什么都不发、不刷新', async () => {
  const { acct: A } = await load(), n = ws().sent.length, r0 = loc.reloads;
  A.backToPrev();
  assert.equal(ws().sent.length, n); assert.equal(loc.reloads, r0); assert.equal(idNow()?.id, 'u1');
});

test('界面上的原话：规格 3.1 一字不差，「游客」那句按裁定 17', async () => {
  const { acct: A } = await load(), T = A.ACCT_TEXT;
  assert.equal(T.off, 'Email isn\'t set up yet. To switch devices, use the transfer code below for now.');
  assert.equal(T.guest, 'You\'re playing as a guest. The key to this life lives only on this device, and clearing your browser loses it for good. Link an email and you can get this life back after a new phone or a cleared cache. The email is only used to recover your account: never public, no ads. You can keep playing without one.');
  assert.ok(!/\b(save|progress) (is stored|is kept|lives|exists) only on this device/i.test(T.guest), '云端其实存着，不能说只认这台设备');
  assert.equal(T.dev, 'Dev mode: no email was actually sent. The code is in the live server\'s window.');
  assert.equal(T.done, 'Linked. From now on, this email brings you back to this life on any device.');
  assert.equal(T.keep, 'The life on this device won\'t be deleted. You can switch back here within 30 days.');
  assert.equal(T.cloudSure, 'Use cloud: the life on this device is replaced for good');
  assert.equal(T.localSure, 'Use this device: the cloud copy is replaced');
  assert.equal(T.kicked, 'This device has been logged out (the account\'s key was changed elsewhere). Progress you make here won\'t be uploaded.');
  assert.equal(T.reloginSure, 'Clears the progress on this device and goes back to the start, then recover by email or transfer code');
  assert.deepEqual([T.emailBox, T.askBtn, T.codeBox, T.okBtn, T.take, T.notNow, T.prevTitle, T.prevBtn, T.useCloud, T.useLocal, T.relogin, T.door, T.findTitle, T.byMail, T.byCode, T.findOff, T.migBox, T.migBtn],
    ['Your email', 'Send code', '6-digit code', 'OK', 'Switch to email\'s', 'Not now', 'The life this device had before', 'Switch back', 'Use cloud', 'Use this device', 'Log in again', 'Returning player? Recover character', 'Recover character', 'By email', 'By transfer code', 'Email recovery isn\'t available yet', 'Paste the transfer code from your old device', 'Recover']);
  assert.equal(A.sentText('q***@qq.com', 600), 'Code sent to q***@qq.com, good for 10 min. Nothing yet? Check your spam folder.');
  assert.equal(A.resendText(58), 'Resend (58s)'); assert.equal(A.resendText(0), 'Resend');
  assert.equal(A.boundTitle('q***@qq.com'), 'Linked to q***@qq.com');
  assert.equal(A.boundText(2), 'This life follows your email. Devices logged in now: 2. To log out all the others, use "Get a new key" below.');
  assert.equal(A.foundText({ ticket: 't', mask: 'x***@qq.com', name: 'Xiao Fang', day: 12 }, 'Ah Ming', 3), 'This email already has a life: Xiao Fang · Day 12 in Toronto. This device has: Ah Ming · Day 3. The two won\'t be merged.');
  assert.equal(A.foundText({ ticket: 't', mask: '', name: 'Xiao Fang', day: 0 }, 'Ah Ming', 3), 'This email already has a life: Xiao Fang · No character yet. This device has: Ah Ming · Day 3. The two won\'t be merged.', '那边第 0 天不写「来多伦多第 0 天」');
  assert.equal(A.prevText({ id: 'u1', secret: S1, name: 'Ah Ming', day: 3, t: 1 }), ' (Ah Ming · Day 3)');
  assert.equal(A.staleText({ at: 5, mins: 39 * 1440, day: 40 }, 12), 'The cloud has a different save: Day 40 (saved from another device). This device is on Day 12. The two won\'t be merged, so this device won\'t upload for now.');
  assert.ok(A.staleText({ at: 0, mins: 0, day: 1 }, 12).startsWith('The cloud has no save right now'), '云端被清空了不能说「第 1 天」');
});

test('每一句话界面上都用到了（没有写了不显示的）', async () => {
  const { acct: A } = await load();
  const ui = ['acct.ts', 'AccountDoor.tsx', join('phone', 'Account.tsx')].map((f) => readFileSync(join(ROOT, f), 'utf8')).join('\n');
  const unused = Object.keys(A.ACCT_TEXT).filter((k) => !new RegExp(`\\b(T|ACCT_TEXT)\\.${k}\\b`).test(ui));
  assert.deepEqual(unused, []);
});

test('提醒短信：第 2 天起、邮箱开了、没绑，只发一次，话按裁定 17', async () => {
  const M = await load(), before = M.store.get().sms.length;
  assert.equal(M.acct.checkNudge(), true);
  const sms = M.store.get().sms[0];
  assert.equal(sms.from, 'System message');
  assert.equal(sms.text, 'Day 3 in Toronto. The key to this life lives only on this device, and clearing your browser loses it for good. Link an email and you can get it back after a new phone or a cleared cache: Phone → Settings → Account. You can keep playing without one.');
  assert.equal(kv.get('szlife3d_acctnudge'), 'u1', '记的是账号的号');
  assert.equal(M.acct.checkNudge(), false, '第二次不发');
  assert.equal(M.store.get().sms.length, before + 1);
});

test('绑邮箱：地址先在本机整理；发出去的是整理过的；等回话时不让连点', async () => {
  const { acct: A } = await load(), n = ws().sent.length;
  A.askCode('不是邮箱', 'bind');
  assert.equal(A.getAcct().err?.msg, 'That email doesn\'t look right. Check it again'); assert.equal(sentOf('acct.code', n).length, 0, '不像邮箱的不发');
  A.askCode('  Q.Ming@QQ.com ', 'bind');
  assert.deepEqual(sentOf('acct.code', n), [{ t: 'acct.code', email: 'q.ming@qq.com' }]);
  assert.equal(A.getAcct().busy, true); assert.equal(A.getAcct().err, null);
  A.askCode('q.ming@qq.com', 'bind'); assert.equal(sentOf('acct.code', n).length, 1, '等回话时第二下不发');
  deliver({ t: 'acct.sent', mask: 'q***@qq.com', wait: 60, ttl: 600, dev: true });
  const s = A.getAcct();
  assert.equal(s.step, 'sent'); assert.equal(s.to, 'q***@qq.com'); assert.equal(s.dev, true); assert.equal(s.busy, false); assert.equal(s.email, 'q.ming@qq.com');
});

test('验码：6 位数字（全角也认）；错了显示服务器的原话；对了显示「绑好了」和打码的地址', async () => {
  const { acct: A } = await load(), n = ws().sent.length;
  A.submitCode('q.ming@qq.com', '12a', 'bind');
  assert.equal(A.getAcct().err?.msg, 'The code is 6 digits'); assert.equal(sentOf('acct.verify', n).length, 0);
  A.submitCode('q.ming@qq.com', ' ４８３９２０ ', 'bind');
  assert.deepEqual(sentOf('acct.verify', n), [{ t: 'acct.verify', email: 'q.ming@qq.com', code: '483920', why: 'bind' }]);
  deliver({ t: 'acct.err', why: 'code', msg: 'Wrong code. 4 tries left', left: 4 });
  assert.equal(A.getAcct().err?.msg, 'Wrong code. 4 tries left'); assert.equal(A.getAcct().step, 'sent', '错了还在输验证码那一步');
  A.submitCode('q.ming@qq.com', '483921', 'bind');
  deliver({ t: 'acct.ok', mask: 'q***@qq.com' });
  const s = A.getAcct();
  assert.equal(s.mask, 'q***@qq.com'); assert.equal(s.done, true); assert.equal(s.step, 'idle'); assert.equal(s.err, null);
  const M = await load(); assert.equal(M.acct.checkNudge(), false, '绑了就不提醒');
});

test('邮箱里是另一个角色：本机有角色时只显示、不自己换；「先不换」回到开头', async () => {
  const { acct: A } = await load(), n = ws().sent.length;
  deliver({ t: 'acct.found', ticket: 'T1', mask: 'x***@qq.com', name: 'Xiao Fang', day: 12 });
  assert.equal(A.getAcct().step, 'found'); assert.equal(A.getAcct().found?.name, 'Xiao Fang');
  assert.equal(sentOf('acct.enter', n).length, 0, '本机有角色：等玩家点「换成邮箱里的」');
  A.backToStart();
  assert.equal(A.getAcct().step, 'idle'); assert.equal(A.getAcct().found, null); assert.equal(A.getAcct().email, '');
});

test('换成邮箱里的：云端不收这台的进度（save.stale）就不换，说清楚先选哪一份', async () => {
  const M = await load(), A = M.acct, n = ws().sent.length;
  deliver({ t: 'acct.found', ticket: 'T2', mask: 'x***@qq.com', name: 'Xiao Fang', day: 12 });
  A.enterFound();
  assert.equal(sentOf('save.put', n).length, 1, '先传一次云存档'); assert.equal(sentOf('acct.enter', n).length, 0, '没等到 save.ok 不换');
  if (WIRED) assert.equal(sentOf('save.put', n)[0].base, 0, '接上以后：上传带着这台设备记着的版本号');
  saveReply(M, { t: 'save.stale', at: 99, mins: 40 * 1440 });
  assert.equal(sentOf('acct.enter', n).length, 0);
  assert.equal(A.getAcct().err?.msg, 'The cloud and this device don\'t match. Pick which one to keep above, then switch.');
  assert.equal(M.sync.saveBlocked(), true);
  A.enterFound(); assert.equal(sentOf('save.put', n).length, 1, '停着不上传的时候连试都不试');
  M.sync.clearToken(); assert.equal(M.sync.saveBlocked(), false);
});

test('换成邮箱里的：服务器 10 秒不回存档的话就不换', async () => {
  const M = await load(), A = M.acct, n = ws().sent.length;
  mock.timers.enable({ apis: ['setTimeout'] });
  try {
    A.enterFound();
    assert.equal(sentOf('save.put', n).length, 1); assert.equal(A.getAcct().busy, true);
    mock.timers.tick(9999); assert.equal(A.getAcct().busy, true);
    mock.timers.tick(1);
    assert.equal(A.getAcct().busy, false); assert.equal(A.getAcct().err?.msg, 'This device\'s progress hasn\'t uploaded yet, so no switch for now. Try again in a bit');
    saveReply(M, { t: 'save.ok', at: 120 });
    assert.equal(sentOf('acct.enter', n).length, 0, '来晚了的 save.ok 不会再把它换过去');
  } finally { mock.timers.reset(); }
});

test('换成邮箱里的：进度传上去了才拿票换；换过去以后原来这段记成「原来那段人生」', async () => {
  const M = await load(), A = M.acct, n = ws().sent.length, r0 = loc.reloads;
  A.enterFound();
  if (WIRED) assert.equal(sentOf('save.put', n)[0].base, 120, '接上以后：上一条里来晚了的 save.ok 也记下了版本号');
  saveReply(M, { t: 'save.ok', at: 130 });
  const e = sentOf('acct.enter', n);
  assert.equal(e.length, 1); assert.equal(e[0].ticket, 'T2'); assert.match(String(e[0].secret), /^[0-9a-f]{32}$/, '这台设备新生成的 128 位钥匙');
  const key = String(e[0].secret);
  deliver({ t: 'acct.in', id: 'u2' });
  assert.deepEqual(idNow(), { id: 'u2', secret: key }, '本机换成了那个账号和新钥匙');
  assert.equal(kv.has('szlife3d_v1'), false, '本机存档清掉了，刷新以后从云端拉');
  assert.equal(kv.has('szlife3d_saveat'), false, '上一个账号的版本号不带过去');
  assert.equal(loc.reloads, r0 + 1);
  const prev = M.rules.prevOf(kv.get('szlife3d_prev'));
  assert.equal(prev?.id, 'u1'); assert.equal(prev?.secret, S1); assert.equal(prev?.name, 'Ah Ming'); assert.equal(prev?.day, 3);
  assert.equal(A.getAcct().prev?.id, 'u1');
});

test('换回去：这一页已经不存档了（刚换过号）就不换，免得这段进度没传上去', async () => {
  const { acct: A } = await load(), n = ws().sent.length, r0 = loc.reloads;
  A.backToPrev();
  assert.equal(sentOf('save.put', n).length, 0); assert.equal(loc.reloads, r0);
  assert.equal(A.getAcct().err?.msg, 'This device\'s progress hasn\'t uploaded yet, so no switch for now. Try again in a bit');
});

test('换回去：本机没有角色时直接换过去（没有要先传的进度），现在这个号不记成「原来那段」', async () => {
  const M = await load(), A = M.acct, n = ws().sent.length, r0 = loc.reloads;
  M.store.set({ created: false });
  A.backToPrev();
  assert.equal(sentOf('save.put', n).length, 0);
  assert.equal(loc.reloads, r0 + 1);
  assert.deepEqual(idNow(), { id: 'u1', secret: S1 }, '换回了原来那个号和它的钥匙');
  assert.equal(kv.has('szlife3d_prev'), false); assert.equal(A.getAcct().prev, null);
  A.backToPrev(); assert.equal(loc.reloads, r0 + 1, '没有可换回的就什么都不做');
});

test('找回卡片（本机还没有角色）：找到了直接换过去，不先传存档、不多问', async () => {
  const M = await load(), A = M.acct, n = ws().sent.length, r0 = loc.reloads;
  M.store.set({ created: false });
  A.askCode('q.ming@qq.com', 'find');
  deliver({ t: 'acct.sent', mask: 'q***@qq.com', wait: 60, ttl: 600 });
  A.submitCode(A.getAcct().email, '483920', 'find');
  assert.deepEqual(sentOf('acct.verify', n), [{ t: 'acct.verify', email: 'q.ming@qq.com', code: '483920', why: 'find' }]);
  deliver({ t: 'acct.found', ticket: 'T3', mask: 'q***@qq.com', name: 'Xiao Fang', day: 12 });
  assert.equal(sentOf('save.put', n).length, 0);
  const e = sentOf('acct.enter', n); assert.equal(e.length, 1); assert.equal(e[0].ticket, 'T3');
  deliver({ t: 'acct.in', id: 'u9' });
  assert.deepEqual(idNow(), { id: 'u9', secret: String(e[0].secret) }); assert.equal(loc.reloads, r0 + 1);
  assert.equal(kv.has('szlife3d_prev'), false, '本机没有角色，没有「原来那段」可记');
});

test('找回卡片：邮箱没绑过角色时显示服务器的原话，回到输邮箱那一步', async () => {
  const { acct: A } = await load();
  deliver({ t: 'acct.err', why: 'none', msg: 'No character is linked to this email yet. Did you use a different email back then?' });
  assert.equal(A.getAcct().step, 'idle'); assert.equal(A.getAcct().err?.msg, 'No character is linked to this email yet. Did you use a different email back then?');
});

test('用云端的：删本机存档、刷新；用这台的：下一次上传带 force', async () => {
  const M = await load(), r0 = loc.reloads;
  kv.set('szlife3d_v1', '{"created":true}');
  M.acct.takeCloud();
  assert.equal(kv.has('szlife3d_v1'), false); assert.equal(loc.reloads, r0 + 1); assert.equal(M.store.savingStopped(), true, '刷新前这一页不再存档');
  M.sync.gotSave({ t: 'save.stale', at: 7, mins: 100 }); assert.equal(M.sync.saveBlocked(), true);
  M.acct.keepLocal();
  assert.equal(M.sync.saveBlocked(), false, '点了「用这台的」就不再拦');
});

test('被退出以后：提醒不发；「重新登录」清掉钥匙和本机存档，回到开头', async () => {
  const M = await load(), r0 = loc.reloads;
  if (WIRED) ws().onclose!({ code: 4001 }); else (M.net.hooks as typeof M.net.hooks & AcctHooks).kicked!();
  assert.equal(M.acct.getAcct().kicked, true);
  assert.equal(M.acct.checkNudge(), false);
  kv.set('szlife3d_id', JSON.stringify({ id: 'u1', secret: S1 })); kv.set('szlife3d_v1', '{}'); kv.set('szlife3d_saveat', '5');
  M.acct.backAsGuest();
  assert.equal(kv.has('szlife3d_id'), false); assert.equal(kv.has('szlife3d_v1'), false); assert.equal(kv.has('szlife3d_saveat'), false);
  assert.equal(loc.reloads, r0 + 1);
});

test('总装以后：welcome 带的账号情况、存档的版本号、4001 都经过 net.ts 自己送到', { skip: !WIRED && 'net.ts 还没接上账号这一块（总装的人改完以后这一条才跑）' }, async () => {
  const src = readFileSync(join(ROOT, 'net.ts'), 'utf8');
  assert.match(src, /hooks\.kicked\?\.\(\)/); assert.match(src, /hooks\.saved\?\.\(/);
  assert.match(src, /saveWelcome\(/); assert.match(src, /\.\.\.saveBase\(\)/); assert.match(src, /saveBlocked\(\)/);
  assert.match(src, /Log in again under Phone → Settings → Account/);
});

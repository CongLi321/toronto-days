// 管理后台的连接：断线时点的操作怎么排队，超时以后不能再悄悄补发。运行：npm test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Link, type Sock } from './admin/link';

/** 假的 WebSocket：记下发出去的东西，由测试决定什么时候“连上”、什么时候回话 */
class Fake implements Sock {
  readyState = 0; sent: Record<string, unknown>[] = [];
  onopen: (() => void) | null = null; onmessage: ((e: { data: unknown }) => void) | null = null; onclose: (() => void) | null = null; onerror: (() => void) | null = null;
  send(data: string) { this.sent.push(JSON.parse(data)); }
  close() { this.readyState = 3; this.onclose?.(); }
  up() { this.readyState = 1; this.onopen?.(); }
  answer(rid: unknown, more: Record<string, unknown> = {}) { this.onmessage?.({ data: JSON.stringify({ t: 'admin', rid, ok: true, ...more }) }); }
}
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
const TOKEN = 'unit-test-token-0123456789';

test('after sign-in the link sends only the session and handles server expiry', async () => {
  const sock = new Fake();
  let expired = false;
  const link = new Link('ws://x', TOKEN, () => {}, () => { expired = true; }, () => sock);
  sock.up();
  const login = link.call('session.open');
  sock.answer(sock.sent[0].rid, { op: 'session.open', session: 'td-session.example' });
  await login;
  const stats = link.call('stats');
  assert.equal(sock.sent[1].token, 'td-session.example');
  sock.answer(sock.sent[1].rid, { ok: false, expired: true });
  await stats;
  assert.equal(expired, true);
  link.close();
});

test('后台连接：断线时点的操作，等到超时就作废，连上以后不会再补发', async () => {
  const socks: Fake[] = [], states: string[] = [];
  const link = new Link('ws://x', TOKEN, (s) => states.push(s), () => {}, () => { const f = new Fake(); socks.push(f); return f; });
  const late = await link.call('ban', { user: 'u1' }, 30); /* 连接一直没通：30 毫秒后报失败 */
  assert.equal(late.ok, false); assert.equal(late.msg, 'Can\'t reach the server');
  const fresh = link.call('mute', { user: 'u2', hours: 2 }, 500); /* 这一个还在等 */
  socks[0].up();
  assert.deepEqual(socks[0].sent.map((m) => m.op), ['mute'], '已经报了失败的那次封号，不能在连上以后发出去');
  assert.equal(socks[0].sent[0].token, TOKEN); assert.equal(socks[0].sent[0].user, 'u2'); assert.deepEqual(states, ['on']);
  socks[0].answer(socks[0].sent[0].rid, { user: { id: 'u2' } });
  const r = await fresh; assert.equal(r.ok, true); assert.deepEqual(r.user, { id: 'u2' });
  link.close(); assert.equal(socks.length, 1, '退出以后不再重连');
});

test('后台连接：参数盖不掉口令和操作名；连着两次没回应就当登录失效；退出以后不再发', async () => {
  const socks: Fake[] = []; let dead = 0;
  const link = new Link('ws://x', TOKEN, () => {}, () => { dead++; }, () => { const f = new Fake(); socks.push(f); return f; });
  socks[0].up();
  const first = link.call('users', { t: 'hello', token: 'x', op: 'deluser', rid: 'zzz', q: 'Ah Ming' }, 20);
  const m = socks[0].sent[0];
  assert.deepEqual([m.t, m.token, m.op, m.q], ['admin', TOKEN, 'users', 'Ah Ming']); assert.notEqual(m.rid, 'zzz');
  assert.equal((await first).msg, 'The server didn\'t respond'); assert.equal(dead, 0, '一次没回应还不算');
  assert.equal((await link.call('users', {}, 20)).msg, 'The server didn\'t respond'); assert.equal(dead, 1, '连着两次没回应：登录失效');
  /* 回了话就重新数 */
  const ok = link.call('stats', {}, 200); socks[0].answer(socks[0].sent[2].rid); assert.equal((await ok).ok, true);
  assert.equal((await link.call('users', {}, 20)).ok, false); assert.equal(dead, 1);
  link.close(); assert.equal((await link.call('users')).msg, 'Logged out'); assert.equal(socks[0].sent.length, 4);
  await wait(5);
});

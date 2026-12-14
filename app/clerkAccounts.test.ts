import test from 'node:test';
import assert from 'node:assert/strict';
import { exportJWK, generateKeyPair, SignJWT } from 'jose';
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { createClerkAccounts } from '../server/clerk.mjs';
import { createAccounts } from '../server/accounts.mjs';

const origin = 'https://game.example.test';

test('only a valid session from this game can reach Convex', async t => {
  const {privateKey, publicKey} = await generateKeyPair('RS256');
  const jwk = { ...await exportJWK(publicKey), kid: 'local-test', alg: 'RS256' };
  const mockIssuer = createServer((_req, res) => res.end(JSON.stringify({keys: [jwk]})));
  await new Promise<void>(resolve => mockIssuer.listen(0, '127.0.0.1', resolve));
  t.after(() => { mockIssuer.closeAllConnections(); mockIssuer.close(); });
  const issuer = 'http://127.0.0.1:' + (mockIssuer.address() as AddressInfo).port;
  const env = { CLERK_ISSUER: issuer, HOODHI_CONVEX_SITE: 'https://db.example.test', HOODHI_GAME_KEY: 'test-service-key', ALLOWED_ORIGINS: origin };
  const signed = (claims = {}, ttl = '1m') => new SignJWT({ sub: 'user_123', sid: 'sess_123', azp: origin, ...claims })
    .setProtectedHeader({ alg: 'RS256', kid: 'local-test' }).setIssuer(issuer).setNotBefore('0s').setExpirationTime(ttl).sign(privateKey);
  const requests: RequestInit[] = [];
  const resolve = createClerkAccounts(env, {
    request: async (_input, opts) => {
      requests.push(opts!);
      return Response.json({ status: 'linked', playerId: 'playerA' });
    },
  })!;
  for (const token of ['invalid', await signed({ azp: 'https://elsewhere.test' }), await signed({ sts: 'pending' }), await signed({}, '-1m')]) {
    await assert.rejects(() => resolve(token, 'playerA'));
  }
  assert.equal(requests.length, 0);
  assert.deepEqual(await resolve(await signed(), 'playerA'), { playerId: 'playerA' });
  const email = { hoodhi_email: 'Mira@example.test', hoodhi_email_verified: true };
  assert.deepEqual(await resolve(await signed(email), 'playerA'), { playerId: 'playerA', email: 'mira@example.test' });
  assert.deepEqual(await resolve(await signed({ ...email, hoodhi_email_verified: false }), 'playerA'), { playerId: 'playerA', email: null });
  assert.deepEqual(JSON.parse(String(requests[0].body)), { clerkSubject: 'user_123', playerId: 'playerA' });
  assert.equal(new Headers(requests[0].headers).get('authorization'), 'Bearer test-service-key');
});

test('Clerk registration preserves the guest and a returning player uses the existing one-time switch ticket', async () => {
  const a = { id: 'a', name: 'First' }, b = { id: 'b', name: 'Second' };
  const messages: Record<string, unknown>[] = [];
  const accounts = createAccounts({ db: { users: { a, b } }, clerk: async () => ({ playerId: 'a', email:'player@example.test' }), send: (_ws, m) => messages.push(m) });
  const socket = { ip: '127.0.0.1' };
  await accounts.clerk(socket, a, { token: 'fixture' });
  assert.deepEqual(messages.pop(), { t: 'acct.clerk.ok' });
  await accounts.clerk(socket, a, { token: 'fixture', attempt: 'current-opening' });
  assert.deepEqual(messages.pop(), { t: 'acct.clerk.ok', attempt: 'current-opening' });
  assert.equal(accounts.view(a).clerkLinked, true);
  await accounts.clerk(socket, b, { token: 'fixture' });
  const found = messages.pop()!;
  assert.equal(found.t, 'acct.found');
  assert.equal(found.provider, 'clerk');
  assert.equal(found.name, 'First');
  assert.equal(accounts.ownerEmail('a'),'player@example.test');
  assert.equal(accounts.ownerEmail('b'),null);
  assert.equal(JSON.stringify(accounts.view(a)).includes('player@example.test'),false);
  await accounts.enter(socket, b, { ticket: found.ticket, secret: 'fixture-device-key-123' });
  assert.deepEqual(messages.pop(), { t: 'acct.in', id: 'a' });
  await accounts.enter(socket, b, { ticket: found.ticket, secret: 'fixture-device-key-234' });
  assert.equal(messages.pop()?.why, 'ticket');
});

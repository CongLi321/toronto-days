import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { adminAuth } from './adminAuth.mjs';
import { readCredentials } from './adminops.mjs';

const initial = 'initial-owner-for-tests', next = 'updated owner for tests', mod = 'moderator-for-tests';
const { creds } = readCredentials({ ADMIN_TOKEN: initial, MOD_TOKENS: 'Helper:' + mod });
function directory(t) {
  const dir = mkdtempSync(join(tmpdir(), 'td-owner-test-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  return dir;
}

test('sessions expire and logout revokes just the selected session', async t => {
  let time = 0;
  const auth = adminAuth(directory(t), creds, () => time, []);
  const actor = await auth.identify(initial);
  const one = auth.issue(actor), two = auth.issue(actor);
  assert.notEqual(one, two);
  auth.revoke(one);
  assert.equal(await auth.identify(one), null);
  assert.equal((await auth.identify(two)).role, 'owner');
  time += 8 * 3600000;
  assert.equal(await auth.identify(two), null);
});

test('rotation requires current password and survives restart without a fallback login', async t => {
  const dir = directory(t);
  const auth = adminAuth(dir, creds, Date.now, []);
  const session = auth.issue(await auth.identify(initial));
  const other = auth.issue(await auth.identify(initial));
  const helper = auth.issue(await auth.identify(mod));
  assert.ok(await auth.change(helper, initial, next));
  assert.ok(await auth.change(session, 'wrong', next));
  assert.ok(await auth.change(session, initial, mod));
  assert.ok(await auth.change(session, initial, 'too short'));
  assert.equal(await auth.change(session, initial, next), '');
  for (const value of [session, other, initial]) assert.equal(await auth.identify(value), null);
  assert.equal((await auth.identify(helper)).role, 'mod');
  assert.ok(!readFileSync(join(dir, 'owner-password.json'), 'utf8').includes(next));
  const restarted = adminAuth(dir, creds, Date.now, []);
  assert.equal(await restarted.identify(initial), null);
  assert.equal((await restarted.identify(next)).role, 'owner');
  const fresh = restarted.issue(await restarted.identify(next));
  assert.equal(await restarted.change(fresh, next, 'third password for tests'), '');
  assert.equal(await restarted.identify(next), null);
});

test('a damaged verifier keeps the bootstrap password disabled', async t => {
  const dir = directory(t), warnings = [];
  writeFileSync(join(dir, 'owner-password.json'), '{}');
  const auth = adminAuth(dir, creds, Date.now, warnings);
  assert.equal(await auth.identify(initial), null);
  assert.ok(warnings.length);
});

import test from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { citySocial, STARTING_VIEWS, SHARE_BONUS } from '../server/citySocial.mjs';
import { creditedSave } from '../server/accountCredit.mjs';
import { receiveTestFunds, collectShareBonus, exportSave, get, importSave, resetGame, set } from './store';

test('openings, reconnects, referrals and successful device shares use one daily award', () => {
  const db = { users: { a: { id: 'a' }, b: { id: 'b' } }, gameViews: 0 };
  let n = 0, day = '2026-11-30';
  const options = { newCode: () => String(++n).padStart(16, '0'), day: () => day, save: () => {}, notify: () => {} };
  assert.equal(SHARE_BONUS, 100);
  let city = citySocial(db, options);
  assert.equal(db.gameViews, STARTING_VIEWS);
  const a = {}, page = randomUUID();
  const own = city.open(a, db.users.a, { page });
  assert.ok(own);
  assert.equal(db.gameViews, 5001);
  assert.equal(city.open(a, db.users.a, { page: randomUUID() }), null);
  city.open({}, db.users.a, { page, ref: own.code });
  assert.equal(db.gameViews, 5001);
  const same = city.open({}, db.users.a, { page: randomUUID(), ref: own.code });
  assert.ok(same); assert.equal(same.total, 0);
  city.open({}, db.users.b, { page: randomUUID(), ref: own.code });
  city.shared(a, db.users.a, { code: own.code });
  city = citySocial(db, options);
  const again = {}, restored = city.open(again, db.users.a, { page });
  assert.ok(restored); assert.equal(restored.total, SHARE_BONUS); assert.equal(restored.code, own.code);
  day = '2026-12-01'; city.shared(again, db.users.a, { code: own.code });
  assert.equal(city.open({}, db.users.a, { page })?.total, SHARE_BONUS * 2);
  assert.equal(db.gameViews, 5003);
});

test('collecting a bonus updates cash and ledger once across save and restore', () => {
  resetGame(); set({ created: true, money: 120 });
  assert.ok(collectShareBonus(50)); assert.equal(get().money, 170);
  assert.equal(get().ledger[0].note, 'Sharing bonus');
  const saved = exportSave(); resetGame(); assert.ok(importSave(saved));
  assert.equal(collectShareBonus(50), false); assert.equal(get().money, 170);
  assert.ok(collectShareBonus(100)); assert.equal(get().money, 220);
});

test('test funds preserve existing cash and reconcile a stale tab and a cloud restore once', () => {
  resetGame(); set({ created: true, name: 'Test player', money: 1955 });
  const before = exportSave(), amount = 50_000_000;
  assert.equal(creditedSave(before, 0), before);
  const funded = creditedSave(before, amount);
  assert.equal(creditedSave(funded, amount), funded);
  assert.equal(creditedSave(before, amount), funded);
  const olderClient = JSON.parse(funded); delete olderClient.testFundsPaid;
  assert.equal(JSON.parse(creditedSave(JSON.stringify(olderClient), amount)).money, 50_001_955);
  assert.ok(receiveTestFunds(amount)); assert.equal(get().money, 50_001_955);
  assert.equal(get().ledger[0].note, 'Testing funds');
  assert.equal(receiveTestFunds(amount), false);
  resetGame(); assert.ok(importSave(funded)); assert.equal(receiveTestFunds(amount), false);
  assert.equal(get().money, 50_001_955);
});

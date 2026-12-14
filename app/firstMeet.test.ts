import test from 'node:test';
import assert from 'node:assert/strict';
import { STARTER, starterTask } from './data';
import { metPlayer, startAtSquare } from './firstMeet';
import { claimStarter, cleanSave, createCharacter, exportSave, get, hit, resetGame, set, skipFirstMeet } from './store';

const avatar = { name: 'FirstDay', look: 0, traits: [], dream: 'house', start: 'baishizhou', socialStart: true };
const person = (id: string) => ({ id, name: id, look: 0 });
const text = (from: string, to: string) => ({ from, to, kind: 'text' as const });

test('ordinary arrivals and referrals start together, destination and invitation links keep control', () => {
  for (const search of ['', '?ref=friend', '?utm_source=launch']) assert.equal(startAtSquare(search), true);
  for (const key of ['party', 'meet', 'invite', 'visit', 'game', 'room', 'arcade', 'billboard', 'billboardAd', 'exhibit', 'lap']) {
    assert.equal(startAtSquare('?ref=friend&' + key + '=first'), false, key);
  }
});

test('one real conversation needs text both ways with the same player', () => {
  const out = text('me', 'a'), reply = text('a', 'me');
  assert.equal(metPlayer('me', { a: [out], b: [text('b', 'me')] }, []), false);
  assert.equal(metPlayer('me', { a: [out, { ...reply, kind: 'sys' }] }, []), false);
  assert.equal(metPlayer('me', { me: [text('me', 'me')] }, []), false);
  assert.equal(metPlayer(undefined, { a: [out, reply] }, []), false);
  assert.equal(metPlayer('me', { a: [reply, out] }, []), true);
});

test('an accepted plan counts for either player, a pending invitation does not', () => {
  const host = person('host'), guest = person('guest');
  assert.equal(metPlayer(host.id, {}, [{ host, guest: null }]), false);
  assert.equal(metPlayer(host.id, {}, [{ host, guest: host }]), false);
  assert.equal(metPlayer('other', {}, [{ host, guest }]), false);
  for (const id of [host.id, guest.id]) assert.equal(metPlayer(id, {}, [{ host, guest }]), true);
});

test('new welcome task survives saves, ignores neighbour actions, pays once, and keeps the full ladder length', () => {
  resetGame(); createCharacter(avatar, true);
  assert.equal(get().seenIntro, true);
  const cash = get().money;
  hit('friend'); hit('talk');
  assert.equal(get().starter.ready, false);
  hit('meetPlayer'); skipFirstMeet();
  const saved = cleanSave(JSON.parse(exportSave())).starter!;
  assert.deepEqual(saved, { step: 0, ready: true, path: 'square' });
  claimStarter(); claimStarter();
  assert.equal(get().money, cash + 100);
  assert.equal(starterTask(get().starter).id, 'eat');
  const steps = STARTER.map((_, step) => starterTask({ ...saved, step }).id);
  assert.deepEqual(steps, ['meetPlayer', ...STARTER.filter(t => t.id !== 'friend').map(t => t.id)]);
  assert.equal(starterTask({ ...saved, step: STARTER.length }), undefined);
});

test('skipping works offline, advances only once and pays nothing', () => {
  resetGame(); createCharacter(avatar, true);
  const { money, xp } = get();
  skipFirstMeet(); skipFirstMeet(); hit('meetPlayer'); claimStarter();
  assert.equal(get().money, money); assert.equal(get().xp, xp);
  assert.deepEqual(get().starter, { step: 1, ready: false, path: 'square' });
});

test('old saves keep their exact pending reward and task order', () => {
  resetGame();
  set({ starter: { step: 8, ready: true } });
  const cash = get().money;
  assert.equal(starterTask(get().starter).id, 'friend');
  skipFirstMeet(); claimStarter();
  assert.equal(get().money, cash + STARTER[8].reward);
  assert.deepEqual(get().starter, { step: 9, ready: false });
  assert.equal(starterTask(get().starter).id, 'save');
});

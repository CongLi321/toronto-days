// Elections (server/gov.mjs) and the words on the sheet (GovSheet.tsx): the week, standing, voting, counting, and what a player is sent.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CAND_MAX, GOV_EPOCH, PITCH_MAX, SEATS, TERM_MS, dropUser, freshGov, rollGov, runFor, tally, termEnd, termOf, viewGov, voteFor, winners, withdraw } from '../server/gov.mjs';
import { LEVELS, holderText, untilText } from './govText';
import { cityDayNumber, cityHour } from './realClock';

/* gov.mjs is plain JavaScript: say here what its state looks like */
type SeatState = { holders: string[]; cands: Record<string, { pitch: string; t: number }>; votes: Record<string, string> };
type Gov = { term: number; seats: Record<string, SeatState> };
const fresh = (): Gov => freshGov(T0) as unknown as Gov;
const T0 = (GOV_EPOCH as number) + 3600_000, name = (id: string) => (id.startsWith('x') ? '' : 'Player ' + id);

test('a term is a week that starts on Monday midnight in Toronto; the seats are the ones on the sheet', () => {
  assert.equal(TERM_MS, 7 * 86400_000); assert.equal(cityHour(GOV_EPOCH), 0, 'midnight in Toronto'); assert.equal(((cityDayNumber(GOV_EPOCH) + 3) % 7 + 7) % 7, 0, 'a Monday');
  assert.equal(termOf(GOV_EPOCH), 0); assert.equal(termOf(GOV_EPOCH - 1), -1); assert.equal(termOf(GOV_EPOCH + TERM_MS), 1); assert.equal(termEnd(T0), GOV_EPOCH + TERM_MS);
  assert.deepEqual((SEATS as { id: string }[]).map((s) => s.id).sort(), LEVELS.flatMap((l) => l.seats.map((s) => s[0])).sort(), 'every seat on the sheet can be run for, and nothing else');
  for (const s of SEATS as { id: string; n: number }[]) assert.ok(s.n >= 1 && s.n <= 5);
});

test('older ballots retain city races and retire federal and provincial races', () => {
  const g = fresh();
  runFor(g, 'city', 'mayor', 'More parks', T0);
  voteFor(g, 'voter', 'mayor', 'city');
  for (const id of ['pm', 'mp', 'premier', 'mpp']) {
    g.seats[id] = { holders: ['former'], cands: { former: { pitch: 'Hello', t: T0 } }, votes: { voter: 'former' } };
  }
  const result = rollGov(g, T0);
  assert.equal(result.changed, true);
  assert.deepEqual(Object.keys(result.gov.seats).sort(), ['council', 'mayor', 'trustee']);
  assert.deepEqual(tally(result.gov.seats.mayor), { city: 1 });
  for (const id of ['pm', 'mp', 'premier', 'mpp']) {
    assert.equal(runFor(result.gov, 'city', id, '', T0), 'No such seat');
    assert.equal(voteFor(result.gov, 'voter', id, 'former'), 'No such seat');
  }
  assert.equal(rollGov(result.gov, T0).changed, false);
});

test('standing: one seat at a time, a line of your own, a full ballot is full; withdrawing drops the votes you had', () => {
  const g: Gov = fresh();
  assert.equal(runFor(g, 'a', 'mayor', 'Fix the streetcars', T0), ''); assert.equal(runFor(g, 'a', 'nope', '', T0), 'No such seat');
  assert.equal(g.seats.mayor.cands.a.pitch, 'Fix the streetcars'); assert.equal(runFor(g, 'b', 'mayor', 'x'.repeat(200), T0 + 5), ''); assert.equal(g.seats.mayor.cands.b.pitch.length, PITCH_MAX);
  assert.equal(voteFor(g, 'v1', 'mayor', 'a'), ''); assert.equal(voteFor(g, 'v2', 'mayor', 'a'), '');
  /* a moves to another race: out of the first, and the two votes for them there are gone */
  assert.equal(runFor(g, 'a', 'trustee', 'Bigger', T0 + 9), ''); assert.ok(!('a' in g.seats.mayor.cands)); assert.deepEqual(g.seats.mayor.votes, {}); assert.ok('a' in g.seats.trustee.cands);
  /* changing your line keeps your place in the queue */
  const t1 = g.seats.trustee.cands.a.t; assert.equal(runFor(g, 'a', 'trustee', 'Even bigger', T0 + 99), ''); assert.equal(g.seats.trustee.cands.a.t, t1); assert.equal(g.seats.trustee.cands.a.pitch, 'Even bigger');
  assert.equal(withdraw(g, 'a'), true); assert.equal(withdraw(g, 'a'), false); assert.deepEqual(g.seats.trustee.cands, {});
  for (let k = 0; k < CAND_MAX; k++) assert.equal(runFor(g, 'c' + k, 'council', '', T0 + k), ''); assert.equal(runFor(g, 'late', 'council', '', T0), 'The ballot for this seat is full');
});

test('voting: one vote per seat, which you can move; only for someone who is running', () => {
  const g: Gov = fresh(); runFor(g, 'a', 'mayor', '', T0); runFor(g, 'b', 'mayor', '', T0 + 1);
  assert.equal(voteFor(g, 'v', 'mayor', 'zed'), 'They are not running for this seat'); assert.equal(voteFor(g, 'v', 'mayor', '__proto__'), 'They are not running for this seat'); assert.equal(voteFor(g, 'v', 'x', 'a'), 'No such seat');
  voteFor(g, 'v', 'mayor', 'a'); voteFor(g, 'v', 'mayor', 'a'); assert.deepEqual(tally(g.seats.mayor), { a: 1, b: 0 }); voteFor(g, 'v', 'mayor', 'b'); assert.deepEqual(tally(g.seats.mayor), { a: 0, b: 1 });
  voteFor(g, 'a', 'mayor', 'a'); assert.deepEqual(tally(g.seats.mayor), { a: 1, b: 1 }, 'a candidate may vote, for themselves too');
});

test('counting: most votes win, at least one vote each, ties to whoever stood first; the multi-member seats take the top few', () => {
  const g: Gov = fresh();
  runFor(g, 'a', 'mayor', '', T0); runFor(g, 'b', 'mayor', '', T0 + 1); runFor(g, 'c', 'mayor', '', T0 + 2);
  assert.deepEqual(winners(g.seats.mayor, 1), [], 'nobody voted: nobody wins');
  voteFor(g, 'v1', 'mayor', 'b'); voteFor(g, 'v2', 'mayor', 'c'); assert.deepEqual(winners(g.seats.mayor, 1), ['b'], 'one each: b stood first');
  voteFor(g, 'v3', 'mayor', 'c'); assert.deepEqual(winners(g.seats.mayor, 1), ['c']);
  for (let k = 0; k < 7; k++) { runFor(g, 'm' + k, 'council', '', T0 + k); for (let v = 0; v < k; v++) voteFor(g, `w${k}-${v}`, 'council', 'm' + k); }
  assert.deepEqual(winners(g.seats.council, 5), ['m6', 'm5', 'm4', 'm3', 'm2'], 'the five with the most; m0 has no vote and could not win anyway');
});

test('the week turns over: the winners take their seats for the next week, the ballot is cleared; a week nobody looked elects no one', () => {
  let g: Gov = fresh(); runFor(g, 'a', 'mayor', 'hi', T0); voteFor(g, 'v', 'mayor', 'a');
  let r = rollGov(g, T0 + 1000); assert.equal(r.changed, false); assert.equal(r.gov, g, 'same week: nothing moves');
  r = rollGov(g, T0 + TERM_MS); g = r.gov as unknown as Gov; assert.equal(r.changed, true); assert.equal(g.term, 1); assert.deepEqual(g.seats.mayor.holders, ['a']); assert.deepEqual(g.seats.mayor.cands, {}); assert.deepEqual(g.seats.mayor.votes, {});
  /* next week nobody runs: the mayor's term simply ends */
  r = rollGov(g, T0 + 2 * TERM_MS); g = r.gov as unknown as Gov; assert.deepEqual(g.seats.mayor.holders, [], 'no winner: the seat is open again');
  /* a race, then two weeks without anyone looking: that race's winner would have sat in a week that is already over */
  runFor(g, 'b', 'trustee', '', T0 + 2 * TERM_MS); voteFor(g, 'v', 'trustee', 'b'); r = rollGov(g, T0 + 4 * TERM_MS + 5); assert.deepEqual(r.gov.seats.trustee.holders, []); assert.equal(r.gov.term, 4);
  /* a broken or missing state mends itself */
  for (const bad of [null, undefined, 7, {}, { term: 'x' }, { term: 0, seats: 5 }]) { const m = rollGov(bad as never, T0); assert.equal(m.gov.term, 0); assert.deepEqual(Object.keys(m.gov.seats).sort(), (SEATS as { id: string }[]).map((s) => s.id).sort()); assert.equal(m.changed, true); }
  const half = rollGov({ term: 0, seats: { mayor: { holders: ['z'], cands: {}, votes: {} } } } as never, T0).gov; assert.deepEqual(half.seats.mayor.holders, ['z']); assert.deepEqual(half.seats.trustee, { holders: [], cands: {}, votes: {} });
});

test('what a player is sent: holders and candidates by name, most votes first, their own vote and whether they are running; a deleted player is nowhere', () => {
  const g: Gov = fresh(); runFor(g, 'a', 'mayor', 'one', T0); runFor(g, 'b', 'mayor', 'two', T0 + 1); runFor(g, 'xgone', 'mayor', '', T0 + 2); voteFor(g, 'me', 'mayor', 'b'); g.seats.trustee.holders = ['a', 'xgone'];
  const v = viewGov(g, 'me', name, T0), mayor = v.seats.find((s: { id: string }) => s.id === 'mayor')!, trustee = v.seats.find((s: { id: string }) => s.id === 'trustee')!;
  assert.equal(v.endsAt, GOV_EPOCH + TERM_MS); assert.equal(v.seats.length, (SEATS as unknown[]).length);
  assert.deepEqual(mayor.cands, [{ id: 'b', name: 'Player b', pitch: 'two', votes: 1 }, { id: 'a', name: 'Player a', pitch: 'one', votes: 0 }]); assert.equal(mayor.mine, 'b'); assert.equal(mayor.running, false);
  assert.deepEqual(trustee.holders, [{ id: 'a', name: 'Player a' }]); assert.equal(viewGov(g, 'a', name, T0).seats.find((s: { id: string }) => s.id === 'mayor')!.running, true);
  assert.equal(dropUser(g, 'a'), true); assert.ok(!('a' in g.seats.mayor.cands)); assert.deepEqual(g.seats.trustee.holders, ['xgone']); assert.equal(dropUser(g, 'a'), false);
});

test('the words on the sheet', () => {
  assert.equal(untilText(3 * 86400_000 + 4 * 3600_000 + 59_000), '3 d 4 h'); assert.equal(untilText(5 * 3600_000 + 20 * 60_000), '5 h 20 min'); assert.equal(untilText(12 * 60_000), '12 min'); assert.equal(untilText(-5), '0 min');
  assert.equal(holderText(undefined), 'Open seat'); assert.equal(holderText({ id: 'mayor', n: 1, holders: [], cands: [], mine: '', running: false }), 'Open seat');
  assert.equal(holderText({ id: 'mayor', n: 1, holders: [{ id: 'a', name: 'Ada' }], cands: [], mine: '', running: false }), 'Ada');
  assert.equal(holderText({ id: 'council', n: 5, holders: [{ id: 'a', name: 'Ada' }, { id: 'b', name: 'Bo' }], cands: [], mine: '', running: false }), '2 of 5 seats filled');
});

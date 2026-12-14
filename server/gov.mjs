// Elections (2026-11-29, owner: "they have a government, we have a government system too"; the seats were display-only until now).
// The seats are the ones on the "Who runs Toronto" sheet (app/GovSheet.tsx). Real players run for them and vote; the residents of the game (AI) do neither.
// A term is one week of real time, Monday to Monday in Toronto. During the term anyone may stand for ONE seat and cast one vote per seat;
// when the week turns over, each seat goes to whoever has the most votes (the multi-member seats to the top few), and they hold it for the following week
// while the next race runs. A candidate needs at least one vote to win; a tie goes to whoever stood first.
// Pure logic, no sockets and no files: index.mjs keeps the state in db.gov and calls these; app/gov.test.ts checks them.

/** One week */
export const TERM_MS = 7 * 24 * 3600 * 1000;
/** Monday 2026-11-23, 00:00 in Toronto (EST, UTC−5): where the weeks are counted from */
export const GOV_EPOCH = Date.UTC(2026, 10, 23, 5, 0, 0);
/** The seats: id, and how many people hold it at once (one mayor and multi-member council and trustee ballots) */
export const SEATS = [
  { id: 'mayor', n: 1 }, { id: 'council', n: 5 }, { id: 'trustee', n: 3 },
];
const SEAT = new Map(SEATS.map((s) => [s.id, s]));
/** The longest campaign line, in characters */
export const PITCH_MAX = 80;
/** At most this many people on one ballot */
export const CAND_MAX = 30;

// Compare local calendar weeks so both daylight-saving transitions close at Toronto midnight.
const torontoClock = new Intl.DateTimeFormat('en-CA', {timeZone:'America/Toronto', timeZoneName:'shortOffset'});
const hour = 3600000;
function utcOffset(t) {
  const zone = torontoClock.formatToParts(t).find(part => part.type === 'timeZoneName').value;
  return Number(zone.replace('GMT','')) * hour;
}
const firstMonday = GOV_EPOCH + utcOffset(GOV_EPOCH);
export const termOf = t => Math.floor((t + utcOffset(t) - firstMonday) / TERM_MS);
export function termEnd(t) {
  const localMonday = firstMonday + (termOf(t) + 1) * TERM_MS;
  return localMonday - utcOffset(localMonday + 12 * hour);
}
/** A government with every seat open */
export function freshGov(t) { return { term: termOf(t), seats: Object.fromEntries(SEATS.map((s) => [s.id, { holders: [], cands: {}, votes: {} }])) }; }
/** Make sure the stored state has every seat (a seat added later, or a state from an older version) */
function mend(gov, t) {
  if (!gov || typeof gov !== 'object' || typeof gov.term !== 'number' || !gov.seats || typeof gov.seats !== 'object') return freshGov(t);
  if (Object.keys(gov.seats).some(id => !SEAT.has(id))) {
    const seats = Object.fromEntries(Object.entries(gov.seats).filter(([id]) => SEAT.has(id)));
    gov = { ...gov, seats };
  }
  for (const s of SEATS) { const x = gov.seats[s.id]; if (!x || typeof x !== 'object') gov.seats[s.id] = { holders: [], cands: {}, votes: {} }; else { if (!Array.isArray(x.holders)) x.holders = []; if (!x.cands || typeof x.cands !== 'object') x.cands = {}; if (!x.votes || typeof x.votes !== 'object') x.votes = {}; } }
  return gov;
}
/** How many votes each candidate of a seat has */
export function tally(seat) { const n = {}; for (const c of Object.keys(seat.cands)) n[c] = 0; for (const c of Object.values(seat.votes)) if (Object.hasOwn(n, c)) n[c]++; return n; }
/** Who wins a seat: the candidates with the most votes, at least one each; ties to whoever stood first */
export function winners(seat, n) {
  const votes = tally(seat);
  return Object.keys(seat.cands).filter((c) => votes[c] > 0).sort((a, b) => votes[b] - votes[a] || (seat.cands[a].t || 0) - (seat.cands[b].t || 0) || (a < b ? -1 : 1)).slice(0, n);
}
/**
 * Bring the government up to the present: if one or more terms have ended since it was last looked at, count the finished race (the winners take their seats)
 * and open a new one. A seat nobody won keeps no holder. Returns the (possibly new) state and whether anything changed.
 */
export function rollGov(gov0, t) {
  const gov = mend(gov0, t), now = termOf(t); if (now <= gov.term) return { gov, changed: gov !== gov0 };
  const gap = now - gov.term;
  for (const s of SEATS) { const x = gov.seats[s.id]; x.holders = gap === 1 ? winners(x, s.n) : []; /* nobody looked for more than a week: the race that ran then elected no one for THIS week */ x.cands = {}; x.votes = {}; }
  gov.term = now; return { gov, changed: true };
}
/** Stand for a seat. One seat at a time: standing for another withdraws you from the first (and the votes you had there are gone). Returns '' or why not */
export function runFor(gov, uid, seatId, pitch, t) {
  const s = SEAT.get(seatId); if (!s) return 'No such seat';
  const x = gov.seats[seatId];
  if (!Object.hasOwn(x.cands, uid) && Object.keys(x.cands).length >= CAND_MAX) return 'The ballot for this seat is full';
  withdraw(gov, uid, seatId);
  x.cands[uid] = { pitch: String(pitch || '').slice(0, PITCH_MAX), t: Object.hasOwn(x.cands, uid) ? x.cands[uid].t : t };
  return '';
}
/** Withdraw from every race (or from every race but `except`); votes cast for you there are dropped */
export function withdraw(gov, uid, except = '') {
  let any = false;
  for (const s of SEATS) { if (s.id === except) continue; const x = gov.seats[s.id]; if (!Object.hasOwn(x.cands, uid)) continue; delete x.cands[uid]; for (const [v, c] of Object.entries(x.votes)) if (c === uid) delete x.votes[v]; any = true; }
  return any;
}
/** Vote for a candidate of a seat: one vote per seat, which you may move. Returns '' or why not */
export function voteFor(gov, uid, seatId, cand) {
  const s = SEAT.get(seatId); if (!s) return 'No such seat';
  const x = gov.seats[seatId]; if (typeof cand !== 'string' || !Object.hasOwn(x.cands, cand)) return 'They are not running for this seat';
  x.votes[uid] = cand; return '';
}
/** A player is gone (account deleted, banned): out of every race, their votes dropped, their seats vacated */
export function dropUser(gov, uid) {
  let any = withdraw(gov, uid);
  for (const s of SEATS) { const x = gov.seats[s.id]; if (Object.hasOwn(x.votes, uid)) { delete x.votes[uid]; any = true; } const k = x.holders.indexOf(uid); if (k >= 0) { x.holders.splice(k, 1); any = true; } }
  return any;
}
/** What a player is sent: for each seat who holds it, who is running (with their line and their votes, most votes first), whom this player voted for and whether they are running themselves */
export function viewGov(gov, uid, nameOf, t) {
  return { term: gov.term, endsAt: termEnd(t), seats: SEATS.map((s) => {
    const x = gov.seats[s.id], votes = tally(x);
    return { id: s.id, n: s.n, holders: x.holders.map((id) => ({ id, name: nameOf(id) })).filter((h) => h.name),
      cands: Object.keys(x.cands).map((id) => ({ id, name: nameOf(id), pitch: x.cands[id].pitch || '', votes: votes[id], t: x.cands[id].t || 0 })).filter((c) => c.name).sort((a, b) => b.votes - a.votes || a.t - b.t).map(({ t: _t, ...c }) => c),
      mine: Object.hasOwn(x.votes, uid) ? x.votes[uid] : '', running: Object.hasOwn(x.cands, uid) };
  }) };
}

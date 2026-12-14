// Phone mini-game rooms (Tic-Tac-Toe, Connect Four, Toronto Pairs) opened from an invite link.
// Memory only, nothing is written to disk. The server does not know the rules: it keeps who sits in which seat
// and the list of moves this round, and hands that list to the (at most two) members. Both phones replay the list
// through the same rules (app/miniGames.ts), so a move that is not allowed is ignored the same way on both sides.
// Everything here is plain functions over a Map so it can be tested without a server.

export const MINI_GAMES = ['ttt', 'c4', 'mem'];
export const MINI_CODE = /^[A-HJKMNP-Z2-9]{6}$/;
/** Largest move number any game uses (Connect Four has 42 cells; moves are a cell or a column) */
export const MINI_MAX_I = 41;
/** Moves kept per round. Tic-Tac-Toe needs 9, Connect Four 42; pairs can take longer because misses count too */
export const MINI_MAX_MOVES = 160;
/** A room nobody has touched for this long is dropped */
export const MINI_IDLE_MS = 30 * 60e3;
/** Rooms one player can sit in at once, and rooms the whole server keeps */
export const MINI_PER_USER = 3, MINI_MAX_ROOMS = 2000;
/** Rematches per room (a room is for one sitting, not forever) */
export const MINI_MAX_ROUNDS = 50;

const isCode = (v) => typeof v === 'string' && MINI_CODE.test(v);

export function createMiniRooms() {
  /** code → { code, game, seats: [uid | '', uid | ''], round, moves: [[seat, i], …], t } */
  const rooms = new Map();
  const seatOf = (r, uid) => (r.seats[0] === uid ? 1 : r.seats[1] === uid ? 2 : 0);
  const mineOf = (uid) => [...rooms.values()].filter((r) => seatOf(r, uid));

  /** Drops rooms nobody has touched for a while. Returns how many went */
  function sweep(now) { let n = 0; for (const [code, r] of rooms) if (now - r.t > MINI_IDLE_MS) { rooms.delete(code); n++; } return n; }

  /**
   * Sit down in a room; opens it if it does not exist yet. Coming back to a room you are already in is fine (reconnects).
   * `left` is a room this player was moved out of to make space (it still has someone in it, who should be told), or null.
   * On failure only `fail` is set: 'bad' (not a code / not a game), 'full' (two players already), 'busy' (the server is out of rooms).
   * @returns {{ room?: any, left?: any, fail?: string }}
   */
  function join(uid, m, now) {
    if (typeof uid !== 'string' || !uid || !m || typeof m !== 'object' || !isCode(m.code)) return { fail: 'bad' };
    let r = rooms.get(m.code);
    if (r && now - r.t > MINI_IDLE_MS) { rooms.delete(m.code); r = undefined; }
    if (r) {
      if (seatOf(r, uid)) { r.t = now; return { room: r }; }
      const free = r.seats.indexOf(''); if (free < 0) return { fail: 'full' };
      const left = leaveOldest(uid); r.seats[free] = uid; r.t = now; return { room: r, left };
    }
    if (typeof m.game !== 'string' || !MINI_GAMES.includes(m.game)) return { fail: 'bad' };
    if (rooms.size >= MINI_MAX_ROOMS && !sweep(now) && rooms.size >= MINI_MAX_ROOMS) return { fail: 'busy' };
    const left = leaveOldest(uid);
    r = { code: m.code, game: m.game, seats: [uid, ''], round: 0, moves: [], t: now };
    rooms.set(r.code, r); return { room: r, left };
  }
  /** Keeps one player to a few rooms: before taking a new seat, get up from the stalest one. Returns that room if someone is still in it */
  function leaveOldest(uid) {
    const mine = mineOf(uid); if (mine.length < MINI_PER_USER) return null;
    mine.sort((a, b) => a.t - b.t); return leave(uid, { code: mine[0].code });
  }
  /** Record a move. Only a seated player, only once both seats are taken, only a small whole number. Returns the room or null */
  function move(uid, m, now) {
    if (!m || typeof m !== 'object' || !isCode(m.code)) return null;
    const r = rooms.get(m.code); if (!r) return null;
    const seat = seatOf(r, uid); if (!seat || !r.seats[0] || !r.seats[1]) return null;
    if (!Number.isInteger(m.i) || m.i < 0 || m.i > MINI_MAX_I) return null;
    /* The client says which round it thinks it is playing: a move sent just as the other side hit "rematch" must not land in the new round */
    if (m.round !== r.round || r.moves.length >= MINI_MAX_MOVES) return null;
    r.moves.push([seat, m.i]); r.t = now; return r;
  }
  /** Start the next round (clears the moves; who opens alternates by round number on the phones) */
  function again(uid, m, now) {
    if (!m || typeof m !== 'object' || !isCode(m.code)) return null;
    const r = rooms.get(m.code); if (!r || !seatOf(r, uid) || !r.seats[0] || !r.seats[1]) return null;
    /* Same guard as move: two "rematch" taps arriving together must start one new round, not two */
    if (m.round !== r.round || !r.moves.length || r.round >= MINI_MAX_ROUNDS) return null;
    r.round++; r.moves = []; r.t = now; return r;
  }
  /** Get up. Returns the room if someone is still sitting there (so they can be told), null otherwise */
  function leave(uid, m) {
    if (!m || typeof m !== 'object' || !isCode(m.code)) return null;
    const r = rooms.get(m.code); if (!r) return null;
    const seat = seatOf(r, uid); if (!seat) return null;
    r.seats[seat - 1] = '';
    if (!r.seats[0] && !r.seats[1]) { rooms.delete(r.code); return null; }
    return r;
  }
  /** An account was deleted: take it out of every room. Returns the rooms that still have someone in them */
  function drop(uid) { const out = []; for (const r of mineOf(uid)) { const left = leave(uid, { code: r.code }); if (left) out.push(left); } return out; }
  /** What one member is sent. nameOf turns an account id into the name to show ('' if the account is gone) */
  function view(r, uid, nameOf) {
    return { t: 'mini.state', code: r.code, game: r.game, seat: seatOf(r, uid), names: r.seats.map((id) => (id ? String(nameOf(id) || 'Player') : '')), round: r.round, moves: r.moves };
  }
  return { rooms, join, move, again, leave, drop, view, sweep, seatOf };
}

// Phone mini-games (Tic-Tac-Toe, Connect Four, Toronto Pairs): pure rules, AI and invite-link helpers.
// No React, no network, no store: phone/MiniGames.tsx draws it, miniNet.ts syncs it, miniGames.test.ts checks it.
// An online game is just "the list of moves so far" replayed through applyMove on both phones, so both always agree.

export type MiniId = 'ttt' | 'c4' | 'mem';
export interface MiniDef { id: MiniId; name: string; icon: string; blurb: string; how: string }
export const MINI: MiniDef[] = [
  { id: 'ttt', name: 'Tic-Tac-Toe', icon: '❌', blurb: 'Three in a row. Over in a minute', how: 'Get three in a row' },
  { id: 'c4', name: 'Connect Four', icon: '🔴', blurb: 'Drop discs, line up four', how: 'Tap a column to drop a disc. Four in a row wins' },
  { id: 'mem', name: 'Toronto Pairs', icon: '🍁', blurb: 'Flip cards, match the 6ix icons', how: 'Flip two cards. A match scores and you go again' },
];
export const miniDef = (id: MiniId): MiniDef => MINI.find((g) => g.id === id)!;
export const isMiniId = (v: unknown): v is MiniId => v === 'ttt' || v === 'c4' || v === 'mem';

/** Seat 1 is whoever opened the room (or the player, against the AI); seat 2 is the guest (or the AI) */
export type Seat = 1 | 2;
const other = (s: Seat): Seat => (s === 1 ? 2 : 1);

// ── Tic-Tac-Toe ──
const TTT_LINES = [[0, 1, 2], [3, 4, 5], [6, 7, 8], [0, 3, 6], [1, 4, 7], [2, 5, 8], [0, 4, 8], [2, 4, 6]];
/** 0 = still going, 1 / 2 = that seat won, 3 = draw */
export function tttWinner(b: number[]): number {
  for (const [x, y, z] of TTT_LINES) if (b[x] && b[x] === b[y] && b[x] === b[z]) return b[x];
  return b.includes(0) ? 0 : 3;
}
/** The three winning cells (for highlighting), or [] */
export function tttLine(b: number[]): number[] { return TTT_LINES.find(([x, y, z]) => b[x] && b[x] === b[y] && b[x] === b[z]) || []; }
function tttScore(b: number[], me: Seat, turn: Seat, depth: number): number {
  const w = tttWinner(b); if (w === me) return 10 - depth; if (w === 3) return 0; if (w) return depth - 10;
  let best = turn === me ? -99 : 99;
  for (let i = 0; i < 9; i++) {
    if (b[i]) continue; b[i] = turn; const s = tttScore(b, me, other(turn), depth + 1); b[i] = 0;
    best = turn === me ? Math.max(best, s) : Math.min(best, s);
  }
  return best;
}
/**
 * Where the AI plays (-1 if the board is full or the game is over). Full minimax: with slip = 0 it never loses.
 * slip is the chance (0..1) that it plays a random empty cell instead, so a relaxed AI can actually be beaten.
 */
export function tttAi(b: number[], me: Seat, slip = 0, rnd: () => number = Math.random): number {
  if (tttWinner(b)) return -1;
  const free = b.map((v, i) => (v ? -1 : i)).filter((i) => i >= 0);
  if (slip > 0 && rnd() < slip) return free[Math.floor(rnd() * free.length) % free.length];
  const c = b.slice(); let best = -99, picks: number[] = [];
  for (const i of free) { c[i] = me; const s = tttScore(c, me, other(me), 1); c[i] = 0; if (s > best) { best = s; picks = [i]; } else if (s === best) picks.push(i); }
  return picks[Math.floor(rnd() * picks.length) % picks.length];
}

// ── Connect Four (7 columns × 6 rows, index = row * 7 + column, row 0 is the top) ──
export const C4_W = 7, C4_H = 6;
/** The cell a disc dropped in this column lands on, or -1 if the column is full / out of range */
export function c4Land(b: number[], col: number): number {
  if (!Number.isInteger(col) || col < 0 || col >= C4_W) return -1;
  for (let r = C4_H - 1; r >= 0; r--) if (!b[r * C4_W + col]) return r * C4_W + col;
  return -1;
}
/** Drops a disc: returns the new board and where it landed, or null if the column is full */
export function c4Drop(b: number[], col: number, who: Seat): { board: number[]; at: number } | null {
  const at = c4Land(b, col); if (at < 0) return null;
  const board = b.slice(); board[at] = who; return { board, at };
}
const C4_DIRS = [[1, 0], [0, 1], [1, 1], [1, -1]];
/** The four (or more) connected cells, or [] */
export function c4Line(b: number[]): number[] {
  for (let r = 0; r < C4_H; r++) for (let c = 0; c < C4_W; c++) {
    const who = b[r * C4_W + c]; if (!who) continue;
    for (const [dx, dy] of C4_DIRS) {
      const cells = [r * C4_W + c];
      for (let k = 1; k < 4; k++) { const x = c + dx * k, y = r + dy * k; if (x < 0 || x >= C4_W || y < 0 || y >= C4_H || b[y * C4_W + x] !== who) break; cells.push(y * C4_W + x); }
      if (cells.length === 4) return cells;
    }
  }
  return [];
}
/** 0 = still going, 1 / 2 = that seat won, 3 = draw (board full) */
export function c4Winner(b: number[]): number { const l = c4Line(b); return l.length ? b[l[0]] : b.includes(0) ? 0 : 3; }
/** Every window of four cells on the board (69 of them), built once */
const C4_WINDOWS: number[][] = (() => {
  const out: number[][] = [];
  for (let r = 0; r < C4_H; r++) for (let c = 0; c < C4_W; c++) for (const [dx, dy] of C4_DIRS) {
    const x = c + dx * 3, y = r + dy * 3; if (x < 0 || x >= C4_W || y < 0 || y >= C4_H) continue;
    out.push([0, 1, 2, 3].map((k) => (r + dy * k) * C4_W + c + dx * k));
  }
  return out;
})();
/** How good the board looks for `me`: open twos and threes, minus the opponent's, plus a little for the centre column */
function c4Eval(b: number[], me: Seat): number {
  let s = 0;
  for (const w of C4_WINDOWS) {
    let mine = 0, theirs = 0; for (const i of w) { if (b[i] === me) mine++; else if (b[i]) theirs++; }
    if (mine && theirs) continue;
    if (mine === 3) s += 50; else if (mine === 2) s += 8; else if (theirs === 3) s -= 60; else if (theirs === 2) s -= 8;
  }
  for (let r = 0; r < C4_H; r++) { const v = b[r * C4_W + 3]; if (v === me) s += 4; else if (v) s -= 4; }
  return s;
}
const C4_ORDER = [3, 2, 4, 1, 5, 0, 6];
function c4Search(b: number[], me: Seat, turn: Seat, depth: number, alpha: number, beta: number): number {
  const w = c4Winner(b); if (w === me) return 100000 + depth; if (w === 3) return 0; if (w) return -100000 - depth;
  if (depth === 0) return c4Eval(b, me);
  let best = turn === me ? -Infinity : Infinity;
  for (const col of C4_ORDER) {
    const at = c4Land(b, col); if (at < 0) continue;
    b[at] = turn; const s = c4Search(b, me, other(turn), depth - 1, alpha, beta); b[at] = 0;
    if (turn === me) { if (s > best) best = s; if (best > alpha) alpha = best; } else { if (s < best) best = s; if (best < beta) beta = best; }
    if (alpha >= beta) break;
  }
  return best;
}
/** Which column the AI drops in (-1 if nothing is playable). Looks `depth` moves ahead: it always takes a win and always blocks a four */
export function c4Ai(b: number[], me: Seat, depth = 4, rnd: () => number = Math.random): number {
  if (c4Winner(b)) return -1;
  const c = b.slice(); let best = -Infinity, picks: number[] = [];
  for (const col of C4_ORDER) {
    const at = c4Land(c, col); if (at < 0) continue;
    c[at] = me; const s = c4Search(c, me, other(me), Math.max(0, depth - 1), -Infinity, Infinity); c[at] = 0;
    if (s > best) { best = s; picks = [col]; } else if (s === best) picks.push(col);
  }
  /* Among equally good columns, prefer one the opponent would win on next move: even when the game is lost either way, it still blocks like a person would */
  const foe = other(me), blocks = picks.filter((col) => { const at = c4Land(c, col); c[at] = foe; const w = c4Winner(c) === foe; c[at] = 0; return w; });
  if (blocks.length) picks = blocks;
  return picks.length ? picks[Math.floor(rnd() * picks.length) % picks.length] : -1;
}

// ── Toronto Pairs (memory): 12 cards, 6 pairs ──
export const MEM_ICONS = ['🍁', '🚋', '🏒', '🦝', '🗼', '🥯'];
export const MEM_N = MEM_ICONS.length * 2;
/** A small seeded random source, so both phones shuffle the same deck from the same room code */
export function seeded(seed: string): () => number {
  let h = 2166136261; for (let i = 0; i < seed.length; i++) { h ^= seed.charCodeAt(i); h = Math.imul(h, 16777619); }
  return () => { h += 0x6d2b79f5; let t = h; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
/** The shuffled deck for this seed: 12 numbers, each icon index (0..5) exactly twice */
export function memDeck(seed: string): number[] {
  const d = MEM_ICONS.flatMap((_, i) => [i, i]); const r = seeded(seed);
  for (let i = d.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [d[i], d[j]] = [d[j], d[i]]; }
  return d;
}

// ── One state shape for all three games ──
export interface MiniState {
  game: MiniId;
  /** ttt: 9 cells, c4: 42 cells (0 empty, 1 / 2 the seat). mem: 12 cells, who found that card (0 = still face down) */
  cells: number[];
  /** mem only: the icon index under each card */
  deck: number[];
  turn: Seat;
  /** 0 = still going, 1 / 2 = that seat won, 3 = draw */
  winner: number;
  /** The cell last played (-1 at the start) */
  last: number;
  /** mem: the first card of the pair being flipped (-1 = none), and the last pair that did not match (stays face up until the next flip) */
  pick: number; miss: number[];
  /** mem: pairs found by seat 1 and seat 2 */
  score: [number, number];
  /** How many moves have been played */
  n: number;
}
/** A fresh game. `seed` only matters for the pairs deck; `first` is who moves first */
export function newMini(game: MiniId, seed = '', first: Seat = 1): MiniState {
  const size = game === 'ttt' ? 9 : game === 'c4' ? C4_W * C4_H : MEM_N;
  return { game, cells: Array(size).fill(0), deck: game === 'mem' ? memDeck(seed) : [], turn: first, winner: 0, last: -1, pick: -1, miss: [], score: [0, 0], n: 0 };
}
/** Whose turn opens round r (rounds alternate: the room's host opens round 0) */
export const firstOf = (round: number): Seat => (round % 2 === 0 ? 1 : 2);
/**
 * Plays one move. `i` is a cell for ttt and mem, a column for c4. Returns the new state, or null if the move is not allowed
 * (wrong turn, game over, cell taken, column full, not a whole number): the caller just ignores it.
 */
export function applyMove(s: MiniState, seat: number, i: number): MiniState | null {
  if (s.winner || seat !== s.turn || !Number.isInteger(i) || i < 0) return null;
  const turn = s.turn, next = other(turn);
  if (s.game === 'ttt') {
    if (i >= 9 || s.cells[i]) return null;
    const cells = s.cells.slice(); cells[i] = turn;
    return { ...s, cells, last: i, winner: tttWinner(cells), turn: next, n: s.n + 1 };
  }
  if (s.game === 'c4') {
    const d = c4Drop(s.cells, i, turn); if (!d) return null;
    return { ...s, cells: d.board, last: d.at, winner: c4Winner(d.board), turn: next, n: s.n + 1 };
  }
  if (i >= MEM_N || s.cells[i] || i === s.pick) return null;
  if (s.pick < 0) return { ...s, pick: i, miss: [], last: i, n: s.n + 1 };
  if (s.deck[s.pick] !== s.deck[i]) return { ...s, pick: -1, miss: [s.pick, i], last: i, turn: next, n: s.n + 1 };
  const cells = s.cells.slice(); cells[s.pick] = turn; cells[i] = turn;
  const score: [number, number] = [s.score[0] + (turn === 1 ? 1 : 0), s.score[1] + (turn === 2 ? 1 : 0)];
  const done = !cells.includes(0);
  return { ...s, cells, pick: -1, miss: [], last: i, score, n: s.n + 1, winner: done ? (score[0] > score[1] ? 1 : score[1] > score[0] ? 2 : 3) : 0 };
}
/** Rebuilds a game from its move list (what the server keeps for a room). Moves that are not allowed are skipped, the same way on both phones */
export function replay(game: MiniId, seed: string, round: number, moves: unknown): MiniState {
  let s = newMini(game, seed + ':' + round, firstOf(round));
  if (Array.isArray(moves)) for (const m of moves) { if (!Array.isArray(m)) continue; const nx = applyMove(s, +m[0], +m[1]); if (nx) s = nx; }
  return s;
}
/** Is this card face up right now (found, being flipped, or the pair that just missed) */
export const memUp = (s: MiniState, i: number): boolean => !!s.cells[i] || s.pick === i || s.miss.includes(i);
/**
 * The pairs AI. `seen` is the set of cards it remembers (the screen decides how forgetful it is).
 * Second flip: take the remembered partner if it knows one. First flip: start a pair it knows completely, else try a card it has not seen.
 */
export function memAi(s: MiniState, seen: ReadonlySet<number>, rnd: () => number = Math.random): number {
  if (s.game !== 'mem' || s.winner) return -1;
  const open = s.cells.map((v, i) => (v || i === s.pick ? -1 : i)).filter((i) => i >= 0); if (!open.length) return -1;
  const any = (list: number[]) => list[Math.floor(rnd() * list.length) % list.length];
  if (s.pick >= 0) { const mate = open.find((i) => seen.has(i) && s.deck[i] === s.deck[s.pick]); return mate ?? any(open.filter((i) => !seen.has(i)).length ? open.filter((i) => !seen.has(i)) : open); }
  const known = open.filter((i) => seen.has(i));
  for (const i of known) if (known.some((j) => j !== i && s.deck[j] === s.deck[i])) return i;
  const fresh = open.filter((i) => !seen.has(i));
  return any(fresh.length ? fresh : open);
}

// ── Invite links ──
/** Room codes: 6 characters, no look-alikes (no 0/O, 1/I/L) so a code read out loud still works */
export const CODE_CHARS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
export const CODE_RE = /^[A-HJKMNP-Z2-9]{6}$/;
export function newCode(rnd: () => number = Math.random): string { let s = ''; for (let i = 0; i < 6; i++) s += CODE_CHARS[Math.floor(rnd() * CODE_CHARS.length) % CODE_CHARS.length]; return s; }
/** Tidies what someone typed or pasted: upper case, spaces and dashes dropped. '' if it is not a room code */
export function cleanCode(v: unknown): string { const s = typeof v === 'string' ? v.toUpperCase().replace(/[\s-]/g, '') : ''; return CODE_RE.test(s) ? s : ''; }
/** The link a friend opens: the game's own address plus ?game=…&room=… (anything already in the address after ? or # is dropped) */
export function inviteUrl(base: string, game: MiniId, code: string): string { return base.split(/[?#]/)[0] + '?game=' + game + '&room=' + code; }
/** Reads an invite out of the page address (location.search). null when there is none or it is not well formed */
export function parseInvite(search: string): { game: MiniId; code: string } | null {
  let q: URLSearchParams; try { q = new URLSearchParams(search); } catch { return null; }
  const game = q.get('game'), code = cleanCode(q.get('room'));
  return isMiniId(game) && code ? { game, code } : null;
}
/** The words that go with a shared link */
export const inviteText = (game: MiniId, code: string): string => `Play ${miniDef(game).name} with me on Toronto Days! Room code ${code}`;

// ── Mood reward (capped per in-game day so it cannot be farmed) ──
export const REWARD_PER_DAY = 3, WIN_FUN = 8, DRAW_FUN = 3;
export interface RewardLog { day: number; n: number }
/** How many rewarded games are left on this in-game day */
export function rewardsLeft(log: RewardLog | null, day: number): number {
  const n = log && log.day === day && Number.isFinite(log.n) && log.n > 0 ? Math.floor(log.n) : 0;
  return Math.max(0, REWARD_PER_DAY - n);
}
/** What finishing a game pays in Fun (wins and draws only, and only while today's allowance lasts), and the log to store afterwards */
export function rewardFor(log: RewardLog | null, day: number, result: 'win' | 'draw' | 'loss'): { fun: number; log: RewardLog } {
  const left = rewardsLeft(log, day), used = REWARD_PER_DAY - left;
  const fun = result === 'loss' || left <= 0 ? 0 : result === 'win' ? WIN_FUN : DRAW_FUN;
  return { fun, log: { day, n: used + (fun > 0 ? 1 : 0) } };
}

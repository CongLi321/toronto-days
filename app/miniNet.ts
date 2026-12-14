'use client';
// Phone mini-games over the realtime server: which invite room this phone is sitting in and what the server last said about it.
// Same shape as shareUi.ts: one module variable, a subscriber list, messages registered through net.ts's onMsg (no new case in net.ts).
// The server keeps seats and the move list (server/minirooms.mjs); the rules are replayed here with miniGames.ts.
import { useSyncExternalStore } from 'react';
import { cleanCode, isMiniId, parseInvite, type MiniId } from './miniGames';
import { onMsg, send } from './net';

/** What the server last sent for a room. seat is mine (1 = host, 2 = guest); names[i] is '' while that seat is empty */
export interface MiniRoom { code: string; game: MiniId; seat: number; names: [string, string]; round: number; moves: [number, number][] }
export interface MiniNet {
  /** The room this phone last sat down in ('' = none), and the game to open it with ('' = joining by typed code: only sit down if the room already exists) */
  code: string; want: MiniId | '';
  /** The server's latest word on that room (null until it answers) */
  room: MiniRoom | null;
  /** Why sitting down failed: the room already has two players, the server is out of rooms, or the code was not accepted */
  no: '' | 'full' | 'busy' | 'bad';
  /** An invite read from the page address that the Games app has not opened yet */
  invite: { game: MiniId; code: string } | null;
}
let now: MiniNet = { code: '', want: '', room: null, no: '', invite: null }; const subs = new Set<() => void>();
const put = (p: Partial<MiniNet>) => { now = { ...now, ...p }; subs.forEach((f) => f()); };
export const miniNow = (): MiniNet => now;
export function useMini(): MiniNet { return useSyncExternalStore((f) => { subs.add(f); return () => { subs.delete(f); }; }, () => now, () => now); }

/** Sit down in a room (opens it if nobody has yet). Also called again after a reconnect: the server keeps the seat */
export function miniJoin(game: MiniId | '', code: string): boolean {
  if (now.code !== code) put({ code, want: game, room: null, no: '' }); else if (now.no) put({ no: '' });
  return send({ t: 'mini.join', code, game: now.want });
}
/** Send the sit-down message again for the room already chosen (after the connection comes back) */
export function miniRejoin(): boolean { return !!now.code && send({ t: 'mini.join', code: now.code, game: now.want }); }
/** Play a move in the room I am sitting in (a cell, or a column for Connect Four) */
export function miniMove(i: number): boolean { const r = now.room; return !!r && send({ t: 'mini.move', code: r.code, round: r.round, i }); }
/** Ask for the next round */
export function miniAgain(): boolean { const r = now.room; return !!r && send({ t: 'mini.again', code: r.code, round: r.round }); }
/** Get up from the room for good */
export function miniLeave(): void { if (now.code) send({ t: 'mini.leave', code: now.code }); put({ code: '', room: null, no: '' }); }
/** Takes the invite that came in with the page address (the Games app calls this once when it opens) */
export function takeInvite(): { game: MiniId; code: string } | null { const v = now.invite; if (v) put({ invite: null }); return v; }

/**
 * Reads ?game=…&room=… from the page address once, remembers it, and cleans the address bar so a refresh does not join again.
 * Returns true when there is an invite waiting (the phone then opens the Games app on it).
 */
let looked = false;
let arcade: MiniId | null = null;
export function takeArcade(): MiniId | null { const game = arcade; arcade = null; return game; }
export function readInviteFromAddress(): boolean {
  if (looked || typeof window === 'undefined') return !!now.invite || !!arcade; looked = true;
  const inv = parseInvite(window.location.search);
  const game = new URLSearchParams(window.location.search).get('arcade');
  if (inv) put({ invite: inv });
  else if (isMiniId(game)) arcade = game;
  else return false;
  try { const q = new URLSearchParams(window.location.search); q.delete('game'); q.delete('room'); q.delete('arcade'); const rest = q.toString(); window.history.replaceState(null, '', window.location.pathname + (rest ? '?' + rest : '') + window.location.hash); } catch { /* the address just stays as it is */ }
  return true;
}

/* What comes back from the server. Everything is checked again here: it arrives over the network */
onMsg.set('mini.state', (m) => {
  const code = cleanCode(m.code); if (!code || code !== now.code || !isMiniId(m.game)) return;
  const names = Array.isArray(m.names) ? m.names : [], moves = Array.isArray(m.moves) ? m.moves : [];
  const seat = m.seat === 1 || m.seat === 2 ? m.seat : 0;
  /* Seat 0 means the server no longer has me in this room (I left on another device): forget the room */
  if (!seat) { put({ code: '', room: null }); return; }
  put({ no: '', want: m.game, room: { code, game: m.game, seat, names: [String(names[0] || '').slice(0, 24), String(names[1] || '').slice(0, 24)], round: Number.isInteger(m.round) ? (m.round as number) : 0,
    moves: moves.filter((x): x is [number, number] => Array.isArray(x) && Number.isInteger(x[0]) && Number.isInteger(x[1])).slice(0, 200) } });
});
onMsg.set('mini.no', (m) => {
  if (!now.code || now.room || (cleanCode(m.code) !== now.code && m.why !== 'bad')) return;
  put({ no: m.why === 'full' || m.why === 'busy' ? m.why : 'bad', room: null });
});

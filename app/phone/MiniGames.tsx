'use client';
import { recordPlay, roundActivity } from '../activityPlay';
// The phone's Games app: three quick games (Tic-Tac-Toe, Connect Four, Toronto Pairs) against the AI or with a friend through an
// invite link, plus the door to the older Board Games room (Gomoku, Chinese chess, Reversi).
// Rules and AI are in ../miniGames.ts, the invite room's connection in ../miniNet.ts; this file only draws and wires them.
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { applyMove, C4_W, cleanCode, firstOf, c4Ai, c4Line, memAi, memUp, MEM_ICONS, MINI, miniDef, newCode, newMini, replay, rewardFor, rewardsLeft, REWARD_PER_DAY, tttAi, tttLine, type MiniId, type MiniState, type RewardLog } from '../miniGames';
import { miniAgain, miniJoin, miniLeave, miniMove, miniRejoin, takeInvite, takeArcade, useMini } from '../miniNet';
import { useNet, type Pub } from '../net';
import { worldMins } from '../realClock';
import { sfx } from '../sfx';
import { bump, clock, get, hit, useGame } from '../store';
import GameRoom from './Gomoku';
import GameShare from './GameShare';
import { Head } from './ui';

// ── Mood reward: a few rewarded games per in-game day, remembered on this device ──
const REWARD_KEY = 'tl_mini_reward';
const today = (): number => clock(worldMins(get().mins)).day;
function readLog(): RewardLog | null { try { const j = JSON.parse(localStorage.getItem(REWARD_KEY) || 'null'); return j && typeof j === 'object' && Number.isFinite(j.day) && Number.isFinite(j.n) ? { day: j.day, n: j.n } : null; } catch { return null; } }
/** Pays out a finished game (Fun only, never money). Returns the Fun given: 0 for a loss or once today's allowance is used */
function payOut(result: 'win' | 'draw' | 'loss'): number {
  const r = rewardFor(readLog(), today(), result);
  if (r.fun > 0) { try { localStorage.setItem(REWARD_KEY, JSON.stringify(r.log)); } catch { /* not remembered: still pay this once */ } bump('fun', r.fun); }
  return r.fun;
}
/** The line under a finished game */
function endLine(s: MiniState, me: number, foe: string, fun: number): string {
  const head = s.winner === 3 ? 'It\'s a draw.' : s.winner === me ? 'You win!' : `${foe} wins.`;
  return head + (fun > 0 ? ` Fun +${fun}` : s.winner !== me && s.winner !== 3 ? ' Good game, eh.' : fun === 0 ? ' (Today\'s Fun boosts are used up)' : '');
}

// ── The board (same drawing for AI games and invite rooms) ──
function Board({ s, me, can, onMove }: { s: MiniState; me: number; can: boolean; onMove: (i: number) => void }) {
  if (s.game === 'ttt') {
    const line = tttLine(s.cells);
    return (
      <div className="mg-ttt">
        {s.cells.map((v, i) => <button key={i} className={(v === 1 ? 'x' : v === 2 ? 'o' : '') + (line.includes(i) ? ' win' : '') + (i === s.last ? ' last' : '')} disabled={!can || !!v} aria-label={`Square ${i + 1}${v ? (v === 1 ? ', X' : ', O') : ''}`} onClick={() => onMove(i)}>{v === 1 ? '✕' : v === 2 ? '◯' : ''}</button>)}
      </div>
    );
  }
  if (s.game === 'c4') {
    const line = c4Line(s.cells);
    return (
      <div className="mg-c4">
        {s.cells.map((v, i) => <button key={i} className={(v === 1 ? 'r' : v === 2 ? 'y' : '') + (line.includes(i) ? ' win' : '') + (i === s.last ? ' last' : '')} disabled={!can || !!s.cells[i % C4_W]} aria-label={`Column ${(i % C4_W) + 1}`} onClick={() => onMove(i % C4_W)}><i /></button>)}
      </div>
    );
  }
  return (
    <div className="mg-mem">
      {s.cells.map((v, i) => { const up = memUp(s, i); return <button key={i} className={(up ? 'up' : '') + (v ? (v === me ? ' mine' : ' theirs') : '') + (s.miss.includes(i) ? ' miss' : '')} disabled={!can || up} aria-label={up ? `Card ${i + 1}: ${MEM_ICONS[s.deck[i]]}` : `Card ${i + 1}, face down`} onClick={() => onMove(i)}>{up ? MEM_ICONS[s.deck[i]] : '6ix'}</button>; })}
    </div>
  );
}
/** Who is who, whose turn it is, and the pairs count for the memory game */
function Sides({ s, me, names }: { s: MiniState; me: number; names: [string, string] }) {
  const mark = (seat: number) => (s.game === 'ttt' ? (seat === 1 ? '✕' : '◯') : s.game === 'c4' ? (seat === 1 ? '🔴' : '🟡') : `${s.score[seat - 1]} pairs`);
  return (
    <div className="mg-sides">
      {[1, 2].map((seat) => <div key={seat} className={'mg-side' + (!s.winner && s.turn === seat ? ' on' : '') + (s.winner === seat ? ' won' : '')}><b>{names[seat - 1]}{seat === me && names[seat - 1] !== 'You' ? ' (you)' : ''}</b><small>{mark(seat)}</small></div>)}
    </div>
  );
}

// ── Against the AI ──
/** How sharp the AI is on each setting: [chance to slip at Tic-Tac-Toe, moves it looks ahead at Connect Four, chance it remembers a card it saw] */
const LEVELS = { easy: { slip: 0.4, depth: 2, recall: 0.4 }, hard: { slip: 0, depth: 5, recall: 0.9 } } as const;
function Solo({ game, back }: { game: MiniId; back: () => void }) {
  const def = miniDef(game);
  const [level, setLevel] = useState<'easy' | 'hard'>('easy'); const [round, setRound] = useState(0);
  const [s, setS] = useState<MiniState>(() => newMini(game, newCode(), 1)); const [fun, setFun] = useState(-1);
  /** Cards the AI remembers in the pairs game */
  const [activity] = useState(() => roundActivity('solo:' + game));
  const seen = useRef(new Set<number>()); const paid = useRef(false);
  const fresh = (r: number) => { recordPlay('solo:' + game, 'selected'); activity.reset(); seen.current = new Set(); paid.current = false; setFun(-1); setRound(r); setS(newMini(game, newCode(), firstOf(r))); };
  const play = (seat: 1 | 2, i: number) => setS((cur) => {
    const nx = applyMove(cur, seat, i); if (!nx) return cur;
    if (nx.game === 'mem' && Math.random() < LEVELS[level].recall) seen.current.add(nx.last);
    return nx;
  });
  /* The AI's turn: a short pause so its move can be seen (in the pairs game it may flip several cards in a row) */
  useEffect(() => {
    if (s.winner || s.turn !== 2) return;
    const h = setTimeout(() => {
      const L = LEVELS[level];
      const i = s.game === 'ttt' ? tttAi(s.cells, 2, L.slip) : s.game === 'c4' ? c4Ai(s.cells, 2, L.depth) : memAi(s, seen.current);
      if (i >= 0) { play(2, i); sfx('door'); }
    }, s.game === 'mem' ? 850 : 550);
    return () => clearTimeout(h);
  }, [s, level]); // eslint-disable-line react-hooks/exhaustive-deps
  /* Game over: pay the mood boost once */
  useEffect(() => {
    if (!s.winner || paid.current) return; paid.current = true;
    activity.finish();
    const f = payOut(s.winner === 1 ? 'win' : s.winner === 3 ? 'draw' : 'loss'); setFun(f); if (s.winner === 1) sfx('ok');
  }, [s.winner, activity]);
  const status = s.winner ? endLine(s, 1, 'The AI', fun) : s.turn === 1 ? `Your turn. ${def.how}` : 'The AI is thinking…';
  return (
    <div className="ph-app">
      <Head title={`${def.name} · vs AI`} sub={level === 'easy' ? 'Easygoing AI' : 'Sharp AI'} onBack={back} />
      <div className="ph-body mg">
        <Sides s={s} me={1} names={['You', 'AI']} />
        <Board s={s} me={1} can={!s.winner && s.turn === 1} onMove={(i) => { activity.start(); play(1, i); sfx('door'); }} />
        <p className={'mg-status' + (s.winner ? ' end' : '')} role="status">{status}</p>
        {!!s.winner && <GameShare game={game} result={s.winner === 3 ? 'I drew' : s.winner === 1 ? 'I won a round' : 'I lost a round'} />}
        <div className="mg-acts">
          <button className="mg-btn go" onClick={() => fresh(round + 1)}>{s.winner ? 'Play again' : 'New game'}</button>
          <button className="mg-btn" onClick={() => { setLevel(level === 'easy' ? 'hard' : 'easy'); }}>AI: {level === 'easy' ? 'Easy' : 'Hard'}</button>
        </div>
      </div>
    </div>
  );
}

// ── Invite rooms ──
/** Rounds already paid on this page, so looking at a finished round again does not pay twice */
const paidRounds = new Set<string>();
function Room({ back }: { back: () => void }) {
  const mini = useMini(), status = useNet((x) => x.status); const room = mini.room;
  const [slow, setSlow] = useState(false); const [fun, setFun] = useState(-1);
  /* Sit down again whenever the connection comes (back) up: the server keeps the seat */
  useEffect(() => { if (status === 'on') miniRejoin(); }, [status, mini.code]);
  /* No answer after a while: say so instead of spinning forever */
  useEffect(() => { if (room || mini.no || status !== 'on') { setSlow(false); return; } const h = setTimeout(() => setSlow(true), 6000); return () => clearTimeout(h); }, [room, mini.no, status, mini.code]);
  const s = useMemo(() => (room ? replay(room.game, room.code, room.round, room.moves) : null), [room]);
  const key = room ? `${room.code}:${room.round}` : '';
  useEffect(() => { setFun(-1); }, [key]);
  useEffect(() => {
    if (!room || !s || !s.winner || paidRounds.has(key)) return; paidRounds.add(key);
    const f = payOut(s.winner === room.seat ? 'win' : s.winner === 3 ? 'draw' : 'loss'); setFun(f); sfx(s.winner === room.seat ? 'ok' : 'door');
  }, [s, room, key]);
  const leave = () => { miniLeave(); back(); };
  const shell = (title: string, sub: string, body: ReactNode) => <div className="ph-app"><Head title={title} sub={sub} onBack={back} /><div className="ph-body mg">{body}</div></div>;
  if (mini.no) return shell('Game room', `Room ${mini.code}`, <div className="mg-card mg-note"><b>{mini.no === 'full' ? 'That room already has two players' : mini.no === 'busy' ? 'The game rooms are all taken right now' : 'No open room with that code'}</b><p>{mini.no === 'full' ? 'Ask your friend to open a new room and send you a fresh link.' : mini.no === 'busy' ? 'Try again in a few minutes.' : 'Rooms close after half an hour with nobody playing. Ask your friend for a fresh invite.'}</p><button className="mg-btn go" onClick={leave}>Back to Games</button></div>);
  if (!room || !s) return shell('Game room', `Room ${mini.code}`, <div className="mg-card mg-note"><b>{status !== 'on' ? 'Connecting to the server…' : slow ? 'The game server isn\'t answering' : 'Opening the room…'}</b><p>{status !== 'on' ? 'Playing with a friend needs a connection. The room opens as soon as you\'re online.' : slow ? 'Friend rooms may not be switched on yet on this server. You can still play against the AI.' : 'One sec.'}</p><button className="mg-btn" onClick={leave}>Back to Games</button></div>);
  const def = miniDef(room.game), me = room.seat, foe = room.names[me === 1 ? 1 : 0];
  if (!foe) {
    return shell(def.name, `Room ${room.code} · Waiting for a friend`, <>
      <div className="mg-card mg-invite">
        <span className="mg-big" aria-hidden>{def.icon}</span>
        <b>Invite a friend to {def.name}</b>
        <p>Send them this link. When they open it, the game starts here.</p>
        <div className="mg-code" aria-label={`Room code ${room.code.split('').join(' ')}`}>{room.code}</div>
        <GameShare game={room.game} room={room.code} />
      </div>
      <p className="mg-foot">Already in the game? They can open Phone → Games and type the room code. You can put the phone away while you wait: the room stays open for 30 minutes.</p>
      <div className="mg-acts"><button className="mg-btn" onClick={leave}>Close room</button></div>
    </>);
  }
  const names: [string, string] = [room.names[0] || 'Player', room.names[1] || 'Player'];
  const line = s.winner ? endLine(s, me, foe, fun) : s.turn === me ? `Your turn. ${def.how}` : `Waiting for ${foe}…`;
  return shell(`${def.name} · ${foe}`, `Room ${room.code}${room.round ? ` · Game ${room.round + 1}` : ''}`, <>
    <Sides s={s} me={me} names={names} />
    <Board s={s} me={me} can={!s.winner && s.turn === me && status === 'on'} onMove={(i) => { if (miniMove(i)) sfx('door'); }} />
    <p className={'mg-status' + (s.winner ? ' end' : '')} role="status">{status !== 'on' ? 'Reconnecting…' : line}</p>
    {!!s.winner && <GameShare game={room.game} result={s.winner === 3 ? 'I drew' : s.winner === me ? 'I won a round' : 'I lost a round'} />}
    <div className="mg-acts">
      {!!s.winner && <button className="mg-btn go" onClick={() => miniAgain()}>Rematch</button>}
      <button className="mg-btn" onClick={leave}>Leave room</button>
    </div>
  </>);
}

// ── The Games app ──
type View = null | { ai: MiniId } | 'room' | 'board';
export default function GamesApp({ back, startWith }: { back: () => void; startWith?: Pub | null }) {
  const [view, setView] = useState<View>(startWith ? 'board' : null); const [typed, setTyped] = useState('');
  const mini = useMini(); const mins = useGame((x) => x.mins);
  /* Opened from an invite link: go straight to that room */
  useEffect(() => {
    const invite = takeInvite();
    if (invite) { miniJoin(invite.game, invite.code); setView('room'); return; }
    const arcade = takeArcade();
    if (arcade) { recordPlay('solo:' + arcade, 'selected'); setView({ ai: arcade }); }
  }, []);
  /* A chat's "Play" button while the app is already open */
  useEffect(() => { if (startWith) setView('board'); }, [startWith]);
  /* Starting any game counts for the daily "play a round" task */
  useEffect(() => { if (view && view !== 'board') hit('game'); }, [view]);
  if (view === 'board') return <GameRoom back={() => setView(null)} startWith={startWith} />;
  if (view === 'room') return <Room back={() => setView(null)} />;
  if (view) return <Solo key={view.ai} game={view.ai} back={() => setView(null)} />;
  const left = rewardsLeft(readLogSafe(), clock(worldMins(mins)).day);
  const invite = (game: MiniId) => { miniJoin(game, newCode()); setView('room'); };
  const code = cleanCode(typed);
  return (
    <div className="ph-app">
      <Head title="Games" sub="Quick games · vs the AI or with a friend" onBack={back} />
      <div className="ph-body mg">
        {mini.code && (
          <button className="mg-card mg-resume" onClick={() => setView('room')}>
            <span className="mg-ic" aria-hidden>{mini.room ? miniDef(mini.room.game).icon : '🎲'}</span>
            <span className="mg-t"><b>Your room {mini.code}</b><small>{mini.room ? `${miniDef(mini.room.game).name} · ${mini.room.names[mini.room.seat === 1 ? 1 : 0] ? 'Game on' : 'Waiting for a friend'}` : 'Tap to go back in'}</small></span>
            <span className="mg-go" aria-hidden>›</span>
          </button>
        )}
        {MINI.map((g) => (
          <div className="mg-card" key={g.id} data-game={g.id}>
            <div className="mg-row"><span className="mg-ic" aria-hidden>{g.icon}</span><span className="mg-t"><b>{g.name}</b><small>{g.blurb}</small></span></div>
            <div className="mg-pair">
              <button className="mg-btn go" onClick={() => { recordPlay('solo:' + g.id, 'selected'); setView({ ai: g.id }); }}>Play vs AI</button>
              <button className="mg-btn" onClick={() => invite(g.id)}>Invite a friend</button>
            </div>
          </div>
        ))}
        <div className="mg-card">
          <div className="mg-row"><span className="mg-ic" aria-hidden>🎟️</span><span className="mg-t"><b>Got a room code?</b><small>Type the 6 characters your friend sent</small></span></div>
          <div className="mg-join"><input value={typed} maxLength={8} placeholder="e.g. KM7T2Q" aria-label="Room code" autoCapitalize="characters" autoComplete="off" spellCheck={false} onChange={(e) => setTyped(e.target.value.toUpperCase())} /><button className="mg-btn go" disabled={!code} onClick={() => { miniJoin('', code); setTyped(''); setView('room'); }}>Join</button></div>
        </div>
        <button className="mg-card mg-resume" onClick={() => setView('board')}>
          <span className="mg-ic" aria-hidden>♟️</span>
          <span className="mg-t"><b>Board Games</b><small>Gomoku, Chinese chess, Reversi</small></span>
          <span className="mg-go" aria-hidden>›</span>
        </button>
        <p className="mg-foot">Wins lift your Fun a little: {left} of {REWARD_PER_DAY} boosts left today. No money on the table.</p>
      </div>
    </div>
  );
}
/** localStorage is not there while the page is first drawn on the server */
function readLogSafe(): RewardLog | null { return typeof window === 'undefined' ? null : readLog(); }

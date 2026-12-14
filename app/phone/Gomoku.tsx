'use client';
import { recordPlay, roundActivity } from '../activityPlay';
import { useEffect, useState } from 'react';
import { act, send, useNet, type Pub } from '../net';
import { bump, hit } from '../store';
import { sfx } from '../sfx';
import { Avatar, Empty, Head } from './ui';
import { XqOnline, XqSolo } from './Xiangqi';
import { RvOnline, RvSolo } from './Reversi';

export const N = 15;
/** 落子后是否五连 */
export function wins(b: number[], x: number, y: number, who: number): boolean {
  for (const [dx, dy] of [[1, 0], [0, 1], [1, 1], [1, -1]]) {
    let n = 1;
    for (const s of [1, -1]) { let i = x + dx * s, j = y + dy * s; while (i >= 0 && i < N && j >= 0 && j < N && b[j * N + i] === who) { n++; i += dx * s; j += dy * s; } }
    if (n >= 5) return true;
  }
  return false;
}
/** 电脑走哪：给每个空位按“自己能连几个 / 能堵对方几个”打分 */
export function aiMove(b: number[], me: number): number {
  const foe = me === 1 ? 2 : 1; let best = -1, bestScore = -1;
  const line = (x: number, y: number, who: number) => {
    let total = 0;
    for (const [dx, dy] of [[1, 0], [0, 1], [1, 1], [1, -1]]) {
      let n = 0, open = 0;
      for (const s of [1, -1]) { let i = x + dx * s, j = y + dy * s; while (i >= 0 && i < N && j >= 0 && j < N && b[j * N + i] === who) { n++; i += dx * s; j += dy * s; } if (i >= 0 && i < N && j >= 0 && j < N && b[j * N + i] === 0) open++; }
      total += n >= 4 ? 100000 : n === 3 ? (open === 2 ? 5000 : 400) : n === 2 ? (open === 2 ? 200 : 30) : n === 1 ? open * 4 : 0;
    }
    return total;
  };
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    if (b[y * N + x]) continue;
    const score = line(x, y, me) * 1.1 + line(x, y, foe) + (7 - Math.max(Math.abs(x - 7), Math.abs(y - 7))) * 0.5;
    if (score > bestScore) { bestScore = score; best = y * N + x; }
  }
  return best;
}

function Board({ board, last, onPlay, canPlay }: { board: number[]; last: number; onPlay: (i: number) => void; canPlay: boolean }) {
  return (
    <div className="gomoku">
      {board.map((v, i) => <button key={i} className={(v === 1 ? 'b' : v === 2 ? 'w' : '') + (i === last ? ' last' : '')} disabled={!canPlay || v !== 0} aria-label={`Row ${Math.floor(i / N) + 1}, column ${(i % N) + 1}`} onClick={() => onPlay(i)} />)}
    </div>
  );
}

/** 和电脑下 */
function Solo({ back }: { back: () => void }) {
  const [board, setBoard] = useState<number[]>(() => Array(N * N).fill(0)); const [last, setLast] = useState(-1); const [over, setOver] = useState('');
  const [activity] = useState(() => roundActivity('solo:gomoku'));
  useEffect(() => { if (over) activity.finish(); }, [over, activity]);
  const play = (i: number) => {
    if (over || board[i]) return; activity.start(); const b = board.slice(); b[i] = 1; sfx('door');
    if (wins(b, i % N, Math.floor(i / N), 1)) { setBoard(b); setLast(i); setOver('You win!'); bump('fun', 20); sfx('ok'); return; }
    const j = aiMove(b, 2); if (j < 0) { setBoard(b); setOver('Draw'); return; }
    b[j] = 2; setBoard(b); setLast(j);
    if (wins(b, j % N, Math.floor(j / N), 2)) { setOver('The computer won. Play again'); bump('fun', 8); }
  };
  return (
    <div className="ph-app">
      <Head title="Gomoku · vs Computer" sub={over || 'You play black and go first. Five in a row wins'} onBack={back} />
      <div className="ph-body"><Board board={board} last={last} onPlay={play} canPlay={!over} />
        <div className="list"><button className="primary" style={{ width: '100%' }} onClick={() => { recordPlay('solo:gomoku', 'selected'); activity.reset(); setBoard(Array(N * N).fill(0)); setLast(-1); setOver(''); }}>New game</button></div></div>
    </div>
  );
}

/** 和好友联机下 */
function Online({ id, back }: { id: string; back: () => void }) {
  const g = useNet((s) => s.games[id]), me = useNet((s) => s.me);
  useEffect(() => { send({ t: 'game.get', id }); }, [id]);
  if (!g || !me) return <div className="ph-app"><Head title="Gomoku" onBack={back} /><Empty>This game is over or no longer exists.</Empty></div>;
  const mine = g.a.id === me.id ? 1 : 2; const foe = mine === 1 ? g.b : g.a; const myTurn = !g.winner && g.turn === mine;
  const status = g.winner ? (g.winner === 3 ? 'Draw' : g.winner === mine ? 'You win!' : `${foe.name} won`) : myTurn ? 'Your move' : `Waiting for ${foe.name}…`;
  return (
    <div className="ph-app">
      <Head title={`Gomoku · ${foe.name}`} sub={`You play ${mine === 1 ? 'Black' : 'White'} · ${status}`} onBack={back} />
      <div className="ph-body"><Board board={g.board} last={g.last} onPlay={(i) => act({ t: 'game.move', id, i })} canPlay={myTurn} />
        <div className="list">{!g.winner && <button className="primary" style={{ width: '100%' }} onClick={() => act({ t: 'game.resign', id })}>Resign</button>}</div></div>
    </div>
  );
}

/** 棋牌室：五子棋（只玩不赌） */
export default function GameRoom({ back, startWith }: { back: () => void; startWith?: Pub | null }) {
  const friends = useNet((s) => s.friends), games = useNet((s) => s.games), me = useNet((s) => s.me), status = useNet((s) => s.status);
  const [solo, setSolo] = useState(false); const [soloXq, setSoloXq] = useState(false); const [soloRv, setSoloRv] = useState(false); const [open, setOpen] = useState<string | null>(null);
  useEffect(() => { if (status === 'on') send({ t: 'game.list' }); }, [status]);
  useEffect(() => { if (solo || soloXq || soloRv || open) hit('game'); }, [solo, soloXq, soloRv, open]);
  useEffect(() => { if (startWith) act({ t: 'game.invite', to: startWith.id }); }, [startWith]);
  if (solo) return <Solo back={() => setSolo(false)} />;
  if (soloXq) return <XqSolo back={() => setSoloXq(false)} />;
  if (soloRv) return <RvSolo back={() => setSoloRv(false)} />;
  if (open) return games[open]?.kind === 'xiangqi' ? <XqOnline id={open} back={() => setOpen(null)} /> : games[open]?.kind === 'reversi' ? <RvOnline id={open} back={() => setOpen(null)} /> : <Online id={open} back={() => setOpen(null)} />;
  const list = Object.values(games).sort((a, b) => b.t - a.t);
  return (
    <div className="ph-app">
      <Head title="Board Games" sub="Gomoku, Chinese chess, Reversi · For fun, no betting" onBack={back} />
      <div className="ph-body"><div className="list">
        <div className="li"><span className="ava sq">🤖</span><div><b>Gomoku · vs Computer</b><small>Warm up. Winning raises Fun</small></div><button onClick={() => { recordPlay('solo:gomoku', 'selected'); setSolo(true); }}>Start</button></div>
        <div className="li"><span className="ava sq">♟️</span><div><b>Chinese Chess · vs Computer</b><small>Park-grandpa level. Take-backs allowed… not</small></div><button onClick={() => { recordPlay('solo:xiangqi', 'selected'); setSoloXq(true); }}>Start</button></div>
        <div className="li"><span className="ava sq">⚫</span><div><b>Reversi · vs Computer</b><small>Sandwich a piece to flip it. Hold all four corners and you're set</small></div><button onClick={() => { recordPlay('solo:reversi', 'selected'); setSoloRv(true); }}>Start</button></div>
        {list.length > 0 && <h4>My games</h4>}
        {list.map((g) => { const foe = g.a.id === me?.id ? g.b : g.a; const mine = g.a.id === me?.id ? 1 : 2; return (
          <div className="li tap" key={g.id} onClick={() => setOpen(g.id)}><Avatar id={foe.id} name={foe.name} /><div><b>{g.kind === 'xiangqi' ? 'Chinese Chess' : g.kind === 'reversi' ? 'Reversi' : 'Gomoku'} · vs {foe.name}</b><small>{g.winner ? (g.winner === mine ? 'You won' : g.winner === 3 ? 'Draw' : 'You lost') : g.turn === mine ? 'Your turn' : 'Their turn'}</small></div><span className="meta">›</span></div>
        ); })}
        <h4>Challenge a friend</h4>
        {friends.map((f) => <div className="li" key={f.id}><Avatar id={f.id} name={f.name} on={f.on} /><div><b>{f.name}</b><small>{f.on ? 'Online' : 'Offline (they\'ll see it when they\'re on)'}</small></div><button onClick={() => act({ t: 'game.invite', to: f.id })}>Gomoku</button><button onClick={() => act({ t: 'game.invite', to: f.id, kind: 'xiangqi' })}>Chinese Chess</button><button onClick={() => act({ t: 'game.invite', to: f.id, kind: 'reversi' })}>Reversi</button></div>)}
        {!friends.length && <Empty>Add friends to challenge them.</Empty>}
      </div></div>
    </div>
  );
}

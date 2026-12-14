'use client';
import { recordPlay, roundActivity } from '../activityPlay';
import { useEffect, useMemo, useState } from 'react';
import { aiMove, apply, count, initBoard, legalMoves, nextTurn, winnerOf } from '../../server/reversi.mjs';
import { act, send, useNet } from '../net';
import { bump } from '../store';
import { sfx } from '../sfx';
import { Empty, Head } from './ui';

function Board({ board, last, who, canPlay, onPlay }: { board: number[]; last: number; who: number; canPlay: boolean; onPlay: (i: number) => void }) {
  const can = useMemo(() => new Set<number>(canPlay ? legalMoves(board, who) : []), [board, who, canPlay]);
  return (
    <div className="reversi">
      {board.map((v, i) => <button key={i} className={(v === 1 ? 'b' : v === 2 ? 'w' : can.has(i) ? 'can' : '') + (i === last ? ' last' : '')} disabled={!can.has(i)} aria-label={`Row ${Math.floor(i / 8) + 1}, column ${(i % 8) + 1}`} onClick={() => onPlay(i)} />)}
    </div>
  );
}
const score = (b: number[]) => { const [x, y] = count(b); return `Black ${x} : ${y} White`; };

/** 和电脑下：你执黑先走 */
export function RvSolo({ back }: { back: () => void }) {
  const [board, setBoard] = useState<number[]>(() => initBoard()); const [last, setLast] = useState(-1); const [turn, setTurn] = useState(1); const [note, setNote] = useState('');
  const w = winnerOf(board);
  const [activity] = useState(() => roundActivity('solo:reversi'));
  useEffect(() => { if (w) activity.finish(); }, [w, activity]);
  // 轮到电脑：等半秒再走，看得清它下在哪
  useEffect(() => {
    if (turn !== 2 || w) return;
    const h = setTimeout(() => {
      const j = aiMove(board, 2); if (j < 0) { setTurn(1); return; }
      const n = apply(board, j, 2); const nx = nextTurn(n, 2); setBoard(n); setLast(j); sfx('door');
      setNote(nx === 2 ? 'You have no moves. The computer goes again' : ''); setTurn(nx || 1);
    }, 550);
    return () => clearTimeout(h);
  }, [turn, board, w]);
  useEffect(() => { if (w === 1) { bump('fun', 20); sfx('ok'); } else if (w) bump('fun', 8); }, [w]);
  const play = (i: number) => {
    if (turn !== 1 || w) return; const n = apply(board, i, 1); if (n === board) return;
    activity.start();
    const nx = nextTurn(n, 1); setBoard(n); setLast(i); sfx('door'); setNote(nx === 1 ? 'The computer has no moves. You go again' : ''); setTurn(nx || 1);
  };
  const status = w ? (w === 1 ? 'You win!' : w === 2 ? 'The computer won. Play again' : 'Tie') : turn === 1 ? 'Your turn (black)' : 'Computer is thinking…';
  return (
    <div className="ph-app">
      <Head title="Reversi · vs Computer" sub={`${score(board)} · ${status}`} onBack={back} />
      <div className="ph-body"><Board board={board} last={last} who={1} canPlay={turn === 1 && !w} onPlay={play} />
        <div className="list">{note && <small className="tip">{note}</small>}<small className="tip">Sandwich your opponent's pieces to flip them to your colour. Pale dots show where you can play. When the board is full or neither side can move, whoever has more pieces wins.</small>
          <button className="primary" style={{ width: '100%' }} onClick={() => { recordPlay('solo:reversi', 'selected'); activity.reset(); setBoard(initBoard()); setLast(-1); setTurn(1); setNote(''); }}>New game</button></div></div>
    </div>
  );
}

/** 和好友联机下 */
export function RvOnline({ id, back }: { id: string; back: () => void }) {
  const g = useNet((s) => s.games[id]), me = useNet((s) => s.me);
  useEffect(() => { send({ t: 'game.get', id }); }, [id]);
  if (!g || !me) return <div className="ph-app"><Head title="Reversi" onBack={back} /><Empty>This game is over or no longer exists.</Empty></div>;
  const mine = g.a.id === me.id ? 1 : 2; const foe = mine === 1 ? g.b : g.a; const myTurn = !g.winner && g.turn === mine;
  const status = g.winner ? (g.winner === 3 ? 'Tie' : g.winner === mine ? 'You win!' : `${foe.name} won`) : myTurn ? 'Your move' : `Waiting for ${foe.name}…`;
  return (
    <div className="ph-app">
      <Head title={`Reversi · ${foe.name}`} sub={`You play ${mine === 1 ? 'Black' : 'White'} · ${score(g.board)} · ${status}`} onBack={back} />
      <div className="ph-body"><Board board={g.board} last={g.last} who={mine} canPlay={myTurn} onPlay={(i) => act({ t: 'game.move', id, i })} />
        <div className="list">{!g.winner && <button className="primary" style={{ width: '100%' }} onClick={() => act({ t: 'game.resign', id })}>Resign</button>}</div></div>
    </div>
  );
}

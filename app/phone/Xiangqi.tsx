'use client';
import { recordPlay, roundActivity } from '../activityPlay';
import { useEffect, useMemo, useState } from 'react';
import { COLS, NAMES, aiMove, apply, initBoard, legal, sideOf, winnerOf } from '../../server/xiangqi.mjs';
import { act, send, useNet } from '../net';
import { bump } from '../store';
import { sfx } from '../sfx';
import { Empty, Head } from './ui';

type Bd = string[];

/** 棋盘：自己这一方永远在下面 */
function XqBoard({ board, side, canPlay, last, onMove }: { board: Bd; side: number; canPlay: boolean; last: [number, number] | null; onMove: (from: number, to: number) => void }) {
  const [sel, setSel] = useState(-1);
  useEffect(() => { setSel(-1); }, [board]);
  const order = useMemo(() => { const a = Array.from({ length: 90 }, (_, i) => i); return side === 2 ? a.reverse() : a; }, [side]);
  const targets = useMemo(() => (sel < 0 ? new Set<number>() : new Set(order.filter((to) => legal(board, sel, to, side)))), [sel, board, side, order]);
  const tap = (i: number) => {
    if (!canPlay) return;
    if (sideOf(board[i]) === side) { setSel(i === sel ? -1 : i); return; }
    if (sel >= 0 && targets.has(i)) { onMove(sel, i); setSel(-1); }
  };
  return (
    <div className="xq">
      <span className="xq-river">Chu River　　　　Han Border</span>
      {order.map((i) => { const p = board[i]; const r = Math.floor(i / COLS); return (
        <button key={i} className={'xq-c' + (i === sel ? ' sel' : '') + (targets.has(i) ? ' can' : '') + (last && (last[0] === i || last[1] === i) ? ' last' : '') + (r === 4 || r === 5 ? ' river' : '')} onClick={() => tap(i)} aria-label={`Row ${r + 1}, column ${(i % COLS) + 1}${p ? ' ' + NAMES[p as keyof typeof NAMES] : ''}`}>
          {p && <i className={sideOf(p) === 1 ? 'red' : 'black'}>{NAMES[p as keyof typeof NAMES]}</i>}
        </button>
      ); })}
    </div>
  );
}

/** 和电脑下：玩家执红先走 */
export function XqSolo({ back }: { back: () => void }) {
  const [board, setBoard] = useState<Bd>(() => initBoard()); const [last, setLast] = useState<[number, number] | null>(null); const [turn, setTurn] = useState(1);
  const win = winnerOf(board);
  const [activity] = useState(() => roundActivity('solo:xiangqi'));
  useEffect(() => { if (win) activity.finish(); }, [win, activity]);
  useEffect(() => {
    if (turn !== 2 || win) return;
    const h = setTimeout(() => { const m = aiMove(board, 2); if (!m) { setTurn(1); return; } setBoard(apply(board, m[0], m[1])); setLast([m[0], m[1]]); setTurn(1); sfx('door'); }, 450);
    return () => clearTimeout(h);
  }, [turn, board, win]);
  useEffect(() => { if (win === 1) { bump('fun', 25); sfx('ok'); } else if (win === 2) bump('fun', 8); }, [win]);
  const move = (from: number, to: number) => { activity.start(); setBoard(apply(board, from, to)); setLast([from, to]); setTurn(2); sfx('door'); };
  return (
    <div className="ph-app">
      <Head title="Chinese Chess · vs Computer" sub={win ? (win === 1 ? 'You win!' : 'The computer won. Play again') : turn === 1 ? 'You play red. Your move' : 'Computer is thinking…'} onBack={back} />
      <div className="ph-body"><XqBoard board={board} side={1} canPlay={turn === 1 && !win} last={last} onMove={move} />
        <div className="list"><button className="primary" style={{ width: '100%' }} onClick={() => { recordPlay('solo:xiangqi', 'selected'); activity.reset(); setBoard(initBoard()); setLast(null); setTurn(1); }}>New game</button>
          <p className="tip">Tap one of your pieces, then where it should go (green dots are legal moves). Capture the enemy general to win.</p></div></div>
    </div>
  );
}

/** 和好友联机下：每一步由服务器校验 */
export function XqOnline({ id, back }: { id: string; back: () => void }) {
  const g = useNet((s) => s.games[id]), me = useNet((s) => s.me);
  useEffect(() => { send({ t: 'game.get', id }); }, [id]);
  if (!g || !me || !g.xq) return <div className="ph-app"><Head title="Chinese Chess" onBack={back} /><Empty>This game is over or no longer exists.</Empty></div>;
  const mine = g.a.id === me.id ? 1 : 2; const foe = mine === 1 ? g.b : g.a; const myTurn = !g.winner && g.turn === mine;
  const status = g.winner ? (g.winner === mine ? 'You win!' : `${foe.name} won`) : myTurn ? 'Your move' : `Waiting for ${foe.name}…`;
  return (
    <div className="ph-app">
      <Head title={`Chinese Chess · ${foe.name}`} sub={`You play ${mine === 1 ? 'Red' : 'Black'} · ${status}`} onBack={back} />
      <div className="ph-body"><XqBoard board={g.xq} side={mine} canPlay={myTurn} last={g.last >= 0 && g.from !== undefined ? [g.from, g.last] : null} onMove={(from, to) => act({ t: 'game.move', id, from, to })} />
        <div className="list">{!g.winner && <button className="primary" style={{ width: '100%' }} onClick={() => act({ t: 'game.resign', id })}>Resign</button>}</div></div>
    </div>
  );
}

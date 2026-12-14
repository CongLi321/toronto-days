'use client';
// 顶栏上的几小块（Hud.tsx 里的顶栏是别人写的文件，这里放新加的零件，那边只插一行）：
import { useNet } from './net';
import { SquarePanel } from './SquarePanel';
import { openSocialSquare } from './socialSquare';
import { openPhone } from './phone/Phone';
import { useGame } from './store';

const count = new Intl.NumberFormat('en-CA');

export function LiveChip() {
  const connected = useNet(s => s.status === 'on');
  const players = useNet(s => s.online);
  return <>
    <SquarePanel />
    <button type="button" className={connected ? 'live on' : 'live'} onClick={openSocialSquare} title="Find players · Online includes you">
      {connected && <i className="dot" aria-hidden="true" />}{connected ? count.format(players) + ' online' : 'Offline'}
    </button>
  </>;
}

export function CashChip() {
  const cash = useGame((s) => s.money);
  return (
    <span className="cash"><b>${Math.round(cash).toLocaleString('en-US')}</b><button className="plus" title="How to earn: Today's Hustle" aria-label="How to earn" onClick={() => openPhone('task')}>+</button></span>
  );
}

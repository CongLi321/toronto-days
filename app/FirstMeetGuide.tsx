'use client';

import { useEffect, useState } from 'react';
import { metPlayer } from './firstMeet';
import { usePlans } from './meetPlans';
import { useNet } from './net';
import { openPhone } from './phone/navigation';
import { openSocialSquare } from './socialSquare';
import { claimStarter, hit, selectFirstMeet, skipFirstMeet, useGame } from './store';
import styles from './firstMeet.module.css';

export default function FirstMeetGuide({ ready, reward, hint }: { ready: boolean; reward: number; hint: string }) {
  const [folded, fold] = useState(false);
  const panel = useGame(s => s.panel);
  const me = useNet(s => s.me?.id);
  const chats = useNet(s => s.chats);
  const { rows } = usePlans();
  useEffect(() => {
    if (!ready && metPlayer(me, chats, rows)) hit('meetPlayer');
  }, [ready, me, chats, rows]);

  // Keep listening while Messages is open, without covering the conversation.
  if (panel && !panel.startsWith('sp_')) return null;
  if (ready) return <div className="guide ready">
    <b>You met another player!</b>
    <button onClick={claimStarter}>Claim ${reward}</button>
  </div>;
  if (folded) return <button className={`guide fold ${styles.card}`} onClick={() => fold(false)}>Meet a player · ${reward}</button>;
  return <aside className={`guide ${styles.card}`} aria-label="Optional welcome challenge">
    <b>Meet a player · ${reward}</b>
    <small>{hint}</small>
    <button className="x" aria-label="Minimize welcome challenge" onClick={() => fold(true)}>−</button>
    <div className={styles.actions}>
      <button onClick={() => { selectFirstMeet(0); openSocialSquare(); }}>Find players</button>
      <button onClick={() => { selectFirstMeet(1); openPhone('meetups'); }}>Invite a friend</button>
    </div>
    <button className={styles.skip} onClick={skipFirstMeet}>Skip and explore</button>
  </aside>;
}

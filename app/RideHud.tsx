'use client';
// 路上的界面（3D 画面在 RideScene.tsx）：上面一条写着去哪、还有多久；几个按钮——换视角、喇叭、跳过；
// 自己开（走路、摩托、开车）的时候左右两个大按钮打方向，键盘是 ← → 或者 A D；前面被慢车压住了会提醒一句（对面车道空了再超）。
// Uber: the driver's name chip and the meter in the corner.
import { useEffect, useState } from 'react';
import { sfx } from './sfx';
import { DRIVES, NAMES, WAIT_TEXT, isGoRide } from './transit';
import { arriveRide, rideLive, setGas, steer, toggleCam, useRide } from './trip';
import { BUMP_SECS, rideTip, uberDriver } from './twoWay';
import './ride.css';

export default function RideHud() {
  const ride = useRide(); const [, tick] = useState(0);
  const drives = !!ride && DRIVES.includes(ride.way);
  useEffect(() => {
    if (!ride) return; document.body.classList.add('is-riding');
    const id = setInterval(() => tick((n) => n + 1), 120);
    const key = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase(); e.stopPropagation(); /* 路上的时候，别的快捷键（开手机、开地图）都不管用 */
      if (k === 'escape' || k === 'enter') { arriveRide(); return; }
      if (!drives) return;
      if (k === 'arrowleft' || k === 'a') steer(-1); else if (k === 'arrowright' || k === 'd') steer(1); else if (k === 'v') toggleCam(); else if (k === 'arrowup' || k === 'w') setGas(1); else if (k === 'arrowdown' || k === 's') setGas(-1); else if (k === ' ' || k === 'h') sfx('horn');
    };
    const up = (e: KeyboardEvent) => { if (['arrowup', 'w', 'arrowdown', 's'].includes(e.key.toLowerCase())) setGas(0); };
    window.addEventListener('keydown', key, true); window.addEventListener('keyup', up, true);
    return () => { clearInterval(id); window.removeEventListener('keydown', key, true); window.removeEventListener('keyup', up, true); setGas(0); document.body.classList.remove('is-riding'); };
  }, [ride, drives]);
  if (!ride) return null;
  const L = rideLive, [name, icon] = ride.way === 'metro' && isGoRide(ride.mins) ? ['GO Train', '🚆'] : NAMES[ride.way], waiting = L.phase === 'wait', left = Math.max(0, Math.ceil(((1 - L.progress) * ride.ms) / 1000));
  const tip = waiting ? '' : rideTip(ride.way, drives, L), bumped = L.t - L.crashAt < BUMP_SECS, drv = ride.way === 'taxi' ? uberDriver(ride.to) : null;
  return (
    <div className={'rh rh-' + ride.way}>
      <div className="rh-top">
        <b>{icon} {waiting ? WAIT_TEXT[ride.way] + '…' : `On the way to ${ride.toName}…`}</b>
        <span>{name} · {ride.fromName} → {ride.toName}{waiting ? '' : ` · ${left} s left`}</span>
        <i className="rh-bar"><em style={{ width: Math.round(L.progress * 100) + '%' }} /></i>
      </div>
      <div className="rh-btns">
        {drives && ride.way !== 'car' && <button onClick={toggleCam} title="Switch view (V)">🎥 View</button>}
        {(ride.way === 'ebike' || ride.way === 'car') && <button onClick={() => sfx('horn')} title="Horn (H)">📣 Horn</button>}
        <button data-skip onClick={arriveRide} title="Skip (Esc)">⏭ Skip</button>
      </div>
      {drv && <div className="rh-driver" data-driver><span aria-hidden="true">🧑‍✈️</span><b>Your driver: {drv.name}</b><small>★{drv.stars}</small></div>}
      {ride.way === 'taxi' && <div className="rh-meter"><small>Fare</small><b>${Math.round(Math.min(ride.fare, 10 + (ride.fare - 10) * L.progress))}</b></div>}
      {ride.way === 'metro' && <div className={'rh-led' + (isGoRide(ride.mins) ? ' go' : '')}>{ride.crowded ? 'Rush hour · Please hold on' : `Next stop · ${ride.toName.replace(/ · Go home$/, '')}`}</div>}{/* 车厢里的报站牌只报站名：回家那一趟的「 · 回家」只写在上面那一条里 */}
      {tip && <div className={'rh-tip' + (L.danger || bumped ? ' warn' : '')}>{tip}</div>}
      {drives && <>{/* on foot there is nothing to steer (walking is not in DRIVES any more): the character walks there by itself (RideScene.tsx) */}
        <button className="rh-steer l" aria-label="Left" onPointerDown={(e) => { e.preventDefault(); steer(-1); }}>◀</button>
        <button className="rh-steer r" aria-label="Right" onPointerDown={(e) => { e.preventDefault(); steer(1); }}>▶</button>
        {ride.way !== 'walk' && <>
          <button className="rh-pedal stop" aria-label="Brake" onPointerDown={(e) => { e.preventDefault(); setGas(-1); }} onPointerUp={() => setGas(0)} onPointerLeave={() => setGas(0)} onPointerCancel={() => setGas(0)}>Brake<small>↓</small></button>
          <button className="rh-pedal go" aria-label="Gas" onPointerDown={(e) => { e.preventDefault(); setGas(1); }} onPointerUp={() => setGas(0)} onPointerLeave={() => setGas(0)} onPointerCancel={() => setGas(0)}>Gas<small>↑</small></button>
        </>}
      </>}
    </div>
  );
}

'use client';
// 钓台左下角的钓鱼面板：抛竿 → 等口（浮漂假动、沉下去、能震的手机震一下）→ 提竿 → 遛鱼（按住收线、松手放线，指针留在绿段）→ 上岸以后卖、带回家、放生、存成图片。
// 一只拇指玩得了：拇指按的那个按钮不小于 64 像素，永远在面板右边同一个位置。浮漂和张力条都是 DOM 画的，不往屋里多画 3D 的东西（手机的预算紧）。
// 状态和结算在 fishUi.ts，算术在 fishing.ts；这里只管画、管时间（requestAnimationFrame）和手指。永远不改 panel，不写 mini。
// 挂在 InsideExtras.tsx 里（每间屋都挂，不是钓台就什么都不画）。屋子不是钓台了、出了门：面板自己关，这一竿作废。
import { useEffect, useRef, type KeyboardEvent, type PointerEvent } from 'react';
import { FIGHT } from './fishing';
import { binJunk, castLine, caughtOf, closeFish, cookFish, eveningNow, fishCard, fishNow, fishView, freeFish, needOwnButton, openFish, sellFish, strike, tickFish, useFish, type FishBtn } from './fishUi';
import type { Inside } from './households';
import { openShare } from './shareUi';
import { useGame, vegMax } from './store';
import './fish.css';
import { usePlans,meetAction } from './meetPlans';
import { useNet } from './net';
import { onDuty } from './store';

/* 上岸以后那几个去处，和占比那一页的〔开钓〕：点一下就做 */
const TAP: Partial<Record<FishBtn['id'], () => void>> = {
  cast: () => { castLine(performance.now()); },
  sell: () => { sellFish(); }, cook: () => { cookFish(); }, free: () => { freeFish(); }, bin: () => { binJunk(); },
  save: () => { const f = fishCard(fishNow()); if (f) openShare('fish', { fish: f }); },
  go: () => openFish('fish'),
};

/** 张力条：浅红是太松（会脱钩）、绿的是要待的那一段、深红是太紧（会断线）；下面一条细的是遛到几成了 */
function Gauge({ tension, progress }: { tension: number; progress: number }) {
  const [g0, g1] = FIGHT.green;
  return (
    <div className="rx-fish-gauge">
      <div className="rx-fish-bar" role="meter" aria-label="Line tension" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(tension)}>
        <span className="slip" style={{ left: 0, width: FIGHT.slipAt + '%' }} />
        <span className="ok" style={{ left: g0 + '%', width: g1 - g0 + '%' }} />
        <span className="snap" style={{ left: FIGHT.snapAt + '%', width: 100 - FIGHT.snapAt + '%' }} />
        <i className={tension >= g0 && tension <= g1 ? 'in' : ''} style={{ left: Math.max(0, Math.min(100, tension)) + '%' }} />
      </div>
      <div className="rx-fish-prog"><span style={{ width: Math.round(progress * 100) + '%' }} /></div>
    </div>
  );
}

export default function FishGame({ v }: { v: Inside }) {
  const u = useFish((s) => s);
  const money = useGame((s) => s.money), veg = useGame((s) => s.veg), vmax = useGame((s) => vegMax(s)), tally = useGame((s) => s.tally), mins = useGame((s) => s.mins);
  const plans=usePlans(), player=useNet(s=>s.me?.id), canMeet=useGame(s=>!onDuty(s));
  const lakePlans=player&&canMeet&&v.place==='sp_pinelake'&&u.step==='landed'&&u.c?.len?plans.rows.filter(r=>r.kind==='lake'&&!r.done&&!r.turns[player]):[];
  const pier = v.kind === 'pier', held = useRef(false);
  /* 手指是在哪个按钮上按下去的。按着〔按住收线〕的时候鱼上岸了，抬手那一下落在刚换出来的〔卖给渔具摊〕上：没在它上面按下去的，不算点了它 */
  const downOn = useRef('');
  /* 换了屋子不是钓台、出了门（这个组件跟着屋子卸下）：关面板，这一竿作废 */
  useEffect(() => { if (!pier) closeFish(); return () => { closeFish(); }; }, [v.id, pier]);
  /* 等口和遛鱼的时候每一帧往前走一步；别的时候不跑，省电 */
  const live = u.step === 'wait' || u.step === 'fight';
  useEffect(() => {
    if (!live) return;
    let id = 0; const loop = () => { tickFish(performance.now(), held.current); id = requestAnimationFrame(loop); };
    id = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(id);
  }, [live]);
  /* 不在遛鱼了就当手已经松开：下一条鱼从“没按着”开始 */
  useEffect(() => { if (u.step !== 'fight') held.current = false; }, [u.step]);
  /* 真咬钩时浮漂整个沉下去，能震的手机震一下（不能震的、不让震的，什么都不发生） */
  const sunk = u.step === 'wait' && u.bob === 'sunk';
  useEffect(() => { if (!sunk) return; try { navigator.vibrate?.(80); } catch { /* 有的浏览器在没点过页面时不让震，不要紧 */ } }, [sunk]);

  if (!pier) return null;
  if (u.step === 'off') return needOwnButton() ? <button className="rx-fish-open" onClick={() => openFish('fish')}>🎣 Start fishing</button> : null;
  const view = fishView(u, { money, veg, vegMax: vmax, evening: eveningNow(mins), caught: caughtOf(tally) });
  if (!view) return null;

  /* 提竿按在手指按下去的那一刻（不等松手）：触屏上 click 要等抬手，会吃掉一截 0.6 秒的窗口。键盘点的（detail 是 0）走 click */
  const hookDown = (e: PointerEvent<HTMLButtonElement>) => { e.preventDefault(); downOn.current = 'hook'; strike(performance.now()); };
  /* 收线：按住是收，松开、手指滑走、被系统打断都算松开 */
  const reelDown = (e: PointerEvent<HTMLButtonElement>) => { e.preventDefault(); downOn.current = 'reel'; held.current = true; try { e.currentTarget.setPointerCapture(e.pointerId); } catch { /* 拿不到也照样能按 */ } };
  const reelUp = () => { held.current = false; };
  const reelKey = (on: boolean) => (e: KeyboardEvent<HTMLButtonElement>) => { if (e.key !== ' ' && e.key !== 'Enter') return; e.preventDefault(); e.stopPropagation(); held.current = on; }; /* 不让空格、回车再传给游戏的快捷键 */
  const button = (b: FishBtn) => {
    const cls = 'rx-fish-b' + (b.big ? ' big' : '') + ' b-' + b.id;
    if (b.id === 'hook') return <button key={b.id} className={cls} onPointerDown={hookDown} onClick={(e) => { if (e.detail === 0) strike(performance.now()); }}>{b.text}</button>;
    if (b.id === 'reel') return <button key={b.id} className={cls} onPointerDown={reelDown} onPointerUp={reelUp} onPointerCancel={reelUp} onLostPointerCapture={reelUp} onKeyDown={reelKey(true)} onKeyUp={reelKey(false)} onContextMenu={(e) => e.preventDefault()}>{b.text}</button>;
    /* 键盘点的（detail 是 0）直接算；手指、鼠标点的，要是在这个按钮上按下去的才算 */
    return <button key={b.id} className={cls} disabled={b.off} onPointerDown={() => { downOn.current = b.id; }} onClick={(e) => { if (e.detail !== 0 && downOn.current !== b.id) return; downOn.current = ''; TAP[b.id]?.(); }}>{b.text}</button>;
  };
  const many = view.btns.length > 1;
  return (
    <div className={'rx-fish s-' + u.step + (sunk ? ' bite' : '')} role="region" aria-label="Fishing">
      <div className="rx-fish-top"><b>{view.title}</b><button className="rx-fish-x" aria-label="Close fishing" onClick={() => closeFish()}>✕</button></div>
      <div className={'rx-fish-body' + (many ? ' many' : '')}>
        <div className="rx-fish-text">
          {view.msg && <p className="rx-fish-msg" aria-live="polite">{view.msg}</p>}
          {view.bob && <div className={'rx-fish-sea ' + view.bob} aria-hidden="true"><i /></div>}
          {view.gauge && <Gauge tension={view.gauge.tension} progress={view.gauge.progress} />}
          {view.lines.map((t) => <p key={t}>{t}</p>)}
        </div>
        <div className="rx-fish-act">{view.btns.map(button)}{lakePlans.map(r=><button className="rx-fish-b" key={r.code} onClick={()=>meetAction('turn',{code:r.code,fish:u.c?.name,cm:u.cm})}>Add catch · {r.guest?.name||r.host.name}</button>)}</div>
      </div>
    </div>
  );
}

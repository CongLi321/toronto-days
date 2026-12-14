'use client';
// 建角色的第 4 步：抽一支出身签（2026-11-27）。只用网页元素和 CSS，不多画一点 3D。
// 三个样子：抽之前（说明、比例、规矩）→ 签筒晃 1.2 秒（同时等服务器回话，最多 3 秒）→ 签面（下面定住处，点「就这支，开始多漂」）。
//
// 几条不能破的规矩：
// - 不管抽到什么，晃多久、怎么翻出来都一样；不展示别的签，不做“差一点就中”，没有中大奖的特效。
// - 先亮签、再选落脚点：三个落脚点上写的是这支签下真的起步现金；家里安排住处的签只说一句话。
// - 任何签都可以放下，改按白手起家开始。放下是定的结果，不是再抽一次；放下以后这支签的 24 小时里拿不回来。
// - 没有「再抽一次」的按钮。点「上一步」回去改名字和长相，再回来还是这支签（lotClient.ts 记着）。
// 句子都在 originCard.ts（有测试钉着），这里只管摆；问服务器、记在本机在 lotClient.ts。
import { useEffect, useMemo, useRef, useState } from 'react';
import { ORIGINS, originOdds } from './origins';
import { LOT_TEXT, cardOf, lotNote, startChoices, startingFundsLabel } from './originCard';
import { askLot, lotSeen, lotUsed, putDown, type LotAnswer } from './lotClient';
import './origin.css';

/** 签筒至少晃这么久（毫秒）。抽到什么都是这么久 */
const SHAKE_MS = 1200;
/** 放下一支签以后按它开局的那一种 */
const PLAIN = ORIGINS.poor;
/** 原来建角色那一页默认选中的落脚点 */
const FIRST_START = 'baishizhou';
/* 点「上一步」再回来，选过的落脚点还在；开局以后放回默认的 */
let keptStart = FIRST_START;

/** name 写在签面上；look 现在用不到，留给以后签面上的「存成图片」；onDone(出身, 落脚点) 交回去开局 */
export default function OriginDraw({ name, onDone }: { name: string; look: number; onDone: (origin: string, start: string) => void }) {
  /* 这一次建角色已经亮过签（点了「上一步」又回来）：直接是签面 */
  const [ans, setAns] = useState<LotAnswer | null>(() => lotSeen());
  const [busy, setBusy] = useState(false), [waited, setWaited] = useState(false), [quick, setQuick] = useState(false);
  const [asking, setAsking] = useState(false), [start, setStart] = useState(keptStart);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null), goneAt = useRef(0);
  useEffect(() => () => { if (timer.current) clearTimeout(timer.current); }, []);
  /* 签面上方那句交代（24 小时内抽过了、这支签放下过）：答复一到就按当时的钟算好，不跟着每次重画变 */
  const note = useMemo(() => (ans ? lotNote(ans, Date.now()) : ''), [ans]);

  const draw = () => {
    if (busy) return;
    /* 系统设了「减少动态效果」：不晃，签一到就出签面 */
    const calm = typeof window !== 'undefined' && typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    setBusy(true); setQuick(false); setWaited(calm);
    if (!calm) timer.current = setTimeout(() => setWaited(true), SHAKE_MS);
    void askLot().then(setAns);
  };
  const pickStart = (id: string) => { keptStart = id; setStart(id); };
  const lay = () => { if (!ans) return; putDown(); setAns({ ...ans, down: true }); setAsking(false); };
  const take = () => {
    if (!ans || Date.now() - goneAt.current < 1500) return; /* 连点两下只开一次局 */
    goneAt.current = Date.now(); lotUsed(); keptStart = FIRST_START;
    onDone(ans.down ? PLAIN.id : ans.id, start);
  };

  /* 签筒在晃：签还没到，或者到了但还没晃够、玩家也没点跳过。抽到什么都走这一段，长短一样 */
  if (busy && !(ans && (waited || quick))) return (
    <div className="od" aria-live="polite">
      <h2>{LOT_TEXT.title}</h2>
      <button type="button" className="od-shake" onClick={() => setQuick(true)} aria-label="Revealing your backstory. Tap to skip the animation">
        <span className="od-key" aria-hidden="true">📖</span>
        <span>{quick ? 'Almost there…' : 'Revealing your backstory…'}</span>
        {!quick && <small>Tap to skip the animation</small>}
      </button>
    </div>
  );

  /* 抽之前 */
  if (!ans) return (
    <div className="od">
      <h2>{LOT_TEXT.title}</h2>
      <p>{LOT_TEXT.intro}</p>
      <ul className="od-stories" aria-label="Backstories and draw chances">
        {originOdds().map((o) => <li key={o.id}>
          <span className="od-icon" aria-hidden="true">{o.icon}</span>
          <span>
            <strong>{o.name}</strong>
            <small>{ORIGINS[o.id].preview}</small>
            <small className="od-funds">{startingFundsLabel(ORIGINS[o.id])}</small>
          </span>
          <b>{o.pct}%</b>
        </li>)}
      </ul>
      <p className="od-fine">{LOT_TEXT.oddsNote}</p>
      <p className="od-rules">{LOT_TEXT.rules}</p>
      <button type="button" className="go od-draw" onClick={draw}>{LOT_TEXT.draw}</button>
    </div>
  );

  /* 签面。这一世真正按哪一种开局：放下了就是白手起家 */
  const card = cardOf(ans.id), live = ans.down ? cardOf(PLAIN.id) : card, choices = startChoices(live ? live.id : PLAIN.id);
  return (
    <div className="od" aria-live="polite">
      <div className={ans.down ? 'od-card od-down' : 'od-card'}>
        {name && <small className="od-who">{name}</small>}
        {ans.down ? (
          <>
            <b><s>{card?.title}</s> <em>Set aside</em></b>
            {note && <p className="od-note">{note}</p>}
            <strong>{PLAIN.name}</strong>
            <p>{PLAIN.preview}</p>
            <p>{PLAIN.tip}.</p>{live?.goal && <p className="od-goal">{live.goal}</p>}
          </>
        ) : (
          <>
            <span className="od-tile" aria-hidden="true">{ORIGINS[ans.id as keyof typeof ORIGINS]?.icon}</span>
            {note && <p className="od-note">{note}</p>}
            <b>{card?.title}</b>
            <small className="od-odds">{card?.odds}</small>
            {card && <p>{ORIGINS[card.id].preview}</p>}
            <p>{card?.brings}</p>{card && <strong className="od-funds">{startingFundsLabel(ORIGINS[card.id])}</strong>}{card?.goal && <p className="od-goal">{card.goal}</p>}
          </>
        )}
      </div>
      {live && <p className="od-packed"><strong>In your moving box</strong> {live.gift} · Place it at home.</p>}
      {live?.home ? <p className="od-home">{live.home}</p> : (
        <>
          <p className="od-pick">{LOT_TEXT.pickHome}</p>
          <div className="opts">{choices.map((c) => <button type="button" key={c.id} className={start === c.id ? 'on' : ''} aria-pressed={start === c.id} onClick={() => pickStart(c.id)}><b>{c.title}</b><small>{c.sub}</small></button>)}</div>
        </>
      )}
      {ans.by === 'local' && <p className="od-local">{LOT_TEXT.local}</p>}
      {asking ? (
        <div className="od-ask" role="group" aria-label={LOT_TEXT.down}>
          <p>{LOT_TEXT.downAsk}</p>
          <div><button type="button" className="od-yes" onClick={lay}>{LOT_TEXT.downYes}</button><button type="button" className="ghost" onClick={() => setAsking(false)}>{LOT_TEXT.downNo}</button></div>
        </div>
      ) : (
        <div className="od-acts">
          <button type="button" className="go" onClick={take}>{ans.down ? 'Start my Toronto life' : LOT_TEXT.take}</button>
          {!ans.down && ans.id !== PLAIN.id && <button type="button" className="od-lay" onClick={() => setAsking(true)}>{LOT_TEXT.down}</button>}
        </div>
      )}
    </div>
  );
}

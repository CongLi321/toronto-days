'use client';
import { useEffect, useRef, useState } from 'react';
import { ACH_META, GIFT_NAMES, TITLE_PUBLIC, cardOf, nextCards, wornId } from './achCards';
import { achTitle } from './achTitles';
import { WALL_LINK, closeCard, nextLine, openWall, popHeld, prizeLine, resetAch, revealNext, useAch, wearTitle, wornLine, type AchPrize } from './achUi';
import AchWall from './AchWall';
import { FURN } from './data';
import Face from './Face';
import { useNet } from './net';
import { openShare, shareNow, useShare } from './shareUi';
import { ACHIEVEMENTS, useGame } from './store';
import { useRide } from './trip';
import './ach.css';

type Ach = (typeof ACHIEVEMENTS)[number];
const BY_ID = new Map(ACHIEVEMENTS.map((a) => [a.id, a] as const));
/** 这张卡给了什么：奖金、称号、摆设的叫法（三样都可能没有）。摆设的叫法和卡册里写的是同一张表 */
const prizeOf = (a: Ach): AchPrize => ({ reward: a.reward, title: achTitle(a.id), gift: a.gift && FURN[a.gift] ? GIFT_NAMES[a.gift] || `1 × ${FURN[a.gift].name}` : '' });

function Card({ id }: { id: string }) {
  const s = useGame((x) => x), me = useNet((x) => x.me), friends = useNet((x) => x.friends.length), love = useNet((x) => x.love);
  const pending = useAch(u => u.queue.length);
  const [said, setSaid] = useState(''), sheet = useRef<HTMLDivElement>(null);
  /* 名字用服务器认过的那个；没连上就用存档里的 */
  const name = me?.name || s.name || 'Newcomer', card = cardOf(id, s, name), a = BY_ID.get(id), gone = !card || !a;
  /* 卡开着的时候这张卡没了（重新开始、换了一份存档）：收起来 */
  useEffect(() => { if (gone) closeCard(); }, [gone]);
  useEffect(() => {
    /* 卡开着的时候键盘归这张卡：Esc 关掉；别的键不往下传，免得按 M、P 触发游戏的快捷键（它们挂在 window 上）。
       「存成图片」的面板盖在卡上面的时候键盘归它，这里一个键都不拦——不然按一下 Esc 会把面板和卡一起关掉。卡册那边也是这样让着这张卡的 */
    const key = (e: KeyboardEvent) => {
      if (shareNow() || document.querySelector('dialog[open]')) return;
      e.stopPropagation();
      if (e.key === 'Escape') closeCard();
      if (e.key === 'Tab') {
        const items = sheet.current?.querySelectorAll<HTMLButtonElement>('button');
        if (!items?.length) return;
        const first = items[0], last = items[items.length - 1];
        if (e.shiftKey && (document.activeElement === first || document.activeElement === sheet.current)) { e.preventDefault(); last.focus(); }
        else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
      }
    };
    window.addEventListener('keydown', key, true);
    /* 把焦点挪到卡上：不然焦点还留在刚才点的那个按钮上，按一下回车又开一次 */
    const previous = document.activeElement;
    sheet.current?.focus({ preventScroll: true });
    return () => { window.removeEventListener('keydown', key, true); if (previous instanceof HTMLElement && previous.isConnected) previous.focus({ preventScroll: true }); };
  }, []);
  if (!card || !a) return null;

  const title = achTitle(id), worn = wornId(s) === id, prize = prizeLine(prizeOf(a));
  /* 戴上了，那句话就写在卡下面；摘下了，把那句话拿掉（按钮上的字自己会变回「戴上称号」） */
  const wear = () => setSaid(wearTitle(id) ? wornLine(title, TITLE_PUBLIC) : '');
  /* 最下面那一行：先找同一类里离得最近的，没有就找全部里最近的 */
  const cat = ACH_META[id]?.cat, soc = { partner: !!love.partner, married: love.married };
  const near = nextCards(s, friends, soc, 1, cat)[0] || nextCards(s, friends, soc, 1)[0] || null, nearCard = near ? BY_ID.get(near.id) : undefined;
  const catDone = ACHIEVEMENTS.every((x) => ACH_META[x.id]?.cat !== cat || s.ach.includes(x.id));
  const toWall = (c?: string) => { closeCard(); openWall(c); };

  return (
    <div className="ach-scrim" onClick={closeCard}>
      <div className="ach-one" ref={sheet} tabIndex={-1} role="dialog" aria-modal="true" aria-label={'Achievement card: ' + card.name} onClick={(e) => e.stopPropagation()}>
        <div className={'ach-stage ach-' + card.tier}>
          <div className="ach-turn">
            <div className="ach-back" aria-hidden="true"><span>Toronto Days</span></div>
            <div className="ach-paper">
              <div className="ach-top"><em className="ach-ribbon">{card.ribbon}</em><em className="ach-no">{card.no}</em></div>
              <i className="ach-ico" aria-hidden="true">{card.icon}</i>
              <b className="ach-name">{card.name}</b>
              <p className="ach-cond">{card.desc}</p>
              <Face look={s.look} name={name} className="ach-me" />
              <span className="ach-who">{card.who}</span>
              <span className="ach-when">{card.when}</span>
              {prize && <span className="ach-prize">{prize}</span>}
              <small className="ach-foot">{card.foot}</small>
            </div>
          </div>
        </div>
        <div className="ach-side">
          {said && <p className="ach-said" role="status">{said}</p>}
          <div className="ach-btns">
            <button className="ach-btn ach-btn-gold" onClick={() => openShare('ach', { id })}>Share card</button>
            {title && <button className="ach-btn ach-btn-ghost" onClick={wear}>{worn ? 'Wearing · Take off' : 'Wear title'}</button>}

            <button className="ach-btn" onClick={closeCard}>{pending ? 'Next card' : 'Done'}</button>
          </div>
          {near && nearCard
            ? <button className="ach-next" onClick={() => toWall(ACH_META[near.id]?.cat)}>{nextLine({ icon: nearCard.icon, name: nearCard.name, now: near.now, need: near.need })}</button>
            : catDone ? <p className="ach-next">{nextLine(null)}</p> : <button className="ach-next" onClick={() => toWall(cat)}>{WALL_LINK}</button>}
        </div>
      </div>
    </div>
  );
}

export default function AchLayer() {
  const card = useAch(u => u.card), wall = useAch(u => u.wall), first = useAch(u => u.queue[0]);
  const busy = useGame(s => popHeld(s, false, false)), riding = !!useRide(), sharing = !!useShare();
  useEffect(() => {
    if (first && !card && !wall && !busy && !riding && !sharing) revealNext();
  }, [first, card, wall, busy, riding, sharing]);
  useEffect(() => resetAch, []);
  return <>{wall && <AchWall />}{card && <Card key={card} id={card} />}</>;
}

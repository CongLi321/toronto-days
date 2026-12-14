'use client';
// 成就卡册：五十多张成就卡都摆在这里。拿到的按档次（铜 / 银 / 金）描边，点开是整张卡；没拿到的把名字、条件、进度、奖励都写出来，一样不藏。
// 它自己是一层（层级 44：在手机和“我的资料”上面，在成就横幅 45、整张卡 46 下面），不是手机里的应用——手机桌面两页刚好排满。
// 这里只管摆：哪张卡算拿到、进度是多少、称号是哪个，都从 achCards.ts 问；开着没开着、停在哪一类，记在 achUi.ts。
// 卡册上没有名次，也没有“超过百分之几的玩家”：卡是各人本机记的，没有那种数据。不催签到、不催加好友（“差一点”那三张由 nextCards 挑，它不推那几张）。
import { useEffect, useRef, useState } from 'react';
import { ACH_META, CATS, TIER_NAME, doorLine, nextCards, progOf, rewardText, shownTitle, tierOf, wornId } from './achCards';
import { achTitle } from './achTitles';
import { closeWall, openCard, openWall, useAch, wearTitle } from './achUi';
import { useNet } from './net';
import { shareNow } from './shareUi';
import { ACHIEVEMENTS, useGame } from './store';
import { tallyAt } from './tally';
import './achWall.css';

const BY_ID = new Map(ACHIEVEMENTS.map((a) => [a.id, a] as const));
/** 进度里的数：整数，大数带千分位。progOf 给的本来就是不小于 0 的整数；这里再把一道关，不是正常的数当 0，屏幕上不会出现 NaN */
const num = (v: number): string => (Number.isFinite(v) ? Math.max(0, Math.floor(v)) : 0).toLocaleString('en-US');
const pct = (now: number, need: number): number => (need > 0 && Number.isFinite(now) ? Math.max(0, Math.min(100, (now / need) * 100)) : 0);
/** 一条进度：12/30。显示的“现在”不超过“要多少” */
const Prog = ({ now, need }: { now: number; need: number }) => <><i className="ach-wall-bar"><em style={{ width: pct(now, need) + '%' }} /></i><em className="ach-wall-num">{num(Math.min(now, need))}/{num(need)}</em></>;

function Wall() {
  const s = useGame((x) => x), friends = useNet((x) => x.friends.length), love = useNet((x) => x.love);
  const cat = useAch((x) => x.cat), card = useAch((x) => x.card);
  const [picking, setPicking] = useState(false), sheet = useRef<HTMLDivElement>(null);
  useEffect(() => {
    /* 卡册开着的时候键盘归卡册：Esc 关掉；别的键不往下传，免得按 M、P 触发游戏的快捷键（它们挂在 window 上）。
       整张卡、分享面板盖在卡册上面的时候键盘归它们，这里一个键都不拦——不然按一下 Esc 会把上面那层和卡册一起关掉。 */
    const key = (e: KeyboardEvent) => { if (card || shareNow()) return; e.stopPropagation(); if (e.key === 'Escape') closeWall(); };
    window.addEventListener('keydown', key, true);
    return () => window.removeEventListener('keydown', key, true);
  }, [card]);
  /* 把焦点挪到卡册上：不然焦点还留在刚才点的那个入口按钮上，按一下回车又开一次 */
  useEffect(() => { sheet.current?.focus(); }, []);

  const soc = { partner: !!love.partner, married: love.married };
  const has = new Set(s.ach), got = ACHIEVEMENTS.filter((a) => has.has(a.id));
  const tiers = { cu: 0, ag: 0, au: 0 }; for (const a of got) tiers[tierOf(a.id)]++;
  /* 一张卡都没有的类不出页签（钓鱼的卡要等钓鱼那边加）：没法拿到的卡不摆出来 */
  const tabs = CATS.map((c) => { const inIt = ACHIEVEMENTS.filter((a) => ACH_META[a.id]?.cat === c.id); return { id: c.id, name: c.name, total: inIt.length, got: inIt.filter((a) => has.has(a.id)).length }; }).filter((t) => t.total > 0);
  /* 停在哪一类：achUi.ts 里记着的那一类；没挑过、给了个不认识的、那一类现在一张卡都没有，就停在第一类，不空着 */
  const cur = tabs.find((t) => t.id === cat) || tabs[0];
  const inCat = cur ? ACHIEVEMENTS.filter((a) => ACH_META[a.id]?.cat === cur.id) : [];
  const mine = inCat.filter((a) => has.has(a.id)), todo = inCat.filter((a) => !has.has(a.id));
  const near = nextCards(s, friends, soc, 3);
  /* 称号：戴着的是卡的 id，字从表里查。能换的只有已经拿到、而且带称号的卡 */
  const worn = wornId(s), title = shownTitle(s), titled = got.filter((a) => achTitle(a.id));

  return (
    <div className="ach-wall-scrim" onClick={closeWall}>
      <div className="ach-wall" ref={sheet} tabIndex={-1} role="dialog" aria-modal="true" aria-label="Achievement card book" onClick={(e) => e.stopPropagation()}>
        <div className="ach-wall-h">
          <div><b>Achievement Cards</b><small>{got.length} / {ACHIEVEMENTS.length} cards · Gold {tiers.au} · Silver {tiers.ag} · Bronze {tiers.cu}</small></div>
          <button aria-label="Close" onClick={closeWall}>✕</button>
        </div>
        <div className="ach-wall-body">
          <div className="ach-wall-title">
            {worn
              ? <><span>Current title:<b>{title}</b></span><span className="ach-wall-title-btns">{titled.length > 1 && <button onClick={() => setPicking(!picking)}>Change</button>}<button className="ghost" onClick={() => { wearTitle(worn); setPicking(false); }}>Use level title</button></span></>
              : <><span>Current title:<b>{title}</b>(earned by experience).{titled.length ? '' : 'Earn a card with a title to change it.'}</span>{titled.length > 0 && <button onClick={() => setPicking(!picking)}>Change</button>}</>}
            {picking && titled.length > 0 && (
              <div className="ach-wall-pick">
                {titled.map((a) => <button key={a.id} className={a.id === worn ? 'on' : ''} title={a.name} onClick={() => { if (a.id !== worn) wearTitle(a.id); /* 再点戴着的那一个会被当成“摘下”，所以它点了只收起这一排 */ setPicking(false); }}>{a.icon} {achTitle(a.id)}</button>)}
              </div>
            )}
          </div>
          {near.length > 0 && (
            <div className="ach-wall-sec"><h4>Almost</h4>
              {near.map((n) => { const a = BY_ID.get(n.id); if (!a) return null; return (
                <button key={n.id} className="ach-wall-near" onClick={() => openWall(ACH_META[n.id]?.cat)}>
                  <b>{a.icon} {a.name}</b>
                  {n.need > 1 ? <Prog now={n.now} need={n.need} /> : <span>{a.desc}</span>}
                  <small>{rewardText(n.id)}</small>
                </button>
              ); })}
            </div>
          )}
          <div className="ach-wall-tabs">
            {tabs.map((t) => <button key={t.id} data-cat={t.id} className={cur && t.id === cur.id ? 'on' : ''} onClick={() => openWall(t.id)}>{t.name} {t.got}/{t.total}</button>)}
          </div>
          {mine.length > 0 && (
            <div className="ach-wall-got">
              {mine.map((a) => { const tier = tierOf(a.id), at = tallyAt(s.tally, a.id); return (
                <button key={a.id} className={'ach-wall-tile ach-wall-' + tier} title={a.desc} onClick={() => openCard(a.id)}>
                  <em className="ach-wall-tier">{TIER_NAME[tier]}</em>{a.id === worn && <em className="ach-wall-worn">Wearing</em>}
                  <i>{a.icon}</i><b>{a.name}</b>
                  {/* 这一版以前拿到的卡没有记日期：不补、不编 */}
                  <small>{at ? `Game day ${at[0] + 1}` : 'Earned earlier'}</small>
                </button>
              ); })}
            </div>
          )}
          {todo.length > 0 ? (
            <div className="ach-wall-lock">
              {todo.map((a) => { const tier = tierOf(a.id), [now, need] = progOf(a.id, s, friends, soc); return (
                <div key={a.id} className={'ach-wall-row ach-wall-' + tier}>
                  <b><span>🔒 {a.name}</span><em className="ach-wall-tier">{TIER_NAME[tier]}</em></b>
                  <span>{a.desc}</span>
                  {/* 只有是 / 否的卡（要多少 = 1）不画进度条 */}
                  {need > 1 && <div className="ach-wall-prog"><Prog now={now} need={need} /></div>}
                  <small>Reward:{rewardText(a.id)}</small>
                  {a.id === 'door100' && <small>{doorLine()}</small>}
                </div>
              ); })}
            </div>
          ) : cur && <p className="ach-wall-done">You have every card in this category.</p>}
          <p className="ach-wall-foot">Foods eaten and doors entered are counted from this version on. For shifts, older saves use the lowest count we can verify.</p>
        </div>
      </div>
    </div>
  );
}

/** 卡册这一层。没人说“打开”、角色还没建好的时候什么都不画；关掉再开，“换称号”那一排从收着的样子重新来 */
export default function AchWall() {
  const open = useAch((x) => x.wall), created = useGame((x) => x.created);
  return open && created ? <Wall /> : null;
}

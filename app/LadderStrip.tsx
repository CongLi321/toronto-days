'use client';
// 左上角的「下一步」条：新手 20 步领完以后，占原来新手任务的位置，一直指着梯子上眼下的那一档（算术和原话都在 bigGoal.ts）。
// 为什么要有：新手任务把眼睛训练了 20 次去看这个位置，第 20 步一领完这里就空了；下一个价钱是 $9,000，屏幕上却没有人再提它。
// 刚进账的那 2.5 秒换成「＋$312 · 还差 $5,888」：让人当场看见这一个班离目标近了多少。
// 让路的规矩和新手任务那一条一样：手机开着不出；手上接着跑腿时，红的那一条占这个位置，这条不出；
// 进了屋、在路上由样式表管（复用 guide 这个类名，多出来的样式在 loop.css）。
import { useEffect, useRef, useState } from 'react';
import { rungBold, rungFlash, rungTip } from './bigGoal';
import { STARTER } from './data';
import { openPhone } from './phone/Phone'; import { rungPlace } from './findPlaces'; import { goPlace } from './placeGo';
import { useRung } from './rungUi';
import { useGame, type Ledger } from './store';
import './loop.css';

/** 进账以后那一行停多久（毫秒） */
export const FLASH_MS = 2500;
/** 上一回看到的：流水最上面是哪一笔、现金加存款一共多少 */
export interface Seen { top: Ledger | undefined; sum: number }

/** 这一下进了多少账：流水最上面新压上去的那几笔里，进账的加起来。
 *  从存款里取出来的不算（withdraw 先减存款、再记一笔进账，钱只是换了个口袋）：流水上的数比「现金加存款」多出来的那一截就是它，减掉。
 *  认不出是「压上去」的返回 0：读档、重新开始是整本流水换掉，原来最上面那一笔不在新的里面。sum 是现在的现金加存款 */
export function gotOf(was: Seen, ledger: readonly Ledger[], sum: number): number {
  const k = was.top ? ledger.indexOf(was.top) : ledger.length; /* 原来最上面那一笔现在排第几，它前面的都是新的 */
  if (k < 1 || k > 8) return 0;
  let all = 0, plus = 0;
  for (const l of ledger.slice(0, k)) { all += l.amt; if (l.amt > 0) plus += l.amt; }
  const moved = Math.max(0, all - (sum - was.sum)), got = Math.round(plus - moved);
  return got > 0 ? got : 0; /* 数坏了（NaN）也落在这里，不闪 */
}

export default function LadderStrip() {
  const done = useGame((s) => !STARTER[s.starter.step]), errand = useGame((s) => !!s.errand), phone = useGame((s) => s.panel === 'phone');
  const ledger = useGame((s) => s.ledger), money = useGame((s) => s.money), bank = useGame((s) => s.bank);
  const r = useRung(); const [fold, setFold] = useState(false); const [flash, setFlash] = useState<{ got: number } | null>(null);
  const seen = useRef<Seen | null>(null);
  /* 现金和存款每变一次都记下来，流水多出一笔时才有「上一刻」可比。刚挂上的那一次只记不闪：存档里本来就有的流水不是刚进的账 */
  useEffect(() => {
    const was = seen.current, sum = money + bank; seen.current = { top: ledger[0], sum };
    if (!was || ledger[0] === was.top) return;
    const got = gotOf(was, ledger, sum); if (got > 0) setFlash({ got });
  }, [ledger, money, bank]);
  useEffect(() => { if (!flash) return; const h = setTimeout(() => setFlash(null), FLASH_MS); return () => clearTimeout(h); }, [flash]);
  if (!r || !done || errand || phone) return null;
  if (flash) return <div className="guide ladder flash" role="status"><b>{rungFlash(r, flash.got)}</b></div>;
  /* 收起来的小圆条只写百分比。够了就不让收着：绿底那一条和它的按钮得看得见 */
  if (fold && !r.ready) return <button className="guide ladder fold" title={rungTip(r)} onClick={() => setFold(false)}>🎯 {r.pct}%</button>;
  /* 数够了却卡住的两种情形（钱在存款里、还欠着钱）都是去「多村银行」办：取钱和补交欠款都在那一页 */
  const toBank = !r.ready && r.left <= 0 && /withdraw|at the bank|from the bank|\bdebt|\bowe/i.test(r.blocked);
  return (
    <div className={'guide ladder' + (r.ready ? ' ready' : '')}>
      <button className="ladder-main" title={rungTip(r)} onClick={() => openPhone('plan')}><b>{rungBold(r)}</b><small>{r.how}</small></button>
      {/* 指标和车要人去市中心的车城 4S 店：「去办」就是坐车过去、到了直接进店（placeGo.ts）。「一次还清」的按钮在手机「找房」最上面那一行，别的档都从「买房计划」里那张卡接着走 */}
      {r.ready && <button onClick={() => { const p = rungPlace(r); if (p) goPlace(p); else openPhone(r.kind === 'loan' ? 'house' : 'plan'); }}>Do it</button>}
      {toBank && <button onClick={() => openPhone('bank')}>To the bank</button>}
      {!r.ready && <button className="x" title="Hide" onClick={() => setFold(true)}>–</button>}
    </div>
  );
}

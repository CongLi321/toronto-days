'use client';
// 手机「买房计划」里的那张卡「眼下这一步」：梯子上现在该办的那一档（算术和原话在 bigGoal.ts，订阅在 rungUi.ts）。
// 为什么要有：手上有房贷时，下面那张房子的卡指着一套银行不批的房；五套买齐以后这一页原来只剩一句话。
// 这张卡说清楚这段时间该办哪一件、要多少、还差多少、去哪办；整把梯子走完了才写 LADDER_END。
// 不引 Phone.tsx（它引 PlanApp，PlanApp 引这里，会绕成一圈）：要跳去别的应用，由外面把 open 递进来；没递就不出按钮。
import type { ReactNode } from 'react';
import { LADDER_END, WHILE_LOAN, type Rung } from '../bigGoal';
import { BUYABLE } from '../homeGoal';
import { useRung } from '../rungUi'; import { PLACE_DEFS } from '../data'; import { rungPlace } from '../findPlaces'; import { goPlace } from '../placeGo';
import { useGame } from '../store';
import '../loop.css';

/** 五套都买下以后，卡上的第一句（有房贷时的第一句是 bigGoal.ts 的 WHILE_LOAN） */
export const ALL_HOMES = 'You\'ve bought every home you can. Next, take care of this:';
const yuan = (n: number) => '$' + Math.round(n).toLocaleString('en-US');

/** 进度条下面左边那半句：这一档要的是多少 */
function want(r: Rung): ReactNode {
  if (r.kind === 'loan') return <>Mortgage left <b>{yuan(r.need)}</b></>;
  if (r.kind === 'home') return <>Down payment <b>{yuan(r.need)}</b></>;
  /* 小楼各栋价钱不一样，梯子上记的是起步价，不能写成「要付」 */
  if (r.kind === 'plot') return <>Cheapest house <b>{yuan(r.need)}</b></>;
  return <>To pay <b>{yuan(r.need)}</b></>;
}
/** 右边那半句：还差多少；数够了写「可以…了」，够了却卡住的（原因在下面那一格里）只说数够了 */
function gap(r: Rung): ReactNode {
  if (r.left > 0) return <>To go <b>{yuan(r.left)}</b></>;
  return <b>{r.ready ? r.readyText : 'You have enough'}</b>;
}
/** 手上有的钱拆开写：每一档认的口袋不一样（房认RRSP，车和小楼只收现金，一次还清房贷也只认现金），拆开了才看得出为什么「够了却办不了」 */
function have(r: Rung, money: number, bank: number, gjj: number): string {
  if (r.kind === 'loan') return `Cash on hand ${yuan(money)} (paying off in full takes cash only; withdraw your savings first)`;
  if (r.kind === 'home') return `Cash ${yuan(money)} + savings ${yuan(bank)} + RRSP ${yuan(gjj)} (RRSP can go straight to the down payment)`;
  return `Cash ${yuan(money)} + savings ${yuan(bank)} (cash only; withdraw your savings first)`;
}

/** end：这一页只有这张卡（五套买齐以后）。梯子走完了，带 end 的写 LADDER_END，不带的什么都不画 */
export default function RungCard({ end, open }: { end?: boolean; open?: (id: string) => void }) {
  const r = useRung(), money = useGame((s) => s.money), bank = useGame((s) => s.bank), gjj = useGame((s) => s.gjj);
  const more = useGame((s) => BUYABLE.some((id) => !s.owns.includes(id)));
  if (!r) return end ? <div className="ph-empty">{LADDER_END}</div> : null;
  /* 还有房没买、眼下却不是房这一档，只可能是手上有房贷（bigGoal.ts 的规则），那句「银行不批下一套」才说得上；没有下一套了就换一句 */
  const lead = r.kind === 'home' ? '' : more ? WHILE_LOAN : ALL_HOMES, mine = have(r, money, bank, gjj);
  /* 取钱、补交欠款都在「多村银行」；一次还清在「找房」最上面那一行；小楼要到大地图上点。买车要人走到市中心的 4S 店，手机里办不了：够了的时候给一个“去”的按钮，坐车过去、到了直接进店（placeGo.ts） */
  const stuck = !r.ready && r.left <= 0 && /withdraw|at the bank|from the bank|\bdebt|\bowe/i.test(r.blocked);
  const btn: [string, string] | null = stuck ? ['bank', '🏦 Go to Bay Street Bank'] : r.kind === 'loan' ? ['house', r.ready ? '🏘️ Go to Find a Home to pay it off' : '🏘️ Go to Find a Home for mortgages'] : r.kind === 'plot' ? ['map', '🗺️ See houses on the city map'] : null;
  const go = !stuck && r.ready ? rungPlace(r) : null; /* 车钱够了：去 4S 店（不在手机里办） */
  return (
    <div className={'rc' + (r.ready ? ' ready' : '') + (end ? ' alone' : '')}>
      <small>Your next step</small>
      {lead && <p>{lead}</p>}
      <b>{r.icon} {r.title}</b>
      <div className="rc-bar"><i style={{ width: r.pct + '%' }} /></div>
      <div className="rc-nums"><span>{want(r)}</span><span>{gap(r)}</span></div>
      {mine && <small className="rc-have">{mine}</small>}
      <p>{r.how}</p>
      {r.blocked && <div className="rc-note">{r.blocked}.</div>}
      {open && btn && <button onClick={() => open(btn[0])}>{btn[1]}</button>}{go && <button onClick={() => goPlace(go)}>{PLACE_DEFS[go].icon} Go to "{PLACE_DEFS[go].name}"</button>}
    </div>
  );
}

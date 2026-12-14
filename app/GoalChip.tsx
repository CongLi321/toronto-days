'use client';
// 顶栏上的“买房进度”：一直看得见首付攒到百分之几，点一下打开手机「买房计划」。
// 2026-11-27：改成跟着梯子走（bigGoal.ts）。原来只认房：手上有房贷时它指着一套银行不批的房，五套买齐以后整块消失。
// 现在有房贷时指指标、车或者还清房贷，买齐以后接着指车和小楼，整把梯子走完才不显示。房那一档的字和原来一字不差（bigGoal.test.ts 钉着）。
import { rungChip, rungTip } from './bigGoal';
import { openPhone } from './phone/Phone';
import { useRung } from './rungUi';

export default function GoalChip() {
  const r = useRung(); if (!r) return null;
  return (
    <button className="goalchip" title={rungTip(r)} onClick={() => openPhone('plan')}>
      {r.icon} <b>{rungChip(r)}</b><i><em style={{ width: r.pct + '%' }} /></i>
    </button>
  );
}

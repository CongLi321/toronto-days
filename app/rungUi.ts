'use client';
// 「下一步」现在是梯子上的哪一档（算术在 bigGoal.ts）。顶栏的目标条、手机「买房计划」里的卡、左上角的条、回来卡都问这里，
// 免得四个地方各订阅一遍、订漏一个字段就对不上。
import { useMemo } from 'react';
import { nextRung, type Rung } from './bigGoal';
import { get, useGame } from './store';

/** 订阅购置目标用到的资产和工作信息；哪一样变了才重算，所以拿到的对象在两次变动之间是同一个 */
export function useRung(): Rung | null {
  const money = useGame((s) => s.money), bank = useGame((s) => s.bank), gjj = useGame((s) => s.gjj), owns = useGame((s) => s.owns), loan = useGame((s) => s.loan), loanPay = useGame((s) => s.loanPay), owed = useGame((s) => s.owed), goal = useGame((s) => s.goal);
  const car = useGame((s) => s.car), plots = useGame((s) => s.plots), job = useGame((s) => s.job);
  return useMemo(() => nextRung({ money, bank, gjj, owns, loan, loanPay, owed, goal, car, plots, job }), [money, bank, gjj, owns, loan, loanPay, owed, goal, car, plots, job]);
}
/** 不在组件里的时候问一次（比如进账的那一下想知道眼下是哪一档） */
export const rungNow = (): Rung | null => nextRung(get());

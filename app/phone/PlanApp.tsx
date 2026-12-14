'use client';
// 手机「买房计划」：盯着哪一套、首付攒到哪了、照现在的工资还要上多少个班、怎样挣得更快。
// 算术全在 homeGoal.ts；这里只是把它摆出来，再给几个直达的按钮（去直聘、去找房、换一套盯）。
// 2026-11-27：手上有房贷时，房子那张卡上面多一张「眼下这一步」（RungCard：指标、车、还清房贷）；五套买齐以后整页换成那张卡，梯子走完才是一句话。
import { DOWN_RATE, HOMES, JOBS, homePrice } from '../data';
import { BUYABLE, MILESTONES, betterJobs, goalView, shiftPay, shiftsLeft } from '../homeGoal';
import { buyHome, canTake, setGoal, useGame } from '../store';
import { wageLine } from '../pay';
import RungCard from './RungCard';
import { Head } from './ui';

const yuan = (n: number) => '$' + Math.round(n).toLocaleString('en-US');

export default function PlanApp({ back, open }: { back: () => void; open: (id: string) => void }) {
  const money = useGame((s) => s.money), bank = useGame((s) => s.bank), gjj = useGame((s) => s.gjj), owns = useGame((s) => s.owns), loan = useGame((s) => s.loan), owed = useGame((s) => s.owed), goal = useGame((s) => s.goal), job = useGame((s) => s.job);
  /* xp、技能变了，“差什么”那几行要跟着变 */
  useGame((s) => s.xp); useGame((s) => s.skills); useGame((s) => s.edu);
  const v = goalView({ money, bank, gjj, owns, loan, owed, goal });
  const per = shiftPay(job), n = v ? shiftsLeft(v.left, job) : 0, better = betterJobs(job, (id) => !canTake(id));
  return (
    <div className="ph-app">
      <Head title="Home Plan" sub="Earn a home of your own in Toronto" onBack={back} />
      <div className="ph-body">
        {!v ? <RungCard end open={open} /> : (
          <div className="hp">
            {loan > 0 && <RungCard open={open} />}
            <div className="hp-card">
              <small>The one you're saving a down payment for</small>
              <b>{v.name}</b>
              <span>{v.area} · Price {yuan(v.price)} · 30% down {yuan(v.down)}</span>
              <div className="hp-bar"><i style={{ width: v.pct + '%' }} />{MILESTONES.slice(0, -1).map((m) => <em key={m} className={v.pct >= m ? 'on' : ''} style={{ left: m + '%' }} />)}</div>
              <div className="hp-nums"><span>Saved <b>{yuan(v.saved)}</b></span><span>{v.left > 0 ? <>To go <b>{yuan(v.left)}</b></> : <b>Down payment ready</b>}</span></div>
              <small className="hp-how">Chequing {yuan(money)} + savings {yuan(bank)} + RRSP {yuan(gjj)} (the RRSP can go straight to the down payment)</small>
              {v.left <= 0 && (v.ready
                ? <button className="hp-go" onClick={() => buyHome(v.id)}>🏡 Buy it now: "{v.name}"</button>
                : <div className="hp-note">{v.blocked}.</div>)}
            </div>
            {v.left > 0 && (
              <div className="hp-sec">
                <b>At this rate, how long will it take</b>
                {per > 0
                  ? <p>You work as "{JOBS[job!].name}". One shift (4 hours) pays about {yuan(per)}. Even spending nothing, that's another <b>{n}</b> shifts, so what really matters is the section below.</p>
                  : <p>You don't have a job. Find one in the Jobs app first, even day labour.</p>}
                <button onClick={() => open('jobs')}>💼 Check Jobs</button>
              </div>
            )}
            {v.left > 0 && better.length > 0 && (
              <div className="hp-sec">
                <b>Faster ways to earn</b>
                {better.map((id) => { const j = JOBS[id], why = canTake(id); return (
                  <div className="hp-job" key={id}><div><b>{j.name}</b><small>{wageLine(id)} · a shift pays about {yuan(shiftPay(id))} · {j.where}</small></div><span className={why ? 'no' : 'ok'}>{why || 'Open to you now'}</span></div>
                ); })}
                <p>Beyond a job: open your own shop in My Business on your phone, and once you own a home you can move out and collect rent on it.</p>
              </div>
            )}
            <div className="hp-sec">
              <b>Target a different home</b>
              {BUYABLE.map((id) => { const mine = owns.includes(id), down = Math.round(homePrice(id) * DOWN_RATE); return (
                <div className="hp-job" key={id}><div><b>{HOMES[id].name}</b><small>{HOMES[id].area} · Down payment {yuan(down)}</small></div>
                  {mine ? <span className="ok">Already yours</span> : id === v.id ? <span className="ok">Saving for it</span> : <button onClick={() => setGoal(id)}>Target this</button>}</div>
              ); })}
              <button className="ghost" onClick={() => open('house')}>🏘️ Go to Find a Home to view and rent</button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

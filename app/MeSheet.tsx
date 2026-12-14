'use client';
import { shiftComplete, NEXT_SHIFT, onDuty, pauseShift, pausedWork } from './store';
// “我的资料”：点自己（街上的小人、顶栏的心情、底栏的头像）弹出来的那张单子。六页——
//   资料：是谁、来了多久、身家、性格、奖杯、大事记      状态：六项需求、心情是从哪来的
//   目标：买房计划、梦想、今日搞钱、今日心愿、欠的钱      技能：五项技能、去哪练、天赋点
//   人际：对象、好友、街坊、聊过的居民                  职业：这份工、升职还差多少、更好的工
// 数都是存档里真的有的；算术在 meView.ts、homeGoal.ts。要办的事（上班、找工作、看房）点一下跳到原来的地方去办，这里不另做一套。
import { ACHIEVEMENTS, canTake, dayOf, hukouPoints, learnPerk, moodLabel, perkPoints, set, SKILL_WHERE, useGame, work, worthOf } from './store';
import { tapWork } from './moveDo';
import { EDU, HOMES, HUKOU_NEED, JOBS, JOB_LEVELS, MISSIONS, NEEDS, PERKS, PROMOTE_AT, SKILLS, STARTER, starterTask, STYLES, TRAITS, levelOf, titleOf, wishOf, DISTRICTS, type Need, type Skill } from './data';
import { betterJobs, goalView } from './homeGoal';
import { normHours, shiftPay as payOf, tierLabel, wageLine, wageText } from './pay';
import { dreamView, feelings, moments, needsAvg, NEED_LIST } from './meView';
import { ME_TABS, closeMe, openMe, useMe } from './meUi';
import { NEIGHBORS, nbLabel } from './neighbors';
import { useNet } from './net';
import { originOf } from './origins'; import { goalTail } from './originBeats';
import Face from './Face';
import { openPhone } from './phone/Phone';
import { openResident, useResidentChat } from './residentChat';
import { familiarity } from './residentProfile';
import { people } from './residents'; import { openShare } from './shareUi'; import { shownTitle } from './achCards'; import { openWall } from './achUi';
import './me.css';

const yuan = (n: number) => '$' + Math.round(n).toLocaleString('en-US');
/** 一条进度：从 0 到 100 */
const Bar = ({ pct, color }: { pct: number; color?: string }) => <i className="me-bar"><em style={{ width: Math.max(0, Math.min(100, pct)) + '%', background: color }} /></i>;
/** 一格一格的等级条（十格，最后一格可以是半满的） */
const Pips = ({ v, max = 10 }: { v: number; max?: number }) => <span className="me-pips">{Array.from({ length: max }, (_, k) => <i key={k}><em style={{ width: Math.max(0, Math.min(1, v - k)) * 100 + '%' }} /></i>)}</span>;

export default function MeSheet() {
  const tab = useMe();
  const s = useGame((x) => x), me = useNet((x) => x.me), friends = useNet((x) => x.friends), love = useNet((x) => x.love), online = useNet((x) => x.status === 'on');
  const logs = useResidentChat((x) => x.logs);
  if (!tab || !s.created) return null;
  const day = dayOf(s.mins), name = s.name || me?.name || 'Newcomer ';
  const where = s.mode === 'room' ? 'at home' : s.mode === 'map' ? 'viewing the map' : 'in ' + (DISTRICTS[s.district]?.name || 'Street');
  /* 跳到别处去办事：先把这张单子收起来 */
  const jump = (f: () => void) => () => { closeMe(); f(); };
  const plan = goalView(s), dream = dreamView(s, worthOf(s), friends.length, hukouPoints(s).total);
  const job = s.job ? JOBS[s.job] : null;

  let body;
  if (tab === 'profile') {
    const origin = originOf(s.origin), list = moments(s, { friends: friends.length, partner: love.partner?.name || '', married: love.married, company: !!s.co });
    body = (
      <>
        <div className="me-hero">
          <Face look={s.look} name={name} className="me-face big" />
          <b>{name}</b>
          <small>{shownTitle(s)}{me?.no ? ` · MapleChat ID ${me.no}` : ''}</small>
          <div className="me-stats">
            <span><b>{day + 1}</b>Days in Toronto</span><span><b>{yuan(worthOf(s))}</b>Net worth</span><span><b>{levelOf(s.xp)}</b>Level</span><span><b>{s.ach.length}/{ACHIEVEMENTS.length}</b>Achievements</span>
          </div>
        </div>
        <div className="me-sec"><h4>About me{origin && <button onClick={() => openShare('origin')}>Origin draw · Save as image ›</button>}</h4>
          <p>{origin ? `${origin.icon} ${origin.name}${goalTail(s)}. ` : ''}Lives at {HOMES[s.home]?.name || 'Rented room'} ({HOMES[s.home]?.area}){s.owns.includes(s.home) ? ', owned' : ''}. {job ? `Works as ${JOB_LEVELS[s.jobLv] || ''} ${job.name}.` : 'No job right now.'}</p>
          <div className="me-chips">{s.traits.length ? s.traits.map((id) => TRAITS[id] && <span key={id} title={TRAITS[id].desc}>{TRAITS[id].icon} {TRAITS[id].name}<small>{TRAITS[id].desc}</small></span>) : <span>No personality picked yet</span>}</div>
        </div>
        <div className="me-sec"><h4>Trophy wall <button onClick={jump(() => openWall())}>Achievement album ›</button></h4>
          {s.ach.length ? <div className="me-cups">{ACHIEVEMENTS.filter((a) => s.ach.includes(a.id)).slice(-12).map((a) => <span key={a.id} title={a.desc} data-sh onClick={() => openShare('ach', { id: a.id })}><i>{a.icon}</i>{a.name}</span>)}</div> : <p>No achievements yet. Your first shift, first friend and first rented room all count.</p>}
        </div>
        <div className="me-sec"><h4>Timeline <button onClick={() => openShare('life')}>Save as image ›</button></h4>
          <ul className="me-moments">{list.map((m, k) => <li key={k}><i>{m.icon}</i>{m.text}</li>)}</ul>
        </div>
      </>
    );
  } else if (tab === 'needs') {
    const fs = feelings(s, day), base = Math.round(needsAvg(s));
    body = (
      <>
        <div className="me-needs">
          {NEED_LIST.map((k: Need) => { const v = Math.round(s[k]); return (
            <div key={k} className={v < 20 ? 'low' : ''}><span className="ic" style={{ background: NEEDS[k].color + '26' }}>{NEEDS[k].icon}</span><div><b>{NEEDS[k].name}<em>{v}</em></b><Bar pct={v} color={NEEDS[k].color} /></div></div>
          ); })}
        </div>
        <div className="me-sec"><h4>Mood {Math.round(s.mood)} · where it comes from</h4>
          <div className="me-feel"><span className="e">📊</span><div><b>Average of your six needs</b><small>Fed, rested, clean, someone to talk to, a bit of fun: that's the base of your mood</small></div><em>{base}</em></div>
          {fs.map((f, k) => <div className="me-feel" key={k}><span className="e">{f.icon}</span><div><b>{f.name}</b><small>{f.line}</small></div><em className={f.v > 0 ? 'up' : 'down'}>{f.v > 0 ? '+' : ''}{Math.round(f.v * 10) / 10}</em></div>)}
          <p>With mood above 62, you earn 10% more at work.</p>
        </div>
      </>
    );
  } else if (tab === 'goals') {
    const wish = wishOf(day), wishDone = s.wishDay === day, cur = starterTask(s.starter);
    const done = s.daily.day === day ? s.daily.done.length : 0, total = s.daily.day === day ? s.daily.ids.length : 0;
    body = (
      <>
        {plan && (
          <button className="me-card warm" onClick={jump(() => openPhone('plan'))}>
            <small>Big goal · Buy a home of your own</small><b>🏡 {plan.name}</b>
            <Bar pct={plan.pct} color="#fff" />
            <span>{plan.left > 0 ? `Down payment ${yuan(plan.down)}, saved ${yuan(plan.saved)}, ${yuan(plan.left)} to go` : plan.ready ? 'Down payment ready. Go sign' : plan.blocked}</span>
          </button>
        )}
        {dream && (
          <div className="me-card deep">
            <small>Life dream{dream.done ? ' · achieved' : ''}</small><b>🌟 {dream.name}</b>
            <Bar pct={dream.pct} color="#ffd23f" />
            <span>{dream.desc}.{dream.done ? '' : dream.now}</span>
          </div>
        )}
        <div className="me-sec"><h4>Today <button onClick={jump(() => openPhone('task'))}>Today's Hustle ›</button></h4>
          {cur && <div className="me-row"><span className="e">🎯</span><div><b>Starter task {s.starter.step + 1}/{STARTER.length}: {cur.name}</b><small>{cur.hint} · Reward {yuan(cur.reward)}</small></div><em>{s.starter.ready ? 'Claim' : ''}</em></div>}
          <div className="me-row"><span className="e">📋</span><div><b>Today's tasks {done}/{total || 3}</b><small>{total ? s.daily.ids.map((id) => (s.daily.done.includes(id) ? '✓ ' : '· ') + (MISSIONS[id]?.name || '')).join('　') : 'Open "Today\'s Hustle" to see today\'s three tasks'}</small></div></div>
          <div className="me-row"><span className="e">{wish.icon}</span><div><b>Today's wish: {wish.text}</b><small>{wishDone ? 'Today\'s wish is fulfilled' : wish.how}</small></div><em>{wishDone ? '✓' : ''}</em></div>
        </div>
        {(s.owed > 0 || s.loan > 0 || (s.debt && s.debt.amt > 0)) && (
          <div className="me-sec"><h4>Money owed <button onClick={jump(() => openPhone('bank'))}>To the bank ›</button></h4>
            {s.owed > 0 && <div className="me-row"><span className="e">📄</span><div><b>Arrears {yuan(s.owed)}</b><small>Missed rent and mortgage payments are logged here. While you owe money, the bank won't approve a mortgage</small></div></div>}
            {s.loan > 0 && <div className="me-row"><span className="e">🏦</span><div><b>Mortgage left {yuan(s.loan)}</b><small>Weekly payment {yuan(s.loanPay)}</small></div></div>}
            {s.debt && s.debt.amt > 0 && <div className="me-row"><span className="e">💳</span><div><b>Small loan {yuan(s.debt.amt)}</b><small>Page {s.debt.due + 1} is the due day</small></div></div>}
          </div>
        )}
      </>
    );
  } else if (tab === 'skills') {
    const pts = perkPoints(s);
    body = (
      <>
        <div className="me-sec"><h4>Skills (max level 10)</h4>
          {(Object.keys(SKILLS) as Skill[]).map((k) => (
            <div className="me-skill" key={k}><span className="e">{SKILLS[k].icon}</span><div><b>{SKILLS[k].name}<em>{s.skills[k].toFixed(1)} Lv</em></b><Pips v={s.skills[k]} /><small>{SKILL_WHERE[k]}</small></div></div>
          ))}
        </div>
        <div className="me-sec"><h4>Perks · Lv {levelOf(s.xp)} · {pts} points to spend</h4>
          <p>XP {Math.floor(s.xp)}, next level at {3 * (levelOf(s.xp) + 1) ** 2}. Work, study and wishes all earn XP; each level gives one more point.</p>
          {Object.entries(PERKS).map(([id, p]) => { const n = s.perks[id] || 0; return (
            <div className="me-row" key={id}><span className="e">{p.icon}</span><div><b>{p.name} <i className="dots">{'●'.repeat(n)}{'○'.repeat(Math.max(0, p.max - n))}</i></b><small>{p.desc}</small></div><button disabled={n >= p.max || pts <= 0} onClick={() => learnPerk(id)}>{n >= p.max ? 'Maxed' : '+1'}</button></div>
          ); })}
        </div>
        <div className="me-sec"><h4>Education</h4><p>{EDU[s.edu]}.{s.edu < 2 ? 'There\'s a night school downtown. Finish it and your pay jumps; some jobs need the schooling too.' : 'You already have a bachelor\'s degree.'}</p></div>
      </>
    );
  } else if (tab === 'people') {
    const nbs = Object.entries(s.nb).filter(([id, v]) => NEIGHBORS[id] && v.v > 0).sort((a, b) => b[1].v - a[1].v).slice(0, 6);
    const talked = Object.entries(logs).map(([id, turns]) => ({ i: +id.slice(1), fam: familiarity(turns) })).filter((x) => people()[x.i] && x.fam.lit > 0).sort((a, b) => b.fam.lit - a.fam.lit).slice(0, 6);
    const empty = !love.partner && !friends.length && !nbs.length && !talked.length;
    body = empty ? (
      <div className="me-empty"><span>👋</span><b>You don't know anyone yet</b><p>Chat with the neighbours on the street, or drop by someone's door. If you click, add them as a friend from their profile.</p><button onClick={jump(() => openPhone('nb'))}>See the neighbours</button></div>
    ) : (
      <>
        {love.partner && <div className="me-sec"><h4>{love.married ? 'Spouse' : 'Partner'}</h4><div className="me-row"><span className="e">{love.married ? '💍' : '💕'}</span><div><b>{love.partner.name}</b><small>{love.married ? 'Married' : 'Dating'}</small></div><button onClick={jump(() => openPhone('wx', love.partner!))}>Chat</button></div></div>}
        <div className="me-sec"><h4>Friends {friends.length} <button onClick={jump(() => openPhone('wx'))}>Messages ›</button></h4>
          {friends.length ? [...friends].sort((a, b) => +b.on - +a.on || (b.close || 0) - (a.close || 0)).slice(0, 8).map((f) => (
            <div className="me-row" key={f.id}><Face look={f.look} name={f.name} className={'me-face sm' + (f.on ? ' on' : '')} /><div><b>{f.name}</b><small>{f.on ? 'Online' + (f.where && DISTRICTS[f.where as keyof typeof DISTRICTS] ? ' · in ' + DISTRICTS[f.where as keyof typeof DISTRICTS].name : '') : 'Offline'}{f.close ? ` · Closeness ${f.close}` : ''}</small></div><button onClick={jump(() => openPhone('wx', f))}>Chat</button></div>
          )) : <p>{online ? 'No friends yet. When you click with a player on the street, tap their name to add them.' : 'Not connected to the server, so friends can\'t be shown.'}</p>}
        </div>
        {nbs.length > 0 && <div className="me-sec"><h4>Neighbours <button onClick={jump(() => openPhone('nb'))}>All ›</button></h4>
          {nbs.map(([id, v]) => <div className="me-row" key={id}><span className="e">{NEIGHBORS[id].icon}</span><div><b>{NEIGHBORS[id].name}<em>{nbLabel(v.v)}</em></b><Bar pct={v.v} color="#f5a623" /></div></div>)}
        </div>}
        {talked.length > 0 && <div className="me-sec"><h4>People you've talked to</h4>
          {talked.map(({ i, fam }) => { const r = people()[i]; return <div className="me-row" key={i}><Face look={r.look} name={r.name} className="me-face sm" /><div><b>{r.name}<em>{fam.label}</em></b><small>{r.job} · Hometown{r.from}</small></div><button onClick={jump(() => openResident(i))}>View</button></div>; })}
        </div>}
      </>
    );
  } else {
    const better = betterJobs(s.job, (id) => !canTake(id)), next = s.jobLv < PROMOTE_AT.length ? PROMOTE_AT[s.jobLv] : 0, hp = hukouPoints(s).total;
    body = (
      <>
        {job ? (
          <div className="me-card job">
            <small>{tierLabel(job.tier)} · {job.where}</small><b>💼 {JOB_LEVELS[s.jobLv] || ''}{job.name}</b>
            <span>{wageLine(s.job)} · a {8}-hour shift grosses about {yuan(payOf(s.job, 8, { style: s.style }).gross)} · Work style:{STYLES[s.style]?.icon} {STYLES[s.style]?.name}</span>
            {next > 0 ? <><Bar pct={(s.jobShifts / next) * 100} color="#fff" /><span>Worked {s.jobShifts} shifts, {Math.max(0, next - s.jobShifts)} more to reach {JOB_LEVELS[s.jobLv + 1]} (10% more pay)</span></> : <span>You've topped out in this job</span>}
            <div className="me-btns"><button disabled={shiftComplete(s)} title={shiftComplete(s) ? NEXT_SHIFT : "Today’s shift"} onClick={jump(onDuty(s) ? pauseShift : tapWork)}>{shiftComplete(s) ? "Shift complete" : onDuty(s) ? "Pause shift" : pausedWork(s) ? "Resume shift" : "Walk to work"}</button><button className="ghost" onClick={jump(() => openPhone('jobs'))}>Change jobs</button></div>
          </div>
        ) : (
          <div className="me-empty"><span>💼</span><b>No job right now</b><p>Day labour and bubble tea shops need no experience. You can start today.</p><button onClick={jump(() => openPhone('jobs'))}>Find one in Jobs</button></div>
        )}
        <div className="me-sec"><h4>Record</h4>
          <div className="me-stats flat"><span><b>{Math.floor(s.xp)}</b>XP · {titleOf(s.xp)}</span><span><b>{EDU[s.edu]}</b>Education</span><span><b>{s.shebao} mo</b>CPP</span><span><b>{yuan(s.gjj)}</b>RRSP</span></div>
          <p>{s.hukou ? 'You already have PR status.' : `Immigration points ${hp} / ${HUKOU_NEED}: night school and CPP both add points. Once you have enough, apply at City Hall downtown.`}</p>
        </div>
        {better.length > 0 && <div className="me-sec"><h4>Moving up <button onClick={jump(() => openPhone('jobs'))}>Jobs ›</button></h4>
          {better.map((id) => { const j = JOBS[id], why = canTake(id); return <div className="me-row" key={id}><span className="e">📈</span><div><b>{j.name}<em>{wageText(id)}</em></b><small className={why ? 'no' : 'ok'}>{why || 'Open to you now'}</small></div></div>; })}
        </div>}
      </>
    );
  }
  return (
    <div className="me-scrim" onClick={closeMe}>
      <div className="me" onClick={(e) => e.stopPropagation()}>
        <div className="me-h">
          <Face look={s.look} name={name} className="me-face" />
          <div><b>{name}</b><small>{moodLabel(s.mood)} · {where}</small></div>
          <button aria-label="Close" onClick={closeMe}>✕</button>
        </div>
        <div className="me-tabs">
          {ME_TABS.map(([id, label]) => <button key={id} data-tab={id} className={id === tab ? 'on' : ''} onClick={() => openMe(id)}>{label}</button>)}
          <button title="Settings" aria-label="Settings" onClick={jump(() => set({ panel: 'menu' }))}>⚙</button>
        </div>
        <div className="me-body" key={tab}>{body}</div>
      </div>
    </div>
  );
}

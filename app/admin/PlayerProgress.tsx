import { useState } from 'react';
import { starterTask, type StarterProgress } from '../data';
import { originOf } from '../origins';
import { activityName, choiceName, elapsed, phaseName, timestamp, type Play } from './activity';

export type SavedProgress = {
  dream: string | null; dreamDone: boolean; goal: string | null; origin: string | null;
  job: string | null; errand: string | null; starter: StarterProgress | null;
  daily: { day: number; ids: string[]; done: string[]; claimed: string[]; bonus: boolean } | null;
  workProgress: { job: string; day: number; remaining: number; hours: number; deliveries: number;
    task?: { q: number; answer: number | null; score?: number } } | null;
  xp: number; jobLv: number; jobShifts: number; shifts: number; dailyClears: number; stamps: number; achievements: number;
};

export function PlayerId({ label, value }: { label: string; value: string }) {
  const [message, setMessage] = useState('');
  return <div className="adm-id"><span>{label}</span><code>{value || '—'}</code>
    {value && <button className="adm-linkbtn" aria-label={'Copy ' + label} onClick={async () => {
      try { await navigator.clipboard.writeText(value); setMessage('Copied'); }
      catch { setMessage('Select ID to copy'); }
    }} onBlur={() => setMessage('')}>{message || 'Copy'}</button>}
  </div>;
}

export function LatestAction({ event }: { event?: Play | null }) {
  if (!event) return <small>No record</small>;
  return <>{activityName(event.key)}<small>{phaseName[event.phase]} · {timestamp(event.time)}</small>
    <code>{event.key}</code>{event.matchId && <small>{event.key.startsWith('meetup:') ? 'Meetup' : 'Match'} <code>{event.matchId}</code></small>}</>;
}

function Row({ label, id, status, name }: { label: string; id: string; status?: string; name?: string }) {
  return <div><dt>{label}</dt><dd><strong>{name || activityName(id)}</strong>
    {status && <span>{status}</span>}{id && <code>{id}</code>}</dd></div>;
}

export function PlayerProgress({ value: p, synced }: { value: SavedProgress; synced?: number }) {
  const { starter, daily, workProgress: work } = p;
  const step = starter && starterTask(starter);
  const quiz = work?.task;
  return <section className="adm-progress" aria-label="Saved character and tasks">
    <h3>Character &amp; tasks</h3>
    <small>Last cloud save{synced ? ' · ' + timestamp(synced) : ''}</small>
    <dl>
      {p.origin && <Row label="Origin" name={originOf(p.origin)?.name || p.origin} id={p.origin} />}
      {p.dream && <Row label="Life goal" id={'dream:' + p.dream} status={p.dreamDone ? 'Completed' : 'In progress'} />}
      {p.goal && <Row label="Home goal" id={'home:' + p.goal} />}
      {p.job && <Row label="Job" id={'job:' + p.job} status={'Level ' + (p.jobLv + 1) + ' · ' + (4 * p.jobShifts) + ' hours credited'} />}
      {work && <Row label="Saved shift" id={'shift:' + work.job} status={[new Date(work.day * 86400000).toISOString().slice(0, 10), work.hours + 'h shift', elapsed(work.remaining) + ' left at save', work.deliveries ? work.deliveries + ' deliveries' : ''].filter(Boolean).join(' · ')} />}
      {quiz?.answer != null && <Row label="Shift quiz" id={'work:quiz:' + quiz.q} status={[
        choiceName('work:quiz:' + quiz.q, quiz.answer), quiz.score == null ? '' : Math.round(100 * quiz.score) + '/100',
      ].filter(Boolean).join(' · ')} />}
      {starter && (step ? <Row label={'Starter ' + (starter.step + 1)} id={'starter:' + step.id} name={step.name} status={starter.ready ? 'Ready to claim' : 'Assigned'} />
        : <Row label="Starter" id="" name="All steps complete" />)}
      {p.errand && <Row label="Errand" id={'errand:' + p.errand} status="Assigned" />}
    </dl>
    {daily && daily.ids.length > 0 && <>
      <h4>Daily tasks · Game day {daily.day + 1}{daily.bonus && ' · Bonus claimed'}</h4>
      <dl>{daily.ids.map(id => <Row key={id} label={daily.claimed.includes(id) ? 'Claimed' : daily.done.includes(id) ? 'Finished' : 'Assigned'} id={'daily:' + id} />)}</dl>
    </>}
    <small>{p.xp} XP · {p.achievements} achievements · {p.stamps} stamps · {4 * p.shifts} work hours credited</small>
  </section>;
}

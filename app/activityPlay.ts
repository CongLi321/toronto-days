import keys from '../server/activityKeys.json';

export type TaskPhase = 'assigned' | 'selected' | 'start' | 'finish' | 'claimed' | 'skipped' | 'dropped' | 'paused' | 'resumed';
type Phase = TaskPhase | 'play';
type Message = { t: 'activity.play'; kind: string; key: string; phase: Phase; score?: number; choice?: number; gameDay?: number };
type Send = (message: Message) => void;
let send: Send | undefined;

// Keep the game store independent of the socket. Never queue events across
// reconnects: their original room and account may no longer be current.
export function setActivitySender(next?: Send) { send = next; }

export function recordPlay(key: string, phase: Phase = 'play', score?: number, task?: {choice?: number; gameDay: number}) {
  if (!send || !Object.hasOwn(keys, key)) return;
  const info = keys[key as keyof typeof keys];
  if ('server' in info) return;
  const message: Message = { t: 'activity.play', kind: info.kind, key, phase };
  if (phase === 'finish' && score !== undefined && Number.isInteger(score) && score >= 0 && score <= 100) message.score = score;
  if (info.kind === 'task' && task) {
    if (Number.isSafeInteger(task.gameDay) && task.gameDay > 0) message.gameDay = task.gameDay;
    const i = task.choice;
    if (i !== undefined && Number.isInteger(i) && i >= 0 && 'choices' in info && i < info.choices.length) message.choice = i;
  }
  send(message);
}

// Start at the first accepted move. Repeated moves, UI redraws and closing
// an unfinished round must not create extra plays or fake completions.
export function roundActivity(key: string) {
  let started = false, ended = false;
  return {
    start() {
      if (started) return;
      started = true;
      recordPlay(key, 'start');
    },
    finish(score?: number) {
      if (!started || ended) return;
      ended = true;
      recordPlay(key, 'finish', score);
    },
    reset() { started = ended = false; },
  };
}

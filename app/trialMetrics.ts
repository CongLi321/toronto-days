import { opening } from './trialRules';
export function config() {
  const q = new URLSearchParams(typeof location === 'undefined' ? '' : location.search);
  const enabled = process.env.NODE_ENV === 'development' && q.has('trial');
  return { enabled, arm: opening(q.get('trial')), on: (name: string) => enabled && !q.getAll('off').includes(name), source: q.get('source') === 'auto' ? 'automation' : q.get('source') === 'human' ? 'human' : 'unclassified' };
}
let run: { arm:string; source:string; start:number; events: Record<string,number> } | undefined;
export function metric(key:string) {
  const cfg=config();
  if (!cfg.on('metrics')) return;
  if (!run) {
    const sessionKey='sz-playtest:'+cfg.arm+':'+cfg.source;
    try {
      const saved=Number(sessionStorage.getItem(sessionKey));
      run=JSON.parse(localStorage.getItem('sz-playtest-runs') || '[]').find((r:{start:number})=>r.start===saved);
    } catch { /* New session. */ }
    if (!run) run={arm:cfg.arm,source:cfg.source,start:Date.now(),events:{}};
    try {sessionStorage.setItem(sessionKey,String(run.start));} catch { /* Session-only measurement. */ }
  }
  if (key in run.events) return;
  run.events[key]=Date.now()-run.start;
  try {
    const all=JSON.parse(localStorage.getItem('sz-playtest-runs') || '[]') as {start:number}[];
    localStorage.setItem('sz-playtest-runs',JSON.stringify([...all.filter(r=>r.start!==run!.start).slice(-99),run]));
  } catch { /* Gameplay continues when storage is unavailable. */ }
}


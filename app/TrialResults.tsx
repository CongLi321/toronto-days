'use client';
type Session = {arm:string;source:string;events:Record<string,number>};
const fmt = (v:number[]) => {
  if (!v.length) return '—';
  const x=v.slice().sort((a,b)=>a-b), mid=Math.floor(x.length/2);
  return ((x.length%2?x[mid]:(x[mid-1]+x[mid])/2)/1000).toFixed(1)+' sec';
};
export default function TrialResults(){
  let runs:Session[]=[];
  try {runs=JSON.parse(localStorage.getItem('sz-playtest-runs')||'[]');} catch { /* no valid sample */ }
  const groups=Array.from(new Set(runs.map(r=>r.source+' / '+r.arm)));
  return <main style={{padding:24,height:'100dvh',overflow:'auto',background:'#fff'}}>
    <h1>Trial records on this device</h1><p>Seconds are the median over sessions that have the event; ratios use every session in the group as the denominator. Share completion is self-reported. The automation group only checks paths.</p>
    {groups.map(group=>{
      const samples=runs.filter(r=>r.source+' / '+r.arm===group);
      const times=(k:string)=>samples.flatMap(r=>k in r.events?[r.events[k]]:[]);
      const count=(n:number)=>n+' / '+samples.length;
      return <section key={group}><h2>{group}</h2><dl>{Object.entries({
        'First choice with a cost':fmt(times('choice')),'First result':fmt(times('consequence')),'First earned income':fmt(times('achievement')),
        'Saw a result in the first minute':count(times('consequence').filter(t=>t<=60000).length),'Five active minutes in the foreground':count(times('fiveActiveMinutes').length),
        'Took a second step unprompted':count(times('secondAction').length),'Wants to try another path':count(times('restartIntent').length),
        'System accepted share':count(times('shareAccepted').length),'Self-reported as sent':count(times('shareReported').length),
      }).map(([k,v])=><div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl></section>})}</main>;
}

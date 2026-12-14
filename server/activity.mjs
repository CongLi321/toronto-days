import { readFileSync } from 'node:fs';
import { createHash, randomBytes } from 'node:crypto';

const keys = JSON.parse(readFileSync(new URL('./activityKeys.json', import.meta.url), 'utf8'));
const limit = 300, retentionDays = 30, lifetime = retentionDays * 86400e3;
const phases = new Set(['selected', 'start', 'finish', 'play']);
const taskPhases = new Set(['assigned', 'selected', 'start', 'finish', 'claimed', 'skipped', 'dropped', 'paused', 'resumed']);
const count = (n,max=Number.MAX_SAFE_INTEGER) => Number.isSafeInteger(n) && n >= 0 && n <= max;
const known = (prefix,id) => typeof id === 'string' && id.length <= 80 && Object.hasOwn(keys,prefix+':'+id) ? id : null;
const countIds = ids => Array.isArray(ids) ? new Set(ids.filter(x=>typeof x==='string' && x.length && x.length<=100)).size : 0;
const choiceAt = (def,n) => Array.isArray(def?.choices) && count(n,def.choices.length-1);

// Cloud saves are untrusted. Only expose recognized IDs, counters, and fixed statuses.
// A checkpoint can describe a paused shift. Never infer live work or event timestamps.
function savedShift(p) {
  if (!known('job',p?.job) || !count(p.day,99999)) return null;
  const hours = p.hours === undefined ? 8 : p.hours;
  if (![4,8,12].includes(hours) || !Number.isFinite(p.remaining) || p.remaining<0 || p.remaining>hours*150000) return null;
  const shift = {job:p.job, day:p.day, hours, remaining:p.remaining, deliveries:count(p.deliveries)?p.deliveries:0};
  const q = p.task?.q, result = p.task?.result;
  const quiz = count(q) && keys['work:quiz:'+q];
  if (quiz && result && (result.answer === null || choiceAt(quiz,result.answer))) {
    shift.task = {q,answer:result.answer};
    if (Number.isFinite(result.score) && result.score>=0 && result.score<=1) shift.task.score = result.score;
  }
  return shift;
}

export function savedProgress(s) {
  const st = s.starter, d = s.daily, n = s.tally?.n;
  const starter = count(st?.step,20) ? {step:st.step,ready:st.ready===true,...(st.path==='square' && {path:'square'})} : null;
  let daily = null;
  if (count(d?.day) && Array.isArray(d.ids)) {
    const ids = [...new Set(d.ids.filter(id=>known('daily',id)))].slice(0,20);
    const assigned = arr => Array.isArray(arr) ? ids.filter(id=>arr.includes(id)) : [];
    daily = {day:d.day,ids,done:assigned(d.done),claimed:assigned(d.claimed),bonus:d.bonus===true};
  }
  return {
    dream:known('dream',s.dream),dreamDone:s.dreamDone===true,goal:known('home',s.goal),
    origin:['poor','grad','debt','rich','wealthy'].includes(s.origin) ? s.origin : null,
    job:known('job',s.job),errand:known('errand',s.errand),starter,daily,workProgress:savedShift(s.workProgress),
    xp:count(s.xp)?s.xp:0,jobLv:count(s.jobLv,2)?s.jobLv:0,jobShifts:count(s.jobShifts)?s.jobShifts:0,
    shifts:count(n?.shift)?n.shift:0,dailyClears:count(n?.clear)?n.clear:0,
    stamps:countIds(s.stamps),achievements:countIds(s.ach),
  };
}

// Older saves have some lifetime totals, but no reliable event dates or durations.
export function savedActivity(counts) {
  if (!counts || typeof counts !== 'object' || Array.isArray(counts)) return undefined;
  const valid = n => Number.isInteger(n) && n > 0 && n <= 99999;
  const places = [];
  let fish = 0;
  for (const [key,count] of Object.entries(counts)) {
    const match = /^in:([a-z]{2,12}):([a-z0-9_]{1,24})$/.exec(key);
    if (match && valid(count)) places.push({ district:match[1], place:match[2], count });
    if (/^fish:[a-z0-9_]{1,24}$/.test(key) && valid(count)) fish += count;
  }
  return { fish:valid(counts.fish) ? counts.fish : fish, places:places.sort((a,b)=>b.count-a.count).slice(0,240) };
}

// Only the authenticated socket supplies the location. Never retain poses, messages,
// client timestamps, or arbitrary labels. Live tabs share a visit when in the same place.
export function createActivity({db, socks, now, save}) {
  const history = u => u.activity ??= {visits:[], plays:[]};
  const live = u => [...(socks.get(u.id) || [])].filter(s => s.readyState === 1 && s.visitRecord);
  const location = ws => ({
    scene:ws.scene || 'unknown', at:ws.at || (ws.privateLot === undefined ? '' : 'h.' + ws.privateLot),
    ...(ws.scene === 'room' && ws.guestHost !== undefined && {host:db.users[ws.guestHost] ? ws.guestHost : null}),
  });
  const same = (a,b) => a && a.scene === b.scene && a.at === b.at && a.host === b.host;
  function present({host,...row}) {
    return host === undefined ? row : {...row,homeOwner:db.users[host]?.name || 'Unknown host'};
  }
  function prune(u,t) {
    const h = u.activity;
    if (!h) return;
    const open = new Set(live(u).map(s => s.visitRecord));
    const visits = h.visits.filter(v => open.has(v) || v.end >= t-lifetime);
    while (visits.length > limit) {
      const closed = visits.findIndex(v => !open.has(v));
      visits.splice(closed < 0 ? 0 : closed,1);
    }
    const plays = h.plays.filter(p => p.time >= t-lifetime).slice(-limit);
    if (plays.length !== h.plays.length || visits.length !== h.visits.length) {
      h.visits = visits;
      h.plays = plays;
      save();
    }
  }
  // Store a finite end even for a live visit. A crash can then lose at most the last
  // checkpoint interval of time instead of counting days offline after a restart.
  function touch(ws,t) {
    if (ws.visitRecord) {
      ws.visitRecord.end = Math.max(ws.visitRecord.end,t);
      save();
    }
  }
  function leave(ws) { touch(ws,now()); delete ws.visitRecord; }
  function enter(ws,u,entry) {
    const place = location(ws);
    if (same(ws.visitRecord,place)) return;
    if (place.at.startsWith('p.') && (entry==='auto' || entry==='venue')) place.entry = entry;
    const t = now();
    touch(ws,t);
    const shared = live(u).find(s => same(s.visitRecord,place));
    ws.visitRecord = shared?.visitRecord || {...place,start:t,end:t};
    if (!shared) history(u).visits.push(ws.visitRecord);
    prune(u,t);
    save();
  }
  function checkpoint() {
    const t = now();
    for (const tabs of socks.values()) for (const ws of tabs) if (ws.readyState === 1) touch(ws,t);
  }
  function sweep() {
    const t = now();
    for (const u of Object.values(db.users)) prune(u,t);
  }
  function forgetHost(id) {
    for (const u of Object.values(db.users)) if (u.activity) {
      for (const rows of [u.activity.visits,u.activity.plays]) for (const row of rows) {
        if (row.host === id) row.host = null;
      }
    }
    save();
  }
  function play(ws,u,{key,kind,phase,score,choice,gameDay},match) {
    if (typeof key !== 'string' || !Object.hasOwn(keys,key) || !(kind==='task' ? taskPhases : phases).has(phase)) return;
    const def = keys[key];
    if (def.kind !== kind || Boolean(def.server) !== Boolean(match)) return;
    const source = match ? 'server' : 'client';
    const time = now();
    const row = {...(ws?.visitRecord ? location(ws) : {scene:'unknown',at:''}),time,kind,key,phase,source};
    if (Number.isInteger(score) && score >= 0 && score <= 100) row.score = score;
    if (kind==='task' && choiceAt(def,choice)) row.choice = choice;
    if (kind==='task' && count(gameDay,1000000) && gameDay>0) row.gameDay = gameDay;
    if (match) row.matchId = match.id;
    if (match?.round !== undefined) row.round = match.round+1;
    history(u).plays.push(row);
    if (ws) touch(ws,time);
    prune(u,time);
    save();
  }
  // Each player can select a board and then actually play it once per round.
  // Phone invite codes grant access, so use a separate opaque ID for those rooms.
  const matches = new WeakMap();
  function board(ws,u,match,key,round,phase) {
    let log = matches.get(match);
    if (!log || log.round!==round) {
      const id = log?.id || (typeof match.id==='string' && /^k[A-Za-z0-9_-]{7}$/.test(match.id) && !match.code
        ? match.id : 'mini-'+randomBytes(9).toString('base64url'));
      matches.set(match,log={id,round,users:new Map()});
    }
    const prev = log.users.get(u.id);
    if (prev==='play' || prev===phase) return;
    log.users.set(u.id,phase);
    play(ws,u,{key:'mp:'+key,kind:'game',phase},log);
  }
  const move = (ws,u,match,key,round=0) => board(ws,u,match,key,round,'play');
  const select = (ws,u,match,key,round=0) => board(ws,u,match,key,round,'selected');
  function meetup(ws,u,r,phase) {
    // A meetup can span restarts. Derive a stable reference without saving its invite link.
    const id = 'meet-'+createHash('sha256').update(r.code).digest('base64url').slice(0,16);
    play(ws,u,{key:'meetup:'+r.kind,kind:'task',phase},{id});
  }
  function recent(u) {
    const plays = u.activity?.plays || [], cutoff = now()-lifetime;
    const result = {recentTask:null,recentGame:null};
    for (let i=plays.length-1;i>=0 && !(result.recentTask && result.recentGame);i--) {
      const p = plays[i];
      if (p.time < cutoff) continue;
      if (p.kind==='task') result.recentTask ??= present(p);
      else if (p.kind==='game' || p.kind==='sport') result.recentGame ??= present(p);
    }
    return result;
  }
  function latest(u) {
    const active = live(u).sort((a,b)=>b.locationUpdated-a.locationUpdated)[0];
    if (active) return present({...active.visitRecord,end:null});
    let last = null;
    const cutoff = now()-lifetime;
    for (const row of u.activity?.visits || []) if (row.end >= cutoff && (!last || row.end >= last.end)) last = row;
    return last && present(last);
  }
  function view(u) {
    const asOf = now();
    prune(u,asOf);
    const open = new Set(live(u).map(s=>s.visitRecord));
    return {asOf,retentionDays,limit,
      visits:[...(u.activity?.visits || [])].reverse().map(v=>present(open.has(v) ? {...v,end:null} : v)),
      plays:[...(u.activity?.plays || [])].reverse().map(present),
    };
  }
  return { enter,leave,play,move,select,meetup,latest,recent,view,checkpoint,sweep,forgetHost };
}

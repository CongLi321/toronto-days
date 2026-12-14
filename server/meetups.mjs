import { randomBytes } from 'node:crypto';
import { cityDay } from './cityClock.mjs';

import { activities } from './meetupActivities.mjs';
const week = 7 * 86400000;
const fishSizes = { 'Small Fry':[8,14], 'Palm Fish':[15,22], 'One-Pounder':[25,38], 'Big One':[40,60] };
const seats = r => [r.host, r.guest].filter(Boolean);
const member = (r, id) => r.host === id || r.guest === id;
const allowed = (users,a,b) => Object.hasOwn(users,a) && !users[a].banned && (!b || (Object.hasOwn(users,b) && !users[b].banned && !users[a].blocked?.includes(b) && !users[b].blocked?.includes(a)));
const dayNumber = t => Date.parse(cityDay(t)+'T00:00:00Z')/86400000;

export function meetups(db, {save, tell, sessions, storePhoto, dropPhoto, now = Date.now, record = () => {}}) {
  const records = db.meetups ??= {};
  const usable = r => r && allowed(db.users,r.host,r.guest) && (r.done || now()-r.created < week);
  const get = code => typeof code === 'string' && /^[\w-]{16}$/.test(code) ? records[code] : null;
  const person = id => ({id, name:db.users[id].name, look:db.users[id].look || 0});
  const view = r => ({code:r.code, kind:r.kind, host:person(r.host), guest:r.guest ? person(r.guest) : null, created:r.created, done:r.done,
    later:r.later, turns:r.turns, photo:r.photo || '', pinned:r.pinned || []});
  const list = id => Object.values(records).filter(r => member(r,id) && usable(r)).sort((a,b)=>b.created-a.created).map(view);
  const push = r => {save(); for (const id of seats(r)) tell(id,{t:'meet.list',rows:list(id)});};
  const fail = (ws,message) => ws.send(JSON.stringify({t:'meet.error',message}));
  const at = (ws,r,id) => r.kind === 'home' ? ws.scene==='room' && (id===r.host ? !ws.visiting : ws.visiting===r.host) :
    ws.at===({arena:'p.raptors.sp_raptors.0',lake:'p.pinelake.sp_pinelake.0',square:'p.baoan.sp_baoan.0'})[r.kind];
  const forget = r => { if(r.photo) dropPhoto(r.photo); delete records[r.code]; };
  function handle(ws,u,m) {
    if (m.t==='meet.list') { tell(u.id,{t:'meet.list',rows:list(u.id)}); return; }
    if (m.t==='meet.create') {
      if(typeof m.kind!=='string'||!Object.hasOwn(activities,m.kind)) return fail(ws,'Choose a destination.');
      for (const r of Object.values(records)) if (!r.done && now()-r.created>=week) forget(r);
      let guest='';
      if(m.to) {
        if(typeof m.to!=='string'||m.to===u.id||!allowed(db.users,u.id,m.to))return fail(ws,'This player is unavailable.');
        guest=m.to;
      }
      if(m.again) {
        const old=get(m.again);
        if(!usable(old)||!old.done||!member(old,u.id)) return fail(ws,'That memory is unavailable.');
        guest=old.host===u.id ? old.guest : old.host;
      }
      const mine=Object.values(records).filter(r=>member(r,u.id));
      let r=mine.find(r=>r.host===u.id && !r.done && r.kind===m.kind && (r.again||'')===(m.again||'') && !r.guest && (r.invited||'')===guest);
      if(!r) {
        if(mine.filter(x=>!x.done).length>=16) return fail(ws,'Finish or cancel an open plan first.');
        const code=randomBytes(12).toString('base64url');
        r=records[code]={code,kind:m.kind,host:u.id,guest:'',invited:guest,created:now(),done:0,turns:{},again:m.again||'',later:false};
        if(guest) tell(guest,{t:'meet.offer',code});
        u.meetCreated=(u.meetCreated||0)+1;
        record(ws,u,r,'selected');
        if (m.again) u.meetInvitedAgain=true;
      }
      if(guest) tell(guest,{t:'meet.offers',offers:offers(guest)});
      push(r);tell(u.id,{t:'meet.created',code:r.code});return;
    }
    const r=get(m.code);
    if(!usable(r)||!allowed(db.users,u.id,r.host)) return fail(ws,'This invitation is unavailable.');
    if(m.t==='meet.accept') {
      if(r.host===u.id || (r.guest && r.guest!==u.id) || (r.invited && r.invited!==u.id) || r.done) return fail(ws,'This invitation is already reserved or closed.');
      if(!r.guest && list(u.id).filter(x=>!x.done).length>=16)return fail(ws,'Finish or cancel an open plan first.');
      if(!r.guest) { r.guest=u.id;r.accepted=now();u.meetAccepted=(u.meetAccepted||0)+1;record(ws,u,r,'selected'); }
      r.later=m.later===true;push(r);if(r.invited)tell(r.invited,{t:'meet.offers',offers:offers(r.invited)});return;
    }
    if(!member(r,u.id)) return fail(ws,'Accept the invitation first.');
    if(m.t==='meet.cancel' && !r.done) {const ids=seats(r);record(ws,u,r,'dropped');forget(r);save();if(r.invited)tell(r.invited,{t:'meet.offers',offers:offers(r.invited)});for(const id of ids)tell(id,{t:'meet.list',rows:list(id)});return;}
    if(m.t==='meet.pin' && r.done) { const pins=new Set(r.pinned||[]); if(m.pin) {
      for(const other of Object.values(records)) if(other.pinned?.includes(u.id)) other.pinned=other.pinned.filter(i=>i!==u.id);
      pins.add(u.id);
    }else pins.delete(u.id);r.pinned=[...pins];push(r);return;}
    if(m.t!=='meet.turn' || r.done) return;
    if(!at(ws,r,u.id)) return fail(ws,'Go to the meeting spot first.');
    if(r.turns[u.id]) return;
    if(r.kind==='lake') {
      const range=Object.hasOwn(fishSizes,m.fish) && fishSizes[m.fish];
      if(!range || !Number.isFinite(m.cm)||m.cm<range[0]||m.cm>range[1])return fail(ws,'Land a fish at Pine Ridge Lake first.');
      r.turns[u.id]=m.fish+' · '+Math.round(m.cm*10)/10+' cm';
    }else{
      const other=u.id===r.host?r.guest:r.host;
      if(!other || ![...(sessions(other)||[])].some(s=>at(s,r,other) && (r.kind==='home'||s.at===ws.at))) return fail(ws,'Both of you need to be here for the photo.');
      if(!['Wave','Cheer','Smile'].includes(m.pose))return fail(ws,'Choose a pose.');
      if(!r.photo){const photo=storePhoto(m.image);if(!photo)return fail(ws,'Could not capture this photo. Try again.');r.photo=photo;}
      r.turns[u.id]=m.pose;
    }
    record(ws,u,r,'start');
    if(r.guest && r.turns[r.guest] && r.turns[r.host]) {
      r.done=now();
      for(const id of seats(r)){
        const user=db.users[id];user.firstMeetDay??=dayNumber(now());user.meetFinished=(user.meetFinished||0)+1;
        // The other player's turn may have happened days earlier and they can be offline.
        record(id===u.id ? ws : null,user,r,'finish');
      }
    }
    push(r);
  }
  function offers(id) {return Object.values(records).filter(r=>r.invited===id&&!r.guest&&usable(r)).map(r=>({code:r.code,host:db.users[r.host].name,kind:r.kind}));}
  function summary(code) {const r=get(code);if(!usable(r)||r.done)return null;return {host:db.users[r.host].name,kind:r.kind};}
  function stats(){const users=Object.values(db.users);const eligible=users.filter(u=>Number.isInteger(u.firstMeetDay)&&dayNumber(now())>=u.firstMeetDay+7);return {
    accepted:users.reduce((v,u)=>v+(u.meetAccepted||0),0),completed:Object.values(records).filter(r=>r.done).length,
    repeat:users.filter(u=>u.meetInvitedAgain).length,eligible:eligible.length,returned:eligible.filter(u=>u.meetD7).length
  };}
  return {handle,list,offers,summary,stats, markReturn(u){if(Number.isInteger(u.firstMeetDay)&&dayNumber(now())===u.firstMeetDay+7&&!u.meetD7){u.meetD7=true;save();}},
    wall(id){const r=Object.values(records).find(r=>r.done&&r.pinned?.includes(id)&&usable(r));if(!r)return null;
      const {kind,host,guest,done,photo,turns}=view(r);return {kind,host,guest,done,photo,turns};},
    homePass(id,host,code){const r=get(code);return usable(r)&&!r.done&&r.kind==='home'&&r.host===host&&r.guest===id;},
    remove(id){for(const r of Object.values(records))if(member(r,id)||r.invited===id)forget(r);}};
}


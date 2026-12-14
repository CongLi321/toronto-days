import { createHash, createHmac, randomBytes, timingSafeEqual } from 'node:crypto';
import { cityDay } from './cityClock.mjs';

const random = () => randomBytes(18).toString('base64url');
const hash = value => createHash('sha256').update(value).digest('hex');
const week = 7 * 86400000;
function fail(message, status = 400) { throw Object.assign(new Error(message), {status}); }
function seat(room, visitor, account) {
  const seats=['host','guest'];
  return seats.find(key=>room[key]?.visitor===visitor) ||
    (account && seats.find(key=>room[key]?.account===account)) || null;
}
function publicPick(member) {
  return member ? {home:member.home, habit:member.habit, furniture:member.furniture || null} : null;
}

export function createRoommates(db, save, now = Date.now) {
  if (!db.roommates) {
    db.roommates = {secret:random(), rooms:{}, visits:{}};
    save();
  }
  const {secret, rooms, visits} = db.roommates;
  const hosts = new Map(Object.values(rooms).map(r=>[r.host.visitor+':'+r.parent,r]));
  const sign = value => createHmac('sha256',secret).update(value).digest('base64url');
  function identity(cookie) {
    const [value, signature] = String(cookie || '').split('.');
    if (/^[\w-]{24}$/.test(value) && /^[\w-]{43}$/.test(signature || '') &&
        timingSafeEqual(Buffer.from(sign(value)), Buffer.from(signature))) return {visitor:hash(value)};
    const id = random();
    return {visitor:hash(id), cookie:id+'.'+sign(id)};
  }
  function find(code) {
    if (typeof code !== 'string' || !/^[\w-]{24}$/.test(code) || !Object.hasOwn(rooms,code))
      fail('This invitation could not be found. You can still pick your own place.',404);
    return rooms[code];
  }
  function view(room, visitor, account) {
    const role = seat(room,visitor,account);
    return {code:room.code, host:publicPick(room.host), guest:publicPick(room.guest), role,
      nextInvite:role==='guest'?room.child || null:null,
      saved:!!role && !!room[role].account, unlocked:!!room.joined && cityDay(now()) > cityDay(room.joined),
      furnishing:room.host.furniture && room.guest?.furniture ? room.guest.furniture : null};
  }
  function handle(action, input, visitor, account) {
    if (action === 'album') {
      if (!account) fail('Sign in to open your album.',401);
      return {rooms:Object.values(rooms).filter(r=>[r.host,r.guest].some(s=>s?.account===account))
        .reverse().map(r=>view(r,visitor,account))};
    }
    if (action === 'open') {
      const room = input.code ? find(input.code) : null;
      if (!visits[visitor]) { visits[visitor]=1; save(); }
      if (room && !seat(room,visitor,account) && !room.opens[visitor]) { room.opens[visitor]=1; save(); }
      const own=room || hosts.get(visitor+':');
      return {room:own ? view(own,visitor,account) : null};
    }
    if (action === 'create' || action === 'join') {
      if (!['spadina','scarborough'].includes(input.home) || !['supper','movies','coffee'].includes(input.habit)) fail('Pick a home and a house habit.');
    }
    if (action === 'create') {
      const parent=input.parent ? find(input.parent) : null;
      const parentCode=parent?.code || '';
      if (parent && seat(parent,visitor,account)!=='guest') fail('Only the invited roommate can pass this challenge on.',403);
      const existing=(parent?.child && rooms[parent.child]) || hosts.get(visitor+':'+parentCode);
      if (existing) return {room:view(existing,visitor,account)};
      const code=random();
      const room={code,parent:parentCode,created:now(),host:{visitor,home:input.home,habit:input.habit},guest:null,joined:0,opens:{},shared:false};
      rooms[code]=room; hosts.set(visitor+':'+parentCode,room);
      if(parent)parent.child=code;
      save(); return {room:view(room,visitor,account)};
    }
    const room=find(input.code);
    const role=seat(room,visitor,account);
    if (action === 'join') {
      if (room.parent && !role && seat(find(room.parent),visitor,account))
        fail('Pass this key to someone outside the original pair.',409);
      if (role==='host') fail('These are your keys. Send the invitation to a friend.',409);
      if (!role && room.guest) fail('Both keys have been picked up.',409);
      if (!room.guest) { room.guest={visitor,home:input.home,habit:input.habit}; room.joined=now(); save(); }
    } else if (action==='read' || action==='return') {
      if (action==='return' && role && room.joined && cityDay(now())>cityDay(room.joined) && now()-room.joined<=week && !room[role].returned) {
        room[role].returned=now(); save();
      }
    } else {
      if (!role) fail('Only a roommate can do that.',403);
      if (action==='share') {
        if (role==='host' && !room.shared) { room.shared=true; save(); }
      } else if (action==='furnish') {
        if (!view(room,visitor,account).unlocked) fail('Furniture unlocks the next Toronto day after you pair up.',409);
        if (!['table','couch'].includes(input.item)) fail('Pick a table or a couch.');
        if (room[role].furniture && room[role].furniture!==input.item) fail('You already picked your first piece.',409);
        if (!room[role].furniture) { room[role].furniture=input.item; room[role].voted=now(); save(); }
      } else if (action==='save') {
        if (!account) fail('Sign in to save this card.',401);
        const other=room[role==='host'?'guest':'host'];
        if ((room[role].account && room[role].account!==account) || other?.account===account)
          fail('This account or seat is already linked.',409);
        room[role].account=account; save();
      } else fail('Unknown action.');
    }
    return {room:view(room,visitor,account)};
  }
  function stats() {
    const rows=Object.values(rooms), pairs=rows.filter(r=>r.guest);
    return {visits:Object.keys(visits).length,hosts:rows.length,shares:rows.filter(r=>r.shared).length,
      opens:rows.reduce((n,r)=>n+Object.keys(r.opens).length,0),pairs:pairs.length,
      next:rows.filter(r=>r.parent).length,nextPairs:pairs.filter(r=>r.parent).length,
      returns:pairs.filter(r=>r.host.returned || r.guest.returned).length,
      votes:pairs.filter(r=>[r.host,r.guest].some(s=>s.voted && s.voted-r.joined<=week)).length,
      furnished:pairs.filter(r=>r.host.furniture && r.guest.furniture).length};
  }
  return {identity,handle,stats,forget(account) {
    if (!account) return;
    for (const room of Object.values(rooms)) for(const member of [room.host,room.guest]) {
      if(member?.account===account) { delete member.account; save(); }
    }
  }};
}

export function roommateHttp(service, verify, clientIp, allowed) {
  const buckets=new Map();
  return async (req,res)=>{
    const headers={'content-type':'application/json; charset=utf-8','cache-control':'private, no-store','x-content-type-options':'nosniff'};
    try {
      if(req.method==='GET') { res.writeHead(200,headers); res.end(JSON.stringify({game:'roommates',ready:true})); return; }
      if(req.method!=='POST') fail('Use POST.',405);
      if(!allowed.has(req.headers.origin) || !/^application\/json\b/.test(req.headers['content-type'] || '')) fail('Open the game to play.',403);
      const slot=Math.floor(Date.now()/60000), ip=clientIp(req), old=buckets.get(ip);
      const bucket=old?.slot===slot?old:{slot,n:0,newVisitors:0};
      if(buckets.size>20000) for(const [key,b] of buckets) if(b.slot!==slot) buckets.delete(key);
      buckets.set(ip,bucket);
      if(++bucket.n>600) fail('Wait a minute and try again.',429);
      let data='';
      for await(const chunk of req) { data+=chunk; if(data.length>14000) fail('Request too large.',413); }
      let body; try { body=JSON.parse(data); } catch { fail('Invalid request.'); }
      if(!body || typeof body!=='object' || Array.isArray(body)) fail('Invalid request.');
      const raw=/(?:^|;\s*)td_roommate=([^;]+)/.exec(req.headers.cookie||'')?.[1];
      const {visitor,cookie}=service.identity(raw);
      if(cookie) {
        if(++bucket.newVisitors>50) fail('Too many new sessions. Try again in a minute.',429);
        if(body.action!=='open') fail('Open your invitation again so we can remember your seat.',401);
        headers['set-cookie']='td_roommate='+cookie+'; Path=/; Max-Age=31536000; HttpOnly; SameSite=Lax'+(req.headers.origin.startsWith('https:')?'; Secure':'');
      }
      let account=null;
      if(body.token) {
        try { account=hash((await verify(body.token)).sub); }
        catch { fail('Your sign-in expired. Sign in again.',401); }
      }
      const reply=service.handle(body.action,body,visitor,account);
      res.writeHead(200,headers);res.end(JSON.stringify(reply));
    } catch(error) {
      res.writeHead(error.status || 500,headers);res.end(JSON.stringify({error:error.status?error.message:'Could not load your room. Try again.'}));
    }
  };
}

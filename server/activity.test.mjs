import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createActivity, savedActivity, savedProgress } from './activity.mjs';
import { meetups } from './meetups.mjs';

function setup() {
  const u = {id:'p'}, db = {users:{p:u,host:{name:'Jo'}}}, tabs = new Set();
  const socks = new Map([['p',tabs]]);
  let time = 1000, writes = 0;
  const opts = {db,socks,now:()=>time,save:()=>writes++};
  const activity = createActivity(opts);
  const tab = () => {
    const ws = {readyState:1,scene:'street:cbd',at:'p.cbd.sp_cbd.0',locationUpdated:time};
    tabs.add(ws);
    return ws;
  };
  return {u,db,opts,tab,activity,tick:(n=1000)=>time+=n,writes:()=>writes};
}

test('state packets and tabs at the same place share one visit until the last tab leaves',()=>{
  const {u,activity:a,tab,tick,writes} = setup();
  const one = tab(), two = tab();
  a.enter(one,u);
  const before = writes();
  for(let i=0;i<500;i++) a.enter(one,u);
  assert.equal(writes(),before);
  a.enter(two,u);
  Object.assign(one,{scene:'map',at:'',locationUpdated:tick()});
  a.enter(one,u);
  assert.equal(a.latest(u).scene,'map');
  assert.deepEqual(a.view(u).visits.map(v=>v.end),[null,null]);
  tick();
  a.leave(one);
  assert.equal(a.latest(u).at,two.at);
  tick();
  a.leave(two);
  assert.equal(a.latest(u).end,4000);
  assert.deepEqual(a.view(u).visits.map(v=>[v.start,v.end]),[[2000,3000],[1000,4000]]);
});

test('first entry source stays fixed, including for unknown entries, and only applies to venues',()=>{
  const {u,activity:a,tab} = setup();
  const one = tab(), two = tab();
  a.enter(one,u,'auto');
  a.enter(one,u,'venue');
  a.enter(two,u,'venue');
  assert.equal(a.view(u).visits.length,1);
  assert.equal(a.latest(u).entry,'auto');
  two.at = 'p.cbd.park.0';
  a.enter(two,u,'venue');
  two.at = 's.cbd.0';
  a.enter(two,u,'auto');
  two.at = 'p.cbd.shop.0';
  a.enter(two,u,'private');
  a.enter(two,u,'venue');
  assert.deepEqual(a.view(u).visits.map(v=>v.entry),[undefined,undefined,'venue','auto']);
});

test('restart uses the finite checkpoint and reconnect never adds offline time',()=>{
  const {u,activity:a,tab,tick,opts} = setup();
  a.enter(tab(),u); tick(30000); a.checkpoint();
  const db = JSON.parse(JSON.stringify(opts.db));
  const b = createActivity({...opts,db,socks:new Map()});
  opts.socks.get(u.id).clear();
  tick(86400e3);
  assert.equal(b.latest(db.users.p).end,31000);
  const ws = tab(); a.enter(ws,u); a.leave(ws);
  tick(10000);
  a.enter(ws,u);
  assert.equal(a.latest(u).start,86441000);
});

test('approved events retain only controlled fields and use the reporting tab location',()=>{
  const {u,activity:a,tab,tick} = setup();
  const ws = tab(), event = {key:'sport:cycling',kind:'sport',phase:'finish'};
  a.play(ws,u,event);
  assert.equal(a.view(u).plays[0].scene,'unknown');
  a.enter(ws,u);
  for(const extra of [{key:'__proto__'},{key:['sport:cycling']},{kind:'game'},{phase:'other'},{key:'mp:ttt',kind:'game'}]) a.play(ws,u,{...event,...extra});
  tick();
  a.play(ws,u,{...event,score:83,source:'server',text:'private',time:7,at:'wrong',x:8});
  a.play(ws,u,{...event,score:101});
  const plays = a.view(u).plays;
  assert.equal(plays.length,3);
  assert.equal(Object.hasOwn(plays[0],'score'),false);
  assert.deepEqual(plays[1],{...event,score:83,source:'client',time:2000,scene:ws.scene,at:ws.at});
});

test('home visits distinguish owner, guest and removed host without exposing IDs',()=>{
  const {u,activity:a,tab,tick} = setup();
  const ws = Object.assign(tab(),{scene:'room',at:''});
  a.enter(ws,u); tick(); ws.guestHost='host'; a.enter(ws,u);
  a.play(ws,u,{kind:'game',key:'solo:gomoku',phase:'start'});
  const {visits,plays} = a.view(u);
  assert.equal(visits[0].homeOwner,'Jo');
  assert.equal(visits[1].homeOwner,undefined);
  assert.equal(plays[0].homeOwner,'Jo');
  assert.equal(Object.hasOwn(plays[0],'host'),false);
  a.forgetHost('host');
  assert.equal(a.latest(u).homeOwner,'Unknown host');
  assert.equal(a.view(u).plays[0].homeOwner,'Unknown host');
});

test('private map house is only an activity location, even for lot zero',()=>{
  const {u,activity:a,tab} = setup();
  const ws = Object.assign(tab(),{scene:'map',at:'',privateLot:0});
  a.enter(ws,u);
  a.play(ws,u,{kind:'game',key:'solo:gomoku',phase:'start'});
  assert.equal(ws.at,'');
  assert.equal(a.latest(u).at,'h.0');
  assert.equal(a.view(u).plays[0].at,'h.0');
  ws.privateLot=undefined; a.enter(ws,u);
  assert.equal(a.latest(u).at,'');
});

test('multiplayer records selection and first move per round without leaking the invite code',()=>{
  const {u,activity:a,tab} = setup();
  const ws = tab(), match = {code:'PRIVATE'};
  a.enter(ws,u);
  for(const round of [0,0,1,1]) {
    a.select(ws,u,match,'ttt',round);
    a.move(ws,u,match,'ttt',round);
  }
  const plays = a.view(u).plays;
  assert.deepEqual(plays.map(p=>[p.round,p.phase]),[[2,'play'],[2,'selected'],[1,'play'],[1,'selected']]);
  assert.ok(plays.every(p=>p.source==='server' && p.matchId===plays[0].matchId));
  const other = {id:'other'};
  a.move(ws,other,match,'ttt',1);
  assert.equal(a.recent(other).recentGame.matchId,plays[0].matchId);
  assert.ok(!JSON.stringify(u).includes('PRIVATE'));
  a.select(ws,u,{id:'k1234abc'},'gomoku');
  assert.equal(a.recent(u).recentGame.matchId,'k1234abc');
  a.select(ws,u,{code:'PRIVATE'},'ttt');
  assert.notEqual(a.recent(u).recentGame.matchId,plays[0].matchId);
});

test('task phases, choice and game day are controlled, and latest task and game expire independently',()=>{
  const {u,activity:a,tab,tick} = setup(), ws = tab();
  const task = {kind:'task',key:'work:quiz:0'}, game = {kind:'game',key:'solo:gomoku'};
  for(const phase of ['assigned','selected','start','paused','resumed','skipped','dropped','finish','claimed']) a.play(ws,u,{...task,phase});
  assert.equal(a.view(u).plays.length,9);
  a.play(ws,u,{...task,phase:'selected',choice:3,gameDay:0,matchId:'secret',round:2});
  assert.deepEqual(a.recent(u).recentTask,{...task,phase:'selected',time:1000,scene:'unknown',at:'',source:'client'});
  a.play(ws,u,{...task,phase:'finish',choice:0,gameDay:4});
  a.play(ws,u,{...task,key:'daily:not-a-task',phase:'finish'});
  a.play(ws,u,{...game,phase:'claimed'});
  assert.equal(a.recent(u).recentTask.choice,0);
  assert.equal(a.recent(u).recentTask.gameDay,4);
  assert.equal(a.recent(u).recentGame,null);
  tick(2*86400e3);
  a.play(ws,u,{...game,phase:'selected'});
  tick(29*86400e3);
  assert.equal(a.recent(u).recentTask,null);
  assert.equal(a.recent(u).recentGame.phase,'selected');
});

test('cloud progress exposes only recognized tasks and numeric counters, with raw save days preserved',()=>{
  const workProgress = {job:'waiter',day:20788,remaining:1234.5,deliveries:2,task:{
    q:0,result:{answer:1,score:0.5,note:'secret'},note:'secret',
  }};
  const s = savedProgress({
    dream:'house',dreamDone:true,goal:'bunk',origin:'grad',job:'waiter',errand:'water',
    starter:{step:2,path:'square',ready:true,notes:'secret'},
    daily:{day:0,ids:['work','secret','eat','eat'],done:['work','chat'],claimed:['secret','work'],bonus:false},
    xp:8,jobLv:2,jobShifts:11,tally:{n:{shift:22,clear:5}},workProgress,ach:['a','a','b'],stamps:['c'],
  });
  assert.deepEqual(s,{
    dream:'house',dreamDone:true,goal:'bunk',origin:'grad',job:'waiter',errand:'water',
    starter:{step:2,path:'square',ready:true},
    daily:{day:0,ids:['work','eat'],done:['work'],claimed:['work'],bonus:false},
    xp:8,jobLv:2,jobShifts:11,shifts:22,dailyClears:5,achievements:2,stamps:1,
    workProgress:{job:'waiter',day:20788,remaining:1234.5,deliveries:2,hours:8,task:{q:0,answer:1,score:0.5}},
  });
  const bad = savedProgress({dream:'__proto__',job:['waiter'],origin:'secret',daily:{day:-1},starter:{step:999},workProgress:{...workProgress,remaining:1e10}});
  for(const key of ['dream','job','origin','daily','starter','workProgress']) assert.equal(bad[key],null);
  assert.equal(savedProgress({workProgress:{...workProgress,task:{q:0,result:{answer:999}}}}).workProgress.task,undefined);
});

test('meetup history follows accepted actions and preserves neither invite codes nor the other player’s location',()=>{
  const {u,db,activity:a,tab} = setup(), guest = db.users.g = {id:'g'};
  const lake = 'p.pinelake.sp_pinelake.0';
  const one = Object.assign(tab(),{at:lake,send:()=>{}}), two = {at:lake,scene:'map',send:()=>{}};
  a.enter(one,u); a.enter(two,guest);
  const system = meetups(db,{save:()=>{},tell:()=>{},record:a.meetup});
  const create = () => system.handle(one,u,{t:'meet.create',kind:'lake'});
  create(); create();
  const code = Object.keys(db.meetups)[0];
  for(let i=0;i<2;i++) system.handle(two,guest,{t:'meet.accept',code});
  a.play(one,u,{kind:'task',key:'meetup:lake',phase:'finish'});
  const turn = {t:'meet.turn',code,fish:'Small Fry',cm:9};
  system.handle(one,u,{...turn,cm:999});
  system.handle(one,u,turn);
  system.handle(one,u,turn);
  a.leave(one);
  system.handle(two,guest,turn);
  const id = a.recent(u).recentTask.matchId;
  assert.match(id,/^meet-/);
  for(const player of [u,guest]) {
    const rows = a.view(player).plays;
    assert.deepEqual(rows.map(p=>p.phase),['finish','start','selected']);
    assert.ok(rows.every(p=>p.source==='server' && p.matchId===id && p.round===undefined));
    assert.ok(!JSON.stringify(rows).includes(code));
  }
  assert.equal(a.recent(u).recentTask.scene,'unknown');
  assert.equal(a.recent(guest).recentTask.at,lake);
  create();
  system.handle(one,u,{t:'meet.cancel',code:Object.keys(db.meetups)[1]});
  assert.equal(a.recent(u).recentTask.phase,'dropped');
});

test('caps both lists, keeps ongoing visits, and removes expired history for inactive players',()=>{
  const {u,activity:a,tab,tick} = setup();
  const one = tab(), two = tab();
  a.enter(one,u);
  for(let i=0;i<340;i++) {
    tick();
    two.at = 's.cbd.' + i;
    a.enter(two,u);
    a.play(two,u,{key:'sport:cycling',kind:'sport',phase:'start'});
  }
  const view = a.view(u);
  assert.equal(view.visits.length,300);
  assert.equal(view.plays.length,300);
  assert.equal(view.visits.at(-1).end,null);
  a.leave(one); a.leave(two); tick(31*86400e3); a.sweep();
  assert.equal(a.latest(u),null);
  assert.deepEqual(u.activity,{visits:[],plays:[]});
});

test('save summaries are separate, bounded lifetime counts with no invented dates',()=>{
  assert.equal(savedActivity(null),undefined);
  assert.deepEqual(savedActivity({'in:cbd:park':2,'in:cbd:bad key':3,'in:cbd:test':-2,'fish:perch':3,fish:5,chat:'private'}),
    {fish:5,places:[{district:'cbd',place:'park',count:2}]});
  assert.equal(savedActivity({'fish:perch':3,'fish:trout':2}).fish,5);
});

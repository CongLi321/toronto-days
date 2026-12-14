import { test, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import keys from '../server/activityKeys.json';
import { recordPlay, roundActivity, setActivitySender } from './activityPlay';
import { doorGames, landmarkGames, streetGames } from './localGames';
import { ACTS, STARTER, MISSIONS, ERRANDS, DREAMS, JOBS, HOMES, WISHES, GEMS, QUIZ } from './data';
import { MOMENTS } from './moments';
import { activities } from '../server/meetupActivities.mjs';
import { BUYABLE } from './homeGoal';
import {
  doAct, resetGame, set, get, createCharacter, hit, claimStarter, selectFirstMeet, skipFirstMeet,
  mark, claimMission, takeJob, work, pauseShift, submitShiftTask, settleWorkedShift, rollMoment,
  setGoal, offerErrand, dropErrand, enterPlace,
} from './store';
import { ROOM_USE, type Spot } from './roomUse';
import { doThing } from './roomDo';
import { openFish, closeFish, castLine, strike } from './fishUi';

const events: Record<string, unknown>[] = [];
beforeEach(() => {
  events.length = 0;
  setActivitySender(message => { events.push(message); });
});
afterEach(() => { setActivitySender(); closeFish(); });

test('all public venue games resolve to their actual title and action labels stay current', () => {
  for (const [prefix, games] of Object.entries({door: doorGames, landmark: landmarkGames, street: streetGames})) {
    for (const [id, game] of Object.entries(games)) {
      const key = (prefix + ':' + id) as keyof typeof keys;
      assert.ok(keys[key]?.name.endsWith(game.title), key);
      assert.equal((keys[key] as {detail?:string}).detail, game.goal, key);
    }
  }
  for (const [key, info] of Object.entries(keys)) {
    if (key.startsWith('act:')) assert.ok(info.name.endsWith(ACTS[key.slice(4)]?.name), key);
  }
});

test('only actual moves count, once per attempt, and only the final numeric score is sent', () => {
  const key = Object.keys(keys).find(k => k.endsWith(':raptors'))!;
  const round = roundActivity(key);
  round.finish(90);
  assert.equal(events.length, 0);
  round.start(); round.start(); round.finish(0); round.finish(100);
  round.reset(); round.start();
  const base = {t:'activity.play',kind:'sport',key};
  assert.deepEqual(events, [
    {...base,phase:'start'}, {...base,phase:'finish',score:0}, {...base,phase:'start'},
  ]);
});

test('unknown labels, server-owned matches, invalid scores and disconnected plays are not sent', () => {
  for (const key of ['__proto__','constructor','arbitrary text','mp:c4','act:clinic']) recordPlay(key);
  setActivitySender();
  recordPlay('sport:fishing');
  setActivitySender(message => { events.push(message); });
  recordPlay('game:casino','finish',Infinity);
  assert.deepEqual(events,[{t:'activity.play',kind:'game',key:'game:casino',phase:'finish'}]);
});

test('only successful workouts count, including equipment with cooldown', () => {
  resetGame();
  set({money:0,energy:100});
  doAct('gym');
  const treadmill: Spot = {i:0, thing:ROOM_USE.gym[0], at:[0,0], c:[0,0], ry:0, top:0};
  assert.equal(doThing(treadmill, 10000),false);
  assert.equal(events.length,0);
  set({money:1000,energy:100});
  doAct('gym');
  assert.ok(doThing(treadmill, 10000));
  assert.equal(doThing(treadmill, 10001),false);
  assert.deepEqual(events.map(e=>e.key),['act:gym','sport:treadmill']);
});

test('opening a fishing panel is not a cast and abandoning a cast is not a finish', () => {
  resetGame();
  set({money:1000});
  openFish('info');
  assert.equal(events.length,0);
  openFish(); openFish();
  assert.ok(castLine(10000));
  assert.equal(castLine(10001),false);
  assert.equal(strike(10001),'early');
  assert.ok(castLine(11000));
  closeFish();
  assert.deepEqual(events.map(e=>[e.key,e.phase]),[
    ['sport:fishing','selected'],['sport:fishing','start'],['sport:fishing','finish'],['sport:fishing','start'],
  ]);
});

function arrive() {
  resetGame();
  createCharacter({name:'Unused private name',look:1,traits:[],dream:'house',start:'bunk',socialStart:true},true);
}
const phases = (key:string) => events.filter(e=>e.key===key).map(e=>e.phase);

test('task labels, rewards and answer indices agree with the game catalog', () => {
  const catalog: Record<string,{kind:string;name:string;reward?:number;choices?:string[]}> = keys;
  for (const s of STARTER) assert.equal(catalog['starter:'+s.id].reward,s.reward);
  for (const [id,s] of Object.entries(MISSIONS)) assert.equal(catalog['daily:'+id].reward,s.reward);
  for (const [id,s] of Object.entries(ERRANDS)) assert.equal(catalog['errand:'+id].name,s.task);
  for (const [prefix,items] of Object.entries({dream:DREAMS,job:JOBS,shift:JOBS,home:HOMES,wish:WISHES,treasure:GEMS})) {
    for (const id of Object.keys(items)) assert.equal(catalog[prefix+':'+id]?.kind,'task',prefix+':'+id);
  }
  for (const [kind,value] of Object.entries(activities)) {
    assert.equal(catalog['meetup:'+kind].name,value.title);
    recordPlay('meetup:'+kind,'selected');
  }
  assert.equal(events.length,0, 'only the server may report meetups');
  QUIZ.forEach((q,i)=>assert.deepEqual(catalog['work:quiz:'+i].choices,q.a));
  MOMENTS.forEach((m,i)=>assert.deepEqual(catalog['work:moment:'+i].choices,m.opts.map(o=>o.label)));
});

test('assignment, explicit choice, skip, completion and collection are distinct, without private fields', () => {
  arrive();
  assert.deepEqual(phases('dream:house'),['selected']);
  assert.deepEqual(phases('starter:meetPlayer'),['assigned']);
  assert.equal(events.filter(e=>String(e.key).startsWith('daily:')).length,3);
  assert.ok(events.every(e=>e.gameDay===1));
  selectFirstMeet(1); skipFirstMeet(); skipFirstMeet(); selectFirstMeet(0);
  assert.deepEqual(phases('starter:meetPlayer'),['assigned','selected','skipped']);
  assert.equal(events.find(e=>e.key==='starter:meetPlayer' && e.phase==='selected')?.choice,1);
  hit('eat'); hit('eat'); claimStarter(); claimStarter();
  assert.deepEqual(phases('starter:eat'),['assigned','finish','claimed']);
  const id=get().daily.ids[0];
  claimMission(id); mark(id); mark(id); claimMission(id); claimMission(id);
  assert.deepEqual(phases('daily:'+id),['assigned','finish','claimed']);
  setGoal(BUYABLE[1]); setGoal(BUYABLE[1]); setGoal(null);
  assert.deepEqual(phases('home:'+BUYABLE[1]),['selected','dropped']);
  assert.ok(!JSON.stringify(events).includes('Unused private name'));
});

test('random errands are assigned, and only completing the delivery or dropping it ends the errand', () => {
  arrive();
  offerErrand(); offerErrand();
  const id=get().errand!, e=ERRANDS[id];
  if (e.district) set({district:e.district});
  enterPlace(e.place); enterPlace(e.place);
  assert.deepEqual(phases('errand:'+id),['assigned','finish']);
  offerErrand(); dropErrand(); dropErrand();
  assert.equal(events.at(-1)?.phase,'dropped');
});

test('a job refusal creates no play, and the actual station task survives a pause without a duplicate assignment', t => {
  let now=Date.parse('2026-12-07T15:00Z');
  t.mock.method(Date,'now',()=>now);
  arrive(); takeJob('tea'); takeJob('tea');
  assert.deepEqual(phases('job:tea'),['selected']);
  set({energy:0}); work(); assert.deepEqual(phases('shift:tea'),[]);
  set({energy:100,hunger:100,sick:null,event:{day:0,id:null}}); work();
  const sh=get().shift!;
  submitShiftTask(sh,null,0.75,'private note'); submitShiftTask(sh,null,1);
  pauseShift(); work(); now+=2_000_000; settleWorkedShift(); settleWorkedShift();
  assert.deepEqual(phases('shift:tea'),['start','paused','resumed','finish']);
  assert.deepEqual(phases('work:mash'),['assigned','finish']);
  assert.equal(events.find(e=>e.key==='work:mash' && e.phase==='finish')?.score,75);
  assert.ok(!JSON.stringify(events).includes('private note'));
});

test('work decisions report the original answer index and numeric result once, including misses and timeouts', () => {
  arrive(); takeJob('flyer'); work();
  const sh={...get().shift!,m:0,q:0};
  set({shift:sh}); const result=rollMoment(1)!; submitShiftTask(sh,null);
  assert.deepEqual(phases('work:moment:0'),['finish']);
  const event=events.find(e=>e.key==='work:moment:0')!;
  assert.equal(event.choice,1); assert.equal(event.score,result.ok?100:0);
  set({shift:null,workProgress:null}); work();
  const q={...get().shift!,m:undefined,q:0,order:[2,0,1]};
  set({shift:q}); submitShiftTask(q,2);
  set({shift:{...q}}); submitShiftTask(get().shift!,null);
  assert.deepEqual(phases('work:quiz:0'),['finish','skipped']);
  const quiz=events.find(e=>e.key==='work:quiz:0')!;
  assert.equal(quiz.choice,2); assert.equal(quiz.score,QUIZ[0].ok===2?100:0);
});

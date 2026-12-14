import test from 'node:test';
import assert from 'node:assert/strict';
import { challengeTime, finishTime, inCadence, metresAt, rinkSeason, strokeBeat } from './gtaOutings';
import { roomPlan } from './venueRooms';
import { spotsOf } from './roomUse';
import { faults } from './roomChecks';
import { insideOfPlace } from './placeInside';
import { whereKey } from './buildings';

test('GTA activities are reachable through their own registered door and floor hotspot',()=>{
  for(const [district,action] of [['dengpic','nathanMeet'],['baoan','squareMeet'],['velodrome','miltonLap'],['motormuseum','exhibitGalt']]){
    const door=insideOfPlace(district,'sp_'+district)!;
    assert.ok(door);
    assert.equal(whereKey(door),'p.'+district+'.sp_'+district+'.0');
    const room=roomPlan(door);
    assert.deepEqual(faults(room),[]);
    assert.equal(room.walls,['baoan','dengpic'].includes(district)?'none':'all');
    assert.ok(spotsOf(room,4).some(s=>s.thing.run===action));
    if(district==='dengpic')assert.ok(spotsOf(room,4).some(s=>s.thing.run==='nathanPhoto'));
    if(district==='motormuseum')assert.equal(spotsOf(room,4).filter(s=>s.thing.run?.startsWith('exhibit')).length,3);
  }
});
test('rink and fountain switch at Toronto midnight at the edge of the season',()=>{
  assert.equal(rinkSeason(new Date('2026-12-01T04:59:59Z')),false);
  assert.equal(rinkSeason(new Date('2026-12-01T05:00:00Z')),true);
  assert.equal(rinkSeason(new Date('2027-04-01T03:59:59Z')),true);
  assert.equal(rinkSeason(new Date('2027-04-01T04:00:00Z')),false);
});
test('lap scores use actual elapsed time and only valid ghost scores can enter via links',()=>{
  assert.equal(inCadence(800),true);assert.equal(inCadence(400),false);
  assert.equal(strokeBeat(745),strokeBeat(845));
  assert.equal(finishTime([]),20000);
  const beats=[800,1600,2400],score=finishTime(beats);
  assert.ok(score<20000 && metresAt(score-1,beats)<250 && metresAt(score,beats)>=250);
  assert.equal(challengeTime(String(score)),score);
  for(const s of ['','-1','Infinity','00000','20001','1e4',null])assert.equal(challengeTime(s),null);
});


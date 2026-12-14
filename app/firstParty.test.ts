import test from 'node:test';
import assert from 'node:assert/strict';
import { awardFounder, occupiedSpots, partyStart, partyEnd, square, publicSpot } from '../server/firstParty.mjs';
import { insideOfPlace } from './placeInside';
import { whereKey } from './buildings';
import { timeLabel } from './partyTime';
const lobby = { at:'p.dengpic.sp_dengpic.0', scene:'street:dengpic', readyState:1 };
test('the real square door matches the event and only the event hour awards a persistent badge', () => {
  assert.equal(whereKey(insideOfPlace('dengpic',square)!),lobby.at);
  assert.equal(publicSpot(lobby), square);
  const u = {};
  assert.equal(awardFounder(u,lobby,partyStart-1),false);
  assert.equal(awardFounder(u,{...lobby,scene:'room'},partyStart),false);
  assert.equal(awardFounder(u,lobby,partyStart),true);
  assert.equal(awardFounder(JSON.parse(JSON.stringify(u)),lobby,partyEnd-1),false);
  assert.equal(awardFounder({},lobby,partyEnd-1),true);
  assert.equal(awardFounder({},lobby,partyEnd),false);
  assert.match(timeLabel(partyStart),/Live now/);
  assert.match(timeLabel(partyEnd),/ended/);
});
test('landmark counts exclude self, duplicates, blocks in both directions, homes and closed tabs', () => {
  const sockets = new Map([['self',[lobby]],['other',[lobby,lobby]],['away',[{...lobby,readyState:3}]],['home',[{...lobby,scene:'room',at:''}]],['a',[lobby]],['b',[lobby]]]);
  const result = occupiedSpots(sockets,{b:{blocked:['self']}},{id:'self',blocked:['a']});
  assert.deepEqual({...result},{[square]:1});
});

import test from 'node:test';
import assert from 'node:assert/strict';
import { canVisitHome, directoryView, setHomeStar } from '../server/home-directory.mjs';
import { termEnd, termOf } from '../server/gov.mjs';

test('open homes are opt-in, searchable, and count one star per visitor', () => {
  const player = {id:'a',name:'Alex', friends:[] as string[], blocked:[] as string[]};
  const host = {id:'b',name:'Bea',room:{home:'bay',furn:[]},homeOpen:false,blocked:[] as string[]};
  const users = {a:player,b:host}, filter = {openOnly:true,q:'BEA'};
  const view = () => directoryView(users,player,filter,() => true);
  assert.equal(view().total,0);
  assert.equal(canVisitHome(player,host),false);
  host.homeOpen = true;
  assert.equal(canVisitHome(player,host),true);
  assert.equal(setHomeStar(player,host,true),true);
  setHomeStar(player,host,true);
  assert.equal(view().rows[0].stars,1);
  assert.equal(view().rows[0].starred,true);
  assert.equal(setHomeStar(host,host,true),false);
  setHomeStar(player,host,false);
  assert.equal(view().rows[0].stars,0);
  host.homeOpen = false;
  assert.equal(canVisitHome(player,host),false);
  player.friends.push(host.id);
  assert.equal(canVisitHome(player,host),true);
  assert.equal(view().total,0);
  host.blocked.push(player.id);
  assert.equal(canVisitHome(player,host),false);
});

test('the Toronto player ballot closes at local midnight across both clock changes', () => {
  for (const monday of ['2027-03-15T04:00:00Z','2027-06-07T04:00:00Z','2027-11-08T05:00:00Z']) {
    const close = Date.parse(monday);
    assert.equal(termEnd(close-1),close);
    assert.equal(termOf(close),termOf(close-1)+1);
  }
});

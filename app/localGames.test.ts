import { test } from 'node:test';
import assert from 'node:assert/strict';
import { MAP_LANDMARKS, OPEN_DOORS, currentDestination } from './budget';
import { LINKS } from './roomLinks';
import { DISTRICT_SCENE } from './placeInside';
import { doorGames, landmarkGames, streetGames } from './localGames';
import { adjacent, measureRound, timingPoint, trailRound } from './localGameRules';
import { cleanSave } from './store';

test('each physical destination and linked airport room has its own playable edition',()=>{
  assert.deepEqual(Object.keys(streetGames).sort(),Object.keys(OPEN_DOORS).sort());
  assert.deepEqual(Object.keys(landmarkGames).sort(),[...MAP_LANDMARKS].sort());
  const doors = new Set([...Object.values(OPEN_DOORS).flat(),...Object.values(DISTRICT_SCENE),...Object.keys(LINKS.airport)]);
  assert.deepEqual(Object.keys(doorGames).sort(),[...doors].sort());
  const all=[...Object.values(streetGames),...Object.values(doorGames),...Object.values(landmarkGames)];
  assert.equal(new Set(all.map(g=>g.title)).size,all.length);
  for(const g of all) {
    assert.equal(new Set(g.pieces).size,g.pieces.length,g.title);
    if(g.clues) assert.equal(new Set(g.clues).size,g.pieces.length,g.title);
    if(['recall','pairs','order','route'].includes(g.kind)) assert.equal(g.pieces.length,4,g.title);
    if(['timing','sum'].includes(g.kind)) assert.equal(g.pieces.length,1,g.title);
  }
});

test('retired campsite links and saved visits lead to Rouge Valley once',()=>{
  assert.equal(currentDestination('xichong'),'maluan');
  assert.equal(currentDestination('meisha'),'meisha');
  assert.deepEqual(cleanSave({district:'xichong',stamps:['d:maluan','d:xichong','p:xichong:sp_xichong']}),{district:'maluan',stamps:['d:maluan','p:maluan:sp_maluan']});
});

test('every trail has a real path through its pickup to the exit, without row wraparound',()=>{
  assert.equal(adjacent(4,5,5),false);
  for(let n=0;n<100;n++){
    const map=trailRound();
    const queue=[[0,false,0]] as [number,boolean,number][], seen=new Set<string>();let solved=false;
    for(const [p,got,moves] of queue){
      if(seen.has(p+':'+got))continue;
      seen.add(p+':'+got);
      if(p===24 && got){assert.equal(moves,map.shortest);solved=true;break;}
      for(const next of map.paths)if(adjacent(p,next,5))queue.push([next,got||next===map.pickup,moves+1]);
    }
    assert.ok(solved);
    const round=measureRound();assert.ok(round.target>0);
    assert.ok(round.order.some((a,i)=>round.order.slice(i+1).some((b,j)=>round.order.slice(i+j+2).includes(round.target-a-b))));
  }
  assert.equal(timingPoint(500,1000),1);assert.equal(timingPoint(1000,1000),0);
});

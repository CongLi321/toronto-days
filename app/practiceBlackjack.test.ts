import { test } from 'node:test';
import assert from 'node:assert/strict';
import { dealRound, handTotal, playCard, type Round } from './practiceBlackjack';

test('a practice hand uses distinct cards and allows aces to count low',()=>{
  const round=dealRound(()=>.5);
  assert.equal(new Set([...round.deck,...round.player,...round.dealer]).size,52);
  assert.equal(handTotal([0,13,8]),21);
  assert.equal(handTotal([0,13,9]),12);
});
test('standing on a tie, drawing to 21 and going bust settle the hand once',()=>{
  const round:Round={deck:[8,1],player:[9,7],dealer:[6,23],result:''};
  assert.equal(playCard(round,'stand').result,'You win!');
  assert.equal(playCard({...round,player:[9,6]},'stand').result,'Same total. A tie.');
  assert.equal(playCard({...round,deck:[2]},'hit').result,'You win!');
  const bust=playCard({...round,deck:[12]},'hit');
  assert.match(bust.result,/Over 21/);
  assert.equal(playCard(bust,'hit'),bust);
  assert.deepEqual(round.player,[9,7]);
});

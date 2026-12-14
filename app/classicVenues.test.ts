import assert from 'node:assert/strict';
import test from 'node:test';
import { insideOfPlace, indoorSpotPlace, otherPlaces } from './placeInside';
import { cleanSave } from './store';
import { footOf, roomPlan } from './venueRooms';
import { spotsOf } from './roomUse';

test('the Port Credit pub opens onto a full-width stocked back bar with counter service and live music', () => {
  assert.ok(otherPlaces('shekou', 'cruise').includes('bar'));
  const venue = insideOfPlace('shekou', 'bar');
  assert.equal(venue?.title, 'The Donegal Arms');
  const plan = roomPlan(venue!);
  const rack = plan.items.find((item) => item.n === 'wine rack')!;
  const [left, back, right, front] = footOf(rack);
  assert.ok(right - left >= plan.w * 0.9 && front < -plan.d / 2 + 1 && back >= -plan.d / 2);
  const caps = rack.parts.filter((part) => part.g === 'cyl' && part.s[1] === 0.045);
  assert.equal(caps.length, 90);
  assert.equal(new Set(caps.map((cap) => Math.floor(cap.p[1]))).size, 3);
  assert.ok(spotsOf(plan).some((s) => s.thing.act === 'drink' && s.thing.label === 'Order at the bar'));
  assert.ok(spotsOf(plan).some((s) => s.thing.label === 'Listen to a song'));
});

test('the Distillery visit is outdoors and returning church visitors keep their album credit', () => {
  assert.equal(indoorSpotPlace('nantou'), null);
  assert.equal(insideOfPlace('nantou', 'guandi'), null);
  const church = 'p:cathedral:sp_cathedral';
  assert.equal(indoorSpotPlace('cathedral'), 'sp_cathedral');
  assert.deepEqual(cleanSave({ stamps: ['p:nantou:guandi', 'p:shekou:bar', church] }).stamps, [church, 'p:shekou:bar']);
});

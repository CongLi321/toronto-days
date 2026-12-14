import test from 'node:test';
import assert from 'node:assert/strict';
import { SPOTS, SPOT_BY_PIN, spotPlace } from './spots';
import { insideOfPlace, indoorSpotPlace } from './placeInside';
import { roomPlan } from './venueRooms';
import { spotsOf } from './roomUse';
import { findRow } from './findPlaces';
import { PLACE_XZ } from './placeXZ';
import { ACTS } from './data';

const venues = [
  ['rebel', 'suspended concentric lighting rig', 1],
  ['ballroom', 'maple bowling lane', 9],
  ['comedy', 'audience chair', 24],
] as const;

for (const [id, feature, count] of venues) {
  test(`${id}: map, directory and room interactions use the same venue`, () => {
    const venue = SPOTS[id],
      place = spotPlace(venue);
    assert.equal(SPOT_BY_PIN[venue.pin], venue);
    assert.ok(PLACE_XZ[id]);
    assert.deepEqual(findRow(place)?.at, [id]);
    assert.equal(indoorSpotPlace(id), place);
    const inside = insideOfPlace(id, place);
    assert.ok(inside);
    const room = roomPlan(inside, 0);
    assert.equal(room.items.filter((item) => item.n === feature).length, count);
    const actions = spotsOf(room).filter((spot) => spot.thing.act);
    assert.deepEqual(new Set(actions.map((spot) => spot.thing.act)), new Set(venue.acts));
    for (const { thing } of actions) {
      const action = ACTS[thing.act!];
      assert.equal(thing.cost, action.cost);
      assert.equal(thing.mins, action.mins);
    }
  });
}

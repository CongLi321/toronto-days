import { test } from 'node:test';
import assert from 'node:assert/strict';
import { dressPlan, openFloor } from './roomDress';
import { faults } from './roomChecks';
import { ROOM_REFS } from './venues';
import { CARS, ROOMS, roomSize } from './data';
import { USED_CARS, carQuote, tradeInOf } from './carShop';

test('each venue gets empty square floor space with the original furniture and people', () => {
  for (const ref of ROOM_REFS) {
    for (const n of [0, 1]) {
      const authored = dressPlan(ref, n), expanded = openFloor(authored);
      assert.equal(expanded.w, expanded.d);
      assert.ok(expanded.w > Math.max(authored.w, authored.d));
      assert.equal(expanded.items.length, authored.items.length);
      assert.equal(expanded.stand.length, authored.stand.length);
      assert.equal(expanded.extras.length, authored.extras.length);
      assert.deepEqual(faults(expanded, { doorLeft: authored.flip }), [], ref.kind + '/' + ref.v);
    }
  }
  const oldSides: Record<string, number> = {bunk:10,qinghu:12,baishizhou:14,shangsha:15,keji:16,bay:19,gongzu:15};
  for (const home of Object.keys(ROOMS)) for (const level of [0, 1, 2]) {
    const room = roomSize(home, level);
    assert.equal(room.w, room.d);
    assert.ok(room.w * room.d >= 1.75 * (oldSides[home] + 2 * level) ** 2, home);
  }
});

test('used inventory checkout uses the listed price and cannot be resold at a profit', () => {
  for (const [id, listing] of Object.entries(USED_CARS)) {
    const used = carQuote(id, null, true)!;
    assert.equal(used.price, listing.price);
    assert.ok(used.total < carQuote(id)!.total);
    assert.ok(used.price >= tradeInOf(id));
  }
  assert.deepEqual(Object.keys(USED_CARS).sort(), Object.keys(CARS).sort());
  assert.equal(carQuote('unknown', null, true), null);
});

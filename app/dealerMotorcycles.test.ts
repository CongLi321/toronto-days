import { test } from 'node:test';
import assert from 'node:assert/strict';
import { MOTORCYCLE_IDS, MOTORCYCLES, motorcycleCredit } from './motorcycles';
import { carNear, carSlotsOf } from './carShopUi';
import { dressPlan, openFloor } from './roomDress';
import { buyFurn, placeFurn, rotateFurn, storeFurn, buyUsedMotorcycle, cleanSave, exportSave, get, importSave, plateEbike, set } from './store';
import { tripOf } from './transit';
import { PLATE_PRICE } from './data';

test('every motorcycle has a separate walk-up display on the expanded floor', () => {
  for (const variant of [0, 1]) {
    const hall = openFloor(dressPlan({kind: 'showroom'}, variant));
    assert.deepEqual([hall.w, hall.d], [42, 42]);
    const slots = carSlotsOf(hall);
    assert.equal(slots.length, 11);
    for (const [i, a] of slots.entries()) for (const b of slots.slice(i + 1)) {
      const dx = Math.max(0, a.f[0] - b.f[2], b.f[0] - a.f[2]);
      const dz = Math.max(0, a.f[1] - b.f[3], b.f[1] - a.f[3]);
      assert.ok(Math.hypot(dx, dz) >= 3, a.id + ' and ' + b.id + ' need a clear aisle');
    }
    for (const id of MOTORCYCLE_IDS) {
      const display = slots.find(slot => slot.id === id)!;
      assert.equal(carNear(hall, display.x, display.z), id);
    }
  }
});

test('motorcycle checkout, trade, plate and save retain the selected ride independently of the car', () => {
  set({created:true, car:'mini', ebike:0, motorcycle:'commuter', money:1000});
  assert.equal(buyUsedMotorcycle('scrambler'), false);
  assert.equal(get().money, 1000);
  set({money:10000});
  assert.ok(buyUsedMotorcycle('scrambler'));
  assert.equal(buyUsedMotorcycle('scrambler'), false);
  assert.equal(get().money, 10000 - MOTORCYCLES.scrambler.price);
  plateEbike();
  assert.equal(get().ebike, 2);
  assert.ok(importSave(exportSave())); assert.equal(get().furn.filter(f=>f.t==='scrambler').length,1);
  assert.ok(tripOf('ebike', 5, 12, get()).ok);
  const cash = get().money;
  const snapshot = exportSave();
  assert.ok(buyUsedMotorcycle('tourer'));
  assert.equal(get().money, cash - MOTORCYCLES.tourer.price + motorcycleCredit('scrambler'));
  assert.equal(get().ebike, 1);
  assert.equal(get().car, 'mini');
  assert.ok(importSave(snapshot));
  assert.equal(get().motorcycle, 'scrambler');
  assert.equal(get().ebike, 2);
  assert.equal(get().money, 10000 - MOTORCYCLES.scrambler.price - PLATE_PRICE);
  assert.ok(importSave(JSON.stringify({created:true, ebike:2})));
  assert.equal(get().motorcycle, 'commuter');
  assert.equal(get().furn.filter(f=>f.t==='commuter').length,1);
  assert.equal(cleanSave({motorcycle:'unknown'}).motorcycle, undefined);
});

test('an owned bike can be displayed, moved, traded and stored without losing the ride or duplicating it', () => {
  set({created:true, mode:'room', ebike:0, motorcycle:'commuter', money:10000, furn:[], owned:{}});
  buyFurn('tourer'); placeFurn('tourer',1,1);
  assert.deepEqual(get().furn,[]); assert.deepEqual(get().owned,{});
  assert.ok(buyUsedMotorcycle('scrambler')); const cash = get().money;
  assert.equal(get().furn.filter(f => f.t === 'scrambler').length,1);
  placeFurn('scrambler',1,2); const id = get().furn[0].id;
  rotateFurn(id); placeFurn('scrambler',-2,1);
  assert.deepEqual(get().furn,[{t:'scrambler',x:-2,z:1,id,r:1}]); assert.equal(get().money,cash);
  assert.ok(importSave(exportSave())); assert.equal(get().furn[0].t,'scrambler');
  assert.ok(buyUsedMotorcycle('tourer')); assert.equal(get().furn[0].t,'tourer');
  storeFurn(id); assert.deepEqual(get().furn,[]); assert.deepEqual(get().owned,{});
  assert.ok(importSave(exportSave())); assert.deepEqual(get().furn,[]);
  assert.ok(tripOf('ebike',1,12,get()).ok);
  set({mode:'room'}); placeFurn('tourer',0,0); assert.equal(get().furn[0].t,'tourer');
});

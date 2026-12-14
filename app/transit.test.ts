// 出行的算术（transit.ts）和真的走一趟（store.travelBy）：各种走法的性格要对——步行最慢、不花钱；地铁高峰最挤；
// 打车最贵；开自己的车最舒服；位置表（placeXZ.ts）和地图对得上。
import test from 'node:test';
import { REMOVED_SPOTS } from './spots';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { CARS, DISTRICTS, PARKING_FEE, STREET_IDS } from './data';
import { PLACE_XZ } from './placeXZ';
import { SPOT_IDS } from './spots';
import { DRIVES, KM_UNKNOWN, NAMES, RIDE_SPEED, WAIT_MS, WAIT_TEXT, WALK_MS, WAYS, defaultWay, isRush, kmBetween, motoGas, normWay, rideMs, tripOf, trips, type Rider } from './transit';
import { get, resetGame, set, travelBy } from './store';

const rich: Rider = { money: 99999, ebike: 2, car: 'lux' }, poor: Rider = { money: 0, ebike: 0, car: null };

test('位置表：每条街、每个地标都在里面（水牛城要过境，不算），和 CityMap.tsx 里的地名位置一致', async () => {
  for (const id of [...STREET_IDS, ...SPOT_IDS.filter((x) => !REMOVED_SPOTS.has(x))]) if (id !== 'hk') assert.ok(PLACE_XZ[id], '位置表里没有 ' + id + '：跑一遍 node tools/gen-place-xz.mjs');
  for (const id of Object.keys(PLACE_XZ)) assert.ok(DISTRICTS[id as keyof typeof DISTRICTS], '位置表里多了一个不存在的地方：' + id);
  const gen = await import('../tools/gen-place-xz.mjs' as string) as { placeTable: (a: string, b: string) => Record<string, [number, number]> };
  const fresh = gen.placeTable(readFileSync(join(import.meta.dirname, 'CityMap.tsx'), 'utf8'), readFileSync(join(import.meta.dirname, 'spots.ts'), 'utf8'));
  assert.deepEqual(PLACE_XZ, fresh, '地图上有地方挪过了：跑一遍 node tools/gen-place-xz.mjs');
});

test('两地多远：同一个地方是 0；帕克代尔到太古广场二三十公里；查不到的地方按一个固定的数算；不认原型链上的名字', () => {
  assert.equal(kmBetween('hqb', 'hqb'), 0);
  const km = kmBetween('village', 'hqb'); assert.ok(km > 15 && km < 35, '帕克代尔到太古广场 ' + km + ' 公里');
  assert.equal(kmBetween('village', 'hqb'), kmBetween('hqb', 'village'));
  assert.ok(kmBetween('village', 'dapeng') > kmBetween('village', 'hqb'), '皮克灵比太古广场远');
  assert.equal(kmBetween('village', 'nowhere'), KM_UNKNOWN); assert.equal(kmBetween('__proto__', 'hqb'), KM_UNKNOWN); assert.equal(kmBetween('constructor', 'toString'), KM_UNKNOWN);
  assert.ok(kmBetween('cbd', 'pingan') >= 1, '挨着的两个地方也算 1 公里');
});

test('早晚高峰：七点到九点半、五点半到八点', () => {
  for (const h of [7, 8, 9.4, 17.5, 18, 19.9]) assert.ok(isRush(h), h + ' 点应该是高峰');
  for (const h of [0, 6.9, 9.5, 12, 17.4, 20, 23]) assert.ok(!isRush(h), h + ' 点不该是高峰');
});

test('the option list (2026-11-27): Walk · Motorcycle · GO Train / GO Train · Uber · Drive, in that order; no bus; an old "bus" id becomes the GO train', () => {
  assert.deepEqual(WAYS, ['walk', 'ebike', 'metro', 'taxi', 'car']);
  assert.deepEqual(WAYS.map((w) => NAMES[w]), [['Walk', '🚶'], ['Motorcycle', '🏍️'], ['GO Train', '🚆'], ['Uber', '🚙'], ['Drive', '🚗']]);
  assert.ok(!(WAYS as string[]).includes('bus')); assert.equal(normWay('bus'), 'metro'); assert.equal(normWay('ebike'), 'ebike'); assert.equal(normWay('hovercraft'), 'walk');
  assert.ok(!trips('village', 'cbd', 12, rich).some((t) => /bus/i.test(t.name + t.note)), 'no trip mentions a bus');
  assert.equal(tripOf('metro', 5, 12, rich).name, 'GO Train'); assert.equal(tripOf('metro', 20, 12, rich).name, 'GO Train'); assert.equal(tripOf('metro', 20, 12, rich).icon, '🚆');
  /* the travel sheet and the HUD read the same names; the sheet's button row writes "Free" under Walk whatever happens */
  const sheet = readFileSync(join(import.meta.dirname, 'TravelSheet.tsx'), 'utf8'), hud = readFileSync(join(import.meta.dirname, 'RideHud.tsx'), 'utf8');
  assert.ok(sheet.includes("x.way === 'walk' ? 'Free'")); assert.ok(!/'bus'|Bus/.test(sheet + hud)); assert.ok(hud.includes('NAMES[ride.way]'));
});

test('every distance can be walked for free at any hour, including Unionville to Pearson', () => {
  assert.equal(kmBetween('gankeng', 'airport'), 28.1);
  for (const km of [0, 1, 25, 25.1, 28.1, 100]) for (const h of [0, 8, 12, 18, 23]) for (const r of [rich, poor, { ...poor, money: -1 }]) {
    const walk = tripOf('walk', km, h, r);
    assert.equal(walk.ok, true); assert.equal(walk.why, ''); assert.equal(walk.fare, 0);
  }
  assert.match(tripOf('walk', 5, 12, poor).note, /^Free/);
});

test('the motorcycle (store id "ebike", kept for saves): faster than the old e-bike, a little slower than a car, a dollar or two of gas, no rush-hour slowdown', () => {
  for (const km of [3, 5, 8, 14, 20, 22]) {
    const m = tripOf('ebike', km, 12, rich), car = tripOf('car', km, 12, rich);
    assert.equal(m.name, 'Motorcycle'); assert.equal(m.icon, '🏍️');
    assert.ok(m.mins < Math.round(km * 2.6), km + ' km: faster than the e-bike was'); assert.ok(m.mins >= car.mins, km + ' km: not faster than a car');
    assert.equal(m.fare, motoGas(km)); assert.ok(m.fare >= 1 && m.fare < PARKING_FEE, 'gas is a fraction of a parking fee');
    assert.ok(m.fare < tripOf('metro', km, 12, rich).fare, 'cheaper than the GO train');
    assert.equal(tripOf('ebike', km, 8, rich).mins, m.mins, 'slips past the rush-hour jams');
  }
  assert.equal(motoGas(5), 1); assert.equal(motoGas(20), 2); assert.equal(tripOf('ebike', 5, 12, rich).mins, 9); assert.equal(tripOf('ebike', 20, 12, rich).mins, 31);
  assert.ok(RIDE_SPEED.ebike > 17 && RIDE_SPEED.ebike < RIDE_SPEED.car, 'on the road it runs between the old e-bike (17) and the car');
  assert.match(tripOf('ebike', 5, 12, { ...rich, ebike: 1 }).note, /M2 licence/); assert.equal(tripOf('ebike', 5, 12, { money: 0, ebike: 2, car: null }).ok, false, 'no money for gas');
});

test('各种走法的性格：步行最慢、不花钱、练体力；地铁便宜；打车最贵；开自己的车最快、心情最好', () => {
  for (const km of [3, 8, 14, 22]) {
    const [walk, ebike, metro, taxi, car] = WAYS.map((w) => tripOf(w, km, 12, rich));
    assert.equal(walk.fare, 0); assert.ok(walk.mins > metro.mins && metro.mins > taxi.mins, km + ' 公里：步行 > 地铁 > 打车');
    assert.ok(car.mins <= taxi.mins, '开自己的车不比打车慢'); assert.ok(walk.fit! > 0 && walk.fx.energy! < 0);
    assert.ok(ebike.fare < metro.fare && metro.fare < taxi.fare, km + ' km: motorcycle gas < GO train < Uber');
    assert.equal(car.fare, PARKING_FEE); assert.equal(ebike.fare, motoGas(km));
    assert.ok(car.fx.fun! > taxi.fx.fun! && taxi.fx.fun! > metro.fx.fun!, '心情：开车 > 打车 > 地铁');
    for (const t of [walk, ebike, metro, taxi, car]) { assert.ok(t.ok && t.mins >= 1 && Number.isInteger(t.mins) && Number.isInteger(t.fare) && t.note.length > 4, t.way); }
  }
  assert.equal(tripOf('car', 10, 12, { ...rich, car: 'lux' }).lux, CARS.lux.mood);
  assert.ok(tripOf('car', 10, 12, { ...rich, car: 'lux' }).fx.fun! > tripOf('car', 10, 12, { ...rich, car: 'mini' }).fx.fun!, '车越好，开着越舒服');
});

test('地铁：高峰最挤（心情、卫生都掉），平时不挤；时间不受堵车影响。打车、公交、开车高峰会慢', () => {
  const calm = tripOf('metro', 12, 12, rich), rush = tripOf('metro', 12, 8, rich);
  assert.equal(rush.crowded, true); assert.ok(!calm.crowded); assert.equal(rush.mins, calm.mins); assert.equal(rush.fare, calm.fare);
  assert.ok(rush.fx.fun! < calm.fx.fun! && rush.fx.hygiene! < 0); assert.match(rush.note, /packed/); assert.doesNotMatch(calm.note, /packed|crowd/);
  for (const w of ['taxi', 'car'] as const) assert.ok(tripOf(w, 12, 8, rich).mins > tripOf(w, 12, 12, rich).mins, w + ' 高峰要更久');
  assert.ok(tripOf('metro', 100, 12, rich).fare <= 14, '地铁票封顶');
});

test('走不了的时候说清楚为什么：没车、没电鸡、钱不够', () => {
  assert.match(tripOf('car', 5, 12, poor).why, /don't have a car/); assert.match(tripOf('ebike', 5, 12, poor).why, /don't have a motorcycle/);
  assert.equal(tripOf('walk', 5, 12, poor).ok, true, '没钱也能走路');
  for (const w of ['metro', 'taxi'] as const) { const t = tripOf(w, 5, 12, poor); assert.equal(t.ok, false); assert.match(t.why, /don't have enough/); }
  assert.equal(tripOf('car', 5, 12, { money: 100, ebike: 0, car: '__proto__' }).ok, false, '不认不存在的车');
  assert.ok(tripOf('taxi', 10, 12, { ...rich, taxiOff: true }).fare < tripOf('taxi', 10, 12, rich).fare, '熟人价八折');
  for (const km of [NaN, -5, Infinity]) { const t = tripOf('metro', km, 12, rich); assert.ok(Number.isFinite(t.mins) && Number.isFinite(t.fare) && t.mins >= 1); }
});

test('默认选哪种：有车开车，有电鸡骑电鸡，不然地铁；连地铁钱都没有就走路。路上那一段多久、上路前等多久', () => {
  assert.equal(defaultWay(trips('village', 'hqb', 12, rich)), 'car');
  assert.equal(defaultWay(trips('village', 'hqb', 12, { money: 500, ebike: 2, car: null })), 'ebike');
  assert.equal(defaultWay(trips('village', 'hqb', 12, { money: 500, ebike: 0, car: null })), 'metro');
  assert.equal(defaultWay(trips('village', 'hqb', 12, poor)), 'walk');
  assert.equal(trips('village', 'hqb', 12, rich).length, WAYS.length);
  /* 路上那一段：同样一段路，走路放得最久；每种走法上路之前等的时间不一样——公交最久，走路不用等 */
  const list = trips('village', 'hqb', 12, rich), ms = Object.fromEntries(list.map((x) => [x.way, rideMs(x.way, x.mins)]));
  /* 2026-11-29: walking plays out by itself and briskly (3 to 7 seconds, nothing to steer); the other ways still take 5 to 15 */
  for (const w of WAYS) { if (w === 'walk') assert.ok(ms[w] >= WALK_MS[0] && ms[w] <= WALK_MS[1], w + ' ' + ms[w]); else assert.ok(ms[w] >= 5000 && ms[w] <= 15000, w + ' ' + ms[w]); assert.ok(RIDE_SPEED[w] > 0); }
  assert.deepEqual(WALK_MS, [3000, 7000]); assert.equal(rideMs('car', NaN), 5000); assert.equal(rideMs('walk', 1e9), 7000); assert.equal(rideMs('walk', NaN), 3000); assert.ok(RIDE_SPEED.walk >= 6, 'a brisk pace');
  assert.ok(WAIT_MS.taxi > WAIT_MS.metro && WAIT_MS.metro > WAIT_MS.car && WAIT_MS.car > WAIT_MS.ebike && WAIT_MS.ebike > WAIT_MS.walk); assert.equal(WAIT_MS.walk, 0);
  assert.equal(new Set(Object.values(WAIT_MS)).size, WAYS.length, '每种走法等的时间都不一样');
  for (const w of WAYS) assert.equal(!!WAIT_TEXT[w], WAIT_MS[w] > 0, '要等的才写等什么');
  assert.deepEqual([...DRIVES].sort(), ['car', 'ebike'], 'you steer on the motorcycle and in your car; on foot you walk there by yourself, and the Uber driver and the train drive themselves');
  assert.ok(RIDE_SPEED.walk < RIDE_SPEED.ebike && RIDE_SPEED.ebike < RIDE_SPEED.taxi && RIDE_SPEED.taxi < RIDE_SPEED.car && RIDE_SPEED.metro > RIDE_SPEED.car);
});

test('真的走一趟：扣车费、过时间、人到了；钱不够、已经在那儿、去水牛城，都走不成，钱和时间不动', () => {
  resetGame(); set({ created: true, mode: 'street', district: 'village', money: 500, ebike: 0, car: null, energy: 80, fun: 50 });
  const t = tripOf('metro', kmBetween('village', 'hqb'), 12, { money: 500, ebike: 0, car: null }), m0 = get().mins;
  assert.equal(travelBy('metro', 'hqb'), true); assert.equal(get().district, 'hqb'); assert.equal(get().mode, 'street');
  /* 头一回到一个地方会有打卡的小奖励，所以车费看账本上那一笔，不看余额 */
  const paid = (head: string) => get().ledger.find((l) => l.note.startsWith(head))?.amt;
  assert.equal(paid(t.name + ' to'), -t.fare); /* a long rail trip (Parkdale → Pacific Mall) is billed as "GO Train to …" */ assert.equal(get().mins - m0, t.mins, '地铁的时间不看高峰');
  /* 已经在这儿 */
  const m1 = get().money, t1 = get().mins; assert.equal(travelBy('metro', 'hqb'), false); assert.equal(get().money, m1); assert.equal(get().mins, t1);
  /* 没车开不了车；钱不够打不了车；去水牛城要过境 */
  assert.equal(travelBy('car', 'cbd'), false); assert.equal(get().district, 'hqb');
  set({ money: 1 }); assert.equal(travelBy('taxi', 'cbd'), false); assert.equal(get().money, 1); assert.equal(get().district, 'hqb');
  set({ money: 500 }); assert.equal(travelBy('metro', 'hk'), false); assert.equal(get().district, 'hqb'); assert.equal(get().money, 500);
  /* 走路：不花钱，精力掉，体力涨 */
  const e0 = get().energy, fit0 = get().skills.fit; assert.equal(travelBy('walk', 'cbd'), true); assert.equal(paid('Walk'), undefined, '走路不记车费'); assert.ok(get().energy < e0); assert.ok(get().skills.fit >= fit0);
  /* 开自己的车：只收停车费 */
  set({ car: 'mini', money: 500 }); assert.equal(travelBy('car', 'tech'), true); assert.equal(paid('Parking'), -PARKING_FEE); assert.equal(get().district, 'tech');
  /* the motorcycle: a little gas, billed as gas */
  set({ car: null, ebike: 2, money: 500 }); const g = tripOf('ebike', kmBetween('tech', 'cbd'), 12, { money: 500, ebike: 2, car: null });
  assert.equal(travelBy('ebike', 'cbd'), true); assert.equal(paid('Gas (motorcycle'), -g.fare); assert.equal(get().district, 'cbd'); assert.match(get().toast, /Motorcycle/);
});

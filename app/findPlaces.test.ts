// 「找地方」的表和算术（findPlaces.ts，规格 spec-find.md 三·1、三·4、三·8，四 FP1 第 6 条）。
// findPlaces.ts 本身是纯的；第一条要核每一行到了真进得去（placeInside.ts、mapGo.ts 的 doorFront），会连带引进 store.ts，在 Node 里照样跑。
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { ABROAD, CARS, DISTRICTS, EBIKE_PRICE, PARKING_FEE, PLACE_DEFS, PLATE_PRICE, STREET_IDS, type DistrictId } from './data';
import { FIND, FIND_GROUPS, FIND_LINES, MAP_MARKS, MARK_DY, MARK_DZ, estimate, findRow, hintOf, markSpot, openHours, pickAt, rowIcon, rowName, rungPlace, whereName, type FindRow } from './findPlaces';
import { MAP_LANDMARKS, isOpenDoor } from './budget';
import { doorFront } from './mapGo';
import { PLACE_XZ } from './placeXZ';
import { DISTRICT_SCENE, indoorSpotPlace, insideOfPlace, otherPlaces } from './placeInside';
import { SPOTS } from './spots';
import { kmBetween, tripOf } from './transit';

const len = (s: string) => Array.from(s).length;
const row = (id: string) => { const r = findRow(id); assert.ok(r, id + ' 不在表里'); return r; };
const NO_RIDE = { money: 2000, ebike: 0, car: null };

test('每一行都到得了、进得去：片区是多伦多的街或地标、有坐标；进去有屋；到了那一片不会先进别的主场所；街上有门（或者就是那栋楼的主场所）', () => {
  for (const r of FIND) {
    assert.ok(PLACE_DEFS[r.place], r.place + ' 不在 PLACE_DEFS');
    assert.ok(r.at.length > 0, r.place + ' 没写在哪');
    assert.equal(new Set(r.at).size, r.at.length, r.place + ' 片区重复');
    for (const d of r.at) {
      const at = `${r.place}@${d}`;
      assert.ok(DISTRICTS[d], at + '：片区不存在'); assert.ok(!ABROAD.includes(d), at + '：要过境的地方不收');
      assert.ok(Object.hasOwn(PLACE_XZ, d), at + '：大地图上没有坐标，坐车的公里数会是估的');
      assert.ok(insideOfPlace(d, r.place), at + '：进去没有屋');
      const main = indoorSpotPlace(d);
      /* 2026-11-28: a district (all but Chinatown) opens into the scene that stands for it; its other open doors are one tap away on the place bar (placeInside.ts otherPlaces), and going there by name opens that door directly */
      const viaBar = !!main && Object.hasOwn(DISTRICT_SCENE, d) && otherPlaces(d, main).includes(r.place);
      assert.ok(main === null || main === r.place || viaBar, `${at}：到了那栋地标楼会先进「${main}」，不是这家`);
      assert.ok(doorFront(d, r.place) || main === r.place, at + '：街上没有门，也不是那栋楼的主场所');
      /* 2026-11-27 "the sixty places": every row is one of the places that can still be entered — an open door of budget.ts, or a kept landmark */
      assert.ok(isOpenDoor(d, r.place) || (MAP_LANDMARKS.includes(d) && main === r.place), at + ': not an open door and not a kept landmark');
    }
  }
});

test('编号、组、去干什么：顺序照表；每组至少一行；每句不长、没有英文字母；电鸡的价钱从 data.ts 取', () => {
  /* 2026-11-27 "the sixty places": the e-bike shop, the bus terminal, the furniture store, the hair salon, the clothing stalls and the pet shop are closed (e-bikes are sold at the Auto Mall, pets are adopted from home); the university joined */
  assert.deepEqual(FIND.map((r) => r.place), ['cars', 'civic', 'bank', 'clinic', 'sanhe', 'school', 'trip_szu', 'checkin', 'port', 'mcd', 'luckin', 'tea', 'bar', 'cinema', 'mahjong', 'ktv', 'gym', 'store', 'sp_baoan', 'sp_velodrome', 'sp_motormuseum', 'sp_casino', 'sp_rebel', 'sp_ballroom', 'sp_comedy', 'fishing']);
  assert.equal(new Set(FIND.map((r) => r.place)).size, FIND.length, '编号不重复');
  assert.deepEqual([...FIND_GROUPS], ['Car · Paperwork · Banking', 'Health · Work · School', 'Travel', 'Daily life']);
  for (const g of FIND_GROUPS) assert.ok(FIND.some((r) => r.g === g), g + ' 一行都没有');
  for (const r of FIND) {
    assert.ok((FIND_GROUPS as readonly string[]).includes(r.g), r.place + ' 的组不认识');
    assert.ok(r.does && len(r.does) <= 120, `${r.place} 的「去干什么」太长（${len(r.does)} 字）：${r.does}`);
    assert.ok(!/[\u3400-\u9fff\u3000-\u303f\uff00-\uffef]/.test(r.does), r.place + ' 的字里有中文或全角标点：' + r.does); assert.ok(!r.does.includes('//'), r.place);
  }
  /* 2026-11-27: the e-bike prices are on the Auto Mall's row now (its card sells and plates e-bikes); no row is in two districts any more */
  const eb = row('cars').does, yuan = (n: number) => '$' + n.toLocaleString('en-US');
  assert.ok(eb.includes(yuan(EBIKE_PRICE)) && eb.includes(yuan(PLATE_PRICE)), eb);
  /* 2026-11-27: the e-bike became a motorcycle (store id 'ebike' kept); its plate comes with the M2 licence */
  assert.equal(eb, `Buy new or used cars, sell or trade in. Motorcycles ${yuan(EBIKE_PRICE)}, M2 licence and plate ${yuan(PLATE_PRICE)}`);
  assert.equal(findRow('ebike'), null); assert.ok(FIND.every((r) => r.at.length === 1));
});

test('主人点名的地方都在：4S 店、电动车行、银行、医院、市政厅、人才市场、机场、钓鱼平台', () => {
  /* 2026-11-27: the e-bike shop has no row of its own, the Auto Mall's row says where e-bikes are sold */
  for (const id of ['cars', 'bank', 'clinic', 'civic', 'sanhe', 'checkin', 'fishing']) assert.ok(findRow(id), id);
  assert.match(row('cars').does, /Motorcycles/); assert.doesNotMatch(row('cars').does, /e-bike/);
  assert.equal(findRow('nope'), null);
});

test('修一类：每一种办事的柜台至少有一行', () => {
  /* 其余几种不列：home 是自己的家（底栏「家」）；metro 地铁站每条街都有；board 招聘栏在外面、没有屋，到不了“进门”（找工作手机「直聘」就行）；
     house 华人地产经纪看房手机「找房」就办；hkport 是水牛城那边的「返回多伦多」。口岸只列东约克一个，过境的卡一样 */
  /* 2026-11-27: the counters behind closed doors are not listed any more — 'ebike' (bought on the Auto Mall card), 'pet' (adopted from the home card), 'shop' (the furniture store) */
  for (const sp of ['ebike', 'shop', 'pet']) assert.ok(!FIND.some((r) => PLACE_DEFS[r.place].special === sp), sp);
  for (const sp of ['cars', 'civic', 'bank', 'school', 'port']) {
    const ids = Object.keys(PLACE_DEFS).filter((id) => PLACE_DEFS[id].special === sp);
    assert.ok(ids.length > 0, sp + ' 这一种在 PLACE_DEFS 里一家都没有');
    assert.ok(FIND.some((r) => ids.includes(r.place)), `special = ${sp} 的（${ids.join('、')}）一行都没有`);
  }
});

test('pickAt：人在其中一片就是那一片；不然挑最近的；人在水牛城按圣劳伦斯算；只在一处的永远是那一处', () => {
  /* 2026-11-27: no row of the table is in two districts any more (the hair salon and the clothing stalls are closed), so the choosing is tried with two hand-made rows of the same shape */
  const hair: FindRow = { place: 'hair', at: ['village', 'dongmen'], g: FIND_GROUPS[3], does: '' }, clothes: FindRow = { place: 'clothes', at: ['cbd', 'dongmen'], g: FIND_GROUPS[3], does: '' };
  assert.equal(pickAt(hair, 'dongmen'), 'dongmen'); assert.equal(pickAt(hair, 'village'), 'village');
  assert.equal(kmBetween('tech', 'village'), 2.7); assert.equal(kmBetween('tech', 'dongmen'), 7.1);
  assert.equal(pickAt(hair, 'tech'), 'village', '2.7 公里比 7.1 近');
  assert.equal(kmBetween('longhua', 'cbd'), 9.9); assert.equal(kmBetween('longhua', 'dongmen'), 10.2);
  assert.equal(pickAt(clothes, 'longhua'), 'cbd', '9.9 比 10.2 近');
  for (const r of [hair, clothes, row('port')]) assert.equal(pickAt(r, 'hk'), 'dongmen', r.place + '：水牛城到哪都是估的 8 公里，按圣劳伦斯算');
  for (const r of FIND.filter((x) => x.at.length === 1)) for (const from of ['tech', 'cbd', 'longhua', 'dapeng', 'hk', 'bankhall'] as DistrictId[]) assert.equal(pickAt(r, from), r.at[0], `${r.place} 从 ${from}`);
});

test('estimate：同一片、水牛城、默认那一档（地铁 / 开车 / 骑电鸡 / 走路）', () => {
  assert.equal(estimate('cbd', 'cbd', 12, NO_RIDE), FIND_LINES.here);
  assert.equal(estimate('hk', 'cbd', 12, NO_RIDE), FIND_LINES.hk);
  assert.equal(estimate('hk', 'dongmen', 12, NO_RIDE), 'You\'re in Buffalo: cross the border and you\'re at St. Lawrence, no ride needed');
  const km = kmBetween('tech', 'cbd'), m = tripOf('metro', km, 12, NO_RIDE);
  assert.equal(km, 3.7);
  assert.equal(estimate('tech', 'cbd', 12, NO_RIDE), `🚆 GO Train about ${m.mins} min · $${m.fare} · 3.7 km`);
  const car = Object.keys(CARS)[0], withCar = { money: 2000, ebike: 0, car }, c = tripOf('car', km, 12, withCar);
  assert.equal(estimate('tech', 'cbd', 12, withCar), `🚗 Drive about ${c.mins} min · $${PARKING_FEE} · 3.7 km`, '有车的人和单子一样默认开车');
  const e = tripOf('ebike', km, 12, { money: 2000, ebike: 2, car: null });
  assert.equal(estimate('tech', 'cbd', 12, { money: 2000, ebike: 2, car: null }), `🏍️ Motorcycle about ${e.mins} min · $${e.fare} · 3.7 km`); assert.equal(e.fare, 1, 'a dollar of gas');
  const broke = { money: 0, ebike: 0, car: null }, w = tripOf('walk', kmBetween('hqb', 'cbd'), 12, broke);
  assert.equal(kmBetween('hqb', 'cbd'), 14.6);
  assert.equal(estimate('hqb', 'cbd', 12, broke), `🚶 Walk about ${w.mins} min · Free · 14.6 km`, '身上没钱：走得过去就是走路');
  assert.equal(estimate('dapeng', 'tech', 12, broke), '🚶 Walk about 439 min · Free · 32.5 km');
});

test('在哪、开门时间：地标写它的区、有开门时间的跟一句；街写片区名', () => {
  /* 2026-11-27: the bank moved to Mississauga, the hospital (Sunnybrook) to Midtown */
  assert.equal(whereName('bankhall'), 'Mississauga'); assert.equal(whereName('hospital'), 'Midtown');
  assert.equal(whereName('cbd'), 'Financial District'); assert.equal(whereName('village'), 'Parkdale');
  const h = SPOTS.bankhall.hours;
  assert.equal(openHours('bankhall'), `Open ${h[0]}:00–${h[1]}:00`); assert.equal(openHours('bankhall'), 'Open 9:00–17:00');
  assert.equal(openHours('hospital'), '', '医院全天开'); assert.equal(openHours('cbd'), '', '街没有开门时间');
});

test('梯子：指标、车两档去 4S 店，别的还在手机里办；提示只在够了的时候、生病的时候出', () => {
  assert.equal(rungPlace({ kind: 'car' }), 'cars');
  for (const kind of ['home', 'loan', 'plot'] as const) assert.equal(rungPlace({ kind }), null, kind);
  assert.equal(rungPlace(null), null);
  const none = { sick: null, rung: null };
  for (const r of FIND) assert.equal(hintOf(r.place, none), '', r.place + ' 平常没有提示');
  assert.equal(hintOf('cars', { sick: null, rung: { kind: 'car', ready: true } }), FIND_LINES.ladder, '车款足够');
  assert.equal(hintOf('cars', { sick: null, rung: { kind: 'car', ready: false } }), '', '车款不足');
  for (const r of FIND.filter((x) => x.place !== 'cars')) assert.equal(hintOf(r.place, { sick: null, rung: { kind: 'car', ready: true } }), '', r.place);
  assert.equal(hintOf('cars', { sick: null, rung: { kind: 'home', ready: true } }), '', '房那一档够了不指 4S 店');
  assert.equal(hintOf('clinic', { sick: 'stomach', rung: null }), FIND_LINES.sick);
  for (const r of FIND.filter((x) => x.place !== 'clinic')) assert.equal(hintOf(r.place, { sick: 'stomach', rung: null }), '', r.place);
});

test('地图店牌：挂在有黄色地名牌的街上，在地名牌下面一点；牌子上的字', () => {
  const src = readFileSync(join(import.meta.dirname, 'CityMap.tsx'), 'utf8');
  /* 2026-11-27, the enter budget: no shop shortcuts hang on the map any more (they were 'cars' and 'ebike') — the only markers are the districts and the landmarks. The rule for a mark and where it would hang are still checked */
  assert.deepEqual([...MAP_MARKS], ['cars', 'mcd', 'luckin', 'tea', 'bar', 'cinema', 'mahjong', 'ktv', 'store']);
  for (const id of MAP_MARKS) {
    const r = row(id), d = r.at[0];
    assert.ok((STREET_IDS as string[]).includes(d) && !SPOTS[d], id + '：要挂在街上（地标有自己的白牌子）');
    assert.match(src, new RegExp(`pin\\(-?\\d+, -?\\d+, '[^']+', true, '${d}'`), `CityMap.tsx 里 ${d} 没有黄色地名牌`);
  }
  assert.equal(`${rowIcon(row('cars'))} ${rowName(row('cars'))} ›`, '🚗 Auto Mall ›');
  assert.equal(MARK_DZ, 56); assert.equal(MARK_DY, 4); /* 在画面上量过定下来的两个数，见 findPlaces.ts 那一句 */
  assert.deepEqual(markSpot({ x: 10, y: 22, z: 30 }), [10, 18, 86]);
  assert.ok(markSpot({ x: 0, y: 4, z: 0 })[1] >= 6, '地名牌很低的时候店牌也不贴地');
});

test('界面上的几句固定的话：逐句比原话，每句不长', () => {
  assert.deepEqual(FIND_LINES, { here: 'Right in this district, a short walk away', hk: 'You\'re in Buffalo: cross back to Toronto first, then ride over', hkGate: 'You\'re in Buffalo: cross the border and you\'re at St. Lawrence, no ride needed', go: 'Go', walkIn: 'Enter', ladder: '🎯 Next step on the ladder', sick: '🤒 Sick right now' });
  for (const [k, v] of Object.entries(FIND_LINES)) { assert.ok(len(v) <= 80, k); assert.ok(!v.includes('//'), k); }
});

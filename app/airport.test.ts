// 机场走得通（规格 indoors 3.2、3.4、N2）：数据和门牌、屋和屋怎么连、办登机牌 → 过安检 → 登机 → 落地的每一步、大地图上点航站楼以后“到了就进门”。
// 真的走一遍用的是真的存档（store.ts），和 store.test.ts 一样从一个新角色开始；画面上的那一下点击（Landmarks.tsx）只核源码里接没接上。
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { AIRPORT_RUNS, FLOW_TEXT, PASS_MINS, SECURITY_MINS, afterBoard, dropPass, flowStep, hasPass, minsOf, passKept, registerAirport, type AirportRun, type Where } from './airportFlow';
import { STAMPS } from './album';
import { doorsOf } from './buildings';
import { ACTS, PLACE_DEFS } from './data';
import type { Inside } from './households';
import { enterInside, insideNow, leaveInside } from './inside';
import { LAYOUTS, RAW_STREETS } from './layouts';
import { ARRIVE_MS, DOOR_STEP, arriveInto, arriveSnap, doorFront, dropArrive, enterInto, goFromMap, pendingNow, routeOf, type ArriveSnap, type Pending } from './mapGo';
import { insideOfPlace } from './placeInside';
import { LINKS, linkedPlaces } from './roomLinks';
import { createCharacter, get, go, resetGame, set } from './store';
import { closeTrip, tripTo } from './trip';
import { PLACE_ROOM, roomOfPlace, roomOfSign } from './venues';

const ref = (r: { kind: string; v?: string } | null) => (r ? r.kind + (r.v ? '/' + r.v : '') : '');
const realRandom = Math.random;
/** 一个新角色（白手起家），所有章都盖过了（免得盖章的奖励钱搅乱账），站在机场这条街上，还没进任何屋 */
function atAirport() {
  resetGame(); Math.random = () => 0.9; createCharacter({ name: '测试', look: 0, traits: [], dream: 'house', start: 'baishizhou' }); Math.random = realRandom;
  leaveInside(); dropPass(); dropArrive(); closeTrip();
  set({ mode: 'street', district: 'airport', panel: null, stamps: Object.keys(STAMPS), money: 2000, energy: 80 });
}
/** 指廊那栋背景楼（街上第 6 栋）：没有场所，只有一个样子 */
/* 2026-11-27: scenery buildings cannot be entered from the street any more; this hand-made room keeps checking that the airport flow goes by the place, not by what the room looks like */
const bgRoom = (v: string): Inside => ({ kind: 'hall', v, id: 's:airport:5:8', title: '指廊', sub: 'Pearson Airport', from: 'street' });

test('数据：到达大厅、安检口、登机口有卡、有屋子', () => {
  for (const id of ['arrivals', 'security', 'gate']) { assert.ok(PLACE_DEFS[id], id + ' 没有卡'); assert.equal(ref(roomOfPlace(id)), 'hall/' + id); }
  assert.equal(PLACE_DEFS.security.note, 'People seeing you off can only come this far.'); assert.deepEqual(PLACE_DEFS.gate.acts, ['planes']);
  assert.equal(ref(PLACE_ROOM.checkin), 'hall/airport', '出发大厅还是出发大厅那间');
});

test('门牌：机场四个场所各是这条街的第几栋，各不相同（各有各的店员）', () => {
  const ids = ['checkin', 'arrivals', 'security', 'gate'].map((p) => insideOfPlace('airport', p)?.id);
  assert.deepEqual(ids, ['p:airport:checkin:1:8', 'p:airport:arrivals:10:11', 'p:airport:security:8:11', 'p:airport:gate:9:11']); /* 2026-11-27: Arrivals lost its street door (only Departures is a door on this street), so it queues up behind the 8 buildings like Security and the Gate: 8, 9, 10 of 11 */
  assert.equal(new Set(ids.map((id) => id!.split(':')[3])).size, 4);
});

test('屋和屋：连着的都是有屋子的场所；登机口不在任何一排按钮里，只能靠过安检进去', () => {
  for (const [here, list] of Object.entries(LINKS.airport)) for (const p of [here, ...list]) { assert.ok(PLACE_DEFS[p], p); assert.ok(roomOfPlace(p), p + ' 没有屋子'); }
  assert.ok(!LINKS.airport.security.includes('gate'), '安检口那一排里不能有登机口');
  assert.ok(Object.values(LINKS.airport).every((l) => !l.includes('gate')));
  assert.deepEqual(linkedPlaces('airport', 'checkin'), ['security', 'arrivals']);
  for (const p of ['security', 'gate', 'arrivals']) assert.deepEqual(linkedPlaces('airport', p), ['checkin'], p + ' 只能走回出发大厅');
});

test('招牌：指廊 / 登机口的规则、酒店、货运站，老的“到达大厅”照旧是火车站那间，“小火车站”是于人村的小火车站', () => {
  assert.equal(ref(roomOfSign('Concourse · Boarding Gate', 10)), 'hall/gate');
  assert.equal(ref(roomOfSign('Airport Hotel', 46)), 'hotel'); assert.equal(ref(roomOfSign('Airport Freight · Logistics', 16)), 'depot/warehouse');
  assert.equal(ref(roomOfSign('Arrivals Hall', 14)), 'hall/station'); assert.equal(ref(roomOfSign('Mini Train Station', 12)), 'hall/minitrain');
});

test('机场这条街还是 8 栋楼，一栋不少地都有名字', () => {
  const L = LAYOUTS.airport(); assert.equal(L.blds.length, 8); assert.ok(L.blds.every((b) => !!b.sign));
  /* 2026-11-27: only Departures is a door now; the Arrivals building is scenery on the street (the hall is reached from indoors and by landing). The untrimmed street still has it */
  assert.equal(L.blds[1].place, 'checkin'); assert.equal(L.blds[4].place, undefined); assert.deepEqual(L.blds.filter((b) => b.place).map((b) => b.place), ['checkin']);
  assert.equal(RAW_STREETS.airport().blds[4].place, 'arrivals'); assert.equal(L.blds[4].sign, RAW_STREETS.airport().blds[4].sign);
});

test('街上没有一扇门不过安检就进得了登机口：指廊那栋背景楼进去先是安检口', () => {
  const L = LAYOUTS.airport(), refs = L.blds.map((b) => ref(b.place ? roomOfPlace(b.place) : roomOfSign(b.sign, b.h)));
  assert.ok(!refs.includes('hall/gate'), '街上有门直接进登机口的样子：' + refs.join(' '));
  assert.equal(L.blds[5].sign, 'Concourse · Security'); assert.equal(refs[5], 'hall/security');
});

test('flowStep：没牌过不了安检，有牌能过、直接进登机口；只有登机口这个场所能登机；不在机场什么都不做', () => {
  const desk: Where = { street: true, district: 'airport', place: 'checkin', kind: 'hall', v: 'airport' };
  const sec: Where = { ...desk, place: 'security', v: 'security' }, gate: Where = { ...desk, place: 'gate', v: 'gate' };
  assert.deepEqual(flowStep(false, 'pass', desk), { ok: true, pass: true, say: 'Boarding pass in hand: Toronto → home. You pay for the ticket at boarding. Head through security first.', into: null, fly: false });
  assert.deepEqual(flowStep(true, 'pass', desk), flowStep(false, 'pass', desk), '再办一次还是那一张');
  assert.deepEqual(flowStep(false, 'security', sec), { ok: false, pass: false, say: 'Get your boarding pass at the check-in counter first (it\'s free; you pay for the ticket at boarding).', into: null, fly: false });
  assert.deepEqual(flowStep(true, 'security', sec), { ok: true, pass: true, say: 'Bag through the scanner, you through the gate. Beep. You\'re clear.', into: 'gate', fly: false });
  assert.deepEqual(flowStep(true, 'security', { street: true, district: 'airport', kind: 'hall', v: 'security' }).into, 'gate', '长着安检口样子的背景楼也能过（指廊那栋改好以后就是它）');
  assert.deepEqual(flowStep(true, 'board', gate), { ok: true, pass: true, say: '', into: null, fly: true });
  assert.deepEqual(flowStep(false, 'board', gate), { ok: false, pass: false, say: FLOW_TEXT.noPass, into: null, fly: false });
  assert.deepEqual(flowStep(true, 'board', { street: true, district: 'airport', kind: 'hall', v: 'gate' }), { ok: false, pass: true, say: 'You can only watch the planes from here. To board, get a boarding pass in the departures hall and go through security.', into: null, fly: false }, '长着登机口样子、却不是登机口这个场所：只能看');
  for (const w of [{ ...desk, district: 'village' }, { ...gate, street: false }]) for (const a of ['pass', 'security', 'board'] as const) assert.deepEqual(flowStep(true, a, w), { ok: false, pass: true, say: '', into: null, fly: false }, a);
  assert.deepEqual(afterBoard(true), { pass: false, into: 'arrivals' }, '登机以后牌没了，人在到达大厅'); assert.deepEqual(afterBoard(false), { pass: true, into: null }, '没飞成：牌还在，人留在登机口');
  for (const t of Object.values(FLOW_TEXT)) assert.ok(t.length >= 20 && t.length <= 130, t); /* 英文比中文长：40 个汉字约合 130 个字母 */
});

test('分钟数：读点了的那个点（Spot.thing.mins）或者家具那一行（Thing.mins），认不出来用默认的', () => {
  assert.equal(minsOf({ i: 0, thing: { n: 'check-in kiosk', mins: 2 } }, PASS_MINS), 2); assert.equal(minsOf({ n: 'check-in counter', mins: 10 }, 99), 10);
  for (const x of [undefined, null, 3, 'x', {}, { mins: -1 }, { mins: NaN }, { mins: 500 }, { thing: null }, { thing: { mins: '5' } }]) assert.equal(minsOf(x, 7), 7, JSON.stringify(x));
  assert.deepEqual([PASS_MINS, SECURITY_MINS], [10, 5]);
});

test('登机牌离开机场这条街就作废：屋里屋外都还算，去大地图、回出租屋、换条街都不算', () => {
  assert.equal(passKept('street', 'airport'), true);
  for (const [m, d] of [['map', 'airport'], ['room', 'airport'], ['street', 'village'], ['street', 'hk']]) assert.equal(passKept(m, d), false, m + ' ' + d);
});

test('真的走一遍：没牌过不了安检 → 办牌（不收钱）→ 过安检进登机口 → 钱不够、太累都留在登机口 → 登机落地在到达大厅，牌没了', () => {
  atAirport(); const runs: Record<string, AirportRun> = {}; registerAirport((name, fn) => { runs[name] = fn; });
  assert.deepEqual(Object.keys(runs).sort(), ['board', 'pass', 'security']); assert.equal(runs.board, AIRPORT_RUNS.board);
  assert.ok(enterInto('airport', 'checkin')); assert.equal(insideNow()?.id, 'p:airport:checkin:1:8'); assert.equal(get().panel, 'checkin');
  let m = get().mins;
  assert.equal(runs.security(), false); assert.equal(get().toast, FLOW_TEXT.noPass); assert.equal(get().mins, m); assert.equal(insideNow()?.place, 'checkin');
  assert.equal(runs.pass({ i: 2, thing: { n: 'check-in kiosk', mins: 2 } }), true); assert.equal(get().mins, m + 2); assert.equal(get().money, 2000, '登机牌不收钱'); assert.equal(get().toast, FLOW_TEXT.pass); assert.ok(hasPass());
  assert.ok(enterInto('airport', 'security', false)); m = get().mins;
  assert.equal(runs.security({ i: 0, thing: { n: 'metal detector', mins: 5 } }), true); assert.equal(get().mins, m + 5); assert.equal(get().toast, FLOW_TEXT.through);
  assert.equal(insideNow()?.id, 'p:airport:gate:9:11'); assert.equal(get().panel, 'gate', '登机口的卡开着，人在登机口里'); assert.ok(hasPass());
  set({ money: 100 }); m = get().mins;
  assert.equal(runs.board(), false); assert.equal(get().toast, 'Not enough money'); assert.equal(get().mins, m); assert.equal(insideNow()?.place, 'gate'); assert.ok(hasPass(), '没飞成，牌还在');
  set({ money: 2000, energy: 5 });
  assert.equal(runs.board(), false); assert.equal(get().toast, 'Too tired. Rest first'); assert.equal(insideNow()?.place, 'gate'); assert.ok(hasPass());
  set({ energy: 80 }); m = get().mins; const n = get().ledger.length;
  assert.equal(runs.board(), true); assert.equal(get().mins, m + ACTS.flyhome.mins); assert.equal(ACTS.flyhome.mins, 720);
  assert.ok(get().ledger.slice(n).some((l) => l.amt === -600 && l.note === ACTS.flyhome.name), '机票就是现成的飞回老家，$600');
  assert.equal(insideNow()?.id, 'p:airport:arrivals:10:11'); assert.equal(get().panel, 'arrivals'); assert.equal(hasPass(), false, '登机以后牌没了');
  assert.ok(enterInto('airport', 'security', false)); assert.equal(runs.security(), false); assert.equal(get().toast, FLOW_TEXT.noPass, '要再飞得重新办牌');
});

test('背景楼：长着安检口样子的能过安检进登机口；长着登机口样子的只能看，不能登机', () => {
  atAirport(); enterInside(bgRoom('security'));
  assert.equal(AIRPORT_RUNS.security(), false); assert.equal(insideNow()?.id, 's:airport:5:8');
  assert.equal(AIRPORT_RUNS.pass(), true); assert.equal(AIRPORT_RUNS.security(), true); assert.equal(insideNow()?.id, 'p:airport:gate:9:11'); assert.equal(get().panel, 'gate');
  enterInside(bgRoom('gate')); set({ panel: null }); const m = get().mins, money = get().money;
  assert.equal(AIRPORT_RUNS.board(), false); assert.equal(get().toast, FLOW_TEXT.lookOnly); assert.equal(get().mins, m); assert.equal(get().money, money); assert.ok(hasPass());
  set({ district: 'village' }); const t = get().toast; assert.equal(AIRPORT_RUNS.pass(), false); assert.equal(get().toast, t, '不在机场：不说话、不动时间');
});

test('怎么去：人就在那条街、人在水牛城、要去水牛城，直接去；别的弹“怎么去”', () => {
  assert.equal(routeOf('airport', 'airport'), 'go'); assert.equal(routeOf('airport', 'village'), 'trip');
  assert.equal(routeOf('airport', 'hk'), 'go'); assert.equal(routeOf('hk', 'village'), 'go');
});

test('到了就进门：单子开着、在路上就等；到了、空着手就进；改了主意、到了别处、开了别的卡、在忙、留太久都作废', () => {
  const p: Pending = { district: 'airport', place: 'checkin', t: 1000 };
  const s: ArriveSnap = { mode: 'street', district: 'airport', panel: null, busy: false, inside: false, tripOpen: false, riding: false, now: 5000 };
  assert.equal(arriveInto(p, s), 'enter');
  assert.equal(arriveInto(p, { ...s, mode: 'map', tripOpen: true }), 'wait'); assert.equal(arriveInto(p, { ...s, mode: 'map', riding: true }), 'wait');
  const drops: Partial<ArriveSnap>[] = [{ mode: 'map' }, { mode: 'room' }, { district: 'village' }, { panel: 'store' }, { busy: true }, { inside: true }, { now: 1000 + ARRIVE_MS + 1 }, { now: NaN }, { riding: true, now: 1000 + ARRIVE_MS + 1 }];
  for (const d of drops) assert.equal(arriveInto(p, { ...s, ...d }), 'drop', JSON.stringify(d));
  assert.equal(arriveInto(p, { ...s, now: 1000 + ARRIVE_MS }), 'enter', '刚好十五分钟还算');
});

test('点航站楼：在别处弹“怎么去”、盖地图章；关了单子就作废；到了就进出发大厅，出门站在出发大厅门口', () => {
  atAirport(); set({ mode: 'map', district: 'village', stamps: [] });
  assert.equal(goFromMap('airport', 'Pearson Airport', 'checkin'), 'trip'); assert.equal(tripTo(), 'airport'); assert.equal(get().mode, 'map');
  assert.ok(get().stamps.includes('m:Pearson Airport'), '和点地名牌一样盖地图章'); assert.ok(STAMPS['m:Pearson Airport']);
  assert.deepEqual({ ...pendingNow()!, t: 0 }, { district: 'airport', place: 'checkin', t: 0 });
  assert.equal(arriveInto(pendingNow()!, arriveSnap()), 'wait');
  closeTrip(); assert.equal(arriveInto(pendingNow()!, arriveSnap()), 'drop', '关了单子没出发：不去了');
  goFromMap('airport', 'Pearson Airport', 'checkin'); closeTrip(); go('street', 'airport'); /* 路上走完：TravelSheet 先关单子、上路，到了由 travelBy 换到那条街 */
  const p = pendingNow()!; assert.equal(arriveInto(p, arriveSnap()), 'enter');
  assert.ok(enterInto(p.district, p.place)); assert.equal(insideNow()?.id, 'p:airport:checkin:1:8'); assert.equal(get().panel, 'checkin');
  const door = doorsOf('airport').find((d) => d.place === 'checkin')!, f = doorFront('airport', 'checkin')!, L = LAYOUTS.airport();
  assert.deepEqual(f, [door.x, door.z + DOOR_STEP * door.face]); assert.ok(f[0] >= L.bounds[0] && f[0] <= L.bounds[1] && f[1] >= L.bounds[2] && f[1] <= L.bounds[3], '门前一步在街上走得到的地方');
  assert.equal(doorFront('airport', 'gate'), null, '登机口在街上没有门'); assert.equal(doorFront('airport', 'arrivals'), null, '2026-11-27: Arrivals has no street door any more either');
});

test('点航站楼：人就在机场（在大地图上）直接到街上、进出发大厅；人在水牛城第一下只提醒过境、不记小条；不给场所就只到街上', () => {
  atAirport(); set({ mode: 'map' });
  assert.equal(goFromMap('airport', 'Pearson Airport', 'checkin'), 'go'); assert.equal(get().mode, 'street'); assert.equal(tripTo(), null); assert.equal(arriveInto(pendingNow()!, arriveSnap()), 'enter');
  set({ mode: 'street', district: 'hk', money: 2000 }); assert.equal(goFromMap('airport', 'Pearson Airport', 'checkin'), 'stay'); assert.equal(pendingNow(), null); assert.equal(get().district, 'hk');
  set({ mode: 'map', district: 'airport' }); goFromMap('airport', 'Pearson Airport'); assert.equal(pendingNow(), null); assert.equal(get().mode, 'street');
});

test('大地图上的航站楼模型接上了点击：拖动超过 6 像素不算点，点了去机场、到了进出发大厅', () => {
  const src = readFileSync(join(import.meta.dirname, 'Landmarks.tsx'), 'utf8');
  assert.ok(src.includes("import { goFromMap } from './mapGo';"));
  assert.match(src, /<Place from=\{\[-?\d+, -?\d+\]\} at=\{\[-?\d+, -?\d+\]\}><group onClick=\{\(e\) => \{ if \(e\.delta > 6\) return; e\.stopPropagation\(\); goFromMap\('airport', 'Pearson Airport', 'checkin'\); \}\}><Airport \/><\/group><\/Place>/, '航站楼包在 Place（搬到真实位置）里面的一层点击里');
});

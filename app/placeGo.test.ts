// 去「找地方」里的一家店（placeGo.ts，规格 spec-find.md 三·2、三·6，四 FP1 第 7 条），对着真的存档（store.ts）走。
// 每个用例从一个住雪柏单间（北约克）的新角色开始，站在自由村街上、$2000，所有章都盖过（免得盖章的奖励钱搅乱账），骰子固定（街头小事不来）。
// “怎么去”到站照 TravelSheet.tsx 的做法：先关单子，再 afterTrip('into', travelBy(走法, 去哪))。
// “到了就进门”的钩子（mapGo.ts 的 useArriveInto）在 Node 里不跑，用它的两步代替：arriveInto(小条, 快照) 说 'enter'，再 enterInto(片区, 场所)。
import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import { STAMPS } from './album';
import { BORDER_FEE, type DistrictId } from './data';
import { homeInside } from './households';
import { enterInside, insideNow, leaveInside } from './inside';
import { arriveInto, arriveSnap, dropArrive, enterInto, goFromMap, pendingNow } from './mapGo';
import { afterTrip, goInto, settle, whereNow } from './moveDo';
import { busyLine, plotDistrict, standsIn } from './moveRule';
import { FIND, FIND_GROUPS, pickAt, type FindRow } from './findPlaces';
import { getNet, setNet, type Visit } from './net';
import { insideOfPlace } from './placeInside';
import { placeLine, goPlace } from './placeGo';
import { PLACE_XZ } from './placeXZ';
import { todOf } from './realClock';
import { MAP_K } from './spread';
import * as S from './store';
import { kmBetween, tripOf } from './transit';
import { closeTrip, tripTo, tripWhy } from './trip';

const realRandom = Math.random;
after(() => { Math.random = realRandom; });
/** 一个新角色：住雪柏单间，站在自由村街上，$2000，不累不饿，没工作。上一条用例留下的小条、单子、屋、串门、W1 记着的事都清掉 */
function fresh(p: Partial<S.State> = {}) {
  Math.random = () => 0.9;
  S.resetGame(); S.createCharacter({ name: '测试', look: 0, traits: [], dream: 'house', start: 'qinghu' }, true);
  leaveInside(); closeTrip(); setNet({ visit: null }); afterTrip(null, false); dropArrive();
  S.set({ home: 'qinghu', mode: 'street', district: 'tech', panel: null, stamps: Object.keys(STAMPS), money: 2000, bank: 0, energy: 80, hunger: 80, sick: null, event: { day: S.dayOf(S.get().mins), id: null }, shift: null, ride: null, mini: null, ebike: 0, car: null, job: null, permit: true });
  settle(); S.set(p);
}
const FRIEND: Visit = { id: 'f1', name: '阿强', look: 0, furn: [], home: 'baishizhou' };
const office = insideOfPlace('tech', 'office')!;
/** 正在科技大厦上班，开工的地方记下了 */
function atDesk() { fresh({ job: 'dev', shift: { q: 0, order: [0, 1, 2] } }); enterInside(office); settle(); }
const metroFare = (from: DistrictId, to: DistrictId) => tripOf('metro', kmBetween(from, to), todOf(S.get().mins) / 60, { money: S.get().money, ebike: 0, car: null }).fare;
/** 坐地铁到站（TravelSheet 的做法） */
const arrive = (d: DistrictId) => { closeTrip(); afterTrip('into', S.travelBy('metro', d)); };
/** “到了就进门”的钩子那两步 */
function hookEnters() { const p = pendingNow(); assert.ok(p, '到站的时候小条还在'); assert.equal(arriveInto(p, arriveSnap()), 'enter'); assert.ok(enterInto(p.district, p.place)); }
/** 拦下那句话去掉末尾的秒数（现实的钟，两次取之间可能跨过一秒） */
const noSecs = (t: string) => t.replace(/\d+ seconds until your shift ends\.$/, '');

test('1 在自由村街上去 4S 店：弹“怎么去”、单子上写到了进哪一家，钱和人都没动；到站以后由小条进店开卡，只扣一次地铁钱', () => {
  fresh(); const m0 = S.get().money, cost = metroFare('tech', 'cbd');
  assert.equal(goPlace('cars'), 'trip');
  assert.equal(tripTo(), 'cbd'); assert.equal(tripWhy(), 'into');
  assert.deepEqual({ ...pendingNow()!, t: 0 }, { district: 'cbd', place: 'cars', t: 0 });
  assert.equal(placeLine('cbd', 'into'), '🚪 Walk right into "Auto Mall" on arrival');
  assert.equal(S.get().money, m0); assert.equal(S.get().mode, 'street'); assert.equal(S.get().district, 'tech');
  arrive('cbd');
  assert.equal(S.get().district, 'cbd'); assert.equal(insideNow(), null, 'W1 的 afterTrip 自己什么也不进');
  hookEnters();
  assert.equal(insideNow()?.place, 'cars'); assert.equal(insideNow()?.id, insideOfPlace('cbd', 'cars')!.id); assert.equal(S.get().panel, 'cars');
  assert.equal(S.get().money, m0 - cost, '只扣了一次地铁钱');
});

test('2 开了单子又关掉（没出发）：小条作废，不替人进门', () => {
  fresh(); assert.equal(goPlace('cars'), 'trip'); closeTrip();
  assert.equal(arriveInto(pendingNow()!, arriveSnap()), 'drop');
});

test('3 人就站在 CBD 街上：直接进店、开卡，不开单子、不花钱、不过时间；再点是“本来就在”；在市政厅里点，直接换到 4S 店', () => {
  fresh({ district: 'cbd' }); const m0 = S.get().money, t0 = S.get().mins;
  assert.equal(goPlace('cars'), 'go');
  assert.equal(tripTo(), null); assert.equal(insideNow()?.place, 'cars'); assert.equal(S.get().panel, 'cars');
  assert.equal(S.get().money, m0); assert.equal(S.get().mins, t0);
  assert.equal(goPlace('cars'), 'here'); assert.equal(insideNow()?.place, 'cars');
  S.set({ panel: null }); assert.equal(goPlace('cars'), 'here'); assert.equal(S.get().panel, 'cars', '在店里卡关了：再点就把卡打开');
  fresh({ district: 'cbd' }); assert.ok(enterInto('cbd', 'civic')); assert.equal(insideNow()?.place, 'civic');
  assert.equal(goPlace('cars'), 'go'); assert.equal(insideNow()?.place, 'cars'); assert.equal(S.get().panel, 'cars'); assert.equal(tripTo(), null);
});

test('4 人在那一片、但在大地图上 / 在自己屋里（住士巴丹拿）/ 在串门：上那条街，记小条，下一拍进门', () => {
  fresh({ mode: 'map', district: 'cbd' }); const m0 = S.get().money;
  assert.equal(goPlace('cars'), 'go');
  assert.equal(S.get().mode, 'street'); assert.equal(S.get().district, 'cbd'); assert.equal(tripTo(), null); assert.equal(S.get().money, m0);
  assert.deepEqual({ ...pendingNow()!, t: 0 }, { district: 'cbd', place: 'cars', t: 0 });
  hookEnters(); assert.equal(insideNow()?.place, 'cars');
  fresh({ home: 'shangsha', mode: 'room' }); settle(); assert.equal(S.get().district, 'cbd', '住士巴丹拿在家：人算在 CBD');
  assert.equal(goPlace('cars'), 'go'); assert.equal(S.get().mode, 'street'); assert.equal(S.get().district, 'cbd'); assert.equal(tripTo(), null);
  assert.equal(arriveInto(pendingNow()!, arriveSnap()), 'enter');
  fresh({ mode: 'room', district: 'cbd' }); setNet({ visit: FRIEND });
  assert.equal(goPlace('cars'), 'go'); assert.equal(getNet().visit, null, '串门先告辞'); assert.equal(S.get().mode, 'street'); assert.equal(S.get().district, 'cbd');
  assert.equal(arriveInto(pendingNow()!, arriveSnap()), 'enter');
});

test('5 上班中：说 W1 那一句，人不动、单子不开、小条不记、手机不收', () => {
  atDesk(); S.set({ panel: 'phone' });
  assert.equal(goPlace('cars'), 'no');
  assert.equal(noSecs(S.get().toast), noSecs(busyLine(whereNow())));
  assert.equal(noSecs(S.get().toast), '💼 You\'re on shift and can\'t leave Liberty St Tech Offices until it ends. ');
  assert.equal(tripTo(), null); assert.equal(pendingNow(), null);
  assert.equal(S.get().panel, 'phone'); assert.equal(insideNow()?.id, office.id); assert.ok(S.get().shift, '这一班还在');
});

test('6 在水牛城：第一下只提醒过境，小条撕掉；十秒内第二下过境到圣劳伦斯、收过境费，接着弹去 CBD 的单子', () => {
  fresh({ mode: 'street', district: 'hk' }); const m0 = S.get().money;
  assert.equal(goPlace('cars'), 'stay');
  assert.equal(pendingNow(), null); assert.equal(S.get().district, 'hk'); assert.equal(tripTo(), null); assert.equal(S.get().money, m0);
  assert.ok(S.get().toast.startsWith('You\'re in Buffalo'), S.get().toast);
  assert.equal(goPlace('cars'), 'trip');
  assert.equal(S.get().district, 'dongmen'); assert.equal(S.get().money, m0 - BORDER_FEE); assert.equal(tripTo(), 'cbd');
  assert.deepEqual({ ...pendingNow()!, t: 0 }, { district: 'cbd', place: 'cars', t: 0 });
});

test('7 开着手机点“去”：单子开出来以后手机收起（开着卡的时候小条不替人做主）', () => {
  fresh({ panel: 'phone' });
  assert.equal(goPlace('cars'), 'trip'); assert.equal(S.get().panel, null); assert.equal(tripTo(), 'cbd');
});

test('8 从一栋没有场所的楼里出发：先出楼（不然到站那一拍小条看见人还在旧楼里会作废）', () => {
  fresh(); enterInside(homeInside(0)); assert.ok(insideNow());
  assert.equal(goPlace('cars'), 'trip'); assert.equal(insideNow(), null);
  arrive('cbd'); hookEnters(); assert.equal(insideNow()?.place, 'cars');
});

test('9 上一张没走成的单子记着“到了进那栋楼”：点“去”先忘掉，到站不会误进那栋楼', () => {
  fresh(); const x = PLACE_XZ.cbd[0] * MAP_K, z = PLACE_XZ.cbd[1] * MAP_K;
  assert.equal(plotDistrict(x, z), 'cbd');
  goInto(x, z, homeInside(0)); assert.equal(tripTo(), 'cbd'); assert.equal(tripWhy(), 'into'); closeTrip();
  assert.equal(goPlace('cars'), 'trip');
  arrive('cbd'); assert.equal(insideNow(), null, 'W1 记着的那栋楼没有被进');
  hookEnters(); assert.equal(insideNow()?.place, 'cars');
});

test('10 几处都有的店（理发店）：站在圣劳伦斯就进圣劳伦斯那家；在自由村去老街区那家', () => {
  /* The sixty places (budget.ts): the hair salon is closed and no row of FIND has two districts any more, so goPlace can't reach this case through the real table.
     The choice itself (pickAt, the same call goPlace makes with where the player stands) is kept with a made-up row for a shop that really has open doors
     on three streets (the eatery: Parkdale, Chinatown, Little India), and walking into the chosen one is checked with the door itself. */
  assert.ok(FIND.every((r) => r.at.length === 1), 'no row of FIND has several districts now');
  const EAT: FindRow = { place: 'eat', at: ['village', 'zhongying', 'shuibei'], g: FIND_GROUPS[3], does: '' };
  fresh({ district: 'shuibei' });
  assert.equal(pickAt(EAT, standsIn(whereNow())), 'shuibei', 'standing in Little India: the one in Little India');
  assert.ok(enterInto('shuibei', 'eat')); assert.ok(insideNow()?.id.startsWith('p:shuibei:eat:'), insideNow()?.id); assert.equal(S.get().panel, 'eat');
  fresh();
  assert.equal(pickAt(EAT, standsIn(whereNow())), 'zhongying', 'from Liberty Village the nearest of the three is Chinatown');
});

test('11 地标楼里的主场所（多村银行）：从北约克坐车去东约克的营业厅，到了在银行里、卡开着', () => {
  fresh({ district: 'longhua' });
  assert.equal(goPlace('bank'), 'trip'); assert.equal(tripTo(), 'bankhall'); assert.equal(placeLine('bankhall', 'into'), '🚪 Walk right into "Bay Street Bank" on arrival');
  arrive('bankhall'); hookEnters();
  assert.equal(insideNow()?.id, 'p:bankhall:bank:0:1'); assert.equal(S.get().panel, 'bank');
});

test('12 认不出的编号什么都不动；单子上那一行只在小条去的就是这一片、又不是上班回家的时候写', () => {
  fresh(); const before = JSON.stringify({ m: S.get().mode, d: S.get().district, money: S.get().money, mins: S.get().mins, panel: S.get().panel });
  assert.equal(goPlace('nope'), 'stay');
  assert.equal(JSON.stringify({ m: S.get().mode, d: S.get().district, money: S.get().money, mins: S.get().mins, panel: S.get().panel }), before);
  assert.equal(tripTo(), null); assert.equal(pendingNow(), null); assert.equal(placeLine('cbd', 'into'), '');
  goPlace('cars');
  assert.equal(placeLine('cbd', 'into'), '🚪 Walk right into "Auto Mall" on arrival'); assert.equal(placeLine('cbd', null), '🚪 Walk right into "Auto Mall" on arrival');
  assert.equal(placeLine('cbd', 'work'), ''); assert.equal(placeLine('cbd', 'home'), '');
  assert.equal(placeLine('tech', 'into'), ''); assert.equal(placeLine(null, 'into'), '');
  dropArrive(); assert.equal(placeLine('cbd', 'into'), '');
});

test('13 大地图上点航站楼那一趟，单子上也写到了进哪一家', () => {
  fresh({ mode: 'map' });
  assert.equal(goFromMap('airport', 'Pearson Airport', 'checkin'), 'trip');
  assert.equal(placeLine('airport', tripWhy()), '🚪 Walk right into "Departures" on arrival'); assert.equal(placeLine('airport', null), '🚪 Walk right into "Departures" on arrival');
});

test('14 在水牛城、要去的就在圣劳伦斯（联合车站；圣劳伦斯那家理发店）：第一下只提醒，第二下过境以后直接走进去，不开单子', () => {
  fresh({ mode: 'street', district: 'hk' }); const m0 = S.get().money;
  assert.equal(goPlace('port'), 'stay'); assert.equal(S.get().district, 'hk'); assert.equal(pendingNow(), null);
  assert.equal(goPlace('port'), 'go');
  assert.equal(S.get().district, 'dongmen'); assert.equal(S.get().mode, 'street'); assert.equal(S.get().money, m0 - BORDER_FEE);
  assert.equal(tripTo(), null); assert.equal(pendingNow(), null);
  assert.equal(insideNow()?.place, 'port'); assert.equal(S.get().panel, 'port');
  /* The hair salon (Parkdale and St. Lawrence) is closed (the sixty places) and no FIND row has two districts: the rule it showed — from Buffalo the player counts as
     standing at St. Lawrence, so the St. Lawrence one is picked, not Parkdale — is kept on pickAt with a made-up two-district row */
  fresh({ mode: 'street', district: 'hk' });
  assert.equal(standsIn(whereNow()), 'hk');
  assert.equal(pickAt({ place: 'port', at: ['village', 'dongmen'], g: FIND_GROUPS[2], does: '' }, standsIn(whereNow())), 'dongmen', '圣劳伦斯那一家，不是老街区');
});

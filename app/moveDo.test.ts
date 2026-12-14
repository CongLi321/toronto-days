// 「人在哪就是在哪」的接线（moveDo.ts，规格 spec-move.md 四 W1 第 10 条），对着真的存档（store.ts）走：
// 每个用例从一个住雪柏单间（北约克）的新角色开始，所有章都盖过了（免得盖章的奖励钱搅乱账）。“怎么去”的单子到站这一步照 TravelSheet.tsx 的做法：
// 先关单子，再 afterTrip(为什么去, travelBy(走法, 去哪))。
import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import { STAMPS } from './album';
import { mapWalkNow, arriveMapWalk, dropMapWalk, cancelMapWalk } from './walkMap';
import { goWork } from './commute';
import { BORDER_FEE } from './data';
import { homeInside } from './households';
import { enterInside, insideNow, leaveInside } from './inside';
import { LINES, busyLine, plotDistrict } from './moveRule';
import { afterTrip, goInto, goStreet, homeHere, outOfHome, settle, stayPut, tapHome, tapMap, tapStreet, tapWork, whereNow } from './moveDo';
import { getNet, setNet, type Visit } from './net';
import { insideOfPlace } from './placeInside';
import { todOf } from './realClock';
import * as S from './store';
import { kmBetween, tripOf } from './transit';
import { closeTrip, openTrip, tripTo, tripWhy } from './trip';

const realRandom = Math.random;
after(() => { Math.random = realRandom; });
/** 一个新角色：住雪柏单间，站在自由村街上，$2000，不累不饿，没工作。骰子固定（街头小事、关键时刻都不随机） */
function fresh(p: Partial<S.State> = {}) {
  Math.random = () => 0.9;
  S.resetGame(); S.createCharacter({ name: '测试', look: 0, traits: [], dream: 'house', start: 'qinghu' }, true);
  dropMapWalk(); leaveInside(); closeTrip(); setNet({ visit: null }); afterTrip(null, false);
  S.set({ home: 'qinghu', mode: 'street', district: 'tech', panel: null, stamps: Object.keys(STAMPS), money: 2000, bank: 0, energy: 80, hunger: 80, sick: null, event: { day: S.dayOf(S.get().mins), id: null }, shift: null, ride: null, mini: null, ebike: 0, car: null, job: null, permit: true });
  settle(); S.set(p);
}
const FRIEND: Visit = { id: 'f1', name: '阿强', look: 0, furn: [], home: 'baishizhou' };
const office = insideOfPlace('tech', 'office')!;
const fare = (way: 'metro' | 'taxi', from: string, to: string) => tripOf(way, kmBetween(from, to), todOf(S.get().mins) / 60, { money: S.get().money, ebike: 0, car: null }).fare;
/** 正在科技大厦上班，开工的地方记下了 */
function atDesk() { fresh({ job: 'dev', shift: { q: 0, order: [0, 1, 2] } }); enterInside(office); settle(); }

test('在自由村点“家”：弹回家的单子（钱、人都没动）；到站直接在雪柏单间里，只扣一次地铁钱，提示以“到家了。”结尾', () => {
  fresh(); const m0 = S.get().money;
  assert.equal(tapHome(), false); assert.equal(tripTo(), 'longhua'); assert.equal(tripWhy(), 'home');
  assert.equal(S.get().money, m0); assert.equal(S.get().mode, 'street'); assert.equal(S.get().district, 'tech');
  const cost = fare('metro', 'tech', 'longhua');
  closeTrip(); afterTrip('home', S.travelBy('metro', 'longhua'));
  assert.equal(S.get().mode, 'room'); assert.equal(S.get().district, 'longhua'); assert.equal(S.get().money, m0 - cost);
  assert.ok(S.get().toast.startsWith('🚆 GO Train'), S.get().toast); assert.ok(S.get().toast.endsWith(LINES.home), S.get().toast);
});

test('Home opens travel even on the home block; only the player already in their home skips it', () => {
  for (const setup of [() => S.set({ mode: 'street', district: 'longhua' }), () => S.set({ mode: 'map', district: 'longhua' }), () => { S.set({ mode: 'street', district: 'longhua' }); enterInside(insideOfPlace('longhua', 'factory')!); }]) {
    fresh(); setup(); const m0 = S.get().money, t0 = S.get().mins;
    assert.equal(tapHome(), false); assert.equal(tripTo(),'longhua'); assert.equal(tripWhy(),'home');
    assert.equal(S.get().money,m0); assert.equal(S.get().mins,t0);
    closeTrip(); afterTrip('home', S.travelBy('taxi','longhua',true));
    assert.equal(S.get().mode,'room'); assert.equal(insideNow(),null); assert.ok(S.get().money<m0);
  }
  fresh({ mode: 'room', district: 'longhua' }); const t0 = S.get().mins;
  assert.equal(tapHome(), true, '已经在屋里：什么都不做'); assert.equal(S.get().mins, t0);
});

test('顶上“困了 · 回屋睡觉”从自由村点：坐车到家以后接着睡', () => {
  fresh({ energy: 30 }); const t0 = S.get().mins;
  assert.equal(tapHome('sleep'), false); assert.equal(S.get().energy, 30, '还没到家，不睡');
  closeTrip(); afterTrip('home', S.travelBy('metro', 'longhua'));
  assert.equal(S.get().mode, 'room'); assert.ok(S.get().energy > 40, '睡过了：' + S.get().energy); assert.ok(S.get().mins > t0 + 60); assert.ok(/\bSlept\b/.test(S.get().toast), S.get().toast);
  fresh({ energy: 30 }); tapHome('sleep'); closeTrip(); afterTrip('home', false); afterTrip('home', S.travelBy('metro', 'longhua'));
  assert.equal(S.get().energy < 40, true, '上一趟没走成，记着的“到家就睡”已经清掉');
});

test('水牛城：第一下只提醒；十秒内第二下过境到圣劳伦斯、收过境费，接着弹回家的单子', () => {
  fresh({ mode: 'street', district: 'hk' }); const m0 = S.get().money;
  assert.equal(tapHome(), false); assert.equal(S.get().district, 'hk'); assert.equal(S.get().money, m0); assert.equal(tripTo(), null);
  assert.equal(tapHome(), false); assert.equal(S.get().district, 'dongmen'); assert.equal(S.get().mode, 'street'); assert.equal(S.get().money, m0 - BORDER_FEE);
  assert.equal(tripTo(), 'longhua'); assert.equal(tripWhy(), 'home');
});

test('上班中：家、地图、街上、出门、地图上的地名和楼、任何“怎么去”都拦下，说那一句，人不动；再点去上班说“已经在上班了”', () => {
  atDesk(); const say = busyLine(whereNow());
  assert.match(say, /^💼 You're on shift and can't leave Liberty St Tech Offices until it ends\. 1[56] seconds until your shift ends\.$/);
  assert.equal(tapHome(), false); assert.equal(S.get().toast, say); assert.equal(S.get().mode, 'street'); assert.equal(insideNow()?.id, office.id);
  for (const f of [tapMap, tapStreet, outOfHome, () => goStreet('cbd'), () => goInto(972, -27, homeInside(310, true))]) { S.set({ toast: '' }); f(); assert.equal(S.get().toast, say); assert.equal(S.get().mode, 'street'); assert.equal(insideNow()?.id, office.id); }
  S.set({ toast: '' }); assert.equal(stayPut(), true); assert.equal(S.get().toast, say);
  openTrip('cbd'); assert.equal(tripTo(), null, '多伦多通、邻居、站牌的“怎么去”都开不出来');
  tapWork(); assert.ok(S.get().toast.startsWith('💼 You\'re already at work. 1'), S.get().toast); assert.ok(S.get().shift);
  fresh(); assert.equal(stayPut(), false, '不上班的时候走得开');
});

test('兜底：上班中人离开了公司，这一班当场作废——不发钱、不过时间、不算班数，说一句', () => {
  atDesk(); const m0 = S.get().money, t0 = S.get().mins, n0 = S.get().jobShifts;
  leaveInside(); settle();
  assert.equal(S.get().shift, null); assert.equal(S.get().money, m0); assert.equal(S.get().mins, t0); assert.equal(S.get().jobShifts, n0); assert.equal(S.get().toast, LINES.left);
  settle(); assert.equal(S.get().toast, LINES.left, '再看一次也不会再说一遍、再扣什么');
  fresh({ job: 'flyer', shift: { q: 0, order: [0, 1, 2] }, district: 'village' }); settle(); S.set({ toast: '' });
  settle(); assert.ok(S.get().shift, '街上的活：人还在这条街上，班照上'); assert.equal(S.get().toast, '');
  S.set({ district: 'cbd' }); settle(); assert.equal(S.get().shift, null, '换了一条街就作废'); assert.equal(S.get().toast, LINES.left);
});

const hasQuit = typeof (S as unknown as Record<string, unknown>).quitShift === 'function';
test('兜底作废会清掉“关键时刻”记的倍数，下一班不会白白乘上', { skip: hasQuit ? false : '总装前置 P1（store.ts 的 quitShift）还没加' }, () => {
  fresh({ job: 'dev', shift: { q: 0, order: [0, 1, 2], m: 0 } }); enterInside(office); settle();
  assert.ok(S.rollMoment(0), '关键时刻选了第一个办法'); leaveInside(); settle(); assert.equal(S.get().shift, null);
  S.set({ shift: { q: 0, order: [0, 1, 2] } }); S.finishShift(null);
  assert.ok(!/^[✅❌]/.test(S.get().toast), '下一班的提示前面不该带着上一班关键时刻的结果：' + S.get().toast);
});

test('太累了点去上班：出发前就说，不开单子、不开工', () => {
  fresh({ job: 'dev', energy: 10, mode: 'street', district: 'longhua' });
  tapWork(); assert.equal(S.get().toast, 'Too tired. Go back to your room and sleep first'); assert.equal(tripTo(), null); assert.equal(S.get().shift, null); assert.equal(S.get().district, 'longhua');
  fresh({ job: 'dev', mode: 'street', district: 'longhua' });
  tapWork(); assert.equal(mapWalkNow()?.to, 'tech'); assert.equal(S.get().shift, null);
  cancelMapWalk(); assert.equal(S.get().district, 'longhua'); assert.equal(S.get().shift, null);
  tapWork(); arriveMapWalk(); assert.equal(S.get().district, 'tech'); assert.ok(S.get().shift);
});

test('满城跑的活（快递员）：在家点去上班，先站到家那一片的街上再开工；在别人店里也先出门；太累就不挪人', () => {
  fresh({ job: 'courier' }); S.set({ mode: 'room', district: 'tech' });
  tapWork(); assert.equal(S.get().mode, 'street'); assert.equal(S.get().district, 'longhua'); assert.ok(S.get().shift);
  fresh({ job: 'courier', district: 'cbd' }); enterInside(insideOfPlace('cbd', 'finance')!);
  tapWork(); assert.equal(insideNow(), null); assert.equal(S.get().mode, 'street'); assert.equal(S.get().district, 'cbd'); assert.ok(S.get().shift);
  fresh({ job: 'courier', energy: 10, mode: 'room', district: 'longhua' });
  goWork(); assert.equal(S.get().mode, 'room', '上不了班：人留在屋里'); assert.equal(S.get().shift, null); assert.equal(S.get().toast, 'Too tired. Go back to your room and sleep first');
  fresh({ job: 'courier', mode: 'street', district: 'hk' }); tapWork(); assert.equal(S.get().toast, LINES.hkRoam); assert.equal(S.get().district, 'hk'); assert.equal(S.get().shift, null);
});

test('地图上点远处的楼：先坐车，到站直接在那间屋里、出门回那条街；人就在那一片时直接进去', () => {
  const room = homeInside(310, true), d = plotDistrict(972, -27);
  fresh({ mode: 'map', district: 'tech' });
  goInto(972, -27, room); assert.equal(tripTo(), d); assert.equal(tripWhy(), 'into'); assert.equal(insideNow(), null);
  closeTrip(); afterTrip('into', S.travelBy('metro', d));
  assert.equal(insideNow()?.id, 'h:310'); assert.equal(insideNow()?.from, 'street'); assert.equal(S.get().mode, 'street'); assert.equal(S.get().district, d);
  fresh({ mode: 'map', district: d });
  goInto(972, -27, room); assert.equal(tripTo(), null); assert.equal(insideNow()?.id, 'h:310'); assert.equal(insideNow()?.from, 'map', '和以前一样');
  fresh({ mode: 'map', district: 'tech' }); goInto(972, -27, room); closeTrip(); afterTrip('into', false); afterTrip('into', S.travelBy('metro', d));
  assert.equal(insideNow(), null, '上一趟没走成：记着的那间屋已经清掉，不会误进');
});

test('地址：自己屋里而 district 不是家那一片就补成家那一片；串门、水牛城不动；看两次结果一样', () => {
  fresh(); S.set({ mode: 'room', district: 'tech' }); settle(); assert.equal(S.get().district, 'longhua'); settle(); assert.equal(S.get().district, 'longhua');
  fresh(); S.set({ mode: 'room', district: 'cbd' }); setNet({ visit: FRIEND }); settle(); assert.equal(S.get().district, 'cbd', '串门不挪人');
  fresh(); S.set({ mode: 'street', district: 'hk' }); settle(); assert.equal(S.get().district, 'hk');
  fresh(); S.set({ mode: 'map', district: 'tech' }); settle(); assert.equal(S.get().district, 'tech', '大地图是看，不是地方');
});

test('a player without fare money can walk home from Pickering to Liberty Village', () => {
  fresh({ home: 'keji', mode: 'street', district: 'dapeng', money: 1 });
  const before = S.get().mins;
  assert.equal(tapHome(), false); assert.equal(tripTo(), 'tech'); assert.equal(tripWhy(), 'home');
  assert.equal(S.get().district, 'dapeng'); assert.equal(S.get().mins, before);
  closeTrip(); afterTrip('home', S.travelBy('walk', 'tech'));
  assert.equal(S.get().mode, 'room'); assert.equal(S.get().district, 'tech'); assert.equal(S.get().money, 1);
  assert.equal(S.get().mins, before + 439);
  fresh({ mode: 'street', district: 'cbd', money: 1 }); assert.equal(tapHome(), false, '走得回去（10 公里）就照常弹单子，自己选走路'); assert.equal(tripTo(), 'longhua');
});

test('出门、上街、地图、串门：在家点“街上”和“✓ 出门”都是家那一片的街；串门的时候点地图、点家先告辞', () => {
  fresh(); S.set({ mode: 'room', district: 'tech' }); tapStreet(); assert.equal(S.get().mode, 'street'); assert.equal(S.get().district, 'longhua', '不是上一条街（自由村）');
  fresh({ mode: 'room', district: 'longhua' }); outOfHome(); assert.equal(S.get().mode, 'street'); assert.equal(S.get().district, 'longhua', '不再一律是老街区');
  fresh({ mode: 'street', district: 'longhua' }); assert.equal(homeHere(), true); S.set({ mode: 'map' }); assert.equal(homeHere(), true); S.set({ mode: 'street', district: 'village' }); assert.equal(homeHere(), false);
  fresh({ mode: 'room', district: 'cbd' }); setNet({ visit: FRIEND }); tapMap(); assert.equal(getNet().visit, null); assert.equal(S.get().mode, 'map'); assert.equal(S.get().district, 'cbd');
  fresh({ mode: 'room', district: 'longhua' }); setNet({ visit: FRIEND }); assert.equal(tapHome(), false); assert.equal(tripWhy(), 'home'); closeTrip(); assert.equal(getNet().visit, FRIEND); assert.equal(S.get().mode, 'room');
  fresh({ mode: 'map', district: 'tech' }); goStreet('tech'); assert.equal(S.get().mode, 'street'); assert.equal(tripTo(), null);
  fresh({ mode: 'map', district: 'tech' }); goStreet('cbd'); assert.equal(S.get().mode, 'map'); assert.equal(tripTo(), 'cbd'); assert.equal(tripWhy(), null);
  fresh({ mode: 'map', district: 'tech' }); goStreet('hk'); assert.equal(S.get().toast, LINES.abroad); assert.equal(S.get().district, 'tech');
});

test('employment never blocks exploration before clock-in or during a saved break',()=>{
  fresh({job:'dev'});
  assert.equal(stayPut(),false);
  tapMap(); assert.equal(S.get().mode,'map');
  tapHome(); assert.equal(tripWhy(),'home'); closeTrip();
  S.set({mode:'street'}); S.work(8); S.submitShiftTask(S.get().shift!,null);
  assert.equal(stayPut(),true);
  S.pauseShift(); assert.equal(stayPut(),false);
  tapMap(); assert.equal(S.get().mode,'map');
  tapHome(); assert.equal(tripWhy(),'home'); closeTrip();
  assert.equal(S.get().paycheques.length,0);
});

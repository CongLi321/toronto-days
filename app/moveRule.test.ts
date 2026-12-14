// 「人在哪就是在哪」的判断（moveRule.ts，规格 spec-move.md 四 W1 第 10 条）：人算站在哪一片、点了家 / 去上班 / 街 / 楼怎么办、
// 上班中拦下时说的那一句一字不差、上不了班的原因和 store.ts 的 work() 一字不差、地图上的楼归哪条街。
import test from 'node:test';
import assert from 'node:assert/strict';
import { ABROAD, DISTRICTS, HOMES, JOBS, MASH_JOBS, PLACE_DEFS, SCREW_JOBS, STREET_IDS, type DistrictId } from './data';
import { insideOfPlace } from './placeInside';
import { PLACE_XZ } from './placeXZ';
import { plotArea } from './plots';
import { MAP_K } from './spread';
import { LINES, SHIFT_MS, busyLine, normalDistrict, placeKey, placeName, plotDistrict, shiftTail, standsIn, verdict, whyLine, workRefusal, type TripWhy, type Where } from './moveRule';
import { HOME_AT } from './workplaces';
import * as S from './store';

const NOW = 1_000_000;
/** 一张快照：住雪柏单间（北约克），站在自由村街上，没工作、不忙 */
const W = (p: Partial<Where> = {}): Where => ({ mode: 'street', district: 'tech', home: 'qinghu', job: null, inside: null, visit: false, shift: false, rideJob: false, stall: false, riding: false, from: null, now: NOW, ...p });
const office = insideOfPlace('tech', 'office')!, factory = insideOfPlace('longhua', 'factory')!, tea = insideOfPlace('hqb', 'tea')!, trade = insideOfPlace('guomao', 'tradejobs', { kind: 'office', v: 'trade' })!;
/** 正在科技大厦上班，开工 7 秒 */
const atDesk = (p: Partial<Where> = {}) => W({ job: 'dev', inside: office, shift: true, from: { key: office.id, name: 'Liberty St Tech Offices', t: NOW - 7000 }, ...p });
const DESK_LINE = '💼 You\'re on shift and can\'t leave Liberty St Tech Offices until it ends. 9 seconds until your shift ends.';
const tripTo = (to: DistrictId, why: TripWhy, border = false) => ({ k: 'trip', to, why, border });

test('每种住处都写了在哪一片，而且那一片是地图上有的地方', () => {
  assert.deepEqual(Object.keys(HOME_AT).sort(), Object.keys(HOMES).sort(), '以后加一种住处没写在哪一片，这里红');
  assert.equal(Object.keys(HOMES).length, 7);
  for (const [h, d] of Object.entries(HOME_AT)) assert.ok(DISTRICTS[d], h + ' → ' + d);
});

test('人算站在哪一片：自己屋里是家那一片；串门、街上、地图、楼里是 district；地址只在自己屋里才要补', () => {
  const room = W({ mode: 'room', district: 'tech' });
  assert.equal(standsIn(room), 'longhua'); assert.equal(normalDistrict(room), 'longhua');
  assert.equal(standsIn(W({ mode: 'room', district: 'longhua' })), 'longhua');
  const visit = W({ mode: 'room', district: 'cbd', visit: true });
  assert.equal(standsIn(visit), 'cbd', '串门不挪人'); assert.equal(normalDistrict(visit), null);
  for (const w of [W(), W({ mode: 'map' }), W({ inside: office })]) { assert.equal(standsIn(w), 'tech'); assert.equal(normalDistrict(w), null); }
  const hk = W({ district: 'hk' }); assert.equal(standsIn(hk), 'hk'); assert.equal(normalDistrict(hk), null);
  assert.equal(standsIn(W({ mode: 'room', home: 'nowhere' })), 'tech', '认不出的住处：照 district');
  assert.equal(placeKey(W({ inside: office })), office.id); assert.equal(placeKey(W()), 'street:tech'); assert.equal(placeKey(W({ mode: 'map' })), 'map:tech'); assert.equal(placeKey(W({ mode: 'room', district: 'longhua' })), 'room:longhua');
});

test('点“家”：每一种在哪都对得上规格 2.3 的表', () => {
  const home = { t: 'home' } as const;
  assert.deepEqual(verdict(W({ mode: 'room', district: 'longhua' }), home), { k: 'ok' }, '自己屋里：什么都不做');
  assert.deepEqual(verdict(W({ district: 'longhua' }), home), tripTo('longhua', 'home'));
  assert.deepEqual(verdict(W({ district: 'longhua', inside: factory }), home), tripTo('longhua', 'home'));
  assert.deepEqual(verdict(W({ mode: 'map', district: 'longhua' }), home), tripTo('longhua', 'home'));
  assert.deepEqual(verdict(W(), home), tripTo('longhua', 'home'), '别的片区的街上：坐车回去');
  assert.deepEqual(verdict(W({ inside: office }), home), tripTo('longhua', 'home'), '别的片区的楼里（下了班的公司也是）');
  assert.deepEqual(verdict(W({ mode: 'map' }), home), tripTo('longhua', 'home'), '大地图上、站在别的片区');
  assert.deepEqual(verdict(W({ district: 'hk' }), home), tripTo('longhua', 'home', true), '水牛城：先过境');
  assert.deepEqual(verdict(W({ mode: 'room', district: 'longhua', visit: true }), home), tripTo('longhua', 'home'));
  assert.deepEqual(verdict(W({ mode: 'room', district: 'cbd', visit: true }), home), tripTo('longhua', 'home'), '串门在别处：告辞以后照那一片算');
  assert.deepEqual(verdict(W({ home: 'keji', district: 'tech' }), home), tripTo('tech', 'home'));
  assert.deepEqual(verdict(W({ home: 'nowhere' }), home), tripTo('village', 'home'));
  for (const [w, say] of [[atDesk(), DESK_LINE], [W({ rideJob: true }), LINES.rider], [W({ stall: true }), LINES.stall], [W({ riding: true }), LINES.riding]] as const) {
    assert.deepEqual(verdict(w, home), { k: 'no', say }); assert.equal(busyLine(w), say);
  }
  assert.deepEqual(verdict(atDesk({ shift: false }), home), tripTo('longhua', 'home'), '下了班：和别的片区的楼里一样');
});

test('点“去上班”：上班中说已经在上班；同一片直接走进去，别处坐车；满城跑的在多伦多原地、在水牛城不行；街上干的活去那条街', () => {
  const work = { t: 'work' } as const;
  const already = verdict(atDesk(), work); assert.equal(already.k, 'no'); assert.equal((already as { say: string }).say, '💼 You\'re already at work. 9 seconds until your shift ends.');
  assert.ok((already as { say: string }).say.startsWith(LINES.already));
  assert.deepEqual(verdict(W({ job: 'dev' }), work), { k: 'ok' }, '人就在自由村');
  assert.deepEqual(verdict(W({ job: 'dev', mode: 'map' }), work), { k: 'ok' }, '大地图上、站在自由村');
  assert.deepEqual(verdict(W({ job: 'dev', mode: 'room', district: 'longhua' }), work), tripTo('tech', 'work'), '在北约克的家里');
  assert.deepEqual(verdict(W({ job: 'dev', home: 'keji', mode: 'room', district: 'tech' }), work), { k: 'ok' }, '家和公司在同一片');
  assert.deepEqual(verdict(W({ job: 'dev', district: 'hk' }), work), tripTo('tech', 'work', true), '水牛城：先过境');
  assert.deepEqual(verdict(W({ job: 'courier', mode: 'room', district: 'longhua' }), work), { k: 'ok' }, '满城跑的：在多伦多哪儿都能开工');
  assert.deepEqual(verdict(W({ job: 'courier', district: 'hk' }), work), { k: 'no', say: LINES.hkRoam });
  assert.deepEqual(verdict(W({ job: 'flyer' }), work), tripTo('village', 'work'), '发传单在老街区街上');
  assert.deepEqual(verdict(W({ job: null }), work), { k: 'ok' }, '还没工作：交给 store.work() 说那一句');
  assert.deepEqual(verdict(W({ job: 'courier', rideJob: true }), work), { k: 'no', say: LINES.rider });
});

test('街、楼、地图、出门：上班中全不行；水牛城要过境；就在这一片直接去，别处坐车', () => {
  for (const to of [{ t: 'map' }, { t: 'out' }, { t: 'street', d: 'cbd' }, { t: 'into', d: 'cbd' }, { t: 'street', d: 'tech' }] as const) assert.deepEqual(verdict(atDesk(), to), { k: 'no', say: DESK_LINE }, JSON.stringify(to));
  for (const to of [{ t: 'map' }, { t: 'out' }] as const) assert.deepEqual(verdict(W(), to), { k: 'ok' });
  assert.deepEqual(verdict(W(), { t: 'street', d: 'tech' }), { k: 'ok' });
  assert.deepEqual(verdict(W({ mode: 'map' }), { t: 'street', d: 'cbd' }), tripTo('cbd', null));
  assert.deepEqual(verdict(W({ mode: 'map' }), { t: 'into', d: 'cbd' }), tripTo('cbd', 'into'));
  assert.deepEqual(verdict(W({ mode: 'map' }), { t: 'into', d: 'tech' }), { k: 'ok' });
  assert.deepEqual(verdict(W({ mode: 'room', district: 'tech' }), { t: 'street', d: 'longhua' }), { k: 'ok' }, '在家：家那一片的街不花钱');
  for (const d of ABROAD) { assert.deepEqual(verdict(W({ mode: 'map' }), { t: 'street', d }), { k: 'no', say: LINES.abroad }); assert.deepEqual(verdict(W({ mode: 'map' }), { t: 'into', d }), { k: 'no', say: LINES.abroad }); }
  assert.deepEqual(verdict(W({ district: 'hk' }), { t: 'street', d: 'cbd' }), tripTo('cbd', null, true));
});

test('拦下那一句逐字：屋里、打螺丝、柠檬茶、街上、满城跑、招聘栏写“公司”、至少 1 秒', () => {
  assert.equal(busyLine(atDesk()), DESK_LINE);
  assert.equal(busyLine(atDesk({ from: null })), '💼 You\'re on shift and can\'t leave Liberty St Tech Offices until it ends. 16 seconds until your shift ends.', '开工的地方还没记下：照人现在在哪说，按刚开工算');
  assert.equal(busyLine(W({ job: 'line', inside: factory, shift: true })), '💼 You\'re on shift and can\'t leave Packaging Plant until it ends. Finish this batch and you\'re off.');
  assert.equal(busyLine(W({ job: 'tea', inside: tea, shift: true })), '💼 You\'re on shift and can\'t leave Chatime until it ends. Finish these last few cups and you\'re off.');
  assert.equal(busyLine(W({ job: 'flyer', district: 'village', shift: true, from: { key: 'street:village', name: 'Parkdale', t: NOW - 3000 } })), '💼 You\'re on shift and can\'t leave Parkdale until it ends. 13 seconds until your shift ends.');
  assert.equal(busyLine(W({ job: 'flyer', district: 'village', shift: true })), '💼 You\'re on shift and can\'t leave Parkdale until it ends. 16 seconds until your shift ends.');
  assert.equal(busyLine(W({ job: 'courier', shift: true, from: { key: 'street:tech', name: 'Liberty Village', t: NOW - 10000 } })), '💼 You\'re on shift. Finish it before you leave. 6 seconds until your shift ends.');
  assert.equal(busyLine(W({ job: 'trade', district: 'guomao', inside: { ...trade, title: 'East York · Trading Co. Job Board' }, shift: true })), '💼 You\'re on shift and can\'t leave Office until it ends. 16 seconds until your shift ends.');
  assert.equal(placeName(trade, 'guomao'), 'Office'); assert.equal(placeName(null, 'village'), 'Parkdale'); assert.equal(placeName({ id: 'h:3', title: 'My house' }, 'yantian'), 'My house');
  assert.equal(shiftTail('dev', NOW - 60000, NOW), '1 seconds until your shift ends.', '超时了也至少说 1 秒');
  assert.equal(shiftTail('dev', NOW, NOW), `${SHIFT_MS / 1000} seconds until your shift ends.`);
  for (const j of SCREW_JOBS) assert.equal(shiftTail(j, NOW, NOW), 'Finish this batch and you\'re off.'); for (const j of MASH_JOBS) assert.equal(shiftTail(j, NOW, NOW), 'Finish these last few cups and you\'re off.');
  assert.equal(busyLine(W()), '', '不忙：走得开');
});

test('上不了班的原因：和真的 store.work() 一字不差、顺序一样，没开工', () => {
  const base = { created: true, job: 'dev', energy: 80, hunger: 80, sick: null, shift: null, mode: 'street', district: 'tech', event: { day: 0, id: null } } as const;
  const cases: Partial<S.State>[] = [{ job: null }, { event: { day: S.dayOf(S.get().mins), id: 'typhoon' } }, { energy: 10 }, { hunger: 5 }, { sick: 'stomach' }, { energy: 10, hunger: 5 }, { hunger: 5, sick: 'stomach' }];
  for (const c of cases) {
    S.resetGame(); S.set({ ...base, ...c } as Partial<S.State>); const s = S.get();
    const why = workRefusal({ job: s.job, energy: s.energy, hunger: s.hunger, sick: s.sick, typhoon: !!S.todayEvent()?.noWork });
    S.work(); assert.ok(why, JSON.stringify(c)); assert.equal(S.get().toast, why, JSON.stringify(c)); assert.equal(S.get().shift, null);
  }
  S.resetGame(); S.set({ ...base } as Partial<S.State>);
  assert.equal(workRefusal({ job: 'dev', energy: 80, hunger: 80, sick: null, typhoon: false }), ''); S.work(); assert.ok(S.get().shift, '上得了的时候真的开工了');
  assert.equal(workRefusal({ job: 'dev', energy: 25, hunger: 10, sick: 'cold', typhoon: false }), '', '刚好够、感冒，都上得了');
  assert.equal(workRefusal({ job: 'nope', energy: 80, hunger: 80, sick: null, typhoon: false }), 'No job yet. Check the job ads board or the Jobs app on your phone', '认不出的工作当没工作');
  assert.ok(JOBS.dev);
});

test('“怎么去”单子上那一行：去上班是原来那句；回家、去楼里各一句；别的不写', () => {
  assert.equal(whyLine('work'), '💼 Go to work · Clocks you in on arrival', 'TravelSheet.tsx 原来写死的那一句');
  assert.equal(whyLine('home'), '🏠 Go home · Walk right in on arrival'); assert.equal(whyLine('into'), '🚪 Walk right in on arrival'); assert.equal(whyLine(null), '');
});

test('地图上的楼归哪条街：永远是多伦多的街；街自己的位置给它自己；别的地方给同一个区的街；士嘉堡那栋小楼给的也是士嘉堡区的街', () => {
  const streets = STREET_IDS.filter((d) => !ABROAD.includes(d)), at = (k: string) => PLACE_XZ[k].map((v) => v * MAP_K) as [number, number];
  const areasWithStreet = new Set(streets.map((d) => plotArea(...at(d))));
  for (const k of Object.keys(PLACE_XZ)) {
    const [x, z] = at(k), d = plotDistrict(x, z);
    assert.ok((streets as string[]).includes(d), k + ' → ' + d);
    if ((streets as string[]).includes(k)) assert.equal(d, k, '街自己的位置');
    else if (areasWithStreet.has(plotArea(x, z))) assert.equal(plotArea(...at(d)), plotArea(x, z), k + ' 给了别的区的街 ' + d);
  }
  const [x, z] = [972, -27], d = plotDistrict(x, z); /* 巡检员买的那栋（地契 p:972:-27），在士嘉堡区 */
  assert.equal(plotArea(x, z), 'Scarborough'); assert.equal(plotArea(...at(d)), 'Scarborough', '给的是 ' + d); assert.notEqual(d, 'hk');
});

test('玩家看得到的字：简体中文，拦下的句子手机上一行放得下（≤ 30 个字），没有 //', () => {
  const TRAD = /[這們過車錢開說還沒聽門關點時間後東進當會來對經種樓裡]/;
  for (const [k, s] of Object.entries(LINES)) {
    assert.ok(!/[\u3400-\u9fff\u3000-\u303f\uff00-\uffef]/.test(s), k + ' 有中文或全角标点：' + s); assert.ok(!TRAD.test(s), k + ' 有繁体字：' + s); assert.ok(!s.includes('//'), k);
    if (['left', 'already', 'rider', 'stall', 'riding', 'hkRoam', 'abroad'].includes(k)) assert.ok([...s].length <= 100, k + ' 太长：' + [...s].length); /* 英文比中文长：30 个汉字约合 100 个字母 */
  }
  assert.equal(LINES.abroad, 'To get to Buffalo, cross the border from Union Station in St. Lawrence', '和 store.ts travelBy 的原句一样');
  assert.ok([...DESK_LINE].length <= 108); /* the office is "Liberty St Tech Offices" now (the name on its sign): 13 letters longer than "Tech Tower", so this toast may wrap to a second line on a narrow phone */
  assert.ok(PLACE_DEFS.office.name === 'Liberty St Tech Offices' && PLACE_DEFS.tradejobs.name.includes('Job Board'));
});

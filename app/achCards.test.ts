// 成就卡卡面（achCards.ts）的测试。运行：npx tsx --test app/achCards.test.ts
// 钉的是规格答应玩家的东西：每张卡归哪一类、哪一档；进度和成就表里的 ok 是一个口径；“下一张”不催签到、不催加人；
// 卡上每一行的原话；会被截图发出去的字里没有不该出去的东西；“全城有多少家店和场所”数的就是进门时存档里记的那种键。
import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { ACHIEVEMENTS, checkAchievements, createCharacter, dayOf, enterPlace, get, resetGame, set, worthOf, type District, type State } from './store';
import { BIZ, CROPS, DISTRICTS, DREAMS, FOODS, FURN, PETS, PLACE_DEFS, STARTER, STARTS, TITLES, titleOf, type PetKind } from './data';
import { STAMPS, STAMP_TOTAL } from './album';
import { CAR_NAMES } from './brands';
import { BUYABLE } from './homeGoal';
import { LAYOUTS, RAW_STREETS } from './layouts';
import { NB_PERK_AT, NEIGHBORS } from './neighbors';
import { ORIGINS } from './origins';
import { linkOnly } from './roomLinks';
import { headStart } from './headStart';
import { shareLeak } from './shareCard';
import { STOCKS } from './stocks';
import { TALLY0, TALLY_CAP, TALLY_KEY_LEN, cityYmd, tallyGot, tallyWear, type Tally } from './tally';
import { ACH_TITLES, achTitle } from './achTitles';
import { DOOR_GOALS, doorsOf } from './achNew';
/* 2026-11-27 "the sixty places": the three door cards ask for DOOR_GOALS = 10 / 20 / 36 places now (they were 10 / 40 / 100); the ids door40 / door100 are kept for old saves */
const [DOOR_A, DOOR_B, DOOR_C] = DOOR_GOALS;
import {
  ACH_META, CARD_FOOT, CATS, GIFT_NAMES, NEVER_NEXT, TIER_NAME, TITLE_PUBLIC, allDoors, cardOf, doorLine, doorTotal, nextCards, progOf, rewardText, shownTitle, tierOf, wornId,
  type CardModel, type CatId, type Tier,
} from './achCards';

const realRandom = Math.random;
/* 每条测试都从一个刚落地的白手起家开始（0.9 落在白手起家那一段） */
beforeEach(() => { resetGame(); Math.random = () => 0.9; createCharacter({ name: '测试', look: 0, traits: [], dream: 'house', start: 'baishizhou' }); Math.random = realRandom; });
/** 现在这个新角色的存档，再盖上要试的那几样 */
const st = (p: Partial<State> = {}): State => ({ ...get(), ...p });
/** 累计数是 n 的存档 */
const withN = (n: Record<string, number>, p: Partial<State> = {}): State => st({ ...p, tally: { n, at: {}, wear: '' } });
const tallyWith = (p: Partial<Tally>): Tally => ({ ...TALLY0(), ...p });
const ach = (id: string) => { const a = ACHIEVEMENTS.find((x) => x.id === id); if (!a) throw new Error(`成就表里没有 ${id}`); return a; };
const okOf = (id: string, s: State, friends = 0, soc: { partner?: boolean; married?: boolean } = {}): boolean => ach(id).ok(s, friends, soc);
const IDS = ACHIEVEMENTS.map((a) => a.id);
const OLD = ACHIEVEMENTS.filter((a) => a.reward > 0), NEW = ACHIEVEMENTS.filter((a) => a.reward === 0);
/** n 个不同的键，每个记 1 次 */
const kinds = (head: string, n: number): Record<string, number> => Object.fromEntries(Array.from({ length: n }, (_, i) => [head + i, 1]));
const REAL_FOODS = Object.keys(FOODS).filter((id) => id !== 'med');
const ate = (n: number): Record<string, number> => Object.fromEntries(REAL_FOODS.slice(0, n).map((id) => ['eat:' + id, 1]));
const nbOf = (n: number) => Object.fromEntries(Object.keys(NEIGHBORS).slice(0, n).map((id) => [id, { v: NB_PERK_AT, talk: -1, gift: -1 }]));
const ALL_STAMPS = Object.keys(STAMPS), BIZ_IDS = Object.keys(BIZ), DREAM_IDS = Object.keys(DREAMS);
const CROP = Object.keys(CROPS)[0], PET = Object.keys(PETS)[0] as PetKind, STOCK = Object.keys(STOCKS)[0];
const furnOf = (n: number) => Array.from({ length: n }, (_, i) => ({ id: i + 1, t: 'plant', x: 0, z: 0, r: 0 }));
/** 手里放多少钱，身家才正好是 w（新角色别的都是 0，但不靠这个假设） */
const moneyFor = (w: number, p: Partial<State> = {}): number => w - worthOf(st({ ...p, money: 0 }));

/** 什么都有的存档：成就表里每一张卡的条件全部成立（好友 5 个、有对象、领了证由调用的人传） */
const everything = (): State => st({
  money: 2000000, bank: 20000, stocks: { [STOCK]: { n: 100, cost: 1000, day: 0 } }, owns: [...BUYABLE], loan: 0, car: 'lux', ebike: 2, hukou: true, edu: 2, shebao: 17, shebaoWork: 0, jobLv: 2, job: 'boss',
  biz: Object.fromEntries(BIZ_IDS.map((id) => [id, 1])), skills: { fit: 0, talk: 0, code: 5, cook: 0, biz: 0 }, furn: furnOf(8), pet: { kind: PET, name: 'Doudou', fed: 0, played: 0, love: 50 },
  trips: Array.from({ length: 10 }, (_, i) => 't_' + i), gold: 10, stamps: [...ALL_STAMPS], stampSets: ['all'], permit: true, nb: nbOf(12), gongzu: 1, vol: 20, mins: 30 * 1440, co: { name: '测试公司', staff: 5 },
  garden: Array.from({ length: 4 }, () => ({ crop: CROP, day: 0 })), checkin: { streak: 7, last: 29 }, plots: [{ key: '1,2', paid: 90000 }], quota: true, starter: { step: STARTER.length, ready: false }, dreamsDone: [...DREAM_IDS],
  tally: { n: { shift: 100, clear: 7, ...kinds('in:village:p', 100), ...ate(30), fish: 20, 'fish:palm': 20 }, at: {}, wear: '' },
});

// ── 分类和档次 ──
test('九类的名字、图标、顺序和规格一样；档次的叫法', () => {
  assert.deepEqual(CATS, [
    { id: 'work', name: 'Work', icon: '💼' }, { id: 'money', name: 'Money', icon: '💰' }, { id: 'home', name: 'Home', icon: '🏠' }, { id: 'car', name: 'Wheels', icon: '🚗' }, { id: 'people', name: 'People', icon: '🤝' },
    { id: 'city', name: 'Explore Toronto', icon: '🗺️' }, { id: 'food', name: 'Food & Drink', icon: '🍜' }, { id: 'fish', name: 'Fishing', icon: '🎣' }, { id: 'root', name: 'Roots', icon: '🌱' },
  ]);
  assert.deepEqual(TIER_NAME, { cu: 'Bronze', ag: 'Silver', au: 'Gold' });
});

test('成就表里每个 id 都分了类，分了类的也都是真的卡；这张表没有原型', () => {
  assert.deepEqual(Object.keys(ACH_META).sort(), [...IDS].sort()); assert.equal(Object.keys(ACH_META).length, ACHIEVEMENTS.length);
  const cats = CATS.map((c) => c.id as string); for (const id of IDS) assert.ok(cats.includes(ACH_META[id].cat), `${id} 的分类 ${ACH_META[id].cat} 不在九类里`);
  assert.equal(Object.getPrototypeOf(ACH_META), null); assert.equal(ACH_META['constructor'], undefined); assert.equal(ACH_META['__proto__'], undefined); assert.equal(ACH_META['toString'], undefined);
});

test('每一类有哪几张：照规格 3.2 的名单，加上钓鱼的两张，张数是 8 / 10 / 9 / 4 / 7 / 8 / 2 / 2 / 7', () => {
  const want: Record<CatId, string[]> = {
    work: ['lead', 'skill', 'degree', 'iron', 'wage1', 'shift30', 'shift100', 'topjob'],
    money: ['gold', 'rich', 'saver', 'stock', 'gold10', 'boss', 'ceo', 'team', 'million', 'biz6'],
    home: ['home', 'landlord', 'debtfree', 'cozy', 'gongzu', 'farmer', 'pet', 'plot', 'homes5'],
    car: ['car', 'ebike', 'quota', 'topcar'],
    people: ['love', 'wed', 'nb1', 'nb6', 'friends', 'vol', 'nb12'],
    city: ['trip3', 'trip10', 'stamps', 'permit', 'door10', 'door40', 'door100', 'albumall'],
    food: ['eat10', 'eat30'], fish: ['fish1', 'fish20'],
    root: ['hukou', 'month', 'checkin', 'starter', 'clear7', 'dream1', 'dream6'],
  };
  for (const c of CATS) assert.deepEqual(IDS.filter((id) => ACH_META[id].cat === c.id).sort(), [...want[c.id]].sort(), c.name);
  assert.deepEqual(CATS.map((c) => IDS.filter((id) => ACH_META[id].cat === c.id).length), [8, 10, 9, 4, 7, 8, 2, 2, 7]);
  assert.ok(CATS.every((c) => IDS.some((id) => ACH_META[id].cat === c.id)), '九类都有卡：卡册里九个页签都出得来');
});

test('档次：老卡不写、按奖金算（铜 10、银 17、金 7）；新卡都写了，和规格 3.3 一样，钓鱼的开竿是铜卡、钓鱼佬是银卡（新卡铜 6、银 7、金 10）', () => {
  const count = (list: typeof ACHIEVEMENTS) => (['cu', 'ag', 'au'] as Tier[]).map((t) => list.filter((a) => tierOf(a.id) === t).length);
  for (const a of OLD) {
    assert.equal(ACH_META[a.id].tier, undefined, `老卡 ${a.id} 的档次按奖金算，不许手写`);
    /* 规格的三个档：不超过 $200、$300–600、$800 起。谁把哪张老卡的奖金改到空档里（比如 $700），这里叫他先定它算哪一档 */
    assert.ok(a.reward <= 200 || (a.reward >= 300 && a.reward <= 600) || a.reward >= 800, `${a.id} 的奖金 $${a.reward} 落在两档之间`);
    assert.equal(tierOf(a.id), a.reward <= 200 ? 'cu' : a.reward <= 600 ? 'ag' : 'au', a.id);
  }
  assert.deepEqual(count(OLD), [10, 17, 7]);
  const want: Record<string, Tier> = {
    wage1: 'cu', shift30: 'ag', shift100: 'au', topjob: 'ag', million: 'au', biz6: 'au', plot: 'au', homes5: 'au', quota: 'cu', topcar: 'au', nb12: 'au',
    door10: 'cu', door40: 'ag', door100: 'au', albumall: 'au', eat10: 'cu', eat30: 'ag', starter: 'cu', clear7: 'ag', dream1: 'ag', dream6: 'au', fish1: 'cu', fish20: 'ag',
  };
  assert.deepEqual(Object.fromEntries(NEW.map((a) => [a.id, ACH_META[a.id].tier])), want); assert.deepEqual(Object.fromEntries(NEW.map((a) => [a.id, tierOf(a.id)])), want);
  /* 合计不写死（裁定 6）：每一档都是老卡加新卡，三档加起来就是成就表的张数 */
  const all = count(ACHIEVEMENTS), old = count(OLD), fresh = count(NEW);
  assert.deepEqual(fresh, [6, 7, 10]); assert.deepEqual(all, old.map((n, i) => n + fresh[i])); assert.equal(all[0] + all[1] + all[2], ACHIEVEMENTS.length);
  assert.equal(tierOf('gold'), 'cu'); assert.equal(tierOf('saver'), 'ag'); assert.equal(tierOf('landlord'), 'au');
  assert.equal(tierOf('没有这张卡'), 'cu'); assert.equal(tierOf('__proto__'), 'cu'); assert.equal(tierOf(12 as never), 'cu');
});

// ── 进度 ──
test('进度：每一张卡对新角色都是整数，要多少至少是 1，现在比要的少', () => {
  const s = get(); assert.equal(s.origin, 'poor'); assert.deepEqual(s.ach, []);
  for (const id of IDS) {
    const [now, need] = progOf(id, s, 0, {});
    assert.ok(Number.isInteger(now) && Number.isInteger(need), `${id} 的进度不是整数：${now}/${need}`); assert.ok(need >= 1, id); assert.ok(now >= 0 && now < need, `${id} 对新角色不该是满的：${now}/${need}`);
    assert.equal(okOf(id, s), false, id);
  }
  assert.equal(s.money, STARTS.baishizhou.cash); assert.deepEqual(progOf('gold', s, 0, {}), [STARTS.baishizhou.cash, 10000]); assert.deepEqual(progOf('rich', s, 0, {}), [STARTS.baishizhou.cash, 100000]);
  assert.deepEqual(progOf('cozy', s, 0, {}), [2, 8], '开局屋里有一张床、一把椅子'); assert.deepEqual(progOf('wage1', s, 0, {}), [0, 1]); assert.deepEqual(progOf('door100', s, 0, {}), [0, DOOR_C]);
  assert.deepEqual([DOOR_A, DOOR_B, DOOR_C], [10, 20, 36]);
});

/** 数得出来的卡：要多少，和“正好数到 k”的存档（有的要好友数）。逐张拿“差一个”和“刚好够”去对成就表里的 ok */
const COUNTED: [string, number, (k: number) => { s: State; friends?: number }][] = [
  ['gold', 10000, (k) => ({ s: st({ money: moneyFor(k) }) })], ['rich', 100000, (k) => ({ s: st({ money: moneyFor(k) }) })], ['million', 1000000, (k) => ({ s: st({ money: moneyFor(k) }) })],
  ['saver', 20000, (k) => ({ s: st({ bank: k - 5000, fixed: [{ amt: 5000, due: 99 }] }) })],
  ['landlord', 2, (k) => ({ s: st({ owns: BUYABLE.slice(0, k) }) })], ['homes5', BUYABLE.length, (k) => ({ s: st({ owns: BUYABLE.slice(0, k) }) })],
  ['ebike', 2, (k) => ({ s: st({ ebike: k }) })], ['degree', 2, (k) => ({ s: st({ edu: k }) })], ['iron', 12, (k) => ({ s: st({ shebao: k }) })], ['lead', 2, (k) => ({ s: st({ jobLv: k }) })],
  ['skill', 5, (k) => ({ s: st({ skills: { fit: 1, talk: 0, code: k + 0.9, cook: 0, biz: 2 } }) })],
  ['cozy', 8, (k) => ({ s: st({ furn: furnOf(k) }) })], ['pet', 50, (k) => ({ s: st({ pet: { kind: PET, name: 'Doudou', fed: 0, played: 0, love: k } }) })],
  ['trip3', 3, (k) => ({ s: st({ trips: Array.from({ length: k }, (_, i) => 't_' + i) }) })], ['trip10', 10, (k) => ({ s: st({ trips: Array.from({ length: k }, (_, i) => 't_' + i) }) })],
  ['gold10', 10, (k) => ({ s: st({ gold: k }) })], ['stamps', 30, (k) => ({ s: st({ stamps: ALL_STAMPS.slice(0, k) }) })],
  ['albumall', STAMP_TOTAL, (k) => ({ s: st({ stamps: ALL_STAMPS.slice(0, k), stampSets: k >= STAMP_TOTAL ? ['all'] : [] }) })],
  ['nb6', 6, (k) => ({ s: st({ nb: nbOf(k) }) })], ['nb12', Object.keys(NEIGHBORS).length, (k) => ({ s: st({ nb: nbOf(k) }) })],
  ['vol', 20, (k) => ({ s: st({ vol: k }) })], ['friends', 5, (k) => ({ s: st(), friends: k })], ['month', 30, (k) => ({ s: st({ mins: k * 1440 + 500 }) })],
  ['team', 5, (k) => ({ s: st({ co: { name: '测试公司', staff: k } }) })], ['farmer', 4, (k) => ({ s: st({ garden: [...Array.from({ length: k }, () => ({ crop: CROP, day: 0 })), null] }) })],
  ['checkin', 7, (k) => ({ s: st({ checkin: { streak: k, last: 0 } }) })],
  ['wage1', 1, (k) => ({ s: withN({ shift: k }) })], ['shift30', 30, (k) => ({ s: withN({ shift: k }) })], ['shift100', 100, (k) => ({ s: withN({ shift: k }) })],
  ['biz6', BIZ_IDS.length, (k) => ({ s: st({ biz: Object.fromEntries(BIZ_IDS.slice(0, k).map((id) => [id, 1])) }) })],
  ['door10', DOOR_A, (k) => ({ s: withN(kinds('in:village:p', k)) })], ['door40', DOOR_B, (k) => ({ s: withN(kinds('in:hqb:p', k)) })], ['door100', DOOR_C, (k) => ({ s: withN(kinds('in:cbd:p', k)) })],
  ['eat10', 10, (k) => ({ s: withN({ ...ate(k), 'eat:med': 3 }) })], ['eat30', 30, (k) => ({ s: withN(ate(k)) })],
  ['starter', STARTER.length, (k) => ({ s: st({ starter: { step: k, ready: false } }) })], ['clear7', 7, (k) => ({ s: withN({ clear: k }) })],
  ['dream1', 1, (k) => ({ s: st({ dreamsDone: DREAM_IDS.slice(0, k) }) })], ['dream6', DREAM_IDS.length, (k) => ({ s: st({ dreamsDone: DREAM_IDS.slice(0, k) }) })],
  /* 钓鱼：存档里同时有杂物和每种鱼各自的数，只数上岸的鱼的总数 */
  ['fish1', 1, (k) => ({ s: withN({ fish: k, trash: 6 }) })], ['fish20', 20, (k) => ({ s: withN({ fish: k, 'fish:palm': k, trash: 9 }) })],
];
/** 只有是 / 否的卡，和让它成立的存档 */
const YESNO: [string, () => { s: State; soc?: { partner?: boolean; married?: boolean } }][] = [
  ['stock', () => ({ s: st({ stocks: { [STOCK]: { n: 100, cost: 1000, day: 0 } } }) })], ['home', () => ({ s: st({ owns: [BUYABLE[0]], loan: 5000 }) })], ['debtfree', () => ({ s: st({ owns: [BUYABLE[0]], loan: 0 }) })],
  ['car', () => ({ s: st({ car: 'bmw' }) })], ['hukou', () => ({ s: st({ hukou: true }) })], ['boss', () => ({ s: st({ biz: { [BIZ_IDS[0]]: 1 } }) })], ['permit', () => ({ s: st({ permit: true }) })],
  ['love', () => ({ s: st(), soc: { partner: true } })], ['wed', () => ({ s: st(), soc: { partner: true, married: true } })], ['nb1', () => ({ s: st({ nb: nbOf(1) }) })], ['gongzu', () => ({ s: st({ gongzu: 1 }) })],
  ['ceo', () => ({ s: st({ co: { name: '测试公司', staff: 0 } }) })], ['topjob', () => ({ s: st({ job: 'boss' }) })], ['plot', () => ({ s: st({ plots: [{ key: '1,2', paid: 90000 }] }) })],
  ['quota', () => ({ s: st({ quota: true }) })], ['topcar', () => ({ s: st({ car: 'lux' }) })],
];

test('这两张单子把成就表里的卡都列到了，一张不多、一张不少', () => {
  const listed = [...COUNTED.map((c) => c[0]), ...YESNO.map((c) => c[0])];
  assert.equal(new Set(listed).size, listed.length); assert.deepEqual([...listed].sort(), [...IDS].sort());
  assert.equal(BUYABLE.length, 5); assert.equal(BIZ_IDS.length, 6); assert.equal(Object.keys(NEIGHBORS).length, 12); assert.equal(DREAM_IDS.length, 6); assert.equal(STARTER.length, 20); assert.ok(STAMP_TOTAL > 30);
});

test('进度和 ok 一个口径：数得出来的卡，差一个就是“要的减一”、没拿到；刚好够就是满的、拿得到；数到一半显示的就是那个数', () => {
  for (const [id, need, make] of COUNTED) {
    const short = make(need - 1), full = make(need);
    assert.deepEqual(progOf(id, short.s, short.friends ?? 0, {}), [need - 1, need], `${id} 差一个`); assert.equal(okOf(id, short.s, short.friends ?? 0), false, `${id} 差一个时不该成立`);
    assert.deepEqual(progOf(id, full.s, full.friends ?? 0, {}), [need, need], `${id} 刚好够`); assert.equal(okOf(id, full.s, full.friends ?? 0), true, `${id} 刚好够时该成立`);
    if (need > 2) { const half = Math.floor(need / 2), m = make(half); assert.deepEqual(progOf(id, m.s, m.friends ?? 0, {}), [half, need], `${id} 数到一半`); }
  }
});

test('只有是 / 否的卡：没做到是 0/1，做到了是 1/1；要的是 1 的卡正好是这十九张（卡册不给它们画进度条）', () => {
  for (const [id, make] of YESNO) {
    assert.deepEqual(progOf(id, get(), 0, {}), [0, 1], `${id} 没做到`);
    const v = make(); assert.equal(okOf(id, v.s, 0, v.soc), true, `${id} 的存档该让它成立`); assert.deepEqual(progOf(id, v.s, 0, v.soc || {}), [1, 1], `${id} 做到了`);
  }
  const ones = IDS.filter((id) => progOf(id, get(), 0, {})[1] === 1).sort();
  assert.deepEqual(ones, [...YESNO.map((c) => c[0]), 'wage1', 'dream1', 'fish1'].sort()); assert.equal(ones.length, 19);
});

test('多出来的不往上涨：显示的“现在”不超过“要多少”；身家是负的显示 0', () => {
  assert.deepEqual(progOf('gold', st({ money: moneyFor(56789) }), 0, {}), [10000, 10000]); assert.deepEqual(progOf('shift30', withN({ shift: 77 }), 0, {}), [30, 30]);
  assert.deepEqual(progOf('friends', st(), 40, {}), [5, 5]); assert.deepEqual(progOf('cozy', st({ furn: furnOf(15) }), 0, {}), [8, 8]);
  const broke = st({ money: 0, owed: 1900 }); assert.ok(worthOf(broke) < 0); assert.deepEqual(progOf('gold', broke, 0, {}), [0, 10000]); assert.deepEqual(progOf('million', broke, 0, {}), [0, 1000000]);
});

test('“第一桶金”“十万元户”的进度只算自己挣的：家里给的那一笔减掉；“百万身家”不减', () => {
  assert.equal(headStart('wealthy'), 60000); assert.equal(headStart('rich'), 16000); assert.equal(headStart('grad'), 4000); assert.equal(headStart('poor'), 0);
  const wealthy = (w: number) => st({ origin: 'wealthy', familyGrant: null, money: moneyFor(w, { origin: 'wealthy' }) });
  assert.deepEqual(progOf('gold', wealthy(30000), 0, {}), [0, 10000], '家里有矿刚落地：一分没挣'); assert.equal(okOf('gold', wealthy(30000)), false);
  assert.deepEqual(progOf('gold', wealthy(36000), 0, {}), [6000, 10000]); assert.deepEqual(progOf('gold', wealthy(39999), 0, {}), [9999, 10000]); assert.equal(okOf('gold', wealthy(39999)), false);
  assert.deepEqual(progOf('gold', wealthy(40000), 0, {}), [10000, 10000]); assert.equal(okOf('gold', wealthy(40000)), true);
  assert.deepEqual(progOf('rich', wealthy(40000), 0, {}), [10000, 100000]); assert.deepEqual(progOf('million', wealthy(40000), 0, {}), [40000, 1000000], '百万身家看的是整个身家');
  const rich = (w: number) => st({ origin: 'rich', familyGrant: null, money: moneyFor(w, { origin: 'rich' }) });
  assert.deepEqual(progOf('gold', rich(17999), 0, {}), [9999, 10000]); assert.deepEqual(progOf('gold', rich(18000), 0, {}), [10000, 10000]);
  assert.deepEqual(progOf('gold', st({ origin: '', money: moneyFor(9999, { origin: '' }) }), 0, {}), [9999, 10000], '老存档没有出身：一分不减');
});

test('进度里几处容易数错的：技能看最高的一项；CPP也算上班；章盖齐了但集齐的奖还没记上，不显示“满了却没拿到”', () => {
  assert.deepEqual(progOf('skill', st({ skills: { fit: 3.2, talk: 4.99, code: 1, cook: 0, biz: 0 } }), 0, {}), [4, 5]);
  assert.deepEqual(progOf('shift30', st({ shebao: 4, shebaoWork: 5 }), 0, {}), [29, 30], '交过 4 个月CPP、这个月上了 5 个班'); assert.deepEqual(progOf('shift100', st({ jobShifts: 41 }), 0, {}), [41, 100]);
  assert.deepEqual(progOf('nb6', st({ nb: { ...nbOf(4), 路人: { v: 99, talk: 0, gift: 0 } } }), 0, {}), [4, 6], '只数街坊表里的那十二位');
  assert.deepEqual(progOf('biz6', st({ biz: { [BIZ_IDS[0]]: 1, [BIZ_IDS[1]]: 0, 不存在的生意: 3 } }), 0, {}), [1, 6]);
  assert.deepEqual(progOf('homes5', st({ owns: [BUYABLE[0], BUYABLE[1], 'gongzu'] }), 0, {}), [2, 5], '政府廉租房不在能买的五套里');
  const stamped = st({ stamps: [...ALL_STAMPS], stampSets: [] }); assert.equal(okOf('albumall', stamped), false); assert.deepEqual(progOf('albumall', stamped, 0, {}), [STAMP_TOTAL - 1, STAMP_TOTAL]);
  assert.deepEqual(progOf('albumall', st({ stamps: ALL_STAMPS.slice(0, 12) }), 0, {}), [12, STAMP_TOTAL]);
  assert.deepEqual(progOf('eat10', withN({ ...ate(4), 'eat:med': 9, 'eat:不存在的东西': 1 }), 0, {}), [4, 10], '感冒药和食物表里没有的不算');
  assert.deepEqual(progOf('door10', withN({ 'in:village:store': 30, 'in:hqb:store': 1 }), 0, {}), [2, 10], '同一扇门进多少次都只算一家');
});

test('进度碰到怪东西不抛错：不认识的 id 是 0/1；好友数不是数当 0；对象没传当没有；存档里没有累计数当空的', () => {
  for (const id of ['没有这张卡', '', '__proto__', 'constructor', 'toString', 'GOLD']) assert.deepEqual(progOf(id, get(), 0, {}), [0, 1], id);
  assert.deepEqual(progOf(12 as never, get(), 0, {}), [0, 1]);
  assert.deepEqual(progOf('friends', get(), NaN, {}), [0, 5]); assert.deepEqual(progOf('friends', get(), -3, {}), [0, 5]); assert.deepEqual(progOf('friends', get(), 3.9, {}), [3, 5]);
  assert.deepEqual(progOf('love', get(), 0, null as never), [0, 1]); assert.deepEqual(progOf('wed', get(), 0, undefined as never), [0, 1]);
  const old = { ...get() } as unknown as Record<string, unknown>; delete old.tally;
  for (const id of IDS) { const [now, need] = progOf(id, old as unknown as State, 0, {}); assert.ok(now >= 0 && now < need, `${id} 碰到没有累计数的存档：${now}/${need}`); }
});

test('什么都有的存档：每一张卡的条件都成立，进度都是满的', () => {
  const s = everything(), soc = { partner: true, married: true };
  for (const id of IDS) { assert.equal(okOf(id, s, 5, soc), true, `${id} 在“什么都有”的存档里该成立`); const [now, need] = progOf(id, s, 5, soc); assert.ok(now >= need, id); assert.equal(now, need, `${id} 显示的不超过要的`); }
});

// ── 下一张 ──
test('下一张：新角色离得最近的三张是“第一桶金”“把出租屋住成家”“第一份工资”', () => {
  const s = get();
  assert.deepEqual(nextCards(s, 0, {}), [{ id: 'gold', now: s.money, need: 10000 }, { id: 'cozy', now: 2, need: 8 }, { id: 'wage1', now: 0, need: 1 }]);
  assert.ok(nextCards(s, 0, {}).some((c) => c.id === 'wage1'), '头三张里有“第一份工资”');
  assert.deepEqual(nextCards(s, 0, {}, 3), nextCards(s, 0, {}), '不说要几张就是三张');
  assert.deepEqual(nextCards(s, 0, {}, 1), [{ id: 'gold', now: s.money, need: 10000 }]); assert.deepEqual(Object.keys(nextCards(s, 0, {}, 1)[0]), ['id', 'now', 'need']);
});

test('下一张：永远不提签到、熬天数、加好友、脱单、领证那五张，哪怕它们只差一步', () => {
  assert.deepEqual(NEVER_NEXT, ['checkin', 'month', 'friends', 'love', 'wed']); for (const id of NEVER_NEXT) assert.ok(IDS.includes(id), `${id} 是一张真的卡`);
  const s = st({ checkin: { streak: 6, last: 0 }, mins: 29 * 1440 });
  assert.deepEqual(progOf('checkin', s, 4, {}), [6, 7]); assert.deepEqual(progOf('month', s, 4, {}), [29, 30]); assert.deepEqual(progOf('friends', s, 4, {}), [4, 5]);
  const all = nextCards(s, 4, { partner: true }, 99).map((c) => c.id);
  for (const id of NEVER_NEXT) assert.ok(!all.includes(id), `下一张里不该有 ${id}`);
  assert.equal(all.length, ACHIEVEMENTS.length - NEVER_NEXT.length, '别的没拿到的都在');
  assert.deepEqual(nextCards(s, 4, { partner: true }, Infinity).map((c) => c.id), all);
});

test('下一张：拿到的不出；都拿到了就没有下一张', () => {
  const some = st({ ach: ['cozy', 'gold'] }), ids = nextCards(some, 0, {}, 99).map((c) => c.id);
  assert.ok(!ids.includes('cozy') && !ids.includes('gold')); assert.equal(ids.length, ACHIEVEMENTS.length - NEVER_NEXT.length - 2); assert.equal(ids[0], 'wage1');
  assert.deepEqual(nextCards(st({ ach: [...IDS] }), 0, {}, 99), []);
  assert.deepEqual(nextCards(st({ ach: IDS.filter((id) => !NEVER_NEXT.includes(id)) }), 4, {}, 99), [], '只剩那五张的时候，宁可不提');
});

test('下一张：按走了几成从多到少；同一成里铜卡在前，同档的看谁走得多', () => {
  /* 吃了 9 种（铜，九成）、上了 27 个班（银，九成）、进了 5 家店（铜，五成）；“第一份工资”已经拿到 */
  const s = withN({ shift: 27, ...ate(9), ...kinds('in:village:p', 5) }, { ach: ['wage1'] });
  assert.deepEqual(nextCards(s, 0, {}).map((c) => c.id), ['eat10', 'shift30', 'door10']);
  assert.deepEqual(nextCards(s, 0, {})[1], { id: 'shift30', now: 27, need: 30 });
  /* 第一桶金走了九成五，嘴馋走了九成：都是铜卡、同在九成这一格，走得多的在前 */
  const t = withN({ ...ate(9) }, { ach: ['wage1'], money: moneyFor(9500) });
  assert.deepEqual(nextCards(t, 0, {}, 2).map((c) => c.id), ['gold', 'eat10']);
  const all = nextCards(s, 0, {}, 99), tenth = (c: { now: number; need: number }) => Math.floor((c.now * 10) / c.need), rank = { cu: 0, ag: 1, au: 2 };
  for (let i = 1; i < all.length; i++) {
    const a = all[i - 1], b = all[i];
    assert.ok(tenth(a) >= tenth(b), `${a.id}(${a.now}/${a.need}）排在 ${b.id}(${b.now}/${b.need}）前面，走得却更少`);
    if (tenth(a) === tenth(b)) assert.ok(rank[tierOf(a.id)] <= rank[tierOf(b.id)], `同一成里 ${a.id} 的档次比后面的 ${b.id} 高`);
  }
  /* 条件已经成立、只是还没来得及记上的卡（4 秒查一次）排在最前 */
  assert.equal(nextCards(withN({ shift: 1 }), 0, {}, 1)[0].id, 'wage1'); assert.deepEqual(nextCards(withN({ shift: 1 }), 0, {}, 1)[0], { id: 'wage1', now: 1, need: 1 });
});

test('下一张：给了类别就只出那一类；没有卡的类、不认识的类什么都不出；要 0 张、负数张、不是数，都是空的', () => {
  const s = get();
  for (const c of CATS) { const got = nextCards(s, 0, {}, 99, c.id); for (const x of got) assert.equal(ACH_META[x.id].cat, c.id, `${x.id} 不是「${c.name}」的卡`); assert.equal(got.length, IDS.filter((id) => ACH_META[id].cat === c.id && !NEVER_NEXT.includes(id)).length, c.name); }
  assert.deepEqual(nextCards(s, 0, {}, 99, 'food').map((c) => c.id), ['eat10', 'eat30']); assert.deepEqual(nextCards(s, 0, {}, 1, 'work'), [{ id: 'wage1', now: 0, need: 1 }]);
  assert.deepEqual(nextCards(s, 0, {}, 99, 'fish'), [{ id: 'fish1', now: 0, need: 1 }, { id: 'fish20', now: 0, need: 20 }]); assert.deepEqual(nextCards(s, 0, {}, 99, '没有这一类'), []); assert.equal(nextCards(s, 0, {}, 99, '').length, ACHIEVEMENTS.length - NEVER_NEXT.length, '空的类别当没给');
  assert.deepEqual(nextCards(s, 0, {}, 0), []); assert.deepEqual(nextCards(s, 0, {}, -2), []); assert.deepEqual(nextCards(s, 0, {}, NaN), []); assert.equal(nextCards(s, 0, {}, 2.9).length, 2);
  assert.equal(nextCards(s, NaN, null as never, 3).length, 3, '好友数、对象传错了也不抛错');
});

// ── 奖励 ──
test('奖励的说法：钱、称号、摆设，两样的用“＋”连', () => {
  assert.equal(rewardText('gold'), '$200'); assert.equal(rewardText('wage1'), 'Title "Working Stiff"'); assert.equal(rewardText('starter'), 'a potted money tree'); assert.equal(rewardText('rich'), '$1,000 + Title "$100K Club"');
  assert.equal(rewardText('landlord'), '$2,000 + Title "Rent Collector"'); assert.equal(rewardText('door10'), 'a potted plant'); assert.equal(rewardText('eat30'), 'a coffee table'); assert.equal(rewardText('homes5'), 'Title "Toronto Landlord"'); assert.equal(rewardText('wed'), '$520');
  for (const id of ['没有这张卡', '', '__proto__', 'constructor']) assert.equal(rewardText(id), '', id);
  for (const a of ACHIEVEMENTS) {
    const t = rewardText(a.id); assert.ok(t, `${a.id} 没有奖励可说`);
    assert.equal(t.includes('$'), a.reward > 0, a.id); if (a.reward > 0) assert.ok(t.startsWith('$' + a.reward.toLocaleString('en-US')), a.id);
    assert.equal(t.includes('Title "'), !!achTitle(a.id), a.id); if (achTitle(a.id)) assert.ok(t.endsWith(`Title "${achTitle(a.id)}"`), a.id);
    assert.ok(!/\bshare|forward|daily check-in|streak|invite|\blikes?\b|log ?in|\brank|more than|top \d+%/i.test(t), `${a.id} 的奖励里有不该有的字眼：${t}`);
    assert.ok(!/[　-〿㐀-鿿＀-￯]/.test(t), `Chinese or full-width punctuation left in the reward of ${a.id}: ${t}`);
  }
  assert.equal(ACHIEVEMENTS.filter((a) => rewardText(a.id).includes('Title "')).length, Object.keys(ACH_TITLES).length); assert.equal(Object.keys(ACH_TITLES).length, 27);
  assert.equal(rewardText('fish1'), 'a fish tank'); assert.equal(rewardText('fish20'), 'Title "Fishing Nut"');
});

test('用到的每件摆设都有叫法，叫的就是家具表里那一件', () => {
  assert.deepEqual({ ...GIFT_NAMES }, { plant: 'a potted plant', moneytree: 'a potted money tree', teatable: 'a coffee table', fishtank: 'a fish tank' }); assert.equal(Object.getPrototypeOf(GIFT_NAMES), null);
  const gifts = ACHIEVEMENTS.filter((a) => a.gift); assert.equal(gifts.length, 4); assert.deepEqual(gifts.map((a) => a.gift).sort(), Object.keys(GIFT_NAMES).sort(), '留给钓鱼的鱼缸现在有卡送了：每一种叫法都有一张卡在用');
  for (const a of gifts) { const g = a.gift as string; assert.ok(GIFT_NAMES[g], `${a.id} 送的 ${g} 没有叫法`); assert.equal(rewardText(a.id), GIFT_NAMES[g]); }
  for (const [g, name] of Object.entries(GIFT_NAMES)) { assert.ok(FURN[g], `${g} 不在家具表里`); assert.ok(name.toLowerCase().endsWith(FURN[g].name.toLowerCase()), `"${name}」和家具表里的「${FURN[g].name}」对不上`); assert.match(name, /^an? [a-z]/); }
});

// ── 整张卡 ──
test('整张卡：没拿到的、不认识的 id 出不来', () => {
  assert.equal(cardOf('gold', get(), 'Ah Ming'), null, '没拿到');
  const s = st({ ach: ['gold'] });
  for (const id of ['homes5', '没有这张卡', '', '__proto__', 'constructor', 'toString', 'GOLD']) assert.equal(cardOf(id, s, 'Ah Ming'), null, id);
  assert.equal(cardOf(12 as never, s, 'Ah Ming'), null); assert.equal(cardOf('__proto__', st({ ach: ['__proto__', 'constructor'] }), 'Ah Ming'), null, '存档里塞了怪 id 也出不来卡');
});

test('整张卡：每一行的原话', () => {
  const s = st({ ach: ['gold', 'wage1', 'homes5'], tally: tallyWith({ at: { homes5: [211, 20261127], wage1: [0, 20270105] } }) });
  const want: CardModel = { id: 'homes5', tier: 'au', ribbon: 'Gold · Home', icon: '🏘️', name: 'Five Homes', desc: 'All five homes you can buy are in your name', who: 'Ah Ming · Working-Class Roots', when: 'Game day 212 · 2026-11-27', reward: 'Reward: Title "Toronto Landlord"', no: 'Card #3', foot: 'Toronto Days · In-game achievements' };
  assert.deepEqual(cardOf('homes5', s, 'Ah Ming'), want); assert.equal(CARD_FOOT, 'Toronto Days · In-game achievements');
  const wage = cardOf('wage1', s, 'Ah Ming')!; assert.equal(wage.ribbon, 'Bronze · Work'); assert.equal(wage.when, 'Game day 1 · 2027-01-05', '天数从 1 数起，月和日补成两位'); assert.equal(wage.no, 'Card #2'); assert.equal(wage.reward, 'Reward: Title "Working Stiff"');
  const gold = cardOf('gold', s, 'Ah Ming')!; assert.equal(gold.ribbon, 'Bronze · Money'); assert.equal(gold.when, 'Earned earlier', '这一版以前拿到的没有日期，不补、不编'); assert.equal(gold.no, 'Card #1'); assert.equal(gold.reward, 'Reward: $200'); assert.equal(gold.desc, ach('gold').desc);
  assert.equal(cardOf('homes5', st({ ach: ['homes5'], tally: tallyGot(TALLY0(), 'homes5', 33, 20261127) }), 'Ah Ming')!.when, 'Game day 34 · 2026-11-27');
  for (const a of ACHIEVEMENTS) { const c = cardOf(a.id, st({ ach: [...IDS] }), 'Ah Ming')!; assert.equal(c.ribbon, `${TIER_NAME[tierOf(a.id)]} · ${CATS.find((x) => x.id === ACH_META[a.id].cat)!.name}`); assert.equal(c.reward, 'Reward: ' + rewardText(a.id)); assert.equal(c.no, `Card #${IDS.indexOf(a.id) + 1}`); assert.equal(c.foot, CARD_FOOT); }
});

test('整张卡：谁的卡——名字加出身；出身认不出来只有名字；没给名字用存档里的，再没有叫“多漂”', () => {
  const got = (p: Partial<State>, name: string) => cardOf('gold', st({ ach: ['gold'], ...p }), name)!.who;
  for (const [id, o] of Object.entries(ORIGINS)) assert.equal(got({ origin: id }, 'Ah Ming'), `Ah Ming · ${o.name}`);
  assert.equal(got({ origin: '' }, 'Ah Ming'), 'Ah Ming', '老存档没有出身'); assert.equal(got({ origin: 'constructor' }, 'Ah Ming'), 'Ah Ming'); assert.equal(got({ origin: '没有这种出身' }, 'Ah Ming'), 'Ah Ming');
  assert.equal(got({}, ''), '测试 · Working-Class Roots', '没连上服务器：用存档里的名字'); assert.equal(got({}, '   '), '测试 · Working-Class Roots'); assert.equal(got({ name: '' }, ''), 'Newcomer · Working-Class Roots'); assert.equal(got({ name: '' }, undefined as never), 'Newcomer · Working-Class Roots');
  assert.equal(got({}, '  Ah Ming  '), 'Ah Ming · Working-Class Roots'); assert.equal(got({}, '一二三四五六七八九十甲乙丙丁'), '一二三四五六七八九十甲乙 · Working-Class Roots', '名字最多 12 个字');
});

test('整张卡：第几张按拿到的先后数，只数成就表里现在有的，同一张不数两次', () => {
  const s = st({ ach: ['已经撤掉的卡', 'gold', 'gold', '__proto__', 'wage1', 'homes5'] });
  assert.equal(cardOf('gold', s, 'Ah Ming')!.no, 'Card #1'); assert.equal(cardOf('wage1', s, 'Ah Ming')!.no, 'Card #2'); assert.equal(cardOf('homes5', s, 'Ah Ming')!.no, 'Card #3');
});

test('整张卡：真的拿到一张卡以后，日期是存档里记的那一天', () => {
  set({ money: 12000 }); const d0 = cityYmd(Date.now()); assert.deepEqual(checkAchievements(0), ['gold']); const d1 = cityYmd(Date.now());
  const c = cardOf('gold', get(), 'Ah Ming')!, text = (d: number) => `Game day ${dayOf(get().mins) + 1} · ${String(d).slice(0, 4)}-${String(d).slice(4, 6)}-${String(d).slice(6, 8)}`;
  assert.match(c.when, /^Game day 1 · 20\d\d-\d\d-\d\d$/); assert.ok(c.when === text(d0) || c.when === text(d1), c.when); assert.equal(c.no, 'Card #1'); assert.equal(c.who, 'Ah Ming · Working-Class Roots');
});

test('会被截图发出去的字：每一张卡逐张看，没有连续 8 位数字、网址、枫信号、在线、排名、“来多伦多第”，也没有车的品牌', () => {
  let at = TALLY0(); for (const id of IDS) at = tallyGot(at, id, 211, 20261127);
  const brands = Object.values(CAR_NAMES).flatMap((c) => [c[0], c[0].split(' · ')[0]]).filter(Boolean);
  const base = everything(); assert.ok(brands.length >= 2);
  for (const origin of [...Object.keys(ORIGINS), '']) for (const car of [null, ...Object.keys(CAR_NAMES)]) for (const tally of [at, TALLY0()]) {
    const s: State = { ...base, ach: [...IDS], origin, car, tally };
    for (const id of IDS) {
      const c = cardOf(id, s, 'Ah Ming'); if (!c) throw new Error(`${id} 拿到了却出不来卡`);
      for (const [k, t] of Object.entries(c) as [string, string][]) {
        if (k === 'who') continue; /* 名字是玩家自己起的，由服务器的名字规则管 */
        assert.ok(!/\d{8}/.test(t), `${id}.${k} 里有连续 8 位数字：${t}`); assert.ok(!/http|www\./i.test(t), `${id}.${k} 里有网址：${t}`);
        assert.ok(!/MapleChat ID|transfer code|\bonline\b|\brank|Day \d+ in Toronto|more than \d+%|top \d+%/i.test(t), `${id}.${k} 里有不该出游戏的字眼：${t}`);
        assert.ok(!/[　-〿㐀-鿿＀-￯]/.test(t), `Chinese or full-width punctuation left in ${id}.${k}: ${t}`);
        for (const b of brands) assert.ok(!t.includes(b), `${id}.${k} 里有车的品牌「${b}":${t}`);
        assert.equal(shareLeak(t), false, `${id}.${k} 过不了分享卡的那道检查：${t}`);
      }
      assert.match(c.when, tally === at ? /^Game day 212 · 2026-11-27$/ : /^Earned earlier$/); assert.ok(!c.who.includes('MapleChat ID'));
    }
  }
});

// ── 称号 ──
test('戴着的称号：没戴用经验称号；戴的卡没拿到、没有称号、不认识，都不算；拿到了又带称号才算', () => {
  assert.equal(wornId(get()), ''); assert.equal(shownTitle(get()), TITLES[0][1]); assert.equal(shownTitle(st({ xp: 20 })), 'Worker'); assert.equal(shownTitle(st({ xp: 20 })), titleOf(20));
  const wear = (id: string, got: string[], xp = 20) => st({ xp, ach: got, tally: tallyWith({ wear: id }) });
  assert.equal(wornId(wear('homes5', [])), '', '戴的卡不在拿到的里面'); assert.equal(shownTitle(wear('homes5', [])), 'Worker');
  assert.equal(wornId(wear('gold', ['gold'])), '', '“第一桶金”不带称号'); assert.equal(shownTitle(wear('gold', ['gold'])), 'Worker');
  assert.equal(wornId(wear('homes5', ['gold', 'homes5'])), 'homes5'); assert.equal(shownTitle(wear('homes5', ['gold', 'homes5'])), 'Toronto Landlord'); assert.equal(shownTitle(wear('homes5', ['homes5'], 9999)), 'Toronto Landlord', '戴着的盖过经验称号');
  assert.equal(shownTitle(wear('rich', ['rich'])), '$100K Club', '老卡配的称号也能戴');
  for (const id of ['__proto__', 'constructor', 'HOMES5', '没有这张卡', '']) { assert.equal(wornId(wear(id, [id, 'homes5'])), '', id); assert.equal(shownTitle(wear(id, [id, 'homes5'])), 'Worker', id); }
  const old = { ...get(), xp: 20 } as unknown as Record<string, unknown>; delete old.tally; assert.equal(wornId(old as unknown as State), ''); assert.equal(shownTitle(old as unknown as State), 'Worker', '这一版以前的存档没有累计数');
  assert.equal(shownTitle({ ...get(), xp: 20, tally: 'x' } as unknown as State), 'Worker');
});

test('戴着的称号：走存档真正的那条路——拿到“第一份工资”、戴上、摘下', () => {
  set({ tally: { ...get().tally, n: { shift: 1 } } }); assert.ok(checkAchievements(0).includes('wage1')); assert.equal(shownTitle(get()), titleOf(get().xp));
  set({ tally: tallyWear(get().tally, 'wage1') }); assert.equal(wornId(get()), 'wage1'); assert.equal(shownTitle(get()), 'Working Stiff');
  set({ tally: tallyWear(get().tally, '') }); assert.equal(wornId(get()), ''); assert.equal(shownTitle(get()), titleOf(get().xp));
  for (const id of Object.keys(ACH_TITLES)) assert.equal(shownTitle(st({ ach: [id], tally: tallyWith({ wear: id }) })), ACH_TITLES[id], id);
});

test('称号别人看不看得到：实时服务器重启之前是“看不到”，卡上那句话不能说别人看得到', () => { assert.equal(TITLE_PUBLIC, false); });

// ── 钓鱼的两张 ──
test('钓鱼的两张：开竿是铜卡、送一个风水鱼缸；钓鱼佬是银卡、给称号；进度只数上岸的鱼，卡上每一行的原话', () => {
  assert.deepEqual({ ...ACH_META.fish1 }, { cat: 'fish', tier: 'cu' }); assert.deepEqual({ ...ACH_META.fish20 }, { cat: 'fish', tier: 'ag' });
  assert.deepEqual(progOf('fish1', withN({ trash: 5 }), 0, {}), [0, 1], '杂物不算鱼'); assert.deepEqual(progOf('fish20', withN({ fish: 7, trash: 30 }), 0, {}), [7, 20]);
  assert.deepEqual(progOf('fish20', withN({ fish: 64 }), 0, {}), [20, 20], '多钓的不往上涨');
  const s = st({ ach: ['wage1', 'fish1', 'fish20'], tally: tallyWith({ n: { fish: 20 }, at: { fish1: [4, 20261127] } }) });
  assert.deepEqual(cardOf('fish1', s, 'Ah Ming'), { id: 'fish1', tier: 'cu', ribbon: 'Bronze · Fishing', icon: '🎣', name: 'First Cast', desc: 'Catch your first fish', who: 'Ah Ming · Working-Class Roots', when: 'Game day 5 · 2026-11-27', reward: 'Reward: a fish tank', no: 'Card #2', foot: CARD_FOOT });
  const big = cardOf('fish20', s, 'Ah Ming')!; assert.equal(big.ribbon, 'Silver · Fishing'); assert.equal(big.reward, 'Reward: Title "Fishing Nut"'); assert.equal(big.when, 'Earned earlier'); assert.equal(big.no, 'Card #3');
  assert.equal(shownTitle({ ...s, tally: tallyWith({ n: { fish: 20 }, wear: 'fish20' }) }), 'Fishing Nut'); assert.equal(wornId({ ...s, tally: tallyWith({ wear: 'fish1' }) }), '', '开竿没有称号，戴不上');
  /* 刚落地的人：钓鱼这一类的“下一张”是开竿，全局的头三张不变（没抛过竿的人不被催去钓鱼） */
  assert.deepEqual(nextCards(get(), 0, {}, 1, 'fish'), [{ id: 'fish1', now: 0, need: 1 }]); assert.ok(!nextCards(get(), 0, {}).some((c) => c.id.startsWith('fish')));
});

// ── 全城有多少家店和场所 ──
test('全城的店和场所：够“进过 100 家”那张卡；每一家都有卡、片区是真的、键记得进存档；数的是场所不是门', () => {
  /* 2026-11-27: the top door card asks for DOOR_GOALS[2] places (36, was 100) — the city has to have at least that many */
  const all = allDoors(); assert.equal(doorTotal(), all.length); assert.ok(doorTotal() >= DOOR_C, `全城只有 ${doorTotal()} 家，“进过 ${DOOR_C} 家”那张卡拿不到`); assert.equal(new Set(all).size, all.length, '同一家不数两次');
  for (const k of all) { const i = k.indexOf(':'), d = k.slice(0, i), p = k.slice(i + 1); assert.ok(Object.prototype.hasOwnProperty.call(DISTRICTS, d), `${k} 的片区不是真的`); assert.ok(PLACE_DEFS[p], `${k} 没有场所的卡，进不去`); assert.ok(('in:' + k).length <= TALLY_KEY_LEN, `in:${k} 太长，记不进存档`); }
  /* 各种来路都数到了：街上的店、立牌的钓台、街口的招工栏、只能从屋里走进去的安检口和登机口、地标的主场所、地标楼里别的场所、地标上的地铁口 */
  /* 2026-11-27: the sources that still exist — a shop on a street, the fishing deck on a signpost, the airport halls reached only from indoors, a kept landmark's own place.
     Job boards (`board` is always null), a landmark's other places and the metro signpost in a landmark are gone, and so are the retired landmarks */
  for (const k of ['village:store', 'bay:fishing', 'airport:checkin', 'airport:security', 'airport:gate', 'chunsun:sp_chunsun', 'szu:trip_szu', 'hospital:clinic']) assert.ok(all.includes(k), `少了 ${k}`);
  for (const k of ['village:jobs', 'lizhi:sp_lizhi', 'guomao:trip_guomao', 'guomao:tradejobs', 'pingan:metro', 'chunsun:metro', 'yantian:seafood']) assert.ok(!all.includes(k), `${k} is closed now, it must not be counted`);
  /* The gold jewellers in Little India have three doors in the untrimmed street: one stays a door, and it is one place (was: the three seafood doors, closed now) */
  assert.equal(RAW_STREETS.shuibei().blds.filter((b) => b.place === 'goldmkt').length, 3); assert.equal(LAYOUTS.shuibei().blds.filter((b) => b.place === 'goldmkt').length, 1); assert.equal(all.filter((k) => k === 'shuibei:goldmkt').length, 1);
  /* 名单正好是这四样，不多不少：楼上挂着的场所、立牌的场所、街口的招工栏（走近了进的是“招聘广告栏”）、只能从别的屋里走进去的 */
  const want = new Set<string>(), onBld = new Set<string>(); let doors = 0;
  for (const [d, make] of Object.entries(LAYOUTS)) { const L = make(); for (const b of L.blds) if (b.place) { doors++; want.add(d + ':' + b.place); onBld.add(d + ':' + b.place); } for (const p of Object.keys(L.placeAt || {})) want.add(d + ':' + p); if (L.board) want.add(d + ':jobs'); for (const p of linkOnly(d)) want.add(d + ':' + p); }
  /* 2026-11-27: after trimming every shop has exactly one door on its street (it used to be "fewer places than doors") */
  assert.deepEqual([...all].sort(), [...want].sort()); assert.equal(onBld.size, doors, `街上有 ${doors} 个门，挂着的场所有 ${onBld.size} 家：现在一家店只留一个门`);
  all.length = 0; assert.ok(allDoors().length >= DOOR_C, '给出去的是抄件，改了不影响下一次');
  assert.equal(doorLine(), `The city now has ${doorTotal()} shops and venues.`); assert.match(doorLine(), /^The city now has [1-9]\d+ shops and venues\.$/);
});

test('照着这张名单真的一家一家进：存档里记上的就是这些键；进到第 100 家，“没有我没进过的门”到手', () => {
  const all = allDoors(), enter = (k: string) => { const i = k.indexOf(':'); set({ mode: 'street', district: k.slice(0, i) as District, panel: null }); enterPlace(k.slice(i + 1)); };
  /* 2026-11-27: the top card is reached at DOOR_GOALS[2] = 36 places (was 100) */
  const N = DOOR_C; assert.ok(all.length >= N);
  for (const k of all.slice(0, N - 1)) { enter(k); assert.equal(get().tally.n['in:' + k], 1, `进了 ${k}，存档里没记上`); }
  assert.equal(doorsOf(get()), N - 1); assert.deepEqual(progOf('door100', get(), 0, {}), [N - 1, N]); assert.ok(!checkAchievements(0).includes('door100'));
  enter(all[0]); assert.equal(doorsOf(get()), N - 1, '同一家再进一次不多算');
  enter(all[N - 1]); assert.equal(doorsOf(get()), N); assert.deepEqual(progOf('door100', get(), 0, {}), [N, N]); assert.ok(checkAchievements(0).includes('door100'));
  for (const id of ['door10', 'door40', 'door100']) { assert.ok(get().ach.includes(id), id); assert.match(cardOf(id, get(), 'Ah Ming')!.when, /^Game day \d+ · 20\d\d-\d\d-\d\d$/); }
  assert.equal(get().owned.plant, 1, '“见门就进”送的那盆绿植在库存里');
  for (const k of all.slice(N)) enter(k);
  assert.equal(doorsOf(get()), Math.min(all.length, TALLY_CAP.in), '全城的门都进一遍：记到存档的上限为止');
});

// ── 文件的规矩 ──
test('这个文件只读存档：不改存档、不发钱、不弹提示、不碰浏览器，也不引分享面板', () => {
  const src = readFileSync(join(import.meta.dirname, 'achCards.ts'), 'utf8'), code = src.split('\n').filter((l) => !l.trim().startsWith('//') && !l.trim().startsWith('*') && !l.trim().startsWith('/*')).join('\n');
  const fromStore = src.split('\n').filter((l) => /from '\.\/store'/.test(l)); assert.equal(fromStore.length, 1); assert.equal(fromStore[0], "import { ACHIEVEMENTS, dayOf, worthOf, type State } from './store';");
  for (const w of ['shareUi', 'achUi', 'window', 'document', 'localStorage', 'Math.random', 'Date.now', 'toast(', 'pay(']) assert.ok(!code.includes(w), `achCards.ts 里不该有 ${w}`);
  assert.ok(!/\r/.test(src), '新文件是 LF');
});

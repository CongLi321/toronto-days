// 累计数和新成就卡接进存档以后的测试（store.ts 里那 14 处单行改动，见成就规格的 C3）。运行：npx tsx --test app/achStore.test.ts
// store.ts 没接好之前这个文件是红的（存档里还没有 tally、成就表还是 34 张）——那是在等总装，不是这里写错了。
// 累计数的算术在 tally.test.ts，新卡的条件在 achNew.test.ts；这里只查“真的做了那件事，存档里就记上了”。
import { workCalendar } from './workdayFixture';
import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import {
  ACHIEVEMENTS, advance, checkAchievements, claimBonus, claimMission, cleanSave, createCharacter, dayOf, eat, enterPlace, exportSave, finishShift, get, go, importSave, order, resetGame, set, takeJob, work, worthOf,
  type District, type State,
} from './store';
import { DISTRICTS, FOODS, PLACE_DEFS } from './data';
import { TALLY0, TALLY_CAP, TALLY_KEYS_MAX, cityYmd, tallyGot, tallyOk, tallyWear, type Tally } from './tally';
import { doorsOf, eatenOf, fishOf, newCards, shiftsOf } from './achNew';
import { shownTitle } from './achCards';
import { FIGHT } from './fishing';
import { binJunk, castLine, closeFish, fishNow, freeFish, openFish, strike, tickFish } from './fishUi';

/** 老的 34 张，加上新的 23 张（今晚的 21 张、钓鱼的两张）。以后再加卡改这里；成就一共几张不在别处写死，一律看 ACHIEVEMENTS.length */
const OLD_N = 34, NEW_N = 23;

type S = State & { tally: Tally };
/** 现在的存档（带着累计数那个字段） */
const now = (): S => get() as S;
const realRandom = Math.random;
beforeEach(() => { resetGame(); Math.random = () => 0.9; createCharacter({ name: '测试', look: 0, traits: [], dream: 'house', start: 'baishizhou' }); Math.random = realRandom; });
/** 吃饱睡好、今天没有停工的事：这样才上得了班 */
const fed = () => set({ hunger: 95, energy: 95, fun: 30, social: 30, hygiene: 30, bladder: 95, sick: null, event: { day: 0, id: null } });
const REAL_FOODS = Object.keys(FOODS).filter((id) => id !== 'med');

test('新角色：累计数是空的，一张卡都没有；手里 $12,000 时正好只有「第一桶金」', () => {
  assert.equal(get().origin, 'poor'); assert.deepEqual(now().tally, TALLY0());
  assert.deepEqual(checkAchievements(0), []); assert.deepEqual(now().tally.at, {});
  set({ money: 12000 }); assert.deepEqual(checkAchievements(0), ['gold']); assert.deepEqual(Object.keys(now().tally.at), ['gold'], '老卡从这一版起也记日期');
});

test('成就表：老的 34 张在前、新卡接在后面（钓鱼的两张在最后）；奖金加起来还是 $15,370', () => {
  assert.equal(ACHIEVEMENTS.length, OLD_N + NEW_N); assert.deepEqual(ACHIEVEMENTS.slice(-2).map((a) => a.id), ['fish1', 'fish20']);
  assert.equal(new Set(ACHIEVEMENTS.map((a) => a.id)).size, ACHIEVEMENTS.length, 'id 不能重复');
  assert.deepEqual(ACHIEVEMENTS.slice(OLD_N).map((a) => a.id), newCards({ worthOf }).map((c) => c.id));
  assert.equal(ACHIEVEMENTS.reduce((a, c) => a + c.reward, 0), 15370, '新卡一分钱不发，谁给新卡加了奖金这里会叫');
  assert.equal(ACHIEVEMENTS.slice(0, OLD_N).reduce((a, c) => a + c.reward, 0), 15370);
});

test('上完一个班记一次；拿到「第一份工资」不发钱，记下是哪天拿到的', t => {
  const nextDay = workCalendar(t);
  advance(2 * 1440, { rest: true }); fed(); takeJob('flyer'); assert.equal(get().job, 'flyer');
  assert.equal(now().tally.n.shift, undefined); work(); assert.ok(get().shift, '应该进入上班状态'); assert.equal(now().tally.n.shift, undefined, '班还没上完不记');
  finishShift(null); assert.equal(now().tally.n.shift, 1); assert.equal(shiftsOf(get()), 1);
  const money = get().money, rows = get().ledger.length, d0 = cityYmd(Date.now());
  assert.deepEqual(checkAchievements(0), ['wage1']); const d1 = cityYmd(Date.now());
  assert.equal(get().money, money, '新卡不发钱'); assert.equal(get().ledger.length, rows, '流水里不多一行'); assert.ok(!get().ledger.some((l) => l.note.includes('First Paycheque')));
  const at = now().tally.at.wage1; assert.ok(Array.isArray(at) && at.length === 2);
  assert.equal(at[0], dayOf(get().mins)); assert.equal(at[0], 2, '游戏里第几天（从 0 数）'); assert.match(String(at[1]), /^20\d{6}$/); assert.ok(at[1] === d0 || at[1] === d1, '现实里的北京日期');
  nextDay(); fed(); work(); finishShift(null); assert.equal(now().tally.n.shift, 2); assert.deepEqual(checkAchievements(0), [], '同一张卡不会拿第二次'); assert.deepEqual(now().tally.at.wage1, at, '日期是第一次的');
  set({ jobShifts: 0 }); checkAchievements(0); assert.ok(get().ach.includes('wage1'), '拿到的卡不收回');
});

test('吃一样东西记一次：店里吃的当场记，外卖送到了才记；钱不够、没有这样东西不记', () => {
  eat('rice'); eat('rice'); assert.equal(now().tally.n['eat:rice'], 2);
  order('rice'); assert.equal(now().tally.n['eat:rice'], 2, '下了单还没吃到'); advance(30); assert.equal(now().tally.n['eat:rice'], 3);
  assert.equal(eatenOf(get()), 1, '同一样吃三次只算一种');
  eat('med'); assert.equal(now().tally.n['eat:med'], 1); assert.equal(eatenOf(get()), 1, '感冒药不算吃的');
  eat('不存在'); assert.equal(Object.keys(now().tally.n).length, 2);
  set({ money: 5 }); eat('changfen'); assert.equal(now().tally.n['eat:changfen'], undefined, '钱不够没吃成，不记');
});

test('进一扇门记一次：同一扇门进两次只算一家，另一个片区的同一种店是另一家', () => {
  go('street', 'village'); enterPlace('store'); enterPlace('store');
  assert.equal(now().tally.n['in:village:store'], 2); assert.equal(doorsOf(get()), 1);
  go('street', 'hqb'); enterPlace('store'); assert.equal(now().tally.n['in:hqb:store'], 1); assert.equal(doorsOf(get()), 2);
});

test('把今日任务三个都领了再领全清奖，记一天；同一天再点不重复记；没领完不记', () => {
  const d = get().daily; assert.equal(d.ids.length, 3);
  claimBonus(); assert.equal(now().tally.n.clear, undefined, '一个都没做');
  set({ daily: { ...d, done: [...d.ids] } }); claimMission(d.ids[0]); claimMission(d.ids[1]); claimBonus(); assert.equal(now().tally.n.clear, undefined, '只领了两个');
  claimMission(d.ids[2]); claimBonus(); assert.equal(now().tally.n.clear, 1); claimBonus(); assert.equal(now().tally.n.clear, 1, '同一天再调一次还是 1');
  advance(1440, { rest: true }); const e = get().daily; assert.notEqual(e.day, d.day);
  set({ daily: { ...e, done: [...e.ids] } }); for (const id of e.ids) claimMission(id); claimBonus(); assert.equal(now().tally.n.clear, 2, '第二天清完再记一天');
});

test('新手任务做完：拿到「站稳脚跟」，家具库存里多一盆发财树，钱不变', () => {
  set({ starter: { step: 20, ready: false } }); const money = get().money;
  assert.deepEqual(checkAchievements(0), ['starter']); assert.equal(get().owned.moneytree, 1); assert.equal(get().money, money);
  assert.ok(!get().ledger.some((l) => l.note === '成就：站稳脚跟'), '流水里没有这一笔');
  assert.deepEqual(checkAchievements(0), [], '不会发第二次'); assert.equal(get().owned.moneytree, 1);
});

test('真的进过 10 家店：送一盆绿植，库存里本来有的不受影响', () => {
  set({ owned: { plant: 2 } }); go('street', 'village');
  const places = Object.keys(PLACE_DEFS).slice(0, 10); for (const p of places.slice(0, 9)) enterPlace(p);
  assert.equal(doorsOf(get()), 9); assert.ok(!checkAchievements(0).includes('door10')); assert.equal(get().owned.plant, 2);
  enterPlace(places[9]); assert.ok(checkAchievements(0).includes('door10')); assert.equal(get().owned.plant, 3); assert.ok(now().tally.at.door10);
});

test('真的花钱吃过 30 种：送一张功夫茶台', () => {
  set({ money: 99999 }); for (const id of REAL_FOODS.slice(0, 30)) { set({ hunger: 10 }); eat(id); }
  assert.equal(eatenOf(get()), 30); const got = checkAchievements(0);
  assert.ok(got.includes('eat10') && got.includes('eat30'), got.join(',')); assert.equal(get().owned.teatable, 1);
});

/* 钓鱼面板（fishUi.ts）真的走一竿：抛竿 → 浮漂沉下去 0.1 秒后提竿 → 指针低于绿段中间就按住、高了就松开 → 上岸。
   pick 定咬钩的是什么（白天 0.6 是一条鱼，0.99 是杂物）。时间都是传进去的毫秒数，不等真的钟 */
let T = 1_000_000;
const seq = (...xs: number[]) => { let i = 0; return () => xs[i++ % xs.length]; };
function landOne(pick: number): void {
  openFish(); assert.equal(castLine(T, seq(pick, 0.5, 0.5, 0.5)), true, '抛得了竿');
  let t = T + (fishNow().cast!.wait + 0.1) * 1000; assert.equal(strike(t, seq(0.5)), 'ok');
  const mid = (FIGHT.green[0] + FIGHT.green[1]) / 2;
  for (let i = 0; i < 5000 && fishNow().step === 'fight'; i++) { t += 20; tickFish(t, fishNow().fight!.tension < mid, seq(0.5)); }
  assert.equal(fishNow().step, 'landed', '上岸了'); T += 100_000;
}

test('真的钓上一条鱼：拿到「开竿」，家具库存里多一个风水鱼缸，钱不变；先钓上来的旧拖鞋不算鱼', () => {
  closeFish(); set({ money: 100, mins: 10 * 60, panel: 'fishing' });
  landOne(0.99); assert.equal(fishNow().c?.len, null, '这一竿是杂物'); assert.equal(binJunk(), true);
  assert.equal(fishOf(get()), 0); assert.equal(now().tally.n.trash, 1); assert.deepEqual(checkAchievements(0), [], '杂物不算鱼');
  landOne(0.6); assert.ok(fishNow().c?.len, '这一竿是一条鱼'); assert.equal(now().tally.n.fish, 1); assert.equal(fishOf(get()), 1);
  const money = get().money, rows = get().ledger.length;
  assert.deepEqual(checkAchievements(0), ['fish1']); assert.equal(get().owned.fishtank, 1, '鱼缸进了家具库存');
  assert.equal(get().money, money, '新卡不发钱'); assert.equal(get().ledger.length, rows, '流水里不多一行'); assert.equal(now().tally.at.fish1[0], dayOf(get().mins), '记下是游戏里哪天拿到的');
  assert.deepEqual(checkAchievements(0), [], '不会发第二次'); assert.equal(get().owned.fishtank, 1);
  assert.equal(freeFish(), true); closeFish();
});

test('钓到第 20 条：拿到「钓鱼佬」，鱼缸不再送；称号戴得上', () => {
  closeFish(); set({ money: 100, mins: 10 * 60, panel: 'fishing', tally: { ...now().tally, n: { fish: 19, 'fish:palm': 19 } } } as Partial<S>);
  assert.deepEqual(checkAchievements(0), ['fish1'], '19 条只够开竿'); assert.equal(get().owned.fishtank, 1);
  landOne(0.6); assert.equal(now().tally.n.fish, 20);
  assert.deepEqual(checkAchievements(0), ['fish20']); assert.equal(get().owned.fishtank, 1, '鱼缸只送一次'); assert.ok(now().tally.at.fish20);
  set({ tally: tallyWear(now().tally, 'fish20') } as Partial<S>); assert.equal(shownTitle(get()), 'Fishing Nut');
  assert.equal(freeFish(), true); closeFish();
});

test('老存档第一次进来：一次补上好几张，每张都记了日期', () => {
  set({ hukou: true, edu: 2, shebao: 12, permit: true, ebike: 2, quota: true });
  const got = checkAchievements(5); for (const id of ['hukou', 'degree', 'iron', 'permit', 'ebike', 'friends', 'quota', 'wage1', 'shift30']) assert.ok(got.includes(id), id);
  assert.ok(!got.includes('shift100'), '交了 12 个月CPP是 72 个班，还不到 100');
  assert.deepEqual(Object.keys(now().tally.at).sort(), [...got].sort()); assert.deepEqual(get().ach, got);
  for (const id of got) assert.equal(now().tally.at[id][0], dayOf(get().mins), id);
});

test('存档导出再导入，累计数原样回来；坏的累计数读档时丢掉；这一版以前的存档从零记起', () => {
  eat('rice'); go('street', 'village'); enterPlace('store');
  set({ tally: tallyWear(tallyGot(now().tally, 'wage1', 3, 20261127), 'wage1') } as Partial<S>);
  const before = now().tally, json = exportSave(); assert.ok(json.includes('"tally"')); assert.ok(tallyOk(before));
  assert.deepEqual(before, { n: { 'eat:rice': 1, 'in:village:store': 1 }, at: { wage1: [3, 20261127] }, wear: 'wage1' });
  resetGame(); assert.deepEqual(now().tally, TALLY0()); assert.equal(importSave(json), true); assert.deepEqual(now().tally, before);
  const good = JSON.parse(json) as Record<string, unknown>, clean = (o: unknown) => cleanSave(o) as Partial<S>;
  assert.deepEqual(clean(good).tally, before);
  assert.equal(clean({ ...good, tally: 'x' }).tally, undefined); assert.equal(clean({ ...good, tally: { n: { a: -1 }, at: {}, wear: '' } }).tally, undefined);
  assert.equal(clean({ ...good, tally: [] }).tally, undefined); assert.equal(clean({ ...good, tally: { n: {}, at: {}, wear: 'NOT A CARD ID' } }).tally, undefined);
  const old = { ...good }; delete old.tally; assert.equal('tally' in clean(old), false);
  resetGame(); assert.equal(importSave(JSON.stringify(old)), true); assert.deepEqual(now().tally, TALLY0(), '以前没记的不补、不编');
});

test('重新开始：累计数清空', () => {
  eat('rice'); set({ money: 12000 }); checkAchievements(0); assert.notDeepEqual(now().tally, TALLY0());
  resetGame(); assert.deepEqual(now().tally, TALLY0()); assert.deepEqual(get().ach, []);
});

test('乱进 500 次门：键不超过 440 个，门最多记 240 扇，存档离云端的 80,000 个字符还远', () => {
  let x = 20261127; const rnd = () => (x = (x * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff;
  const ds = Object.keys(DISTRICTS) as District[], ps = Object.keys(PLACE_DEFS);
  for (let i = 0; i < 500; i++) { set({ mode: 'street', district: ds[Math.floor(rnd() * ds.length)] }); enterPlace(ps[Math.floor(rnd() * ps.length)]); }
  const t = now().tally; assert.ok(Object.keys(t.n).length <= TALLY_KEYS_MAX); assert.equal(TALLY_KEYS_MAX, 440);
  assert.equal(doorsOf(get()), TALLY_CAP.in, '500 次里不同的门远多于 240 扇，记到上限为止'); assert.ok(tallyOk(t));
  for (const v of Object.values(t.n)) assert.ok(Number.isInteger(v) && v >= 1);
  assert.ok(exportSave().length < 80000, `存档 ${exportSave().length} 个字符`);
});

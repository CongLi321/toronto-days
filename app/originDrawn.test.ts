// 出身由抽签页交进来（createCharacter 的第三个参数 drawn），不再藏在“开始多漂”里现抽；
// 另外，“第一桶金”“十万元户”只算自己挣的，家里给的不算（headStart.ts）。
// 这个文件要等 store.ts 接上这两处才会全绿：createCharacter 多收一个 drawn；成就表里那两行减掉 headStart。
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { HOMES, STARTS } from './data';
import { ORIGINS, ORIGIN_ORDER } from './origins';
import { startCashOf } from './originCard';
import { headStart } from './headStart';
import { ACHIEVEMENTS, checkAchievements, createCharacter, dayOf, exportSave, importSave, get, resetGame, set, worthOf } from './store';

const realRandom = Math.random;
/** 建一个角色：drawn 是交进来的签，r 是这期间 Math.random 回的数（0.9 会抽到白手起家，0.05 家里有点底，0.11 家里有矿） */
function born(drawn: string | undefined, r = 0.9, start = 'baishizhou', fixed = false) {
  resetGame(); Math.random = () => r; try { createCharacter({ name: 'Xiao Chen', look: 0, traits: [], dream: 'house', start }, fixed, drawn); } finally { Math.random = realRandom; }
  return get();
}
/** 把身家摆成正好这么多（别的钱都清零），再看这一下新拿到哪些成就 */
function at(worth: number): string[] { set({ money: worth + (get().debt?.amt || 0), bank: 0 }); assert.equal(worthOf(), worth, '身家没摆对'); return checkAchievements(0); }
const ach = (id: string) => ACHIEVEMENTS.find((a) => a.id === id)!;

test('给了签就按这支签开局：传家里有矿，随机数是 0.9 也是家里有矿、$60,000、住安大略湖', () => {
  const s = born('wealthy', 0.9, 'bunk'), day = dayOf(s.mins);
  assert.equal(s.origin, 'wealthy'); assert.equal(s.money, 60000); assert.equal(s.home, 'bay'); assert.equal(s.rent, HOMES.bay.rent); assert.equal(s.rentDay, day + 28); assert.equal(s.debt, null);
  assert.ok(s.created); assert.ok(s.sms.some((m) => m.from === ORIGINS.wealthy.sms[0] && m.text === ORIGINS.wealthy.sms[1]), '家里的第一条短信照发');
  for (const id of ORIGIN_ORDER) for (const r of [0, 0.05, 0.11, 0.3, 0.45, 0.9, 0.999999]) assert.equal(born(id, r).origin, id, `交进来的是 ${id}，随机数 ${r} 不该管用`);
  for (const id of ORIGIN_ORDER) {
    const s = born(id), gift = ORIGINS[id].gift;
    assert.equal(s.owned[gift], 1);
    createCharacter({ name: 'Retry', look: 0, traits: [], dream: 'house', start: 'bunk' }, false, id);
    assert.equal(get().owned[gift], 1);
  }
  /* 这支签带的东西一样不少：背债的有债和银行的短信，应届的有学历和底子 */
  const d = born('debt', 0.05, 'bunk'); assert.deepEqual(d.debt, { amt: 3000, due: dayOf(d.mins) + 14 }); assert.ok(d.sms.some((m) => m.from === 'Bay Street Bank' && m.text.includes('3000'))); assert.equal(d.money, 1800);
  const g = born('grad', 0.05, 'qinghu'); assert.equal(g.edu, 1); assert.equal(g.skills.code, 1.5); assert.equal(g.skills.talk, 1); assert.equal(g.money, STARTS.qinghu.cash + 4000); assert.equal(g.home, 'qinghu');
});

test('认不出的签不算数，照旧按随机数抽；不给签的时候和原来完全一样', () => {
  for (const bad of ['', 'toString', 'constructor', '__proto__', 'hasOwnProperty', '不存在', 'WEALTHY', ' wealthy']) {
    assert.equal(born(bad, 0.9).origin, 'poor', JSON.stringify(bad)); assert.equal(born(bad, 0.05).origin, 'rich', JSON.stringify(bad)); assert.equal(born(bad, 0.11).origin, 'wealthy', JSON.stringify(bad));
  }
  assert.equal(born(undefined, 0.9).origin, 'poor'); assert.equal(born(undefined, 0.05).origin, 'rich'); assert.equal(born(undefined, 0.3).origin, 'grad');
  const s = born(undefined, 0.05, 'bunk'); assert.equal(s.money, 16000); assert.equal(s.home, 'shangsha');
});

test('试玩的固定开局压过交进来的签：不管给什么签，都是白手起家', () => {
  for (const id of ORIGIN_ORDER) for (const start of Object.keys(STARTS)) {
    const s = born(id, 0.05, start, true);
    assert.equal(s.origin, 'poor', id); assert.equal(s.money, STARTS[start].cash); assert.equal(s.home, STARTS[start].home); assert.equal(s.debt, null); assert.equal(s.edu, 0);
  }
});

test('签面上写的起步现金就是建好角色时手里的钱：五种签乘三个落脚点', () => {
  for (const id of ORIGIN_ORDER) for (const start of Object.keys(STARTS)) {
    const s = born(id, 0.9, start), home = ORIGINS[id].home ?? STARTS[start].home;
    assert.equal(s.origin, id); assert.equal(s.money, startCashOf(id, start), `${id} 在 ${start}`);
    assert.equal(s.home, home); assert.equal(s.rent, HOMES[home].rent); assert.equal(s.rentDay, dayOf(s.mins) + ORIGINS[id].rentDays);
  }
});

test('刚建好角色：哪种出身都没有白拿的成就，家里有矿也一样', () => {
  const s = born('wealthy'); assert.equal(worthOf(), 60000);
  assert.deepEqual(checkAchievements(0), [], '家里有矿一落地身家就过万，但那是家里给的'); assert.equal(get().money, 60000, '一分钱奖励也没拿'); assert.deepEqual(get().ach, []); assert.equal(s.origin, 'wealthy');
  for (const id of ORIGIN_ORDER) { const m = born(id).money; assert.deepEqual(checkAchievements(0), [], id); assert.equal(get().money, m); }
});

test('第一桶金只算自己挣的：家里给的那笔要先减掉；白手起家和老存档跟原来一样', () => {
  assert.equal(ach('gold').desc, 'Save $10,000 on your own (family money doesn\'t count)'); assert.equal(ach('gold').reward, 200);
  /* 白手起家攒到 $12,000：照样拿到，奖金照发 */
  born('poor'); set({ money: 12000 }); const m = get().money;
  assert.deepEqual(checkAchievements(0), ['gold']); assert.equal(get().money, m + 200); assert.deepEqual(checkAchievements(0), [], '不会发第二次');
  /* 每种出身：差一块钱不给，够了就给。线在 10,000 加上家里给的 */
  for (const id of ORIGIN_ORDER) {
    const line = 10000 + headStart(id);
    born(id); assert.ok(!at(line - 1).includes('gold'), `${id} 身家 ${line - 1}：还差一块`);
    born(id); assert.ok(at(line).includes('gold'), `${id} 身家 ${line}：够了`);
  }
  born('wealthy'); assert.ok(!at(69999).includes('gold')); born('wealthy'); assert.ok(at(70000).includes('gold'));
  born('rich', 0.9, 'bunk'); assert.ok(!at(25999).includes('gold')); born('grad'); assert.ok(!at(13999).includes('gold'));
  /* 老存档没有出身：线还是 10,000 */
  born('poor'); set({ origin: '' }); assert.ok(!at(9999).includes('gold')); assert.ok(at(10000).includes('gold'));
  born('poor'); set({ origin: 'toString' }); assert.ok(at(10000).includes('gold'), '认不出的出身按 0 减');
});

test('十万元户同一个口径：家里有矿要到 $160,000，白手起家还是 $100,000', () => {
  assert.equal(ach('rich').desc, 'Save $100,000 on your own (family money doesn\'t count)'); assert.equal(ach('rich').reward, 1000);
  /* 第一桶金先记成拿过了：不然它那 $200 奖金会在同一次检查里把身家顶过线，量不准 */
  for (const id of ORIGIN_ORDER) {
    const line = 100000 + headStart(id);
    born(id); set({ ach: ['gold'] }); assert.ok(!at(line - 1).includes('rich'), `${id} 身家 ${line - 1}：还差一块`);
    born(id); set({ ach: ['gold'] }); assert.deepEqual(at(line), ['rich'], `${id} 身家 ${line}：够了`); assert.equal(get().money, line + (get().debt?.amt || 0) + 1000, '奖金 $1,000 照发');
  }
  born('wealthy'); set({ ach: ['gold'] }); assert.ok(!at(159999).includes('rich'));
  born('wealthy'); const got = at(160000); assert.ok(got.includes('rich') && got.includes('gold'), '一次过两条线，两张都给');
  born('poor'); assert.ok(at(100000).includes('rich'));
});

test('savings milestones use the grant received in this life, including restored pre-increase saves', () => {
  born('wealthy');
  const current = exportSave();
  const legacy = JSON.parse(current);
  delete legacy.familyGrant;
  legacy.money = 40000;
  assert.ok(importSave(JSON.stringify(legacy)));
  assert.equal(get().money, 40000);
  assert.ok(ach('gold').ok(get(), 0, {}));
  assert.ok(importSave(current));
  assert.equal(get().money, 60000);
  assert.equal(get().familyGrant, 60000);
  assert.equal(ach('gold').ok(get(), 0, {}), false);
});

// 在水牛城点了去别处：第二下过境收钱，紧跟着弹“怎么去”的单子——那句「过境回多伦多：-$45」被单子整个盖住（look-3-move 第 4 条）。
// 现在单子上「从 圣劳伦斯市场 出发」那一行后面写着过境的钱（moveDo.ts 的 borderLine / borderNote，TravelSheet.tsx 读）。
// 对着真的存档走，起手照 moveDo.test.ts：住雪柏单间（北约克）的新角色，章都盖过了，骰子固定。
import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { STAMPS } from './album';
import { BORDER_FEE } from './data';
import { leaveInside } from './inside';
import { afterTrip, borderLine, borderNote, goStreet, settle, tapHome } from './moveDo';
import { setNet } from './net';
import * as S from './store';
import { closeTrip, openTrip, tripTo, tripWhy } from './trip';

const realRandom = Math.random;
after(() => { Math.random = realRandom; });
/** 一个新角色：住雪柏单间，站在水牛城街上，$2000，不累不饿，没工作 */
function fresh(p: Partial<S.State> = {}) {
  Math.random = () => 0.9;
  S.resetGame(); S.createCharacter({ name: '测试', look: 0, traits: [], dream: 'house', start: 'qinghu' }, true);
  leaveInside(); closeTrip(); setNet({ visit: null }); afterTrip(null, false);
  S.set({ home: 'qinghu', mode: 'street', district: 'hk', panel: null, stamps: Object.keys(STAMPS), money: 2000, bank: 0, energy: 80, hunger: 80, sick: null, event: { day: S.dayOf(S.get().mins), id: null }, shift: null, ride: null, mini: null, ebike: 0, car: null, job: null, permit: true });
  settle(); S.set(p);
}
const PAID = `🛂 Crossed the border back to Toronto: -$${BORDER_FEE}`, HELPED = '🛂 A border volunteer covered your crossing fee';

test('那一行的字：自己付的写过境费（和提示一样的说法），义工垫的写义工垫了', () => {
  assert.equal(borderLine(true, 45), '🛂 Crossed the border back to Toronto: -$45');
  assert.equal(borderLine(true, BORDER_FEE), PAID);
  assert.equal(borderLine(false, BORDER_FEE), HELPED);
  assert.equal(borderLine(false, 999), HELPED, '义工垫的不写钱数');
});

test('水牛城点两下家：第一下只提醒、单子上没有这一行；第二下过境，弹出的回家单子上写着过境的钱', () => {
  fresh(); const m0 = S.get().money;
  assert.equal(tapHome(), false); assert.equal(tripTo(), null); assert.equal(borderNote('longhua'), '', '第一下没过境：什么都不写');
  assert.equal(tapHome(), false); assert.equal(S.get().district, 'dongmen'); assert.equal(S.get().money, m0 - BORDER_FEE);
  assert.equal(tripTo(), 'longhua'); assert.equal(tripWhy(), 'home');
  assert.equal(borderNote(tripTo()), PAID, '单子上那一行');
  assert.equal(borderNote('tech'), '', '别的地方的单子不写'); assert.equal(borderNote(null), '');
  closeTrip(); afterTrip(null, false);
});

test('只写在过境后紧跟着的那一张单子上：关了再开（人已经在圣劳伦斯）就没有了', () => {
  fresh(); tapHome(); tapHome(); assert.equal(borderNote(tripTo()), PAID);
  closeTrip(); assert.equal(S.get().district, 'dongmen');
  openTrip('longhua', 'home'); assert.equal(tripTo(), 'longhua'); assert.equal(borderNote('longhua'), '', '第二次开单子不再写');
  closeTrip(); assert.equal(tapHome(), false); assert.equal(tripTo(), 'longhua'); assert.equal(borderNote('longhua'), '', '在圣劳伦斯点家：没过境');
  closeTrip(); afterTrip(null, false);
});

test('钱不够过境：一下就过（不提醒），义工垫的，单子上写义工垫了，钱一分没动', () => {
  fresh({ money: 0, bank: 0 });
  assert.equal(tapHome(), false); assert.equal(S.get().district, 'dongmen'); assert.equal(S.get().money, 0);
  assert.equal(tripTo(), 'longhua'); assert.equal(borderNote('longhua'), HELPED);
  closeTrip(); afterTrip(null, false);
});

test('现金不够、存款够：照样是自己付的（从卡里补），写过境费', () => {
  fresh({ money: 10, bank: 100 });
  tapHome(); tapHome();
  assert.equal(S.get().money + S.get().bank, 110 - BORDER_FEE); assert.equal(borderNote(tripTo()), PAID);
  closeTrip(); afterTrip(null, false);
});

test('地图上的地名也走同一道门：在水牛城点自由村，过境后弹去自由村的单子，写着过境的钱', () => {
  fresh(); goStreet('tech'); goStreet('tech');
  assert.equal(S.get().district, 'dongmen'); assert.equal(tripTo(), 'tech'); assert.equal(borderNote('tech'), PAID);
  closeTrip();
});

test('要去的就是圣劳伦斯：过了关就到了，不开单子，也不记这一行（那句提示没被盖住）', () => {
  fresh(); openTrip('dongmen'); openTrip('dongmen');
  assert.equal(S.get().district, 'dongmen'); assert.equal(tripTo(), null); assert.equal(borderNote('dongmen'), '');
  assert.equal(S.get().toast, `Crossing back to Toronto: -$${BORDER_FEE}`);
});

test('没在水牛城：单子上从来不写这一行', () => {
  fresh({ district: 'tech' });
  assert.equal(tapHome(), false); assert.equal(tripTo(), 'longhua'); assert.equal(borderNote('longhua'), '');
  closeTrip(); afterTrip(null, false);
});

test('接线：TravelSheet.tsx 读 borderNote(to)，写在「从 … 出发」那一行里', () => {
  const src = readFileSync(join(import.meta.dirname, 'TravelSheet.tsx'), 'utf8');
  assert.ok(src.includes("import { afterTrip, borderNote } from './moveDo';"));
  assert.ok(src.includes('border = borderNote(to)'));
  const from = src.split('\n').find((l) => l.includes('className="tvs-from"')) || '';
  assert.ok(from.includes('{border ? <em') && from.includes('>{border}</em>'), '过境的钱挂在出发那一行：' + from.trim().slice(0, 80));
});

// 买房、房贷的测试。运行：npm test
import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { advance, buyHome, checkDream, createCharacter, get, moveHome, payLoan, resetGame, set, worthOf } from './store';
import { DOWN_RATE, HOMES, LOAN_INTEREST, LOAN_WEEKS, homePrice } from './data';

const realRandom = Math.random;
beforeEach(() => { resetGame(); Math.random = () => 0.9; createCharacter({ name: '测试', look: 0, traits: [], dream: 'house', start: 'baishizhou' }); Math.random = realRandom; });
const fed = () => set({ hunger: 95, energy: 95, fun: 95, social: 95, hygiene: 95, bladder: 95, sick: null });
/** 往后过 n 天，中间一直保持吃饱睡好 */
const days = (n: number) => { for (let i = 0; i < n * 4; i++) { fed(); advance(360, { rest: true }); } };

test('床位不卖；首付不够买不了', () => {
  assert.equal(homePrice('bunk'), 0);
  set({ money: 999999 }); buyHome('bunk'); assert.deepEqual(get().owns, []);
  set({ money: 100 }); buyHome('qinghu'); assert.deepEqual(get().owns, []);
});

test('买房：付三成首付、办按揭、搬进去、不再交租', () => {
  const price = homePrice('qinghu'), down = Math.round(price * DOWN_RATE);
  set({ money: down + 500 }); buyHome('qinghu');
  const s = get();
  assert.deepEqual(s.owns, ['qinghu']); assert.equal(s.home, 'qinghu'); assert.equal(s.rent, 0); assert.equal(s.money, 500);
  assert.equal(s.loan, Math.round((price - down) * (1 + LOAN_INTEREST))); assert.equal(s.loanPay, Math.ceil(s.loan / LOAN_WEEKS));
  checkDream(0); assert.equal(get().dreamDone, true);
});

test('每周扣月供，不扣房租；钱不够记到欠款', () => {
  const down = Math.round(homePrice('qinghu') * DOWN_RATE);
  set({ money: down + 5000 }); buyHome('qinghu'); const { loan, loanPay } = get();
  days(8);
  // 随机事件也可能花钱，所以按流水里的条目来核对
  const paid = get().ledger.filter((l) => l.note === 'Mortgage payment');
  assert.equal(get().loan, loan - loanPay); assert.equal(paid.length, 1); assert.equal(paid[0].amt, -loanPay); assert.equal(get().owed, 0);
  assert.ok(!get().ledger.some((l) => l.note.startsWith('房租')));
  set({ money: 0 }); days(7);
  assert.equal(get().loan, loan - loanPay * 2); assert.equal(get().owed, loanPay);
});

test('背着房贷不能再买；一次还清后可以', () => {
  set({ money: 500000 }); buyHome('qinghu'); buyHome('baishizhou'); assert.deepEqual(get().owns, ['qinghu']);
  const l = get().loan, m = get().money; payLoan(); assert.equal(get().loan, 0); assert.equal(get().money, m - l);
  buyHome('baishizhou'); assert.deepEqual(get().owns, ['qinghu', 'baishizhou']);
});

test('搬去租的房子要交租；搬回自己的房免费', () => {
  set({ money: 500000 }); buyHome('qinghu'); payLoan();
  moveHome('shangsha'); assert.equal(get().rent, HOMES.shangsha.rent);
  const m = get().money; moveHome('qinghu'); assert.equal(get().rent, 0); assert.equal(get().money, m); assert.equal(get().home, 'qinghu');
});

test('身家 = 现金 + 存款 + 房产 − 房贷', () => {
  set({ money: 20000, bank: 1000 }); const w0 = worthOf(); assert.equal(w0, 21000);
  buyHome('qinghu');
  const price = homePrice('qinghu'), down = Math.round(price * DOWN_RATE);
  assert.equal(worthOf(), 21000 - down + price - get().loan);
});

test('刷墙换地板：第一次花钱，买过的换回来不花钱；钱不够换不了', async () => {
  const { setSkin } = await import('./store'); const { WALLS, FLOORS } = await import('./data');
  set({ money: 1000 }); setSkin('wall', 'blue');
  assert.equal(get().wall, 'blue'); assert.equal(get().money, 1000 - WALLS.blue.price);
  setSkin('wall', 'cream'); setSkin('wall', 'blue'); assert.equal(get().money, 1000 - WALLS.blue.price);
  set({ money: 10 }); setSkin('floor', 'tatami'); assert.equal(get().floor, 'wood');
  set({ money: 1000 }); setSkin('floor', 'tatami'); assert.equal(get().floor, 'tatami'); assert.equal(get().money, 1000 - FLOORS.tatami.price);
  setSkin('floor', 'nope' as string); assert.equal(get().floor, 'tatami');
});

test('离线补算：不到十分钟不算；最多补 8 小时；回来精力更足、肚子更饿', async () => {
  const { catchUp } = await import('./store');
  set({ energy: 40, hunger: 90 }); const t0 = get().mins;
  assert.equal(catchUp(5 * 60 * 1000), 0); assert.equal(get().mins, t0);
  assert.equal(catchUp(30 * 60 * 1000), 480); assert.equal(get().mins, t0 + 480);
  assert.ok(get().energy > 40); assert.ok(get().hunger < 90);
  const t1 = get().mins; assert.equal(catchUp(11 * 60 * 1000), 480); assert.equal(get().mins, t1 + 480);
  set({ mins: 0 }); assert.equal(catchUp(100 * 3600 * 1000), 480);
});

// 虚拟股市的测试。运行：npm test
import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { buyStock, createCharacter, get, resetGame, sellStock, set, stockValue, worthOf } from './store';
import { LOT, STOCKS, changeAt, closeOf, indexAt, isOpen, priceAt, ticksAt } from './stocks';

const realRandom = Math.random;
beforeEach(() => { resetGame(); Math.random = () => 0.9; createCharacter({ name: '测试', look: 0, traits: [], dream: 'house', start: 'baishizhou' }); Math.random = realRandom; });
const at = (day: number, hh: number, mm = 0) => day * 1440 + hh * 60 + mm;

test('开市时间：工作日两个时段；周末和午休休市', () => {
  assert.ok(isOpen(at(0, 9, 30))); assert.ok(isOpen(at(0, 11, 30))); assert.ok(isOpen(at(4, 14, 59)));
  assert.ok(!isOpen(at(0, 9, 29))); assert.ok(!isOpen(at(0, 12, 0))); assert.ok(!isOpen(at(0, 15, 1)));
  assert.ok(!isOpen(at(5, 10, 0))); assert.ok(!isOpen(at(6, 14, 0)));
});

test('价格是确定的：同一时刻算两次一样；不同股票走势不同', () => {
  assert.equal(priceAt('pckj', at(12, 14)), priceAt('pckj', at(12, 14)));
  assert.notEqual(priceAt('pckj', at(12, 14)) / STOCKS.pckj.base, priceAt('snyh', at(12, 14)) / STOCKS.snyh.base);
});

test('开盘前等于昨收；收盘后等于今收；周末不动', () => {
  assert.equal(priceAt('hqdz', at(3, 8)), +closeOf('hqdz', 2).toFixed(2));
  assert.equal(priceAt('hqdz', at(3, 20)), +closeOf('hqdz', 3).toFixed(2));
  assert.equal(closeOf('hqdz', 5), closeOf('hqdz', 4)); assert.equal(closeOf('hqdz', 6), closeOf('hqdz', 4));
  assert.equal(ticksAt(at(0, 9, 0)), 0); assert.equal(ticksAt(at(0, 9, 30)), 1); assert.equal(ticksAt(at(0, 12, 0)), 5); assert.equal(ticksAt(at(0, 15, 0)), 9);
});

test('涨跌停：任何一天的涨跌幅都不超过 ±10%，价格始终为正', () => {
  for (const id of Object.keys(STOCKS)) for (let d = 0; d < 400; d++) {
    const ch = changeAt(id, at(d, 15)); // 价格取两位小数，低价股会多出一点点
    assert.ok(Math.abs(ch) <= 10.2,
       `${id} 第 ${d} 天涨跌 ${ch}%`); assert.ok(closeOf(id, d) > 0);
  }
  assert.ok(indexAt(at(30, 10)) > 0);
});

test('买入：扣钱加持仓；休市时买不了；钱不够买不了', () => {
  set({ money: 100000, mins: at(7, 10) }); const p = priceAt('snyh', get().mins);
  buyStock('snyh', 2);
  const amount = Math.round(p * LOT * 2), fee = Math.max(1, Math.round(amount * 0.001));
  assert.equal(get().stocks.snyh.n, 200); assert.equal(get().stocks.snyh.cost, amount + fee); assert.equal(get().money, 100000 - amount - fee);
  set({ mins: at(7, 20) }); buyStock('snyh', 1); assert.equal(get().stocks.snyh.n, 200);
  set({ money: 5, mins: at(8, 10) }); buyStock('pckj', 1); assert.equal(get().stocks.pckj, undefined);
});

test('T+1：当天买的不能卖，第二天可以；卖光后持仓清掉', () => {
  set({ money: 100000, mins: at(7, 10) }); buyStock('snyh', 1);
  sellStock('snyh', 1); assert.equal(get().stocks.snyh.n, 100);
  set({ mins: at(8, 10) }); const m = get().money, p = priceAt('snyh', get().mins);
  sellStock('snyh', 1);
  const amount = Math.round(p * 100), fee = Math.max(1, Math.round(amount * 0.001));
  assert.equal(get().stocks.snyh, undefined); assert.equal(get().money, m + amount - fee);
  sellStock('snyh', 1); assert.equal(get().money, m + amount - fee);
});

test('身家包含持仓市值', () => {
  set({ money: 100000, mins: at(7, 10) }); buyStock('nmc', 3);
  assert.ok(Math.abs(stockValue() - priceAt('nmc', get().mins) * 300) < 0.01);
  assert.equal(worthOf(), Math.round(get().money + get().bank + stockValue()));
});

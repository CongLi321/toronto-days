// 买车、开车出行的测试。运行：npm test
import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { buyCar, createCharacter, get, moodOf, resetGame, sellCar, set, travel, worthOf } from './store';
import { CARS, DISTRICTS, PARKING_FEE } from './data';
import { LAYOUTS } from './layouts';
import { carQuote, readyToBuy } from './carShop';

const realRandom = Math.random;
beforeEach(() => { resetGame(); Math.random = () => 0.9; createCharacter({ name: '测试', look: 0, traits: [], dream: 'house', start: 'baishizhou' }); Math.random = realRandom; set({ stamps: Object.keys(DISTRICTS).map((d) => 'd:' + d) }); });

test('市中心有车城 4S 店', () => { assert.ok(LAYOUTS.cbd().blds.some((b) => b.place === 'cars')); });

for (const used of [false, true]) {
  test(`a new arrival with no job, PR or CPP can buy a ${used ? 'used' : 'new'} car`, () => {
    set({ job: null, shebao: 0, hukou: false, quota: false, car: null });
    const quote = carQuote('mini', null, used)!;
    set({ money: quote.total - 1, bank: 1 });
    assert.equal(readyToBuy(quote, get()).ok, false);
    assert.equal(buyCar('mini', used), false);
    assert.equal(get().car, null);
    set({ money: quote.total });
    assert.deepEqual(readyToBuy(quote, get()), { ok: true, lines: [] });
    assert.ok(buyCar('mini', used));
    assert.equal(get().car, 'mini');
    assert.equal(get().money, 0);
    assert.equal(buyCar('mini', used), false);
  });
}

/* 2026-11-28 起 buyCar 收的是车行结账单的总数（carShop.ts carQuote：车价 − 旧车抵价 + HST + 牌照 + 第一周保险） */
const total = (id: string, have: string | null = null) => carQuote(id, have)!.total;

test('钱不够买不了；买了扣结账单的总数', () => {
  set({ money: 100 }); buyCar('mini'); assert.equal(get().car, null);
  set({ money: total('mini') - 1 }); buyCar('mini'); assert.equal(get().car, null, '差一块也不卖');
  set({ money: 30000 }); buyCar('mini'); assert.equal(get().car, 'mini'); assert.equal(get().money, 30000 - total('mini'));
  assert.equal(total('mini'), 20507, '$18,000 + HST $2,340 + 牌照 $120 + 保险 $47');
});

test('换车：旧车按七折抵价（抵完再算 HST）；卖车拿回七折', () => {
  set({ money: 100000 }); buyCar('mini'); const m = get().money;
  assert.equal(carQuote('suv', 'mini')!.tradeIn, Math.round(CARS.mini.price * 0.7));
  buyCar('suv'); assert.equal(get().car, 'suv'); assert.equal(get().money, m - total('suv', 'mini'));
  const m2 = get().money; sellCar(); assert.equal(get().car, null); assert.equal(get().money, m2 + Math.round(CARS.suv.price * 0.7));
});

test('开车出行：交停车费、不花地铁钱、比地铁快；没钱停车就坐地铁', () => {
  set({ money: 30000 }); buyCar('mini'); const m = get().money, t = get().mins;
  travel('hqb'); assert.equal(get().district, 'hqb'); assert.equal(get().money, m - PARKING_FEE); assert.equal(get().mins, t + 8);
  set({ money: 5 }); const t2 = get().mins; travel('tech'); assert.equal(get().district, 'tech'); assert.equal(get().money, 2); assert.equal(get().mins, t2 + 20);
});

test('有车心情更好；车算进身家（七折）', () => {
  const m0 = moodOf(get()); set({ money: 30000 }); const w0 = worthOf(); buyCar('mini');
  assert.ok(moodOf(get()) > m0 - 1); assert.equal(worthOf(), w0 - total('mini') + Math.round(CARS.mini.price * 0.7));
});

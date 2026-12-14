// 大地图上的小楼（plots.ts、store.buyPlot）：头 300 栋是街坊的，其余是空房在卖；价钱看地段；买下以后进身家、每周收租；谁在家哪栋亮灯。
import test from 'node:test';
import assert from 'node:assert/strict';
import { PLOT_MAX, PLOT_MIN, homesLit, isResidentHome, plotArea, plotKey, plotPrice, plotRent, plotState, plotsWorth } from './plots';
import { houseNumber } from './homeAddress';
import registeredHouses from '../server/houseLots.json';
import neighbourhoodLots from '../server/neighbourhoodLots.json';
import { RESIDENT_COUNT } from './residents';
import { MAP_K } from './spread';
import { advance, buyPlot, get, resetGame, set, worthOf } from './store';

test('哪栋是谁的：头 300 栋一位街坊一栋；再多出来的空着在卖；买下的那一栋算你的', () => {
  assert.ok(isResidentHome(0) && isResidentHome(RESIDENT_COUNT - 1)); assert.ok(!isResidentHome(RESIDENT_COUNT) && !isResidentHome(-1) && !isResidentHome(1.5) && !isResidentHome(NaN));
  assert.equal(plotState(5, 100, 100, []), 'resident'); assert.equal(plotState(RESIDENT_COUNT + 5, 100, 100, []), 'sale');
  assert.equal(plotState(RESIDENT_COUNT + 5, 100.2, 99.8, [{ key: plotKey(100, 100), paid: 90000 }]), 'mine', '按位置认（取整），不按第几栋');
  assert.equal(plotState(5, 100, 100, [{ key: plotKey(100, 100), paid: 1 }]), 'resident', '街坊的家不卖');
});

test('价钱看地段：市中心中心最贵、远郊最便宜，中间平滑；都是整千；在八万到五十万之间', () => {
  /* Prices now come from housePrice.ts (neighbourhood level × extras): Rosedale is the top of the range, the far north the bottom, Bayview Village in between */
  const cbd = plotPrice(45 * MAP_K, -30 * MAP_K), far = plotPrice(-450 * MAP_K, -900 * MAP_K), mid = plotPrice(150 * MAP_K, -200 * MAP_K);
  assert.equal(PLOT_MIN, 80000); assert.equal(PLOT_MAX, 304000);
  assert.equal(cbd, PLOT_MAX); assert.equal(far, PLOT_MIN); assert.ok(mid > far && mid < cbd, `中间地段 ${mid}`);
  assert.ok(plotPrice(-95 * MAP_K, 30 * MAP_K) > mid, 'downtown still costs more than the inner suburbs');
  for (let x = -1200; x <= 1700; x += 290) for (let z = -1600; z <= 600; z += 270) { const p = plotPrice(x, z); assert.ok(p >= PLOT_MIN && p <= PLOT_MAX && p % 1000 === 0, `${x},${z}: ${p}`); }
  assert.equal(plotArea(-95 * MAP_K, 30 * MAP_K), 'Downtown'); assert.equal(plotArea(1000 * MAP_K, 210 * MAP_K), 'Pickering'); assert.equal(plotArea(-460 * MAP_K, -640 * MAP_K), 'Vaughan');
  assert.equal(plotRent(100000), 400); assert.equal(plotRent(-5), 0);
  assert.equal(plotsWorth([{ key: 'a', paid: 100000 }, { key: 'b', paid: 80000 }]), 162000); assert.equal(plotsWorth([{ key: 'a', paid: NaN }]), 0);
});

test('property lights follow ownership even when the owner goes out', () => {
  const spots: [number,number][] = Array.from({length:RESIDENT_COUNT+3},(_,k)=>[k,k]);
  const local=plotKey(300,300), remote=plotKey(301,301);
  assert.deepEqual(homesLit(spots,[{key:local,paid:1}],{[remote]:{}}),spots.slice(0,-1).map((_,k)=>k));
  assert.deepEqual(homesLit([],[],{}),[]);
});

test('买一栋空房：钱不够买不成、钱一分不动；够了一次付清，记进名下、算进身家；同一栋不能买两次；每周有租金', () => {
  resetGame(); set({ created: true, money: 1000 });
  const x = 700, z = -900, price = plotPrice(x, z);
  assert.equal(buyPlot(x, z), false); assert.equal(get().money, 1000); assert.deepEqual(get().plots, []);
  set({ money: price + 500 }); const w0 = worthOf();
  assert.equal(buyPlot(x, z), true); assert.equal(get().plots.length, 1); assert.equal(get().plots[0].key, plotKey(x, z)); assert.equal(get().plots[0].paid, price);
  assert.equal(get().ledger.find((l) => l.note === 'Bought a small building')?.amt, -price);
  assert.equal(worthOf(), w0 - price + Math.round(price * 0.9), '身家里按九折记');
  const m = get().money; assert.equal(buyPlot(x, z), false, '已经是你的了'); assert.equal(get().money, m);
  assert.equal(buyPlot(NaN, 0), false); assert.equal(get().plots.length, 1);
  /* 过上十天：账本上有一笔小楼的租金 */
  set({ hunger: 100, energy: 100 }); for (let d = 0; d < 10; d++) { advance(1440); set({ hunger: 100, energy: 100, fun: 100, social: 100, hygiene: 100, bladder: 100 }); }
  assert.equal(get().ledger.find((l) => l.note === 'Rental income (small building)')?.amt, plotRent(price));
  resetGame();
});

test('listed lots have the same price on the map and in the shared property market', () => {
  const seen = new Set<string>();
  for(const [x,z,price] of [...registeredHouses,...neighbourhoodLots]) {
    const key=plotKey(x,z);
    assert.ok(!seen.has(key),'duplicate address '+key);
    assert.equal(houseNumber(x,z),seen.size,'stable door number for '+key);
    seen.add(key);
    if(price !== undefined) assert.equal(price,plotPrice(x,z),key);
  }
  assert.equal(registeredHouses.filter(row=>row.length===2).length,RESIDENT_COUNT);
  assert.ok(neighbourhoodLots.length>0);
});

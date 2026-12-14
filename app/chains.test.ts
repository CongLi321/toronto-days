// 街上的连锁小店：招牌、菜单、能不能走进去，还有肉菜店“越晚越便宜”的规矩。运行：npm test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CHAINS, chainNote, chainSign } from './brands';
import { ACTS, FOODS, JOBS, PLACE_DEFS, VEG_PRICE, isMeal, vegDeal } from './data';
import { OPEN_DOORS } from './budget';
import { LAYOUTS, RAW_STREETS } from './layouts';
import * as S from './store';

const fresh = () => { S.resetGame(); S.createCharacter({ name: '测试', look: 0, traits: [], dream: 'house', start: 'baishizhou' }); };
const at = (h: number) => S.set({ mins: 3 * 1440 + Math.round(h * 60) });

test('每家连锁店都有招牌、不带品牌的写法和一句说明；说明里不抄广告歌', () => {
  for (const [id, c] of Object.entries(CHAINS)) {
    assert.ok(c.sign && c.generic && c.note && /^#[0-9a-f]{6}$/i.test(c.color), id + ' 缺东西');
    assert.ok(chainSign(id) === c.sign || chainSign(id) === c.generic); assert.ok(chainNote(id).length > 8);
    assert.ok(!/甜蜜蜜|你爱我/.test(c.note + (c.genericNote || '')), id + ' 的说明里不能出现广告歌的歌词');
  }
});

/* 2026-11-27 "the sixty places": only the open doors of budget.ts can be entered. Of the chains, Circle K (the corner store in Parkdale) and Tim Hortons (Liberty Village) kept a door;
   the others are storefronts you walk past — their buildings, signs, cards and menus are still in the data. So "has a storefront" is checked on the streets as built (RAW_STREETS),
   and which of them open is checked against the real streets. */
test('每家连锁店在街上至少有一个能走进去的门面，进去有东西可买或者有事可做', () => {
  const doors = new Map<string, string[]>(), open = new Map<string, string[]>();
  for (const [d, make] of Object.entries(RAW_STREETS)) for (const b of make().blds) if (b.place) doors.set(b.place, [...(doors.get(b.place) || []), d]);
  for (const [d, make] of Object.entries(LAYOUTS)) for (const b of make().blds) if (b.place) { open.set(b.place, [...(open.get(b.place) || []), d]); assert.ok(OPEN_DOORS[d]?.includes(b.place), `${d}:${b.place} is a door but not in OPEN_DOORS`); }
  assert.deepEqual(Object.keys(CHAINS).filter((id) => (open.get(id === 'myj' ? 'store' : id) || []).length > 0).sort(), ['luckin', 'mcd', 'myj'], 'the chains you can still walk into');
  assert.deepEqual(open.get('store'), ['village']); assert.deepEqual(open.get('luckin'), ['tech']);
  for (const id of Object.keys(CHAINS)) {
    if (id === 'myj') { assert.ok((doors.get('store') || []).length > 0); continue; } /* Circle K只是便利店换了块招牌 */
    const def = PLACE_DEFS[id]; assert.ok(def, id + ' 没有对应的场所');
    assert.ok((doors.get(id) || []).length > 0, chainSign(id) + ' 在哪条街上都找不到门');
    const menu = def.foods ? Object.values(FOODS).filter((f) => f.at === def.foods) : [];
    assert.ok(menu.length >= 2 || (def.acts || []).length > 0 || id === 'qdm', chainSign(id) + ' 进去没东西');
    for (const a of def.acts || []) assert.ok(ACTS[a], id + ' 的 ' + a + ' 不存在');
    for (const j of def.jobs || []) assert.ok(JOBS[j], id + ' 招的 ' + j + ' 不存在');
  }
  /* DQ 冰雪皇后、沙县、Canada Post 邮局这几家不止一条街有 */
  for (const id of ['mixue', 'shaxian', 'cainiao']) assert.ok(new Set(doors.get(id)).size >= 2, chainSign(id) + ' 至少开在两个片区');
  assert.deepEqual(doors.get('mcd'), ['dongmen'], '内地第一家麦当劳只在圣劳伦斯');
});

test('菜单上每样东西的类别都有店在卖，价钱和数值在合理范围', () => {
  const sold = new Set(Object.values(PLACE_DEFS).map((p) => p.foods).filter(Boolean));
  for (const [id, f] of Object.entries(FOODS)) {
    assert.ok(sold.has(f.at), id + ' 的类别 ' + f.at + ' 没有店在卖');
    assert.ok(f.price >= 1 && f.price <= 400 && f.hunger >= 0 && f.hunger <= 100 && f.fun >= -10 && f.fun <= 40, id + ' 数值不对');
  }
  assert.ok(FOODS.mx_cone.price <= 3 && FOODS.mx_lemon.price <= 5, 'DQ 冰雪皇后就该是全街最便宜的');
  assert.equal(isMeal(FOODS.sx_banmian), true); assert.equal(isMeal(FOODS.mx_cone), false); assert.equal(isMeal(FOODS.rice), true); assert.equal(isMeal(FOODS.cup), false);
});

test('在连锁店吃东西：正餐花 25 分钟并算“吃了一顿”，一杯饮料只要 5 分钟', () => {
  fresh(); S.set({ money: 500, hunger: 20, starter: { step: 0, ready: false } } as never);
  let m0 = S.get().mins; S.eat('mx_lemon'); assert.equal(S.get().mins - m0, 5); assert.equal(S.get().money, 496);
  m0 = S.get().mins; const h0 = S.get().hunger; S.eat('sx_yatui'); assert.equal(S.get().mins - m0, 25); assert.ok(S.get().hunger > h0 + 30);
  S.set({ money: 1 }); const h1 = S.get().hunger; S.eat('ht_grape'); assert.equal(S.get().hunger, h1, '钱不够买不了'); assert.equal(S.get().money, 1);
});

test('肉菜店的折扣表：七点前不开门，白天原价，19:00 起九折，每半小时降一折，23:30 起免费', () => {
  const m = (h: number, mm = 0) => 5 * 1440 + h * 60 + mm;
  assert.equal(vegDeal(m(6, 59)), null); assert.equal(vegDeal(m(0, 10)), null);
  assert.equal(vegDeal(m(7)), 1); assert.equal(vegDeal(m(18, 59)), 1);
  assert.equal(vegDeal(m(19)), 0.9); assert.equal(vegDeal(m(19, 29)), 0.9); assert.equal(vegDeal(m(19, 30)), 0.8);
  assert.equal(vegDeal(m(21)), 0.5); assert.equal(vegDeal(m(23)), 0.1); assert.equal(vegDeal(m(23, 29)), 0.1);
  assert.equal(vegDeal(m(23, 30)), 0); assert.equal(vegDeal(m(23, 59)), 0);
  let last = 1; for (let t = m(7); t < m(24); t += 7) { const d = vegDeal(t)!; assert.ok(d <= last && d >= 0, '只会越来越便宜'); last = d; }
});

test('买菜做饭：没冰箱只能放一份，有冰箱放三份；免费派送每人一份；做饭用掉一份、不再花钱', () => {
  fresh(); S.set({ money: 200, veg: 0, hunger: 20, energy: 90 } as never);
  at(6); S.buyVeg(); assert.equal(S.get().veg, 0, '没开门买不了');
  at(10); S.buyVeg(); assert.equal(S.get().veg, 1); assert.equal(S.get().money, 200 - VEG_PRICE);
  S.buyVeg(); assert.equal(S.get().veg, 1, '没冰箱只能放一份'); assert.equal(S.vegMax(), 1);
  const m0 = S.get().money, h0 = S.get().hunger; S.homeDo('cook'); assert.equal(S.get().veg, 0); assert.equal(S.get().money, m0, '用屋里的菜做饭不花钱'); assert.ok(S.get().hunger >= h0 + 50);
  const m1 = S.get().money; S.set({ hunger: 20 }); S.homeDo('cook'); assert.equal(S.get().money, m1 - 8, '屋里没菜：照旧花 8 块随手买');
  S.set({ furn: [{ id: 1, t: 'fridge', x: 0, z: 0, r: 0 }], money: 200 } as never); assert.equal(S.vegMax(), 3);
  at(21); S.buyVeg(); assert.equal(S.get().money, 200 - Math.round(VEG_PRICE * 0.5), '九点半价');
  at(23.6); S.buyVeg(); assert.equal(S.get().veg, 1, '已经有菜了，免费的那份不能再领');
  S.set({ veg: 0 } as never); at(23.6); const m2 = S.get().money; S.buyVeg(); assert.equal(S.get().veg, 1); assert.equal(S.get().money, m2, '免费派送不花钱');
  assert.equal(S.cleanSave({ veg: 9 }).veg, undefined); assert.equal(S.cleanSave({ veg: -1 }).veg, undefined); assert.equal(S.cleanSave({ veg: 2 }).veg, 2);
});

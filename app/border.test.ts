// 美国签证、过境的测试。运行：npm test
import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { createCharacter, crossBorder, get, getPermit, resetGame, set, travel } from './store';
import { ABROAD, BORDER_FEE, BORDER_MINS, DISTRICTS, NPC_LINES, PERMIT_FEE, PLACE_DEFS, FOODS } from './data';
import { LAYOUTS } from './layouts';

const realRandom = Math.random;
beforeEach(() => { resetGame(); Math.random = () => 0.9; createCharacter({ name: '测试', look: 0, traits: [], dream: 'house', start: 'baishizhou' }); Math.random = realRandom; set({ stamps: Object.keys(DISTRICTS).map((d) => 'd:' + d), event: { day: 0, id: null } }); });

test('每个片区都有布局、路人台词；布局里的场所都有定义', () => {
  for (const d of Object.keys(DISTRICTS) as (keyof typeof DISTRICTS)[]) {
    /* 街要有一排楼和至少五句台词；地标场景没有沿街的楼（布景另外画），自己的台词至少两句 */
    const L = LAYOUTS[d](), spot = !!L.spot; assert.ok(spot || L.blds.length > 5, d); assert.ok(NPC_LINES[d]?.length >= (spot ? 2 : 5), d + ' 台词');
    for (const b of L.blds) if (b.place) assert.ok(PLACE_DEFS[b.place], `${d}: ${b.place}`);
    for (const id of Object.keys(L.placeAt || {})) assert.ok(PLACE_DEFS[id], `${d}: ${id}`);
  }
  for (const p of Object.values(PLACE_DEFS)) if (p.foods) assert.ok(Object.values(FOODS).some((f) => f.at === p.foods), `${p.name} 没有可卖的吃的`);
});

test('没有签证过不了关；办证要花工本费，只能办一次', () => {
  set({ money: 1000 }); crossBorder('hk'); assert.equal(get().district !== 'hk', true); assert.equal(get().money, 1000);
  getPermit(); assert.equal(get().permit, true); assert.equal(get().money, 1000 - PERMIT_FEE);
  getPermit(); assert.equal(get().money, 1000 - PERMIT_FEE);
  set({ permit: false, money: 10 }); getPermit(); assert.equal(get().permit, false);
});

test('过境去水牛城再回来：各扣一次钱、各过 70 分钟，回来落在圣劳伦斯', () => {
  set({ money: 1000, permit: true }); const t = get().mins;
  crossBorder('hk'); assert.equal(get().district, 'hk'); assert.equal(get().mode, 'street'); assert.equal(get().money, 1000 - BORDER_FEE); assert.equal(get().mins, t + BORDER_MINS);
  crossBorder('hk'); assert.equal(get().money, 1000 - BORDER_FEE);
  crossBorder('back'); assert.equal(get().district, 'dongmen'); assert.equal(get().money, 1000 - BORDER_FEE * 2);
});

test('地铁到不了水牛城；人在水牛城时也不能直接坐地铁走', () => {
  assert.ok(ABROAD.includes('hk'));
  set({ money: 1000, permit: true }); travel('hk'); assert.notEqual(get().district, 'hk'); assert.equal(get().money, 1000);
  crossBorder('hk'); const m = get().money; travel('hqb'); assert.equal(get().district, 'hk'); assert.equal(get().money, m);
});

test('钱不够、暴风雪天都过不了关', () => {
  set({ money: 10, permit: true }); crossBorder('hk'); assert.notEqual(get().district, 'hk');
  set({ money: 1000, event: { day: Math.floor(get().mins / 1440), id: 'typhoon' } }); crossBorder('hk'); assert.notEqual(get().district, 'hk');
});

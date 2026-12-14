// 打卡集邮的测试。运行：npm test
import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { createCharacter, enterPlace, get, go, resetGame, set, stamp } from './store';
import { ALBUM, ALBUM_REWARD, STAMPS, STAMP_REWARD, STAMP_TOTAL } from './album';
import { DISTRICTS, PLACE_DEFS } from './data';
import { LAYOUTS } from './layouts';

const realRandom = Math.random;
beforeEach(() => { resetGame(); Math.random = () => 0.9; createCharacter({ name: '测试', look: 0, traits: [], dream: 'house', start: 'baishizhou' }); Math.random = realRandom; });

test('集邮册里的章都对得上真实的片区和场所', () => {
  assert.equal(new Set(ALBUM.flatMap((s) => s.stamps.map((x) => x.key))).size, STAMP_TOTAL);
  for (const key of Object.keys(STAMPS)) {
    const [kind, a, b] = key.split(':');
    if (kind === 'd') assert.ok(DISTRICTS[a as keyof typeof DISTRICTS], key);
    if (kind === 'p') {
      assert.ok(PLACE_DEFS[b], `${key}：没有这个场所`);
      const L = LAYOUTS[a as keyof typeof LAYOUTS]();
      assert.ok(L.blds.some((x) => x.place === b) || !!L.placeAt?.[b], `${key}：这个片区里没有这个场所`);
    }
  }
});

test('第一次去才盖章、给钱；重复去不算', () => {
  const m = get().money; go('street', 'hqb');
  assert.ok(get().stamps.includes('d:hqb')); assert.equal(get().money, m + STAMP_REWARD);
  go('map'); go('street', 'hqb'); assert.equal(get().money, m + STAMP_REWARD);
  enterPlace('market'); assert.ok(get().stamps.includes('p:hqb:market')); assert.equal(get().money, m + STAMP_REWARD * 2);
  enterPlace('store'); assert.equal(get().stamps.length, 2);
});

test('不在册子里的章盖不上', () => { assert.equal(stamp('m:不存在'), false); assert.equal(get().stamps.length, 0); });

test('集齐一组发组奖，只发一次；全部集齐发大奖', () => {
  const set0 = ALBUM[0]; const m = get().money;
  for (const x of set0.stamps) stamp(x.key);
  assert.deepEqual(get().stampSets, [set0.id]); assert.equal(get().money, m + set0.stamps.length * STAMP_REWARD + set0.reward);
  for (const s of ALBUM.slice(1)) for (const x of s.stamps) stamp(x.key);
  assert.equal(get().stamps.length, STAMP_TOTAL); assert.ok(get().stampSets.includes('all'));
  assert.equal(get().money, m + STAMP_TOTAL * STAMP_REWARD + ALBUM.reduce((a, s) => a + s.reward, 0) + ALBUM_REWARD);
  set({ money: 0 }); stamp(set0.stamps[0].key); assert.equal(get().money, 0);
});

test('街坊跑腿：每个跑腿要去的场所都真实存在；到了地方拿到跑腿费；一天最多接三个', async () => {
  const { ERRANDS, ERRANDS_PER_DAY } = await import('./data'); const { offerErrand, dropErrand } = await import('./store');
  for (const [id, e] of Object.entries(ERRANDS)) {
    assert.ok(PLACE_DEFS[e.place], `${id}：没有 ${e.place} 这种场所`);
    const where = e.district ? [e.district] : (Object.keys(DISTRICTS) as (keyof typeof DISTRICTS)[]);
    assert.ok(where.some((d) => { const L = LAYOUTS[d](); return L.blds.some((b) => b.place === e.place) || !!L.placeAt?.[e.place]; }), `${id}：找不到能完成它的地方`);
  }
  const real = Math.random; Math.random = () => 0;
  try {
    go('street', 'village'); const ask = offerErrand(); assert.ok(ask); const id = get().errand!; const e = ERRANDS[id];
    assert.equal(offerErrand(), null, '手上有活就不再派');
    if (e.district) go('street', e.district);
    const m = get().money; enterPlace(e.place); assert.equal(get().errand, null);
    assert.ok(get().ledger.some((l) => l.note === 'Neighbour errand fee' && l.amt === e.reward)); assert.ok(get().money >= m + e.reward);
    for (let i = 1; i < ERRANDS_PER_DAY; i++) { assert.ok(offerErrand()); dropErrand(); }
    assert.equal(offerErrand(), null, '今天接满了');
  } finally { Math.random = real; }
});

test('地图上的章：每一个都能在大地图上找到同名的地名（名字差一个字就永远盖不上）', async () => {
  const { readFileSync } = await import('node:fs'); const { join } = await import('node:path');
  const src = readFileSync(join(import.meta.dirname, 'CityMap.tsx'), 'utf8');
  /* 英文地名里有撇号的（Canada's Wonderland）在 CityMap.tsx 里用双引号写 */
  const pins = new Set([...src.matchAll(/pin\([-0-9. ]+,[-0-9. ]+, (?:'([^']+)'|"([^"]+)")/g)].map((m) => m[1] ?? m[2]));
  assert.ok(pins.size > 40, '没从 CityMap.tsx 里读到地名，检查的写法要跟着改');
  /* 从大地图上撤下来的地名（mapGone.ts 的 GONE）：多伦多版的地图里已经没有这些牌子，章的资料还留着，不算名字写错 */
  const { GONE } = await import('./mapGone');
  const missing = Object.keys(STAMPS).filter((k) => k.startsWith('m:')).map((k) => k.slice(2)).filter((n) => !pins.has(n) && !GONE.has(n));
  assert.deepEqual(missing, [], '这些章在地图上没有对应的地名');
});

// Furniture catalog tests. Run: npx tsx --test app/furnCatalog.test.ts
import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { FURN } from './data';
import { CATALOG, CATS, LEGACY, STYLE_SETS, TABS, TAB_NAMES, bestRest, fxChips, idsIn, isKnown, metaOf, propOf, roomComfort, COMFORT_CAP } from './furnCatalog';
import { projectParts } from './furnThumb';
import { activateFurn, buyFurn, createCharacter, get, moodOf, placeFurn, resetGame, set, sleep } from './store';

const realRandom = Math.random;
beforeEach(() => { resetGame(); Math.random = () => 0.9; createCharacter({ name: 'Tester', look: 0, traits: [], dream: 'house', start: 'baishizhou' }); Math.random = realRandom; });

test('tabs are exactly the owner\'s list, in order', () => {
  assert.deepEqual(TABS.map((t) => TAB_NAMES[t]), ['All', 'Storage', 'Design', 'Styles', 'Sleep', 'Kitchen', 'Bath', 'Comfort', 'Fun', 'Skills', 'Lighting', 'Decorative Art', 'Pets', 'Luxury']);
});

test('every category has at least 8 pieces (Luxury 6), 110+ in total', () => {
  for (const c of CATS) assert.ok(idsIn(c).length >= (c === 'luxury' ? 6 : 8), `${c}: ${idsIn(c).length}`);
  const all = CATS.flatMap((c) => idsIn(c));
  assert.ok(all.length >= 110, `total ${all.length}`);
  assert.equal(new Set(all).size, all.length, 'an id shows up in two categories');
});

test('ids are unique, pass the room server check and are all in FURN', () => {
  for (const id of Object.keys(CATALOG)) {
    assert.ok(!Object.prototype.hasOwnProperty.call(LEGACY, id), `${id} clashes with an old id`);
    assert.match(id, /^[a-z]{2,12}$/, id);
    assert.ok(FURN[id], `${id} missing from FURN`);
    assert.equal(FURN[id].price, CATALOG[id].price);
  }
});

test('every new piece has a prop builder with distinct, sane block parts', () => {
  const sigs = new Set<string>();
  for (const id of Object.keys(CATALOG)) {
    const p = propOf(id); assert.ok(p && p.length >= 3, `${id} has ${p?.length} parts`);
    for (const q of p!) { assert.ok(['b', 'c', 's', 'k', 'e', 'o', 'g'].includes(q[0]), id); for (let i = 1; i <= 6; i++) assert.ok(Number.isFinite(q[i] as number), `${id} part ${i}`); assert.match(q[7], /^#([0-9a-f]{3}|[0-9a-f]{6})$/i, id); }
    assert.ok(p!.filter((q) => !q[8] && !q[9] && !q[10]).every((q) => q[2] - q[5] / 2 > -0.05), `${id} sinks below the floor`);
    const sig = JSON.stringify(p!.map((q) => [q[0], q[4], q[5], q[6]])); assert.ok(!sigs.has(sig), `${id} has the same shape as another piece`); sigs.add(sig);
    assert.ok(projectParts(p!).length > 0, `${id} thumbnail is empty`);
  }
});

test('old pieces still have a model (GLB file or hand-built prop) and a category', () => {
  for (const id of Object.keys(LEGACY)) {
    assert.ok(FURN[id], id); assert.ok(CATS.includes(LEGACY[id].cat), id);
    if (!FURN[id].prim) assert.ok(existsSync(join(process.cwd(), 'public', 'models', 'f', id + '.glb')), `${id}.glb`);
  }
  for (const id of Object.keys(FURN)) assert.ok(isKnown(id), `${id} has no category`);
});

test('style sets: each has at least 6 pieces', () => {
  for (const st of Object.keys(STYLE_SETS)) assert.ok(Object.keys(FURN).filter((id) => metaOf(id).style === st).length >= 6, st);
});

test('effects match the category', () => {
  for (const [id, c] of Object.entries(CATALOG)) {
    const f = c.fx; assert.ok(f.line && f.use, id);
    if (c.cat === 'sleep' && f.sleep) assert.ok((f.rest ?? 0) >= 0, id);
    if (c.cat === 'skills') assert.ok(f.skill, `${id} trains no skill`);
    if (c.cat === 'kitchen') assert.ok((f.need?.hunger ?? 0) > 0 || (f.need?.energy ?? 0) > 0, id);
    if (c.cat === 'bath') assert.ok((f.need?.hygiene ?? 0) > 0 || (f.need?.bladder ?? 0) > 0, id);
    if (c.cat === 'pets') assert.ok((f.pet ?? 0) > 0, id);
    if (c.cat === 'lighting' || c.cat === 'art' || c.cat === 'luxury') assert.ok((f.comfort ?? 0) > 0, `${id} adds no comfort`);
    if (c.cat === 'luxury') assert.ok(c.price >= 2000 && (f.comfort ?? 0) >= 3, id);
    assert.ok(c.price >= 30 && c.price <= 25000, `${id} price ${c.price}`);
    assert.ok(fxChips(id).length > 0, id);
  }
});

test('old saves: legacy ids and unknown ids load, render metadata and keep their mood', () => {
  const furn = Object.keys(LEGACY).map((t, i) => ({ id: i + 1, t, x: 0, z: 0, r: 0 }));
  set({ furn, owned: { bed: 1, tv: 2 } } as never);
  assert.equal(get().furn.length, furn.length);
  assert.equal(roomComfort(furn, false), 0, 'old pieces keep their old (count-based) effect only');
  assert.equal(bestRest(furn), 0, 'old bed sleeps the same as before');
  assert.equal(metaOf('nonsense').cat, 'design'); assert.equal(metaOf('constructor').cat, 'design');
  assert.ok(Number.isFinite(moodOf({ ...get(), furn: [...furn, { id: 99, t: 'zzgone', x: 0, z: 0, r: 0 }] })));
});

test('buying deducts money; placing and using applies the effect', () => {
  set({ money: 5000, hygiene: 20, fun: 30, energy: 60 } as never);
  buyFurn('clawfoot'); assert.equal(get().money, 5000 - CATALOG.clawfoot.price); assert.equal(get().owned.clawfoot, 1);
  placeFurn('clawfoot', 0, 0); assert.ok(get().furn.some((f) => f.t === 'clawfoot'));
  const mins = get().mins; activateFurn('clawfoot');
  assert.equal(get().hygiene, 100); assert.ok(get().fun > 30); assert.ok(get().mins >= mins + 45);
  // skills
  set({ money: 5000, energy: 90 } as never); buyFurn('standdesk'); placeFurn('standdesk', 2, 2); const code = get().skills.code; activateFurn('standdesk'); assert.ok(get().skills.code > code);
  // not enough money: nothing happens
  set({ money: 10 } as never); buyFurn('hottub'); assert.equal(get().money, 10); assert.ok(!get().owned.hottub);
});

test('room comfort raises mood, counts each piece once and is capped', () => {
  const base = { ...get(), furn: [] as { id: number; t: string; x: number; z: number; r: number }[] };
  const one = (t: string, id: number) => ({ id, t, x: 0, z: 0, r: 0 });
  assert.equal(roomComfort([one('skyline', 1), one('skyline', 2)], false), 2);
  assert.equal(roomComfort([one('cattree', 1)], false), 0, 'pet pieces need a pet'); assert.equal(roomComfort([one('cattree', 1)], true), 1);
  assert.equal(roomComfort(Object.keys(CATALOG).map(one), true), COMFORT_CAP);
  const lux = { ...base, furn: [one('grandpiano', 1)] }, plain = { ...base, furn: [one('runner', 1)] };
  set({ hunger: 50, energy: 50, fun: 50, social: 50, hygiene: 50, bladder: 50 } as never);
  assert.ok(moodOf({ ...get(), ...lux }) > moodOf({ ...get(), ...plain }));
});

test('a better bed gives more energy from the same sleep', () => {
  const run = (bed: string) => { resetGame(); Math.random = () => 0.9; createCharacter({ name: 'T', look: 0, traits: [], dream: 'house', start: 'baishizhou' }); Math.random = realRandom; set({ furn: [{ id: 1, t: bed, x: 0, z: 0, r: 0 }], energy: 10, mins: 13 * 60 } as never); sleep(); return get().energy; };
  assert.ok(run('canopybed') >= run('bed'));
  assert.ok(bestRest([{ t: 'canopybed' }]) > bestRest([{ t: 'futon' }]));
});

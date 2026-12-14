// 宠物的测试。运行：npm test
import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { adoptPet, advance, createCharacter, feedPet, get, moodOf, playPet, rehomePet, resetGame, set } from './store';
import { PETS } from './data';
import { LAYOUTS, RAW_STREETS } from './layouts';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const realRandom = Math.random;
beforeEach(() => { resetGame(); Math.random = () => 0.9; createCharacter({ name: '测试', look: 0, traits: [], dream: 'house', start: 'baishizhou' }); Math.random = realRandom; });
const fed = () => set({ hunger: 95, energy: 95, fun: 50, social: 50, hygiene: 95, bladder: 95, sick: null });

/* The sixty places (budget.ts): the pet shop is still painted on the Parkdale street as written, but it is scenery now (no door);
   adoption is arranged from the home card ("Adopt a pet" opens the same 'pet' panel) */
test('老街区里有宠物店', () => {
  assert.ok(RAW_STREETS.village().blds.some((b) => b.place === 'pet'), 'the pet shop on the street as written');
  assert.ok(LAYOUTS.village().blds.some((b) => b.sign === 'Pet Shop' && !b.place), 'on the live street it keeps its sign and has no door');
  const row = readFileSync(join(import.meta.dirname, 'Hud.tsx'), 'utf8').split('\n').find((l) => l.includes('title="Adopt a pet"')) || '';
  assert.ok(row.includes("set({ panel: 'pet' })"), 'the home card has the "Adopt a pet" row that opens the pet panel');
});

test('领养：扣领养费、起名字；钱不够不行；一次只能养一只', () => {
  set({ money: 100 }); adoptPet('dog'); assert.equal(get().pet, null);
  set({ money: 1000 }); adoptPet('cat');
  assert.equal(get().pet?.kind, 'cat'); assert.ok(PETS.cat.names.includes(get().pet!.name)); assert.equal(get().money, 1000 - PETS.cat.price);
  adoptPet('dog'); assert.equal(get().pet?.kind, 'cat'); assert.equal(get().money, 1000 - PETS.cat.price);
});

test('喂食：一天一次；第二天可以再喂', () => {
  set({ money: 1000 }); adoptPet('bird'); set({ pet: { ...get().pet!, fed: -5 } });
  const m = get().money, love = get().pet!.love; feedPet();
  assert.equal(get().money, m - PETS.bird.food); assert.equal(get().pet!.love, love + 3);
  feedPet(); assert.equal(get().money, m - PETS.bird.food);
});

test('陪玩：加娱乐和社交，过 20 分钟；每天只有第一次涨亲密度', () => {
  set({ money: 1000 }); adoptPet('dog'); fed(); const t = get().mins, love = get().pet!.love;
  playPet(); assert.equal(get().mins, t + 20); assert.ok(get().fun > 50); assert.ok(get().social > 50); assert.equal(get().pet!.love, love + 5);
  playPet(); assert.equal(get().pet!.love, love + 5);
});

test('饿着宠物：心情变差、亲密度下降、邻居发短信；喂过心情更好', () => {
  set({ money: 1000 }); adoptPet('cat'); fed(); const happy = moodOf(get());
  set({ pet: { ...get().pet!, fed: Math.floor(get().mins / 1440) - 3 } });
  assert.ok(moodOf(get()) < happy);
  const love = get().pet!.love; for (let i = 0; i < 4; i++) { fed(); advance(360, { rest: true }); }
  assert.ok(get().pet!.love < love); assert.ok(get().sms.some((s) => s.from === 'Auntie next door'));
});

test('送养后可以再领养', () => { set({ money: 2000 }); adoptPet('cat'); rehomePet(); assert.equal(get().pet, null); adoptPet('dog'); assert.equal(get().pet?.kind, 'dog'); });

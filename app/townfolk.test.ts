// The people of the town: names (residentNames.ts), the 300 virtual residents and where they are (residents.ts census), what they say without a model (residentTalk.ts).
// Run: npx tsx --test app/townfolk.test.ts
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { HOME_FOLK } from './homeFolk';
import { bldPeople, hello, homeInside, homePeople } from './households';
import { NAME_IDEAS } from './nameIdeas';
import { CANADIAN_SHARE, ROOTS, fromOf, grewUpHere, rollName, rootsById, rootsOf } from './residentNames';
import { familiarity } from './residentProfile';
import { PLACES, RESIDENT_COUNT, ROOM_MAX, SCENE_MIN, DOOR_MIN, VIRTUAL_POP, awayAt, goingAt, h01, people, personaOf, presentIn, residents, residentsHere, sceneOf, visibleIn, visitorsIn, whereAt, workersIn, workingAt } from './residents';
import { callName, doingLine, placeName, scriptedReply, tipLine, type TalkCtx } from './residentTalk';
import { insideOfPlace } from './placeInside';
import { RESIDENTS_SHOWN } from './StreetResidents';
import { doorScenes, sceneIds, sceneTotal, spotRoom } from './townScenes';
import { DISTRICTS, PLACE_DEFS, STREET_IDS } from './data';
import { SPOT_LIST, SPOTS } from './spots';
import { OPEN_DOORS } from './budget';

/** Chinese-style honorific forms that must not appear in any generated name: "Ah Zhen", "Xiao Song", "Lao Pan", "Da Liu", "Wang Jie", "Chen Ge", doubled syllables ("Weiwei") */
const HONORIFIC = /^(Ah|Xiao|Lao|Da|A)[ -][A-Z]|\s(Jie|Ge)$/;
const doubled = (n: string) => /^([A-Z][a-z]+)([a-z]+)$/.test(n) && (() => { const half = n.length / 2; return Number.isInteger(half) && n.slice(0, half).toLowerCase() === n.slice(half).toLowerCase(); })();
/** Toronto time on 27 November 2026 (EST, UTC−5), hour:min, day days later */
const at = (hour: number, min = 0, day = 0) => Date.UTC(2026, 10, 27 + day, hour + 5, min);
/** the hours sampled all through these tests: night, dawn, rush hour, work, lunch, afternoon, evening, late (two days: a Friday and a Saturday) */
const HOURS: [number, number, number][] = [[0, 30, 0], [3, 0, 0], [4, 45, 0], [6, 10, 0], [8, 30, 0], [10, 0, 0], [12, 15, 0], [14, 40, 0], [17, 5, 0], [19, 30, 0], [21, 50, 0], [23, 20, 0], [4, 0, 1], [11, 0, 1], [20, 0, 1]];

test('names: no Chinese-style honorific forms anywhere; given name first; every name reads as a name', () => {
  const all = people();
  for (const r of all) {
    assert.ok(!HONORIFIC.test(r.name), `${r.id} ${r.name}`); assert.ok(!doubled(r.name), `${r.id} ${r.name} is a doubled nickname`);
    assert.ok(r.name.length >= 2 && r.name.length <= 30, r.name); assert.ok(!/\d/.test(r.name), `${r.name} carries a number`);
    assert.match(r.name, /^[A-ZÀ-Ý]/, r.name); assert.ok(!/[　-鿿]/.test(r.name + r.from + r.job), r.name);
  }
  for (const g of ROOTS) for (const n of [...g.m, ...g.f, ...g.sur]) assert.ok(!HONORIFIC.test(n + ' X') && !/^(Xiao|Lao|Ah) /.test(n), `${g.id}: ${n}`);
  /* the forms that do appear: full name, first name, first name + initial, Mr./Ms./Mrs. Surname, Auntie/Uncle Given */
  const gen = residents().filter((r) => r.roots !== 'folk'), form = (re: RegExp) => gen.filter((r) => re.test(r.name)).length;
  assert.ok(form(/^[^ .]+( [^ .]+)+$/) > gen.length * 0.5, 'most people go by a full name');
  assert.ok(form(/^(Mr\.|Mrs\.|Ms\.) /) >= 3 && form(/^[^ ]+$/) >= 10 && form(/ [A-Z]\.$/) >= 5, 'titles, first names and initials all occur');
  for (const r of gen) if (/^(Mr\.|Mrs\.|Ms\.) /.test(r.name)) { assert.ok(r.age >= 40, `${r.name} is ${r.age}`); assert.equal(/^Mr\./.test(r.name), r.sex === 0, r.name); }
  for (const r of all) if (/^(Auntie|Uncle) /.test(r.name) && r.roots !== 'folk') { assert.ok(r.age >= 48, r.name); assert.equal(/^Uncle/.test(r.name), r.sex === 0); assert.ok(rootsById(r.roots)!.kin); }
  /* the sign-up "Pick one for me" list too */
  for (const n of NAME_IDEAS) assert.ok(!HONORIFIC.test(n) && !doubled(n), n);
});

test('names: deterministic (door plates stay the same between sessions), unique among the 300, the hand-written 44 untouched', () => {
  const a = people().map((r) => `${r.name}|${r.from}|${r.job}|${r.roots}`), again = people().map((r) => `${r.name}|${r.from}|${r.job}|${r.roots}`);
  assert.deepEqual(a, again);
  /* rolling the same numbers gives the same name; the generator has no hidden state */
  for (let i = 44; i < 300; i += 9) { const r = residents()[i], g = rootsOf(h01(i, 19)); assert.equal(g.id, r.roots, r.name); const u: [number, number, number, number] = [h01(i, 20), h01(i, 60), h01(i, 100), h01(i, 140)]; assert.deepEqual(rollName(g, r.sex, r.age, u), rollName(g, r.sex, r.age, u)); }
  assert.equal(new Set(residents().map((r) => r.name)).size, RESIDENT_COUNT);
  HOME_FOLK.forEach((f, i) => { assert.equal(residents()[i].name, f.n); assert.equal(residents()[i].roots, 'folk'); });
  for (let k = 0; k < RESIDENT_COUNT; k += 23) assert.equal(homeInside(k).title, residents()[k].name + '\'s home');
  /* a pinned sample, so an accidental change to the tables or the hash shows up here (door plates would change for every player) */
  assert.deepEqual([60, 120, 180, 240, 299].map((i) => residents()[i].name), PINNED);
});
const PINNED = ['Patrick', 'Ashley Marshall', 'Tae-hoon K.', 'Katherine Gallagher', 'Eric'];

test('names: a bit more than half Canadian-style, the rest newcomer names; first and last name come from the same background; home towns match', () => {
  assert.ok(CANADIAN_SHARE > 0.55 && CANADIAN_SHARE < 0.6, 'the weights: ' + CANADIAN_SHARE.toFixed(3));
  const gen = people().filter((r) => r.roots !== 'folk'), share = (list: typeof gen) => list.filter((r) => rootsById(r.roots)!.ca).length / list.length;
  assert.ok(share(gen) > 0.53 && share(gen) < 0.62, 'everybody: ' + share(gen).toFixed(3));
  const street = gen.filter((r) => r.i < RESIDENT_COUNT); assert.ok(share(street) > 0.5 && share(street) < 0.64, 'the 300: ' + share(street).toFixed(3));
  /* plenty of different communities among the 300, each newcomer group present in the wider town */
  assert.ok(new Set(street.map((r) => r.roots)).size >= 18, 'backgrounds among the 300: ' + new Set(street.map((r) => r.roots)).size);
  for (const g of ROOTS) assert.ok(gen.some((r) => r.roots === g.id), 'nobody from ' + g.id);
  const english = new Set([...ROOTS[0].m, ...ROOTS[0].f]);
  for (const r of gen) {
    const g = rootsById(r.roots)!;
    /* where they came from: a Canadian town for Canadian-style names; a city abroad for newcomers, or (English first name + family surname) another Canadian city they grew up in */
    assert.ok(g.from.includes(r.from) || (!g.ca && grewUpHere(r.from)), `${r.name} (${g.id}) from ${r.from}`);
    if (g.ca) assert.ok(grewUpHere(r.from), `${r.name} from ${r.from}`);
    assert.notEqual(r.from, 'Toronto', 'the line under the name says how many years they have been in Toronto');
  }
  /* the mix is realistic, not random: the surname always belongs to the background; the given name is from the same background or an English first name where that happens */
  for (const g of ROOTS) for (const sex of [0, 1] as const) for (let k = 0; k < 60; k++) {
    const got = rollName(g, sex, 30, [h01(k, 1), h01(k, 2), 0.1, h01(k, 3)]); if (!got) continue;
    assert.ok(g.sur.includes(got.sur)); assert.ok((sex ? g.f : g.m).includes(got.given) || (got.mixed && !!g.mix && english.has(got.given)), `${g.id}: ${got.name}`);
    assert.equal(got.name, got.given + ' ' + got.sur); assert.notEqual(got.given, got.sur);
  }
  assert.ok(gen.some((r) => { const g = rootsById(r.roots)!; return !g.ca && english.has(r.name.split(' ')[0]) && g.sur.includes(r.name.split(' ').slice(1).join(' ')); }), 'somebody like "Jessica Nguyen"');
  assert.equal(fromOf(ROOTS[0], false, 0.5, 0.1), fromOf(ROOTS[0], false, 0.5, 0.9));
  /* first-year lines fit: people who grew up in Canada do not talk about learning English or the day they landed */
  for (const r of gen) if (r.years <= 1 && grewUpHere(r.from)) assert.ok(!/English|the day you land/.test(r.say), `${r.name} from ${r.from}: ${r.say}`);
});

test('jobs are Toronto jobs and fit the age; every resident has a home area and a one-line bio', () => {
  const jobs = new Set(residents().filter((r) => r.roots !== 'folk').map((r) => r.job));
  for (const j of ['GO Train Operator', 'PSW (personal support worker)', 'Registered Nurse', 'Line Cook', 'Uber Driver', 'Software Developer', 'Realtor', 'Construction Worker', 'Barista', 'Warehouse Associate', 'High School Teacher']) assert.ok(jobs.has(j), 'nobody works as ' + j);
  assert.ok([...jobs].some((j) => /U of T|TMU|York University/.test(j)), 'students');
  const places = new Set(PLACES.map((p) => p.id as string));
  for (const r of residents()) {
    if (r.roots !== 'folk') { if (/retired/i.test(r.job)) assert.ok(r.age >= 55, `${r.name}, ${r.age}, ${r.job}`); if (/student|new grad/i.test(r.job)) assert.ok(r.age <= 32, `${r.name}, ${r.age}, ${r.job}`); }
    assert.ok(places.has(r.home), r.name + ' lives nowhere'); assert.ok(r.bio.includes(r.job) && r.bio.includes(r.from) && r.bio.length < 200, r.bio);
    /* a workplace is always somewhere the player can go: a room behind an open door, or the street itself */
    if (r.site) { assert.ok(places.has(r.site.d)); if (r.site.place) assert.ok(doorScenes().some((x) => x.d === r.site!.d && x.place === r.site!.place), `${r.job}: ${r.site.d}/${r.site.place} is not a door`); }
    assert.ok(personaOf(r).includes(r.name) && !/handle/.test(personaOf(r)));
  }
});

test('the town: exactly 300 virtual residents, and the scenes are read from the live tables', () => {
  assert.equal(VIRTUAL_POP, 300); assert.equal(residents().length, VIRTUAL_POP);
  assert.deepEqual(sceneIds(), [...STREET_IDS, ...SPOT_LIST.map((s) => s.id)]); assert.deepEqual(sceneIds().sort(), PLACES.map((p) => p.id as string).sort());
  const doors = doorScenes().filter((x) => !x.spot);
  for (const x of doors) { assert.ok(OPEN_DOORS[x.d].includes(x.place), `${x.d}/${x.place}`); assert.ok(PLACE_DEFS[x.place], x.place); assert.notEqual(x.place, 'home'); }
  for (const x of doorScenes().filter((y) => y.spot)) { assert.ok(SPOTS[x.d]); assert.equal(spotRoom(x.d), x.place); }
  assert.ok(doors.length >= 10 && sceneTotal() === sceneIds().length + doors.length);
});

test('presence: every scene the player can enter has at least two residents at every hour sampled; nobody is in two places; caps hold', () => {
  for (const [h, m, day] of HOURS) {
    const ms = at(h, m, day), tag = `${day ? 'Sat' : 'Fri'} ${h}:${String(m).padStart(2, '0')}`, seen = new Map<number, string>();
    const claim = (i: number, where: string) => { assert.ok(i >= 0 && i < RESIDENT_COUNT); assert.ok(!seen.has(i), `${tag}: r${i} is in ${seen.get(i)} and in ${where}`); seen.set(i, where); };
    /* streets and landmarks */
    for (const p of PLACES) {
      const here = presentIn(p.id, ms); for (const i of here) { claim(i, p.id); assert.equal(whereAt(i, ms), p.id); }
      assert.ok(residentsHere(p.id, ms) >= SCENE_MIN, `${tag}: ${p.id} has ${residentsHere(p.id, ms)}`);
      const drawn = visibleIn(p.id, ms, RESIDENTS_SHOWN); assert.ok(drawn.length <= RESIDENTS_SHOWN); assert.deepEqual(drawn, here.slice(0, RESIDENTS_SHOWN));
      if (!spotRoom(p.id)) assert.ok(drawn.length >= SCENE_MIN, `${tag}: only ${drawn.length} walking on ${p.id}`);
    }
    /* rooms behind doors (a landmark that is one building counts as its room) */
    for (const x of doorScenes()) {
      const inRoom = [...workersIn(x.d, x.place, ms), ...visitorsIn(x.d, x.place, ms)]; for (const i of inRoom) { claim(i, x.d + '/' + x.place); assert.equal(whereAt(i, ms), null, 'inside a room is not out on the street'); assert.equal(sceneOf(i, ms)!.place, x.place); }
      assert.ok(inRoom.length <= ROOM_MAX, `${tag}: ${x.d}/${x.place} holds ${inRoom.length}`);
      /* what the room shows (households.ts): the people who run it plus residents; the residents in it are the 300 only, at least two, at most ROOM_MAX */
      const shown = bldPeople(x.kind, x.d, 0, 1, ms, x.spot ? 0 : RESIDENTS_SHOWN, x.place), res = shown.filter((i) => i < RESIDENT_COUNT);
      assert.equal(new Set(shown).size, shown.length); assert.ok(res.length <= ROOM_MAX);
      if (!x.spot) assert.ok(inRoom.length >= DOOR_MIN && res.length >= DOOR_MIN, `${tag}: ${x.d}/${x.place} has ${res.length} residents`);
      else assert.ok(res.length >= SCENE_MIN, `${tag}: the room of ${x.d} has ${res.length} residents`);
      for (const i of inRoom) assert.ok(shown.includes(i));
    }
    /* everybody else is at home: their own house on the city map */
    let home = 0;
    for (let i = 0; i < RESIDENT_COUNT; i++) {
      const s = sceneOf(i, ms); assert.equal(!!s, seen.has(i), `${tag}: r${i}`); assert.equal(!!awayAt(i, ms), !!s); assert.equal(homePeople(i, ms).includes(i), !s, 'at home exactly when nowhere else');
      if (!s) home++; else assert.ok(PLACES.some((p) => p.id === s.d), s.d);
      if (s && s.why !== 'work') assert.deepEqual(goingAt(i, ms), s); if (s && s.why === 'work') { assert.equal(goingAt(i, ms), null); assert.equal(workingAt(i, ms)?.d, s.d); }
    }
    assert.equal(home + seen.size, VIRTUAL_POP, 'everyone is somewhere, once');
  }
});

test('presence: the same for every player (only the clock decides), steady within the minute, and people move with the hours', () => {
  const ms = at(19, 30), snap = (t: number) => Array.from({ length: RESIDENT_COUNT }, (_, i) => { const s = sceneOf(i, t); return s ? `${s.d}/${s.place || ''}/${s.why}` : 'home'; });
  const a = snap(ms); assert.deepEqual(snap(ms), a); assert.deepEqual(snap(ms + 59000), snap(ms + 1000), 'one answer per minute');
  /* a few minutes later most people are where they were; by the next morning the town has reshuffled */
  const soon = snap(ms + 5 * 60000), morning = snap(at(9, 0, 1)), same = (x: string[], y: string[]) => x.filter((v, i) => v === y[i]).length;
  assert.ok(same(a, soon) > 200, 'after five minutes: ' + same(a, soon)); assert.ok(same(a, morning) < 150, 'next morning: ' + same(a, morning));
  /* the routine shows: more people at work mid-morning than in the evening; meals at noon; out for fun in the evening; home at night */
  const count = (t: number, why: string) => snap(t).filter((v) => v.endsWith('/' + why)).length, homeAt = (t: number) => snap(t).filter((v) => v === 'home').length;
  assert.ok(count(at(10, 30), 'work') > count(at(20, 30), 'work') + 40); assert.ok(count(at(12, 30), 'meal') > count(at(15, 30), 'meal'));
  assert.ok(count(at(20, 30), 'hobby') > count(at(10, 30), 'hobby')); assert.ok(homeAt(at(3, 30)) > homeAt(at(20, 30)) + 50);
  /* someone asked to keep a quiet scene company stays for a while: at 4 a.m. the people on a street barely change over ten minutes */
  const quiet = at(4, 0), before = PLACES.flatMap((p) => presentIn(p.id, quiet)), after = new Set(PLACES.flatMap((p) => presentIn(p.id, quiet + 10 * 60000)));
  assert.ok(before.filter((i) => after.has(i)).length >= before.length * 0.7, 'night walkers swapped too fast');
});

test('chat without a model: replies answer the question, use where they are and what is true about them, and tip only places that can be entered', () => {
  const ms = at(19, 30), base: TalkCtx = { ms, district: 'village', weather: 'Light snow, minus four', season: 'Winter', lines: ['The streetcar is short-turning again.'], n: 0 };
  const names = new Set([...doorScenes().map((x) => placeName(x)), ...SPOT_LIST.map((s) => s.name)]);
  for (const x of doorScenes()) { assert.ok(placeName(x).length >= 3, x.d + '/' + x.place); if (!x.spot) assert.equal(placeName(x), insideOfPlace(x.d, x.place)!.title, 'the tip uses the name on the door'); }
  assert.ok(Object.keys(DISTRICTS).length > 0);
  for (const r of people()) {
    assert.ok(hello('home', r.i, r.name + '\'s home').length >= 4, 'the line they greet you with indoors');
    assert.ok(!/undefined|null|NaN|\{|\}/.test(doingLine(r, base)), r.id);
  }
  for (const r of [...residents().filter((_, i) => i % 7 === 0), people()[RESIDENT_COUNT + 3], people()[people().length - 1]]) {
    const say = (q: string, more: Partial<TalkCtx> = {}) => scriptedReply(r, q, { ...base, ...more });
    assert.ok(say('What do you do for work?').toLowerCase().includes(r.job.toLowerCase().split(',')[0].split(' (')[0]) || /retired|between jobs/i.test(say('What do you do for work?')), `${r.job}: ${say('What do you do for work?')}`);
    assert.ok(say('Where are you from?').includes(r.from)); assert.ok(say('How long have you been in Toronto?').includes(r.from));
    assert.ok(/snow|Layers/.test(say('Cold today, eh?')), say('Cold today, eh?'));
    assert.ok(say('what is your name').includes(callName(r)));
    const tip = say('Anything good to eat around here?'), where = say('Where should I go first?');
    for (const t of [tip, where, tipLine(r, base)]) assert.ok([...names].some((n) => t.includes(n)), `${r.name}: the tip names no place: ${t}`);
    assert.equal(say('Hi there'), say('Hi there'), 'no dice'); assert.ok(say('Hi there').startsWith('Hey.'));
    /* small talk when the question is not recognised: goes round a few different lines, never empty */
    const chat = [0, 1, 2, 3, 4, 5].map((n) => say('hmm', { n })); for (const c of chat) assert.ok(c.length >= 4 && c.length <= 220 && !/undefined|\{|\}/.test(c), c); assert.ok(new Set(chat).size >= 4, chat.join(' | '));
    for (const q of ['What do you do for work?', 'Where are you from?', 'Cold today, eh?', 'Anything good to eat around here?', 'Where should I go first?', 'what do you do for fun', 'where do you live', 'how are you', 'thanks', 'bye', 'how old are you']) { const out = say(q); assert.ok(out.length >= 4 && out.length <= 220 && !/undefined|NaN|\{|\}/.test(out), `${q} → ${out}`); }
  }
  /* a tip never sends the player to the room they are standing in */
  const d0 = doorScenes()[0]; for (let i = 0; i < 300; i += 11) assert.ok(!tipLine(residents()[i], { ...base, district: d0.d, place: d0.place }).includes(placeName(d0) + ' on ') || doorScenes().filter((x) => placeName(x) === placeName(d0)).length > 1);
});

test('online total counts connected players separately from AI residents; friendship works for all residents', () => {
  const read = (f: string) => readFileSync(join(import.meta.dirname, f), 'utf8');
  const top = read('TopBits.tsx');
  assert.ok(!top.includes('VIRTUAL_POP'));
  assert.ok(read('SquarePanel.tsx').includes('AI neighbours are separate') && top.includes('useNet(s => s.online)'));
  for (const f of ['StreetResidents.tsx', 'Roomies.tsx', 'Interior.tsx']) {
    assert.ok(read(f).includes('<OnlineDot '));
    assert.ok(!read(f).includes('<Label '));
  }
  assert.match(read('Interior.tsx'), /i < RESIDENT_COUNT && <OnlineDot/);
  const street = read('Street.tsx');
  assert.ok(street.slice(street.indexOf('function Other('), street.indexOf('function Others(')).includes('<OnlineDot '));
  assert.ok(!street.slice(street.indexOf('function Player('), street.indexOf('function Npc(')).includes('<OnlineDot'));
  for (const f of ['RoomSpots.tsx', 'WorkSelf.tsx']) assert.ok(!/kind="mine"|<OnlineDot/.test(read(f)));
  for (const f of ['../server/index.mjs', '../server/seed.mjs']) assert.ok(!/VIRTUAL_POP|residents\(\)/.test(read(f)), f + ': no resident is ever put on the server as a player');
  /* familiarity (the "You two" line and its five bars) is counted the same way for any of them */
  const turns = [{ role: 'user' as const, content: 'hi' }, { role: 'assistant' as const, content: 'hey' }];
  assert.equal(familiarity([]).label, 'Haven\'t talked'); assert.equal(familiarity(turns).lit, 1);
  for (const i of [0, 150, 299]) assert.ok(residents()[i] && /^r\d{1,4}$/.test(residents()[i].id));
});

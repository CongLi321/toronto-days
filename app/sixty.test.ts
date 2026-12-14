// The enter budget (budget.ts): exactly ENTER_TOTAL places in the whole game can be entered, and every one of them opens a scene of its own.
// The owner's rules (2026-11-27): "everything that has a name can be tapped and entered", so a name marker means a way in, and there are only so many:
// the walkable districts and a few landmarks on the city map, and a few doors on each street. Everything else is scenery.
// "Every one of the sixty scenes is different — no two the same."
// To raise the budget: change ENTER_BUDGET in budget.ts and add ids to MAP_LANDMARKS / OPEN_DOORS until this file passes.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { ALBUM } from './album';
import { DOWNTOWN_BOX, ENTER_BUDGET, ENTER_TOTAL, HOME_DOOR, MAP_BUDGET, MAP_LANDMARKS, MAP_TOWERS_ENTER, MAX_DOWNTOWN_LANDMARKS, OPEN_DOORS, inDowntown, isOpenDoor } from './budget';
import { allBuildings, bldInside, refKey } from './buildings';
import { ABROAD, ACTS, DISTRICTS, ERRANDS, FOODS, JOBS, PLACE_DEFS, PLANS, STATIONS, STREET_IDS, WISHES, isStreet } from './data';
import { roomOfDoor } from './doorRoom';
import { FIND, MAP_MARKS } from './findPlaces';
import { LAYOUTS, RAW_STREETS, type Layout } from './layouts';
import { indoorSpotPlace, insideOfPlace } from './placeInside';
import { PLACE_XZ } from './placeXZ';
import { LINKS } from './roomLinks';
import { REMOVED_SPOTS, SPOT_BY_PIN, SPOT_IDS, SPOT_LIST, SPOTS, spotPlace } from './spots';
import { roomPlan } from './venueRooms';
import { roomOfPlace, type RoomRef } from './venues';
import { HOME_AT, WORK_AT } from './workplaces';
import { readPins } from '../tools/gen-place-xz.mjs';
import { terrainNames } from './terrain';

const src = (f: string) => readFileSync(join(import.meta.dirname, f), 'utf8');
const layout = (d: string): Layout => (LAYOUTS as Record<string, () => Layout>)[d]();
/** The doors of a street as the game sees them: buildings that carry a place, and signposts */
const doorsOn = (d: string): string[] => { const L = layout(d); return [...L.blds.filter((b) => b.place).map((b) => b.place as string), ...Object.keys(L.placeAt || {})]; };
/** The room behind a door on a street (the same one the game opens: the door's sign can pick a variant) */
const roomBehind = (d: string, place: string): RoomRef | null => { const L = layout(d), i = L.blds.findIndex((b) => b.place === place), v = i >= 0 ? bldInside(d, i) : insideOfPlace(d, place); return v ? { kind: v.kind, ...(v.v ? { v: v.v } : {}) } : null; };
/** What you see in a room: its kind and variant, plus the names of the things standing in it. Two rooms with the same signature would look alike */
const roomSig = (r: RoomRef): string => `room:${refKey(r)}:${[...new Set(roomPlan(r, 0).items.filter((it) => it.layer === 'std').map((it) => it.n))].sort().join('|')}`;
/** A street's look in a few words: its name board, the far landmark, the paving, what runs down it and beside it */
const streetSig = (d: string): string => { const L = layout(d); return `street:${[L.led, L.landmark || '-', L.paving, L.streetcar ? 'streetcar' : '-', L.sea ? 'lake' : '-', L.beach ? 'beach' : '-', L.bays ? 'booths' : '-', L.usFlags ? 'us' : '-', L.highway?.num || '-'].join('|')}`; };

interface One { where: 'map' | 'street'; id: string; name: string; sig: string }
/** Every one of the places that can be entered, with the signature of the scene it opens */
function theSixty(): One[] {
  const out: One[] = [];
  for (const d of STREET_IDS) out.push({ where: 'map', id: d, name: DISTRICTS[d].name, sig: streetSig(d) });
  for (const s of SPOT_LIST) { const p = indoorSpotPlace(s.id), v = p ? insideOfPlace(s.id, p) : null; out.push({ where: 'map', id: s.id, name: s.name, sig: v ? roomSig(v) : `outdoor:${s.id}:${s.look.feat || s.look.hero || ''}` }); }
  for (const d of STREET_IDS) for (const p of doorsOn(d)) {
    const r = roomBehind(d, p), b = layout(d).blds.find((x) => x.place === p);
    out.push({ where: 'street', id: `${d}/${p}`, name: roomOfDoor(p, b?.sign, d)?.title || PLACE_DEFS[p]?.name || p, sig: p === HOME_DOOR ? 'home:the player\'s own room' : r ? roomSig(r) : 'card:' + p });
  }
  return out;
}

test('the budget: districts + landmarks + doors, one exported constant', () => {
  assert.equal(ENTER_TOTAL, ENTER_BUDGET.districts + ENTER_BUDGET.landmarks + ENTER_BUDGET.doors);
  assert.equal(MAP_BUDGET, ENTER_BUDGET.districts + ENTER_BUDGET.landmarks);
  assert.equal(ENTER_TOTAL, 80);
  assert.deepEqual({ ...ENTER_BUDGET }, { districts: 19, landmarks: 29, doors: 32 });
  assert.equal(STREET_IDS.length, ENTER_BUDGET.districts);
  assert.equal(MAP_LANDMARKS.length, ENTER_BUDGET.landmarks); assert.equal(new Set(MAP_LANDMARKS).size, MAP_LANDMARKS.length);
  assert.deepEqual(Object.keys(OPEN_DOORS).sort(), [...STREET_IDS].sort(), 'every street has an entry, and only streets');
  assert.equal(Object.values(OPEN_DOORS).reduce((n, l) => n + l.length, 0), ENTER_BUDGET.doors);
  for (const [d, l] of Object.entries(OPEN_DOORS)) { assert.ok((d === 'nantou' ? l.length === 0 : l.length >= 1) && l.length <= 3, `${d}: 1–3 doors`); assert.equal(new Set(l).size, l.length, d); }
  assert.equal(theSixty().length, ENTER_TOTAL);
});

test('map landmarks: exactly the ones in MAP_LANDMARKS are in the game; every other landmark is retired', () => {
  assert.deepEqual(SPOT_LIST.map((s) => s.id).sort(), [...MAP_LANDMARKS].sort());
  for (const id of SPOT_IDS) assert.equal(REMOVED_SPOTS.has(id), !MAP_LANDMARKS.includes(id), id);
  for (const s of SPOT_LIST) {
    assert.ok(!s.more?.length, `${s.id}: no second place inside a landmark (it would be one more name to enter)`);
    assert.deepEqual(Object.keys(layout(s.id).placeAt || {}), [spotPlace(s)], `${s.id}: the only name in the scene is the landmark itself`);
    assert.ok(PLACE_DEFS[spotPlace(s)], s.id); assert.ok(DISTRICTS[s.id], s.id);
  }
  for (const id of SPOT_IDS) if (!MAP_LANDMARKS.includes(id)) { assert.equal(SPOTS[id], undefined, id); assert.equal((LAYOUTS as Record<string, unknown>)[id], undefined, id); assert.equal((DISTRICTS as Record<string, unknown>)[id], undefined, id); }
});

test('streets: the doors on each street are exactly OPEN_DOORS; every other building is scenery', () => {
  let total = 0;
  for (const d of STREET_IDS) {
    const L = layout(d), mine = doorsOn(d);
    assert.deepEqual([...mine].sort(), [...OPEN_DOORS[d]].sort(), d); assert.equal(new Set(mine).size, mine.length, `${d}: one door per place`);
    total += mine.length;
    assert.equal(L.board, null, `${d}: no job board on the street (jobs are on the phone and at the job centre)`);
    for (const p of mine) { assert.ok(PLACE_DEFS[p], `${d}/${p} has a card`); assert.ok(isOpenDoor(d, p), `${d}/${p}`); }
    /* the scenery is untouched: same walls and the same painted signs as the street file draws */
    const raw = RAW_STREETS[d](); assert.equal(L.blds.length, raw.blds.length, d);
    L.blds.forEach((b, i) => { const r = raw.blds[i]; assert.deepEqual([b.x, b.z, b.w, b.d, b.h, b.sign, b.tex], [r.x, r.z, r.w, r.d, r.h, r.sign, r.tex], `${d} #${i}`); if (b.place) assert.equal(b.place, r.place, `${d} #${i}`); });
    assert.ok(L.blds.filter((b) => b.sign && !b.place).length >= 3, `${d}: the street still has painted storefront signs`);
  }
  assert.equal(total, ENTER_BUDGET.doors);
  const everyday = Object.values(OPEN_DOORS).flat();
  assert.equal(new Set(everyday).size,everyday.length,'one address per daily venue across the entire map');
  assert.deepEqual(everyday.filter(p=>roomOfPlace(p)?.kind==='eatery'), ['mcd']);

  /* the player's own front door is one of them, in Parkdale, and only there */
  assert.ok(OPEN_DOORS.village.includes(HOME_DOOR)); assert.equal(STREET_IDS.filter((d) => doorsOn(d).includes(HOME_DOOR)).length, 1); assert.equal(roomOfPlace(HOME_DOOR), null, 'it leads home, not into a shop');
});

test('a name tag on a street ⇔ a door you can enter (Street.tsx)', () => {
  const s = src('Street.tsx');
  /* the places a name tag for a place is drawn: over a building that carries a place, over a signpost (and over the job board, which no layout has any more) */
  assert.ok(s.includes('{b.place && <Label position={[b.x + b.w * 0.3, 5.4, zf + b.face * 1.2]} kind="tag"'), 'only a building with a place gets a name tag');
  assert.ok(s.includes('{L.placeAt && Object.entries(L.placeAt).map(([id, at]) => ('));
  assert.ok(s.includes('{L.blds.map((b, i) => <Building key={i} b={b} T={T} d={district} />)}'), 'no building is entered by tapping its wall');
  assert.ok(!s.includes('roomOfSign'), 'a painted sign no longer opens a room'); assert.ok(!/id: `s:\$\{district\}/.test(s));
  /* walking up to a door: only buildings with a place and signposts offer "Enter" */
  assert.ok(s.includes('for (const b of L.blds) { if (!b.place) continue;'));
  /* the list of buildings the game counts players in has only doors and landmark scenes: nothing for sign-only or plain buildings */
  const cats = new Set(allBuildings().map((b) => b.cat)); assert.ok(!cats.has('sign') && !cats.has('plain'), [...cats].join(','));
  for (const b of allBuildings()) if (isStreet(b.district) && (b.cat === 'door' || b.cat === 'board')) assert.ok(isOpenDoor(b.district, b.v.place), b.at);
});

test('the 60 are 60 different scenes: no two open the same room, and no two rooms hold the same things', () => {
  const all = theSixty(), seen = new Map<string, string>();
  for (const x of all) {
    assert.ok(!x.sig.startsWith('card:'), `${x.id} (${x.name}) only opens a card, not a scene`);
    assert.equal(seen.get(x.sig), undefined, `${x.id} and ${seen.get(x.sig)} open the same scene`); seen.set(x.sig, x.id);
  }
  assert.equal(seen.size, ENTER_TOTAL);
  /* the rooms: 40 different kind/variant pairs (6 indoor landmarks + 33 doors… plus the player's home and the one outdoor landmark make 41 interiors) */
  const rooms = all.filter((x) => x.sig.startsWith('room:')), refs = new Set(rooms.map((x) => x.sig.split(':')[1]));
  assert.equal(rooms.length, ENTER_BUDGET.landmarks + ENTER_BUDGET.doors - 1); /* 2026-11-28: Christie Pits is a room too (arena/pits), so only the player's home is left out */ assert.equal(refs.size, rooms.length, 'every room is its own kind/variant');
  /* and the set of things standing in each room is different too, even across rooms of the same kind */
  const props = new Map<string, string>();
  for (const x of rooms) { const p = x.sig.split(':').slice(2).join(':'); assert.ok(p.split('|').length >= 3, `${x.id}: too few things to tell it apart`); assert.equal(props.get(p), undefined, `${x.id} and ${props.get(p)} hold the same things`); props.set(p, x.id); }
  /* the names on the 60 are all different as well */
  assert.equal(new Set(all.map((x) => x.name)).size, ENTER_TOTAL, all.map((x) => x.name).sort().filter((n, i, a) => a[i - 1] === n).join(', '));
  /* 2026-11-28: Christie Pits is a place on its pad now (arena/pits), like every other landmark; nothing is left as a bare plaza */
  assert.deepEqual(all.filter((x) => x.sig.startsWith('outdoor:')).map((x) => x.id), [], 'no landmark is a bare plaza any more');
  /* streets: each has its own name board, and its own combination of landmark, paving and what runs along it */
  assert.equal(new Set(STREET_IDS.map((d) => layout(d).led)).size, STREET_IDS.length);
});

test('each scene shows what it is: the signature things are in the room', () => {
  const has = (d: string, place: string, ...names: string[]) => { const r = isStreet(d) ? roomBehind(d, place) : roomOfPlace(place); assert.ok(r, `${d}/${place} has a room`); const got = new Set(roomPlan(r, 0).items.map((it) => it.n)); for (const n of names) assert.ok(got.has(n), `${d}/${place} (${refKey(r)}): no "${n}"`); return roomPlan(r, 0); };
  /* the owner's examples */
  const gym = has('fitness', 'gym', 'dumbbell rack', 'bench press', 'squat rack', 'treadmill'); assert.ok([...gym.stand, ...gym.extras].filter((s) => s.a === 'Squat').length >= 5, 'people lifting');
  const park = has('chunjian', 'sp_chunjian', 'infield dirt', 'base', 'bleachers', 'scoreboard', 'hot dog cart', 'dugout bench'); assert.ok(park.extras.length >= 25 && park.movers.length >= 1, 'a crowd in the stands and a ball in the air');
  { const deck = has('chunsun', 'sp_chunsun', 'window mullion', 'glass floor', 'street far below', 'telescope'); /* the skyline and the lake are real things below the deck now (plan.beyond), not panels on a wall */
    assert.equal(deck.walls, 'all'); assert.ok(deck.beyond && deck.beyond.parts.length > 1500 && deck.beyond.fog, 'the deck has fixed glass walls: the ring carries on and the city lies below'); }
  const look = has('bay', 'seaside', 'lookout railing', 'yellow umbrella', 'deck chair'); assert.equal(look.walls, 'none', 'open water beyond the deck'); assert.ok(look.beyond!.parts.some(part=>part.s[0]>100 && part.p[1]<0)); assert.ok(look.movers.length >= 2, 'sailboats on the water');
  const farm = has('cedarfarm', 'sp_cedarfarm', 'dairy cow', 'calf', 'chestnut horse', 'bay horse', 'barley sheaf', 'feed trough');
  assert.equal(farm.walls, 'none');
  assert.equal(farm.items.filter(item => item.n === 'dairy cow').length, 2);
  const casino = has('casino', 'sp_casino', 'blackjack table', 'roulette table', 'reel cabinet bank', 'theatre marquee');
  assert.equal(casino.walls,'all');
  const falls = has('niagara', 'sp_niagara', 'brink viewer', 'gorge interpretation panel', 'viewing bench');
  assert.equal(falls.walls, 'none');
  const lake = has('pinelake', 'sp_pinelake', 'fishing spot', 'fishing report board', 'granite outcrop');
  assert.equal(lake.walls, 'none');
  assert.equal(lake.items.filter(item => item.n === 'fishing spot').length, 3);
  const raptors = has('raptors', 'sp_raptors', 'arena basket', 'maple hardwood', 'practice ball rack', 'lower bowl seats', 'centre hung video board');
  assert.equal(raptors.items.filter(item => item.n === 'arena basket').length, 2);
  has('airport', 'checkin', 'flight board', 'self check-in sign');
  has('bankhall', 'bank', 'counter', 'ATM', 'queue ticket machine'); has('hospital', 'clinic', 'Triage desk', 'Exam room', 'IV chair');
  /* 2026-11-28: the university is Front Campus now (the lawn, University College, a class out on the grass), not a lecture hall */
  const uni = has('szu', 'trip_szu', 'campus lawn', 'University College', 'Lectern', 'lawn bench', 'bookshelf', 'reading table'); assert.equal(uni.walls, 'none'); assert.ok([...uni.stand, ...uni.extras].filter((s) => s.a === 'Sitting' || s.a === 'Clapping').length >= 18, 'a class full of students');
  assert.ok(!new Set(roomPlan({ kind: 'class' }, 0).items.map((it) => it.n)).has('tiered seat row'), 'the night-school classroom is a different room');
  /* the rest of the new scenes, and a few of the old ones */
  has('oct', 'themepark', 'grand staircase', 'suit of armour', 'chandelier', 'pipe organ', 'gothic window');
  has('shekou', 'cruise', 'tour boat', 'ticket booth', 'mooring bollard', 'gangway'); const beach = has('meisha', 'beach', 'boardwalk bench', 'lifeguard station', 'beach umbrella', 'volleyball net', 'swim ring');
  assert.equal(beach.walls, 'none');
  assert.ok(beach.beyond?.parts.some(p => p.p[2] < -50), 'the lake continues past the swimming area');
  assert.ok(beach.items.every(item => item.layer !== 'wall'), 'the shore has an open horizon');
  has('dongmen', 'snack', 'Veggie stall', 'Fish stall', 'Meat stall'); has('yantian', 'fishmkt', 'ice table', 'fish tank'); has('shuibei', 'goldmkt', 'jewellery display case');
  assert.equal(roomBehind('dongmen', 'mcd')?.v, 'fastfood');
  has('longhua', 'sanhe', 'job board', 'interview table'); has('longhua', 'factory', 'assembly line'); has('dafen', 'artshop', 'easel'); has('cbd', 'school', 'classroom desk'); has('cbd', 'cars', 'Show car');
  assert.ok(SPOTS.ballcourt.acts.includes('u_hoops') && SPOTS.ballcourt.look.feat === 'ballcourt', 'the ball courts: hoops and a game');
  /* the university carries the same study mechanic as the night school */
  assert.equal(PLACE_DEFS.trip_szu.special, 'school'); assert.equal(PLACE_DEFS.school.special, 'school');
});

test('everyday life is covered: gym, basketball, bank, hospital, university, store, restaurants, café, school, job centre, home, mall, transit', () => {
  const all = theSixty(), ref = (id: string) => all.find((x) => x.id === id)?.sig.split(':').slice(0, 2).join(':');
  const want: Record<string, string> = {
    fitness: 'room:gym', bankhall: 'room:bank', hospital: 'room:clinic/hospital', szu: 'room:class/lecture', chunsun: 'room:lobby/cntower', chunjian: 'room:arena/ballpark', ballcourt: 'room:arena/pits',
    'village/store': 'room:shop', 'dongmen/mcd': 'room:eatery/fastfood', 'longhua/cinema': 'room:cinema', 'zhongying/ktv': 'room:ktv', 'dongmen/snack': 'room:market/veg',
    'tech/luckin': 'room:cafe', 'zhongying/tea': 'room:cafe/tea', 'gankeng/hatshop': 'room:shop/hat', 'cbd/school': 'room:class', 'cbd/civic': 'room:hall', 'cbd/cars': 'room:showroom',
    'longhua/sanhe': 'room:hall/jobs', 'hqb/market': 'room:market/seg', 'dongmen/port': 'room:hall/luohu', 'airport/checkin': 'room:hall/airport', 'tech/office': 'room:office', 'hk/hkshop': 'room:shop/pharmacy',
  };
  for (const [id, sig] of Object.entries(want)) assert.equal(ref(id), sig, id);
  assert.equal(all.find((x) => x.id === 'village/home')?.sig, 'home:the player\'s own room');
});

test('the city map: a pill or an icon bubble ⇔ a place you can enter', () => {
  const map = src('CityMap.tsx'), { pos, to } = readPins(map) as { pos: Map<string, [number, number]>; to: Map<string, string> };
  /* pin() keeps a name only when it leads somewhere */
  assert.ok(map.includes('!muted && !GONE.has(name) && (!!to || !!SPOT_BY_PIN[name]) && rawPins.push('));
  /* one marker per district; Buffalo is across the border (you enter it through Union Station), so it has no marker */
  const live = [...to.entries()].filter(([name]) => !/St\. James Town|Scarborough Rentals/.test(name)); /* those two old markers are muted in mapGone.ts */
  assert.deepEqual(live.map(([, d]) => d).sort(), STREET_IDS.filter((d) => !ABROAD.includes(d)).sort(), 'every district on this side of the border has exactly one marker');
  assert.deepEqual(ABROAD, ['hk']); assert.ok(OPEN_DOORS.dongmen.includes('port'), 'Union Station is the way across the border'); assert.equal(PLACE_DEFS.port.special, 'port');
  /* the landmark markers: exactly the landmarks in the game */
  const terrainPins = terrainNames().filter((p) => !p.big).map((p) => p.name);
  const spots = [...pos.keys(), ...terrainPins].filter((n) => SPOT_BY_PIN[n]); assert.deepEqual(spots.map((n) => SPOT_BY_PIN[n].id).sort(), [...MAP_LANDMARKS].sort());
  assert.equal(live.length + spots.length + ABROAD.length, MAP_BUDGET, 'markers on the map plus the district across the border');
  /* the markers are pills and bubbles and all lead in; road, river and area names are plain text with no tap */
  /* 2026-11-28: every marker is an icon bubble that opens into a pill with the name when pointed at (MapPin.tsx); "Names" keeps the names up */
  assert.ok(map.includes('<MapPin key={i}') && map.includes('named={names && !far}')); assert.ok(src('MapPin.tsx').includes("kind={open ? 'pill' : 'bubble'}")); assert.ok(map.includes('onClick={() => { if (!to) return; dropArrive(); stamp(`m:${p.name}`); goStreet(to);'));
  assert.ok(map.includes('<Label key={\'road:\' + i} position={[x * MAP_K, 6, z * MAP_K]} text={name} kind="road" px={15} />'));
  assert.ok(map.includes('<Label key={\'area:\' + name} position={[x * MAP_K, 96, z * MAP_K]} text={name} kind="area" px={22} />'));
  assert.ok(!map.includes('a look from afar'), 'no marker that can only be looked at');
  const label = src('Label.tsx'); assert.ok(label.includes("if (kind === 'road') {") && label.includes("if (kind === 'area') {"), 'road and area names are drawn without a box');
  /* a calm map: a short list of road and river names */
  const roads = map.slice(map.indexOf('const ROAD_LABELS'), map.indexOf('export default function CityScene')).match(/\['[^']+', /g) || []; assert.ok(roads.length >= 12 && roads.length <= 30, String(roads.length));
  /* plain buildings on the map are scenery; shop shortcuts are not hung on the map */
  assert.equal(MAP_TOWERS_ENTER, false); assert.ok(map.includes('if (!MAP_TOWERS_ENTER) return;')); assert.deepEqual(MAP_MARKS, ['cars', 'mcd', 'luckin', 'tea', 'bar', 'cinema', 'mahjong', 'ktv', 'store']);
});

test('the landmarks are spread over the city, not all downtown', () => {
  const at = (id: string) => { const p = PLACE_XZ[id]; assert.ok(p, `${id} is in placeXZ.ts (run node tools/gen-place-xz.mjs)`); return p; };
  const down = MAP_LANDMARKS.filter((id) => inDowntown(...at(id)));
  assert.ok(down.length <= MAX_DOWNTOWN_LANDMARKS, down.join(',')); assert.equal(MAX_DOWNTOWN_LANDMARKS, 6);
  assert.deepEqual([...down].sort(), ['ballroom', 'chunjian', 'chunsun', 'dengpic', 'raptors', 'szu'], 'downtown: the CN Tower, Rogers Centre and the St. George campus; the gym, the courts, the bank and the hospital are elsewhere');
  const W = DOWNTOWN_BOX.x0 - 100, E = DOWNTOWN_BOX.x1 + 100, N = -150;
  assert.ok(MAP_LANDMARKS.some((id) => at(id)[0] < W), 'a landmark in the west'); assert.ok(MAP_LANDMARKS.some((id) => at(id)[1] < N), 'a landmark in the north');
  assert.ok(MAP_LANDMARKS.some((id) => !inDowntown(...at(id)) && at(id)[0] > 0 && at(id)[1] < 0 && at(id)[1] > N), 'a landmark in midtown, east of Yonge');
  const dests = [...STREET_IDS.filter((d) => !ABROAD.includes(d)), ...MAP_LANDMARKS];
  assert.ok(dests.some((id) => at(id)[0] < W) && dests.some((id) => at(id)[0] > E) && dests.some((id) => at(id)[1] < N), 'the map destinations span west, east and north of the core');
  assert.deepEqual(Object.keys(PLACE_XZ).sort(), [...dests].sort(), 'placeXZ.ts lists exactly the destinations on the map');
});

/** Can the player get into this place in this district? A door on that street, or the landmark's own place */
const reachable = (d: string, place: string): boolean => (isStreet(d) ? doorsOn(d).includes(place) : !!SPOTS[d] && spotPlace(SPOTS[d]) === place);
const isDest = (d: string): boolean => isStreet(d) || MAP_LANDMARKS.includes(d);

test('nothing in the game sends the player to a place that cannot be entered: jobs, errands, the find-places list, homes, plans, stamps', () => {
  for (const job of Object.keys(JOBS)) {
    assert.ok(job in WORK_AT, `${job} has a workplace entry`); const w = WORK_AT[job]; if (!w) continue;
    assert.ok(isDest(w.d), `${job}: ${w.d}`); if (w.place) assert.ok(reachable(w.d, w.place), `${job}: ${w.d}/${w.place} is not a door`);
    for (const d of w.also || []) assert.ok(w.place && reachable(d, w.place), `${job}: also ${d}`);
  }
  for (const [id, e] of Object.entries(ERRANDS)) assert.ok(e.district ? reachable(e.district, e.place) : [...STREET_IDS, ...MAP_LANDMARKS].some((d) => reachable(d, e.place)), `errand ${id}: ${e.place}`);
  for (const r of FIND) for (const d of r.at) assert.ok(reachable(d, r.place), `find: ${r.place} at ${d}`);
  for (const [h, d] of Object.entries(HOME_AT)) assert.ok(isStreet(d), `home ${h}: ${d}`);
  for (const [id, p] of Object.entries(PLANS)) assert.ok(isDest(p.where), `plan ${id}: ${p.where}`);
  for (const d of Object.keys(STATIONS)) assert.ok(isDest(d), `station ${d}`);
  const pins = readPins(src('CityMap.tsx')) as { to: Map<string, string> };
  for (const set of ALBUM) for (const s of set.stamps) {
    const [tag, a, b] = s.key.split(':');
    if (tag === 'd') assert.ok(isDest(a), s.key);
    else if (tag === 'p') assert.ok(reachable(a, b), `${s.key}: not a door`);
    else if (tag === 'm') assert.ok(SPOT_BY_PIN[a] || pins.to.has(a), `${s.key}: not a marker on the map`);
    else assert.fail(s.key);
  }
  /* the mechanics that used to sit on doors that are scenery now are still reachable: e-bikes at the auto mall, pet adoption from home, the border at Union Station */
  const hud = src('Hud.tsx'); assert.ok(hud.includes('<Row title="Adopt a pet"') && hud.includes('onClick={() => set({ panel: \'pet\' })}'));
  assert.ok(hud.includes('onClick={openUsedBikes}') && hud.includes('onClick={plateEbike}'));
  const shop = src('AutoMallSheets.tsx');
  assert.ok(shop.includes('buyUsedMotorcycle(id)') && shop.includes('onClick={plateEbike}'));
  /* food and wishes: the bubble-tea wish, the "really good meal" wish, and every wish that names acts can still be fulfilled somewhere you can go */
  const places = [...STREET_IDS.flatMap((d) => doorsOn(d)), ...SPOT_LIST.map(spotPlace)];
  const sells = new Set(places.map((p) => PLACE_DEFS[p]?.foods).filter(Boolean));
  assert.ok(Object.values(FOODS).some((f) => f.at === 'tea' && sells.has('tea')), 'the bubble-tea wish');
  assert.ok(Object.values(FOODS).some((f) => f.price >= 40 && sells.has(f.at)), 'the "really good meal" wish');
  const offered = new Set([...places.flatMap((p) => PLACE_DEFS[p]?.acts || []), ...SPOT_LIST.flatMap((s) => s.acts)]);
  for (const w of WISHES) if (['sea', 'sweat', 'learn', 'show', 'yumcha'].includes(w.id)) assert.ok([...offered].some((a) => ACTS[a] && w.ok('act', a)) || Object.entries(FOODS).some(([id, f]) => sells.has(f.at) && w.ok('food', id)), `wish ${w.id}: nothing left that fulfils it`);
  /* rooms reached from inside another room: only the airport terminal's own halls (security, the gate, arrivals), all inside the one door */
  assert.deepEqual(Object.keys(LINKS), ['airport']); assert.ok(OPEN_DOORS.airport.includes('checkin'));
});

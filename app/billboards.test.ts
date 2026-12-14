// Scenery billboards (billboards.ts): the house ads, where the boards stand on the city map, and the boards of every walkable street. Run: npx tsx --test app/billboards.test.ts
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { AD_SLOTS } from '../server/adslots.mjs';
import { ABROAD, STREET_IDS } from './data';
import { LAYOUTS, type Bld } from './layouts';
import { DVP_PATH, RAIL_Z, RING_Z, ROADS_X, STREETS, TOWNS, distToPath, inRiverAt, onLand } from './geo';
import { POSTERS, isBellBlackFriday, posterAt } from './billboardPosters';
import { bannerSpot } from './promoSpot';
import { BB_CLEAR, BUSY_STREETS, MAP_BILLBOARDS, PANEL_H, SHELTER, adIndex, adOrder, liteBoards, mapBillboards, mapBoardSlot, sceneBoards, sceneSlot, sidewalkWidth, streetBoards } from './billboards';

const src = (f: string) => readFileSync(new URL('./' + f, import.meta.url), 'utf8');
const path = (name: string) => STREETS.find((s) => s.name === name)!.path;

test('every campaign has a distinct WebP poster and Haidilao links to its Canadian site', () => {
  assert.deepEqual(POSTERS.map(p => p.id), ['hotpot','bell','blue-mountain']);
  assert.equal(new Set(POSTERS.map(p => p.image)).size,POSTERS.length);
  for (const [i,p] of POSTERS.entries()) {
    assert.equal(adIndex(p.id),i);
    const file = readFileSync(new URL('../public'+p.image,import.meta.url));
    assert.equal(file.toString('ascii',8,12),'WEBP');
    assert.ok(file.length < 300000);
  }
  assert.equal(POSTERS.find(p => p.brand === 'Haidilao')?.link?.url,'https://www.haidilao-inc.com/ca');
  assert.equal(adIndex('nope'),0);
});

test('local campaigns appear on the city map in both rendering modes and lead to the right official site', () => {
  for (const [id,host] of Object.entries({'blue-mountain':'www.bluemountain.ca',bell:'www.bell.ca',hotpot:'www.haidilao-inc.com'})) {
    for (const lite of [true,false]) assert.ok(mapBillboards(lite).some(b => b.ad === id),id);
    const poster = posterAt(adIndex(id));
    assert.equal(new URL(poster.link!.url).hostname,host);
    assert.ok(poster.link!.label && poster.wide);
  }
});

test('Bell switches artwork and destination together at Toronto midnight', () => {
  const bell = adIndex('bell');
  for (const [time,active] of [
    ['2026-11-27T04:59:59Z',false], ['2026-11-27T05:00:00Z',true],
    ['2026-12-02T04:59:59Z',true], ['2026-12-02T05:00:00Z',false],
  ] as const) {
    const seasonal = isBellBlackFriday(Date.parse(time));
    assert.equal(seasonal,active);
    const poster = posterAt(bell,seasonal);
    assert.equal(poster.image,active ? '/billboards/bell-black-friday.webp' : '/billboards/bell-mobility.webp');
    assert.equal(poster.link?.url,'https://www.bell.ca/Bell-Promotions/'+(active ? 'Black-Friday' : 'Offers'));
    assert.equal(poster.id,'bell');
    const file = readFileSync(new URL('../public'+poster.image,import.meta.url));
    assert.equal(file.toString('ascii',8,12),'WEBP');
    assert.ok(file.length < 300000);
  }
});

test('the boards are bookable (2026-11-28): one slot per map board, per street board on a building, per bus shelter, and nothing else', () => {
  const all = AD_SLOTS as { id: string; group: string }[], slots = new Set(all.map((s) => s.id));
  assert.equal(slots.size, all.length, 'slot ids are unique');
  assert.equal(all.filter((s) => s.group === 'City map').length, 6, 'the six screens are still there (the big screen and five roadside screens)');
  /* map: every board has its slot, and every map.bb slot has a board */
  assert.deepEqual(all.filter((s) => s.id.startsWith('map.bb.')).map((s) => s.id).sort(), MAP_BILLBOARDS.map((b) => mapBoardSlot(b.id)).sort());
  /* streets: the slots on the list are exactly the ones the streets draw, and the building board is one of the two kept in power-saving mode */
  const drawn = new Set<string>();
  for (const d of new Set<string>([...STREET_IDS, ...ABROAD])) {
    if (!(d in LAYOUTS)) continue; const list = streetBoards(LAYOUTS[d as keyof typeof LAYOUTS](), d);
    for (const b of list) if (b.slot) { assert.ok(!drawn.has(b.slot), 'drawn twice: ' + b.slot); drawn.add(b.slot); }
    const board = list.find((b) => b.slot === `street.${d}.board`); assert.ok(board && board.kind !== 'shelter', d + ' has a bookable building board');
    assert.ok(liteBoards(list).includes(board!), d + ': the bookable board is also drawn in power-saving mode');
    assert.equal(list.filter((b) => b.slot).length, list.some((b) => b.kind === 'shelter') ? 2 : 1, d);
  }
  assert.deepEqual([...drawn].sort(), all.filter((s) => /^street\.[a-z]+\.(board|shelter)$/.test(s.id)).map((s) => s.id).sort(), 'every street slot is drawn somewhere, and nothing drawn is missing from the list');
  assert.ok(all.length >= 70, 'well over twice as many slots as before (25): ' + all.length);
  /* a booked board can be tapped; still no name pill on any board */
  const draw = src('BillboardsView.tsx'); assert.ok(/openPromo/.test(draw) && /sawPromo/.test(draw)); assert.ok(!/<Label/.test(draw), 'boards carry no name pill');
});

test('city map: at least three times as many boards as before, along every highway, by Pearson and Pacific Mall, in every outer town, spread out', () => {
  const before = (src('Promos.tsx').match(/\{ slot: 'map\./g) || []).length + 1 /* the big screen at Yonge-Dundas Square */;
  assert.equal(before, 6);
  assert.ok(MAP_BILLBOARDS.length >= 22, `boards on the map: ${before} before, ${before + MAP_BILLBOARDS.length} now`);
  const ids = new Set<string>();
  for (const b of MAP_BILLBOARDS) {
    assert.ok(!ids.has(b.id), 'duplicate board ' + b.id); ids.add(b.id);
    assert.ok(POSTERS.some((a) => a.id === b.ad), b.id + ' shows an ad that does not exist: ' + b.ad); assert.ok(b.where, b.id + ' does not say where it is');
    assert.ok(onLand(b.p[0], b.p[1], 6) && !inRiverAt(b.p[0], b.p[1], 6), b.id + ' stands in the water');
    if (b.roof) { assert.ok(b.roof >= 8 && b.roof <= 60, b.id + ' roof height'); continue; }
    /* a mast on the ground: beside the road, never on it (the straight main roads, then every expressway and arterial) */
    if (Math.abs(b.p[0]) < 620) assert.ok(Math.abs(b.p[1] - RING_Z) > 13 && Math.abs(b.p[1]) > 15 && Math.abs(b.p[1] - RAIL_Z) > 9, b.id + ' stands on an east–west main road'); /* further out the 401 and the QEW follow a curve: they are in STREETS, below */
    for (const rx of ROADS_X) assert.ok(Math.abs(b.p[0] - rx) > 12 || b.p[1] < -190 || b.p[1] > 196, b.id + ' stands on a north–south main road');
    for (const s of STREETS) assert.ok(distToPath(b.p[0], b.p[1], s.path) > s.w / 2 + 2, b.id + ' stands on ' + s.name);
  }
  const near = (f: (b: { p: [number, number] }) => boolean) => MAP_BILLBOARDS.filter(f).length;
  assert.ok(near((b) => Math.abs(b.p[1] - RING_Z) < 40 && Math.abs(b.p[0]) < 560) >= 2, 'two along the 401 inside the city');
  assert.ok(near((b) => Math.abs(b.p[1] - RAIL_Z) < 40 && b.p[0] > -570 && b.p[0] < 216) >= 2, 'two along the Gardiner');
  assert.ok(near((b) => distToPath(b.p[0], b.p[1], DVP_PATH) < 40) >= 1, 'one on the DVP');
  assert.ok(near((b) => distToPath(b.p[0], b.p[1], path('Highway 427')) < 40) >= 1, 'one on the 427 (by Pearson)');
  assert.ok(near((b) => distToPath(b.p[0], b.p[1], path('QEW')) < 40) >= 1, 'one on the QEW');
  for (const t of TOWNS) assert.ok(near((b) => Math.hypot(b.p[0] - t.x, b.p[1] - t.z) < t.r + 90) >= 1, 'one at ' + t.name);
  assert.ok(near((b) => b.p[0] < -560) >= 2, 'Mississauga side'); assert.ok(near((b) => b.p[0] > 330 && b.p[0] < 700) >= 1, 'Scarborough'); assert.ok(near((b) => b.p[1] < -110 && Math.abs(b.p[0]) < 200) >= 1, 'North York');
  assert.ok(near((b) => Math.hypot(b.p[0] - 270, b.p[1] + 290) < 60) >= 1, 'by Pacific Mall');
  assert.ok(near((b) => Math.hypot(b.p[0] - 24, b.p[1] - 62) < 70) >= 2, 'screens on the buildings around Yonge-Dundas Square');
  /* not all downtown: most of them are more than 150 from the core; no two on top of each other */
  assert.ok(near((b) => Math.hypot(b.p[0] + 40, b.p[1] - 60) > 150) > MAP_BILLBOARDS.length / 2, 'too many boards downtown');
  MAP_BILLBOARDS.forEach((a, i) => MAP_BILLBOARDS.slice(i + 1).forEach((b) => assert.ok(Math.hypot(a.p[0] - b.p[0], a.p[1] - b.p[1]) > 28, a.id + ' and ' + b.id + ' stand on top of each other')));
  /* and none crowding a bookable screen (their positions are the MAP_BOARDS list in Promos.tsx, the big screen is at [24, 62] in AdBoard.tsx): a paid ad keeps a clear view */
  const paid = [...src('Promos.tsx').matchAll(/\{ slot: 'map\.[a-z.]+', p: \[(-?\d+), (-?\d+)\] \}/g)].map((m) => [+m[1], +m[2]]); assert.equal(paid.length, 5);
  for (const b of MAP_BILLBOARDS) { for (const [x, z] of paid) assert.ok(Math.hypot(b.p[0] - x, b.p[1] - z) > 60, b.id + ' crowds the bookable screen at ' + x + ', ' + z); assert.ok(Math.hypot(b.p[0] - 24, b.p[1] - 62) > 28, b.id + ' crowds the big screen'); }
  assert.ok(BB_CLEAR >= 18, 'highway boards clear the houses (15 high) under them');
});

test('city map in power-saving mode: fewer boards, still one in every part of the map', () => {
  const lite = mapBillboards(true), all = mapBillboards(false);
  assert.equal(all.length, MAP_BILLBOARDS.length); assert.ok(lite.length >= 5 && lite.length <= all.length * 0.6, `lite keeps ${lite.length} of ${all.length}`);
  assert.ok(lite.some((b) => b.p[0] < -560) && lite.some((b) => b.p[0] > 700) && lite.some((b) => Math.abs(b.p[0]) < 300 && b.p[1] < -100) && lite.some((b) => b.p[1] > 100), 'lite boards are spread west, east, north and along the lake');
});

test('streets: every walkable street shows at least two boards, the commercial ones at least four; none on a building with a door; nothing in the way', () => {
  assert.equal(STREET_IDS.length, 19);
  for (const d of STREET_IDS) {
    const L = LAYOUTS[d](), list = streetBoards(L, d), front = (b: Bld) => b.z + b.face * (b.d / 2), banner = bannerSpot(L, d);
    assert.ok(list.length >= 2, d + ' shows only ' + list.length + ' board(s)'); if (BUSY_STREETS.includes(d)) assert.ok(list.length >= 4, d + ' is a commercial street and shows only ' + list.length);
    assert.ok(list.length <= 6, d + ' has too many boards (' + list.length + ')');
    assert.equal(new Set(list.map((b) => b.ad)).size, Math.min(list.length, POSTERS.length), d + ' uses the available campaigns');
    for (const b of list) assert.ok(POSTERS[b.ad], d + ' shows an ad that does not exist');
    assert.deepEqual(streetBoards(L, d), list, d + ': the same boards every time');
    for (const b of list) {
      assert.ok(b.x > L.bounds[0] && b.x < L.bounds[1], d + ' has a board outside the street');
      if (b.kind === 'shelter') {
        const sw = sidewalkWidth(L), at = b.at as [number, number]; assert.ok(sw > 0, d + ' has a bus shelter but no sidewalk');
        /* on the north sidewalk, at the curb side of it, lower than the awnings; the side people walk in on (z > 0) stays clear */
        assert.ok(at[1] < 0 && L.start[1] > at[1] + 3, d + ': the shelter is on the side people walk in on');
        assert.ok(-at[1] + SHELTER.depth / 2 <= L.half - 0.9 && -at[1] - SHELTER.depth / 2 >= L.half - sw, d + ': the shelter is not on the sidewalk');
        assert.ok(SHELTER.top < 2.5 && b.y + PANEL_H / 2 <= SHELTER.top, d + ': the shelter is taller than the awnings above it');
        for (const [tx, tz] of L.trees) assert.ok(tz > 0 || Math.abs(tx - at[0]) > SHELTER.len / 2 + 0.5 || Math.abs(tz - at[1]) > 2, d + ': the shelter stands in a tree');
        for (const [lx, lz] of L.lamps) assert.ok(lz > 0 || Math.abs(lx - at[0]) > SHELTER.len / 2 + 0.4, d + ': the shelter stands on a lamp post');
        /* at a joint between two buildings: no door (they are at 0.3 of the width from the centre) behind it */
        for (const q of L.blds) if (q.face === 1 && q.place && Math.abs(front(q) + L.half) < 1.5) assert.ok(Math.abs(q.x + q.w * 0.3 - at[0]) > SHELTER.len / 2 + 0.75, d + ': the shelter stands in front of the door of ' + q.place);
        continue;
      }
      const on = L.blds.filter((q) => q.face !== 0 && q.face === b.side && Math.abs(q.x - b.x) <= q.w / 2 && b.z > q.z - q.d / 2 - 0.5 && b.z < q.z + q.d / 2 + 0.5);
      assert.equal(on.length, 1, d + ': a board at x ' + b.x + ' is not on exactly one building'); const q = on[0];
      assert.ok(!q.place, d + ': a board hangs on a building with a door (' + q.place + '): it would crowd the name tag');
      assert.ok(b.w <= q.w - 1 && b.h > 2.4, d + ': board size');
      assert.ok(!(banner && Math.abs(q.x - banner.x) < q.w / 2 + 1), d + ': a board on the building that holds the street banner');
      if (b.kind === 'wall') { assert.ok(b.y - b.h / 2 >= 5.4, d + ': a wall poster covers the shop sign (signs end 4.93 up)'); assert.ok(b.y + b.h / 2 <= q.h - 0.5, d + ': a wall poster sticks out above its wall'); assert.ok(Math.abs(b.z - front(q)) < 0.3, d + ': a wall poster is not on the wall'); }
      else { assert.equal(b.kind, 'roof'); assert.ok(q.roof !== 'gable' && b.from !== undefined && b.from >= q.h && b.y - b.h / 2 >= b.from + 0.8, d + ': a rooftop board sinks into the roof'); assert.ok(b.y - b.h / 2 >= 5.5, d + ': a rooftop board down at the shop signs'); }
    }
    const lite = liteBoards(list); assert.equal(lite.length, 2, d + ' in power-saving mode'); if (list.length > 2) assert.ok(lite.length < list.length);
    const ads = adOrder(d); assert.equal(new Set(ads).size, ads.length, d + ': adOrder repeats itself');
  }
  /* a landmark scene has no street furniture at all */
  const spot = Object.keys(LAYOUTS).find((k) => !(STREET_IDS as string[]).includes(k)); if (spot) assert.deepEqual(streetBoards(LAYOUTS[spot as keyof typeof LAYOUTS](), spot), []);
});

test('the places you enter have billboards too (2026-11-29): five round the pad, one of them bookable, none on the floor or behind it', () => {
  const all = AD_SLOTS as { id: string; group: string }[], scene = all.filter((s) => s.group === 'Scene billboards').map((s) => s.id);
  assert.equal(scene.length, 24, '18 districts that open into a scene (every street but Chinatown) and 6 landmarks with a pad'); assert.ok(!scene.includes('scene.zhongying') && !scene.includes('scene.chunsun'));
  assert.ok(all.length >= 100, 'a hundred slots in all: ' + all.length);
  for (const id of scene) for (const [w, d] of [[11, 8], [17, 10.5], [28, 16]]) {
    const dist = id.slice(6), list = sceneBoards(w, d, dist); assert.equal(list.length, 5);
    assert.deepEqual(list.filter((b) => b.slot).map((b) => b.slot), [sceneSlot(dist)], 'exactly one bookable board, with the slot of this place'); assert.equal(sceneSlot(dist), id);
    assert.equal(new Set(list.map((b) => b.ad)).size, POSTERS.length, 'all three campaigns appear around the scene');
    for (const b of list) {
      assert.ok(Math.abs(b.x) > w / 2 + 3 || Math.abs(b.z) > d / 2 + 3, 'a board on or right beside the floor');
      assert.ok(!(Math.abs(b.x) < w / 2 + 6 && b.z < -d / 2), 'a board on the strip behind the place (the backdrop stands there)');
      if (b.kind === 'mast') assert.ok(b.y - b.h / 2 >= 4.5, 'a mast board clears the people and the cars under it'); else assert.ok(b.y - b.h / 2 > 0.2 && b.y + b.h / 2 < 2.6, 'the panel is at eye level');
    }
    assert.deepEqual(sceneBoards(w, d, dist), list);
  }
});
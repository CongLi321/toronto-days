// The real-place backdrops (rooms/settings.ts) and the surroundings of every room (rooms/around.ts): every district that opens into a scene has one,
// nothing in them stands on the floor you walk on, the numbers are sane, and the same place gives the same parts every time.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { STREET_IDS } from './data';
import { MAP_LANDMARKS, OUTSKIRTS } from './budget';
import { DISTRICT_SCENE, STROLL_DISTRICTS, indoorSpotPlace, otherPlaces } from './placeInside';
import { AROUND_FOG, GAP, boxOf, cityAround, clearOf, hits, settle } from './rooms/around';
import { boardSpace, sceneBoards } from './billboards';
import { SETTING_IDS, districtOfRoom, settingOf } from './rooms/settings';
import { MOMENTS, momentAt, momentsOf } from './roomMoments';
import { ROOM_KINDS } from './venues';
import type { Part } from './roomKit';

const sane = (parts: Part[], what: string) => { for (const p of parts) { for (const n of [...p.p, ...p.s]) assert.ok(Number.isFinite(n), what + ': a number that is not a number'); assert.ok(p.s.every((s) => Math.abs(s) > 0), what + ': a part with no size'); assert.match(p.c, /^(#[0-9a-f]{6}|@sky|@lit:#[0-9a-f]{6})$/i, what + ': colour ' + p.c); } };

test('only Chinatown is a street you stroll along: every other district opens straight into a scene, and its other doors are on the place bar', () => {
  assert.deepEqual(STROLL_DISTRICTS, ['zhongying','nantou']); for (const d of STROLL_DISTRICTS) assert.equal(indoorSpotPlace(d), null);
  for (const d of STREET_IDS) { if (STROLL_DISTRICTS.includes(d)) continue; const main = indoorSpotPlace(d); assert.ok(main, d + ' opens into a scene'); assert.equal(main, DISTRICT_SCENE[d]); assert.ok(!otherPlaces(d, main!).includes(main!)); }
  assert.deepEqual(Object.keys(DISTRICT_SCENE).sort(), STREET_IDS.filter((d) => !STROLL_DISTRICTS.includes(d)).sort());
});

test('every district that opens into a scene has the backdrop of the real place; the three scenes rebuilt whole bring their own', () => {
  const own = ['chunsun', 'chunjian', 'szu', 'ballcourt', 'raptors', 'dengpic', ...OUTSKIRTS], outdoor: string[] = []; /* the ten on the edges of the city bring their own (rooms/outskirts.ts) */
  for (const d of [...Object.keys(DISTRICT_SCENE), ...MAP_LANDMARKS]) { if (own.includes(d) || outdoor.includes(d)) { assert.ok(!SETTING_IDS.includes(d), d); continue; } assert.ok(SETTING_IDS.includes(d), d + ' has no backdrop'); }
  for (const id of SETTING_IDS) for (const [w, dd] of [[11, 8], [17, 10.5], [28, 16]]) {
    const parts = settingOf(id, w, dd); assert.ok(parts.length >= 6, id + ' is nearly empty'); sane(parts, id); assert.deepEqual(settingOf(id, w, dd), parts, 'the same every time');
    /* nothing of it on the floor of the room, or in front of it: the backdrop is behind the back edge, the skyline further off */
    for (const p of parts) { const inX = Math.abs(p.p[0]) < w / 2 - 0.5, inZ = Math.abs(p.p[2]) < dd / 2 - 0.5; assert.ok(!(inX && inZ && p.p[1] > -0.2 && Math.max(p.s[0], p.s[2]) < 30), `${id}: a part stands on the floor at ${p.p.map((n) => n.toFixed(1))}`); }
  }
  assert.deepEqual(settingOf('nowhere', 12, 8), []); assert.equal(districtOfRoom('p:dongmen:snack:3:20'), 'dongmen'); assert.equal(districtOfRoom('h:7'), '');
});

test('the city round a place: a pad, the street, blocks of buildings; nothing on the floor; water behind a waterfront place', () => {
  for (const [w, d] of [[11, 8], [16, 10], [28, 16]]) {
    const parts = cityAround(w, d, { seed: 5 }); assert.ok(parts.length > 400 && parts.length < 3000, 'parts ' + parts.length); sane(parts, 'around');
    for (const p of parts) if (p.p[1] + p.s[1] / 2 > 0.05) assert.ok(Math.abs(p.p[0]) > w / 2 || Math.abs(p.p[2]) > d / 2, 'something stands on the floor at ' + p.p);
    assert.deepEqual(cityAround(w, d, { seed: 5 }), parts); assert.notDeepEqual(cityAround(w, d, { seed: 6 }), parts);
    const wet = cityAround(w, d, { seed: 5, water: true }); assert.ok(wet.some((p) => p.c === '#2c6f93')); assert.ok(wet.length < parts.length, 'no buildings on the water');
  }
  assert.ok(AROUND_FOG[0] > 20 && AROUND_FOG[1] < 400, 'everything is gone before the camera stops seeing (400 m, RoomCam.tsx)');
});

test('what is going on in a place: every kind of room has a few lines, each with an icon, short enough for the bar; the line follows the clock', () => {
  for (const k of ROOM_KINDS) assert.ok(Object.hasOwn(MOMENTS, k), k + ' has no lines');
  for (const [key, list] of Object.entries(MOMENTS)) { assert.ok(list.length >= 3, key); for (const [icon, text] of list) { assert.ok(icon.length > 0 && text.length >= 12 && text.length <= 52, `${key}: ${text}`); assert.ok(!/[㐀-鿿]/.test(text) && !/\$\d/.test(text), text); } assert.equal(new Set(list.map((m) => m[1])).size, list.length, key); }
  assert.deepEqual(momentsOf('arena', 'ballpark'), MOMENTS['arena/ballpark']); assert.deepEqual(momentsOf('arena', 'nope'), MOMENTS.arena); assert.equal(momentsOf('__proto__').length, 1);
  assert.deepEqual(momentAt('gym', '', 1000), momentAt('gym', '', 5999)); const seen = new Set<string>(); for (let t = 0; t < 60000; t += 6000) seen.add(momentAt('gym', '', t)[1]); assert.equal(seen.size, MOMENTS.gym.length);
});

/** Every pair of different objects in a list of surroundings parts that share space (objects are the parts with the same Part.o) */
function clashes(parts: Part[]): string[] {
  const by = new Map<number, ReturnType<typeof boxOf>[]>(); for (const p of parts) if (p.o) by.set(p.o, [...(by.get(p.o) || []), boxOf(p)]);
  const ids = [...by.keys()], bad: string[] = [];
  for (let i = 0; i < ids.length; i++) for (let j = i + 1; j < ids.length; j++) { const A = by.get(ids[i])!, B = by.get(ids[j])!; if (A.some((a) => B.some((b) => hits(a, b)))) bad.push(`${ids[i]} × ${ids[j]} near ${A[0].slice(0, 3).map((n) => n.toFixed(1))}`); }
  return bad;
}

test('nothing passes through anything (2026-11-29): the surroundings of every kind of place, at every size, have no two objects sharing space, and nothing on the floor', () => {
  for (const kind of ['', ...ROOM_KINDS]) for (const [w, d] of [[11, 8], [13, 8.4], [17, 10.5], [28, 16]]) for (const water of [false, true]) {
    const parts = cityAround(w, d, { seed: 7, kind, water }), what = `${kind || 'plain'} ${w}×${d}${water ? ' water' : ''}`;
    assert.deepEqual(clashes(parts), [], what);
    for (const p of parts) if (p.o) { const b = boxOf(p); assert.ok(!(b[0] < w / 2 && b[3] > -w / 2 && b[2] < d / 2 && b[5] > -d / 2 && b[4] > 0.05), what + ': something reaches onto the floor'); }
    assert.ok(parts.filter((p) => p.o).length > 300, what + ': there is still a city round it');
  }
  /* settle itself: the second of two overlapping objects is dropped, a touching one is too close, a clear one stays; keep is respected */
  const a: Part = { g: 'box', p: [0, 1, 0], s: [2, 2, 2], c: '#000000' }, near: Part = { g: 'box', p: [1.5, 1, 0], s: [2, 2, 2], c: '#000000' }, touch: Part = { g: 'box', p: [2.05, 1, 0], s: [2, 2, 2], c: '#000000' }, far: Part = { g: 'box', p: [5, 1, 0], s: [2, 2, 2], c: '#000000' }, over: Part = { g: 'box', p: [0, 4, 0], s: [2, 2, 2], c: '#000000' };
  assert.deepEqual(settle([[a], [near], [touch], [far], [over]]).map((p) => p.p[0] + ':' + p.p[1]), ['0:1', '5:1', '0:4'], 'the box above is clear: only real overlap counts');
  assert.deepEqual(settle([[a], [far]], [near]).map((p) => p.p[0]), [5]); assert.ok(GAP > 0 && GAP < 0.5);
});

test('the backdrop, the billboards and the city give way to each other in every district', () => {
  for (const id of SETTING_IDS) for (const [w, d] of [[11, 8], [17, 10.5]]) {
    const setting = settingOf(id, w, d), sb = setting.map(boxOf);
    /* the boards that are drawn: the ones clear of the backdrop */
    const boards = sceneBoards(w, d, id).filter((b) => !boardSpace(b).some((x) => sb.some((s) => hits(boxOf(x as Part), s, GAP))));
    assert.ok(boards.length >= 2, `${id} ${w}×${d}: at least two billboards stand clear of the backdrop (${boards.length})`);
    for (const b of boards) for (const x of boardSpace(b)) assert.ok(!sb.some((s) => hits(boxOf(x as Part), s)), id + ': a board in the backdrop');
    /* the city round it, after giving way to both */
    const keep = [...setting, ...boards.flatMap((b) => boardSpace(b) as Part[])], city = clearOf(cityAround(w, d, { seed: 3, kind: 'shop' }), keep), kb = keep.map(boxOf);
    for (const p of city) if (p.o) assert.ok(!kb.some((k) => hits(boxOf(p), k)), `${id}: an object of the city stands in the backdrop or a billboard at ${p.p.map((n) => n.toFixed(1))}`);
    assert.deepEqual(clashes(city), [], id); assert.ok(city.filter((p) => p.o).length > 200, id + ': the city is still there');
  }
});

test('nearby city blocks leave the overview sightline open on every side of the Toronto Zoo pad', () => {
  const side = 26, radius = 39.2, eyeHeight = 32.24;
  const parts = cityAround(side, side, {seed:208, kind:'arena'});
  for (let bearing=0; bearing<360; bearing+=15) {
    const angle=bearing*Math.PI/180;
    for (let t=.05; t<=1; t+=.025) {
      const x=radius*Math.sin(angle)*t, z=radius*Math.cos(angle)*t, y=eyeHeight*t+1.2*(1-t);
      for (const part of parts) {
        if (!part.o || part.g!=='box' || Math.min(part.s[0],part.s[2])<6) continue;
        const [cx,cy,cz]=part.p, [w,h,d]=part.s;
        assert.ok(Math.abs(x-cx)>w/2 || Math.abs(y-cy)>h/2 || Math.abs(z-cz)>d/2,
          'A foreground building hides the habitat at bearing '+bearing);
      }
    }
  }
});

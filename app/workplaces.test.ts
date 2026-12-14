// 上班要到公司去：每份工都说得清在哪上班，那个地方真的在那条街上，进得去；住的地方也都在地图上。
import test from 'node:test';
import assert from 'node:assert/strict';
import { HOMES, JOBS, PLACE_DEFS, type DistrictId } from './data';
import { LAYOUTS } from './layouts';
import { insideOfPlace } from './placeInside';
import { PLACE_XZ } from './placeXZ';
import { kmBetween } from './transit';
import { OUTDOOR } from './venues';
import { HOME_AT, WORK_AT, hereOf, workAt, workDistrict, workName, workWhere } from './workplaces';

const has = (d: string, place: string) => { const L = LAYOUTS[d as DistrictId]?.(); return !!L && (L.blds.some((b) => b.place === place) || !!L.placeAt?.[place]); };

test('每份工都写了在哪上班；满城跑的活就是那五种', () => {
  assert.deepEqual(Object.keys(WORK_AT).sort(), Object.keys(JOBS).sort(), '工作和上班地点要一一对上');
  const roam = Object.keys(WORK_AT).filter((j) => WORK_AT[j] === null).sort();
  assert.deepEqual(roam, ['courier', 'driver', 'elec', 'rider', 'security']);
  for (const j of roam) { assert.equal(JOBS[j].where, 'City-wide', j); assert.equal(workAt(j), null); assert.equal(workName(j), 'City-wide'); assert.equal(workWhere(j), ''); }
  assert.equal(workAt(null), null); assert.equal(workAt('没有这份工'), null);
});

test('上班的地方真的在那条街上，进得去；在屋里干的活有屋里的样子', () => {
  let indoor = 0, outdoor = 0;
  for (const [job, w] of Object.entries(WORK_AT)) {
    if (!w) continue;
    for (const d of [w.d, ...(w.also || [])]) {
      assert.ok(LAYOUTS[d], `${job}：没有 ${d} 这一片`); assert.ok(PLACE_XZ[d], `${job}:${d} 不在地图上，算不出路有多远`);
      if (!w.place) continue;
      assert.ok(PLACE_DEFS[w.place], `${job}：没有 ${w.place} 这个场所`); assert.ok(has(d, w.place), `${job}:${d} 这条街上没有 ${w.place}`);
      const into = insideOfPlace(d, w.place, w.room);
      if (OUTDOOR.has(w.place) && !w.room) { assert.equal(into, null, job + ' 是在外面干的活'); outdoor++; } else { assert.ok(into && into.place === w.place && into.id.startsWith(`p:${d}:${w.place}:`), job); indoor++; }
    }
    assert.ok(workName(job).length >= 2 && workWhere(job).startsWith(' · in '), job);
  }
  /* Sixty places (2026-11-27): WORK_AT was rewritten. Every job with a place works behind an open door or in a kept landmark, so all of them are indoors (42);
     the jobs that used to be done at an outdoor place (the construction site, the port lookout, the job boards) simply have no place now and run on the street (13); no job has a room of its own. */
  assert.equal(indoor, 42, `屋里 ${indoor} 份、外面 ${outdoor} 份`); assert.equal(outdoor, 0);
  const street = Object.entries(WORK_AT).filter(([, w]) => w && !w.place).map(([j]) => j).sort();
  assert.deepEqual(street, ['agent', 'crane', 'daily', 'flyer', 'guard', 'pilot', 'plant', 'port', 'site', 'sort', 'trade', 'trademgr', 'water']);
  for (const [job, w] of Object.entries(WORK_AT)) assert.equal(w?.room, undefined, job + ': no custom room');
  /* 几份有代表性的 */
  assert.equal(workName('dev'), 'Liberty Village · ' + PLACE_DEFS.office.name); assert.equal(workAt('senior')?.d, 'tech'); assert.equal(workAt('line')?.place, 'factory'); assert.equal(workName('trade'), 'Financial District');
  /* The mechanism itself (a place that is outdoors, entered with a room handed in) is still in insideOfPlace: checked with the old trade office as plain input */
  assert.equal(insideOfPlace('cbd', 'tradejobs', { kind: 'office', v: 'trade' })?.kind, 'office', '外贸业务员在楼上的办公室上班'); assert.equal(insideOfPlace('cbd', 'tradejobs'), null, '招聘栏自己是立在外面的');
  assert.equal(insideOfPlace('tech', 'office')?.kind, 'office'); assert.equal(insideOfPlace('longhua', 'factory')?.kind, 'factory'); assert.equal(insideOfPlace('hospital', 'clinic')?.kind, 'clinic'); assert.equal(insideOfPlace('tech', 'None'), null);
});

test('同一种地方不止一处的活：人在哪处附近就在哪处上', () => {
  const n = { d: 'village' as DistrictId, place: 'eat', also: ['dongmen', 'longhua'] as DistrictId[] }; assert.equal(workDistrict(n, 'longhua' as DistrictId), 'longhua'); assert.equal(workDistrict(n, 'dongmen' as DistrictId), 'dongmen'); assert.equal(workDistrict(n, 'tech' as DistrictId), 'village');
  assert.equal(WORK_AT.nurse?.d, 'hospital', '护士在多伦多综合医院上班：全城看病的地方就这一处');
  const d = WORK_AT.dev!; assert.equal(workDistrict(d, 'village' as DistrictId), 'tech'); assert.equal(workDistrict(d, 'tech' as DistrictId), 'tech');
});

test('住处都在地图上；在自己屋里的时候算在家那一片，从家到公司的路算得出来', () => {
  assert.deepEqual(Object.keys(HOME_AT).sort(), Object.keys(HOMES).sort());
  for (const [h, d] of Object.entries(HOME_AT)) { assert.ok(LAYOUTS[d] && PLACE_XZ[d], h); assert.equal(hereOf({ mode: 'room', district: 'hqb' as DistrictId, home: h }), d); assert.equal(hereOf({ mode: 'street', district: 'hqb' as DistrictId, home: h }), 'hqb'); assert.equal(hereOf({ mode: 'map', district: 'cbd' as DistrictId, home: h }), 'cbd'); }
  assert.equal(hereOf({ mode: 'room', district: 'hqb' as DistrictId, home: '没有这种住处' }), 'hqb');
  /* 住雪柏、在自由村上班：要跨半个城；住自由村的就在楼下 */
  const far = kmBetween(HOME_AT.qinghu, WORK_AT.dev!.d), near = kmBetween(HOME_AT.keji, WORK_AT.dev!.d);
  assert.ok(far > 8 && far < 60, '雪柏到自由村 ' + far); assert.equal(near, 0);
  for (const h of Object.values(HOME_AT)) for (const w of Object.values(WORK_AT)) if (w) { const km = kmBetween(h, w.d); assert.ok(Number.isFinite(km) && km >= 0 && km < 120, `${h} → ${w.d}:${km}`); }
});

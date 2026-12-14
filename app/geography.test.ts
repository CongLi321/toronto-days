// Geography check for the city map: which place is east / north of which has to match the real Toronto.
// It reads CityMap.tsx, works out where every place name ends up (tools/gen-place-xz.mjs readPins knows about at(), move() and unmove()),
// and then checks a set of relations a Torontonian would know. Coordinates: x grows to the east, z grows to the south.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { AVE_Z, DON, DVP_PATH, HUMBER, OUTER_Z, RAIL_Z, RING_Z, ROADS_X, ROAD_NAMES, SHORE_Z, STREETS, TOWNS, distToPath, inIslands, inLake, inLand, inRiverAt, inValley } from './geo';

const src = readFileSync(join(import.meta.dirname, 'CityMap.tsx'), 'utf8');
import { readPins } from '../tools/gen-place-xz.mjs';
const { pos, to } = (readPins as (s: string) => { pos: Map<string, [number, number]>; to: Map<string, string> })(src);
const P = (name: string) => { const p = pos.get(name); assert.ok(p, 'not on the map: ' + name); return { x: p![0], z: p![1] }; };
const east = (a: string, b: string) => assert.ok(P(a).x > P(b).x, `${a} should be east of ${b} (x: ${P(a).x} vs ${P(b).x})`);
const north = (a: string, b: string) => assert.ok(P(a).z < P(b).z, `${a} should be north of ${b} (z: ${P(a).z} vs ${P(b).z})`);
/** west → east */
const row = (...names: string[]) => { for (let i = 1; i < names.length; i++) east(names[i], names[i - 1]); };
/** north → south */
const col = (...names: string[]) => { for (let i = 1; i < names.length; i++) north(names[i - 1], names[i]); };
const YONGE = ROADS_X[ROAD_NAMES.indexOf('Yonge St')], DVP = ROADS_X[ROAD_NAMES.indexOf('Bayview Ave')] /* the straight road just west of the Don; the parkway itself is DVP_PATH */, H427 = ROADS_X[ROAD_NAMES.indexOf('Highway 427')];

test('every place name can be read out of the code', () => { assert.ok(pos.size >= 70, 'only ' + pos.size + ' names were read; the reader has to follow the code'); });

test('the skeleton: lake in the south, then the Gardiner, Bloor, the 401, the 407 going north; 427 – Allen – Yonge – Bayview – Kennedy going east', () => {
  assert.ok(SHORE_Z > RAIL_Z && RAIL_Z > AVE_Z && AVE_Z > RING_Z && RING_Z > OUTER_Z);
  assert.deepEqual([...ROADS_X].sort((a, b) => a - b), ROADS_X); assert.equal(ROAD_NAMES.length, ROADS_X.length);
  assert.ok(HUMBER.x1 < YONGE && YONGE < DVP && DVP < DON.x0, 'Humber west of Yonge; the Don runs just east of Bayview');
  assert.ok(H427 < HUMBER.x0, 'Highway 427 is west of the Humber');
  /* the Don Valley Parkway follows the river: south of Bloor it runs up the east bank, never more than a valley's width from the water; it starts at the Gardiner and carries on north past the 407 as the 404 */
  for (const [x, z] of DVP_PATH.filter(([, z]) => z > AVE_Z && z < RAIL_Z)) { const d = distToPath(x, z, DON.path); assert.ok(d > DON.w / 2 && d < DON.valley, 'DVP at z=' + z.toFixed(0) + ' is ' + d.toFixed(0) + ' from the Don'); assert.ok(!inRiverAt(x, z), 'the DVP is not in the river'); }
  assert.equal(DVP_PATH[0][1], RAIL_Z); assert.ok(DVP_PATH[DVP_PATH.length - 1][1] < OUTER_Z);
  for (const n of ['Don Valley Pkwy', 'Highway 400', 'Gardiner Expy', 'QEW', 'Kingston Rd', 'Queen St', 'King St', 'College St', 'Eglinton Ave', 'Lawrence Ave', 'Sheppard Ave', 'Finch Ave', 'Steeles Ave', 'Bathurst St', 'Spadina Ave', 'University Ave', 'Jarvis St', 'Keele St', 'Markham Rd']) assert.ok(STREETS.some((s) => s.name === n), 'no street called ' + n);
  const zOf = (n: string) => STREETS.find((s) => s.name === n)!.path[0][1], xOf = (n: string) => STREETS.find((s) => s.name === n)!.path[0][0];
  assert.ok(zOf('Steeles Ave') < zOf('Finch Ave') && zOf('Finch Ave') < zOf('Sheppard Ave') && zOf('Sheppard Ave') < RING_Z && RING_Z < zOf('Lawrence Ave') && zOf('Lawrence Ave') < zOf('Eglinton Ave') && zOf('Eglinton Ave') < AVE_Z, 'Steeles, Finch, Sheppard, the 401, Lawrence, Eglinton, Bloor from north to south');
  assert.ok(AVE_Z < zOf('College St') && zOf('College St') < zOf('Queen St') && zOf('Queen St') < zOf('King St') && zOf('King St') < RAIL_Z, 'Bloor, College, Queen, King, the Gardiner from north to south');
  assert.ok(xOf('Keele St') < xOf('Bathurst St') && xOf('Bathurst St') < xOf('Spadina Ave') && xOf('Spadina Ave') < xOf('University Ave') && xOf('University Ave') < YONGE && YONGE < xOf('Jarvis St') && xOf('Jarvis St') < xOf('Parliament St') && xOf('Parliament St') < DON.x0, 'Keele, Bathurst, Spadina, University, Yonge, Jarvis, Parliament, the Don from west to east');
});

test('the waterfront from west to east', () => {
  row('Port Credit', 'Lakeview Construction Site', 'Humber Bay Shores', 'Humber Bay Park', 'CNE Ferris Wheel', 'Harbourfront', 'Rogers Centre', 'CN Tower', 'Union Station', 'Ferry Docks', 'Sugar Beach', 'Port Lands', 'Woodbine Beach', 'R.C. Harris Water Plant', 'Scarborough Bluffs', 'Guild Park', 'Rouge Beach', "Frenchman's Bay");
  for (const n of ['Port Credit', 'Humber Bay Shores', 'Harbourfront', 'Rogers Centre', 'CN Tower', 'Union Station', 'Sugar Beach', 'Port Lands', 'Woodbine Beach', "Bluffer's Park"]) assert.ok(P(n).z > RAIL_Z && P(n).z < SHORE_Z, n + ' is on the waterfront, south of the Gardiner');
  assert.ok(P('Humber Bay Shores').x < HUMBER.x0 && P('Humber Bay Park').x < HUMBER.x0 && P('Humber Bay Park').z > P('Humber Bay Shores').z, 'Humber Bay Shores and Humber Bay Park are on the Etobicoke side of the Humber, the park out on its landfill arm');
  assert.ok(P('Sugar Beach').x < DON.x0 && P('Port Lands').x > DON.x1, 'the Port Lands are east of the mouth of the Don');
  for (const n of ['Toronto Islands', "Hanlan's Point", 'Centre Island', "Ward's Island"]) { const p = P(n); assert.ok(inIslands(p.x, p.z) && !inLand(p.x, p.z) && p.z > SHORE_Z + 30, n + ' is on the islands, south of the harbour'); }
  /* the Inner Harbour: open water between the downtown shore and the islands; the islands lie off downtown, between Bathurst and the Don */
  for (const x of [-120, -60, 0, 60, 100]) assert.ok(inLake(x, 215) || inLake(x, 235), 'the harbour is open water at x=' + x);
  assert.ok(P("Hanlan's Point").x > HUMBER.x1 && P("Ward's Island").x < DON.x1, 'the islands sit off downtown');
  /* the Port Lands and the Leslie Street Spit reach south of the nominal shore, east of the harbour; Humber Bay is water south of Sunnyside */
  assert.ok(inLand(250, 225) && inLand(250, 285) && !inLand(250, 330) && inLake(170, 270), 'the spit runs out into the lake south of the Port Lands, with the Eastern Gap west of it');
  assert.ok(inLake(-300, 195) && inLand(-380, 200) && inLand(-214, 200), 'Humber Bay curves in between Humber Bay Park and Ontario Place');
  /* the rivers wind: neither is a straight north–south line, and both reach the lake */
  for (const r of [DON, HUMBER]) { const xs = r.path.map(([x]) => x); assert.ok(Math.max(...xs) - Math.min(...xs) > 40, 'a river that winds'); assert.ok(r.path[r.path.length - 1][1] > RAIL_Z + 40 && r.valley > r.w * 2); }
  assert.ok(inRiverAt(DON.path[20][0], DON.path[20][1]) && inValley(DON.path[20][0] + DON.w, DON.path[20][1]) && !inRiverAt(DON.path[20][0] + DON.w, DON.path[20][1]), 'water in the middle of a wider valley');
  row("Hanlan's Point", 'Centre Island', "Ward's Island");
});

test('downtown sits between the Gardiner and Bloor, around Yonge', () => {
  const core = ['Liberty Village', 'Convention Centre', 'First Canadian Place', 'Royal York Hotel', 'St. Lawrence Market', 'Distillery District', 'Trinity Bellwoods', 'Kensington Market', 'Chinatown', 'Osgoode Hall',
    'Financial District · City Hall', 'Allan Gardens', 'University of Toronto', 'Royal Ontario Museum', "Queen's Park", 'Eaton Centre', 'St. James Town', 'Riverdale Farm', 'Gaming Lounge', 'Spa & Sauna']; /* 2026-11-27 (the sixty places): the hospital left downtown (it is Sunnybrook Hospital in midtown now, see below); the gaming lounge and the spa moved downtown onto the sites the kept landmarks freed */
  for (const n of core) { const p = P(n); assert.ok(p.z > AVE_Z && p.z < RAIL_Z, n + ' is south of Bloor and north of the Gardiner'); assert.ok(p.x > HUMBER.x1 && p.x < DON.x0, n + ' is between the Humber and the Don'); }
  row('Parkdale', 'Liberty Village', 'Convention Centre', 'First Canadian Place', 'Royal York Hotel', 'St. Lawrence Market', 'Distillery District');
  row('Trinity Bellwoods', 'Kensington Market', 'Chinatown', 'Osgoode Hall', 'Financial District · City Hall', 'Eaton Centre', 'Allan Gardens');
  row('University of Toronto', 'Royal Ontario Museum', "Queen's Park", 'Eaton Centre', 'St. James Town', 'Riverdale Farm');
  for (const n of ['Chinatown', 'Kensington Market', 'University of Toronto', 'Financial District · City Hall', 'First Canadian Place', 'Liberty Village']) assert.ok(P(n).x < YONGE, n + ' is west of Yonge');
  for (const n of ['Eaton Centre', 'St. Lawrence Market', 'Distillery District', 'Allan Gardens', 'St. James Town']) assert.ok(P(n).x > YONGE, n + ' is east of Yonge');
  col("Queen's Park", 'Financial District · City Hall', 'First Canadian Place', 'CN Tower');
  col('University of Toronto', 'Chinatown', 'Convention Centre'); col('St. James Town', 'St. Lawrence Market', 'Union Station');
  north('Grenadier Pond', 'Parkdale'); east('Parkdale', 'Grenadier Pond');
});

test('east of the Don: Little India, the Beaches, Scarborough, then Pickering', () => {
  for (const n of ['Little India', 'Woodbine Beach', 'Scarborough Bluffs', 'Guild Park', 'Scarborough Rentals', 'Toronto Zoo', 'Rouge Valley', 'Pickering Village']) assert.ok(P(n).x > DON.x1, n + ' is east of the Don');
  row('Little India', 'Woodbine Beach', 'Scarborough Bluffs', 'Guild Park', 'Pickering Village'); north('Little India', 'Woodbine Beach');
  row('Scarborough Rentals', 'Toronto Zoo'); north('Toronto Zoo', 'Rouge Valley'); north('Rouge Valley', 'Rouge Beach'); north('Pickering Village', "Frenchman's Bay");
});

test('midtown and the north: Casa Loma above Bloor, North York above the 401, Pearson in the north-west, Markham in the north-east', () => {
  for (const n of ['Casa Loma', 'Christie Pits', 'Reference Library', 'Sunnybrook Park', 'Edwards Gardens', 'Sunnybrook Hospital']) { const p = P(n); assert.ok(p.z < AVE_Z && p.z > RING_Z, n + ' is between Bloor and the 401'); }
  /* 2026-11-27: the hospital is Sunnybrook now (it was "Toronto General Hospital", downtown): on Bayview east of Yonge, just south of Sunnybrook Park and west of the Don */
  assert.equal(pos.get('Toronto General Hospital'), undefined); assert.ok(P('Sunnybrook Hospital').x > YONGE && P('Sunnybrook Hospital').x < DON.x0, 'Sunnybrook Hospital is east of Yonge, west of the Don'); north('Sunnybrook Park', 'Sunnybrook Hospital'); east('Sunnybrook Hospital', 'Christie Pits');
  north('Casa Loma', 'University of Toronto'); east('Reference Library', 'Casa Loma'); east('Edwards Gardens', 'Sunnybrook Park'); assert.ok(P('Sunnybrook Park').x < DON.x0);
  /* 2026-11-27: the 24h Gym took the gaming lounge's site in North York (the lounge moved downtown) */
  for (const n of ['North York Centre', 'Earl Bales Park', '24h Gym', 'Pacific Mall', 'Markham Centre', 'Toronto Zoo', 'Pearson Airport']) assert.ok(P(n).z < RING_Z, n + ' is north of the 401');
  assert.ok(Math.abs(P('North York Centre').x - YONGE) < 90, 'North York Centre is on Yonge'); east('North York Centre', 'Earl Bales Park');
  assert.ok(P('Pearson Airport').x < H427 && P('Pearson Airport').z < RING_Z, 'Pearson is west of the 427 and north of the 401');
  row('Pearson Airport', 'Earl Bales Park', 'North York Centre', 'Pacific Mall', 'Markham Centre'); north('Pacific Mall', 'Scarborough Rentals');
  for (const n of ['Pacific Mall', 'Markham Centre', 'Unionville Main St']) assert.ok(P(n).x > DVP, n + ' is in the north-east');
});

test('beyond the 407: Wonderland and the rail yard in Vaughan, Kleinburg and Caledon to the north-west, Unionville and Oshawa to the east', () => {
  for (const n of ["Canada's Wonderland", 'MacMillan Rail Yard', 'McMichael Gallery', 'Caledon Hills', 'Unionville Main St']) assert.ok(P(n).z < OUTER_Z, n + ' is north of the 407');
  row('Caledon Hills', 'McMichael Gallery', "Canada's Wonderland", 'MacMillan Rail Yard', 'Unionville Main St'); north('Unionville Main St', 'Markham Centre');
});

test('the west: Mississauga beyond the 427, Port Credit on the lake, Centennial Park and High Park on the way in', () => {
  /* 2026-11-27: the Bay Street Bank took the spa's site in Mississauga (the spa moved downtown) */
  for (const n of ['Port Credit', 'Port Credit Lighthouse', 'Lakeview Construction Site', 'Absolute Towers', 'Bay Street Bank', 'Centennial Park Conservatory', 'Pearson Airport']) assert.ok(P(n).x < H427, n + ' is west of Highway 427');
  north('Absolute Towers', 'Port Credit'); north('Pearson Airport', 'Absolute Towers'); row('Absolute Towers', 'Grenadier Pond', 'Trinity Bellwoods');
});

test('every district you can walk around has a name on the map', () => {
  const streets = new Set(to.values());
  for (const id of ['village', 'hqb', 'tech', 'cbd', 'bay', 'dongmen', 'longhua', 'meisha', 'shekou', 'oct', 'airport', 'dapeng', 'dafen', 'nantou', 'zhongying', 'gankeng', 'shuibei', 'yantian']) assert.ok(streets.has(id), 'no place name leads to ' + id);
  assert.equal(to.get('Pacific Mall'), 'hqb'); assert.equal(to.get('Chinatown'), 'zhongying'); assert.equal(to.get('Distillery District'), 'nantou'); assert.equal(to.get('Parkdale'), 'village');
});

test('the towns along the lake: Oakville south-west of Port Credit on the QEW, Oshawa east of Pickering on the 401', () => {
  const oak = TOWNS.find((t) => t.name === 'Oakville')!, osh = TOWNS.find((t) => t.name === 'Oshawa')!, qew = STREETS.find((s) => s.name === 'QEW')!, h401 = STREETS.find((s) => s.name === 'Highway 401')!;
  assert.deepEqual([P('Oakville').x, P('Oakville').z], [oak.x, oak.z]); assert.deepEqual([P('Oshawa').x, P('Oshawa').z], [osh.x, osh.z]);
  row('Oakville Harbour', 'Oakville', 'Ford Oakville Plant', 'Port Credit'); assert.ok(P('Oakville').z > P('Port Credit').z, 'Oakville is further down the lake than Port Credit');
  row('Pickering Village', 'Oshawa GO', 'Oshawa', 'Oshawa GM Plant'); col('Ontario Tech University', 'Oshawa', 'Oshawa GM Plant', 'Lakeview Park'); north('Parkwood Estate', 'Oshawa');
  for (const n of ['Oakville', 'Oakville Harbour', 'Oakville GO', 'Ford Oakville Plant', 'Oshawa', 'Oshawa GM Plant', 'Oshawa GO', 'Ontario Tech University', 'Parkwood Estate', 'Lakeview Park']) { const p = P(n); assert.ok(inLand(p.x, p.z) && !inRiverAt(p.x, p.z, 4), n + ' stands on dry land'); assert.equal(to.get(n), undefined, n + ' is not a walkable district yet'); }
  /* the QEW passes Oakville with the Ford plant on its north side and the harbour south of it; the 401 passes between downtown Oshawa (north) and the GM plant (south) */
  const zAt = (path: [number, number][], x: number) => [...path].sort((a, b) => Math.abs(a[0] - x) - Math.abs(b[0] - x))[0][1];
  assert.ok(distToPath(oak.x, oak.z, qew.path) < 60 && P('Ford Oakville Plant').z < zAt(qew.path, P('Ford Oakville Plant').x) && P('Oakville Harbour').z > zAt(qew.path, P('Oakville Harbour').x));
  assert.ok(distToPath(osh.x, osh.z, h401.path) < 60 && P('Oshawa').z < zAt(h401.path, osh.x) && P('Oshawa GM Plant').z > zAt(h401.path, P('Oshawa GM Plant').x));
  assert.ok(!inLand(oak.x, oak.z + 60) && !inLand(osh.x, osh.z + 160), 'both towns are on the lake');
});
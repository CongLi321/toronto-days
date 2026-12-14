import { BRICKS, PI, brick, strip, type Bld, type Layout, type Spec } from './kit';
import { shop } from '../brands';

// ── North York Centre: Yonge St from Sheppard Ave (west end of the scene) up to Finch Ave (east end) ──
// A six-lane main street between glass condo and office towers with shops in their podiums, and what is left of the old two-storey strip in between:
// Korean BBQ, karaoke, noodle and dumpling houses, a phone shop, temp agencies. The North York job centre, Mel Lastman Square and the civic centre,
// the central library, the GO train, and Finch Station (GO train terminus and GO / YRT bus terminal) at the far end. Highway 401 is close by.
//
// The order of `blds` matters (rooms are keyed by building index: p.longhua.sanhe.0 is "No. 1", s.longhua.8 and s.longhua.9 are the two agencies):
// the first eight are on the west (north-of-scene) side, the next twelve on the other side, then the two end blocks; newer buildings come after those.
export function longhua(): Layout {
  const blds: Bld[] = [], B = BRICKS, H = 11;
  /* one building whose left edge is at x0 */
  const put = (x0: number, side: 1 | -1, s: Spec) => { strip(blds, x0, -side * H, side, [s]); };
  // 0–7, north side
  put(-72, 1, { w: 16, h: 14, tex: 'mkt', sign: 'North York Job Centre', c: '#c62828', place: 'sanhe' });
  put(-45, 1, brick(9, 9, 'Budget Noodle House', '#ef6c00', { place: 'noodle', color: B.buff }));
  put(-35, 1, brick(8, 8, 'Top-Up · Phone Repair', '#283593', { color: B.grey, roof: 'cornice' }));
  put(-55, 1, brick(9, 9, 'Karaoke · KTV Lounge', '#6a1b9a', { color: B.black }));
  put(-26, 1, { w: 14, h: 72, d: 14, tex: 'glass', ...shop('myj', 'store') });
  put(37, 1, { w: 15, h: 10, d: 16, color: '#cfd3d6', sign: 'North York Packaging Plant', c: '#37474f', place: 'factory' });
  put(26, 1, { w: 10, h: 7, color: '#eef2f5', sign: 'GO Train · North York Centre', c: '#d3222a', place: 'metro' });
  put(53, 1, { w: 19, h: 12, d: 16, color: '#eef2f5', sign: 'Finch Station · GO Bus Terminal', c: '#1565c0', place: 'station' });
  // 8–19, south side, west → east
  strip(blds, -72, H, -1, [
    brick(9, 9, 'Temp Agency · Daily Pay', '#b71c1c', { color: B.red }), brick(9, 10, 'Cineplex Cinemas Empress Walk', '#29395c', { place: 'cinema', color: B.buff }),
    brick(12, 9, 'Korean BBQ · Tofu Stew', '#c62828', { place: 'eat', color: B.dark }), { w: 9, h: 9, tex: 'brick', color: B.cream, roof: 'cornice', ...shop('lamian') },
    { w: 9, h: 6, color: '#f7f3ee', ...shop('mixue') }, brick(11, 10, 'Mahjong & Tea Lounge', '#2e7d32', { place: 'mahjong', color: B.brown }),
    { w: 9, h: 9, tex: 'brick', color: B.red, roof: 'cornice', ...shop('shaxian') }, { w: 13, h: 6, color: '#dfe3e6', sign: 'Auto Repair · Tires & Oil', c: '#1565c0', place: 'garage' },
    { w: 14, h: 56, d: 14, tex: 'glass', ...shop('cainiao') }, { w: 10, h: 6, color: '#f6ead8', ...shop('wallace') },
    { w: 9, h: 9, tex: 'brick', color: B.buff, roof: 'cornice', ...shop('huangmen') }, { w: 18, h: 84, d: 16, tex: 'glass', sign: 'Condo Tower · Suites', c: '#455a64' },
  ]);
  // 20, 21: the office tower at Sheppard, and the low bus bays of Finch Station closing the far end (it stands just behind the glass front of the station, under the station's white roof)
  blds.push({ x: -81, z: 0, w: 9, d: 40, h: 64, tex: 'glass', face: 0 }, { x: 82.6, z: 0, w: 9, d: 40, h: 9, tex: 'plain', color: '#e4e7ea', face: 0 });
  // newer buildings on the north side: Mel Lastman Square and the civic centre, the library
  put(-11, 1, { w: 22, h: 20, d: 14, tex: 'mkt', sign: 'Mel Lastman Square · Civic Centre', c: '#1b4f9c' });
  put(12, 1, { w: 13, h: 16, d: 14, tex: 'glass', sign: 'North York Central Library', c: '#00695c' });
  // behind the storefronts: condo and office towers on both sides
  for (const [x, z, h] of [[-62, -31, 78], [-38, -33, 96], [-4, -36, 60], [22, -33, 104], [48, -36, 70], [-58, 32, 88], [-30, 34, 66], [-2, 32, 110], [26, 34, 74]] as [number, number, number][]) blds.push({ x, z, w: 15, d: 15, h, tex: 'glass', face: 0 });
  return {
    half: H, len: 164, paving: '#5f5e66', blds, bounds: [-74, 74, -10.4, 10.4], start: [-68, 8.5], yaw: PI / 2, board: [-59.5, 10.2],
    lamps: [[-60, -9.9, 0], [-32, 9.9, PI], [-4, -9.9, 0], [24, 9.9, PI], [52, -9.9, 0]],
    people: [[-66, -9.2], [-58, 9.4], [-49, -9.6], [-41, 9.1], [-22, -9.3], [-19, 9.5], [-8, -9.1], [2, 9.2], [10, -9.5], [17, 9.6], [31, -9.2], [38, 9.1], [47, -9.4], [56, 9.5], [63, -9.1], [68, 9.3]].map(([x, z], i): [number, number, number] => [x, z, (i * 2.4) % 6.28]),
    stalls: [], trees: [[-46, -9.6, 0.6], [-18, 9.6, 0.6], [10, -9.6, 0.6], [38, 9.6, 0.6], [66, -9.6, 0.6]],
    scooters: [[-63, 9.7, 0.2, '#ffc400'], [-14, -9.7, PI, '#1e9bff'], [34, 9.7, 0.3, '#e53935']],
    led: 'North York Centre · Yonge St', road: true, street: 'Yonge St', cross: ['Sheppard Ave', 'Finch Ave'], highway: { num: '401', to: 'Yonge St' }, landmark: 'station',
  };
}

import { BRICKS, PI, brick, crowd, strip, type Bld, type Layout } from './kit';
import { shop } from '../brands';

// ── Financial District · City Hall: Queen St W between University Ave and Yonge St ──
// North side: Osgoode Hall, then City Hall behind Nathan Phillips Square (the two curved towers), Old City Hall with its sandstone
// clock tower at the top of Bay St, the Eaton Centre and Queen station. South side: the PATH entrance, a hotel, and the bank towers
// of Bay St (black steel, gold glass). The 501 streetcar down the middle, hot-dog carts on the sidewalk. The CN Tower is to the south-west.
export function cbd(): Layout {
  const blds: Bld[] = []; const B = BRICKS;
  // north side, west → east
  strip(blds, -70, -10, 1, [
    { w: 20, h: 11, d: 14, tex: 'brick', color: B.cream, roof: 'cornice', sign: 'Osgoode Hall · Law Library', c: '#5d4037' },
    { w: 40, h: 6, d: 16, tex: 'mkt', sign: 'City Hall · Service Counter', c: '#1565c0', place: 'civic' },
    { w: 26, h: 16, d: 16, tex: 'brick', color: '#b9976b', roof: 'mansard', sign: 'Old City Hall', c: '#6d4c41' },
    brick(16, 14, 'Adult Learning · Night School', '#6a1b9a', { place: 'school', d: 12, color: B.red }),
    { w: 18, h: 20, d: 14, tex: 'glass', sign: 'Eaton Centre · Shopping', c: '#b71c1c' },
    { w: 11, h: 8, tex: 'mkt', sign: 'GO Train · Queen', c: '#12a05c', place: 'metro' },
  ]);
  // south side, west → east
  strip(blds, -70, 10, -1, [
    { w: 10, h: 9, tex: 'brick', color: B.grey, roof: 'cornice', ...shop('heytea') },
    { w: 12, h: 9, tex: 'glass', sign: 'PATH · Food Court', c: '#ef6c00', place: 'eat' },
    { w: 16, h: 12, d: 14, tex: 'glass', sign: 'Downtown Auto Mall', c: '#00695c', place: 'cars' },
    { w: 20, h: 64, d: 16, tex: 'brick', color: '#a7a39b', sign: 'Downtown Hotel', c: '#37474f' },
    { w: 22, h: 150, d: 18, tex: 'brick', color: '#22242a', sign: 'Bank Tower · Financial Centre', c: '#b71c1c', place: 'finance' },
    { w: 18, h: 96, d: 16, tex: 'brick', color: '#c8a445', sign: 'Bay St Securities · Brokerage', c: '#283593' },
    brick(14, 12, 'Dim Sum House', '#bf360c', { place: 'yumcha', d: 12, color: B.buff }),
    brick(12, 11, 'Vintage & Thrift', '#ad1457', { place: 'clothes', color: B.grey }),
  ]);
  // behind the south side: more bank towers (black steel, white marble, glass). Nothing tall behind City Hall: its own two towers stand there
  for (const [x, h, c] of [[-48, 110, '#22242a'], [-12, 132, '#e9e6df'], [24, 120, '#22242a'], [58, 88, '']] as [number, number, string][]) blds.push({ x, z: 38, w: 16, d: 16, h, tex: c ? 'brick' : 'glass', ...(c ? { color: c } : {}), face: 0 });
  blds.push({ x: 48, z: -36, w: 18, d: 14, h: 46, tex: 'glass', face: 0 });
  // the two ends: a low stone block across University Ave (the CN Tower shows above it to the south-west), a glass tower across Yonge St
  blds.push({ x: -80, z: 0, w: 10, d: 48, h: 12, tex: 'brick', color: B.cream, face: 0, roof: 'cornice' }, { x: 80, z: 0, w: 10, d: 48, h: 70, tex: 'glass', face: 0 });
  return {
    half: 10, len: 150, paving: '#5f5e66', blds, bounds: [-72, 72, -9.4, 9.4], start: [-64, 7.6], yaw: PI / 2, board: [16, 8.9],
    lamps: [[-58, -9, 0], [-30, 9, PI], [-2, -9, 0], [26, 9, PI], [54, -9, 0]],
    people: crowd(33, 14, -66, 66, 1).map(([x, , r], i): [number, number, number] => [x, (i % 2 ? 1 : -1) * (7.9 + (i % 3) * 0.5), r]),
    /* hot-dog carts on the sidewalk: two by Nathan Phillips Square, one outside the bank tower */
    stalls: [[-36, -8.5, 0], [10, -8.5, 0], [-5, 8.5, PI]],
    trees: [[-62, -8.6, 0.7], [-44, 8.6, 0.7], [-16, -8.6, 0.7], [2, 8.6, 0.7], [30, -8.6, 0.7], [50, 8.6, 0.7]],
    scooters: [[-20, 8.6, 0.2, '#ffc400'], [40, -8.7, PI, '#1e9bff']],
    led: 'Financial District · Queen St W', road: true, streetcar: true, street: 'Queen St W', cross: ['University Ave', 'Yonge St'], cnTower: [-330, 100],
    /* Old City Hall's clock tower and City Hall's two curved towers (Street.tsx finds the two buildings by sign / place) */
    landmark: 'oldcityhall',
    placeAt: { lianhua: [-57, -8.8] }, /* University Ave corner: the way up to Queen's Park */
  };
}

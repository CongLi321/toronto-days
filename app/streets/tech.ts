import { BRICKS, PI, brick, crowd, strip, type Bld, type Layout } from './kit';
import { shop } from '../brands';

// ── Liberty Village: Liberty St between Atlantic Ave and Hanna Ave ──
// Old brick factories (the carpet factory, with its yellow-brick smokestack) turned into tech offices and lofts, a few new glass
// condo towers behind, coffee and lunch counters for the office crowd, a taproom, a spin studio, and the fenced dog park
// everybody in the condos walks to. No streetcar on Liberty St (the 504 runs on King, one block north). The CN Tower is to the east.
export function tech(): Layout {
  const blds: Bld[] = []; const B = BRICKS;
  // north side, west → east: the carpet factory, a gap (the dog park, with the smokestack behind it), then more factory lofts
  const gap = strip(blds, -70, -9, 1, [
    brick(24, 16, 'Carpet Factory Lofts', '#00695c', { place: 'kunpeng', d: 14, color: B.dark }),
    { w: 9, h: 8, tex: 'brick', color: B.buff, roof: 'cornice', ...shop('luckin') },
  ]);
  strip(blds, gap + 15, -9, 1, [
    brick(18, 13, 'Cloudsail Drones', '#37474f', { place: 'yunfan', d: 13, color: B.buff }),
    { w: 9, h: 8, tex: 'brick', color: B.red, roof: 'cornice', ...shop('myj', 'store') },
    { w: 20, h: 44, d: 14, tex: 'glass', sign: 'GTA Cloud Data Centre', c: '#283593', place: 'cloudhub' },
    brick(12, 8, 'Exhibition Station · GO', '#12a05c', { place: 'metro', color: B.cream, roof: 'mansard' }),
    brick(20, 14, 'BitChip', '#4527a0', { place: 'bitchip', d: 13, color: B.red }),
  ]);
  // south side, west → east
  strip(blds, -70, 9, -1, [
    brick(11, 9, 'Lunch Counter · Sandwiches', '#c62828', { place: 'eat', color: B.red }),
    brick(20, 15, 'Liberty St Tech Offices', '#1565c0', { place: 'office', d: 14, color: B.buff }),
    brick(9, 8, 'Salad Bar · Light Meals', '#2e7d32', { color: B.cream }),
    brick(18, 14, 'Spark Incubator', '#ad1457', { place: 'spark', d: 13, color: B.dark }),
    brick(10, 9, 'Craft Brewery · Taproom', '#5d4037', { color: B.black }),
    { w: 18, h: 62, d: 14, tex: 'glass', sign: 'Liberty AI Hub', c: '#1565c0', place: 'zhigu' },
    { w: 8, h: 9, tex: 'brick', color: B.brown, roof: 'cornice', ...shop('muwu') },
    { w: 8, h: 9, tex: 'brick', color: B.buff, roof: 'cornice', ...shop('mdw') },
    brick(10, 10, 'Fitness · Spin Studio', '#00838f', { color: B.grey }),
    brick(9, 8, 'Design Studio', '#6d4c41', { color: B.red }),
  ]);
  // behind: more factory blocks on the north side, the new condo towers of East Liberty on the south side
  for (const [x, h] of [[-60, 15], [0, 17], [36, 14], [62, 16]] as [number, number][]) blds.push({ x, z: -32, w: 16, d: 12, h, tex: 'brick', color: B.dark, face: 0, roof: 'cornice' });
  for (const [x, h] of [[-50, 78], [-14, 60], [22, 92], [56, 70]] as [number, number][]) blds.push({ x, z: 34, w: 15, d: 14, h, tex: 'glass', face: 0 });
  // the two ends: a factory block across Atlantic Ave, a lower one across Hanna Ave (the CN Tower shows above it)
  blds.push({ x: -80, z: 0, w: 10, d: 44, h: 16, tex: 'brick', color: B.red, face: 0, roof: 'cornice' }, { x: 80, z: 0, w: 10, d: 44, h: 13, tex: 'brick', color: B.buff, face: 0, roof: 'cornice' });
  return {
    half: 9, len: 150, paving: '#5f5e66', blds, bounds: [-72, 72, -8.4, 8.4], start: [-64, 6.6], yaw: PI / 2, board: [-22.5, 7.9],
    lamps: [[-58, -8, 0], [-30, 8, PI], [-2, -8, 0], [26, 8, PI], [54, -8, 0]],
    people: crowd(21, 12, -66, 66, 1).map(([x, , r], i): [number, number, number] => [x, (i % 2 ? 1 : -1) * (6.9 + (i % 3) * 0.5), r]),
    stalls: [], trees: [[-44, -7.6, 0.6], [-14, 7.6, 0.6], [12, -7.6, 0.6], [40, 7.6, 0.6], [66, -7.6, 0.6]],
    scooters: [[-33, 7.7, 0.3, '#1e9bff'], [20, -7.7, PI, '#ffc400'], [46, 7.7, 0.2, '#43a047']],
    led: 'Liberty Village · Liberty St', road: true, street: 'Liberty St', cross: ['Atlantic Ave', 'Hanna Ave'], cnTower: [360, 10],
    /* the old carpet-factory smokestack, standing behind the dog park in the gap on the north side (Street.tsx draws both) */
    landmark: 'stack', landmarkAt: [gap + 7, -31],
    placeAt: { techjobs: [-52, 7.9] }, /* the job wall: every opening at the companies on this street, in one place */
  };
}

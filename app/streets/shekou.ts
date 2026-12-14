import { BRICKS, PI, brick, crowd, strip, type Bld, type Layout } from './kit';
import { shop } from '../brands';

// ── Port Credit: Lakeshore Rd E between Stavebank Rd and Hurontario St (Mississauga) ──
// A lakeside village main street at the mouth of the Credit River. The north side is a row of two-storey brick storefronts with patios:
// fish and chips, an ice-cream parlour, a pub, a bait shop, the harbour-cruise office, the GO station at the Hurontario end.
// The south side is open to the harbour: the white-and-red lighthouse, the marina docks full of sailboats, and far out the old lake
// freighter sunk as a breakwater (all drawn by the 'lighthouse' landmark). The QEW runs behind the condo towers to the north;
// the Toronto skyline and the CN Tower are across the water to the east.
export function shekou(): Layout {
  const blds: Bld[] = []; const B = BRICKS;
  // north side, west → east
  strip(blds, -70, -9, 1, [
    brick(9, 8, 'Ice Cream & Desserts','#d81b60', { color: B.pink, roof: 'gable' }),
    { w: 10, h: 9, tex: 'brick', color: B.red, roof: 'cornice', ...shop('luckin') },
    brick(10, 9, 'Fish & Chips', '#1565c0', { place: 'snack', color: B.cream }),
    brick(8, 8, 'Bait & Tackle', '#33691e', { color: B.buff, roof: 'gable' }),
    brick(12, 10, 'The Donegal Arms', '#4e342e', { place: 'bar', color: B.dark }),
    brick(8, 8, 'Butter Tart Bakery', '#b26a00', { color: B.cream, roof: 'gable' }),
    { w: 10, h: 9, tex: 'brick', color: B.red, roof: 'cornice', ...shop('myj', 'store') },
    brick(8, 8, 'Marine Supply', '#37474f', { color: B.grey, roof: 'gable' }),
    brick(12, 10, 'Harbour Cruises · Boat Tours', '#0277bd', { place: 'cruise', color: B.blue }),
    brick(8, 8, 'Kayak & Bike Rentals', '#00838f', { color: B.buff, roof: 'gable' }),
    brick(10, 9, 'Harbour Bistro', '#8e2b2b', { color: B.brown }),
    brick(9, 8, 'Used Books', '#5d4037', { color: B.green, roof: 'gable' }),
    brick(12, 9, 'GO Train · Port Credit', '#00853f', { place: 'metro', color: B.buff, roof: 'mansard' }),
  ]);
  // behind the storefronts: Port Credit's condo towers, and low brick blocks on the side streets
  for (const [x, h] of [[-48, 62], [-6, 44], [36, 74]] as [number, number][]) blds.push({ x, z: -33, w: 16, d: 14, h, tex: 'glass', face: 0 });
  for (const [x, h] of [[-27, 12], [15, 13], [58, 12]] as [number, number][]) blds.push({ x, z: -30, w: 13, d: 12, h, tex: 'brick', color: B.dark, face: 0, roof: 'cornice' });
  // the blocks that close the street at Stavebank Rd and Hurontario St (they stop at the harbour wall)
  blds.push({ x: -80, z: -5, w: 10, d: 28, h: 12, tex: 'brick', color: B.red, face: 0, roof: 'cornice' }, { x: 80, z: -5, w: 10, d: 28, h: 13, tex: 'brick', color: B.buff, face: 0, roof: 'cornice' });
  return {
    half: 9, len: 150, paving: '#5f5e66', blds, bounds: [-72, 72, -8.4, 8.2], start: [-64, 6.8], yaw: PI / 2, board: [34, 7.9],
    lamps: [[-58, 8, PI], [-30, -8, 0], [-2, 8, PI], [26, -8, 0], [50, 8, PI]],
    people: crowd(101, 14, -66, 66, 1).map(([x, , r], i): [number, number, number] => [x, (i % 2 ? 1 : -1) * (6.9 + (i % 3) * 0.5), r]),
    stalls: [], trees: [[-44, -7.6, 0.6], [-16, 7.7, 0.6], [12, -7.6, 0.6], [44, 7.7, 0.6], [66, -7.6, 0.6]],
    scooters: [[-36, -7.7, PI, '#1e9bff'], [20, -7.7, PI - 0.2, '#e53935']],
    led: 'Port Credit · Village on the Lake', road: true, sea: true, landmark: 'lighthouse', placeAt: { seaside: [10, 7.7] },
    street: 'Lakeshore Rd E', cross: ['Stavebank Rd', 'Hurontario St'], highway: { num: 'QEW', to: 'Toronto · Hamilton' }, cnTower: [380, 60],
  };
}

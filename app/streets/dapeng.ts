import { BRICKS, PI, brick, crowd, strip, type Bld, type Layout } from './kit';

// ── Pickering Village: Old Kingston Rd between Church St and Elizabeth St ──
// A small heritage main street: two-storey brick and painted storefronts with gables and cornices: the inn, a bakery, fish and chips,
// antiques, the general store, a pub, a barber, the museum-village heritage centre; the shuttle to Pickering GO at the west corner.
// A heritage church with a steeple stands past the last shop (StreetEast.tsx). Highway 401 runs behind; the lake and a strip of beach are on the south side.
export function dapeng(): Layout {
  const blds: Bld[] = []; const B = BRICKS;
  strip(blds, -68, -9, 1, [
    brick(13, 7, 'Shuttle Bus · Pickering GO Station', '#00853f', { place: 'shuttle', color: B.buff, roof: 'mansard' }),
    brick(12, 10, 'Village Inn · Bed & Breakfast', '#6d4c41', { place: 'inn', color: B.cream, roof: 'gable' }),
    brick(9, 8, 'Village Bakery', '#b26a00', { color: B.red, roof: 'gable' }),
    brick(12, 9, 'Fish & Chips · Seafood', '#1565c0', { place: 'seafood', color: B.blue }),
    brick(10, 9, 'Antiques & Gifts', '#5d4037', { color: B.brown }),
    brick(10, 8, 'General Store', '#2e7d32', { place: 'store', color: B.green, roof: 'gable' }),
    brick(11, 9, 'The Old Mill Pub', '#4e342e', { color: B.dark }),
    brick(9, 8, 'Bubble Tea · Ice Cream', '#d81b60', { place: 'tea', color: B.pink, roof: 'gable' }),
    brick(8, 8, 'Barber Shop', '#37474f', { color: B.buff }),
    brick(15, 9, 'Pickering Museum Village', '#4e342e', { place: 'fort', color: B.red, roof: 'gable', d: 12 }),
  ]);
  // the houses on the side streets behind the shops
  for (const [x, h, c] of [[-60, 8, B.red], [-40, 9, B.buff], [-18, 8, B.dark], [6, 9, B.cream], [28, 8, B.red]] as [number, number, string][]) blds.push({ x, z: -32, w: 10, d: 10, h, tex: 'brick', color: c, face: 0, roof: 'gable' });
  return {
    half: 9, len: 150, paving: '#5f5e66', blds, bounds: [-66, 66, -8.4, 8.4], start: [-62, 7.2], yaw: PI / 2, board: null,
    lamps: [[-55, -8, 0], [-30, 8, PI], [-2, -8, 0], [26, 8, PI], [52, -8, 0]],
    people: crowd(1394, 12, -62, 62, 1).map(([x, , r], i): [number, number, number] => [x, (i % 2 ? 1 : -1) * (7.6 + (i % 3) * 0.3), r]),
    stalls: [],
    trees: [[-44, 7.8, 0.6], [-12, 7.8, 0.6], [40, 7.8, 0.6], [64, -15, 0.9], [88, -13, 1], [92, -30, 1.1], [-74, -16, 1], [-78, -30, 0.9]],
    scooters: [[-36, 7.7, 0.3, '#1e9bff']],
    led: 'Pickering Village · Old Kingston Rd', road: true, sea: true, placeAt: { beach: [16, 8.1] }, landmark: 'pickering',
    street: 'Old Kingston Rd', cross: ['Church St', 'Elizabeth St'], highway: { num: '401', to: 'Brock Rd' },
  };
}

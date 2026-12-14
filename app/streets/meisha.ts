import { BRICKS, PI, crowd, seeded, strip, type Bld, type Layout } from './kit';

// ── Woodbine Beach: the Boardwalk in the Beaches, between Coxwell Ave (Ashbridges Bay) and Woodbine Ave ──
// No roadway: a wooden boardwalk along the north edge, sand south of it, Lake Ontario beyond. On the park side stand the low
// beach pavilions: the bus loop for the 92 from Woodbine Station, a beach shop, the grill, ice cream, the 1930s bathing station,
// paddleboard rentals and the Summerville Olympic Pool. Beach-volleyball courts in the gap, lifeguard chairs at the waterline,
// the white-and-red Leuty Lifeguard Station past the east end (StreetEast.tsx draws the boardwalk planks and those pieces).
export function meisha(): Layout {
  const blds: Bld[] = [];
  // park side, west → east; the gap between the two rows is the volleyball courts
  strip(blds, -64, -9, 1, [
    { w: 12, h: 5, d: 7, color: '#eceff1', sign: '92 Bus · Woodbine Station', c: '#d3222a', place: 'metro' },
    { w: 11, h: 4.5, d: 6, color: '#fff8e1', sign: 'Beach Shop · Swimwear', c: '#ef6c00', place: 'store' },
    { w: 14, h: 5.5, d: 8, color: '#f4f1ea', sign: 'Boardwalk Grill · Fish & Chips', c: '#1565c0', place: 'bbq' },
  ], 3);
  strip(blds, 1, -9, 1, [
    { w: 11, h: 5, d: 7, color: '#fde7ef', sign: 'Ice Cream · Bubble Tea', c: '#d81b60', place: 'tea' },
    { w: 16, h: 6, d: 9, color: '#e8e2d2', sign: 'Bathing Station · Change Rooms', c: '#0277bd', place: 'bath' },
    { w: 12, h: 5, d: 7, color: '#e1f5fe', sign: 'Paddleboard & Kayak Rentals', c: '#00838f', place: 'surf' },
    { w: 24, h: 9, d: 14, color: '#d9d5cc', sign: 'Summerville Olympic Pool', c: '#1b4f9c' },
  ], 3);
  // behind the park: the brick houses of the Beach along Queen St E and the side streets
  const cols = [BRICKS.red, BRICKS.buff, BRICKS.dark, BRICKS.cream, BRICKS.brown];
  for (let i = 0; i < 11; i++) blds.push({ x: -70 + i * 14, z: -56 - (i % 2) * 5, w: 10, d: 10, h: 8 + (i % 3), tex: 'brick', color: cols[i % cols.length], face: 0, roof: 'gable' });
  // the trees of Woodbine Park and Kew Gardens, between the pavilions and the houses
  const trees: [number, number, number][] = []; const r = seeded(19);
  for (let i = 0; i < 18; i++) trees.push([-72 + r() * 150, -27 - r() * 20, 0.8 + r() * 0.5]);
  return {
    half: 9, len: 150, paving: '#ecd9a6', blds, bounds: [-68, 68, -8.4, 8.4], start: [-64, -2.5], yaw: PI / 2, board: null,
    lamps: [[-50.5, -8.5, 0], [-36.5, -8.5, 0], [-10, -8.5, 0], [13.5, -8.5, 0], [32.5, -8.5, 0], [47.5, -8.5, 0]],
    // half the people stroll the boardwalk, half are down on the sand
    people: crowd(91, 18, -64, 64, 1).map(([x, z, rot], i): [number, number, number] => [x, i % 2 ? -5.2 - Math.abs(z) * 2.6 : -2.6 + Math.abs(z) * 10, rot]),
    stalls: [], trees, scooters: [],
    led: 'Woodbine Beach · The Beaches', sea: true, beach: true, placeAt: { beach: [0, 7] }, landmark: 'leuty',
    street: 'The Boardwalk', cross: ['Coxwell Ave', 'Woodbine Ave'], cnTower: [-380, -70],
  };
}

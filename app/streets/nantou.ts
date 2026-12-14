import { BRICKS, PI, brick, crowd, strip, type Bld, type Layout } from './kit';

// ── Distillery District: Tank House Lane, from Trinity St to Cherry St ──
// Pedestrian only: red-brick pavers, Victorian industrial buildings of the old Gooderham & Worts distillery (the limestone Stone Distillery,
// tank houses, the brick smokestack), now galleries, cafés, a chocolate maker, a brewery and patios. String lights hang across the lane and
// the big red heart sculpture stands at the Cherry St end, where the 504 streetcar loops. New condo towers rise behind.
export function nantou(): Layout {
  const blds: Bld[] = []; const B = BRICKS;
  // north side, west → east
  strip(blds, -62, -7, 1, [
    brick(12, 11, 'Tank House · Former Barrel Factory', '#4e342e', { color: B.red, roof: 'cornice' }),
    brick(20, 14, 'Stone Distillery · Heritage Museum', '#3e2723', { place: 'yamen', color: B.grey, d: 14 }),
    brick(9, 9, 'Pour-Over Coffee', '#4e342e', { place: 'cafe', color: B.red, roof: 'gable' }),
    brick(10, 10, 'Art Gallery', '#283593', { color: B.dark }),
    brick(9, 9, 'Chocolate Maker', '#5d4037', { color: B.brown, roof: 'gable' }),
    brick(14, 12, 'Brewery · Taproom', '#ef6c00', { color: B.red, d: 12 }),
    brick(9, 9, 'Pottery Studio', '#00695c', { color: B.buff, roof: 'gable' }),
    brick(9, 10, 'Indie Bookstore', '#283593', { color: B.red }),
    brick(9, 9, 'Artisan Craft Shop', '#ad1457', { color: B.dark, roof: 'gable' }),
    brick(11, 7, 'Streetcar Station · Distillery Loop', '#d3222a', { place: 'metro', color: B.cream, roof: 'mansard' }),
  ]);
  // south side, west → east
  strip(blds, -62, 7, -1, [
    brick(10, 9, 'Distillery General Store', '#12a05c', { place: 'store', color: B.buff }),
    brick(13, 11, 'French Bistro · Patio', '#c62828', { place: 'eat', color: B.red, d: 12 }),
    brick(10, 12, 'Tank House Gallery', '#37474f', { color: B.dark }),
    brick(9, 9, 'Design Studio', '#00838f', { color: B.grey, roof: 'gable' }),
    brick(12, 10, 'Oyster House · Seafood', '#0277bd', { color: B.red }),
    brick(9, 9, 'Spirits & Sake · Tasting Bar', '#3e2723', { color: B.black }),
    brick(11, 10, 'Mexican Kitchen · Tacos', '#e65100', { color: B.cream }),
    brick(9, 9, 'Bakery · Sourdough', '#8d4a1a', { color: B.brown, roof: 'gable' }),
    brick(10, 11, 'Glass Art Studio', '#6a1b9a', { color: B.red }),
    brick(10, 9, 'Gift Shop · Local Makers', '#ad1457', { color: B.buff, roof: 'gable' }),
    brick(8, 9, 'Handmade Jewellery', '#b8860b', { color: B.dark }),
  ]);
  // behind the lane: more brick rack houses, and the condo towers that went up around the district
  for (const [x, h] of [[-40, 15], [-6, 13], [40, 14]] as [number, number][]) blds.push({ x, z: -28, w: 16, d: 12, h, tex: 'brick', color: B.dark, face: 0, roof: 'cornice' });
  for (const [x, z, h] of [[-34, 32, 96], [18, 32, 124], [84, -24, 108], [88, 26, 84]] as [number, number, number][]) blds.push({ x, z, w: 16, d: 16, h, tex: 'glass', face: 0 });
  // the west end: a brick malt house across Trinity St. The east end is open to Cherry St (the heart sculpture stands there)
  blds.push({ x: -77, z: 0, w: 10, d: 36, h: 13, tex: 'brick', color: B.red, face: 0, roof: 'cornice' });
  return {
    half: 7, len: 126, paving: '#8a6257', blds, bounds: [-64, 60, -6.2, 6.2], start: [-58, 0], yaw: PI / 2, board: null,
    lamps: [[-46, -6.3, 0], [-16, 6.3, PI], [14, -6.3, 0], [44, 6.3, PI]],
    people: crowd(331, 14, -58, 56, 1).map(([x, , r], i): [number, number, number] => [x, (i % 2 ? 1 : -1) * (4.6 + (i % 3) * 0.45), r]),
    stalls: [], trees: [[-30, 5.6, 0.5], [0, -5.6, 0.5], [30, 5.6, 0.5]], scooters: [],
    led: 'Distillery District · Tank House Lane', street: 'Tank House Lane', cross: ['Trinity St', 'Cherry St'], cnTower: [-340, 40], landmark: 'distillery', noBikes: true,
  };
}

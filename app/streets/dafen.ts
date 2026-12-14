import { BRICKS, PI, brick, crowd, seeded, strip, type Bld, type Layout } from './kit';

// ── Guild Park: Guildwood Pkwy between Livingston Rd and Galloway Rd ──
// South side is the park on top of the Scarborough Bluffs: the Clark Centre for the Arts at the gate, the Sculptor's Cabin, the white
// Guild Inn, and between them the gardens where the stone columns and arches saved from demolished downtown buildings stand
// (the Greek Theatre; StreetEast.tsx draws the lawns and the stones). North side is the row of small studios and art shops that grew
// around the old Guild of All Arts, with the Guildwood GO stop and the Livingston Rd apartment towers at the west end.
export function dafen(): Layout {
  const blds: Bld[] = []; const B = BRICKS;
  // north side, west → east: the studio row
  strip(blds, -70, -9, 1, [
    brick(12, 7, 'Guildwood GO Station', '#00853f', { place: 'metro', color: B.buff, roof: 'mansard' }),
    brick(10, 7, 'Convenience · Cold Drinks', '#12a05c', { place: 'store', color: B.cream }),
    brick(9, 7, 'Bubble Tea · Ice Cream', '#d81b60', { place: 'tea', color: B.pink, roof: 'gable' }),
    brick(10, 8, 'Art Supplies · Paints', '#d84315', { color: B.red }),
    brick(9, 8, 'Custom Framing', '#283593', { color: B.grey, roof: 'gable' }),
    brick(10, 8, 'Studio Jobs · Artists Wanted', '#6d4c41', { place: 'artjobs', color: B.buff }),
    brick(9, 8, 'Murals · Wall Art', '#00695c', { color: B.blue, roof: 'gable' }),
    brick(10, 8, 'Drawing · Calligraphy Classes', '#33691e', { color: B.green }),
    brick(9, 8, 'Decor Art · Prints', '#ad1457', { color: B.cream, roof: 'gable' }),
    brick(10, 7, 'Art Shipping · Packing', '#6d4c41', { color: B.brown }),
  ], 1.5);
  // south side, west → east: the park. Two gaps are left open for the gardens (x −42…−12 and 14…34)
  strip(blds, -70, 9, -1, [
    { w: 16, h: 9, d: 14, tex: 'brick', color: B.grey, roof: 'cornice', sign: 'Clark Centre for the Arts', c: '#37474f', place: 'artmuseum' },
    { w: 10, h: 5.5, d: 8, tex: 'plain', color: '#7a5a3c', roof: 'gable', sign: 'Sculptor\'s Cabin · Open Studio', c: '#4e342e', place: 'artshop' },
  ], 2);
  strip(blds, -12, 9, -1, [{ w: 26, h: 10, d: 14, tex: 'plain', color: '#f0ebe0', roof: 'mansard', sign: 'The Guild Inn · Bistro', c: '#1b3a2b', place: 'eat' }]);
  strip(blds, 34, 9, -1, [
    brick(10, 7, 'Open Studio · Try Painting', '#00695c', { place: 'artshop', color: B.cream, roof: 'gable' }),
    brick(9, 7, 'Sculpture Studio', '#455a64', { color: B.buff }),
    brick(10, 7, 'Coffee · Art Cafe', '#6a1b9a', { color: B.red, roof: 'gable' }),
  ]);
  // Guildwood Village: houses east of the studio row and on the crescents behind it, the Livingston Rd apartment towers closing the west end
  for (const [x, z, c] of [[50, -14, B.red], [62, -14, B.buff], [74, -14, B.dark], [-50, -32, B.buff], [-28, -32, B.red], [-6, -32, B.cream], [16, -32, B.dark], [38, -32, B.red], [60, -34, B.brown]] as [number, number, string][]) blds.push({ x, z, w: 9, d: 10, h: 7, tex: 'brick', color: c, face: 0, roof: 'gable' });
  blds.push({ x: -84, z: 0, w: 10, d: 40, h: 44, tex: 'tan', face: 0 }, { x: -92, z: -44, w: 16, d: 14, h: 52, tex: 'tan', face: 0 });
  // street trees on the sidewalks, and the old trees of the park behind the gardens and along the edge of the Bluffs
  const trees: [number, number, number][] = [[-48, -7.7, 0.6], [-13, -7.7, 0.6], [20, -7.7, 0.6], [44, 7.7, 0.6]]; const r = seeded(1989);
  for (let i = 0; i < 20; i++) trees.push([-72 + r() * 160, 34 + r() * 26, 0.9 + r() * 0.6]);
  trees.push([-41, 15, 0.9], [-13.5, 27, 1], [15.5, 16, 0.9], [33, 24, 1], [80, 12, 1.1], [84, -10, 1], [90, 2, 1.2]);
  return {
    half: 9, len: 150, paving: '#5f5e66', blds, bounds: [-70, 70, -8.4, 8.4], start: [-64, 6.8], yaw: PI / 2, board: null,
    lamps: [[-58, -8, 0], [-30, 8, PI], [-2, -8, 0], [26, 8, PI], [54, -8, 0]],
    people: crowd(1989, 12, -64, 64, 1).map(([x, , rot], i): [number, number, number] => [x, (i % 2 ? 1 : -1) * (7.6 + (i % 3) * 0.3), rot]),
    stalls: [], trees, scooters: [[-55, 7.8, 0.3, '#ffc400']],
    led: 'Guild Park & Gardens · Guildwood Pkwy', road: true, open: true, landmark: 'guild',
    street: 'Guildwood Pkwy', cross: ['Livingston Rd', 'Galloway Rd'],
  };
}

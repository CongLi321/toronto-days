import { BRICKS, PI, brick, strip, type Bld, type Layout } from './kit';
import { shop } from '../brands';

// ── Little India: Gerrard St E between Greenwood Ave and Coxwell Ave (the Gerrard India Bazaar) ──
// Two-storey brick storefronts with flats above and the 506 streetcar down the middle. Jewellers selling 22-karat gold by the gram, sari and fabric shops,
// sweets and chaat, paan, kebab and dosa houses, a spice grocer, a threading salon, bangles, a money-transfer counter. Brick houses on the side streets behind.
export function shuibei(): Layout {
  const blds: Bld[] = [], B = BRICKS, gold = '#b8860b';
  // north side, west → east
  strip(blds, -68, -9, 1, [
    brick(10, 9, 'Gold Palace Jewellers · 22K', gold, { place: 'goldmkt', color: B.buff }),
    brick(8, 8, 'Sari Palace · Silk Fashion', '#ad1457', { color: B.pink, roof: 'gable' }),
    brick(9, 9, 'Sweets · Chaat · Snacks', '#ef6c00', { color: B.red }),
    brick(10, 10, 'Jewellers Hiring · Job Board', '#6d4c41', { place: 'jewjobs', color: B.cream }),
    brick(9, 8, 'Silk & Fabric House', '#6a1b9a', { color: B.blue, roof: 'gable' }),
    brick(11, 9, 'Kebab House · Biryani', '#c62828', { place: 'eat', color: B.dark }),
    brick(8, 8, 'Paan & Chai Café', '#2e7d32', { color: B.green, roof: 'gable' }),
    brick(12, 10, 'Bridal Gold & Diamonds', gold, { place: 'goldmkt', color: B.red }),
    brick(9, 9, 'Assay Office · Gold Testing', '#37474f', { color: B.grey }),
    brick(9, 8, 'Bangles & Bindis · Gifts', '#d81b60', { color: B.buff, roof: 'gable' }),
    brick(10, 9, 'Indian Supermarket · Spices', '#33691e', { color: B.brown }),
    brick(8, 9, 'Tailor · Alterations', '#455a64', { color: B.red, roof: 'gable' }),
    brick(11, 8, 'GO Train · Coxwell', '#12a05c', { place: 'metro', color: B.cream, roof: 'mansard' }),
  ]);
  // south side, west → east
  strip(blds, -68, 9, -1, [
    brick(9, 9, 'Gerrard Gold · Bangles', gold, { color: B.buff }),
    { w: 10, h: 9, tex: 'brick', color: B.red, roof: 'cornice', ...shop('myj', 'store') },
    brick(12, 10, 'Pearls · Gems · Bangles', '#ad1457', { place: 'goldmkt', color: B.cream }),
    brick(9, 8, 'Chai & Lassi · Sweets', '#d81b60', { place: 'tea', color: B.pink, roof: 'gable' }),
    brick(9, 9, 'Bollywood Records & Video', '#6a1b9a', { color: B.dark }),
    brick(10, 9, 'Jewellery Repair · Ring Resizing', '#6d4c41', { color: B.buff }),
    brick(11, 10, 'Dosa & Thali Restaurant', '#c62828', { color: B.red }),
    brick(8, 8, 'Mehndi & Threading Salon', '#00838f', { color: B.green, roof: 'gable' }),
    { w: 10, h: 9, tex: 'brick', color: B.grey, roof: 'cornice', ...shop('sf') },
    brick(9, 9, 'Bridal Lehenga · Clothing', '#ad1457', { color: B.blue }),
    brick(9, 8, 'Halal Butcher & Grocer', '#2e7d32', { color: B.cream, roof: 'gable' }),
    brick(10, 9, 'Hakka Chinese · Chili Chicken', '#b71c1c', { color: B.brown }),
    brick(8, 8, 'Currency Exchange · Money Transfer', '#1565c0', { color: B.buff, roof: 'gable' }),
  ]);
  // behind the storefronts: the brick houses of the side streets (Ashdale, Craven, Hiawatha)
  for (const [x, z, h] of [[-50, -30, 10], [-16, -30, 11], [20, -30, 10], [52, -30, 11], [-44, 30, 11], [-8, 30, 10], [30, 30, 11], [58, 30, 10]] as [number, number, number][]) blds.push({ x, z, w: 12, d: 12, h, tex: 'brick', color: z < 0 ? B.dark : B.red, face: 0, roof: 'gable' });
  // the blocks at Greenwood and at Coxwell that close the two ends
  blds.push({ x: -79, z: 0, w: 10, d: 40, h: 12, tex: 'brick', color: B.red, face: 0, roof: 'cornice' }, { x: 79, z: 0, w: 10, d: 40, h: 13, tex: 'brick', color: B.buff, face: 0, roof: 'cornice' });
  return {
    half: 9, len: 156, paving: '#5f5e66', blds, bounds: [-71, 71, -8.4, 8.4], start: [-65, 6.6], yaw: PI / 2, board: null,
    lamps: [[-58, -8, 0], [-30, 8, PI], [-2, -8, 0], [26, 8, PI], [54, -8, 0]],
    people: [[-62, -7.2], [-54, 7.4], [-45, -7.6], [-39, 7.0], [-20, -7.1], [-21, 7.5], [-11, -7.7], [-4, 7.1], [6, -7.3], [13, 7.6], [22, -7.0], [33, 7.2], [40, -7.5], [47, 7.7], [58, -7.2], [64, 7.3]].map(([x, z], i): [number, number, number] => [x, z, (i * 2.1) % 6.28]),
    stalls: [], trees: [[-46, -7.6, 0.6], [-14, 7.6, 0.6], [12, -7.6, 0.6], [40, 7.6, 0.6], [66, -7.6, 0.6]],
    scooters: [[-34, 7.7, 0.3, '#ffc400'], [30, -7.7, PI, '#1e9bff']],
    led: 'Little India · Gerrard India Bazaar', road: true, streetcar: true, street: 'Gerrard St E', cross: ['Greenwood Ave', 'Coxwell Ave'], cnTower: [-360, 150],
  };
}

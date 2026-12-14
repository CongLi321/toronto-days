import { BRICKS, PI, brick, crowd, strip, type Bld, type Layout } from './kit';
import { CHAINS, chainSign, shop } from '../brands';

// ── Parkdale: Queen St W between Lansdowne and Dufferin ──
// Two- and three-storey Victorian brick storefronts with flats above, the 501 streetcar down the middle, hydro wires overhead.
// Little Tibet's momo houses, a roti shop, a patty counter, a barber, a coin laundry, a vintage shop, the library; walk-up apartments
// and the tall rental slabs of Jameson Ave behind. This is where a newcomer rents the first room.
export function village(): Layout {
  const blds: Bld[] = []; const C = chainSign, B = BRICKS;
  // north side, west → east
  strip(blds, -70, -9, 1, [
    brick(10, 9, C('myj'), CHAINS.myj.color, { place: 'store', color: B.red }),
    brick(8, 8, 'Barber Shop', '#37474f', { place: 'hair', color: B.buff, roof: 'gable' }),
    brick(14, 15, 'My Place · Walk-up Room', '#2b2540', { place: 'home', d: 12, color: B.dark }),
    brick(9, 9, 'Tibetan Momos', '#8e2b2b', { color: B.cream, roof: 'gable' }),
    { w: 9, h: 8, tex: 'brick', color: B.red, roof: 'cornice', ...shop('cainiao') },
    brick(12, 10, 'Parkdale Library', '#1b4f9c', { color: B.buff }),
    brick(8, 8, 'Coin Laundry', '#1e88e5', { color: B.grey, roof: 'gable' }),
    brick(9, 9, 'Pet Shop', '#6d4c41', { place: 'pet', color: B.red }),
    { w: 9, h: 9, tex: 'brick', color: B.brown, roof: 'cornice', ...shop('sanjin') },
    brick(9, 8, 'Roti & Doubles', '#ef6c00', { color: B.green, roof: 'gable' }),
    { w: 10, h: 10, tex: 'brick', color: B.red, roof: 'cornice', ...shop('leyoujia') },
    brick(9, 9, 'Hardware Store', '#5d4037', { color: B.buff }),
    brick(11, 8, 'GO Train · Dufferin', '#12a05c', { place: 'metro', color: B.cream, roof: 'mansard' }),
  ]);
  // south side, west → east
  strip(blds, -70, 9, -1, [
    { w: 10, h: 9, tex: 'brick', color: B.buff, roof: 'cornice', ...shop('shaxian') },
    brick(8, 8, 'Jamaican Patties', '#f9a825', { color: B.red, roof: 'gable' }),
    brick(11, 10, 'Momo House · Tibetan Kitchen', '#c62828', { place: 'eat', color: B.dark }),
    brick(9, 9, 'Board Game Café', '#455a64', { place: 'mahjong', color: B.blue, roof: 'gable' }),
    { w: 9, h: 8, tex: 'brick', color: B.cream, roof: 'cornice', ...shop('mixue') },
    brick(12, 10, 'Vintage & Used Furniture', '#6d4c41', { place: 'shop', color: B.red }),
    brick(8, 8, 'Pharmacy', '#2e7d32', { color: B.buff, roof: 'gable' }),
    brick(9, 9, 'E-Bike Shop', '#00838f', { place: 'ebike', color: B.grey }),
    { w: 12, h: 9, tex: 'plain', color: '#f6e27a', ...shop('fruit') },
    brick(8, 9, 'Dive Bar', '#4e342e', { color: B.black, roof: 'cornice' }),
    { w: 10, h: 9, tex: 'brick', color: B.red, roof: 'cornice', ...shop('qdm') },
    brick(8, 8, 'Thrift Store', '#8e24aa', { color: B.pink, roof: 'gable' }),
    brick(10, 9, 'Diner · All-Day Breakfast', '#2e7d32', { color: B.buff }),
  ]);
  // behind the storefronts: the rental apartment slabs of south Parkdale, and brick walk-ups on the side streets
  for (const [x, h] of [[-52, 46], [-18, 58], [20, 40], [54, 52]] as [number, number][]) blds.push({ x, z: 34, w: 16, d: 14, h, tex: 'tan', face: 0 });
  for (const [x, h] of [[-44, 12], [-8, 13], [30, 12], [60, 14]] as [number, number][]) blds.push({ x, z: -30, w: 13, d: 12, h, tex: 'brick', color: B.dark, face: 0, roof: 'cornice' });
  blds.push({ x: -80, z: 0, w: 10, d: 40, h: 12, tex: 'brick', color: B.red, face: 0, roof: 'cornice' }, { x: 80, z: 0, w: 10, d: 40, h: 13, tex: 'brick', color: B.buff, face: 0, roof: 'cornice' });
  return {
    half: 9, len: 150, paving: '#5f5e66', blds, bounds: [-72, 72, -8.4, 8.4], start: [-64, 6.6], yaw: PI / 2, board: [16, 7.9],
    lamps: [[-58, -8, 0], [-30, 8, PI], [-2, -8, 0], [26, 8, PI], [54, -8, 0]],
    people: crowd(77, 12, -66, 66, 1).map(([x, , r], i): [number, number, number] => [x, (i % 2 ? 1 : -1) * (6.9 + (i % 3) * 0.5), r]),
    stalls: [], trees: [[-46, -7.6, 0.6], [-14, 7.6, 0.6], [12, -7.6, 0.6], [40, 7.6, 0.6], [66, -7.6, 0.6]],
    scooters: [[-33, 7.7, 0.3, '#1e9bff'], [3, -7.7, PI - 0.2, '#e53935'], [44, -7.7, PI, '#43a047']],
    led: 'Parkdale · Queen St W', road: true, streetcar: true, street: 'Queen St W', cross: ['Lansdowne Ave', 'Dufferin St'], cnTower: [330, 190],
  };
}

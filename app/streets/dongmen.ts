import { BRICKS, PI, brick, crowd, strip, type Bld, type Layout } from './kit';
import { shop } from '../brands';

// ── St. Lawrence Market: Front St E between Church St and Jarvis St (Old Town) ──
// Three- and four-storey Victorian brick warehouse blocks with restaurants and patios at street level. At the Jarvis end the red-brick
// market hall stands on the south side (cheese, butchers, peameal bacon sandwiches) and the Saturday farmers' market on the north side.
// Looking west down Front St you see the Gooderham flatiron building at Church St, with the bank towers and the CN Tower behind it.
export function dongmen(): Layout {
  const blds: Bld[] = []; const B = BRICKS;
  // north side, west → east
  strip(blds, -70, -9, 1, [
    { w: 12, h: 11, tex: 'mkt', roof: 'cornice', sign: 'Union Station →', c: '#1565c0', place: 'port' },
    { w: 10, h: 10, tex: 'brick', color: B.red, roof: 'cornice', ...shop('mcd') },
    brick(9, 9, 'Vintage & Consignment Clothing', '#ad1457', { place: 'clothes', color: B.buff, roof: 'gable' }),
    brick(9, 11, 'Karaoke Bar', '#6a1b9a', { place: 'ktv', color: B.dark }),
    brick(9, 9, 'Irish Pub', '#1b5e20', { color: B.black }),
    brick(8, 8, 'Barber & Hair Salon', '#00838f', { place: 'hair', color: B.cream, roof: 'gable' }),
    { w: 9, h: 9, tex: 'brick', color: B.red, roof: 'cornice', ...shop('mixue') },
    brick(11, 8, 'GO Train · King Station', '#12a05c', { place: 'metro', color: B.cream, roof: 'mansard' }),
    brick(9, 10, 'Cheese Shop & Deli', '#b26a00', { color: B.brown }),
    { w: 9, h: 9, tex: 'brick', color: B.buff, roof: 'cornice', ...shop('zhengxin') },
    brick(8, 8, 'Bakery · Butter Tarts', '#8d4a1a', { color: B.green, roof: 'gable' }),
    brick(22, 12, 'Farmers\' Market · Saturdays', '#2e7d32', { place: 'nightmarket', color: B.buff, d: 14 }),
  ]);
  // south side, west → east; the market hall is the last and biggest
  strip(blds, -70, 9, -1, [
    brick(10, 9, 'Peameal Bacon Sandwiches', '#c62828', { place: 'eat', color: B.red }),
    { w: 9, h: 9, tex: 'brick', color: B.buff, roof: 'cornice', ...shop('myj', 'store') },
    brick(9, 9, 'Board Game Café', '#455a64', { place: 'mahjong', color: B.blue, roof: 'gable' }),
    { w: 9, h: 10, tex: 'brick', color: B.dark, roof: 'cornice', ...shop('malatang') },
    brick(9, 9, 'Oyster Bar · Patio', '#00695c', { color: B.cream }),
    brick(10, 11, 'Bistro · Patio', '#4e342e', { color: B.red }),
    brick(8, 8, 'Butcher · Fine Meats', '#b71c1c', { color: B.buff, roof: 'gable' }),
    brick(8, 9, 'Coffee Roasters', '#3e2723', { color: B.grey }),
    brick(9, 10, 'Art Gallery · Prints', '#283593', { color: B.brown }),
    brick(10, 9, 'LCBO · Liquor Store', '#1b5e20', { color: B.dark }),
    brick(36, 12, 'St. Lawrence Market', '#8e1c1c', { place: 'snack', color: B.red, roof: 'gable', d: 16 }),
  ]);
  // behind the storefronts: condo towers south of The Esplanade, brick blocks on the lanes to the north, the bank towers beyond Church St
  for (const [x, h] of [[-48, 62], [-10, 84], [34, 70]] as [number, number][]) blds.push({ x, z: 38, w: 16, d: 14, h, tex: 'glass', face: 0 });
  for (const [x, h] of [[-52, 14], [-16, 16], [22, 13]] as [number, number][]) blds.push({ x, z: -30, w: 14, d: 12, h, tex: 'brick', color: B.dark, face: 0, roof: 'cornice' });
  blds.push({ x: -122, z: -30, w: 22, d: 22, h: 150, tex: 'glass', face: 0 }, { x: -112, z: 30, w: 20, d: 20, h: 118, tex: 'glass', face: 0 });
  // the east end: a warehouse block across Jarvis St
  blds.push({ x: 84, z: 0, w: 12, d: 44, h: 15, tex: 'brick', color: B.red, face: 0, roof: 'cornice' });
  return {
    half: 9, len: 150, paving: '#5f5e66', blds, bounds: [-72, 72, -8.4, 8.4], start: [-64, 6.6], yaw: PI / 2, board: [30, 7.9],
    lamps: [[-58, -8, 0], [-30, 8, PI], [-2, -8, 0], [26, 8, PI], [54, -8, 0]],
    people: crowd(55, 14, -66, 66, 1).map(([x, , r], i): [number, number, number] => [x, (i % 2 ? 1 : -1) * (6.9 + (i % 3) * 0.5), r]),
    stalls: [], trees: [[-46, -7.6, 0.6], [-14, 7.6, 0.6], [12, -7.6, 0.6], [40, 7.6, 0.6], [66, -7.6, 0.6]],
    scooters: [[-36, 7.7, 0.3, '#1e9bff'], [6, -7.7, PI - 0.2, '#e53935']],
    led: 'St. Lawrence Market · Front St E', road: true, street: 'Front St E', cross: ['Church St', 'Jarvis St'], cnTower: [-330, 50], landmark: 'flatiron',
  };
}

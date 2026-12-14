import { BRICKS, PI, brick, crowd, strip, type Bld, type Layout } from './kit';

// ── Casa Loma: Austin Terrace between Walmer Rd and Spadina Rd ──
// The street along the top of the Davenport hill. On the north side the castle itself stands back on its rise behind a lawn (the 'casaloma'
// landmark draws it: grey stone, battlements, the round tower with the red cone, the square tower); the ticket gatehouse and the red-brick
// stables are to its west, the gift shop, the Spadina Museum mansion and the stairs to Dupont station to its east.
// The south side is grand brick houses of the Annex with a café, a bubble tea shop and a bistro among them; at the Spadina Rd end the
// Baldwin Steps drop down the hill, and the downtown skyline with the CN Tower fills the view to the south.
export function oct(): Layout {
  const blds: Bld[] = []; const B = BRICKS;
  const house = (w: number, h: number, color: string, roof: Bld['roof'] = 'gable') => brick(w, h, undefined, undefined, { color, roof });
  // north side, west of the castle forecourt
  strip(blds, -66, -9, 1, [
    brick(16, 10, 'Casa Loma Stables · Gallery', '#4e342e', { place: 'gallery', d: 12, color: B.red, roof: 'gable' }),
    house(11, 10, B.buff),
    brick(14, 8, 'Casa Loma · Tickets & Tours', '#283593', { place: 'themepark', color: B.grey }),
  ], 2);
  // north side, east of the forecourt
  strip(blds, 22, -9, 1, [
    brick(11, 8, 'Castle Gift Shop · Souvenirs', '#ef6c00', { place: 'store', color: B.grey }),
    brick(14, 10, 'Spadina Museum', '#1b4f9c', { d: 12, color: B.buff, roof: 'mansard' }),
    brick(11, 8, 'GO Train · Dupont', '#12a05c', { place: 'metro', color: B.cream, roof: 'mansard' }),
  ], 2);
  // south side: grand houses, with a few businesses in the old coach houses
  strip(blds, -66, 9, -1, [
    house(10, 10, B.red),
    brick(11, 8, 'Bubble Tea', '#d81b60', { place: 'tea', color: B.cream }),
    house(10, 11, B.buff, 'mansard'),
    brick(11, 9, 'Castle Café', '#5d4037', { place: 'cafe', color: B.brown, roof: 'gable' }),
    house(12, 11, B.dark),
    brick(11, 9, 'Hillside Bistro', '#c62828', { place: 'eat', color: B.buff }),
    house(10, 10, B.red, 'mansard'),
    brick(10, 8, 'Coach House Antiques', '#37474f', { color: B.green, roof: 'gable' }),
    house(10, 10, B.brown),
  ], 2);
  // a house has no storefront: no shop window, no sign — you tap it to visit
  for (const b of blds) if (!b.sign) b.face = 0;
  return {
    half: 9, len: 150, paving: '#5f5e66', blds, bounds: [-66, 66, -8.4, 8.4], start: [-58, 6.8], yaw: PI / 2, board: null,
    lamps: [[-48, -8, 0], [-22, 8, PI], [6, -8, 0], [30, 8, PI], [56, -8, 0]],
    people: crowd(1994, 14, -62, 62, 1).map(([x, , r], i): [number, number, number] => [x, (i % 2 ? 1 : -1) * (6.9 + (i % 3) * 0.5), r]),
    stalls: [], trees: [[-58, -7.6, 0.7], [-36, 7.6, 0.75], [-12, -7.6, 0.7], [-8, 7.6, 0.75], [16, -7.6, 0.7], [18, 7.6, 0.75], [44, 7.6, 0.75], [48, -7.6, 0.7]],
    scooters: [[-30, 7.7, 0.3, '#29b6f6']],
    led: 'Casa Loma · Toronto\'s Castle on the Hill', road: true, open: true, landmark: 'casaloma',
    street: 'Austin Terrace', cross: ['Walmer Rd', 'Spadina Rd'], cnTower: [70, 360],
  };
}

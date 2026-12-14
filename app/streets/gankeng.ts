import { BRICKS, PI, brick, seeded, strip, type Bld, type Layout, type Spec } from './kit';

// ── Main St Unionville (Markham): the heritage village street, from Carlton Rd and Toogood Pond (west end of the scene) down to Hwy 7 (east end) ──
// A narrow two-lane street of 19th-century houses turned into shops: painted clapboard fronts with peaked gables, a few red-brick blocks, porches and awnings.
// An ice-cream parlour, a pub, a tea room, a general store, a bakery, antiques, a hat shop, the heritage house museum, the old mill, the little train at the old
// station — and the white church with its steeple closing the view at the far end. Weekend crowds come to stroll and take photos. Highway 407 runs just south of Hwy 7.
//
// The order of `blds` matters (rooms and room props are keyed by building index: s.gankeng.19 is the Mini Train Station): ten on the north side, ten on the south.
export function gankeng(): Layout {
  const blds: Bld[] = [], B = BRICKS, H = 7;
  /* a clapboard house-shop: painted wood siding and a gable facing the street */
  const wood = (w: number, h: number, color: string, sign: string, c: string, o: Partial<Spec> = {}): Spec => ({ w, h, tex: 'plain', color, roof: 'gable', sign, c, ...o });
  strip(blds, -58, -H, 1, [
    { w: 12, h: 7, color: '#e3f2e9', sign: 'Unionville GO Station', c: '#12a05c', place: 'metro' },
    wood(11, 7, '#f3efe4', 'Village Hat Shop · Straw Hats', '#4e342e', { place: 'hatshop' }),
    wood(10, 7, '#dfe8d8', 'Old Firehall · Village Archives', '#8e2b2b', { place: 'hakkahouse' }),
    brick(16, 9, 'Heritage House · Museum', '#3e2723', { place: 'hakkahouse', d: 14, color: B.red, roof: 'gable' }),
    brick(10, 8, 'Village Pub · Fish & Chips', '#1b5e20', { place: 'eat', color: B.dark }),
    wood(9, 7, '#f6e9c8', 'Ontario Icewine & Cider', '#6a1b4d'),
    wood(10, 7, '#e7e2d6', 'Wicker · Rattan Baskets', '#6d4c41'),
    wood(9, 7, '#d9e3ee', 'Quilts · Print Fabric', '#283593'),
    { w: 10, h: 11, tex: 'plain', color: '#b7a590', roof: 'gable', sign: 'Old Feed Mill · Lookout Tower', c: '#4e342e' },
    wood(13, 7, '#f1e4dc', 'Village Inn · Guest Rooms', '#00695c'),
  ]);
  strip(blds, -58, H, -1, [
    wood(11, 7, '#f4ece0', 'Christmas Shop · Gifts', '#ad1457'),
    brick(10, 8, 'General Store', '#12a05c', { place: 'store', color: B.red }),
    wood(10, 7, '#fbe3ea', 'Ice Cream Parlour · Sundaes', '#d81b60'),
    wood(11, 7, '#e4ecdc', 'Tea Room · Cream Tea & Scones', '#33691e', { place: 'tea' }),
    wood(11, 7, '#f7ecd2', 'Bakery · Butter Tarts', '#c62828'),
    brick(9, 8, 'Pottery Studio', '#6d4c41', { color: B.buff, roof: 'gable' }),
    wood(10, 7, '#e9e4dc', 'Old Photo Studio', '#37474f'),
    wood(10, 7, '#f0ead8', 'Hat Workshop · Weaving Classes', '#4e342e', { place: 'hatshop' }),
    wood(10, 7, '#dfe6ea', 'Antiques · Keepsakes', '#5d4037'),
    brick(16, 8, 'Mini Train Station', '#1565c0', { color: B.buff, roof: 'gable' }),
  ]);
  /* 20, 21: houses on the side streets at the pond end; 22: the brick block at Hwy 7 that closes the far end */
  blds.push({ x: -68, z: -17, w: 9, d: 12, h: 8, tex: 'brick', color: B.red, face: 0, roof: 'gable' }, { x: -68, z: 17, w: 9, d: 12, h: 8, tex: 'plain', color: '#f3efe4', face: 0, roof: 'gable' },
    { x: 66.5, z: 0, w: 9, d: 34, h: 10, tex: 'brick', color: B.dark, face: 0, roof: 'cornice' });
  /* the village is green: big trees in the yards behind both rows of shops */
  const trees: [number, number, number][] = [[-46, -5.7, 0.5], [-12, 5.7, 0.5], [14, -5.7, 0.5], [40, 5.7, 0.5]]; const r = seeded(2020);
  for (let i = 0; i < 12; i++) trees.push([-60 + r() * 112, (r() < 0.5 ? -1 : 1) * (22 + r() * 16), 0.7 + r() * 0.5]);
  return {
    half: H, len: 130, paving: '#66656c', blds, bounds: [-60, 60.5, -6.4, 6.4], start: [-55, 5.6], yaw: PI / 2, board: null,
    lamps: [[-52, -6.2, 0], [-28, 6.2, PI], [-2, -6.2, 0], [24, 6.2, PI], [48, -6.2, 0]],
    people: [[-50, 5.5], [-43, -5.6], [-36, 5.9], [-30, -5.8], [-22, -5.4], [-17, 5.6], [-7, 5.8], [3, -5.7], [9, 5.5], [19, -5.5], [29, 5.8], [35, -5.9], [44, -5.5], [49, 5.6]].map(([x, z], i): [number, number, number] => [x, z, (i * 1.9) % 6.28]),
    stalls: [], trees, scooters: [],
    led: 'Main St Unionville · Heritage Village', road: true, street: 'Main St Unionville', cross: ['Carlton Rd', 'Hwy 7'], highway: { num: '407', to: 'Markham' }, open: true, landmark: 'steeple',
  };
}

import { BRICKS, PI, brick, crowd, strip, type Bld, type Layout } from './kit';

// ── Chinatown: Spadina Ave between Dundas St W and College St ──
// A very wide avenue with the 510 streetcar in the middle, lined with two- and three-storey brick shops: fruit and vegetable stands
// spilling onto the sidewalk, roast-meat windows, bakeries, bubble tea, herbs and ginseng, dumplings, hot pot, a grocery.
// Spadina runs north–south: here the Dundas end (south) is at −x, so the CN Tower stands straight down the avenue beyond it,
// the way it really does when you look down Spadina.
export function zhongying(): Layout {
  const blds: Bld[] = []; const B = BRICKS;
  // one side, Dundas → College
  strip(blds, -70, -12, 1, [
    brick(14, 12, 'Chinatown History Museum', '#37474f', { place: 'zymuseum', d: 13, color: B.buff }),
    brick(9, 9, 'Roast Meat · BBQ Duck', '#b71c1c', { color: B.red, roof: 'gable' }),
    brick(9, 10, 'Dried Goods', '#6d4c41', { color: B.brown }),
    brick(10, 9, 'Spadina Fish Balls · Noodles', '#c62828', { color: B.cream, roof: 'gable' }),
    brick(8, 11, 'Gold & Silver Jewellery', '#b8860b', { color: B.dark }),
    brick(9, 9, 'Corner Store', '#12a05c', { place: 'store', color: B.buff }),
    brick(9, 10, 'Fabric · Clothing', '#ad1457', { color: B.red, roof: 'gable' }),
    brick(9, 9, 'Chatime', '#d81b60', { place: 'tea', color: B.pink }),
    brick(9, 10, '蛋撻 · Egg Tart Bakery', '#f57f17', { color: B.cream, roof: 'gable' }),
    brick(9, 10, '蔘茸行 · Chinese Herbs', '#2e7d32', { color: B.green }),
    brick(9, 11, 'Local Treats · Souvenirs', '#ef6c00', { color: B.red }),
    brick(9, 9, 'Watches & Optical', '#37474f', { color: B.grey, roof: 'gable' }),
    brick(12, 8, 'GO Train · Spadina', '#12a05c', { place: 'metro', color: B.cream, roof: 'mansard' }),
  ]);
  // the other side, Dundas → College
  strip(blds, -70, 12, -1, [
    brick(10, 10, 'Import Shop · Snacks & Balms', '#c62828', { place: 'dutyfree', color: B.red }),
    brick(12, 9, '鮮果 · Fruit & Vegetable Market', '#2e7d32', { color: B.buff }),
    brick(9, 11, 'Cosmetics · Skincare', '#ad1457', { place: 'dutyfree', color: B.pink }),
    brick(8, 9, 'Snakes & Lattes · Board Games', '#33691e', { place: 'mahjong', color: B.green, roof: 'gable' }),
    brick(9, 10, 'Appliances · Cameras', '#1565c0', { color: B.grey }),
    brick(9, 10, 'Housewares · Imported Goods', '#00838f', { place: 'dutyfree', color: B.cream }),
    brick(9, 9, 'HK Diner', '#e65100', { color: B.buff, roof: 'gable' }),
    brick(9, 11, 'Ginseng & Dried Goods', '#6d4c41', { color: B.brown }),
    brick(10, 9, 'Dumplings & Noodles', '#c62828', { place: 'eat', color: B.red, roof: 'gable' }),
    brick(11, 10, 'Coconut Chicken Hot Pot', '#ef6c00', { place: 'eat', color: B.dark }),
    brick(14, 9, 'Chinese Grocery · Supermarket', '#d32f2f', { color: B.cream }),
    brick(8, 9, 'Watch & Clock Shop', '#37474f', { color: B.green, roof: 'gable' }),
    brick(9, 11, 'Karaoke · Private Rooms', '#6a1b9a', { place: 'ktv', color: B.dark }),
  ]);
  // behind the shops: brick walk-ups and the houses of the side streets, a couple of apartment slabs further back
  for (const [x, h] of [[-50, 13], [-16, 12], [18, 14], [52, 12]] as [number, number][]) blds.push({ x, z: -34, w: 14, d: 12, h, tex: 'brick', color: B.dark, face: 0, roof: 'cornice' });
  for (const [x, h] of [[-36, 12], [0, 13], [36, 12]] as [number, number][]) blds.push({ x, z: 34, w: 14, d: 12, h, tex: 'brick', color: B.red, face: 0, roof: 'cornice' });
  blds.push({ x: -62, z: 42, w: 14, d: 14, h: 44, tex: 'tan', face: 0 }, { x: 62, z: -42, w: 14, d: 14, h: 38, tex: 'tan', face: 0 });
  // Leave open sightlines down Spadina and across both intersections.
  for (const x of [-91,91]) for (const z of [-21,21])
    blds.push({x,z,w:12,d:13,h:z<0?10:13,tex:'brick',color:z<0?B.red:B.buff,face:0,roof:'cornice'});
  return {
    half: 12, len: 150, paving: '#5f5e66', blds, bounds: [-72, 72, -11.4, 11.4], start: [-48, 7.4], yaw: PI / 2 - .16, board: null,
    lamps: [[-58, -11, 0], [-30, 11, PI], [-2, -11, 0], [26, 11, PI], [54, -11, 0]],
    people: crowd(1898, 16, -66, 66, 1).map(([x, , r], i): [number, number, number] => [x, (i % 2 ? 1 : -1) * (9.9 + (i % 3) * 0.5), r]),
    /* fruit and vegetable stands on the sidewalk, outside the market, the grocery and the dried-goods shop */
    stalls: [[-55, 10.3, PI], [41, 10.3, PI], [-41, -10.3, 0]],
    trees: [[-46, -10.6, 0.6], [-14, 10.6, 0.6], [12, -10.6, 0.6], [44, 10.6, 0.6], [66, -10.6, 0.6]],
    scooters: [[-33, 10.7, 0.3, '#1e9bff'], [3, -10.7, PI - 0.2, '#e53935']],
    led: 'Chinatown · Spadina Ave', road: true, streetcar: true, street: 'Spadina Ave', cross: ['Dundas St W', 'College St'], cnTower: [-360, 14],
  };
}

import { PI, crowd, strip, type Bld, type Layout } from './kit';

// ── Port Lands: Cherry St between Commissioners St and Unwin Ave ──
// Toronto's industrial waterfront. The ship channel is on the south side with a lake freighter tied up at the dock wall and concrete silos beyond;
// the street has a fish wholesaler and market, fish-and-chip shacks, film studio sound stages and a concrete plant, and ends at the steel
// lift bridge that carries Cherry St over the channel toward Cherry Beach. The Gardiner runs behind, the Hearn stack stands to the east.
export function yantian(): Layout {
  const blds: Bld[] = [];
  const shed = '#dfe5e8', shack = '#f3ead8';
  // The first nine doors keep their order (door numbers are counted along the street)
  strip(blds, -76, -9, 1, [
    { w: 11, h: 6, color: '#eceff1', sign: 'TTC Bus Station · Cherry St', c: '#d3222a', place: 'metro' },
    { w: 18, h: 9, d: 14, color: shed, sign: 'Fish Market', c: '#0277bd', place: 'fishmkt' },
    { w: 11, h: 7, color: shack, sign: 'Fish Shack · Fish & Chips', c: '#c62828', place: 'seafood' },
    { w: 10, h: 6, color: '#efe6d2', sign: 'Smokehouse · Dried Goods', c: '#6d4c41', place: 'fishmkt' },
    { w: 11, h: 7, color: shack, sign: 'Lobster Rolls · Oysters', c: '#e65100', place: 'seafood' },
    { w: 9, h: 6, color: '#e9f5ee', sign: 'Cherry St Variety · Cold Drinks', c: '#12a05c', place: 'store' },
    { w: 9, h: 6, color: '#fde7ef', sign: 'Desserts · Butter Tarts', c: '#d81b60', place: 'tea' },
    { w: 11, h: 7, color: shack, sign: 'Chowder House', c: '#00695c', place: 'seafood' },
    { w: 10, h: 9, d: 10, color: '#cfd8dc', sign: 'Ship Channel Lookout', c: '#37474f', place: 'portview' },
    { w: 26, h: 13, d: 18, color: '#c4c9cf', sign: 'Film Studios · Sound Stage 4', c: '#263238' },
    { w: 14, h: 11, d: 12, color: '#b9b4a8', sign: 'Concrete Plant', c: '#5d4037' },
  ], 1);
  // behind the street: more sound stages and warehouses
  for (const [x, w, h] of [[-50, 30, 12], [-6, 26, 14], [36, 32, 13]] as [number, number, number][]) blds.push({ x, z: -38, w, d: 14, h, tex: 'plain', color: '#b7bcc2', face: 0 });
  const trees: [number, number, number][] = [[-40, -7.7, 0.55], [18, -7.7, 0.55]];
  return {
    half: 9, len: 160, paving: '#5f5e66', blds, bounds: [-78, 78, -8.4, 8.2], start: [-70, 6.8], yaw: PI / 2, board: null,
    lamps: [[-56, -8, 0], [-26, 8, PI], [4, -8, 0], [34, 8, PI], [64, -8, 0]],
    people: crowd(2301, 12, -72, 72, 1).map(([x, , rr], i): [number, number, number] => [x, (i % 3 === 2 ? 1 : -1) * (6.9 + (i % 3) * 0.45), rr]),
    stalls: [], trees, scooters: [[-62, -7.7, 0.2, '#ffc400']],
    led: 'Port Lands · Cherry St', sea: true, road: true, street: 'Cherry St', cross: ['Commissioners St', 'Unwin Ave'], cnTower: [-340, -110],
    highway: { num: 'Gardiner', to: 'Lake Shore Blvd E' }, placeAt: { portview: [40, 7.5] }, landmark: 'freighter',
  };
}

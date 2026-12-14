import { BRICKS, PI, crowd, strip, type Bld, type Layout } from './kit';

// ── Harbourfront: Queens Quay W between Lower Simcoe St and Bay St ──
// The lake is on the south side: a tree-lined promenade and boardwalk along the water, tour boats and a tall ship at the slips, the islands across the harbour.
// The 509 / 510 streetcars run along the street. The north side is a wall of glass condo towers with shops at street level; the CN Tower and the dome stand right behind them.
export function bay(): Layout {
  const blds: Bld[] = [];
  const low = '#eceff1';
  strip(blds, -70, -9, 1, [
    { w: 11, h: 6, d: 8, color: low, sign: 'GO · Queens Quay Station', c: '#d3222a', place: 'metro' },
    { w: 14, h: 78, d: 14, tex: 'glass', sign: 'Harbour Variety · Convenience', c: '#ef6c00', place: 'store' },
    { w: 11, h: 6, d: 8, color: '#e1f5fe', sign: 'Bike Rental · Waterfront Trail', c: '#0277bd', place: 'seaside' },
    { w: 9, h: 6, d: 8, color: '#fde7ef', sign: 'Ice Cream · Gelato', c: '#d81b60' },
    { w: 14, h: 96, d: 14, tex: 'glass', sign: 'Bubble Tea & Smoothies', c: '#6a1b9a', place: 'tea' },
    { w: 16, h: 10, d: 12, tex: 'brick', color: BRICKS.red, roof: 'cornice', sign: 'Harbourfront Centre · Art Gallery', c: '#283593' },
    { w: 11, h: 6, d: 8, color: '#e8f5e9', sign: 'Waterfront Run Club', c: '#2e7d32', place: 'jog' },
    { w: 16, h: 110, d: 16, tex: 'glass', sign: 'Lakeside Hotel', c: '#37474f' },
    { w: 12, h: 6, d: 8, color: '#ede7f6', sign: 'Skyline Lookout · Light Show', c: '#5e35b1', place: 'lightshow' },
    { w: 9, h: 5, d: 7, color: '#fff8e1', sign: 'Boat Tours · Ticket Kiosk', c: '#0277bd' },
  ], 2);
  // the condo towers behind the street (South Core)
  for (const [x, z, h] of [[-58, -34, 120], [-22, -38, 88], [6, -34, 140], [28, -40, 76], [58, -34, 128], [-40, -62, 150], [44, -64, 160], [-98, -30, 104], [-120, -56, 132], [98, -30, 112], [118, -58, 92]] as [number, number, number][]) blds.push({ x, z, w: 16, d: 16, h, tex: 'glass', face: 0 });
  return {
    half: 9, len: 150, paving: '#5f5e66', blds, bounds: [-72, 72, -8.4, 8.2], start: [-64, 7], yaw: PI / 2, board: null,
    lamps: [[-52, 8, PI], [-24, -8, 0], [4, 8, PI], [32, -8, 0], [60, 8, PI]],
    people: crowd(41, 14, -66, 66, 1).map(([x, , r], i): [number, number, number] => [x, (i % 3 ? 1 : -1) * (6.9 + (i % 3) * 0.45), r]),
    stalls: [], trees: [[-58, 7.7, 0.6], [-44, 7.7, 0.6], [-22, 7.7, 0.6], [12, 7.7, 0.6], [24, 7.7, 0.6], [46, 7.7, 0.6], [68, 7.7, 0.6], [-10, -7.7, 0.55], [48, -7.7, 0.55]], scooters: [],
    led: 'Harbourfront · Queens Quay W', sea: true, road: true, streetcar: true, street: 'Queens Quay W', cross: ['Lower Simcoe St', 'Bay St'], cnTower: [-200, -175], landmark: 'harbour',
    placeAt: { fishing: [-36, 7.5] }, /* the fishing deck: the sign stands on the promenade, on the lake side */
  };
}

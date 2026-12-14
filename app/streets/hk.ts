import { PI, crowd, strip, type Bld, type Layout } from './kit';

// ── Buffalo, USA: Niagara Falls Blvd between Military Rd and I-190 ──
// Across the border: an American commercial strip. Low, wide, flat-roofed boxes behind the sidewalks: the outlet mall with its parking lot
// and tall pylon sign, a gas station, a diner, wings, beef on weck, a big-box supermarket and an electronics store, a pawn shop,
// a liquor store, a motel. The road ducks under the I-190 embankment at the east end. The only street with US flags
// (StreetTO.tsx `usFlags`); the pylon, the gas-price sign and the I-190 signs are drawn by StreetEast.tsx.
export function hk(): Layout {
  const blds: Bld[] = [];
  // north side, west → east; the gap (x −17…−3) is the outlet mall's parking lot
  strip(blds, -68, -10, 1, [
    { w: 13, h: 7, color: '#e8eef3', sign: 'Bus to Toronto · Border Crossing', c: '#1565c0', place: 'hkport' },
    { w: 12, h: 5.5, color: '#f3f1ea', sign: 'Gas Station · Mini Mart', c: '#2e7d32', place: 'store' },
    { w: 12, h: 6, color: '#cfd8dc', sign: 'Diner · Burgers & Shakes', c: '#c62828', place: 'chaa' },
    { w: 10, h: 7, color: '#e9e4d8', sign: 'Sneaker Outlet', c: '#283593' },
  ]);
  strip(blds, -2, -10, 1, [
    { w: 26, h: 10, d: 16, tex: 'mkt', sign: 'Outlet Mall · 200 Stores', c: '#b71c1c' },
    { w: 10, h: 7, color: '#ece6da', sign: 'Denim & Fashion Outlet', c: '#ad1457' },
    { w: 11, h: 6.5, color: '#ffe9c9', sign: 'Buffalo Wings · Fries', c: '#ef6c00', place: 'hksnack' },
    { w: 9, h: 7, color: '#e3e6ea', sign: 'Watch Outlet', c: '#37474f' },
    { w: 9, h: 6.5, color: '#e6efe9', sign: 'Currency Exchange', c: '#00695c' },
  ]);
  // south side, west → east
  strip(blds, -68, 10, -1, [
    { w: 13, h: 6.5, color: '#dbe9f4', sign: 'To Niagara Falls · Downtown Buffalo', c: '#0d47a1', place: 'harbor' },
    { w: 11, h: 6.5, color: '#f1e3d3', sign: 'Beef on Weck · Roast Beef', c: '#8d4a1a', place: 'chaa' },
    { w: 24, h: 8, d: 16, color: '#dfe6ee', sign: 'Discount Supermarket', c: '#1565c0' },
    { w: 11, h: 6.5, color: '#eef3ee', sign: 'Drugstore · Souvenirs', c: '#2e7d32', place: 'hkshop' },
    { w: 9, h: 6.5, color: '#e7e1ee', sign: 'Vinyl Records & Comics', c: '#4527a0' },
    { w: 20, h: 8, d: 14, color: '#e4e4e0', sign: 'Electronics · Appliances', c: '#1a237e' },
    { w: 12, h: 6.5, color: '#f6ecd9', sign: 'Food Court · Noodle Bowls', c: '#e65100', place: 'chaa' },
    { w: 9, h: 6, color: '#ecdcdc', sign: 'Pawn Shop', c: '#b71c1c' },
    { w: 10, h: 6, color: '#e9e2cf', sign: 'Liquor Store', c: '#6a1b9a' },
    { w: 9, h: 7, color: '#e3eef3', sign: 'Motel · Vacancy', c: '#00838f' },
  ]);
  // the ends: a wing of the outlet mall across Military Rd on the west, the I-190 embankment on the east (the road goes under it)
  blds.push({ x: -80, z: 0, w: 12, d: 60, h: 9, tex: 'plain', color: '#d6d0c2', face: 0 }, { x: 80, z: 0, w: 12, d: 150, h: 7.5, tex: 'plain', color: '#a8a69f', face: 0 });
  // a couple of roadside hotels behind the strip
  blds.push({ x: -34, z: -46, w: 22, d: 12, h: 22, tex: 'tan', face: 0 }, { x: 38, z: 46, w: 20, d: 12, h: 18, tex: 'tan', face: 0 });
  return {
    half: 10, len: 150, paving: '#55545c', blds, bounds: [-66, 66, -9.4, 9.4], start: [-60, 8], yaw: PI / 2, board: null,
    lamps: [[-55, -9, 0], [-28, 9, PI], [-2, -9, 0], [26, 9, PI], [52, -9, 0]],
    people: crowd(852, 14, -62, 62, 1).map(([x, , r], i): [number, number, number] => [x, (i % 2 ? 1 : -1) * (8.5 + (i % 3) * 0.3), r]),
    stalls: [], trees: [[-41.5, -8.8, 0.5], [24.5, -8.8, 0.5], [-17.5, 8.8, 0.5], [48.5, 8.8, 0.5]], scooters: [],
    led: 'Welcome to Buffalo, New York', road: true, open: true, noFlags: true, usFlags: true, landmark: 'outlets',
    street: 'Niagara Falls Blvd', cross: ['Military Rd', 'I-190'],
  };
}

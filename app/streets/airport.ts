import { PI, crowd, strip, type Bld, type Layout } from './kit';

// ── Pearson Airport: the Terminal 1 departures road (Mississauga) ──
// The terminal curb: a long glass-and-white terminal on the north side (Departures, the food court, a newsstand, Arrivals) with the
// UP Express station at the west end; taxis and airport limos at the curb; across the road a low rail overlooks
// two rows of airliners on the apron. Parking sits at the west end; the control tower rises behind the terminal.
// Behind the terminal: the pier with the gates (through security), the airport hotel, the cargo sheds, and Highway 427 / 409.
// No trees, no storefront clutter: it is an airport road.
export function airport(): Layout {
  const blds: Bld[] = [];
  // Keep this order: the game's door numbers on this street (and airport.test.ts) count on Departures being building 1, Arrivals 4, the concourse 5
  strip(blds, -64, -10, 1, [
    { w: 13, h: 8, tex: 'glass', sign: 'UP Express · Pearson Station', c: '#5d7a1f', place: 'metro' },
    { w: 40, h: 14, d: 22, tex: 'glass', sign: 'Terminal 1 · Departures', c: '#1565c0', place: 'checkin' },
    { w: 16, h: 9, d: 14, tex: 'mkt', sign: 'Food Court · Poutine', c: '#ef6c00', place: 'airfood' },
    { w: 12, h: 8, color: '#f1f3f4', sign: 'Newsstand · Souvenirs', c: '#12a05c', place: 'store' },
    { w: 34, h: 14, d: 22, tex: 'glass', sign: 'Terminal 1 · Arrivals', c: '#1565c0', place: 'arrivals' },
  ], 2);
  // Behind the terminal: the pier, the airport hotel, the cargo sheds. Background buildings show no sign: the words only decide which room you
  // walk into (the pier opens on the security checkpoint first — the gates are past security; the hotel is a hotel, cargo is a warehouse)
  blds.push({ x: 0, z: -40, w: 120, d: 12, h: 9, tex: 'plain', color: '#eceff1', face: 0, sign: 'Concourse · Security' }, { x: -58, z: -76, w: 20, d: 16, h: 46, tex: 'glass', face: 0, sign: 'Airport Hotel' }, { x: 44, z: -80, w: 34, d: 18, h: 16, tex: 'plain', color: '#cfd8dc', face: 0, sign: 'Airport Freight · Logistics' });
  return {
    half: 10, len: 150, paving: '#5f5e66', blds, bounds: [-68, 68, -9.4, 9.2], start: [-53, 4.2], yaw: 0.76, board: [8, 9],
    lamps: [[-40, 9.2, PI], [-30, -9.2, 0], [-14, 9.2, PI], [4, -9.2, 0], [20, 9.2, PI], [44, -9.2, 0], [50, 9.2, PI]],
    people: crowd(2013, 16, -64, 64, 1).map(([x, , r], i): [number, number, number] => [x, (i % 3 ? -1 : 1) * (8 + (i % 3) * 0.45), r]),
    stalls: [], trees: [], scooters: [],
    led: 'Welcome to Toronto · You\'re a Torontonian now', road: true, landmark: 'plane', open: true,
    street: 'Terminal 1 Departures', cross: ['Airport Rd', 'Hwy 409'], highway: { num: '427', to: 'Hwy 401 · Toronto' },
  };
}

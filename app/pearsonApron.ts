import { at, bx, el, type Part, type RoomPlan } from './roomKit';

// Coordinates are the centre of a stand, in metres. The nose of the model points along +x.
type Stand = [x: number, z: number, yaw: number, size: number, tail: string];
const RED = '#c82f40', BLUE = '#17589a', TEAL = '#177f82', GOLD = '#d89935', NAVY = '#243e69';
export const STREET_STANDS: Stand[] = [
  [-126, 41, 0.24, 1.1, TEAL], [-60, 44, 0.24, 1.18, BLUE], [6, 45, 0.24, 1.28, RED],
  [74, 44, 0.24, 1.16, NAVY], [142, 44, 0.24, 1.18, GOLD],
  [-100, 98, -0.26, 1.15, RED], [-33, 98, -0.26, 1.23, TEAL], [36, 98, -0.26, 1.22, GOLD],
  [104, 98, -0.26, 1.17, BLUE], [172, 98, -0.26, 1.12, NAVY],
];
// The terminal pier, cross-concourse and both runways stay clear at city-map scale.
export const MAP_STANDS: Stand[] = [-71, -45, 1, 25, 46].flatMap((z, i): Stand[] => [
  [-15, z, 0, 0.47, [RED, TEAL, NAVY, GOLD, BLUE][i]],
  [23, z, Math.PI, 0.47, [BLUE, GOLD, RED, TEAL, NAVY][i]],
]);

export function hasApronWindows(plan: RoomPlan): boolean {
  return plan.kind === 'hall' && (plan.v === 'airport' || plan.v === 'gate');
}

function airliner(tail: string): Part[] {
  const white = '#f5f6f3', silver = '#c9d3d9', glass = '#253c53';
  const parts: Part[] = [
    el(0, 4.8, 0, 23, 2.65, 2.75, white),
    el(16.4, 5.45, 0, 4.4, 1.4, 2.07, glass),
    bx(-17.3, 5.1, 0, 4.8, 7.2, 0.64, tail, { rz: 0.32 }),
    bx(-18.4, 9.4, 0, 3.9, 0.72, 0.72, white, { rz: 0.24 }),
  ];
  for (const side of [-1, 1]) {
    parts.push(
      bx(-2.9, 3.95, side * 9.5, 4.8, 0.55, 20.3, silver, { ry: -side * 0.33 }),
      bx(-6.0, 4.35, side * 18.9, 1.8, 1.55, 0.32, tail),
      bx(-16.9, 5.0, side * 4.6, 2.5, 0.32, 9.0, silver, { ry: -side * 0.30 }),
      el(1.0, 2.9, side * 8.9, 3.5, 1.3, 1.24, tail),
      el(3.65, 2.9, side * 8.9, 0.46, 1.0, 0.95, glass),
      bx(-2.5, 0.4, side * 2.45, 0.38, 2.7, 0.38, silver),
      el(-2.5, 0.76, side * 2.45, 0.92, 0.76, 0.49, '#29343a'),
    );
    for (let x = -14; x <= 12; x += 2) {
      const z = 2.75 * Math.sqrt(1 - (x / 23) ** 2 - (0.52 / 2.65) ** 2);
      parts.push(el(x, 5.32, side * z, 0.39, 0.42, 0.12, glass));
    }
  }
  parts.push(bx(13.7, 0.5, 0, 0.35, 2.7, 0.38, silver), el(13.7, 0.66, 0, 0.68, 0.66, 0.48, '#29343a'));
  return parts;
}

/** Draw the same parked aircraft at street, diorama and terminal-window scales. */
export function parkedFleet(stands: Stand[]): Part[] {
  return stands.flatMap(([x, z, yaw, scale, tail]) => {
    const scaled = airliner(tail).map((part): Part => ({
      ...part,
      p: [part.p[0] * scale, part.p[1] * scale, part.p[2] * scale],
      s: [part.s[0] * scale, part.s[1] * scale, part.s[2] * scale],
    }));
    return at(scaled, x, z, yaw);
  });
}

export function terminalApron(depth: number): Part[] {
  const z = -depth / 2;
  return parkedFleet([
    [-30, z - 23, 0.23, 0.69, RED], [7, z - 26, Math.PI - 0.16, 0.71, BLUE],
    [44, z - 23, 0.23, 0.68, TEAL], [-10, z - 58, 0.2, 0.72, NAVY],
    [28, z - 58, -0.18, 0.72, GOLD],
  ]);
}

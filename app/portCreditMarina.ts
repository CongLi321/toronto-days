import { at, bx, cy, el, type Part } from './roomKit';

const PONTOON = '#96795f', DECK = '#e6dfcb', GLASS = '#36667a';
const COVERS = ['#214b70', '#43726a', '#a14e3d', '#40546f'];
const HULLS = ['#f8f5eb', '#24485f', '#f1eee3', '#843f38', '#e8eee9'];

export const PORT_CREDIT_PIERS = [-34, -11, 11, 34];
export const PORT_CREDIT_SLIPS = [6, 13, 20, 27];

function mooredBoat(n: number): Part[] {
  const sail = n % 3 !== 1, cover = COVERS[n % COVERS.length], hull = HULLS[n % HULLS.length];
  const length = 6.2 + (n % 4) * 0.55, beam = sail ? 2.15 : 2.65;
  const parts: Part[] = [
    el(0, 0.22, 0, length / 2, .72, beam / 2, hull),
    el(0, .60, 0, length * .48, .23, beam * .49, '#f6f3e9'),
    el(-.15, .77, 0, length * .42, .09, beam * .42, DECK),
    bx(-length * .28, .83, 0, 1.1, .09, beam * .63, '#99795b'),
  ];
  if (sail) {
    const mast = 5.4 + (n % 3) * .75;
    parts.push(bx(-.25, .82, 0, 2.1, .46, beam * .64, '#f5f2e8'),
      bx(-.25, 1.00, 0, 1.45, .16, beam * .65, GLASS),
      cy(.7, .8, 0, .075, mast, '#dfdfd5'),
      bx(-.65, 1.61, 0, 2.7, .21, .19, cover),
      bx(.67, mast + .54, .13, .48, .2, .035, cover));
    const stay = (bow: number): Part => {
      const dx = bow - .7, dy = mast - .25;
      return { g: 'box', p: [(.7 + bow) / 2, .86 + dy / 2, 0], s: [.034, Math.hypot(dx, dy), .034], c: '#87969a', rz: Math.atan2(dx, -dy) };
    };
    parts.push(stay(length * .40), stay(-length * .39));
  } else {
    parts.push(bx(-.4, .81, 0, 2.9, .52, beam * .67, '#fff9eb'),
      bx(-.36, 1.33, 0, 2.15, .56, beam * .61, GLASS),
      bx(-.4, 1.89, 0, 2.55, .12, beam * .7, cover),
      bx(-length * .44, .22, 0, .36, .77, .52, '#384248'));
  }
  return parts;
}

/** The local shoreline is z=0, with water to the north. The fairway runs between the two middle piers. */
export function portCreditMarina(): Part[] {
  const fleet: Part[] = [];
  PORT_CREDIT_PIERS.forEach((x, k) => {
    fleet.push(bx(x, .17, -14.5, 1.3, .33, 29, PONTOON));
    PORT_CREDIT_SLIPS.forEach((offset, row) => {
      for (const side of [-1, 1]) {
        const n = k * 8 + row * 2 + (side > 0 ? 1 : 0);
        fleet.push(bx(x + side * 4.0, .20, -offset + 1.9, 7.0, .25, .52, PONTOON),
          cy(x + side * 7.25, -.17, -offset + 1.9, .11, 1, '#69594c'));
        fleet.push(...at(mooredBoat(n), x + side * 5.1, -offset, side < 0 ? Math.PI : 0));
      }
    });
  });
  return fleet;
}

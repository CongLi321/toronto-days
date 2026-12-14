import { Rm, P, at, barstool, bx, chair, cy, el, round, sp, type Part } from '../roomKit';

// Donegal Arms, 136 Lakeshore Road East. Google Maps on-site photos:
// https://www.google.com/maps/search/?api=1&query=The+Donegal+Arms+136+Lakeshore+Rd+E
// https://www.donegalarms.com/ — mahogany counter, brass pendants, brick and high tables.
// The bottle display is intentionally extended across the back wall for the game's cutaway.
const walnut = '#573424',
  timber = '#83533a',
  brass = '#c29855';
function backBar(): Part[] {
  const parts = [bx(0, 0, 0, 14.2, 0.83, 0.56, walnut)];
  const palette = ['#855137', '#496648', '#a77736', '#506462', '#a05236', '#d5b98b', '#694a3c'];
  const labels = ['#f0d8ab', '#ad5250', '#d4c6a0', '#e3dbb7', '#5e7768'];
  for (let bay = 0; bay < 5; bay++) {
    const x = (bay - 2) * 2.78;
    parts.push(bx(x, 0.82, -0.17, 2.72, 2.85, 0.1, '#526363'), bx(x - 1.33, 0.83, 0, 0.1, 3.04, 0.46, timber));
    for (let row = 0; row < 3; row++) {
      const y = 1.02 + row * 0.88;
      parts.push(bx(x, y - 0.1, 0.015, 2.69, 0.1, 0.48, walnut), bx(x, y - 0.085, 0.261, 2.58, 0.032, 0.024, '#ebc784', { glow: true }));
      for (let j = 0; j < 6; j++) {
        const seed = bay * 23 + row * 7 + j,
          px = x + (j - 2.5) * 0.41;
        const h = 0.28 + (seed % 4) * 0.055,
          rad = 0.09 + (seed % 3) * 0.018,
          color = palette[seed % palette.length];
        parts.push(
          seed % 3 === 0 ? bx(px, y, 0.07, rad * 1.75, h, rad * 1.65, color) : cy(px, y, 0.07, rad, h, color),
          cy(px, y + h, 0.07, rad * 0.44, 0.12, color),
          cy(px, y + h + 0.12, 0.07, rad * 0.48, 0.045, brass),
          bx(px, y + h * 0.23, 0.071 + rad, 0.116, h * 0.46, 0.012, labels[seed % labels.length]),
        );
      }
    }
  }
  parts.push(bx(7, 0.83, 0, 0.1, 3.04, 0.46, timber), bx(0, 3.87, 0, 14.25, 0.12, 0.61, timber));
  return parts;
}
export function donegalPub(): Rm {
  const r = new Rm(15, 12, 4.6);
  r.own = true;
  r.lamp = false;
  r.wall = '#9e7563';
  r.floor = '#936d50';
  r.put('wine rack', backBar(), 0, r.B + 0.37);
  const counter: Part[] = [
    bx(0, 0, 0, 9.2, 1.06, 0.82, walnut),
    bx(0, 1.06, 0, 9.42, 0.13, 1.0, timber),
    bx(0, 0.25, 0.59, 8.95, 0.055, 0.075, brass),
  ];
  for (const x of [-3.7, -2.22, -0.74, 0.74, 2.22, 3.7]) counter.push(bx(x, 0.12, 0.416, 1.3, 0.77, 0.035, '#714631'));
  for (const x of [-1.65, -0.95, -0.25, 0.45])
    counter.push(cy(x, 1.19, 0, 0.065, 0.28, brass), bx(x, 1.45, 0.055, 0.085, 0.23, 0.1, '#e8dbb4'));
  // Clean pint glasses on mats and stemware hanging from a timber rack above the service end.
  for (const x of [1.95, 2.21, 2.47, 2.73]) {
    counter.push(cy(x, 1.19, 0.19, 0.073, 0.18, '#a9cdcd'), cy(x, 1.37, 0.19, 0.076, 0.014, '#e5f1e9'));
  }
  counter.push(
    bx(3.56, 2.73, -0.24, 1.3, 0.08, 0.36, walnut),
    cy(3.03, 1.19, -0.26, 0.029, 1.54, brass),
    cy(4.09, 1.19, -0.26, 0.029, 1.54, brass),
  );
  for (const x of [3.16, 3.43, 3.7, 3.97]) {
    counter.push(
      cy(x, 2.67, -0.2, 0.075, 0.025, '#d1deda'),
      cy(x, 2.52, -0.2, 0.018, 0.15, '#acc4c0'),
      el(x, 2.44, -0.2, 0.082, 0.092, 0.082, '#bfd2d1'),
    );
  }
  r.put('bar counter', counter, -1.8, -3.65);
  for (const x of [-5.5, -4.1, -2.7, -1.3, 0.1, 1.5]) r.put('Bar stool', barstool('#663d31'), x, -2.55);
  for (const x of [-5, -2, 1])
    r.ceil('brass pendant', [
      cy(x, 3.55, -3.5, 0.022, 1.02, walnut),
      el(x, 3.43, -3.5, 0.33, 0.18, 0.33, brass),
      cy(x, 3.31, -3.5, 0.25, 0.032, '#ffe6ad', { glow: true }),
    ]);
  r.put(
    'stage',
    [
      bx(0, 0, 0, 2.65, 0.2, 2.5, walnut),
      cy(-0.53, 0.2, 0.09, 0.14, 0.05, '#343936'),
      cy(-0.53, 0.25, 0.09, 0.025, 1.3, brass),
      sp(-0.53, 1.59, 0.09, 0.07, '#343936'),
      bx(0.88, 0.2, -0.67, 0.5, 0.63, 0.35, '#342f2c'),
    ],
    5,
    -2.9,
  );
  for (const [x, z] of [
    [-4, 0.5],
    [-4, 3.5],
    [0.1, 2.65],
    [4.1, 2.4],
  ]) {
    r.put(
      'pub table',
      [
        ...round(0.54, 0.84, timber),
        cy(0.08, 0.84, 0.02, 0.068, 0.14, '#e7b66b'),
        ...at(chair('#6d4030'), -0.83, 0, P / 2),
        ...at(chair('#6d4030'), 0.83, 0, -P / 2),
      ],
      x,
      z,
    );
  }
  // Painted harbour prints, each with a separate mount, horizon, boat and lighthouse.
  for (const [i, z] of [-3.3, -1.3, 0.7, 2.7].entries()) {
    r.left('timber picture frame', z, 2.32, 1.32, 1.04, walnut, {}, 0.083);
    r.left('paper mount', z, 2.32, 1.2, 0.92, '#cbb591', {}, 0.099);
    r.left('harbour print', z, 2.32, 1.03, 0.74, ['#8fbbb9', '#ccc2a8', '#b5bac6', '#a4bdad'][i], {}, 0.112);
    r.left('painted lake', z, 2.11, 0.99, 0.255, '#49787f', {}, 0.126);
    r.left('painted sail', z + 0.13, 2.28, 0.052, 0.21, '#eee2c6', {}, 0.14);
    r.left('boat in print', z + 0.16, 2.17, 0.27, 0.037, '#704a37', {}, 0.151);
    r.left('painted lighthouse', z - 0.26 + i * 0.03, 2.32, 0.083, 0.26, '#e7dfc7', {}, 0.137);
    r.left('red lantern room', z - 0.26 + i * 0.03, 2.47, 0.12, 0.059, '#a7523e', {}, 0.149);
  }
  r.who(-2.2, -4.75, { staff: true }).who(5.25, -2.76, { staff: true, y: 0.2, on: true, hold: 'mic' });
  r.sit(-4.1, -2.55, P, { y: 0.3 })
    .sit(0.1, -2.55, P, { y: 0.3 })
    .sit(-4.83, 0.5, P / 2);
  r.who(-1.6, 0.08).who(2.6, 0.07).who(3.1, 4.0);
  r.exs(-3.17, 3.5, -P / 2)
    .exs(4.93, 2.4, -P / 2)
    .ex(-2.3, 4.7, { walk: [1.9, 4.7] });
  return r;
}

// Street context for the Lakeshore Road East address; the marina backdrop belongs at the cruise docks.
export function lakeshoreRoad(depth: number): Part[] {
  const curb = -depth / 2 - 5;
  const street: Part[] = [
    bx(0, -0.22, curb - 4.2, 104, 0.21, 7.8, '#50575b'),
    bx(0, -0.12, curb + 1.4, 104, 0.13, 3.5, '#c3b6a6'),
    bx(0, -0.13, curb - 9.5, 104, 0.15, 3, '#bcb1a0'),
  ];
  for (let x = -46; x <= 46; x += 6) street.push(bx(x, 0.004, curb - 4.2, 2.1, 0.012, 0.075, '#e7cd80'));
  const storefronts = ['#997366', '#b99479', '#857a73', '#b68d75', '#826959', '#b39d8d', '#aa8771'];
  for (const [index, brick] of storefronts.entries()) {
    const x = (index - 3) * 8.9,
      z = curb - 15.4,
      h = [5.6, 7.1, 6.3][index % 3];
    street.push(
      bx(x, 0, z, 8.8, h, 8.4, brick),
      bx(x, h, z, 9.0, 0.16, 8.54, '#746e67'),
      bx(x, 2.42, z + 4.27, 8.5, 0.24, 0.18, '#d1c4ad'),
    );
    for (const dx of [-2.52, 0, 2.52]) {
      street.push(
        bx(x + dx, 0.34, z + 4.22, 2.28, 1.83, 0.09, '#607776'),
        bx(x + dx, 3.12, z + 4.22, 1.05, 1.56, 0.08, '#677978'),
        bx(x + dx, 3.05, z + 4.27, 1.3, 0.11, 0.17, '#cdbba0'),
      );
    }
    if (index % 2) street.push(bx(x, 2.51, z + 4.63, 7.9, 0.12, 1.1, '#48665f', { rx: 0.11 }));
  }
  return street;
}

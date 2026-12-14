import { Rm, P, at, lift, bx, cy, sp, el, sofa, speaker, stool, chair, type Part } from '../roomKit';

// Google Maps photos: https://www.google.com/maps/search/?api=1&query=REBEL+11+Polson+St+Toronto
// REBEL main room, 11 Polson St. Photo reference: https://rebeltoronto.com/venue/
export function rebelClub(): Rm {
  const r = new Rm(19, 19, 6.5);
  r.own = true;
  r.lamp = false;
  r.wall = '#242339';
  r.floor = '#434050';
  r.light = { amb: 1.05, point: 7, tint: '#f4dfff' };
  const dark = '#242330',
    violet = '#aa68ec',
    ice = '#8be0ff',
    coral = '#fb739c';
  r.put('concert riser', [bx(0, 0, 0, 13, 0.62, 3.4, dark), bx(0, 0.23, 1.712, 12, 0.08, 0.035, ice, { glow: true })], 0, -7.55);
  // Angled strips read as one wide LED graphic even from the map camera.
  r.back('panoramic video wall', 0, 2.95, 13.8, 3.9, '#342451');
  for (let i = -9; i <= 9; i++) {
    const x = i * 0.69;
    r.back(
      'LED chevron',
      x,
      2.83 + Math.abs(i) * 0.025,
      0.21,
      2.75,
      i % 3 === 0 ? ice : violet,
      { rz: i < 0 ? 0.54 : -0.54, glow: true },
      0.14,
    );
  }
  r.put(
    'DJ booth',
    [
      bx(0, 0, 0, 3.8, 1.25, 1.1, '#28242f'),
      bx(0, 0.12, 0.562, 3.55, 0.91, 0.025, '#a04ed2', { glow: true }),
      bx(0, 1.26, 0, 2.6, 0.08, 0.72, '#101922'),
      cy(-0.77, 1.35, 0, 0.25, 0.035, '#586474'),
      cy(0.77, 1.35, 0, 0.25, 0.035, '#586474'),
    ],
    0,
    -5.04,
  );
  const rig: Part[] = [];
  for (const [radius, y, color] of [
    [3.85, 5.75, coral],
    [2.85, 5.45, violet],
    [1.75, 5.13, ice],
  ] as const) {
    for (let i = 0; i < 32; i++) {
      const angle = (2 * P * i) / 32;
      rig.push(
        bx(radius * Math.sin(angle), y, -0.6 + radius * Math.cos(angle), radius * 2 * Math.sin(P / 32) * 0.98, 0.15, 0.14, color, {
          ry: angle,
          glow: true,
        }),
      );
    }
  }
  for (const x of [-3, 3]) for (const z of [-2, 1.4]) rig.push(cy(x, 5.82, z, 0.035, 0.62, '#505666'));
  r.ceil('suspended concentric lighting rig', rig);
  const truss: Part[] = [bx(0, 5.29, -7.8, 12.4, 0.12, 0.13, '#676676')];
  for (const x of [-5.4, -3.4, -1.4, 1.4, 3.4, 5.4]) {
    truss.push(
      bx(x, 4.99, -7.8, 0.15, 0.31, 0.14, '#62606d'),
      bx(x, 4.69, -7.67, 0.38, 0.35, 0.5, '#393844'),
      bx(x, 4.74, -7.4, 0.29, 0.21, 0.035, x < 0 ? ice : coral, { glow: true }),
    );
  }
  r.ceil('stage lighting truss', truss);
  for (const z of [-5, -2, 1, 4]) {
    r.left('balcony wall wash', z, 2.6, 0.12, 3.7, '#69508a', { glow: true }, 0.07);
    r.left('balcony wall wash', z + 0.25, 2.6, 0.055, 3.15, '#7e83ae', { glow: true }, 0.08);
  }
  for (const side of [-1, 1]) {
    const x = side * 8.25;
    r.put(
      'balcony with LED fascia',
      [
        bx(0, 2.65, 0, 1.85, 0.33, 10.6, dark),
        bx(-side * 0.93, 2.71, 0, 0.045, 0.22, 10.52, ice, { glow: true }),
        bx(-side * 0.89, 3.67, 0, 0.07, 0.075, 10.55, '#9fa6b4'),
        ...[-4.6, -2.3, 0, 2.3, 4.6].map((z) => cy(-side * 0.89, 2.98, z, 0.042, 0.7, '#a6afbc')),
        ...[-4.6, 4.6].map((z) => bx(0, 0, z, 0.38, 2.65, 0.38, dark)),
      ],
      x,
      -2,
    );
    r.put('stage speaker stacks', [...speaker(), ...lift(speaker(), 1.13)], side * 6.99, -8.08);
  }
  r.flat('dance floor', 0, 0.6, 11.8, 8.8, '#343545');
  r.put(
    'dance floor rail',
    [cy(-1.05, 0, 0, 0.085, 0.85, '#575561'), cy(1.05, 0, 0, 0.085, 0.85, '#575561'), bx(0, 0.81, 0, 2.26, 0.1, 0.13, '#b3a4b9')],
    -4,
    5.55,
  );
  r.put('lounge banquette', sofa(3.1, '#704668'), 6.05, 6.35, P);
  r.who(0, -7.0, { staff: true, on: true, y: 0.62, hold: 'phone' }).who(-6.1, 4.7, { staff: true });
  r.who(-2.35, -0.8, { a: 'Clapping' }).who(2.2, 0.85, { a: 'Jump' }).who(0.4, 3.4).who(-4.8, 1.3, { a: 'Jump' });
  r.ex(4.5, 2.3, { a: 'Clapping' }).ex(-1.1, 4.85, { walk: [2.4, 4.85] });
  return r;
}

// Google Maps photos: https://www.google.com/maps/search/?api=1&query=The+Ballroom+Bowl+145+John+St+Toronto
// The Ballroom Bowl, 145 John St. John Street brochure, venue photos and nine-lane plan.
// https://static1.squarespace.com/static/668d43aa21029f17fc7e5453/t/6806b41d1faa6d4d83155621/1745269805134/John%2BSt%2BBrochure_APRIL21_2.pdf
export function ballroomBowl(): Rm {
  const r = new Rm(22, 22, 5.4);
  r.own = true;
  r.lamp = false;
  r.floor = '#a07854';
  r.wall = '#5b524c';
  r.light = { amb: 1.22, point: 8, tint: '#fff2db' };
  for (let i = 0; i < 9; i++) {
    const x = (i - 4) * 2.14;
    r.flat('maple bowling lane', x, -3.2, 1.72, 13.4, i % 2 ? '#e6b571' : '#edc386');
    for (const gutter of [-0.94, 0.94]) r.flat('lane gutter', x + gutter, -3.2, 0.14, 13.4, '#554840', 0.021);
    r.flat('foul line', x, 2.88, 1.72, 0.07, '#633a30', 0.032);
    for (const mark of [-0.46, 0, 0.46]) r.flat('approach target', x + mark, 0.35 - Math.abs(mark), 0.055, 0.17, '#905431', 0.037);
    const pins: Part[] = [];
    for (let row = 0; row < 4; row++)
      for (let col = 0; col <= row; col++) {
        const px = (col - row / 2) * 0.34,
          pz = -row * 0.32;
        pins.push(
          el(px, 0.19, pz, 0.105, 0.185, 0.105, '#f8f3dc'),
          cy(px, 0.34, pz, 0.059, 0.1, '#bf483f'),
          sp(px, 0.49, pz, 0.077, '#fff9e7'),
        );
      }
    r.put('ten-pin rack', pins, x, -8.15);
  }
  for (const x of [-6.45, 0, 6.45]) {
    r.back('projection screen', x, 2.65, 5.76, 2.53, '#272d3b');
    r.back('screen inset', x, 2.66, 5.47, 2.26, '#467084', {}, 0.1);
    for (let k = 0; k < 4; k++)
      r.back('score graphic', x - 1.75 + k * 1.13, 2.32 + 0.16 * k, 0.6, 0.11, k % 2 ? '#f4be68' : '#b4ebed', { glow: true }, 0.15);
    r.ceil('hanging scoring monitor', [
      cy(x, 4.23, 1.65, 0.06, 1.11, '#34363d'),
      bx(x, 3.38, 1.65, 2.12, 0.85, 0.22, '#262b31'),
      bx(x, 3.47, 1.77, 1.91, 0.63, 0.025, '#53818e'),
    ]);
  }
  for (const x of [-6.42, 0, 6.42]) {
    const rack: Part[] = [
      bx(0, 0, 0, 0.76, 0.62, 1.62, '#404651'),
      bx(0, 0.63, -0.43, 0.79, 0.55, 0.76, '#afd5d3'),
      bx(-0.29, 0.66, 0.38, 0.06, 0.11, 0.85, '#a1a5a3'),
      bx(0.29, 0.66, 0.38, 0.06, 0.11, 0.85, '#a1a5a3'),
    ];
    for (const [j, col] of ['#d25541', '#395f87', '#aab54c'].entries()) rack.push(sp(0, 0.84, j * 0.3 + 0.12, 0.145, col));
    r.put('ball return', rack, x, 4.68);
    const leather = sofa(3.55, '#354040');
    for (let i = -4; i <= 4; i++) leather.push(sp(i * 0.34, 0.64, -0.18, 0.046, '#65716b'));
    r.put('tufted leather sofa', leather, x, 8.8, P);
  }
  for (const x of [-9.9, 9.9]) r.put('steel column', [bx(0, 0, 0, 0.3, 5.26, 0.3, '#454648')], x, 2.2);
  for (const x of [-5.1, 4.0]) r.ceil('exposed timber beam', [bx(x, 5.04, 0, 0.19, 0.25, 20, '#674d39')]);
  r.who(-8.9, 6.0, { staff: true }).who(8.7, 8.2, { staff: true }).who(-5.0, 4.05, { ry: P }).who(3.1, 5.8).who(-2.4, 7).who(8.4, 4.45);
  r.ex(1.5, 7.1, { walk: [4.1, 7.1] }).ex(-7.8, 6.45);
  r.move([sp(0, 0.19, 0, 0.15, '#297787')], [-4.28, 0, 2.6], [-4.28, 0, -7.75], 4.5, { mode: 'loop' });
  return r;
}

// Google Maps photos: https://www.google.com/maps/search/?api=1&query=Comedy+Bar+945+Bloor+St+W+Toronto
// Comedy Bar Bloor mainspace and lobby, 945 Bloor St W. https://comedybar.ca/bloor-st-toronto
export function comedyBloor(): Rm {
  const r = new Rm(13, 13, 4.2);
  r.own = true;
  r.lamp = false;
  r.floor = '#6a4b3e';
  r.wall = '#393448';
  r.light = { amb: 1.11, point: 6, tint: '#ffdfdb' };
  r.put(
    'low comedy stage',
    [
      bx(0, 0, 0, 7.6, 0.45, 2.9, '#594940'),
      bx(0, 0.05, 1.46, 7.51, 0.3, 0.04, '#312839'),
      cy(-0.76, 0.45, 0.76, 0.22, 0.045, '#353540'),
      cy(-0.76, 0.495, 0.76, 0.028, 1.37, '#848998'),
      el(-0.76, 1.92, 0.76, 0.075, 0.105, 0.075, '#292a32'),
      ...at(lift(stool('#a78d70'), 0.45), 1.47, 0.27),
    ],
    0,
    -4.91,
  );
  r.back('silver stage backdrop', 0, 2.0, 3.65, 3.35, '#afa3ab');
  for (let i = 0; i < 12; i++) r.back('curtain fold', -1.6 + i * 0.285, 1.95, 0.1, 3.2, i % 2 ? '#c1b1c0' : '#9e91a5', {}, 0.11);
  for (const side of [-1, 1])
    for (let i = 0; i < 9; i++)
      r.back('red velvet drape', side * (2.02 + i * 0.206), 1.96, 0.201, 3.33, i % 2 ? '#a93549' : '#79273c', {}, i % 2 ? 0.16 : 0.12);
  r.back('club sign surround', 0, 2.83, 2.8, 0.96, '#f2bf64', {}, 0.16);
  r.back('club sign face', 0, 2.83, 2.64, 0.8, '#272530', {}, 0.19);
  for (const side of [-1, 1]) {
    for (let row = 0; row < 4; row++) {
      const z = -2.22 + row * 1.39;
      for (let seat = 0; seat < 3; seat++) r.put('audience chair', chair('#322f34'), side * (1.34 + seat * 0.86), z, P);
      r.put(
        'cabaret table',
        [
          bx(0, 0.73, 0, 2.31, 0.08, 0.4, '#694e45'),
          bx(0, 0, 0, 0.15, 0.73, 0.19, '#302d32'),
          cy(0.79, 0.82, 0, 0.055, 0.1, '#ffbc63', { glow: true }),
        ],
        side * 2.2,
        z - 0.54,
      );
    }
  }
  r.put(
    'open-mic sign-up',
    [bx(0, 0, 0, 0.36, 0.93, 0.36, '#665344'), bx(0, 0.93, 0, 0.64, 0.07, 0.52, '#937662'), bx(0, 1.01, 0, 0.32, 0.012, 0.38, '#f0e7cf')],
    4.52,
    -3.0,
  );
  r.put('foyer bar', [bx(0, 0, 0, 2.55, 0.94, 0.65, '#65463f'), bx(0, 0.94, 0, 2.73, 0.11, 0.77, '#bd9868')], -4.35, 4.4);
  for (const x of [-5, -3.7])
    r.ceil('foyer globe pendant', [cy(x, 3.14, 4.4, 0.025, 1.04, '#39353b'), sp(x, 3.05, 4.4, 0.19, '#ffe5a4', { glow: true })]);
  for (let i = 0; i < 5; i++)
    r.left('framed show poster', -0.2 + i * 1.1, 2.1, 0.73, 0.95, ['#b98a79', '#cfaa6d', '#869eae', '#c46d76', '#b08fa6'][i]);
  r.who(-0.78, -4.74, { staff: true, on: true, y: 0.45, hold: 'mic' }).who(4.5, 3.9, { staff: true });
  for (const [x, z] of [
    [-2.2, -2.22],
    [3.06, -0.83],
    [-1.34, 0.56],
    [2.2, 1.95],
  ])
    r.sit(x, z, P);
  r.ex(-4.55, 3.38, { walk: [-4.55, 0.5] }).exs(1.34, -0.83, P);
  return r;
}

import { P, at, bx, cy, el, sp, type Part } from '../roomKit';

// The stepped arch over the south doors in the University College Google Maps photos.
// https://www.google.com/maps/search/?api=1&query=University+College+Toronto
export function collegeArch(): Part[] {
  const stone = ['#cbb795', '#dfcfac', '#bda988'],
    parts: Part[] = [];
  for (let band = 0; band < 3; band++) {
    const radius = 0.85 + 0.19 * band,
      z = 1.39 + 0.06 * (2 - band);
    for (let i = 0; i < 15; i++) {
      const a = ((i + 0.5) * P) / 15;
      parts.push(bx(radius * Math.cos(a), 2.08 + radius * Math.sin(a), z, 0.16, 0.23, 0.09, stone[(i + band) % 3], { rz: a - P / 2 }));
    }
    for (const side of [-1, 1]) parts.push(cy(side * radius, 0, z, 0.064, 2.2, stone[band]));
  }
  return parts;
}

// Open roof with the lattice visible above centre field in the Rogers Centre Google Maps photos.
// https://www.google.com/maps/search/?api=1&query=Rogers+Centre+Toronto
export function openRoofTrusses(): Part[] {
  const roof: Part[] = [];
  const arch = (x: number) => 7.2 + 7.1 * (1 - (x / 23) ** 2);
  function beam(x: number, y: number, ex: number, ey: number, z: number, width: number, color: string) {
    roof.push({
      g: 'box',
      p: [(x + ex) / 2, (y + ey) / 2, z],
      s: [Math.hypot(ex - x, ey - y), width, width],
      rz: Math.atan2(ey - y, ex - x),
      c: color,
    });
  }
  for (const z of [-24, -20, -16.8]) {
    for (let x = -23; x < 23; x += 2) {
      const next = x + 2,
        y = arch(x),
        end = arch(next);
      beam(x, y, next, end, z, 0.18, '#cbd2d4');
      beam(x, y - 1.3, next, end - 1.3, z, 0.12, '#677580');
      beam(x, y - 1.3, next, end, z, 0.095, '#969fa4');
      if (z === -20) roof.push(bx(x + 1, (y + end) / 2 + 0.12, z, 2.07, 0.2, 7.35, '#91a0ac', { rz: Math.atan2(end - y, 2) }));
    }
    for (const x of [-23, 23]) roof.push(bx(x, 0, z, 0.55, arch(x), 0.5, '#616f7c'));
  }
  return roof;
}

// Toronto harbour tall ships and the curved timber edges of the waterfront WaveDecks.
// https://www.google.com/maps/search/?api=1&query=Harbourfront+Centre+Toronto
// https://www.waterfrontoronto.ca/our-projects/wavedecks
export function harbourWater(): Part[] {
  const out: Part[] = [bx(0, -1.45, -69, 210, 0.75, 130, '#4e8fa4'), bx(0, -0.95, -115, 151, 1.1, 6, '#6a8d76')];
  for (let i = 0; i < 58; i++) out.push(bx(((i * 37) % 97) - 48, -1.035, -8 - ((i * 13) % 85), 1 + (i % 5) * 0.7, 0.025, 0.11, '#83b0be'));
  for (let i = 0; i < 43; i++) {
    const x = -7.7 - i * 0.24,
      y = 0.33 + 1.65 * (0.5 + 0.5 * Math.cos((i * P) / 20));
    out.push(bx(x, -1, -8.2, 0.233, y + 1, 4.3, i % 5 ? '#b18760' : '#987453'));
    if (i % 4 === 0) out.push(cy(x, y, -10.24, 0.045, 0.71, '#a5aaa7'));
  }
  const ship: Part[] = [el(0, 0.1, 0, 4.7, 0.65, 1.03, '#61392e'), bx(0, 0.46, 0, 7.6, 0.21, 1.55, '#b8976f')];
  for (const [x, h] of [
    [-2.4, 4.65],
    [0, 5.5],
    [2.1, 4.3],
  ]) {
    ship.push(cy(x, 0.64, 0, 0.056, h, '#806447'));
    for (let j = 0; j < 7; j++) {
      const height = (h - 0.68) * (1 - j / 7);
      ship.push(bx(x + 0.16 + j * 0.205, 1.0, 0.06, 0.215, height, 0.07, '#eddbb3'));
    }
  }
  out.push(...at(ship, 3, -17, 0.12));
  const ferry: Part[] = [
    el(0, 0.05, 0, 4.8, 0.54, 1.1, '#33584a'),
    bx(0, 0.38, 0, 7.95, 0.87, 1.6, '#f0e7d5'),
    bx(0, 1.29, 0, 7, 0.26, 1.75, '#e8dec2'),
  ];
  for (let i = 0; i < 9; i++) ferry.push(bx(-3.2 + i * 0.8, 0.73, 0.82, 0.53, 0.32, 0.04, '#607d85'));
  out.push(...at(ferry, -15, -28, -0.15));
  return out;
}

// Native quay fixtures observed at Port Credit Harbour Marina.
// https://www.google.com/maps/search/?api=1&query=Port+Credit+Harbour+Marina+Mississauga
export function dockFittings(): Part[] {
  const parts: Part[] = [];
  for (const x of [-4, -2, 0, 2, 4]) {
    parts.push(cy(x, 0.54, 0.69, 0.045, 0.37, '#aea69a'), el(x, 0.32, 0.69, 0.1, 0.27, 0.1, '#263644'));
  }
  for (const x of [-2.1, -1.2, -0.3, 0.6, 1.5]) parts.push(bx(x, 2.2, 0.0, 0.37, 0.26, 0.32, '#326a91'));
  return parts;
}

// The real sunken diamond at Christie Pits has a mesh backstop with spectators on the grassy rim.
// https://www.google.com/maps/search/?api=1&query=Christie+Pits+Park+Toronto
export function backstopMesh(): Part[] {
  const parts: Part[] = [];
  for (let i = -9; i <= 9; i++) parts.push(bx(i * 0.276, 0.07, 0, 0.025, 3.34, 0.026, '#91a5aa'));
  for (let i = 1; i <= 11; i++) parts.push(bx(0, i * 0.292, 0.022, 5.16, 0.025, 0.025, '#9fadb0'));
  return parts;
}

// Short blue accessibility mats connect the Woodbine boardwalk to the sand.
// https://www.google.com/maps/search/?api=1&query=Woodbine+Beach+Toronto
// https://www.toronto.ca/explore-enjoy/parks-recreation/places-spaces/beaches-gardens-attractions/beaches/
export function beachAccess(): Part[] {
  const parts: Part[] = [];
  for (let i = 0; i < 17; i++) parts.push(bx(12, 0.016, 5.9 - i * 0.51, 1.1, 0.022, 0.5, i % 3 ? '#658fa7' : '#719ab2'));
  return parts;
}

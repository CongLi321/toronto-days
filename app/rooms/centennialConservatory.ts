import { Rm, bx, cy, el, sp, benchBack, P, type Part } from '../roomKit';

// https://www.google.com/maps/search/?api=1&query=Centennial+Park+Conservatory+Etobicoke
// https://www.toronto.ca/explore-enjoy/parks-recreation/places-spaces/beaches-gardens-attractions/gardens-and-horticulture/conservatories/centennial-park-conservatory/
// Glazed gables and a narrow path between seasonal flower beds. The tropical and arid wings have different collections.
export function conservatory(): Rm {
  const r = new Rm(18, 14, 5.9);
  r.own = true;
  r.lamp = false;
  r.floor = '#b9b0a0';
  r.wall = '#8eaaa5';
  r.back('greenhouse glass', 0, 2.3, 17.9, 4.55, '#a8ced0', {}, 0.035);
  r.left('greenhouse glass', 0, 2.3, 13.9, 4.55, '#a8ced0', {}, 0.035);
  for (let x = -8; x <= 8; x += 2) r.back('glazing bar', x, 2.3, 0.065, 4.49, '#5e7273', {}, 0.075);
  for (let z = -6; z <= 6; z += 2) r.left('glazing bar', z, 2.3, 0.065, 4.49, '#5e7273', {}, 0.075);
  for (const z of [-5.5, -1.5, 2.5, 5.8]) {
    r.ceil(
      'glasshouse rafters',
      [-1, 1].map((side) => ({ g: 'box', p: [side * 4.4, 5.12, z], s: [8.84, 0.11, 0.11], rz: -side * 0.132, c: '#84908c' })),
    );
  }
  const leaf = '#53865d',
    soil = '#58463d';
  for (const side of [-1, 1]) {
    for (let bed = 0; bed < 3; bed++) {
      const plants: Part[] = [bx(0, 0, 0, 4.5, 0.24, 2.25, '#8d7a64'), bx(0, 0.24, 0, 4.34, 0.1, 2.11, soil)];
      if (side === -1 && bed === 0) {
        for (const x of [-1.15, 0.78]) {
          plants.push(cy(x, 0.34, 0, 0.14, 1.7, '#8a7858'));
          for (let j = 0; j < 7; j++) {
            const angle = (j * 2 * P) / 7;
            plants.push({ ...el(x + 0.49 * Math.cos(angle), 2.0, 0.49 * Math.sin(angle), 0.67, 0.13, 0.19, leaf), ry: -angle, rz: 0.12 });
          }
        }
      } else if (side === 1 && bed === 0) {
        for (let i = 0; i < 7; i++) {
          const x = ((i % 4) - 1.5) * 0.92,
            z = Math.floor(i / 4) * 0.96 - 0.4;
          plants.push(el(x, 0.75, z, 0.18, 0.44, 0.14, '#6b9d79'), { ...el(x + 0.17, 1.02, z, 0.13, 0.24, 0.105, '#759e72'), rz: -0.49 });
        }
      } else {
        const colors = ['#c95c76', '#ead4b1', '#d88b9f', '#ba536a'];
        for (let i = 0; i < 14; i++) {
          const x = ((i % 7) - 3) * 0.56,
            z = Math.floor(i / 7) * 0.82 - 0.41;
          plants.push(el(x, 0.49, z, 0.28, 0.18, 0.26, leaf), sp(x + 0.05, 0.67, z, 0.14, colors[(bed + (i % 3)) % 4]));
        }
      }
      r.put(
        side === -1 && bed === 0 ? 'palm collection' : side === 1 && bed === 0 ? 'cactus collection' : 'seasonal flower bed',
        plants,
        side * (4.2 + 0.4 * Math.sin(bed)),
        bed * 3.1 - 4.4,
      );
    }
  }
  r.put('garden bench', benchBack(2.2, '#e3dfd3'), -4.4, 4.6, P);
  r.put(
    'plant guide',
    [bx(0, 0, 0, 0.17, 0.88, 0.18, '#5b6964'), bx(0, 0.88, 0, 0.85, 0.08, 0.58, '#7f9386'), bx(0, 0.97, 0, 0.66, 0.025, 0.43, '#e0dbc0')],
    1.65,
    4.1,
  );
  r.who(-1.15, -4.0, { staff: true }).who(1.1, 1.4, { staff: true }).who(-1.5, 0.9).who(1.3, -4.8).who(5.5, 3.45).who(1.0, 5.7);
  r.exs(-4.4, 4.6, P).ex(-0.55, 4.0, { walk: [-0.55, -2.2] });
  return r;
}

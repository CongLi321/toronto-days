import { bx, sp, wheel, type Part } from '../roomKit';
import { MOTORCYCLES, type MotorcycleId } from '../motorcycles';

/** Front faces -Z, for both the showroom and the rider camera. */
export function motorcycleBody(id: MotorcycleId): Part[] {
  const paint = MOTORCYCLES[id].paint, scrambler = id === 'scrambler', tourer = id === 'tourer';
  const radius = scrambler ? 0.38 : 0.34, wheelbase = tourer ? 0.84 : 0.74;
  const parts = [
    bx(0, 0.31, 0, 0.32, 0.34, 0.82, '#454b50'), bx(0, 0.68, -0.23, 0.44, 0.23, 0.62, paint),
    bx(0, 0.79, 0.3, 0.36, 0.1, scrambler ? 0.86 : 0.66, '#282625'),
    bx(0, 0.67, 0.77, 0.23, 0.09, 0.48, paint), bx(0, 1.02, -0.54, 0.78, 0.05, 0.06, '#484d50'),
    sp(0, 0.94, -0.81, 0.115, '#fff5cd', { glow: true }), bx(0, 0.72, 1, 0.18, 0.08, 0.04, '#ef4942'),
    bx(0.23, scrambler ? 0.62 : 0.38, 0.54, 0.11, 0.12, 0.78, '#b4bdc0'),
  ];
  for (const z of [-wheelbase, wheelbase]) {
    parts.push(wheel(0, radius, z, radius, scrambler ? 0.24 : 0.17, '#202328'), wheel(0, radius, z, radius * 0.61, scrambler ? 0.25 : 0.18, '#a0a7a5'));
  }
  for (const x of [-0.14, 0.14]) parts.push(bx(x, radius, -0.67, 0.055, 0.7, 0.055, '#aab2b6', { rx: 0.32 }));
  if (tourer) {
    parts.push(bx(0, 0.79, -0.65, 0.52, 0.27, 0.35, paint), bx(0, 1.05, -0.63, 0.43, 0.37, 0.05, '#96bdcc', { rx: 0.23 }));
    for (const x of [-0.29, 0.29]) parts.push(bx(x, 0.48, 0.69, 0.23, 0.34, 0.56, paint));
  } else if (scrambler) {
    parts.push(bx(0, 0.82, -0.86, 0.25, 0.055, 0.56, paint), bx(0, 0.29, 0, 0.36, 0.06, 0.63, '#a0a7a5'));
  } else {
    parts.push(bx(0, 0.84, 0.84, 0.3, 0.04, 0.36, '#8d989b'));
  }
  return parts;
}

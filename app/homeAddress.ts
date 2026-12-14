import registeredHouses from '../server/houseLots.json';
import neighbourhoodLots from '../server/neighbourhoodLots.json';

const numbers = new Map<string, number>();
for (const [index, [x, z]] of [...registeredHouses, ...neighbourhoodLots].entries()) {
  numbers.set(Math.round(x) + ':' + Math.round(z), index);
}

/** A purchased house has the same interior and door number at every map detail level. */
export function houseNumber(x: number, z: number): number {
  const hx = Math.round(x), hz = Math.round(z);
  // Legacy saves can still contain a deed for a house removed from the map.
  return numbers.get(hx + ':' + hz) ?? (10000 + (hx + 3000) * 6000 + hz + 3000);
}

export const MOTORCYCLES = {
  commuter: { name: 'Junction 125', body: 'City commuter', year: 2020, km: 24100, price: 1600, paint: '#cf443a', detail: 'An upright little runabout with a narrow seat and a rear rack.' },
  scrambler: { name: 'Don Valley 400', body: 'Scrambler', year: 2022, km: 14600, price: 4200, paint: '#6f8250', detail: 'Chunky tyres, high-mounted exhaust and a flat saddle in olive green.' },
  tourer: { name: 'Lakeshore 650', body: 'Sport tourer', year: 2023, km: 18750, price: 6400, paint: '#275c8e', detail: 'A lake-blue touring bike with a tall windscreen and matching panniers.' },
} as const;
export type MotorcycleId = keyof typeof MOTORCYCLES;
export const MOTORCYCLE_IDS = Object.keys(MOTORCYCLES) as MotorcycleId[];
export function isMotorcycle(id: unknown): id is MotorcycleId {
  return typeof id === 'string' && Object.hasOwn(MOTORCYCLES, id);
}
export function ownedMotorcycle(id: unknown): MotorcycleId {
  return isMotorcycle(id) ? id : 'commuter';
}
export function motorcycleCredit(current: MotorcycleId | null): number {
  return current ? Math.round(MOTORCYCLES[current].price * 0.6) : 0;
}

// The eight models on the Auto Mall floor (2026-11-28): body style, paint colour and the spec sheet the inspection card shows.
// Pure data, no imports: the showroom plan (rooms/autoMall.ts) draws each body from here, and carShop.ts does the money maths.
// The ids are the CARS ids in data.ts. mini / suv / audi / bmw / lux are in old saves and never change; ev, minivan and pickup were added with the big showroom.
// Every car in this game is electric, so "fuel use" is kWh per 100 km and range is on a full charge.

export type Body = 'compact' | 'hatch' | 'minivan' | 'suv' | 'pickup' | 'sedan' | 'coupe' | 'executive';

export interface CarModel {
  /** what the body looks like on the floor and how the card names it */ body: Body; bodyName: string;
  /** paint colour: the showroom car, the car parked at home (showOff.ts CAR_COLOR follows this). The five old ids keep the colours RideScene.tsx paints them on a drive */ color: string;
  seats: number; /** km on a full charge */ rangeKm: number; /** kWh per 100 km */ kwh: number;
  /** seconds from 0 to 100 km/h */ zeroTo100: number; /** litres of cargo space (the pickup's open bed counts) */ cargoL: number;
  /** crash-test stars, out of 5 */ safety: number;
}

export const CAR_MODELS: Record<string, CarModel> = {
  mini: { body: 'compact', bodyName: 'Compact hatchback', color: '#f2f2f2', seats: 4, rangeKm: 320, kwh: 15.5, zeroTo100: 9.8, cargoL: 260, safety: 4 },
  ev: { body: 'hatch', bodyName: 'Electric hatchback', color: '#4fa3e0', seats: 5, rangeKm: 480, kwh: 14.5, zeroTo100: 6.9, cargoL: 400, safety: 5 },
  minivan: { body: 'minivan', bodyName: 'Minivan', color: '#8fa3b0', seats: 8, rangeKm: 450, kwh: 19.5, zeroTo100: 8.4, cargoL: 1000, safety: 5 },
  suv: { body: 'suv', bodyName: 'SUV', color: '#2f6f4f', seats: 5, rangeKm: 430, kwh: 18.5, zeroTo100: 7.2, cargoL: 750, safety: 5 },
  pickup: { body: 'pickup', bodyName: 'Pickup truck', color: '#c8641e', seats: 5, rangeKm: 510, kwh: 24.0, zeroTo100: 6.1, cargoL: 1600, safety: 4 },
  audi: { body: 'sedan', bodyName: 'Sedan', color: '#5a6068', seats: 5, rangeKm: 600, kwh: 15.5, zeroTo100: 5.2, cargoL: 480, safety: 5 },
  bmw: { body: 'coupe', bodyName: 'Sports coupe', color: '#1f3a5f', seats: 4, rangeKm: 520, kwh: 17.0, zeroTo100: 3.9, cargoL: 300, safety: 5 },
  lux: { body: 'executive', bodyName: 'Executive sedan', color: '#1b1b22', seats: 5, rangeKm: 650, kwh: 17.5, zeroTo100: 3.4, cargoL: 520, safety: 5 },
};
Object.setPrototypeOf(CAR_MODELS, null);

/** The hero car: the one on the rotating turntable under the spotlights (the priciest model) */
export const HERO_CAR = 'lux';
/** The seven on plinths, in the order the showroom plan places them (back row left to right, then the front row) */
export const PLINTH_CARS: readonly string[] = ['mini', 'ev', 'minivan', 'suv', 'pickup', 'audi', 'bmw'];

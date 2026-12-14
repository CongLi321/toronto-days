import { PI, type Bld, type Layout } from './kit';
import { CHAINS, chainSign } from '../brands';

// ── Pacific Mall: Steeles Ave E at Kennedy Rd, Markham ──
// The north side is one long, low mall building: five wings of tiny booths (their street-level front is a row of open booths, drawn by
// HqbStreet.tsx) and the glass atrium entrance in the middle with the red PACIFIC MALL sign. Across the front drive: a strip plaza of
// restaurants (congee, a Hong Kong diner, bubble tea, dim sum, herbs, a bakery) with the parking lot between its two halves.
// Highway 407 runs behind the mall. No streetcar, no GO train: people come by car, by bus, or on the GO train to Milliken.
//
// The order of `blds` matters: rooms and room props are keyed by building index (roomBespoke.ts: s.hqb.3, s.hqb.4, s.hqb.8, s.hqb.10),
// so the first eleven keep the slots they have always had and new buildings are added after them.
const MALL = '#ece6d6';
/** How far the mall front stands back from the sidewalk: the booths sit in this strip, clear of the bins and hydrants on the sidewalk */
export const MALL_SETBACK = 1;
export function hqb(): Layout {
  const H = 9, C = chainSign;
  /* a mall wing from x0 to x1 on the north side */
  const wing = (x0: number, x1: number, sign: string, c: string, place?: string): Bld => ({ x: (x0 + x1) / 2, z: -(H + MALL_SETBACK) - 8, w: x1 - x0, d: 16, h: 11, tex: 'plain', color: MALL, face: 1, sign, signColor: c, ...(place ? { place } : {}) });
  /* a strip-plaza unit from x0 to x1 on the south side */
  const unit = (x0: number, x1: number, h: number, color: string, sign: string, c: string, place?: string): Bld => ({ x: (x0 + x1) / 2, z: H + 5, w: x1 - x0, d: 10, h, tex: 'plain', color, face: -1, sign, signColor: c, ...(place ? { place } : {}) });
  const blds: Bld[] = [
    /* 0 */ unit(-66, -54, 6, '#f3ede2', C('myj'), CHAINS.myj.color, 'store'),
    /* 1 */ unit(-29, -18, 6, '#fde7ef', 'Bubble Tea · Fruit Tea', '#d81b60', 'tea'),
    /* 2: the glass atrium, the mall's main entrance */ { x: 0, z: -(H + MALL_SETBACK) - 9, w: 18, d: 18, h: 17, tex: 'glass', face: 1, sign: 'Pacific Mall', signColor: '#c8102e', place: 'market' },
    /* 3 */ wing(9, 28, 'PC & Gaming', '#1565c0'),
    /* 4 */ wing(28, 47, 'Toys & Gifts', '#ef6c00'),
    /* 5 */ unit(57, 66, 6, '#e3f2e9', 'Milliken GO Station', '#12a05c', 'metro'),
    /* 6 */ wing(-66, -38, 'Used Phones', '#6a1b9a', 'phones'),
    /* 7 */ unit(-54, -41, 7, '#fff1e0', 'Congee & Noodle House', '#c62828', 'eat'),
    /* 8 */ wing(-38, -9, 'Phone Cases', '#00838f'),
    /* 9 */ unit(47, 57, 7, '#e8eef2', 'Maker Space · Repair Workshop', '#2e7d32', 'maker'),
    /* 10 */ wing(47, 66, 'RC & Drones', '#2e7d32'),
    /* 11 */ unit(-41, -29, 6, '#f6ecd0', 'Hong Kong Diner · Baked Rice', '#b26a00'),
    /* 12 */ unit(18, 27, 6, '#f1eadb', 'Ginseng · Herbs · Dried Goods', '#33691e'),
    /* 13 */ unit(27, 36, 6, '#fbe9d7', 'Chinese Bakery · Egg Tarts', '#ef6c00'),
    /* 14 */ unit(36, 47, 7, '#f7e3e0', 'Dim Sum · Seafood Restaurant', '#b71c1c'),
    /* 15, 16: the office blocks at Kennedy Rd and at Redlea Ave that close the two ends */
    { x: -75, z: 0, w: 10, d: 44, h: 36, tex: 'glass', face: 0 }, { x: 75, z: 0, w: 10, d: 44, h: 36, tex: 'glass', face: 0 },
    /* behind the parking lot: a supermarket box and two condo towers */
    { x: 0, z: 58, w: 56, d: 16, h: 9, tex: 'plain', color: '#d5d9dc', face: 0, sign: 'Supermarket' },
    { x: -50, z: 46, w: 14, d: 14, h: 58, tex: 'glass', face: 0 }, { x: 52, z: 48, w: 14, d: 14, h: 66, tex: 'glass', face: 0 },
  ];
  /* people stand at the curb (|z| ≤ 6.8) or by the plaza windows (z ≥ 8.25): the strip between is where the two shoppers walk (hqbLook.ts pullers) */
  const people: [number, number, number][] = [
    [-58, -6.7, PI], [-34, -6.75, PI * 0.9], [-8.5, -6.7, PI], [-6.9, -6.6, -PI / 2], [9, -6.7, PI * 1.1], [15, -6.75, PI], [49, -6.7, PI], [-3, -8.3, 0.4], [3.4, -8.3, -0.5],
    [-61, 8.35, PI], [-47, 8.4, 0], [-34, 8.35, PI * 0.8], [-25, 8.4, 0.3], [23, 8.35, 0], [40, 8.4, PI], [50.5, 6.7, PI / 2], [12, 6.7, -PI / 2],
  ];
  return {
    half: H, len: 140, paving: '#5f5e66', blds, bounds: [-66, 66, -8.4, 8.4], start: [-62, 7.4], yaw: PI / 2, board: [-14, 8.5],
    lamps: [[-50, -6.7, 0], [-24, 6.7, PI], [4, -6.7, 0], [30, 6.7, PI], [56, -6.7, 0]],
    people, stalls: [],
    trees: [[-36, 6.7, 0.6], [19, 6.7, 0.6], [44, 6.7, 0.6]],
    scooters: [],
    led: 'Pacific Mall · Steeles Ave E at Kennedy Rd', road: true, street: 'Steeles Ave E', cross: ['Kennedy Rd', 'Redlea Ave'], highway: { num: '407', to: 'Kennedy Rd' }, open: true,
    bays: [3, 4, 6, 8, 10], noBikes: true, lot: [-17, 17, 10, 46],
  };
}

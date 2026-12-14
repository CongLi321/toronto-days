// What a house costs depends on where it stands. One pure module for every place that shows or charges a house price:
// the house card on the city map (HouseCard.tsx), the map labels (MapHomes.tsx, through plots.plotPrice), store.buyPlot.
//
//   price = HOUSE_BASE (every house on the map is the same type: a detached house with a yard)
//           × the neighbourhood's multiplier (ZONES, following the real Toronto pattern)
//           × small extras: by the lake, on a park or ravine edge, near the GO train or a GO station; a discount right beside an expressway
//
// Positions: the map hands out "after spread" coordinates (spread.ts); the tables below are written "before spread" like geo.ts.
// Functions ending in `At` take after-spread positions (what the map and the save use); the rest take before-spread ones.
import { AVE_Z, OUTER_Z, RAIL_Z, RING_Z, HOUSING_SHORE_LINE, STREETS, distToPath, inPark, inValley } from './geo';
import { HOMES } from './data';
import { MAP_K } from './spread';

/** The multiplier never leaves this range. */
export const MULT_MIN = 0.58, MULT_MAX = 2.2;
/** A detached house with a yard at an average address (multiplier 1.00). Set so the average over the map's house lots stays where it was (see housePrice.test.ts). */
export const HOUSE_BASE = 138000;

export interface Zone { name: string; x: number; z: number; rx: number; rz: number; mult: number }
const Z = (name: string, x: number, z: number, rx: number, rz: number, mult: number): Zone => ({ name, x, z, rx, rz, mult });
/**
 * Named neighbourhoods: centre and half-size (before spread; x east, z south; Yonge St is x = -40, Bloor St z = 0, the 401 z = -120, the lake shore z ≈ 180) and the price level.
 * Most expensive: the core and the wealthy pockets. High: midtown, North York Centre, the east- and west-end villages, Markham.
 * Middle: Etobicoke, East York, Mississauga, Vaughan, Pickering. Lower: Rexdale, Jane & Finch, inner Scarborough. Lowest: far out.
 */
export const ZONES: readonly Zone[] = [
  // the core and the wealthy pockets
  Z('Rosedale', 45, -18, 48, 24, 2.2), Z('Yorkville', -58, 10, 34, 22, 2.15), Z('The Bridle Path', 95, -98, 48, 26, 2.2), Z('Forest Hill', -135, -48, 52, 24, 2.0),
  Z('Financial District', -40, 108, 56, 30, 2.0), Z('Lawrence Park', -30, -88, 44, 22, 1.9), Z('Harbourfront', -85, 162, 110, 20, 1.85),
  Z('The Annex', -132, 12, 44, 24, 1.75), Z('The Beaches', 400, 132, 72, 36, 1.75), Z('Oakville', -796, 170, 95, 95, 1.7), Z('Leaside', 140, -46, 44, 22, 1.7),
  // high
  Z('Midtown', -40, -56, 46, 18, 1.6), Z('Liberty Village', -192, 100, 46, 24, 1.6), Z('Chinatown', -126, 62, 36, 22, 1.55), Z('High Park', -292, 32, 54, 44, 1.55),
  Z('Cabbagetown', 72, 42, 40, 30, 1.5), Z('Leslieville', 272, 74, 60, 38, 1.5), Z('North York Centre', -40, -190, 60, 46, 1.45), Z('Bayview Village', 150, -190, 54, 44, 1.35),
  Z('Markham', 400, -440, 160, 70, 1.35), Z('Mimico', -385, 142, 70, 30, 1.3), Z('Port Credit', -585, 150, 62, 32, 1.3), Z('Parkdale', -262, 96, 34, 24, 1.25), Z('Don Mills', 252, -92, 54, 34, 1.25),
  // middle
  Z('Thornhill', -40, -362, 82, 40, 1.2), Z('East York', 262, -16, 70, 30, 1.15), Z('Richmond Hill', -40, -475, 100, 78, 1.15), Z('Etobicoke', -400, 20, 70, 60, 1.1), Z('Scarborough Bluffs', 485, 112, 80, 30, 1.1),
  Z('Mississauga', -560, -20, 110, 135, 1.0), Z('Vaughan', -290, -480, 180, 90, 1.0), Z('Agincourt', 400, -192, 70, 50, 0.92), Z('Pickering', 790, 80, 60, 90, 0.9),
  // lower
  Z('Weston', -300, -80, 50, 40, 0.85), Z('Port Union', 645, 62, 60, 60, 0.85), Z('Ajax', 885, 80, 50, 90, 0.85), Z('Downsview', -250, -152, 50, 34, 0.8), Z('Scarborough Centre', 440, -100, 72, 40, 0.8),
  Z('Scarborough Village', 480, 42, 70, 38, 0.8), Z('Brampton', -560, -330, 120, 90, 0.8), Z('Whitby', 975, 70, 48, 90, 0.78), Z('Rexdale', -425, -205, 80, 70, 0.75), Z('Malvern', 562, -222, 60, 50, 0.72), Z('Jane & Finch', -302, -245, 50, 40, 0.68),
  // lowest: the outer towns and the country north of the 407
  Z('Aurora', -40, -640, 120, 70, 0.72), Z('Milton', -800, -220, 120, 150, 0.7), Z('King City', -330, -690, 150, 90, 0.66), Z('Stouffville', 380, -640, 160, 80, 0.64),
  Z('Oshawa', 1094, 28, 125, 125, 0.62), Z('Newmarket', -40, -810, 140, 80, 0.62), Z('Brooklin', 1010, -170, 110, 70, 0.6), Z('Caledon', -650, -640, 170, 150, 0.6), Z('Halton Hills', -820, -520, 120, 130, 0.58),
  Z('Uxbridge', 520, -860, 220, 120, 0.58), Z('Port Perry', 960, -520, 200, 250, 0.58), Z('East Gwillimbury', -40, -990, 220, 90, 0.58), Z('Georgina', -500, -960, 240, 120, 0.58),
];
const ZONE_BY_NAME: Record<string, Zone> = Object.fromEntries(ZONES.map((z) => [z.name, z]));
/** Centre of the city for the fall-off outside every named zone (King & Bay, before spread). */
const CORE: [number, number] = [-40, 100];
/** Price level with no named neighbourhood: falls with distance from the core, from 1.5 down to the floor. */
const falloff = (u: number, v: number): number => Math.max(MULT_MIN, 1.5 - (0.95 * Math.hypot(u - CORE[0], v - CORE[1])) / 700);
const nd = (z: Zone, u: number, v: number): number => Math.hypot((u - z.x) / z.rx, (v - z.z) / z.rz);

/** GO Train lines as straight runs (before spread): Lakeshore West under Yonge and University, Lakeshore East under Bloor–Danforth, Stouffville line under Sheppard. */
const GO_LINES: [string, [number, number], [number, number]][] = [
  ['Lakeshore West', [-40, -250], [-40, 112]], ['Lakeshore West', [-80.5, -40], [-80.5, 112]], ['Lakeshore East', [-400, AVE_Z], [340, AVE_Z]], ['Stouffville line', [-40, -178.5], [150, -178.5]],
];
/** GO stations along the lakeshore line (before spread; approximate, placed on the rail corridor). */
const GO_STOPS: [number, number][] = [[-796, 150], [-585, 128], [-390, 120], [-200, RAIL_Z], [-40, 120], [300, 62], [420, 60], [540, 80], [700, 120], [790, 62], [885, 52], [975, 60], [1080, 70]];
/** Expressways that cost a house beside them its quiet: [name, path, width]. The straight 401, 427 and 407 are not in geo.STREETS, so they are listed here. */
const HIGHWAYS: [string, [number, number][], number][] = [
  ['Hwy 401', [[-476, RING_Z], [534, RING_Z]], 22], ['Hwy 427', [[-420, -190], [-420, 112]], 20], ['Hwy 407', [[-900, OUTER_Z], [900, OUTER_Z]], 10],
  ...STREETS.filter((s) => s.kind === 'hwy').map((s): [string, [number, number][], number] => [s.name.replace('Highway ', 'Hwy ').replace('Don Valley Pkwy', 'the DVP').replace('Gardiner Expy', 'the Gardiner').replace('QEW', 'the QEW'), s.path, s.w]),
];
/** How close counts (before-spread units; a house lot is about 18 wide). */
const LAKE_STEPS = 30, LAKE_NEAR = 75, GREEN_PAD = 16, TRANSIT_NEAR = 46, GO_NEAR = 42, HWY_NEAR = 28;

export interface Extra { why: string; pct: number }
export interface HouseQuote {
  /** neighbourhood name */ hood: string; /** the neighbourhood's price level before extras */ zone: number;
  /** by the lake, park edge, transit, highway: each with its percentage */ extras: Extra[];
  /** final multiplier, within MULT_MIN … MULT_MAX */ mult: number; /** price in dollars, rounded to the thousand */ price: number;
  /** "The Beaches · steps from the lake · +92%" */ line: string;
}
const clamp = (n: number): number => Math.max(MULT_MIN, Math.min(MULT_MAX, n));
const signed = (pct: number): string => `${pct < 0 ? '−' : '+'}${Math.abs(pct)}%`;

/** Which named neighbourhood this is (before-spread position): the zone whose centre is nearest, measured in zone sizes. */
export function zoneOf(u: number, v: number): Zone { let best = ZONES[0], bd = Infinity; for (const z of ZONES) { const d = nd(z, u, v); if (d < bd) { bd = d; best = z; } } return best; }
/** The neighbourhood's price level (before-spread position): the zone's own level inside it, easing into the distance fall-off within one more zone size outside it. */
export function zoneMult(u: number, v: number): number {
  const z = zoneOf(u, v), t = Math.max(0, Math.min(1, nd(z, u, v) - 1));
  return clamp(z.mult * (1 - t) + falloff(u, v) * t);
}
/** Small bonuses and discounts for this exact spot (before-spread position). */
export function extrasOf(u: number, v: number): Extra[] {
  const out: Extra[] = [], lake = distToPath(u, v, HOUSING_SHORE_LINE);
  if (lake < LAKE_STEPS) out.push({ why: 'steps from the lake', pct: 12 }); else if (lake < LAKE_NEAR) out.push({ why: 'near the lake', pct: 6 });
  if (inPark(u, v, GREEN_PAD)) out.push({ why: 'on the edge of a park', pct: 5 }); else if (inValley(u, v, GREEN_PAD)) out.push({ why: 'backs onto a ravine', pct: 5 });
  const line = GO_LINES.find(([, a, b]) => distToPath(u, v, [a, b]) < TRANSIT_NEAR);
  if (line) out.push({ why: `near the GO train (${line[0]})`, pct: 5 }); else if (GO_STOPS.some(([x, z]) => Math.hypot(u - x, v - z) < GO_NEAR)) out.push({ why: 'near the GO station', pct: 4 });
  const hwy = HIGHWAYS.find(([, path, w]) => distToPath(u, v, path) - w / 2 < HWY_NEAR);
  if (hwy) out.push({ why: `next to ${hwy[0]}`, pct: -10 });
  return out;
}
/** Everything about a spot (before-spread position). */
export function quoteOf(u: number, v: number): HouseQuote {
  if (!Number.isFinite(u) || !Number.isFinite(v)) return { hood: '', zone: 0, extras: [], mult: 0, price: NaN, line: '' };
  const hood = zoneOf(u, v).name, zone = zoneMult(u, v), extras = extrasOf(u, v);
  const mult = clamp(zone * (1 + extras.reduce((a, e) => a + e.pct, 0) / 100)), price = Math.round((HOUSE_BASE * mult) / 1000) * 1000;
  /* the reason on the card: the extra that moves the price most; with none, how the neighbourhood itself compares */
  const top = [...extras].sort((a, b) => Math.abs(b.pct) - Math.abs(a.pct))[0], pct = Math.round((mult - 1) * 100);
  const line = `${hood} · ${top ? `${top.why} (${signed(top.pct)})` : pct >= 40 ? 'sought-after address' : pct <= -20 ? 'budget-friendly area' : 'typical for the city'} · ${pct === 0 ? 'base price' : `${signed(pct)} vs. the base price`}`;
  return { hood, zone, extras, mult, price, line };
}

// ── After-spread positions: what the map, the house card and the save use ──
/** Everything about the house at this map position. */
export const houseQuote = (x: number, z: number): HouseQuote => quoteOf(x / MAP_K, z / MAP_K);
/** Price of the house at this map position, in dollars (rounded to the thousand). */
export const housePrice = (x: number, z: number): number => houseQuote(x, z).price;
/** Neighbourhood name of this map position: "The Beaches". */
export const hoodAt = (x: number, z: number): string => houseQuote(x, z).hood;
/** Cheapest and dearest a house can be. */
export const HOUSE_MIN = Math.round((HOUSE_BASE * MULT_MIN) / 1000) * 1000, HOUSE_MAX = Math.round((HOUSE_BASE * MULT_MAX) / 1000) * 1000;
/** What a house bought earlier would sell for today under this model. `key` is plots.plotKey ("p:x:z"); null when the key carries no position. */
export function marketValue(key: string): number | null {
  const m = /^p:(-?\d+):(-?\d+)$/.exec(key); if (!m) return null;
  const p = housePrice(+m[1], +m[2]); return Number.isFinite(p) ? p : null;
}

// ── Text ──
/** "$1,250,000" */
export const fmtPrice = (n: number): string => '$' + Math.round(Number.isFinite(n) ? n : 0).toLocaleString('en-US');
/** "$800/wk": rents in the game are weekly. */
export const fmtRent = (n: number): string => `${fmtPrice(n)}/wk`;

// ── The rentable homes (data.ts HOMES) ──
/** Which neighbourhood each rentable home is in. */
export const HOME_HOOD: Record<string, string> = { bunk: 'Jane & Finch', qinghu: 'North York Centre', baishizhou: 'Parkdale', shangsha: 'Chinatown', keji: 'Liberty Village', bay: 'Harbourfront', gongzu: 'Cabbagetown' };
/** The price level of a rentable home's neighbourhood (1 when unknown). */
export const homeAreaMult = (id: string): number => ZONE_BY_NAME[HOME_HOOD[id]]?.mult ?? 1;
/** One line for a rental listing: "Parkdale · $800/wk". Empty for an unknown home. */
export const rentLine = (id: string): string => (Object.prototype.hasOwnProperty.call(HOMES, id) ? `${HOME_HOOD[id] || HOMES[id].area} · ${fmtRent(HOMES[id].rent)}` : '');

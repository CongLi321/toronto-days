// Shared coordinates of the city map (the map itself, props and traffic all use this one file).
// Everything here is "before spread" (see spread.ts): x grows to the east, z grows to the south.
//
// The skeleton is Toronto's:
//   · Lake Ontario is the whole south edge; land carries on to the west, north and east.
//   · The shore has Toronto's shape: Humber Bay in the west, the Inner Harbour in front of downtown closed off by the Toronto Islands,
//     the Port Lands and the Leslie Street Spit east of the harbour, Ashbridges Bay and the Beaches, then the Bluffs and the Rouge.
//   · The Gardiner Expressway and the rail corridor run along the waterfront (elevated).
//   · Bloor St is the main east–west street (Lakeshore East runs under it); downtown sits between Bloor and the Gardiner.
//   · Highway 401 crosses the top of the city; Highway 407 is the outer road further north.
//   · North–south: Highway 427, Allen Rd / Dufferin St, Yonge St, Bayview Ave, Kennedy Rd. The Don Valley Parkway follows the Don (DVP_PATH).
//   · The Don winds down its ravine east of downtown (its east and west branches meet at the forks); the Humber winds into Humber Bay in the west end.
// The scale is not uniform: downtown (within about 4 km of Yonge) is drawn larger than the suburbs, otherwise the core would be a dot.

export type Pt = [number, number];

/** Bloor St (east–west, 26 wide) */
export const AVE_Z = 0;
/** Highway 401 (east–west, 22 wide) */
export const RING_Z = -120;
/** Highway 407: the outer road north of the city (10 wide) */
export const OUTER_Z = -408;
/** North–south roads (20 wide, z from -190 to 196): Highway 427, Allen Rd, Yonge St, Bayview Ave, Kennedy Rd */
export const ROADS_X = [-420, -230, -40, 150, 330];
export const ROAD_NAMES = ['Highway 427', 'Allen Rd', 'Yonge St', 'Bayview Ave', 'Kennedy Rd'];
/** The Gardiner Expressway / rail corridor (elevated) */
export const RAIL_Z = 112;
/** The nominal downtown shore line: the Inner Harbour's north shore is a little north of this, the piers and the Port Lands reach south of it */
export const SHORE_Z = 180;

// ── Small geometry helpers (pure arithmetic) ──
/** Corner cutting (Chaikin): every pass replaces each corner by two points a quarter of the way along its edges. Never overshoots. A point written twice keeps its corner sharp */
function chaikin(pts: Pt[], closed: boolean, passes: number): Pt[] {
  let p = pts;
  for (let n = 0; n < passes; n++) {
    const out: Pt[] = [], m = p.length;
    if (!closed) out.push(p[0]);
    for (let i = 0; i < (closed ? m : m - 1); i++) {
      const a = p[i], b = p[(i + 1) % m];
      out.push([a[0] * 0.75 + b[0] * 0.25, a[1] * 0.75 + b[1] * 0.25], [a[0] * 0.25 + b[0] * 0.75, a[1] * 0.25 + b[1] * 0.75]);
    }
    if (!closed) out.push(p[m - 1]);
    p = out;
  }
  return p;
}
/** Distance from (x, z) to a polyline */
export function distToPath(x: number, z: number, path: Pt[]): number {
  let best = Infinity;
  for (let i = 1; i < path.length; i++) {
    const [ax, az] = path[i - 1], [bx, bz] = path[i], dx = bx - ax, dz = bz - az, L = dx * dx + dz * dz;
    const t = L ? Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / L)) : 0, d = Math.hypot(x - ax - t * dx, z - az - t * dz);
    if (d < best) best = d;
  }
  return best;
}
const boxOf = (path: Pt[]) => { let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity; for (const [x, z] of path) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z); } return { x0, x1, z0, z1 }; };
const inPoly = (x: number, z: number, poly: Pt[]) => { let inside = false; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const [xi, zi] = poly[i], [xj, zj] = poly[j]; if ((zi > z) !== (zj > z) && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) inside = !inside; } return inside; };

// ── Rivers ──
/** A river or channel: its centre line (north to south, already smoothed), how wide the water is, how wide the green valley around it is */
export interface Waterway { name: string; path: Pt[]; w: number; valley: number; box: { x0: number; x1: number; z0: number; z1: number } }
const waterway = (name: string, w: number, valley: number, raw: Pt[]): Waterway => { const path = chaikin(raw, false, 2); return { name, path, w, valley, box: boxOf(path) }; };

/** The lower Don: from the forks down the ravine, under the Bloor Viaduct, straightened through the Don Narrows, then west along the Keating Channel into the harbour */
const DON_MAIN = waterway('Don River', 13, 40, [[196, -54], [207, -38], [192, -22], [201, -8], [190, 8], [195, 30], [188, 56], [190, 84], [197, 102], [203, 118], [198, 132], [186, 148], [166, 160], [148, 167], [130, 178]]);
/** East Don: down from Steeles, under the 401, to the forks */
const DON_EAST = waterway('East Don', 8, 30, [[186, -340], [178, -292], [190, -250], [180, -210], [192, -170], [200, -128], [208, -104], [205, -80], [200, -66], [196, -54]]);
/** West Don: from the north-west, under the 401 and Yonge at Hoggs Hollow, through Sunnybrook to the forks */
const DON_WEST = waterway('West Don', 8, 28, [[-100, -172], [-84, -142], [-62, -114], [-22, -93], [4, -80], [30, -52], [70, -50], [112, -53], [150, -50], [174, -55], [196, -54]]);
/** The Humber: from Woodbridge, under the 401, past the Old Mill at Bloor, to Humber Bay */
const HUMBER_MAIN = waterway('Humber River', 12, 36, [[-424, -452], [-398, -384], [-372, -332], [-386, -282], [-356, -240], [-368, -192], [-342, -152], [-330, -118], [-347, -80], [-328, -44], [-341, -14], [-330, 10], [-345, 40], [-332, 72], [-343, 104], [-336, 128], [-340, 150], [-338, 180]]);
/** The Rouge: the eastern edge of the city, down to Rouge Beach */
const ROUGE = waterway('Rouge River', 9, 34, [[692, -310], [668, -252], [692, -200], [702, -150], [718, -92], [700, -40], [714, 10], [704, 56], [730, 100], [745, 134], [762, 160], [776, 190]]);
/** The Ship Channel: the long slot cut into the Port Lands (no valley) */
const SHIP_CHANNEL = waterway('Ship Channel', 12, 0, [[128, 212], [296, 212]]);
/** Every piece of water that lies on the land: rivers first, then the channel */
/** Sixteen Mile Creek: down its ravine to Oakville Harbour */
const SIXTEEN_MILE = waterway('Sixteen Mile Creek', 7, 16, [[-838, 50], [-847, 100], [-841, 146], [-852, 180], [-850, 216]]);
/** Oshawa Creek: past downtown Oshawa to the harbour */
const OSHAWA_CREEK = waterway('Oshawa Creek', 6, 16, [[1040, -80], [1048, -14], [1038, 48], [1050, 108], [1046, 170]]);
export const WATERWAYS: Waterway[] = [DON_MAIN, DON_EAST, DON_WEST, HUMBER_MAIN, ROUGE, SIXTEEN_MILE, OSHAWA_CREEK, SHIP_CHANNEL];

const lowerBanks = (w: Waterway) => { const xs = w.path.filter(([, z]) => z > AVE_Z - 20 && z < RAIL_Z + 8).map(([x]) => x); return { x0: Math.floor(Math.min(...xs) - w.w / 2), x1: Math.ceil(Math.max(...xs) + w.w / 2) }; };
/** The two big rivers. x0 / x1: the west-most and east-most bank between Bloor and the Gardiner (where the bridges, lamps and street trees meet them);
 *  z0: how far north the river is drawn; path / w / valley: the winding centre line, the width of the water and of the wooded valley */
export const DON = { ...lowerBanks(DON_MAIN), z0: DON_EAST.box.z0, path: DON_MAIN.path, w: DON_MAIN.w, valley: DON_MAIN.valley };
export const HUMBER = { ...lowerBanks(HUMBER_MAIN), z0: HUMBER_MAIN.box.z0, path: HUMBER_MAIN.path, w: HUMBER_MAIN.w, valley: HUMBER_MAIN.valley };
export const RIVERS = [DON, HUMBER];
/** Is this x inside (or within pad of) the lower course of a river? (ignores z: the things along Bloor St and the Gardiner — bridges, lamps, trees — only care about x) */
export const inRiver = (x: number, pad = 0) => RIVERS.some((r) => x > r.x0 - pad && x < r.x1 + pad);
/** Is (x, z) in the water of a river or channel, or within pad of it? Follows the winding course */
export const inRiverAt = (x: number, z: number, pad = 0) => WATERWAYS.some((w) => { const r = w.w / 2 + pad; return x > w.box.x0 - r && x < w.box.x1 + r && z > w.box.z0 - r && z < w.box.z1 + r && distToPath(x, z, w.path) < r; });
/** Is (x, z) in the wooded valley of a river (the ravine), or within pad of it? */
export const inValley = (x: number, z: number, pad = 0) => WATERWAYS.some((w) => { if (!w.valley) return false; const r = w.valley / 2 + pad; return x > w.box.x0 - r && x < w.box.x1 + r && z > w.box.z0 - r && z < w.box.z1 + r && distToPath(x, z, w.path) < r; });

// ── The shoreline ──
/** The shoreline: a ring of control points (drawn with its corners cut round, see COAST_LINE; a point written twice keeps its corner sharp).
 *  Toronto only has water to the south, so this ring is one big piece of land: its west, north and east sides run far outside
 *  where the camera can go (±3000), and only the south side is a real shore. Listed from the south-west corner clockwise, so the shore comes last, east to west. */
const TORONTO_COAST: Pt[] = [[-3000, 1250], [-3000, 400], [-3000, -1200], [-3000, -2400], [-2600, -3000], [-1200, -3000], [0, -3000], [1200, -3000], [2600, -3000], [3000, -2400], [3000, -1200], [3000, -400], [3000, -60],
  /* Durham shore: runs north-east */
  [2600, -20], [2200, 26], [1800, 70], [1500, 104], [1300, 130], [1150, 150], [1050, 162], [960, 172],
  /* Frenchman's Bay, Rouge Beach */
  [935, 178], [870, 180], [845, 186], [755, 186],
  /* Guild Park, the Scarborough Bluffs, Bluffer's Park at their foot */
  [735, 178], [700, 172], [668, 172], [655, 177], [600, 183], [566, 184], [560, 189], [520, 189], [508, 179],
  /* the Beaches: R.C. Harris, Woodbine Beach, Ashbridges Bay Park */
  [480, 175], [462, 181], [455, 185], [352, 187], [347, 198], [345, 214], [324, 216], [318, 204], [312, 196], [305, 198],
  /* the Leslie Street Spit: out along its lake side to the lighthouse, back along the harbour side with its two bays */
  [304, 212], [292, 238], [274, 264], [254, 290], [232, 316], [216, 329], [200, 324], [200, 309], [220, 295], [230, 277], [246, 272], [251, 254], [262, 240], [268, 233],
  /* Cherry Beach and the west face of the Port Lands (the Eastern Gap is between here and Ward's Island) */
  [232, 238], [190, 239], [164, 235], [148, 228], [135, 214], [133, 198], [133, 184], [133, 184],
  /* the Inner Harbour: the mouth of the Keating Channel, the downtown quays, the pier at the foot of Yonge St */
  [128, 172], [110, 176], [-18, 177], [-22, 178], [-22, 178], [-23, 201], [-23, 201], [-57, 201], [-57, 201], [-58, 178], [-58, 178], [-62, 177], [-142, 177],
  /* Bathurst Quay (the Western Gap), Coronation Park, Ontario Place */
  [-158, 185], [-172, 198], [-186, 207], [-246, 209], [-258, 197],
  /* Sunnyside and the curve of Humber Bay, the mouth of the Humber */
  [-268, 187], [-300, 177], [-322, 171], [-331, 168], [-346, 168], [-354, 176],
  /* Humber Bay Park (the two landfill arms), the Etobicoke shore, Lakeview, Port Credit */
  [-353, 192], [-355, 207], [-372, 215], [-404, 212], [-412, 206], [-438, 206], [-452, 197], [-482, 189], [-540, 185], [-620, 187], [-700, 191],
  [-800, 199], [-860, 205], [-950, 218]];
export const COAST: Pt[] = [...TORONTO_COAST, [-1010, 242], [-1020, 285], [-982, 318],
  /* The far shore of the compressed regional map: Burlington around the west end, then east along the Niagara Peninsula. */
  [-900, 350], [-690, 392], [-390, 420], [-120, 462], [92, 468], [270, 475], [520, 484],
  [920, 548], [1550, 650], [2500, 730], [3000, 820], [3150, 1500], [-2800, 1500]];
/** The shoreline as it is drawn: COAST with its corners cut round (a closed ring of a few hundred points) */
export const COAST_LINE: Pt[] = chaikin(COAST, true, 3);
/** Is (x, z) on the mainland? (the Toronto Islands are separate: inIslands) */
export const inLand = (x: number, z: number) => (z < 120 && Math.abs(x) < 2900 && z > -2900) || inPoly(x, z, COAST_LINE);
/** On the mainland and at least pad away from the lake */
export const onLand = (x: number, z: number, pad = 0) => inLand(x, z) && (!pad || z < 120 - pad || [[pad, 0], [-pad, 0], [0, pad], [0, -pad], [pad * 0.7, pad * 0.7], [-pad * 0.7, pad * 0.7], [pad * 0.7, -pad * 0.7], [-pad * 0.7, -pad * 0.7]].every(([dx, dz]) => inPoly(x + dx, z + dz, COAST_LINE)));
/** The south shore only, east to west (the part of COAST_LINE that is a real shore): for drawing the sand along it */
const visibleShore = ([x,z]: Pt) => Math.abs(x) < 2400 && z > 0;
export const SHORE_LINE: Pt[] = COAST_LINE.filter(visibleShore);
// Property valuations use the established Toronto waterfront. A new regional destination must not reprice existing homes.
export const HOUSING_SHORE_LINE: Pt[] = chaikin([...TORONTO_COAST, [-1100,270], [-1400,430], [-1800,660], [-2200,860], [-2600,1060]], true, 3).filter(visibleShore);

/** The Toronto Islands: one crescent across the harbour. Hanlan's Point and the island airport in the west (the Western Gap separates the airport from Bathurst Quay),
 *  Centre Island in the middle, Algonquin and Ward's Island in the east (the Eastern Gap separates Ward's from the Port Lands) */
export const ISLANDS_RING: Pt[] = chaikin([[-170, 214], [-140, 212], [-127, 222], [-136, 244], [-120, 262], [-90, 267], [-60, 259], [-30, 263], [10, 257], [40, 263], [70, 255], [100, 250], [121, 255], [126, 268],
  [104, 281], [60, 289], [10, 297], [-50, 303], [-110, 305], [-152, 299], [-179, 281], [-186, 250], [-182, 228]], true, 3);
/** The lagoons inside the islands (water drawn on top of the island) */
export const ISLAND_LAGOONS: Pt[][] = [chaikin([[-118, 262], [-96, 280], [-58, 284], [-20, 276], [22, 280], [58, 270], [84, 262]], false, 2), chaikin([[-146, 262], [-150, 280], [-128, 290]], false, 2)];
export const inIslands = (x: number, z: number, pad = 0) => z > 205 - pad && z < 310 + pad && x > -190 - pad && x < 130 + pad && (inPoly(x, z, ISLANDS_RING) || (pad > 0 && [[pad, 0], [-pad, 0], [0, pad], [0, -pad]].some(([dx, dz]) => inPoly(x + dx, z + dz, ISLANDS_RING))));
/** Open water of the lake: not the mainland, not the islands */
export const inLake = (x: number, z: number, pad = 0) => !inLand(x, z) && !inIslands(x, z, pad) && (!pad || [[pad, 0], [-pad, 0], [0, pad], [0, -pad]].every(([dx, dz]) => !inLand(x + dx, z + dz)));

// ── Streets ──
/** hwy = an expressway (drawn on the base map as a ribbon, never cut); art = a named arterial; the thin local streets are generated in CityMap.tsx */
export interface Street { name: string; kind: 'hwy' | 'art'; w: number; path: Pt[]; /** a ribbon that follows a curve (drawn on the base map); straight ones are cut where a block stands on them */ curved?: boolean }
const hwy = (name: string, w: number, raw: Pt[]): Street => ({ name, kind: 'hwy', w, path: chaikin(raw, false, 2), curved: true });
const diag = (name: string, w: number, raw: Pt[]): Street => ({ name, kind: 'art', w, path: chaikin(raw, false, 2), curved: true });
const ew = (name: string, z: number, x0: number, x1: number, w = 4.6): Street => ({ name, kind: 'art', w, path: [[x0, z], [x1, z]] });
const ns = (name: string, x: number, z0: number, z1: number, w = 4.6): Street => ({ name, kind: 'art', w, path: [[x, z0], [x, z1]] });
/** The Don Valley Parkway: up the east bank of the Don from the Gardiner, under the Bloor Viaduct, along the East Don to the 401, then north as Highway 404 */
export const DVP_PATH: Pt[] = chaikin([[214, 112], [213, 84], [211, 56], [213, 28], [216, 0], [221, -28], [224, -56], [227, -84], [224, -104], [214, -128], [210, -160], [212, -250], [212, -330], [212, -408], [212, -560]], false, 2);
/** Expressways and arterials besides the seven straight main roads (Bloor, the 401, the 407 and ROADS_X). Local streets fill in between (CityMap.tsx) */
export const STREETS: Street[] = [
  { name: 'Don Valley Pkwy', kind: 'hwy', w: 9, path: DVP_PATH, curved: true },
  hwy('Highway 400', 8, [[-287.5, -131], [-287.5, -250], [-287.5, -408], [-287.5, -600]]),
  hwy('Highway 427', 9, [[-420, -166], [-420, -300], [-420, -408]]),
  { name: 'Gardiner Expy', kind: 'hwy', w: 13, path: [[-570, RAIL_Z], [216, RAIL_Z]] },
  /* the QEW: on from the Gardiner along the lake to Oakville and beyond; the 401: on east past the Rouge, Pickering, Ajax and Whitby to Oshawa */
  hwy('QEW', 10, [[-624, 112], [-700, 116], [-800, 126], [-900, 142], [-1000, 164], [-1120, 200]]),
  hwy('Highway 401', 10, [[534, -120], [580, -112], [640, -98], [720, -78], [850, -30], [980, 30], [1080, 62], [1200, 66], [1340, 40]]),
  { name: 'Lake Shore Blvd E', kind: 'art', w: 6, path: [[216, RAIL_Z], [640, RAIL_Z]] },
  /* diagonals: the streets that ignore the grid */
  diag('Kingston Rd', 5, [[340, 76], [392, 52], [440, 30], [480, 18], [505, 13]]),
  diag('Dundas St W', 5, [[-214, 46.5], [-240, 34], [-256, 16], [-266, 0], [-286, -22], [-322, -36], [-360, -42], [-410, -44]]),
  diag('Queens Quay', 4, [[-322, 164], [-270, 172], [-225, 168], [-150, 168], [60, 168], [112, 166]]),
  /* east–west, north to south */
  ew('Steeles Ave', -316.5, -600, 660), ew('Finch Ave', -247.5, -600, 660), ew('Sheppard Ave', -178.5, -600, 660),
  ew('Lawrence Ave', -86.5, -600, 660), ew('Eglinton Ave', -63.5, -600, 660), ew('St. Clair Ave W', -49, -420, 20),
  ew('Wellesley St', 19, -220, 176), ew('College St', 46.5, -260, 176), ew('Gerrard St E', 51.5, 218, 520), ew('Queen St', 74, -320, 520), ew('King St', 99, -320, 180, 4.4),
  /* north–south, west to east */
  ns('Hurontario St', -563.5, -400, 130), ns('Dixie Rd', -494.5, -400, 180), ns('Islington Ave', -379.5, -400, 168),
  ns('Jane St', -310.5, -400, 0), ns('Keele St', -264.5, -400, 100), ns('Dufferin St', -230, -400, -204, 6), ns('Bathurst St', -172.5, -400, 176), ns('Spadina Ave', -126.5, -40, 172),
  ns('University Ave', -80.5, -400, 172), ns('Yonge St', -40, -520, -204, 6), ns('Jarvis St', 11.5, -40, 172), ns('Parliament St', 80.5, -40, 170), ns('Bayview Ave', 150, -400, -190, 6),
  ns('Pape Ave', 264.5, -400, 108), ns('Victoria Park Ave', 287.5, -400, 108), ns('Kennedy Rd', 330, -440, -190, 6),
  ns('McCowan Rd', 425.5, -400, 150), ns('Markham Rd', 494.5, -400, 130), ns('Morningside Ave', 563.5, -400, 108), ns('Meadowvale Rd', 632.5, -400, 100),
];
/** How far (x, z) is from the edge of the nearest expressway or arterial in STREETS (negative = on it) */
export function streetGap(x: number, z: number): number {
  let best = Infinity;
  for (const s of STREETS) {
    let d: number;
    if (s.path.length === 2 && s.path[0][0] === s.path[1][0]) { const [[sx, a], [, b]] = s.path; d = Math.hypot(x - sx, Math.max(0, a - z, z - b)); }
    else if (s.path.length === 2 && s.path[0][1] === s.path[1][1]) { const [[a, sz], [b]] = s.path; d = Math.hypot(z - sz, Math.max(0, a - x, x - b)); }
    else d = distToPath(x, z, s.path);
    if (d - s.w / 2 < best) best = d - s.w / 2;
  }
  return best;
}

/** Parks drawn on the base map as soft green patches full of trees (centre, half-size east–west, half-size north–south). No houses in them */
export const PARKS: { name: string; x: number; z: number; rx: number; rz: number }[] = [
  { name: 'High Park', x: -287, z: 40, rx: 24, rz: 30 },
  { name: 'Downsview Park', x: -252, z: -154, rx: 11, rz: 17 },
  { name: 'Sunnyside', x: -290, z: 150, rx: 30, rz: 12 },
  { name: 'Coronation Park', x: -206, z: 194, rx: 34, rz: 9 },
  { name: 'Cherry Beach', x: 208, z: 229, rx: 44, rz: 6 },
  { name: 'Tommy Thompson Park', x: 252, z: 284, rx: 22, rz: 30 },
  { name: 'Ashbridges Bay Park', x: 332, z: 204, rx: 9, rz: 9 },
  { name: 'Kew Gardens', x: 400, z: 140, rx: 46, rz: 9 },
  { name: 'Morningside Park', x: 600, z: -70, rx: 30, rz: 26 },
  { name: 'Rouge Park', x: 722, z: -150, rx: 30, rz: 60 },
  { name: 'Marie Curtis Park', x: -508, z: 172, rx: 20, rz: 10 },
];
export const inPark = (x: number, z: number, pad = 0) => PARKS.some((p) => ((x - p.x) / (p.rx + pad)) ** 2 + ((z - p.z) / (p.rz + pad)) ** 2 < 1);

/** Old low-rise rental clusters (nine walk-ups each): Parkdale, St. James Town, Scarborough */
export const HANDSHAKES: [number, number][] = [[-282, 82], [56, 33], [430, -170]];

// Street lamps: both sidewalks of Bloor St, and a few along Yonge St
export const LAMPS: [number, number, number][] = [];
/** Is this x clear of every north–south road? (no lamps or trees in the intersections) */
export const offRoads = (x: number, gap = 15) => ROADS_X.every((rx) => Math.abs(x - rx) > gap);
/* beyond |x| = 560 are the tunnel mouths (portals.ts); no lamps on the river bridges either */
const lampOk = (x: number) => offRoads(x) && Math.abs(x) <= 560 && !inRiverAt(x, AVE_Z, 10);
for (let x = -590; x <= 590; x += 118) { if (lampOk(x)) LAMPS.push([x, AVE_Z - 14.5, 0]); if (lampOk(x + 59)) LAMPS.push([x + 59, AVE_Z + 14.5, Math.PI]); }
[-84, -46, 44].forEach((z) => LAMPS.push([-52, z, Math.PI / 2]));

/** The towns along the lake outside Toronto that have their own cluster on the map (before spread): centre and radius. Not walkable districts yet */
export const TOWNS: { name: string; x: number; z: number; r: number }[] = [{ name: 'Oakville', x: -796, z: 170, r: 95 }, { name: 'Oshawa', x: 1094, z: 28, r: 125 }];
export const inTown = (x: number, z: number) => TOWNS.some((t) => Math.hypot(x - t.x, z - t.z) < t.r);

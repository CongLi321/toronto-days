// The enter budget: how many places in the whole game can be entered, and which ones.
// The owner's rule (2026-11-27): "everything that has a name can be tapped and entered", so there must not be too many names.
// A name label (a pill or an icon bubble on the city map, a floating name tag over a door on a street) means "you can go in here";
// everything else — the other buildings, road, river and area names — is scenery and plain text.
// To raise the budget later: change the numbers in ENTER_BUDGET, then add ids to MAP_LANDMARKS / OPEN_DOORS until sixty.test.ts passes again.
// Pure data, imports nothing: spots.ts, layouts.ts, CityMap.tsx and the tests all read it.

/** How many of each kind may be entered. Districts are the walkable streets; landmarks are the other destinations on the city map; doors are doors on the streets */
export const ENTER_BUDGET = { districts: 19, landmarks: 29, doors: 32 } as const; 
/** Destinations on the city map (each one a pill or an icon bubble) */
export const MAP_BUDGET = ENTER_BUDGET.districts + ENTER_BUDGET.landmarks;
/** Everything that can be entered */
export const ENTER_TOTAL = MAP_BUDGET + ENTER_BUDGET.doors;

/**
 * The ten places out on the edges of the city (2026-11-29): somewhere to ski (Earl Bales Park), to see the botanical collections (Centennial Park Conservatory), to hike (the Scarborough Bluffs, the Caledon Hills, the Rouge Valley),
 * a marina (Frenchman's Bay), the zoo, the amusement park (Canada's Wonderland) and the gallery in the woods (McMichael).
 * Their map art and their data were already there (spots.ts); they had only been taken off the list. Each opens a scene of its own (rooms/outskirts.ts).
 */
export const OUTSKIRTS: readonly string[] = ['tanglang', 'fenghuang', 'wutong', 'yangtai', 'maluan', 'jiaochang', 'zoo', 'happy', 'guanlan', 'cathedral', 'cedarfarm', 'pinelake', 'niagara'];
/**
 * The landmarks on the city map that can be entered (ids from spots.ts). Every other landmark keeps its 3D building but has no name and cannot be tapped.
 * The owner's list (2026-11-27), spread over the city (at most MAX_DOWNTOWN_LANDMARKS inside DOWNTOWN_BOX):
 * CN Tower, Rogers Centre and the University of Toronto (downtown — the campus on the map is the St. George one, so it stays where it is),
 * the 24h Gym (north), the Christie Pits ball courts (west of midtown), the bank (Mississauga), the hospital (east of midtown).
 */
export const MAP_LANDMARKS: readonly string[] = ['dengpic', 'baoan', 'velodrome', 'motormuseum', 'rebel', 'ballroom', 'comedy', 'casino', 'raptors', 'chunsun', 'chunjian', 'szu', 'fitness', 'ballcourt', 'bankhall', 'hospital', 'tanglang', 'fenghuang', 'wutong', 'yangtai', 'maluan', 'jiaochang', 'zoo', 'happy', 'guanlan', 'cathedral', 'cedarfarm', 'pinelake', 'niagara']; /* OUTSKIRTS are written out because tools/gen-place-xz.mjs reads this line as text */

/**
 * The doors that open on each street: place ids (data.ts PLACE_DEFS) carried by a building (`place:`) or a signpost (`placeAt`) of that street's layout.
 * When a street has several buildings with the same place, only the first one stays a door. Every other building on the street is scenery:
 * it keeps its painted sign but has no name tag, no "Enter" button and no room behind it.
 * The list is the owner's (2026-11-27), with two swaps the game loop needs: Union Station (`port`, the only way across the border to Buffalo) instead of
 * the karaoke bar in St. Lawrence, and the Auto Mall (`cars`, two rungs of the big-goal ladder) instead of the brokerage in the Financial District.
 * No two entries anywhere open the same scene (sixty.test.ts checks it).
 */
export const OPEN_DOORS: Readonly<Record<string, readonly string[]>> = {
  village: ['home', 'store'],         // My Place, Circle K, Momo House
  tech: ['office', 'luckin'],                // tech offices, coffee and donuts
  cbd: ['civic', 'school', 'cars'],          // City Hall counter, night school, auto mall
  zhongying: ['tea', 'ktv', 'mahjong'],                 // dumpling & noodle house, bubble tea
  dongmen: ['snack', 'port', 'mcd'],                // the market hall, Union Station
  nantou: [],                        // Tank House Lane is an open pedestrian district.
  bay: ['seaside', 'fishing'],               // lake lookout, fishing deck
  yantian: ['fishmkt'],                      // fish market
  hqb: ['market', 'phones'],                 // Pacific Mall atrium, phone booths
  longhua: ['sanhe', 'factory', 'cinema'],             // job centre, packaging plant
  gankeng: ['hatshop'],                          // tea room
  shuibei: ['goldmkt'],               // gold jewellers, curry house
  shekou: ['bar', 'cruise'],                 // lakeside pub, harbour cruises
  airport: ['checkin'],                      // Terminal 1 departures
  oct: ['themepark'],                        // the castle
  meisha: ['beach'],                         // the beach
  dapeng: ['inn'],                           // Village Inn
  dafen: ['artshop', 'artmuseum'],           // open studio, Clark Centre for the Arts
  hk: ['hkshop'],                    // diner, drugstore
};
/** The player's own front door (Parkdale). It is one of the doors, and the one that leads home instead of into a shop */
export function currentDestination(id: string | null) { return id === 'xichong' ? 'maluan' : id; }
export const HOME_DOOR = 'home';
/** Is this place a door on this street? */
export const isOpenDoor = (district: string, place: string | undefined): boolean => !!place && !!OPEN_DOORS[district]?.includes(place);

/** The downtown core in map coordinates before the map is spread (placeXZ.ts): Bathurst St → the Don River, Bloor St → the lake */
export const DOWNTOWN_BOX = { x0: -172.5, x1: 191, z0: 0, z1: 240 } as const;
export const inDowntown = (x: number, z: number): boolean => x >= DOWNTOWN_BOX.x0 && x <= DOWNTOWN_BOX.x1 && z >= DOWNTOWN_BOX.z0 && z <= DOWNTOWN_BOX.z1;
/** Landmarks must not all sit downtown: at most this many of MAP_LANDMARKS inside DOWNTOWN_BOX */
export const MAX_DOWNTOWN_LANDMARKS = 6;

/** Buildings on the city map that are not one of the destinations (office towers, factories, street shops): scenery, tapping them does nothing. Players' and neighbours' houses still open their card */
export const MAP_TOWERS_ENTER = false;

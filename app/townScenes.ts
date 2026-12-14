// The scenes a player can enter, read from the live tables (never a hard-coded list): the walkable streets (data.ts STREET_IDS),
// the landmarks on the city map (spots.ts SPOT_LIST) and the doors that open on each street (budget.ts OPEN_DOORS).
// residents.ts uses it to keep the 300 residents inside places the player can actually walk into: work at a door that exists,
// meals at an eatery that exists, evenings somewhere fun that exists. When the enter budget changes, this follows by itself.
// Pure data: no browser, no three.
import { HOME_DOOR, OPEN_DOORS } from './budget';
import { STREET_IDS } from './data';
import { SPOT_LIST, SPOTS, spotPlace } from './spots';
import { roomOfPlace, type RoomKind } from './venues';

/** What people come to a room for */
export type SceneCat = 'eat' | 'fun' | 'errand' | 'other';
const EAT: readonly RoomKind[] = ['eatery', 'cafe', 'nightmkt'];
const FUN: readonly RoomKind[] = ['gym', 'netbar', 'ktv', 'mahjong', 'bar', 'cinema', 'arena', 'museum', 'studio', 'bath', 'library', 'pier', 'temple', 'mall', 'pet'];
const ERRAND: readonly RoomKind[] = ['shop', 'market', 'bank', 'clinic', 'hall', 'depot', 'salon', 'garage', 'showroom', 'metro'];
export const catOfKind = (k: RoomKind): SceneCat => (EAT.includes(k) ? 'eat' : FUN.includes(k) ? 'fun' : ERRAND.includes(k) ? 'errand' : 'other');

/** A room behind a door: on street d (or the landmark d itself, when the landmark is one building), the place id, the kind of room */
export interface DoorScene { d: string; place: string; kind: RoomKind; cat: SceneCat; /** the landmark itself is this room: arriving there puts you indoors */ spot: boolean }

let DOORS: DoorScene[] | null = null, BY_KEY: Map<string, DoorScene> | null = null;
/** Every room that can be entered right now: the open doors on the streets (not the player's own front door, not the outdoor ones) and the landmarks that are a building */
export function doorScenes(): readonly DoorScene[] {
  if (DOORS) return DOORS;
  const out: DoorScene[] = [];
  for (const d of STREET_IDS) for (const place of OPEN_DOORS[d] || []) { const r = place === HOME_DOOR ? null : roomOfPlace(place); if (r) out.push({ d, place, kind: r.kind, cat: catOfKind(r.kind), spot: false }); }
  for (const s of SPOT_LIST) { const place = spotPlace(s), r = roomOfPlace(place); if (r) out.push({ d: s.id, place, kind: r.kind, cat: catOfKind(r.kind), spot: true }); }
  BY_KEY = new Map(out.map((x) => [x.d + '|' + x.place, x]));
  return (DOORS = out);
}
/** The room behind this door, if the player can enter it */
export const doorScene = (d: string, place: string | undefined): DoorScene | undefined => { if (!place) return undefined; doorScenes(); return BY_KEY!.get(d + '|' + place); };
/** The landmark d is one building: its main place (people who come here are indoors); null for streets and open-air landmarks */
export function spotRoom(d: string): string | null { const s = SPOTS[d]; if (!s) return null; const p = spotPlace(s); return roomOfPlace(p) ? p : null; }
/** Every outdoor scene: the streets and the landmarks (a landmark that is a building counts once, as its room) */
export const sceneIds = (): string[] => [...STREET_IDS, ...SPOT_LIST.map((s) => s.id)];
/** How many scenes can be entered in all: streets + landmarks + street doors */
export const sceneTotal = (): number => sceneIds().length + doorScenes().filter((x) => !x.spot).length;

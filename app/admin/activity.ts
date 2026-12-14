import { DISTRICTS, PLACE_DEFS, type DistrictId, type StreetId } from '../data';
import { OPEN_DOORS } from '../budget';
import { LAYOUTS, RAW_STREETS } from '../layouts';
import { zoneOf } from '../housePrice';
import { MAP_K } from '../spread';
import keys from '../../server/activityKeys.json';

type Place = { scene: string; at: string; homeOwner?: string };
export type Visit = Place & { start: number; end: number | null; entry?: 'auto' | 'venue' };
export function arrival(v: Visit) {
  if (v.entry === 'auto') return 'Opened automatically on district arrival';
  if (v.entry === 'venue') return 'Via a venue door or destination';
  return v.at.startsWith('p.') ? 'Entry method unknown' : '';
}
export type Play = Place & {
  time: number;
  kind: 'sport' | 'game' | 'activity' | 'task';
  key: string;
  phase: keyof typeof phaseName;
  source: 'client' | 'server';
  score?: number;
  choice?: number;
  gameDay?: number;
  matchId?: string;
  round?: number;
};
export type ActivitySnapshot = {
  asOf: number; retentionDays: number; limit: number; visits: Visit[]; plays: Play[];
};
export type SavedActivity = { fish: number; places: { district: string; place: string; count: number }[] };

const district = (key: string) => DISTRICTS[key as DistrictId]?.name || key.replaceAll('_', ' ');
// Historical saves reuse place IDs across streets. Only today's open door has
// the canonical venue name. A surviving sign is a clue, not proof of a brand.
const generic = new Map([
  ['store', 'Store'], ['tea', 'Tea shop'], ['luckin', 'Coffee shop'], ['mixue', 'Ice cream shop'],
  ['mahjong', 'Game room'], ['snack', 'Food counter'], ['shaxian', 'Restaurant'],
]);
const oldSigns = new Map<string, Map<string, string[]>>();
export function venueName(d: string, p: string, door?: string): string {
  const name = Object.hasOwn(PLACE_DEFS, p) ? PLACE_DEFS[p].name : p.replaceAll('_', ' ');
  if (Object.hasOwn(OPEN_DOORS, d) && OPEN_DOORS[d].includes(p) && !(Number(door) > 0)) return name;
  if (!oldSigns.has(d) && Object.hasOwn(RAW_STREETS, d)) {
    const byPlace = new Map<string, string[]>();
    for (const b of RAW_STREETS[d as StreetId]().blds) {
      if (b.place) byPlace.set(b.place, [...(byPlace.get(b.place) || []), b.sign || '']);
    }
    oldSigns.set(d, byPlace);
  }
  const matches = oldSigns.get(d)?.get(p);
  // Totals carry no door number. Removing a door can also renumber the
  // remaining ones, so never resolve an ambiguous old key by array index.
  if (matches?.length === 1 && matches[0] && !(Number(door) > 0)) {
    return matches[0] === name ? name : matches[0] + ' (street sign)';
  }
  return generic.get(p) || name;
}
export const venue = (d: string, p: string, door?: string) => [venueName(d, p, door), district(d)].filter(Boolean).join(' · ');
// A host display name can change. Keep the actual room key, or the scene when no door is recorded.
export const locationId = ({ scene, at }: Place) => at || scene;

// Only build a street's labels when it first appears in the owner's history.
const signs = new Map<string, string[]>();
function streetBuilding(d: string, index: string) {
  if (!signs.has(d) && Object.hasOwn(LAYOUTS, d)) {
    signs.set(d, LAYOUTS[d as DistrictId]().blds.map(b =>
      b.place ? '' : b.sign || (b.h >= 34 ? 'Office tower' : 'Apartment')));
  }
  const name = signs.get(d)?.[Number(index)];
  if (!name) return 'Street building ' + index + ' · ' + district(d);
  return name + ' · ' + district(d) + ' · No. ' + (Number(index) + 1);
}

// The t.x.z wire address stores only a grid cell. Different clicked meshes within
// one cell can lead to different interiors. Show the lot and approximate area.
// adminLocation.test.ts checks this small decoder against buildings.cellXZ so the
// admin bundle need not pull in the room geometry and furniture generators.
function mapBuilding(x: string, z: string) {
  const label = 'Map building · Lot ' + x + '-' + z;
  if (!/^\d+$/.test(x) || !/^\d+$/.test(z) || +x >= 128 || +z >= 94) return label;
  const centreX = -1320 + (+x + 0.5) * 24, centreZ = -1644 + (+z + 0.5) * 24;
  return label + ' · near ' + zoneOf(centreX / MAP_K, centreZ / MAP_K).name;
}

export function locationLabel({ scene, at, homeOwner }: Place): string {
  const [type, d, p, door] = at.split('.');
  if (type === 'p' && d && p) return venue(d, p, door) + (+door > 0 ? ' · entrance ' + (+door + 1) : '');
  if (type === 's' && d && p) return streetBuilding(d, p);
  if (type === 't' && d && p) return mapBuilding(d, p);
  if (type === 'h' && /^\d+$/.test(d)) return 'Map house #' + d;
  if (scene === 'room') return homeOwner ? homeOwner + '’s home' : 'Home';
  if (scene === 'map') return 'City map';
  if (scene.startsWith('street:')) return district(scene.slice(7)) + ' · street';
  return 'Location unknown';
}

const zone = 'America/Toronto';
const dayFormat = new Intl.DateTimeFormat('en-CA', { timeZone: zone, year: 'numeric', month: '2-digit', day: '2-digit' });
const clockFormat = new Intl.DateTimeFormat('en-CA', {
  timeZone: zone, hourCycle: 'h23', hour: '2-digit', minute: '2-digit', second: '2-digit', timeZoneName: 'short',
});
export function localDay(t: number) {
  const parts = Object.fromEntries(dayFormat.formatToParts(t).map(p => [p.type, p.value]));
  return [parts.year, parts.month, parts.day].join('-');
}
export const localTime = (t: number) => clockFormat.format(t);
export const timestamp = (t: number) => localDay(t) + ' ' + localTime(t);
export function elapsed(ms: number) {
  const seconds = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(seconds / 3600), m = Math.floor(seconds / 60) % 60;
  return [h && h + 'h', m && m + 'm', seconds % 60 + 's'].filter(Boolean).join(' ');
}
type Definition = { name: string; detail?: string; choices?: string[] };
export const definition = (key: string): Definition | undefined => Object.hasOwn(keys, key) ? keys[key as keyof typeof keys] : undefined;
export const activityName = (key: string) => definition(key)?.name || key.replace(/[_.:-]+/g, ' ');
export const choiceName = (key: string, choice?: number | null) => choice == null ? '' : definition(key)?.choices?.[choice] || 'Option ' + (choice + 1);
export const phaseName = {
  start: 'Started', finish: 'Finished', play: 'Played', assigned: 'Assigned', selected: 'Selected',
  claimed: 'Reward claimed', skipped: 'Skipped', dropped: 'Dropped', paused: 'Paused', resumed: 'Resumed',
};
export const filters = { all: 'All', visit: 'Visits', task: 'Tasks', sport: 'Sports', game: 'Games', activity: 'Other' };
export type Filter = keyof typeof filters;
export function timeline(snapshot: ActivitySnapshot, filter: Filter, day: string, query: string) {
  const search = query.trim().toLowerCase();
  return [...snapshot.visits, ...snapshot.plays].flatMap(entry => {
    const visit = 'start' in entry;
    const kind = visit ? 'visit' : entry.kind;
    if (filter !== 'all' && kind !== filter) return [];
    const time = visit ? entry.start : entry.time;
    const end = visit ? entry.end ?? snapshot.asOf : time;
    if (day && (localDay(time) > day || localDay(end) < day)) return [];
    const place = locationLabel(entry);
    const title = visit ? place : activityName(entry.key);
    const extra = visit ? [arrival(entry)] : [entry.key, entry.matchId, phaseName[entry.phase], choiceName(entry.key, entry.choice), definition(entry.key)?.detail];
    if (search && ![place, title, locationId(entry), entry.scene, ...extra].join(' ').toLowerCase().includes(search)) return [];
    return [{ entry, title, place, time, kind } as const];
  }).sort((a, b) => b.time - a.time);
}

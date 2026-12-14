// Street layouts. Each walkable street has its own file in app/streets/; this file gathers them, and builds the layout of landmark scenes.
import type { DistrictId, StreetId } from './data';
import { PLAZA } from './spotScenery';
import { OPEN_DOORS } from './budget';
import { SPOT_LIST, spotPlace, type Spot } from './spots';
import { crowd, type Layout } from './streets/kit';
import { village } from './streets/village';
import { hqb } from './streets/hqb';
import { tech } from './streets/tech';
import { cbd } from './streets/cbd';
import { bay } from './streets/bay';
import { dongmen } from './streets/dongmen';
import { longhua } from './streets/longhua';
import { meisha } from './streets/meisha';
import { shekou } from './streets/shekou';
import { oct } from './streets/oct';
import { airport } from './streets/airport';
import { dapeng } from './streets/dapeng';
import { dafen } from './streets/dafen';
import { nantou } from './streets/nantou';
import { zhongying } from './streets/zhongying';
import { gankeng } from './streets/gankeng';
import { shuibei } from './streets/shuibei';
import { yantian } from './streets/yantian';
import { hk } from './streets/hk';
export * from './streets/kit';

const PI = Math.PI;
const PAVING: Record<string, string> = { tower: '#d2cec6', hall: '#d2cec6', mark: '#d6d0c4', park: '#c9bfa6', hill: '#b9b3a8', shore: '#cfc9bd' };
export function spotLayout(s: Spot): Layout {
  const hill = s.kind === 'hill'; let seed = 17; for (const ch of s.id) seed = (seed * 31 + ch.charCodeAt(0)) % 9973;
  /* 场所的牌子立在广场北边线里面一点：主场所居中偏东（正中间留给属性牌和山顶的石头），口岸再往东，地铁站在西南角 */
  /* 大多数地标在北边：牌子立在北边线，人从南边进来面朝北。好看的在海上的（大桥）反过来 */
  const k = s.look.south ? -1 : 1;
  const placeAt: Record<string, [number, number]> = { [spotPlace(s)]: [6, -(PLAZA.walkZ - 0.5) * k] };
  (s.more || []).forEach((id, i) => { placeAt[id] = [17 + i * 10, -(PLAZA.walkZ - 0.5) * k]; });
  /* No transit signpost in a landmark scene any more (2026-11-27, budget.ts): the only name in the scene is the landmark itself; you leave by the map button */
  return {
    half: PLAZA.z, len: PLAZA.x * 2 - 20, paving: PAVING[s.kind], blds: [], bounds: [-PLAZA.walkX, PLAZA.walkX, -PLAZA.walkZ, PLAZA.walkZ], start: [0, 8 * k], yaw: s.look.south ? 0 : PI, board: null,
    /* 路灯立在四个角上：中间那一段留给名字牌、属性牌和场所的牌子 */
    lamps: hill ? [] : [[-31, -PLAZA.z + 0.2, 0], [31, -PLAZA.z + 0.2, 0], [-31, PLAZA.z - 0.2, PI], [31, PLAZA.z - 0.2, PI]],
    people: crowd(seed + 3, 4 + s.hot, -22, 30, 7), stalls: [], trees: [], scooters: [], led: s.name,
    sea: !!s.look.sea, open: true, spot: s.id, plain: true, placeAt,
  };
}

/** The streets as they are drawn, before the enter budget is applied: every building still carries the place it used to open. Only for tools and tests that look at the scenery */
export const RAW_STREETS: Record<StreetId, () => Layout> = { village, hqb, tech, cbd, bay, dongmen, longhua, meisha, shekou, oct, airport, dapeng, dafen, nantou, zhongying, gankeng, shuibei, yantian, hk };
/**
 * Apply the enter budget (budget.ts) to a street: only the doors in OPEN_DOORS keep their place.
 * Every other building keeps its walls and its painted sign but loses `place`: no name tag, no "Enter" button, no room behind it.
 * Signposts (placeAt) that are not on the list are taken down, and so is the job board (jobs are on the phone and at the job centre).
 */
export function openDoorsOnly(d: string, L: Layout): Layout {
  const keep = OPEN_DOORS[d] || [], seen = new Set<string>();
  const blds = L.blds.map((b) => {
    if (!b.place) return b;
    if (keep.includes(b.place) && !seen.has(b.place)) { seen.add(b.place); return b; }
    const { place: _cut, ...rest } = b; void _cut; return rest;
  });
  const at = Object.entries(L.placeAt || {}).filter(([id]) => keep.includes(id) && !seen.has(id));
  const { placeAt: _signs, ...rest } = L; void _signs;
  const [west, east, north, south] = L.bounds;
  const endSpace = Math.ceil((east - west) * 0.04);
  // Keep the shoreline and street frontage in place. Extend the existing pedestrian area at both ends.
  const capped = (side: number) => blds.some((b) => b.face === 0 && Math.abs(b.z) < b.d / 2 && side * b.x - b.w / 2 >= (side > 0 ? east : -west) - 0.01);
  const bounds: Layout['bounds'] = [capped(-1) ? west : west - endSpace, capped(1) ? east : east + endSpace, north - 0.4, south + 0.4];
  return { ...rest, len: L.len + 2 * endSpace, bounds, blds, board: null, ...(at.length ? { placeAt: Object.fromEntries(at) } : {}) };
}

export const LAYOUTS: Record<DistrictId, () => Layout> = Object.assign(Object.create(null), Object.fromEntries(Object.entries(RAW_STREETS).map(([d, f]) => [d, () => openDoorsOnly(d, f())])), Object.fromEntries(SPOT_LIST.map((s) => [s.id, () => spotLayout(s)])));


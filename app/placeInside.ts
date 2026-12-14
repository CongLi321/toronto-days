// 一条街上的一个场所，进去是哪间屋子。InsideBar.tsx（走到跟前点“进入”）和 commute.ts（到公司打卡）都用它。
import { DISTRICTS, PLACE_DEFS } from './data';
import { OPEN_DOORS } from './budget';
import type { Inside } from './households';
import { LAYOUTS } from './layouts';
import { linkCount, linkIndex } from './roomLinks';
import { roomOfDoor } from './doorRoom';
import { SPOTS, spotPlace } from './spots';
import { roomOfPlace, type RoomRef } from './venues';

/**
 * 这个地标是一栋楼：到了就直接在屋里（2026-11-28 主人定的：进一栋建筑就得是室内，露天的公园除外）。
 * 返回它的主场所（健身房、网吧、银行……）；公园、山、湖边、广场这些在外面的地标返回 null。
 */
export function indoorSpotPlace(district: string): string | null {
  const s = SPOTS[district]; if (!s) return Object.hasOwn(DISTRICT_SCENE, district) ? DISTRICT_SCENE[district] : null;
  const p = spotPlace(s); return roomOfPlace(p) ? p : null;
}
/**
 * Chinatown and the Distillery District open onto walkable streets. Other districts open in their main venue, with secondary doors accessible from the place bar.
 */
export const STROLL_DISTRICTS: readonly string[] = ['zhongying', 'nantou'];
export const DISTRICT_SCENE: Readonly<Record<string, string>> = {
  village: 'store', hqb: 'market', tech: 'luckin', cbd: 'civic', bay: 'seaside', dongmen: 'snack', longhua: 'nycentre', meisha: 'beach', shekou: 'cruise', oct: 'themepark',
  airport: 'checkin', dapeng: 'inn', dafen: 'artshop', gankeng: 'hatshop', shuibei: 'goldmkt', yantian: 'fishmkt', hk: 'hkshop',
};
/** 这栋楼里还有哪些别的场所（比如湖滨大厦里的大厂办公区）：在屋里的时候可以直接过去。A district that opens into a scene: its other open doors */
export function otherPlaces(district: string, here: string | undefined): string[] {
  const s = SPOTS[district];
  if (!s) return Object.hasOwn(DISTRICT_SCENE, district) ? (OPEN_DOORS[district] || []).filter((p) => p !== here && !!PLACE_DEFS[p] && !!roomOfPlace(p)) : [];
  if (!indoorSpotPlace(district)) return []; return [spotPlace(s), ...(s.more || [])].filter((p) => p !== here && !!PLACE_DEFS[p]);
}

/**
 * 这条街上的这个场所进去是哪间屋子；在外面的（公园、招工栏……）返回 null。
 * room：不用这个场所平常的样子，换一间（上班的办公室）。屋里的客人按“这是这条街的第几栋”来分，和街上别的楼是同一套分法。
 * door：从街上第几栋楼的门进去的（buildings.ts 的 doorOf 按人站的位置算）。一家店在这条街上有几个门的时候，一个门是一间屋：各有各的人、各有各的门牌。
 * 那一栋不是这家店的（或者没传）：照旧算这家店在街上的第一个门。
 */
export function insideOfPlace(district: string, place: string, room?: RoomRef, door?: number): Inside | null {
  const r = room || roomOfPlace(place), def = PLACE_DEFS[place]; if (!r || !def) return null;
  const L = LAYOUTS[district as keyof typeof LAYOUTS]?.(); let k = -1, n = 1;
  if (SPOTS[district] && indoorSpotPlace(district) === place) { k = 0; n = 1; } /* 整个地标就是这一栋楼：来这儿的人都在屋里。A district's scene keeps its door number on the street (the room behind a door follows its sign) */
  else if (L) { k = door !== undefined && L.blds[door]?.place === place ? door : L.blds.findIndex((b) => b.place === place); n = L.blds.length; if (k < 0) { const ids = Object.keys(L.placeAt || {}); k = ids.indexOf(place); n = Math.max(1, ids.length); } }
  if (k < 0 && L) { const li = linkIndex(district, place); if (li >= 0) { k = L.blds.length + li; n = L.blds.length + linkCount(district); } } /* 街上没有楼、也没有立牌的场所（机场的安检口、登机口）：排到楼的后面，各有各的店员（roomLinks.ts） */
  const dr = room ? null : roomOfDoor(place, L && k >= 0 && L.blds[k]?.place === place ? L.blds[k].sign : undefined, district); /* 门上的招牌说得更细（小餐馆挂着“椰子鸡”）：屋子跟招牌走，见 doorRoom.ts */
  return { ...(dr?.room || r), id: `p:${district}:${place}:${Math.max(0, k)}:${n}`, title: dr?.title || def.name, sub: DISTRICTS[district as keyof typeof DISTRICTS]?.name || '', from: 'street', place };
}

// 屋和屋连起来：同一条街上，从这间屋里能直接走到哪几个别的场所（机场：出发大厅 ↔ 安检口、到达大厅）。
// 地标楼里的“这栋楼里还有”走的是 spots.ts 的 more（placeInside.ts 的 otherPlaces）；这里管的是普通的街——
// 那儿的场所各是各的楼，有的连楼都没有：安检口、登机口在航站楼里面，街上既没有它们的楼，也没有立牌。
// 纯数据和纯算术，不碰浏览器、不碰存档。InsideBar.tsx 用它排顶上那一排按钮，placeInside.ts 用它给没有楼的场所排“第几栋”。
import { PLACE_DEFS } from './data';
import { LAYOUTS } from './layouts';
import { roomOfPlace } from './venues';

/**
 * 片区 → 这间屋（场所）→ 从它能直接走到的场所。
 * 机场：安检口到登机口故意不写在这里——登机口只能靠“过安检”进去；从登机口、安检口、到达大厅都能走回出发大厅。
 */
export const LINKS: Record<string, Record<string, string[]>> = {
  airport: { checkin: ['security', 'arrivals'], security: ['checkin'], gate: ['checkin'], arrivals: ['checkin'] },
};

/* 只认自己写进去的键：片区、场所的名字是从外面传进来的字符串，不让 constructor 这种名字摸到对象自带的东西 */
const own = <T>(o: Record<string, T>, k: string | undefined): T | undefined => (k !== undefined && Object.prototype.hasOwnProperty.call(o, k) ? o[k] : undefined);

/**
 * 在这间屋里，顶上「这栋楼里还有：」那一排多出来的场所。
 * 只回已经有卡（PLACE_DEFS）、也有屋子（venues.ts）的：数据还没落地的名字先不出按钮——点了会进不去，人反而被弹回街上。
 */
export function linkedPlaces(district: string, here: string | undefined): string[] {
  const m = own(LINKS, district), list = m ? own(m, here) : undefined;
  return (list || []).filter((p) => p !== here && !!own(PLACE_DEFS, p) && !!roomOfPlace(p));
}

/* 每条街算一次就够了：街的布局是写死的数据 */
const LOOSE = new Map<string, string[]>();
/** 这条街连着的场所里，街上没有楼、也没有立牌的那几个（按 LINKS 里写的先后） */
function loose(district: string): string[] {
  let out = LOOSE.get(district);
  if (!out) {
    const m = own(LINKS, district), make = m ? LAYOUTS[district as keyof typeof LAYOUTS] : undefined, L = m && make ? make() : null; /* LAYOUTS 是个没有原型的对象：不是街的名字查出来就是 undefined */
    out = m && L ? [...new Set([...Object.keys(m), ...Object.values(m).flat()])].filter((p) => !L.blds.some((b) => b.place === p) && !(L.placeAt && own(L.placeAt, p))) : [];
    LOOSE.set(district, out);
  }
  return out;
}
/**
 * 没有楼、也没有立牌的场所，在这条街上排第几个（0 起）；不是这一类的返回 -1。
 * 为什么要排：屋里的店员、逛进来的街坊是按“这条街的第几栋”分的（households.ts）。不排的话安检口和登机口都算“第 0 栋”，
 * 同两位店员会同时站在两间屋里。排到楼的后面：机场 8 栋楼，安检口是第 8 栋，登机口是第 9 栋。
 */
export const linkIndex = (district: string, place: string): number => loose(district).indexOf(place);
/** 这条街上这样的场所一共几个（算“一共多少栋”的时候加在楼数后面） */
export const linkCount = (district: string): number => loose(district).length;
/** 这条街上这样的场所的名单（按 linkIndex 的顺序）：数“全城一共多少间屋”的时候，它们各算一间。给的是一份抄件，改了也不影响这里 */
export const linkOnly = (district: string): string[] => [...loose(district)];

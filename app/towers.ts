// 大地图上普通的楼（不是地标、不是带院子的小楼）：点哪一栋算哪块地、进去是哪间屋子、它的门牌是什么、“几人在线”的小牌挂多高。
// 为什么要有这个文件：主人要“每一栋能进的楼里面都不一样”。地图上的楼原来只有四种屋子，而且点一栋楼上任何一个方块都算一栋新的楼；
// 现在一块地一栋楼、一栋楼一个门牌（buildings.ts 的 24 米格子），写字楼按公司的名字分五种办公室，街边小店轮着是六种店，厂房轮着是两种厂。
// 不在地块上的方块（雕像、广告牌的柱子、牌坊柱、城墙、街区自己的楼块）不算“一栋楼”，点了不进屋：它们进去只能是一间不对题的通用屋子，也没法保证不重样。
// 纯算术：不碰 three、不碰浏览器。venues.ts 的 roomOfTower 没有动（venues.test.ts 钉着它），CityMap.tsx 改用这里的 towerRoom。测试见 towers.test.ts。
import { CELLS_X, towerCell } from './buildings';
import { companyAt, type RoomRef } from './venues';

/** 一块地的中心：[x, z]（CityMap.tsx 的 lotsAt 里就是这样记的） */
export type LotXZ = readonly [number, number, ...number[]]; /* 后面可以多带几个数（比如楼顶的高度），只看前两个 */
/** 一块地，加上它上面的东西最高到哪：[x, z, 顶]。空地和小绿地的顶就是地面那块板 */
export type Lot = readonly [number, number, number];

/** 点中的方块离地块中心这么近（米）才算点中了这块地上的楼：那四种楼的主体都正好摆在地块中心，屋顶上的水箱、门口的招牌是偏着放的 */
export const LOT_NEAR = 2;
/** (x, z) 落在哪块地上；不在任何一块地的中心附近就是 null。地块之间至少隔 24 米，所以最多只有一块对得上 */
export function lotOf<T extends LotXZ>(lots: readonly T[], x: number, z: number): T | null {
  for (const l of lots) if (Math.hypot(l[0] - x, l[1] - z) <= LOT_NEAR) return l;
  return null;
}

/** 这块地在哪一格。Inside.id 里写的是取整以后的中心（t:x:z），门牌是从 id 算的，所以这里也先取整，两边才是同一格 */
export const lotCell = (x: number, z: number): [number, number] => towerCell(Math.round(x), Math.round(z));
/** 这块地上那栋楼的门牌：t.格子x.格子z。和 whereKey({ id: 't:取整的x:取整的z' }) 给的一样 */
export const lotKey = (x: number, z: number): string => { const [cx, cz] = lotCell(x, z); return `t.${cx}.${cz}`; };
const cellNo = (x: number, z: number): number => { const [cx, cz] = lotCell(x, z); return cz * CELLS_X + cx; };

/**
 * 有没有两块地落进了同一格（那样两栋楼会是同一个门牌、同一种装扮）。返回撞在一起的每一对在 lots 里排第几：[先占的, 后来的]；没有就是空的。
 * 按算术不会有（两块地至少在一个方向上隔 25.4 米，取整以后还有 24.4 米，比 24 米的格子大）；CityMap.tsx 在开发模式下拿真的地块再查一遍。
 */
export function sameCell(lots: readonly LotXZ[]): [number, number][] {
  const seen = new Map<number, number>(), out: [number, number][] = [];
  lots.forEach(([x, z], i) => { const k = cellNo(x, z), first = seen.get(k); if (first === undefined) seen.set(k, i); else out.push([first, i]); });
  return out;
}

const R = (kind: RoomRef['kind'], v?: string): RoomRef => (v ? { kind, v } : { kind });
/* 公司的名字里带什么字，就是哪一种办公室：做软件的进去是工位和白板，做基金的是行情屏，做外贸的是样品架，做直播的是直播间，做设计的是设计工作室，做生物的是实验室。从上往下，先中先用 */
const OFFICE_RULES: [RegExp, RoomRef][] = [
  [/Design|Architecture/, R('studio', 'design')], [/Bio/, R('workshop', 'lab')], [/Tech|Software|Data|Robot|Microelectronics|Sensor|Network|Interactive/, R('office', 'tech')], [/Capital|Fund/, R('office', 'finance')], [/Supply Chain|Cross-?Border|Shipping|Trading|Trade|Logistics/, R('office', 'trade')], [/Live|Stream/, R('office', 'ecom')],
];
/** 这家公司进去是哪一种办公室；名字里看不出行当的是普通办公室 */
export function officeOf(company: string): RoomRef { for (const [re, r] of OFFICE_RULES) if (re.test(company)) return r; return R('office'); }

/** 街边小店轮着是这六种（标题就写这个）；厂房轮着是这两种。每一行：标题、屋子、顶上那一条的小字 */
export const TOWER_SHOPS: readonly (readonly [string, RoomRef, string])[] = [
  ['Corner Store', R('shop'), 'Buy a bottle of water and chat with the owner'], ['Fruit Shop', R('shop', 'fruit'), 'Pick out some fruit and chat with the owner'], ['Pharmacy', R('shop', 'pharmacy'), 'The everyday medicines are behind the counter. Ask the clerk for what you need'],
  ['Clothing Store', R('shop', 'clothes'), 'Come in, look at the clothes and chat with the owner'], ['Souvenir Shop', R('shop', 'gift'), 'Pick out a souvenir and chat with the owner'], ['Hardware Store', R('shop', 'hardware'), 'Screws, light bulbs, power bars: ask the owner for what you need'],
];
export const TOWER_WORKS: readonly (readonly [string, RoomRef, string])[] = [['Electronics Factory', R('factory'), 'Machines are humming on the shop floor'], ['Auto Parts Plant', R('factory', 'parts'), 'The stamping press comes down again and again, and parts come out by the bin']];

/**
 * 大地图上一栋普通的楼进去是什么样。what 是 CityMap 按高矮胖瘦分出来的那四种（写字楼、居民楼、厂房、街边小店），x、z 是地块的中心。
 * 写字楼：公司名照旧（venues.ts 的 companyAt，同一栋楼每次进去是同一家），屋子跟着公司的行当走，名字和屋子对得上；
 * 街边小店、厂房：按格子轮着来，隔壁两块地多半不是同一种；居民楼：有信报箱、保安亭、人行闸的居民楼大堂（lobby/home），别的叫法还是原来那间大堂。永远不给“人家”——那是带院子的小楼才有的。
 */
export function towerRoom(what: string, x: number, z: number): { room: RoomRef; title: string; sub: string } {
  const [cx, cz] = lotCell(x, z);
  if (what === 'Office Tower') { const title = companyAt(x, z); return { room: officeOf(title), title, sub: 'A company in the office tower · come take a look' }; }
  if (what === 'Factory') { const [title, room, sub] = TOWER_WORKS[(cx + cz) % TOWER_WORKS.length]; return { room, title, sub }; }
  if (what === 'Street shop') { const [title, room, sub] = TOWER_SHOPS[(cx + cz * 2) % TOWER_SHOPS.length]; return { room, title, sub }; }
  return { room: R('lobby', what === 'Apartment block' ? 'home' : undefined), title: what, sub: 'Come in, rest your feet and chat with the people inside' };
}

/** 大地图上攒在一起画的那些方块里的一个：中心在哪、多大（CityMap.tsx 的 FI） */
type Block = { readonly p: readonly [number, number, number]; readonly s: readonly [number, number, number] };
/**
 * 每块地上的东西最高到哪：把地图上所有摆在某块地中心的方块（地面那块板、楼的主体、楼顶的机房、小房子的尖顶）量一遍，取最高的顶。
 * “几人在线”的小牌挂在楼顶上面，得知道每栋楼多高；楼高是 CityMap 盖楼的时候随手抽的，没有单独记，所以盖完以后回头量——不碰那串随机数。
 * 铺在底图上的（路面，键以 base: 开头）和贴地的影子不量。返回的顺序和 lots 一样。
 */
export function lotTops(lots: readonly LotXZ[], groups: Readonly<Record<string, readonly Block[] | undefined>>): Lot[] {
  const at = new Map<number, number>(), top = lots.map(() => 0);
  lots.forEach(([x, z], i) => { const k = cellNo(x, z); if (!at.has(k)) at.set(k, i); });
  for (const [key, items] of Object.entries(groups)) {
    if (!items || key.startsWith('base:') || key === 'shadow') continue;
    for (const it of items) {
      const x = it.p[0], z = it.p[2];
      /* 先按格子找到附近的那块地，再量远近：一万多个方块不用挨个去比一千多块地。方块可能正好在格子的边上，所以四个角各看一眼 */
      for (const dx of [-LOT_NEAR, LOT_NEAR]) for (const dz of [-LOT_NEAR, LOT_NEAR]) {
        const i = at.get(cellNo(x + dx, z + dz)); if (i === undefined || Math.hypot(lots[i][0] - x, lots[i][1] - z) > LOT_NEAR) continue;
        top[i] = Math.max(top[i], it.p[1] + it.s[1] / 2);
      }
    }
  }
  return lots.map(([x, z], i) => [x, z, top[i]] as const);
}
/** 门牌 → 那块地。服务器报回来的是“哪个门牌里几个人”，小牌要挂到那栋楼上，得从门牌找回地块。两块地撞了同一个门牌的话（按算术不会）先到的算 */
export function lotIndex(lots: readonly Lot[]): Map<string, Lot> {
  const m = new Map<string, Lot>(); for (const l of lots) { const k = lotKey(l[0], l[1]); if (!m.has(k)) m.set(k, l); }
  return m;
}

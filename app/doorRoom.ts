// 门上的招牌也算数：一个场所挂在好几条街、好几个门上，门上的招牌说得比场所更细的（“小餐馆”挂着“布罗德维尤鱼丸 · 粉面”），进去的屋子跟招牌走。
// 为什么要有这张表：屋子原来只看场所编号（venues.ts 的 PLACE_ROOM），同一个“小餐馆”在十几条街上挂着不同的招牌，进去全是同一间快餐店。
// 只换屋子：卡、菜单、店员、门牌都不变；屋里顶上那一条的名字也不变，只有名字明显不对的门才在表里写 title。
// 只看街上挂着场所的门：地标、立牌、只能从别的屋里走进去的、上班换了屋子的都没有门上的招牌，不归这张表管（placeInside.ts 照这个规矩调它）。
// 纯数据：只引 venues.ts 的类型。venues.ts 反过来要引这张表（门才进得去的屋子也要进 ROOM_REFS，让严格的测试逐间查到），引它的值就成环了。测试见 doorRoom.test.ts。
import type { RoomKind, RoomRef } from './venues';

/* 和 venues.ts 里那个 R 一样的写法：没有变体就不写 v，和 PLACE_ROOM 里的屋子长得一模一样，比较的时候才对得上 */
const R = (kind: RoomKind, v?: string): RoomRef => (v ? { kind, v } : { kind });

/** 一行：这个场所的门，招牌里有这几个字，进去就是这间屋子。d：只在这个片区算；title：屋里顶上那一条换成这个名字（只给“名字明显不对”的门用） */
export type DoorRule = [place: string, sign: RegExp, room: RoomRef, d?: string, title?: string];
/* 同一个场所、同一个片区里，两行不许都对上同一块招牌（测试逐个门查），所以行的先后不影响结果 */
export const DOOR_RULES: DoorRule[] = [
  /* The Port Lands' congee door, the Distillery's rice-roll door and St. Lawrence Market's roast-meat-rice door are gone with the Toronto street rebuild (those streets have chowder, a bistro, peameal bacon now): their three rows were removed */
  ['store', /Souvenir|Local Treats/, R('shop', 'gift')], ['dutyfree', /Cosmetics|Skincare/, R('shop', 'cosmetics')],
  ['fishmkt', /Dried Seafood|Dried Goods/, R('shop', 'dried')], ['store', /Swimwear|Swim Ring/, R('shop', 'beach')],
  ['tea', /Dessert|Sweet Soup/, R('cafe', 'dessert')],
  ['eat', /Coconut Chicken/, R('eatery', 'hotpot')], ['chaa', /Roast Meat|BBQ Meat|Roast Beef/, R('eatery', 'roast')], /* 市中心、黑溪、圣劳伦斯的“小餐馆”和奥特莱斯的“茶餐厅”门上挂着这几个字，进去是 rooms/dishRooms.ts 的三间 */
  ['tea', /Folk Songs/, R('cafe', 'teahouse')], /* a tea room with live folk songs is the teahouse with a stage (no street has that sign any more: Unionville's is "Tea Room · Cream Tea & Scones" now) */
  /* 2026-11-27, the sixty places: no two doors open the same room. Unionville's cream-tea room is the bright room with small round tables; the Distillery's pour-over café the one with books and pictures;
     the three restaurants called "Family Restaurant" each get the kitchen their sign names — steamers for the momo house, round tables and dim sum carts in Chinatown, the charcoal grill for the kebab house */
  ['tea', /Cream Tea/, R('cafe', 'dessert'), undefined, 'Tea Room'], ['cafe', /Pour-Over/, R('cafe', 'art'), undefined, 'Pour-Over Coffee'],
  ['eat', /Momo/, R('eatery', 'steam'), undefined, 'Momo House'], ['eat', /Dumplings/, R('eatery', 'tearoom'), undefined, 'Dumpling House'], ['eat', /Kebab|Biryani/, R('eatery', 'bbq'), undefined, 'Kebab House'],
  /* 指到现成就对的屋子：鱼丸粉面、小印度的牛肉粿条、奥特莱斯的车仔面都是面馆。太古广场也有一家牛肉粿条，归太古广场那份方案，所以那一行写了片区。
     黑溪的“手冲咖啡”、皮克灵的“接驳大巴 · 法国人湾”原来也在这张表里，可只换屋子不换卡：按钮、名字牌、菜单、招的工还是奶茶店、地铁站的。
     现在那两栋楼挂的就是该挂的场所（layouts.ts：咖啡馆 cafe、接驳大巴站 shuttle），用不着这张表了 */
  ['eat', /· Noodles/, R('eatery', 'noodle')], ['chaa', /Cart Noodles|Cart Noodle|Noodle Bowl/, R('eatery', 'noodle')],
  /* Buffalo's "Diner · Burgers & Shakes" hangs on the same place as the old Hong Kong diner (the card is "All-Day Diner" now), whose room is a cha chaan teng:
     the burger-counter room is the closest thing to an American diner the game has, so that door opens it instead */
  /* 2026-11-27: that row is gone — with the sixty places the Momo House in Parkdale took a room of the same family (counter, red stools), and no two doors may look alike. The diner is back in the room with the green booths and the bakery case */
  /* The door signed "Union Station →" in St. Lawrence opens the station concourse (departure board, ticket gates), not the same border hall as the bus stop in Buffalo */
  ['port', /Union Station/, R('hall', 'luohu')],
];

/**
 * 这个门（场所 + 门上的招牌 + 片区）对上了哪一行；对不上是 null，照旧用 PLACE_ROOM。没有招牌的（立牌、地标、屋里走进去的）一律 null。
 * 用 search 不用 test：规则要是带了 g，test 会记着上一次查到哪，同一块招牌问两次答案不一样。
 */
export function roomOfDoor(place: string, sign: string | undefined, d: string): { room: RoomRef; title?: string } | null {
  if (!sign) return null;
  for (const [p, re, room, only, title] of DOOR_RULES) if (p === place && (!only || only === d) && sign.search(re) >= 0) return title ? { room, title } : { room };
  return null;
}

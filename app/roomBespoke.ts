// 点了名的地方（湖滨大厦的大堂、物业服务中心、芬治总站……）：大件不按编号挑，换成一件全城只此一件的招牌件。
// 为什么单放一个文件：装扮（roomDress.ts）只管“照这张表换”，表里写哪几处、各用哪一件是另一件事，分开以后两边各改各的。
// 键是这栋楼的门牌（buildings.ts 的 whereKey，例如 'p.pingan.trip_pingan.0'），值里的 big 是招牌件的编号（roomProps.ts 的 SIGN_PROPS，例如 'sig_tickets'）。
// 规矩（roomBespoke.test.ts 查）：每个门牌都真的在名单里；每件招牌件只用一次。门牌写错了、编号不是招牌件，装扮就当这一行不存在，照编号摆普通的大件。
// 2026-11-27：原定 8 处，只填了 4 处。另外 4 处（平安的观光层售票台、港堡的旋转餐厅指示牌、联合车站的问询台、于人村小火车站的老式售票亭）
// 按 spec-match.md 第六节第 5 条拿掉了：那几栋楼换成了自己手搭的屋子（M3 的观光层售票大厅、八十年代大堂，M7 的联合车站候车大厅、小火车站），
// 屋里本来就有售票台、旋转餐厅专梯和模型、问询处、站房的售票窗，再摆一件同样的东西是重样，还会让人以为屋里有两个售票的地方。
// 招牌件本身还留在 roomProps.ts 的库里，以后哪栋楼用得上再写一行。
// 2026-11-27 下午：太古广场六栋档口楼各添一件（领队看画面：六间都是「墙边一台饮水机，花架上垂着绿萝」）。每件是这一栋本来就卖、屋里又还没有的东西，
// 摆上去这间屋只会更像它自己：锦绣的仪器推车、华强电子世界的监控样机架、二手手机的老手机陈列柜、数码广场的环形补光灯、远望的人形机器人、无人机那一栋的航拍灯箱。
// 四栋没挂场所的楼（华强电子世界、远望、数码广场、无人机）门牌是“街上第几栋”（s.hqb.3 这样），楼的顺序变了这里要跟着改：roomBespoke.test.ts 按招牌件记着的楼名逐栋核对。

/** 一处点了名的地方：big 是顶替大件的那件招牌件的编号 */
export interface Bespoke { big: string }

/** 门牌 → 这栋楼的招牌件。没写的楼照编号走。不冻住：roomDress.test.ts 要临时往里写一行试接线 */
export const BESPOKE: Record<string, Bespoke> = {
  /* 2026-11-27, the sixty places (budget.ts): only the two Pacific Mall doors that can still be entered stay on the table. The other eight rows pointed at
     buildings that are no longer on the list (retired landmarks tencent / skycity / estate, the closed Finch Station door, and the four sign-only Pacific Mall
     wings s.hqb.3 / .4 / .8 / .10) and were removed: sig_trophy, sig_globe, sig_keys, sig_clock, sig_cams, sig_robot, sig_ringlight, sig_aerial stay in the
     SIGN_PROPS library (roomProps.ts), unused for now, like the four dropped earlier. */
  'p.hqb.market.0': { big: 'sig_scope' } /* 锦绣电子市场：推车上的示波器亮着 */,
  'p.hqb.phones.0': { big: 'sig_oldphones' } /* 二手手机档口：柜子里摆满老款手机 */,
};

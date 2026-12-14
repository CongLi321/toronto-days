// 家里给的不算：每种出身开局时家里给了多少钱。
// “第一桶金”“十万元户”这两张成就要减掉它，只算自己挣的——不然抽到家里有矿的人一落地身家就过万，成就白拿，对别人不公平。
// 白手起家和老存档（没有出身）减的是 0，结果和原来一样。
import { originOf } from './origins';

/** 这种出身开局时家里给的钱：家里直接给一笔的（有点底、有矿）就是那一笔；自己选落脚点的，是落脚点的钱之外家里多给的那部分（应届生的生活费）。认不出的出身算 0 */
export function headStart(id: string): number { const o = originOf(id); return o ? Math.max(0, o.cash ?? o.cashAdd) : 0; }

// Record the actual family contribution once at creation. Older saves predate
// that field and received the original grants, even if the draw changes again.
export function receivedGrant(s: { origin: string; familyGrant?: number | null }): number {
  if (s.familyGrant != null) return s.familyGrant;
  switch (s.origin) {
    case 'grad': return 2000;
    case 'rich': return 8000;
    case 'wealthy': return 30000;
    default: return 0;
  }
}

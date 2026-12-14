// 街上的人说什么：每个片区自己写的那几句（data.ts 的 NPC_LINES），加上语料包里放在这个片区合适的原创台词。
import { corpusLines } from './corpus';
import { DISTRICTS, NPC_LINES, type DistrictId } from './data';

const cache = new Map<string, string[]>();
/** 这个片区的路人会说的话 */
export function streetLines(district: DistrictId): string[] {
  const hit = cache.get(district); if (hit) return hit;
  const own = NPC_LINES[district] || [], extra = corpusLines(district).map((d) => d.text).filter((t) => !own.includes(t));
  const all = [...own, ...extra]; cache.set(district, all); return all;
}

/** Replies from the people met on a street use that same neighbourhood and its dialogue. */
export function streetReply(text: string, district: DistrictId, localLine: string): string {
  if (/\b(where (was that|did we meet)|what neighbou?rhood)\b/i.test(text)) return `We met in ${DISTRICTS[district].name}.`;
  if (/\b(thanks|thank you)\b/i.test(text)) return "You're welcome!";
  if (/^(hi|hey|hello|yo)[!. ?]*$/i.test(text)) return 'Hey, good to hear from you!';
  return localLine;
}

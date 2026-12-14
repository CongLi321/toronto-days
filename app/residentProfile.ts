// 居民资料卡上的几样内容（纯算术，能单独测）：和这个人有多熟、他常去哪。
import { DISTRICTS } from './data';
import { RESIDENT_COUNT, type Resident } from './residents';
import { SPOTS } from './spots';

type Turn = { role: 'user' | 'assistant' | 'note'; content: string };
/** 熟悉度的几档：聊成了多少句（TA 真回了你的才算；你说了 TA 没接话的不算）算哪一档。只看真的聊天记录，不编数字 */
export const FAMILIAR: [number, string][] = [[0, 'Haven\'t talked'], [1, 'Familiar face'], [3, 'Acquainted'], [8, 'Get along'], [20, 'Old friends'], [50, 'Old friend']];
/** 和这个人有多熟：返回叫法，和五格里亮几格 */
export function familiarity(turns: readonly Turn[]): { label: string; lit: number } {
  /* 你说一句、TA 回了算一句（TA 把一段话拆成几条发，也只算一句） */
  let n = 0, open = false; for (const t of turns) { if (t.role === 'user') open = true; else if (t.role === 'assistant' && t.content.trim() && open) { n++; open = false; } }
  let lit = 0;
  for (let k = 0; k < FAMILIAR.length; k++) if (n >= FAMILIAR[k][0]) lit = k;
  return { label: FAMILIAR[lit][1], lit };
}
/** 这个人常去的几个地方的名字。街上的 300 位才有；楼里的人不怎么出门，是空的 */
export function hauntNames(r: Resident, max = 3): string[] {
  if (r.i >= RESIDENT_COUNT) return [];
  return r.haunts.map((id) => DISTRICTS[id]?.name || (SPOTS as Record<string, { name: string } | undefined>)[id]?.name || '').filter(Boolean).slice(0, max);
}

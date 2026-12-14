// 街坊回不回话：不是每个人都回，也不是每一句都回（主人 2026-11-27 定的：“不一定所有人都回复”）。
// 话多的、热心的差不多句句回；话少的、慢热的经常不接话，熟了以后才放得开；另有大约八分之一的人不太理生人。
// 半夜多半不回，上班的钟点手上有活、回得少一点。没回的那一句不去调模型（也就不花钱）。
// 掷骰子用的是“谁、哪一天、第几句”算出来的数：同样的情况结果一样，所以能测，界面重画也不会变卦。
import type { Resident } from './residents';

/** 一串字 → 0 到 1 之间一个固定的数 */
export const hash01 = (s: string): number => { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return ((h >>> 0) % 100000) / 100000; };

/** 脾气 → 平时十句里大概回几句（按 residents.ts 里那十二种脾气的头两个字认） */
const BY_TEMPER: [string, number][] = [['Chatty', 0.95], ['Helpful', 0.93], ['Nosy', 0.92], ['Loves a joke', 0.9], ['Sarcastic', 0.88], ['Impatient', 0.85], ['Practical', 0.8], ['A bit artsy', 0.72], ['By the book', 0.7], ['Easygoing', 0.62], ['Slow to warm up', 0.5], ['Quiet', 0.45]];
/** 认不出脾气的人按这个数算 */
export const CHAT_DEFAULT = 0.78;
/** 不太理生人的人，最多回这么多 */
export const ALOOF_MAX = 0.3;
/** 这个人平时爱不爱搭话（0–1） */
export function chattiness(r: Pick<Resident, 'id' | 'temper'>): number {
  let p = CHAT_DEFAULT; for (const [k, v] of BY_TEMPER) if (r.temper.includes(k)) { p = v; break; }
  if (hash01(r.id + ':aloof') < 0.125) p = Math.min(p, ALOOF_MAX);
  return p;
}
/** 这一句有多大可能回。known = 和这个人有多熟（0–5 格）；hour = 现在几点（0–24） */
export function replyChance(r: Pick<Resident, 'id' | 'temper'>, known: number, hour: number): number {
  let p = chattiness(r);
  /* 熟了以后好说话：本来就话少、不理生人的，熟一格涨得多 */
  p += Math.max(0, Math.min(5, Math.floor(known) || 0)) * (p < 0.6 ? 0.09 : 0.02);
  if (hour >= 0 && hour < 6) p -= 0.25; else if ((hour >= 9 && hour < 12) || (hour >= 14 && hour < 18)) p -= 0.08;
  return Math.max(0.1, Math.min(0.98, p));
}
/** 这一句回不回。key = 哪一天、第几句（掷骰子用） */
export function willReply(r: Pick<Resident, 'id' | 'temper'>, known: number, hour: number, key: string): boolean { return hash01(r.id + '|' + key) < replyChance(r, known, hour); }

const NIGHT = ['It\'s late. They yawn and don\'t reply', 'They can barely keep their eyes open and wave you off'];
const BUSY = ['They\'re busy with something and don\'t get back to you', 'They check the time and hurry off', 'They take a call and give you a nod'];
const PLAIN = ['They smile at you but don\'t reply', 'They have earbuds in and don\'t seem to hear you', 'They glance at you and say nothing', 'They\'re busy texting and don\'t notice you', 'They nod and walk away'];
/** 没回的时候，聊天窗里那一行小字（半夜、上班的钟点、平时，说法不一样） */
export function silentNote(r: Pick<Resident, 'id'>, hour: number, key: string): string {
  const pool = hour >= 0 && hour < 6 ? NIGHT : (hour >= 9 && hour < 12) || (hour >= 14 && hour < 18) ? [...BUSY, ...PLAIN] : PLAIN;
  return pool[Math.floor(hash01(r.id + '#' + key) * pool.length) % pool.length];
}
/** 所有可能出现的小字（测试用） */
export const SILENT_NOTES: readonly string[] = [...NIGHT, ...BUSY, ...PLAIN];

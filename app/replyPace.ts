// 街坊回话的节奏（主人 2026-11-27：“回复得太快了，根本不像真人”）。
// 以前是你的话一发出去，回话立刻一个字一个字冒出来。现在照人的样子来：
//   先过一小会儿（看到你的话、回过神）→ 出现“正在打字”的小点点 → 按字数打一阵 → 一条发出来；
//   话长一点的，拆成两三条分开发，中间停一下；每条末尾的句号去掉（聊天的人不怎么打句号）。
// 性子急的人手快，慢热、佛系的人慢。每次上下浮动两成，不会回回一个节拍。这里只算时间和怎么拆，等和显示在 residentChat.ts。
import { hash01 } from './replyOdds';
import type { Resident } from './residents';

/** 脾气 → 手脚快慢（1 = 一般；小于 1 快，大于 1 慢），按 residents.ts 里那十二种脾气的头几个字认 */
const PACE: [string, number][] = [['Impatient', 0.68], ['Chatty', 0.82], ['Loves a joke', 0.88], ['Sarcastic', 0.9], ['Helpful', 0.92], ['Nosy', 0.92], ['Practical', 1], ['By the book', 1.12], ['Quiet', 1.15], ['A bit artsy', 1.18], ['Slow to warm up', 1.25], ['Easygoing', 1.32]];
export function paceOf(r: Pick<Resident, 'temper'>): number { for (const [k, v] of PACE) if (r.temper.includes(k)) return v; return 1; }
const clamp = (v: number, lo: number, hi: number) => Math.round(Math.max(lo, Math.min(hi, v)));
/** 上下浮动两成（0.8–1.2）：key 掷骰子 */
const jitter = (key: string) => 0.8 + hash01(key) * 0.4;
const len = (s: string) => [...s].length;

// CJK characters typically take several keystrokes in an input method. These timings
// are game settings; each resident also keeps their own typing speed.
const cjkCount = (text: string) => (text.match(/[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Hangul}]/gu) || []).length;
export function readMs(text: string, pace: number, key: string): number {
  return clamp((1450 + len(text) * 36 + cjkCount(text) * 55) * pace * jitter(key + ':r'), 1200, 6500);
}
export function typeMs(text: string, pace: number, key: string): number {
  const punctuation = (text.match(/[,.!?;:，。！？；：]/g) || []).length;
  const duration = 1050 + len(text) * 215 + cjkCount(text) * 255 + punctuation * 230;
  return clamp(duration * (0.5 + pace / 2) * jitter(key + ':t'), 1700, 40000);
}
export const gapMs = (pace: number, key: string): number => clamp(1450 * pace * jitter(key + ':g'), 850, 2300);
/** TA 不接话的时候，过多久才看得出来（毫秒） */
export const ignoreMs = (pace: number, key: string): number => clamp(1500 * pace * jitter(key + ':i'), 1000, 2800);

/** 这么短的话不拆 */
export const SPLIT_OVER = 22;
/** 把一段回话拆成一条、两条，最多三条消息：在句号、问号、感叹号后面断开；每条末尾的句号去掉。不改字，不调顺序 */
const sentenceBreaks = typeof Intl.Segmenter === 'function' ? new Intl.Segmenter('en', { granularity: 'sentence' }) : null;
export function splitReply(text: string, max = 3): string[] {
  const clean = text.trim(); if (!clean) return [];
  const trimDot = (s: string) => s.trim().replace(/。+$/, '');
  if (len(clean) <= SPLIT_OVER) return [trimDot(clean) || clean];
  const sentences = sentenceBreaks ? Array.from(sentenceBreaks.segment(clean), part => part.segment) : [clean];
  if (sentences.length < 2) return [trimDot(clean) || clean];
  const total = len(clean), want = Math.min(max, sentences.length, total > 60 ? 3 : 2), target = total / want;
  const parts: string[] = []; let cur = '';
  sentences.forEach((s, k) => {
    cur += s; const left = sentences.length - k - 1, need = want - parts.length - 1;
    /* 这一条够长了、后面的句子也还够分：断开。留给后面的句子不能比还要发的条数少 */
    if (need > 0 && left >= need && !/\b(?:St|Dr|Mr|Mrs|Ms)\.\s*$/i.test(cur) && (len(cur) >= target * 0.8 || left === need)) { parts.push(cur); cur = ''; }
  });
  if (cur) parts.push(cur);
  /* 太短的一条（不到五个字）并到前一条去，免得冒出一条只有“嗯。”的消息 */
  const out: string[] = []; for (const p of parts) { if (out.length && len(p.trim()) < 5) out[out.length - 1] += p; else out.push(p); }
  return out.map(trimDot).filter(Boolean);
}

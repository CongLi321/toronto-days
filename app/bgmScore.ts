// 背景音乐的谱子。纯数据，不碰浏览器的声音接口，所以能单独测（bgmScore.test.ts）；真正出声在 sfx.ts。
//
// 一段 16 小节、每分钟 120 拍的轻快循环（一圈 32 秒），C 大调：
//   和弦   A（C G Am F）· A'（C G F G）· B（F G Em Am）· A''（F G C C）
//   鼓     底鼓踩 1、3 拍，拍手在 2、4 拍，镲打八分音符；每八小节的最后一小节多拍一下
//   贝斯   在根音、五度、八度之间跳
//   和弦   像扫小吉他那样的短音，切在每一拍的后半拍
//   旋律   木琴音色，基本只用五声音阶（do re mi sol la），每小节的第一个音都落在和弦里
// 以前那一版是每分钟 74 拍的慢板，没有鼓，听着发闷；这一版快了六成多。

/** 每分钟多少拍 */
export const BGM_BPM = 120;
/** 一小节分成多少格（十六分音符） */
export const STEPS_PER_BAR = 16;
/** 一圈多少小节 */
export const BGM_BARS = 16;
/** 一圈多少格 */
export const BGM_STEPS = STEPS_PER_BAR * BGM_BARS;
/** 一格多少秒 */
export const STEP_SECS = 60 / BGM_BPM / 4;

export type Chord = 'C' | 'G' | 'Am' | 'F' | 'Em';
/** 每个和弦：贝斯的根音，和切在后半拍的那三个音（都是 MIDI 音高，60 = 中央 C） */
export const CHORDS: Record<Chord, { root: number; stab: [number, number, number]; major: boolean }> = {
  C: { root: 48, stab: [60, 64, 67], major: true },
  G: { root: 43, stab: [59, 62, 67], major: true },
  Am: { root: 45, stab: [60, 64, 69], major: false },
  F: { root: 41, stab: [60, 65, 69], major: true },
  Em: { root: 40, stab: [59, 64, 67], major: false },
};
/** 每小节是哪个和弦 */
export const PROGRESSION: Chord[] = ['C', 'G', 'Am', 'F', 'C', 'G', 'F', 'G', 'F', 'G', 'Em', 'Am', 'F', 'G', 'C', 'C'];

/** 旋律：每小节 8 个八分音符，0 是空拍 */
export const LEAD: number[][] = [
  [76, 79, 0, 76, 81, 79, 0, 0], // C   mi sol · mi la sol
  [74, 79, 0, 74, 76, 74, 0, 71], // G   re sol · re mi re · si
  [72, 76, 0, 72, 81, 79, 76, 0], // Am  do mi · do la sol mi
  [81, 0, 84, 81, 79, 0, 0, 0], // F   la · do' la sol
  [76, 79, 0, 76, 81, 79, 0, 84], // C   头一句再来一遍，句尾往上一挑
  [86, 0, 83, 79, 0, 74, 79, 0], // G
  [81, 84, 0, 81, 77, 81, 0, 0], // F
  [79, 0, 83, 86, 0, 0, 79, 81], // G   两个音带进下一段
  [84, 0, 81, 84, 0, 81, 77, 0], // F   中段：一问
  [83, 0, 79, 83, 0, 79, 74, 0], // G   一答（低一个音，同一个节奏）
  [79, 0, 76, 79, 83, 0, 79, 0], // Em
  [81, 0, 84, 88, 0, 84, 81, 0], // Am  爬到最高的 mi
  [81, 84, 0, 81, 77, 0, 81, 0], // F   收：回到头一句的节奏
  [79, 83, 0, 79, 86, 0, 83, 0], // G
  [84, 0, 79, 76, 79, 0, 84, 0], // C
  [88, 0, 0, 84, 0, 0, 0, 0], // C   落在 do 上，喘口气再从头来
];

/** 贝斯在一小节里哪几格出声：离根音几个半音、响几格 */
const BASS: Record<number, [number, number]> = { 0: [0, 3], 6: [0, 2], 8: [7, 3], 12: [12, 2], 14: [7, 2] };

export type HitKind = 'kick' | 'clap' | 'hat' | 'open' | 'bass' | 'stab' | 'lead';
/** 一个要出的声：哪种乐器、音高（鼓没有音高，是 0）、响几格、多大声 */
export interface Hit { kind: HitKind; midi: number; len: number; vol: number }

/** 第 step 格上要出哪些声。step 可以一直往上数，自己会绕回开头 */
export function hitsAt(step: number): Hit[] {
  const s = ((Math.floor(step) % BGM_STEPS) + BGM_STEPS) % BGM_STEPS, bar = Math.floor(s / STEPS_PER_BAR), pos = s % STEPS_PER_BAR;
  const ch = CHORDS[PROGRESSION[bar]], out: Hit[] = [], fill = bar % 8 === 7;
  // 鼓
  if (pos === 0 || pos === 8 || (pos === 10 && bar % 2 === 1)) out.push({ kind: 'kick', midi: 0, len: 2, vol: 0.5 });
  if (pos === 4 || pos === 12 || (fill && pos === 14)) out.push({ kind: 'clap', midi: 0, len: 1, vol: 0.24 });
  if (pos % 2 === 0) out.push(pos === 14 && bar % 4 === 3 ? { kind: 'open', midi: 0, len: 1.5, vol: 0.07 } : { kind: 'hat', midi: 0, len: 0.5, vol: pos % 4 === 2 ? 0.08 : 0.05 });
  // 贝斯
  const b = BASS[pos]; if (b) out.push({ kind: 'bass', midi: ch.root + b[0], len: b[1], vol: 0.26 });
  // 后半拍的短和弦
  if (pos % 4 === 2) for (const n of ch.stab) out.push({ kind: 'stab', midi: n, len: 1.5, vol: 0.06 });
  // 旋律
  if (pos % 2 === 0) { const n = LEAD[bar][pos / 2]; if (n) out.push({ kind: 'lead', midi: n, len: 3, vol: 0.2 }); }
  return out;
}
/** MIDI 音高换成频率（赫兹） */
export const midiHz = (midi: number) => 440 * Math.pow(2, (midi - 69) / 12);

// 背景音乐的谱子：我听不到声音，所以把“轻快、不刺耳”能写成规则的部分写成规则来查。
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BGM_BARS, BGM_BPM, BGM_STEPS, CHORDS, LEAD, PROGRESSION, STEPS_PER_BAR, STEP_SECS, hitsAt, midiHz } from './bgmScore';

const pc = (n: number) => ((n % 12) + 12) % 12;
const MAJOR = [0, 2, 4, 5, 7, 9, 11], PENTA = [0, 2, 4, 7, 9];
const bars = Array.from({ length: BGM_BARS }, (_, b) => b), steps = Array.from({ length: STEPS_PER_BAR }, (_, p) => p);
const at = (bar: number, pos: number) => hitsAt(bar * STEPS_PER_BAR + pos);

test('速度：比原来的慢板（74 拍）快得多，一圈半分钟上下', () => {
  assert.ok(BGM_BPM >= 112 && BGM_BPM <= 132, '每分钟 ' + BGM_BPM + ' 拍');
  assert.ok(BGM_BPM / 74 > 1.5);
  assert.equal(BGM_STEPS, STEPS_PER_BAR * BGM_BARS);
  const loop = BGM_STEPS * STEP_SECS; assert.ok(loop >= 24 && loop <= 40, '一圈 ' + loop + ' sec');
  assert.ok(Math.abs(midiHz(69) - 440) < 1e-9 && Math.abs(midiHz(60) - 261.6256) < 0.001);
});

test('和弦：每小节一个，大和弦占绝大多数，从 C 出发回到 C', () => {
  assert.equal(PROGRESSION.length, BGM_BARS);
  for (const c of PROGRESSION) assert.ok(CHORDS[c], c);
  assert.ok(PROGRESSION.filter((c) => CHORDS[c].major).length >= BGM_BARS * 0.7, '大和弦要占七成以上（小和弦多了就不欢快了）');
  assert.equal(PROGRESSION[0], 'C'); assert.equal(PROGRESSION[BGM_BARS - 1], 'C');
  for (const c of Object.values(CHORDS)) { for (const n of c.stab) assert.ok(MAJOR.includes(pc(n)) && n >= 57 && n <= 70); assert.ok(c.stab.some((n) => pc(n) === pc(c.root)), '短和弦里要有根音'); }
});

test('旋律：都在 C 大调里，基本是五声音阶，音区不低不尖，不和当下的和弦差半个音', () => {
  assert.equal(LEAD.length, BGM_BARS);
  const all: number[] = [];
  bars.forEach((b) => {
    assert.equal(LEAD[b].length, 8, `第 ${b + 1} 小节要有 8 个八分音符`);
    const tones = CHORDS[PROGRESSION[b]].stab.map(pc), notes = LEAD[b].filter((n) => n > 0);
    assert.ok(notes.length >= 2, `第 ${b + 1} 小节不能空着`);
    assert.ok(LEAD[b][0] > 0 && tones.includes(pc(LEAD[b][0])), `第 ${b + 1} 小节的第一个音要落在和弦里`);
    for (const n of notes) {
      assert.ok(n >= 71 && n <= 88, `音高 ${n} 出了舒服的音区`);
      assert.ok(MAJOR.includes(pc(n)), `音高 ${n} 不在 C 大调里`);
      for (const t of tones) { const d = pc(n - t); assert.ok(d !== 1 && d !== 11, `第 ${b + 1} 小节：${n} 和和弦里的音只差半个音，会刺耳`); }
      all.push(n);
    }
  });
  assert.ok(all.filter((n) => PENTA.includes(pc(n))).length / all.length >= 0.85, '五声音阶的音要占八成半以上');
  assert.ok(all.length / BGM_BARS >= 4, '平均每小节至少 4 个音（太稀就不跳了）');
  /* 相邻两个音不跳过一个八度（包括从最后一小节绕回开头） */
  for (let i = 0; i < all.length; i++) assert.ok(Math.abs(all[(i + 1) % all.length] - all[i]) <= 12);
  /* 不是一个小节翻来覆去：至少有 12 种不同的小节 */
  assert.ok(new Set(LEAD.map((b) => b.join(','))).size >= 12);
  /* 结尾落在主音 do 上 */
  assert.equal(pc(LEAD[BGM_BARS - 1].filter((n) => n > 0).pop()!), 0);
});

test('鼓：每小节底鼓在 1、3 拍，拍手在 2、4 拍，镲打满八分音符', () => {
  for (const b of bars) {
    const kinds = (pos: number) => at(b, pos).map((h) => h.kind);
    assert.ok(kinds(0).includes('kick') && kinds(8).includes('kick'));
    assert.ok(kinds(4).includes('clap') && kinds(12).includes('clap'));
    assert.ok(!kinds(4).includes('kick') && !kinds(12).includes('kick'));
    for (let pos = 0; pos < STEPS_PER_BAR; pos += 2) assert.ok(kinds(pos).some((k) => k === 'hat' || k === 'open'));
    for (let pos = 1; pos < STEPS_PER_BAR; pos += 2) assert.equal(at(b, pos).length, 0, '十六分音符的空当里不出声');
  }
});

test('贝斯和短和弦：贝斯只走和弦里的音；短和弦只切在后半拍', () => {
  for (const b of bars) {
    const c = CHORDS[PROGRESSION[b]], tones = c.stab.map(pc); let bass = 0;
    for (const pos of steps) for (const h of at(b, pos)) {
      if (h.kind === 'bass') { bass++; assert.ok(tones.includes(pc(h.midi)), `第 ${b + 1} 小节的贝斯 ${h.midi} 不在和弦里`); assert.ok(h.midi >= 40 && h.midi <= 60); }
      if (h.kind === 'stab') assert.equal(pos % 4, 2);
    }
    assert.ok(bass >= 4, '贝斯每小节至少动 4 下');
    assert.equal(at(b, 0).find((h) => h.kind === 'bass')?.midi, c.root, '每小节第一下是根音');
    for (const pos of [2, 6, 10, 14]) assert.equal(at(b, pos).filter((h) => h.kind === 'stab').length, 3);
  }
});

test('音量：同一格上一起出的声加起来不会爆；每个声都有长度和音量', () => {
  for (let s = 0; s < BGM_STEPS; s++) {
    const hits = hitsAt(s);
    for (const h of hits) { assert.ok(h.vol > 0 && h.vol <= 0.5 && h.len > 0 && h.len <= 4); assert.ok(h.midi === 0 || (h.midi >= 36 && h.midi <= 96)); }
    assert.ok(hits.reduce((a, h) => a + h.vol, 0) * 0.5 < 0.75, `第 ${s} 格太响`);
  }
});

test('绕圈：数过了头会回到开头，负数和小数也有结果', () => {
  for (const s of [0, 1, 37, 100, BGM_STEPS - 1]) { assert.deepEqual(hitsAt(s + BGM_STEPS), hitsAt(s)); assert.deepEqual(hitsAt(s + BGM_STEPS * 7), hitsAt(s)); }
  assert.deepEqual(hitsAt(-1), hitsAt(BGM_STEPS - 1)); assert.deepEqual(hitsAt(2.9), hitsAt(2));
  assert.ok(hitsAt(0).some((h) => h.kind === 'lead') && hitsAt(0).some((h) => h.kind === 'kick') && hitsAt(0).some((h) => h.kind === 'bass'));
});

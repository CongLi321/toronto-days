'use client';
import { STEP_SECS, hitsAt, midiHz, type Hit } from './bgmScore';
// 音效：用 WebAudio 现场合成的几个短音，不需要音频文件。
// 浏览器要求用户先点过页面才能出声，所以第一次点击时才真正启动。

let ctx: AudioContext | null = null;
let muted = false;
let interacted = false;
try { muted = typeof localStorage !== 'undefined' && localStorage.getItem('szlife3d_mute') === '1'; } catch { /* 忽略 */ }
const soundListeners = new Set<() => void>();
export function subscribeSound(listener: () => void) {
  soundListeners.add(listener);
  return () => { soundListeners.delete(listener); };
}
const notifySound = () => soundListeners.forEach(listener => listener());
export const isMuted = () => muted;
export function setMuted(m: boolean) { muted = m; try { localStorage.setItem('szlife3d_mute', m ? '1' : '0'); } catch { /* 忽略 */ } if (m) stopBgm(); else if (bgmOn) startBgm(); if (m) haltAmb(); else startAmb(); notifySound(); }

function ac(): AudioContext | null {
  if (muted || typeof window === 'undefined' || (typeof document !== 'undefined' && document.hidden)) return null;
  try {
    if (!ctx) {
      ctx = new (window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext)();
      ctx.addEventListener('statechange', () => {
        if (ctx?.state === 'running' && interacted && !muted) {
          if (bgmOn) startBgm();
          if (ambName) startAmb();
        }
      });
    }
    if (ctx.state === 'suspended') ctx.resume().catch(() => {});
    return ctx.state === 'running' ? ctx : null;
  } catch { return null; }
}

function tone(freq: number, at: number, dur: number, type: OscillatorType = 'sine', vol = 0.12, slide = 0) {
  const c = ac(); if (!c) return;
  const o = c.createOscillator(), g = c.createGain(); const t = c.currentTime + at;
  o.type = type; o.frequency.setValueAtTime(freq, t); if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), t + dur);
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.012); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(c.destination); o.start(t); o.stop(t + dur + 0.02);
}
export type Sfx = 'coin' | 'spend' | 'msg' | 'door' | 'ok' | 'bad' | 'ring' | 'horn';
export function sfx(name: Sfx) {
  switch (name) {
    case 'coin': tone(988, 0, 0.09, 'square', 0.07); tone(1319, 0.08, 0.22, 'square', 0.07); break;
    case 'spend': tone(520, 0, 0.1, 'triangle', 0.09, -180); break;
    case 'msg': tone(880, 0, 0.1, 'sine', 0.12); tone(1175, 0.11, 0.16, 'sine', 0.12); break;
    case 'door': tone(660, 0, 0.14, 'sine', 0.1); tone(523, 0.14, 0.2, 'sine', 0.1); break;
    case 'ok': tone(523, 0, 0.09, 'triangle', 0.1); tone(659, 0.09, 0.09, 'triangle', 0.1); tone(784, 0.18, 0.2, 'triangle', 0.1); break;
    case 'bad': tone(220, 0, 0.22, 'sawtooth', 0.06, -80); break;
    case 'horn': tone(392, 0, 0.26, 'square', 0.07); tone(494, 0, 0.26, 'square', 0.06); break; /* 路上的喇叭：两个音一起响 */
    case 'ring': for (let i = 0; i < 3; i++) { tone(1047, i * 0.36, 0.14, 'sine', 0.1); tone(1319, i * 0.36 + 0.15, 0.14, 'sine', 0.1); } break;
  }
}

// ── 背景音乐 ──
// 现场合成的一段轻快的循环，不需要音频文件：每分钟 120 拍，有鼓点、跳动的贝斯、切在后半拍的短和弦，上面一条木琴音色的旋律。
// 谱子（哪一格出什么声）在 bgmScore.ts，这里只管把每个声做出来。首次操作后播放；顶栏开关的选择记在本机。
let bgmOn = true;
try { if (typeof localStorage !== 'undefined') bgmOn = localStorage.getItem('szlife3d_bgm') !== '0'; } catch { /* 忽略 */ }
let bgmTimer: ReturnType<typeof setInterval> | null = null, bgmGain: GainNode | null = null, nextT = 0, step = 0;
/** 总音量（鼓、贝斯、和弦、旋律各自的音量乘上它） */
const BGM_VOL = 0.6;

/** 一个带音高的音：很快地响起来，再慢慢收掉 */
function voice(c: BaseAudioContext, out: AudioNode, freq: number, t: number, dur: number, type: OscillatorType, vol: number, attack: number) {
  const o = c.createOscillator(), g = c.createGain(); o.type = type; o.frequency.setValueAtTime(freq, t);
  g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + attack); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(out); o.start(t); o.stop(t + dur + 0.05);
}
/** 一秒钟的沙沙声（做镲和拍手用）。每个声音环境只造一次；用固定的随机数，离线渲染出来每次一样 */
const noiseBufs = new WeakMap<BaseAudioContext, AudioBuffer>();
function noiseBuf(c: BaseAudioContext): AudioBuffer {
  let b = noiseBufs.get(c); if (b) return b;
  b = c.createBuffer(1, c.sampleRate, c.sampleRate); const d = b.getChannelData(0); let seed = 20261126;
  for (let i = 0; i < d.length; i++) { seed = (seed * 1103515245 + 12345) & 0x7fffffff; d[i] = (seed / 0x40000000) - 1; }
  noiseBufs.set(c, b); return b;
}
/** 一小段过了滤波的沙沙声 */
function noise(c: BaseAudioContext, out: AudioNode, t: number, dur: number, vol: number, type: BiquadFilterType, freq: number) {
  const s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(); s.buffer = noiseBuf(c);
  f.type = type; f.frequency.setValueAtTime(freq, t); f.Q.setValueAtTime(0.9, t);
  g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + 0.002); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  s.connect(f).connect(g).connect(out); s.start(t, (t * 0.37) % 0.8); s.stop(t + dur + 0.02);
}
/** 把谱子上的一个声做出来 */
function playHit(c: BaseAudioContext, out: AudioNode, h: Hit, t: number) {
  const dur = h.len * STEP_SECS;
  switch (h.kind) {
    case 'kick': { // 底鼓：一个从高往低滑的正弦波
      const o = c.createOscillator(), g = c.createGain(); o.type = 'sine'; o.frequency.setValueAtTime(165, t); o.frequency.exponentialRampToValueAtTime(48, t + 0.11);
      g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(h.vol, t + 0.003); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.2);
      o.connect(g).connect(out); o.start(t); o.stop(t + 0.24); break;
    }
    case 'clap': noise(c, out, t, 0.03, h.vol * 0.8, 'bandpass', 1500); noise(c, out, t + 0.014, 0.13, h.vol, 'bandpass', 1700); break; // 拍手：紧挨着的两下
    case 'hat': noise(c, out, t, 0.04, h.vol, 'highpass', 7200); break;
    case 'open': noise(c, out, t, 0.16, h.vol, 'highpass', 6500); break;
    case 'bass': voice(c, out, midiHz(h.midi), t, dur * 1.1, 'triangle', h.vol, 0.008); voice(c, out, midiHz(h.midi + 12), t, dur * 0.7, 'sine', h.vol * 0.3, 0.008); break; // 高八度垫一点，小喇叭也听得见
    case 'stab': voice(c, out, midiHz(h.midi), t + ((h.midi % 12) % 3) * 0.007, 0.2, 'triangle', h.vol, 0.004); break; // 三个音错开几毫秒，像扫弦
    case 'lead': // 木琴：一个很快收掉的主音，加上高两个八度、一闪而过的泛音
      voice(c, out, midiHz(h.midi), t, Math.max(0.38, dur), 'triangle', h.vol, 0.005); voice(c, out, midiHz(h.midi + 24), t, 0.07, 'sine', h.vol * 0.3, 0.003); voice(c, out, midiHz(h.midi + 12), t, 0.18, 'sine', h.vol * 0.22, 0.004); break;
  }
}
function schedule() {
  const c = ctx; if (!c || !bgmGain || c.state !== 'running') return;
  if (nextT < c.currentTime) nextT = c.currentTime + 0.05; // 标签页切到后台再回来：从现在接着排，不补排落下的
  while (nextT < c.currentTime + 0.7) { for (const h of hitsAt(step)) playHit(c, bgmGain, h, nextT); nextT += STEP_SECS; step++; }
}
function startBgm() {
  const c = ac(); if (!c || bgmTimer) return;
  bgmGain = c.createGain(); bgmGain.gain.value = 0.0001; bgmGain.gain.exponentialRampToValueAtTime(BGM_VOL, c.currentTime + 1.2); bgmGain.connect(c.destination);
  nextT = c.currentTime + 0.1; step = 0; bgmTimer = setInterval(schedule, 180); schedule();
}
function stopBgm() {
  if (bgmTimer) { clearInterval(bgmTimer); bgmTimer = null; }
  const g = bgmGain; bgmGain = null;
  if (g && ctx) { try { g.gain.cancelScheduledValues(ctx.currentTime); g.gain.setValueAtTime(g.gain.value, ctx.currentTime); g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.5); setTimeout(() => { try { g.disconnect(); } catch { /* 已断开 */ } }, 700); } catch { /* 忽略 */ } }
}
export const isBgm = () => bgmOn;
export function setBgm(on: boolean) { bgmOn = on; try { localStorage.setItem('szlife3d_bgm', on ? '1' : '0'); } catch { /* 忽略 */ } if (on && !muted) startBgm(); else stopBgm(); notifySound(); }
// 浏览器要等用户点过页面才让出声：开着音乐的话，第一次点击时再启动
function unlockAudio() {
  interacted = true;
  if (muted || !ac()) return;
  if (bgmOn && !bgmTimer) startBgm();
  if (ambName && !ambTimer) startAmb();
}
if (typeof window !== 'undefined') {
  for (const event of ['pointerdown', 'pointerup', 'keydown', 'click']) window.addEventListener(event, unlockAudio, { passive: true });
  if (typeof document !== 'undefined') document.addEventListener('visibilitychange', () => {
    if (document.hidden) { if (ctx?.state === 'running') void ctx.suspend().catch(() => {}); }
    else if (interacted) unlockAudio();
  });
}

/**
 * 不出声，把背景音乐从头“算”出 seconds 秒来（离线渲染），返回这段声音的每一个采样。
 * 给检查用（tools/headless/bgm-check.mjs）：写这段音乐的不一定听得到，但能量一量它有没有爆音、有没有断、是不是每分钟 120 拍。
 */
export async function renderBgm(seconds: number, rate = 22050): Promise<Float32Array> {
  const W = window as unknown as { OfflineAudioContext?: typeof OfflineAudioContext; webkitOfflineAudioContext?: typeof OfflineAudioContext };
  const Off = W.OfflineAudioContext || W.webkitOfflineAudioContext; if (!Off) throw new Error('This browser can\'t render sound offline');
  const c = new Off(1, Math.ceil(seconds * rate), rate), out = c.createGain(); out.gain.value = BGM_VOL; out.connect(c.destination);
  for (let s = 0, t = 0.02; t < seconds; s++, t += STEP_SECS) for (const h of hitsAt(s)) playHit(c, out, h, t);
  return (await c.startRendering()).getChannelData(0);
}
// 开发时在浏览器控制台里可用 __bgm.render(秒数) 调试（正式构建不暴露）
if (typeof window !== 'undefined' && process.env.NODE_ENV !== 'production') (window as unknown as Record<string, unknown>).__bgm = { render: renderBgm };

// The room can play a short, recognisable cue. Entering or staying in a room never
// starts a loop of filtered noise or a second backing track over the city music.
export const AMBS = ['crowd', 'keys', 'iron', 'machine', 'quiet', 'music', 'water', 'tiles', 'train', 'sizzle', 'ball', 'cinema', 'class'] as const;
export type Amb = (typeof AMBS)[number];
type RoomCue = { interval: number; play: (c: AudioContext, out: GainNode, t: number) => void };
const roomCues: Partial<Record<Amb, RoomCue>> = {
  train: { interval: 16000, play(c, out, t) {
    voice(c, out, 880, t, 0.26, 'sine', 0.022, 0.02);
    voice(c, out, 660, t + 0.30, 0.34, 'sine', 0.022, 0.02);
  } },
  water: { interval: 7800, play(c, out, t) { voice(c, out, 980, t, 0.09, 'sine', 0.011, 0.012); } },
  ball: { interval: 9400, play(c, out, t) { voice(c, out, 96, t, 0.12, 'sine', 0.024, 0.012); } },
};
let ambName: Amb | null = null, ambTimer: ReturnType<typeof setInterval> | null = null, ambOut: GainNode | null = null;
function haltAmb() {
  if (ambTimer !== null) { clearInterval(ambTimer); ambTimer = null; }
  const out = ambOut; ambOut = null;
  if (!out || !ctx) return;
  const t = ctx.currentTime;
  out.gain.setValueAtTime(out.gain.value, t);
  out.gain.linearRampToValueAtTime(0, t + 0.04);
  setTimeout(() => out.disconnect(), 65);
}
function startAmb() {
  const cue = ambName && roomCues[ambName];
  if (!cue || ambTimer !== null || !interacted) return;
  const c = ac(); if (!c) return;
  const out = c.createGain(); out.connect(c.destination); ambOut = out;
  ambTimer = setInterval(() => {
    if (!muted && !document.hidden && c.state === 'running') cue.play(c, out, c.currentTime + 0.025);
  }, cue.interval);
}
export function setAmb(name: Amb | null) {
  if (ambName === name) return;
  haltAmb(); ambName = name;
  if (name) startAmb();
}
export const ambNow = (): Amb | null => ambName;

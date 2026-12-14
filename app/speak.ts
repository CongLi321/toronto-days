// 用浏览器自带的语音把一句话读出来。主要用来读粤语：黑话词典里的粤语词、地铁报站。
// 不需要钥匙；有没有粤语语音取决于设备（安卓、苹果一般有，电脑上要看系统和浏览器）。
// 注意：Chrome 里名字带 Google 的语音是联网合成的，要读的那句话会发给浏览器厂商。这里只读词典里的词和站名，从不读玩家自己写的内容。
import { isMuted } from './sfx';

export type SpeakLang = 'yue' | 'zh' | 'en';

const synth = (): SpeechSynthesis | null => (typeof window !== 'undefined' && 'speechSynthesis' in window ? window.speechSynthesis : null);

/** 在一堆语音里挑一个合适的。粤语在不同系统上的写法不一样：zh-HK、yue-HK、yue-CN、zh-yue… */
export function pickVoice(voices: { lang: string; name: string }[], lang: SpeakLang): number {
  const norm = (v: { lang: string }) => v.lang.toLowerCase().replace('_', '-');
  const tests: ((v: { lang: string; name: string }) => boolean)[] = lang === 'yue'
    ? [(v) => norm(v) === 'zh-hk' || norm(v).startsWith('yue'), (v) => /cantonese|yue|guangdong|hong kong/i.test(v.name)]
    : lang === 'en' ? [(v) => norm(v) === 'en-gb', (v) => norm(v).startsWith('en')]
    : [(v) => norm(v) === 'zh-cn', (v) => norm(v).startsWith('zh') && norm(v) !== 'zh-hk' && norm(v) !== 'zh-tw'];
  for (const t of tests) { const i = voices.findIndex(t); if (i >= 0) return i; }
  return -1;
}

/** 这台设备能不能读这种话 */
export function canSpeak(lang: SpeakLang): boolean { const s = synth(); return !!s && pickVoice(s.getVoices(), lang) >= 0; }

/** 读出来。读不了（静音了、没有这种语音）就返回 false，由调用的地方决定要不要提示 */
export function speak(text: string, lang: SpeakLang, opts: { queue?: boolean; rate?: number } = {}): boolean {
  const s = synth(); if (!s || isMuted() || !text) return false;
  const voices = s.getVoices(), i = pickVoice(voices, lang); if (i < 0) return false;
  try {
    if (!opts.queue) s.cancel();
    const u = new SpeechSynthesisUtterance(text); u.voice = voices[i]; u.lang = voices[i].lang; u.rate = opts.rate ?? 0.9; u.volume = 0.9; s.speak(u); return true;
  } catch { return false; }
}

// 有的浏览器要等一会儿才把语音列表准备好：提前问一次，让它开始加载
if (typeof window !== 'undefined') { try { synth()?.getVoices(); } catch { /* 忽略 */ } }

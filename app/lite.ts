'use client';
// Geometry density and display resolution have different costs on a phone.

const KEY = 'szlife3d_lite';
export type GraphicsMode = 'auto' | 'high' | 'saver';

export function mobileDisplay(ua: string, touchPoints: number): boolean {
  return /Android|iPhone|iPad|iPod|Mobile|HarmonyOS/i.test(ua) || (/Macintosh/.test(ua) && touchPoints > 1);
}

export function graphicsMode(): GraphicsMode {
  try {
    const value = localStorage.getItem(KEY);
    if (value === '1') return 'saver';
    if (value === '0') return 'high';
  } catch { /* Storage is optional. */ }
  return 'auto';
}

/** Limits the drawing buffer independently of the CSS viewport and camera. */
type Display = {
  mode: GraphicsMode; mobile: boolean; lean: boolean; weak: boolean;
  native: number; width: number; height: number; preview?: boolean;
};
export function canvasDpr({mode, mobile, lean, weak, native, width, height, preview}: Display): number {
  if (mode === 'saver' || (!mobile && lean)) return 1;
  if (!mobile) return Math.min(native, preview ? 1.35 : 1.5);
  const high = mode === 'high';
  const limit = high ? 2.5 : weak ? 1.5 : 2;
  const pixels = high ? 4_000_000 : weak ? 1_300_000 : 2_400_000;
  return Math.min(native, limit, Math.sqrt(pixels / Math.max(1, width * height)));
}
/**
 * 按浏览器报的三样东西猜要不要省电：标识、同时认得几个触点、几个处理器核心。拆出来是为了能测（lite.test.ts）。
 * 现在的 iPad 报的是电脑的标识（Macintosh），只能靠触点认：没有带触摸屏的 Mac，所以「Mac 的标识加多点触摸」就是 iPad。
 * 读不到核心数（传进来 0）时按 8 核算，和以前一样。
 */
export function guessLite(ua: string, touchPoints: number, cores: number): boolean {
  return mobileDisplay(ua, touchPoints) || (cores || 8) <= 4;
}
function guess(): boolean {
  if (typeof navigator === 'undefined') return false;
  return guessLite(navigator.userAgent, navigator.maxTouchPoints || 0, navigator.hardwareConcurrency || 8);
}
let cached: boolean | null = null;
/** 现在是不是省电模式（进页面时定下来，中途不变） */
export function isLite(): boolean {
  if (cached !== null) return cached;
  if (typeof window === 'undefined') return false;
  const mode = graphicsMode();
  cached = mode === 'auto' ? guess() : mode === 'saver';
  return cached;
}
/** 切换省电模式并重新加载页面（很多东西是进场景时一次建好的，改了要重来） */
export function setGraphicsMode(mode: GraphicsMode): boolean {
  try {
    if (mode === 'auto') localStorage.removeItem(KEY);
    else localStorage.setItem(KEY, mode === 'saver' ? '1' : '0');
  } catch { return false; }
  location.reload();
  return true;
}

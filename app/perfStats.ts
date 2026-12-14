// 手机上读数的小条（PerfProbe.tsx，网址带 ?fps=1 才出现）背后的算术：把一帧一帧的间隔算成「每秒几帧、最慢多少毫秒」，
// 打一个「流畅 / 能玩 / 卡」，拼出小条上的那句话和「复制结果」里的那段字；还有一个记账的小东西（makeMeter），每帧喂一次、每秒读一次。
// 纯计算，不碰浏览器、不碰 three，所以能在 Node 里单独测（perfStats.test.ts）。小条不往任何服务器发任何东西，这个文件里也没有一行联网的代码。
//
// 这些数是「这台设备此刻」量到的：电脑上看到的不是手机的数。手机上流不流畅，只有拿真手机打开才知道（怎么测见 tools/phone-test.mjs）。

export const BUDGET = { map: 450, street: 300, other: 120 } as const; /* 省电模式下一帧最多画几次；tools/headless/mobile-perf.mjs 的 budget 用同样三个数，改一处要改两处（perfStats.test.ts 会核对两处一样） */
export type SceneKind = keyof typeof BUDGET;
/** p95、worst 是毫秒 */
export type Sample = { fps: number; p95: number; worst: number };

/** gaps：相邻两帧隔了几毫秒。fps = 1000 ÷ 平均间隔；p95 的取法和 mobile-perf.mjs 一样（排好序，取第 95% 个）；一帧都没有就全是 0 */
export function summarize(gaps: number[]): Sample {
  const s = gaps.filter((g) => Number.isFinite(g) && g > 0).sort((a, b) => a - b), n = s.length; /* 不是正数的间隔（同一刻的两帧、坏数）不算，免得除出无穷大 */
  if (!n) return { fps: 0, p95: 0, worst: 0 };
  return { fps: 1000 / (s.reduce((a, b) => a + b, 0) / n), p95: s[Math.min(n - 1, Math.floor(0.95 * n))], worst: s[n - 1] };
}
/** 流畅：fps ≥ 30 且 p95 ≤ 50；能玩：fps ≥ 20；其余是卡。这三条线是我们自己定的，不是哪份标准 */
export function grade(s: Sample): 'Smooth' | 'Playable' | 'Laggy' { return s.fps >= 30 && s.p95 <= 50 ? 'Smooth' : s.fps >= 20 ? 'Playable' : 'Laggy'; }

/** 一个场景的一行读数。freeze：切到这个场景后头 5 秒里最长的一次停顿，秒；dpr：画布这会儿用的像素比；calls：一帧画了几次 */
export type Row = Sample & { scene: string; kind: SceneKind; lite: boolean; mode?: 'auto' | 'high' | 'saver'; dpr: number; calls: number; freeze: number };

function quality(row: Row): string {
  if (row.mode === 'auto') return 'Auto quality';
  if (row.mode === 'high') return 'High quality';
  return row.lite ? 'Power saver' : 'Normal quality';
}
/** 最多留两位小数，不带多余的 0（1 → 1，1.5 → 1.5） */
const num = (n: number): string => String(Math.round(n * 100) / 100);
/** 小条上的那句话。像素比是 1 的时候不写（省电模式默认就是 1）；带 &dpr=1.5 时写出来，看得见它生效了 */
export function chipText(r: Row): string {
  return `${r.scene} · ${quality(r)}${num(r.dpr) === '1' ? '' : ` · pixel ratio ${num(r.dpr)}`} · ${Math.round(r.fps)} fps · slowest ${Math.round(r.worst)} ms · ${Math.round(r.calls)} draws (budget ${BUDGET[r.kind]}) · ${grade(r)}`;
}
/** 刚换场景时多出来的那一行 */
export const freshText = (freeze: number): string => `Just switched: froze for ${freeze.toFixed(1)} s`;
/** 小条上的一到两行：还没量到帧（刚切过来的那一刻）先说「正在量」，不拿 0 帧去打「卡」；fresh 为真时多一行停了多久 */
export function chipLines(r: Row, frames: number, fresh: boolean): string[] {
  const first = frames > 0 ? chipText(r) : `${r.scene} · ${quality(r)} · measuring…`;
  return fresh ? [first, freshText(r.freeze)] : [first];
}
/** 「复制结果」里屏幕那一段：页面多大、设备的像素比（不是画布用的那个） */
export const screenText = (w: number, h: number, dpr: number): string => `${Math.round(w)}×${Math.round(h)}, device pixel ratio ${num(dpr)}`;
const rowText = (r: Row): string => `${r.scene} · ${quality(r)} · pixel ratio ${num(r.dpr)} · ${Math.round(r.fps)} fps · 95% of frames within ${Math.round(r.p95)} ms · slowest ${Math.round(r.worst)} ms · ${Math.round(r.calls)} draws (budget ${BUDGET[r.kind]}) · froze ${r.freeze.toFixed(1)} s on switch · ${grade(r)}`;
/** 「复制结果」的那段字：开头三行（时间；浏览器标识；屏幕和显卡，显卡名字读不到就写「读不到」），然后每个去过的场景一行，最后留一行让人填手机型号（浏览器标识里多半看不出型号） */
export function reportText(head: { when: string; ua: string; screen: string; gpu: string }, rows: Row[]): string {
  const top = [`Toronto Days · Phone readout · ${head.when}`, `Browser: ${head.ua}`, `Screen: ${head.screen} · GPU: ${head.gpu || 'unavailable'}`];
  return [...top, ...(rows.length ? rows.map(rowText) : ['No reading yet: wait until the strip shows a frame rate, then tap again.']), 'Phone model (fill in yourself):'].join('\n');
}
/** 小条上那个按钮，和点了以后它底下的两句话；文本框开着的时候同一个按钮变成「收起」 */
export const COPY = { btn: 'Copy results', close: 'Hide', ok: 'Copied', fail: 'Can\'t copy: long-press the text above, select all, copy' } as const;

/** 现在在哪个场景、按哪一档预算算。先后和 Game.tsx 里画哪个场景的先后一样：没建角色 → 在路上 → 在屋里 → 大地图 / 街 / 出租屋。地标广场也是 street 模式，但预算按「其余」那一档（120），所以另起一个叫法 */
export function sceneOf(a: { created: boolean; riding: boolean; inside: boolean; mode: 'map' | 'street' | 'room'; place: string; plaza: boolean }): { scene: string; kind: SceneKind } {
  if (!a.created) return { scene: 'Character creator', kind: 'other' };
  if (a.riding) return { scene: 'On the road', kind: 'other' };
  if (a.inside) return { scene: 'Indoors', kind: 'other' };
  if (a.mode === 'map') return { scene: 'City map', kind: 'map' };
  if (a.mode === 'room') return { scene: 'Rented room', kind: 'other' };
  return a.plaza ? { scene: `Square · ${a.place}`, kind: 'other' } : { scene: `Street · ${a.place}`, kind: 'street' };
}

/** 网址里要不要小条：带 fps（?fps=1，写成 ?fps 也算；?fps=0 是不要）才要。dpr 只在带 fps 时管用，限制在 0.5–2；没写、写的不是正数，就是 null（不动像素比） */
export function probeQuery(search: string): { dpr: number | null } | null {
  const q = new URLSearchParams(search), f = q.get('fps'); if (f === null || f === '0') return null;
  const d = q.get('dpr'), n = d === null || d.trim() === '' ? NaN : Number(d);
  return { dpr: Number.isFinite(n) && n > 0 ? Math.min(2, Math.max(0.5, n)) : null };
}

/** 帧数取最近多久的（毫秒） */
export const WINDOW_MS = 2000;
/** 「一帧画几次」取最近多久里的最大值：拍头像那种额外的画面会把渲染器的计数冲掉一下，取最大值就不受它影响 */
export const CALLS_MS = 1000;
/** 切到一个场景以后，头多久里的停顿算「切过来停了多久」 */
export const FREEZE_MS = 5000;
/** 「刚切过来」那一行留多久：头 5 秒数还在变，再留 5 秒给人看清 */
export const FRESH_MS = 10000;
/** 读一次得到的：最近 2 秒的帧算出来的三个数、最近 1 秒里画得最多的那一帧、切过来停了几秒；frames 是这 2 秒里有几帧（0 = 还没量到）；fresh = 还在「刚切过来」的那十秒里 */
export type Reading = Sample & { scene: string; calls: number; freeze: number; frames: number; fresh: boolean };
export interface Meter {
  /** 每帧喂一次：现在是第几毫秒、在哪个场景、渲染器说上一帧画了几次 */
  frame(now: number, scene: string, calls: number): void;
  /** 页面切到后台、又切回来：中间那一大段不是卡，下一帧不算间隔 */
  pause(): void;
  /** 每秒读一次；一帧都没喂过是 null */
  read(now: number): Reading | null;
}
/**
 * 小条的记账。场景一换：以前的帧全部丢掉（不同场景的帧不混在一起算），换过来的那一下间隔记成「停了多久」的起点，
 * 之后 5 秒里开始的停顿只要更长就顶上去（建场景、编译着色器常常是换过来以后的第二、第三帧才卡）。
 * 换过来的那一下间隔本身不进帧数（它是「切场景」，不是「这个场景里的一帧」）；之后的照常进，过 2 秒自己滚出去。
 */
export function makeMeter(): Meter {
  let scene: string | null = null, last = -1, since = 0, freeze = 0, gaps: [number, number][] = [], draws: [number, number][] = [];
  return {
    frame(now, sc, calls) {
      const gap = last < 0 ? 0 : now - last, prev = last; last = now;
      if (sc !== scene) { scene = sc; since = now; freeze = Math.max(0, gap); gaps = []; draws = []; /* 这一帧带来的「画了几次」是上一帧画的，那还是上一个场景：不记 */ }
      else { if (gap > 0) { gaps.push([now, gap]); if (prev - since <= FREEZE_MS) freeze = Math.max(freeze, gap); /* 按停顿是哪一刻开始的算：4.9 秒时开始卡、卡到 6 秒，也算在头 5 秒里 */ } draws.push([now, calls]); }
      while (gaps.length && gaps[0][0] < now - WINDOW_MS) gaps.shift();
      while (draws.length && draws[0][0] < now - CALLS_MS) draws.shift();
    },
    pause() { last = -1; },
    read(now) {
      if (scene === null) return null;
      const g = gaps.filter((x) => x[0] >= now - WINDOW_MS).map((x) => x[1]);
      return { ...summarize(g), scene, calls: draws.reduce((m, x) => (x[0] >= now - CALLS_MS ? Math.max(m, x[1]) : m), 0), freeze: freeze / 1000, frames: g.length, fresh: now - since <= FRESH_MS };
    },
  };
}

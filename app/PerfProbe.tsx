'use client';
// 手机上读数的小条：网址带 ?fps=1 才出现（正式构建里也能用）。左边中间一小块半透明的字，每秒换一次：
// 「大地图 · 省电 · 24 帧 · 最慢 96 毫秒 · 画 650 次（预算 450）· 能玩」，刚换场景的头十秒多一行「刚切过来：停了 1.8 秒」。
// 为什么要它：正式版里没有开发用的口子（__gl、__scene），真手机上看不到帧数。主人拿手机照清单测的时候读这一条，测完点「复制结果」，把那段字发回来。
// 它不往任何服务器发任何东西：数只在这一页里，靠人手动复制出去。算术都在 perfStats.ts（有测试），这里只管数帧和改字。
// 它在画布里面（要用 useFrame 数帧、读渲染器自己的计数），画布里写不了网页的标签，所以自己往 document.body 里加一个，每秒改一次字，不经过 React，也不用 drei 的 Html。
// ?fps=1&dpr=1.5：这一次把像素比设成 1.5（限制在 0.5–2），让手机自己回答「画面清楚一点要掉多少帧」。不带 fps 时 dpr 不起作用。
import { useEffect, useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import type { WebGLRenderer } from 'three';
import { DISTRICTS } from './data';
import { insideNow } from './inside';
import { graphicsMode, isLite } from './lite';
import { SPOTS } from './spots';
import { get } from './store';
import { rideNow } from './trip';
import { COPY, chipLines, makeMeter, probeQuery, reportText, sceneOf, screenText, type Row } from './perfStats';

/** 显卡叫什么（有的浏览器不给看）：读不到就是空的，报告里会写「读不到」 */
function gpuName(gl: WebGLRenderer): string {
  try { const c = gl.getContext(), d = c.getExtension('WEBGL_debug_renderer_info'); return d ? String(c.getParameter(d.UNMASKED_RENDERER_WEBGL) || '') : ''; } catch { return ''; }
}
/** 把那段字放进剪贴板。用电脑的局域网地址打开时不是安全来源，浏览器不给新的剪贴板接口，就退回老办法（选中文本框再复制）；两样都不行返回 false，让人自己长按 */
async function copyOut(text: string, box: HTMLTextAreaElement): Promise<boolean> {
  try { if (window.isSecureContext && navigator.clipboard) { await navigator.clipboard.writeText(text); return true; } } catch { /* 不给就试老办法 */ }
  try { box.focus(); box.select(); box.setSelectionRange(0, text.length); return document.execCommand('copy'); } catch { return false; }
}
const BOX = 'background:rgba(12,10,28,.55);border-radius:8px;padding:5px 8px';

function Probe({ dpr }: { dpr: number | null }) {
  const gl = useThree((s) => s.gl), meter = useMemo(() => makeMeter(), []), rows = useMemo(() => new Map<string, Row>(), []);
  const out = useRef<HTMLDivElement | null>(null), ticked = useRef(0), shown = useRef('');
  useEffect(() => {
    const mk = <K extends keyof HTMLElementTagNameMap>(tag: K, css: string) => { const el = document.createElement(tag); el.style.cssText = css; return el; };
    /* 整块不接触摸（压在别的东西上面也不挡手），只有按钮和文本框接。字和按钮排成一横排，从屏幕正中往下放：小横屏上左边只有向导（上）和摇杆（下）之间那一条是空的，按钮要落在那里面。
       位置只按样式表里的数算过（向导到 150 像素上下为止，375 高的屏上摇杆从 217 起），没在真手机上看过 */
    const root = mk('div', 'position:fixed;left:calc(6px + env(safe-area-inset-left));top:calc(50% - 24px);z-index:2147483000;width:min(92vw,390px);pointer-events:none;color:#fff;font:12px/1.5 system-ui,sans-serif');
    const line = mk('div', 'display:flex;align-items:center;gap:6px'), text = mk('div', BOX + ';flex:0 1 auto;min-width:0;max-width:min(52vw,280px);white-space:pre-line');
    const btn = mk('button', 'flex:none;pointer-events:auto;touch-action:manipulation;min-width:76px;min-height:40px;padding:0 10px;border:0;border-radius:8px;background:rgba(255,255,255,.82);color:#2b2540;font:inherit;font-weight:700');
    /* 页面的 body 关了选字和手势，文本框要自己开回来，不然长按选不中、里面也滚不动 */
    const box = mk('textarea', 'display:none;pointer-events:auto;touch-action:auto;user-select:text;-webkit-user-select:text;box-sizing:border-box;width:100%;height:112px;margin-top:6px;padding:6px;border:0;border-radius:8px;background:rgba(255,255,255,.94);color:#2b2540;font:11px/1.4 ui-monospace,monospace');
    const note = mk('div', BOX + ';display:none;margin-top:4px');
    root.className = 'perf-probe'; text.textContent = 'Readout strip: measuring…'; btn.type = 'button'; btn.textContent = COPY.btn; box.readOnly = true;
    let open = false;
    btn.onclick = () => {
      /* 文本框开着的时候会挡住它底下的东西（小屏上是摇杆），所以同一个按钮再点一下就收起来 */
      open = !open; btn.textContent = open ? COPY.close : COPY.btn; box.style.display = note.style.display = open ? 'block' : 'none'; if (!open) return;
      const report = reportText({ when: new Date().toLocaleString('zh-CN', { hour12: false }), ua: navigator.userAgent, screen: screenText(window.innerWidth, window.innerHeight, window.devicePixelRatio || 1), gpu: gpuName(gl) }, [...rows.values()]);
      box.value = report; note.textContent = '';
      copyOut(report, box).then((ok) => { note.textContent = ok ? COPY.ok : COPY.fail; });
    };
    line.append(text, btn); root.append(line, box, note); document.body.appendChild(root); out.current = text;
    /* 切到后台再回来，中间隔的几分钟不是卡：告诉记账的下一帧别算间隔 */
    const away = () => meter.pause(); document.addEventListener('visibilitychange', away);
    return () => { document.removeEventListener('visibilitychange', away); root.remove(); out.current = null; };
  }, [gl, meter, rows]);
  useFrame((st) => {
    const now = performance.now(), g = get(), at = sceneOf({ created: g.created, riding: !!rideNow(), inside: !!insideNow(), mode: g.mode, place: DISTRICTS[g.district]?.name || g.district, plaza: !!SPOTS[g.district] });
    /* 画布的像素比是 Game.tsx 定的，画布每重画一次（换场景）都会把它设回去，所以每帧看一眼，不对就再设一次 */
    if (dpr !== null && Math.abs(st.viewport.dpr - dpr) > 0.001) st.setDpr(dpr);
    /* 这时候本帧还没画：渲染器的计数是上一帧最后一次画的次数（影子那一遍也在里面） */
    meter.frame(now, at.scene, st.gl.info.render.calls);
    if (now - ticked.current < 1000 && shown.current === at.scene) return; ticked.current = now; shown.current = at.scene; /* 每秒改一次字；场景一换马上改，不让上一个场景的读数多挂一秒 */
    const r = meter.read(now); if (!r || !out.current) return;
    const row: Row = { scene: r.scene, kind: at.kind, lite: isLite(), mode: graphicsMode(), dpr: st.gl.getPixelRatio(), fps: r.fps, p95: r.p95, worst: r.worst, calls: r.calls, freeze: r.freeze };
    if (r.frames) rows.set(row.scene, row); /* 每个去过的场景留它最后一次的读数；同一个场景再去一次就换成新的 */
    out.current.textContent = chipLines(row, r.frames, r.fresh).join('\n');
  });
  return null;
}

/** 外面这一层只看网址：不带 ?fps 就什么都不挂（一个钩子都没有），平常玩不多花一点力气 */
export default function PerfProbe() { const q = typeof location === 'undefined' ? null : probeQuery(location.search); return q ? <Probe dpr={q.dpr} /> : null; }

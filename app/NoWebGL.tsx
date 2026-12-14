'use client';
import CityLoading from './CityLoading';
// 画不了 3D 的浏览器看到的那一页，和进游戏之前先问一句的那层壳（问法和原话在 canDraw.ts）。
// 这一页不联网，什么都不往外发；网址只写在这一页上给人自己复制。
import { useRef, useState, useSyncExternalStore, type ReactNode } from 'react';
import { NOGL_TEXT, canDraw3D, pretendNoGL } from './canDraw';

const noSub = () => () => {}; /* 答案进页面就定了，中途不会变，所以没有什么可订阅的 */
const notYet = () => null; /* 服务器渲染和刚接管页面的那一下还没法问浏览器 */
function ask(): boolean {
  if (pretendNoGL(location.search, process.env.NODE_ENV !== 'production')) return false;
  return canDraw3D(() => { const c = document.createElement('canvas'); return { getContext: (kind: 'webgl2') => c.getContext(kind) }; });
}

/**
 * 能画 3D 才渲染里面的游戏；不能画就是「这个浏览器画不了 3D 画面」那一页。
 * 还没问出来的那一下显示的就是平时那句「加载中…」，所以画得了的浏览器看不出多了这一层。
 */
export function CanDraw({ children, fallback }: { children: ReactNode; fallback?: ReactNode }) {
  const ok = useSyncExternalStore<boolean | null>(noSub, ask, notYet);
  if (ok === null) return fallback === undefined ? <CityLoading stage="graphics" /> : fallback;
  return ok ? <>{children}</> : fallback === undefined ? <NoWebGL /> : fallback;
}

/** 样子借用「出了点问题」那一页的（globals.css 的 .loading.crash），不另写样式 */
export default function NoWebGL() {
  const [state, setState] = useState<'' | 'copied' | 'manual'>('');
  const box = useRef<HTMLElement>(null);
  const url = typeof location === 'undefined' ? '' : location.href;
  const copy = async () => {
    let ok = false;
    try { if (navigator.clipboard) { await navigator.clipboard.writeText(url); ok = true; } } catch { /* 浏览器不给复制的权限：下面换老办法再试一次 */ }
    if (!ok) {
      // 老办法：把页面上那行网址选中，再让浏览器复制选中的字。就算还是复制不了，网址也已经选好了，长按就能复制
      try { const r = document.createRange(), s = getSelection(); if (box.current && s) { r.selectNodeContents(box.current); s.removeAllRanges(); s.addRange(r); ok = document.execCommand('copy'); } } catch { ok = false; }
    }
    setState(ok ? 'copied' : 'manual');
  };
  return (
    <div className="loading crash">
      <b>{NOGL_TEXT.title}</b>
      <p>{NOGL_TEXT.body}</p>
      <button onClick={copy}>{state === 'copied' ? NOGL_TEXT.copied : NOGL_TEXT.copy}</button>
      {/* 整页默认不让选字（globals.css 的 body），这一行要放开，不然长按没反应 */}
      <small ref={box} style={{ userSelect: 'text', WebkitUserSelect: 'text', touchAction: 'auto', fontSize: 13, color: '#2b2540' }}>{url}</small>
      {state === 'manual' && <small>{NOGL_TEXT.manual}</small>}
    </div>
  );
}

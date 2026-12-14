'use client';
// 屏幕最底下那一排（2026-11-27 按主人给的样子重排）：
//   左边一个圆的头像——外面一圈六段，是六项需求各剩多少；右下角一个小表情是心情。点它打开“我的资料”。
//   中间的白色胶囊放家、家具店和地图。当前所在的家或地图会高亮并显示名字。
//   右边一个圆的手机按钮，右上角是没读的消息数。
// 图标是自己画的几笔线条，不用表情符号，也没有用别人的图。
import { useRef, useState, type ReactNode } from 'react';
import FurnShop from './FurnShop';
import { useInside } from './inside';
import { NEEDS, type Need } from './data';
import { openMe } from './meUi';
import { useNet } from './net';
import Face from './Face';
import { openPhone } from './phone/Phone';
import { moodLabel, useGame } from './store'; import { tapHome, tapMap } from './moveDo';
import { openShare } from './shareUi';
import './nav.css';

const svg = (d: ReactNode) => <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden>{d}</svg>;
const ICON = {
  home: svg(<><path d="M3 11.2 12 4l9 7.2" /><path d="M5.6 9.6V20h12.8V9.6" /><path d="M10 20v-5.4h4V20" /></>),
  shop: svg(<><path d="M5 12V8a3 3 0 0 1 3-3h8a3 3 0 0 1 3 3v4" /><path d="M5 11a2 2 0 0 0-3 1.7V16a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-3.3a2 2 0 0 0-4 0V14H6v-1.3A2 2 0 0 0 5 11ZM5 18v2m14-2v2" /></>),
  map: svg(<><path d="M9 4.2 3.5 6.2v13.6L9 17.8l6 2 5.5-2V4.2L15 6.2z" /><path d="M9 4.2v13.6M15 6.2v13.6" /></>),
};
/** 手机按钮上那只手机：紫色机身、亮着的屏幕上两行字、底下一道小横条。稍微歪一点 */
const PHONE = (
  <svg className="bnav-ph" viewBox="0 0 40 40" aria-hidden>
    <defs><linearGradient id="bnavPh" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#a78bff" /><stop offset="1" stopColor="#4f36d6" /></linearGradient></defs>
    <g transform="rotate(-9 20 20)">
      <rect x="11" y="3.5" width="18" height="33" rx="5" fill="url(#bnavPh)" />
      <rect x="13.4" y="7.4" width="13.2" height="22" rx="2.6" fill="#fff" opacity=".95" />
      <rect x="15.6" y="11" width="8.8" height="2.4" rx="1.2" fill="#b8a6ff" /><rect x="15.6" y="15.4" width="6" height="2.4" rx="1.2" fill="#d9d0ff" /><rect x="15.6" y="19.8" width="7.4" height="2.4" rx="1.2" fill="#d9d0ff" />
      <rect x="17" y="31.6" width="6" height="1.8" rx=".9" fill="#fff" opacity=".9" />
    </g>
  </svg>
);
const NEED_KEYS = Object.keys(NEEDS) as Need[];
/** 头像外面那一圈：六段，每段是一项需求，还剩多少就亮多长 */
function NeedRing({ values }: { values: number[] }) {
  const R = 27, C = 2 * Math.PI * R, seg = C / values.length, len = seg - 5;
  return (
    <svg className="bnav-ring" viewBox="0 0 60 60" aria-hidden>
      <g transform="rotate(-90 30 30)">
        {values.map((v, k) => { const off = -(k * seg + 2.5), on = len * Math.max(0.04, Math.min(1, v / 100)); return (
          <g key={k}>
            <circle cx="30" cy="30" r={R} fill="none" stroke="#e6e8ef" strokeWidth="4" strokeLinecap="round" strokeDasharray={`${len} ${C - len}`} strokeDashoffset={off} />
            <circle cx="30" cy="30" r={R} fill="none" stroke={v < 20 ? '#e53935' : NEEDS[NEED_KEYS[k]].color} strokeWidth="4" strokeLinecap="round" strokeDasharray={`${on} ${C - on}`} strokeDashoffset={off} />
          </g>
        ); })}
      </g>
    </svg>
  );
}

const Tab = ({ id, on, label, title, onClick }: { id: keyof typeof ICON; on: boolean; label: string; title: string; onClick: () => void }) => (
    <button className={on ? 'on' : ''} title={title} aria-label={title} aria-current={on ? "page" : undefined} onClick={onClick}>{ICON[id]}{on && <b>{label}</b>}</button>
  );

export default function BottomNav({ badge }: { badge: number }) {
  const shop = useRef<HTMLDialogElement>(null), [shopping, setShopping] = useState(false);
  const inside = useInside(s => !!s.at);
  const mode = useGame((s) => s.mode), mood = useGame((s) => s.mood), look = useGame((s) => s.look), name = useGame((s) => s.name);
  const hunger = useGame((s) => s.hunger), energy = useGame((s) => s.energy), fun = useGame((s) => s.fun), social = useGame((s) => s.social), hygiene = useGame((s) => s.hygiene), bladder = useGame((s) => s.bladder);
  const visit = useNet((s) => s.visit), me = useNet((s) => s.me);
  const needs: Record<Need, number> = { hunger, energy, fun, social, hygiene, bladder }, low = NEED_KEYS.some((k) => needs[k] < 20);
  const face = [...(name || me?.name || 'T')][0];
  return (
    <><div className="bnav">
      <button className={'bnav-me' + (low ? ' low' : '')} title="My profile" aria-label="My profile" onClick={() => openMe('needs')}>
        <NeedRing values={NEED_KEYS.map((k) => needs[k])} />
        <Face look={look} name={face} className="face" />
        <i className="mood">{[...moodLabel(mood)][0]}</i>
      </button>
      <div className="bnav-tabs">
        <Tab id="home" on={mode === 'room'} label={visit ? 'Visiting' : 'Home'} title="Go home (H)" onClick={() => tapHome()} />
        <button aria-label="Furniture shop" title="Furniture shop" aria-haspopup="dialog" aria-expanded={shopping} onClick={() => { setShopping(true); shop.current?.showModal(); }}>{ICON.shop}</button>
        <Tab id="map" on={mode === 'map'} label="Map" title="City map (M)" onClick={() => tapMap()} />
      </div>
      <button className="bnav-phone bnav-camera" title="Take a photo" aria-label="Take a photo" onClick={() => openShare('photo')}>
        {svg(<><path d="M3 8h4l2-3h6l2 3h4v12H3z" /><circle cx="12" cy="13" r="3.3" /></>)}
      </button>
      <button className="bnav-phone" title="Phone (P)" aria-label="Phone" onClick={() => openPhone()}>{PHONE}{badge > 0 && <i className={'num' + (badge > 99 ? ' wide' : '')}>{badge > 99 ? '99+' : badge}</i>}</button>
    </div>
    <dialog className="fs-dialog" ref={shop} aria-labelledby="furniture-shop-title" onClose={() => setShopping(false)}
      onClick={e => { if (e.target === e.currentTarget) shop.current?.close(); }} onKeyDown={e => e.stopPropagation()}>
      {shopping && <div className="fs-window">
        <header><h2 id="furniture-shop-title">Furniture shop</h2><button aria-label="Close furniture shop" onClick={() => shop.current?.close()}>×</button></header>
        <div className="fs-scroll"><FurnShop atHome={mode === 'room' && !visit && !inside} onPlace={() => shop.current?.close()} /></div>
      </div>}
    </dialog></>
  );
}

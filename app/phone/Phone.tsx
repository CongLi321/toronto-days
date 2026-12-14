'use client';
import type { Group } from '../net';
import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { insideNow } from '../inside';
import { clock, dayOf, get, set, useGame } from '../store'; import { tapMap } from '../moveDo';
import { realClockOn, weekName, worldMins } from '../realClock';
import { closeResident, getResidentChat, useResidentUnread } from '../residentChat';
import { unreadTotal, useNet, type Pub } from '../net';
import { openPhone, takePhoneTarget, usePhoneSequence } from './navigation';
export { messageResident, openPhone } from './navigation';
import Wx from './Wx';
import Qq from './Qq';
import { Chirp } from './Feed';
import GamesApp from './MiniGames'; import { readInviteFromAddress } from '../miniNet';
import Vroom from './Vroom';
import SlangApp from './SlangApp';
import StockApp from './StockApp';
import AlbumApp from './AlbumApp';
import MeetupHub from './MeetupHub';
import PaperApp from './PaperApp';
import GardenApp from './GardenApp';
import NeighborApp from './NeighborApp';
import GuideApp from './GuideApp';
import PlanApp from './PlanApp'; import FindApp from './FindApp';
import { goalView } from '../homeGoal';
import { Head, monthDay, time12 } from './ui';
import { DISTRICTS, weatherOf } from '../data';
import { SCREENS } from './Screens';
import './phone.css'; import './games.css';

type AppDef = { id: string; name: string; icon: string; color: string; /** 图标角上的小标签（新加的应用） */ tag?: string };
/** 手机桌面上的应用。名字都是游戏里的原创应用，不使用现实品牌。 */
/* 2026-11-27: the same 28 apps and ids, re-skinned as what a Torontonian has on their phone (the names are made up, no real brands).
   The order is the home screen: page one is the everyday apps, page two is money, the city and settings; the four in DOCK sit in the bottom row. */
export const APPS: AppDef[] = [
  { id: 'tel', name: 'Phone', icon: '📞', color: '#2fbf5b' },
  { id: 'wx', name: 'Messages', icon: '💬', color: '#0a84ff' },
  { id: 'find', name: 'Maps', icon: '🗺️', color: '#34a853' },
  { id: 'cam', name: 'Camera', icon: '📷', color: '#5f6b7a' },
  { id: 'sms', name: 'Mail', icon: '✉️', color: '#1e88e5' },
  { id: 'red', name: 'Chirp', icon: '🐦', color: '#1d9bf0' },
  { id: 'paper', name: '6ix News', icon: '📰', color: '#d32f2f' },
  { id: 'metro', name: 'GO Train', icon: '🚆', color: '#00853f' },
  { id: 'food', name: '6ix Eats', icon: '🍔', color: '#ff5a1f' },
  { id: 'jobs', name: 'Jobs', icon: '💼', color: '#1565c0' },
  { id: 'bank', name: 'Bay Street Bank', icon: '🏦', color: '#0b6e4f' },
  { id: 'house', name: 'Find a Home', icon: '🏘️', color: '#8d6e63' },
  { id: 'plan', name: 'Home Plan', icon: '🏡', color: '#e8543f' },
  { id: 'task', name: 'Today\'s Hustle', icon: '🎯', color: '#ef6c00' },
  { id: 'ai', name: 'Maple AI', icon: '🤖', color: '#7c5cff' },
  { id: 'game', name: 'Games', icon: '🎮', color: '#16864f' },
  { id: 'stock', name: 'Bay Street Securities', icon: '📈', color: '#111827' },
  { id: 'biz', name: 'My Business', icon: '🏪', color: '#2e7d32' },
  { id: 'life', name: 'My Life', icon: '🧍', color: '#5c6bc0' },
  { id: 'qq', name: 'Community', icon: '🏙️', color: '#5b5bd6' },
  { id: 'vroom', name: 'Voice Rooms', icon: '🎙️', color: '#7b1fa2' },
  { id: 'nb', name: 'Neighbours', icon: '👋', color: '#ff7043' },
  { id: 'rank', name: 'Toronto Rich List', icon: '👑', color: '#b8860b' },
  { id: 'album', name: 'Stamp Album', icon: '📍', color: '#f4511e' },
  { id: 'garden', name: 'Balcony Garden', icon: '🥬', color: '#43a047' },
  { id: 'slang', name: 'Toronto Slang', icon: '📖', color: '#00897b' },
  { id: 'guide', name: 'Newcomer Guide', icon: '🧭', color: '#3949ab' },
  { id: 'set', name: 'Settings', icon: '⚙️', color: '#78909c' },
];

/** The dock, like any phone: Phone, Messages, Maps, Games. Maps is the `find` app (where to get things done, and its first row opens the city map).
    A page holds 12 icons, so the other 24 fill exactly two pages */
const DOCK = ['tel', 'wx', 'find', 'game'];
/** 桌面一页放几个图标（竖着拿是 4 × 3，横着拿是 6 × 2） */
const PER_PAGE = 12;
/** 壁纸底下那一排楼的剪影（随手画的几栋高楼，不是哪一栋真楼的图） */
function Skyline() {
  return (
    <svg className="ph-sky" viewBox="0 0 360 110" preserveAspectRatio="none" aria-hidden>
      <path className="far" d="M0 110V78h14V62h16v16h10V50h20v28h8V40l10-12 10 12v38h12V58h18v20h10V46h22v32h8V66h16v12h12V34h8l6-10 6 10h8v44h10V56h20v22h12V44h18v34h8V64h18v14h14V52h16v26h10V70h18v40z" />
      <path className="near" d="M0 110V90h20V74h22v16h14V60h10l8-34 8 34h10v30h16V78h20v12h12V52h26v38h10V70h22v20h14V48c0-14 5-24 12-30 7 6 12 16 12 30v42h14V66h8V40h4V22h3v18h4v26h8v24h16V80h22v10h14V62h24v28h10z" />
    </svg>
  );
}
function Icon({ a, badge, onOpen }: { a: AppDef; badge?: number; onOpen: (id: string) => void }) {
  return (
    <button data-app={a.id} aria-label={badge ? a.name + ", " + badge + " unread" : a.name} title={a.name} onClick={() => onOpen(a.id)}>
      <span className="ic" style={{ '--c': a.color } as CSSProperties}>{a.icon}{!!badge && <i className="num">{badge > 99 ? '99+' : badge}</i>}{a.tag && <i className="tag">{a.tag}</i>}</span>
      <small>{SHORT[a.id] || a.name}</small>
    </button>
  );
}
function Home({ open, close }: { open: (id: string) => void; close: () => void }) {
  const mins = useGame((s) => s.mins), mode = useGame((s) => s.mode), district = useGame((s) => s.district);
  const unread = useNet(unreadTotal) + useResidentUnread();
  const money = useGame((s) => s.money), bank = useGame((s) => s.bank), gjj = useGame((s) => s.gjj), owns = useGame((s) => s.owns), loan = useGame((s) => s.loan), owed = useGame((s) => s.owed), goal = useGame((s) => s.goal);
  const unreadSms = useGame((s) => s.sms.filter((m) => !m.read && !m.me).length), event = useGame((s) => s.event);
  const c = clock(worldMins(mins)); const where = mode === 'map' ? 'Toronto' : mode === 'room' ? 'Home' : DISTRICTS[district].name;
  const t = time12(c.hh, c.mm), day = dayOf(mins), wx = weatherOf(day, event.day === day ? event.id : null);
  /* The date line: on the real clock it is today's real date ("Fri, Nov 27"); on the game's own clock (tests, fixed-time screenshots) only the weekday is known */
  const date = realClockOn() ? `${weekName(c.week)}, ${monthDay()}` : c.week;
  const [q, setQ] = useState(''); const [page, setPage] = useState(0); const pagesEl = useRef<HTMLDivElement>(null);
  const plan = goalView({ money, bank, gjj, owns, loan, owed, goal });
  const badgeOf = (id: string) => (id === 'wx' ? unread + unreadSms : id === 'sms' ? unreadSms : 0);
  const rest = APPS.filter((a) => !DOCK.includes(a.id)), pages: AppDef[][] = [];
  for (let i = 0; i < rest.length; i += PER_PAGE) pages.push(rest.slice(i, i + PER_PAGE));
  const found = q.trim() ? APPS.filter((a) => (a.name + ' ' + (SHORT[a.id] || '')).toLowerCase().includes(q.trim().toLowerCase())) : null;
  const goPage = (i: number) => { const el = pagesEl.current; if (el) el.scrollTo({ left: i * el.clientWidth, behavior: 'smooth' }); setPage(i); };
  return (
    <div className="ph-home day">
      <Skyline />
      <div className="ph-side">
        <div className="ph-top">
          <div><div className="ph-clock">{t.text}<small>{t.ap}</small></div><div className="ph-date">{date} · Day {c.day} in Toronto</div></div>
          <div className="ph-acts">
            <button title="Notifications" aria-label="Notifications" onClick={() => open('wx')}>🔔{unread + unreadSms > 0 && <i className="num">{unread + unreadSms > 99 ? '99+' : unread + unreadSms}</i>}</button>
            <button title="Put phone away" aria-label="Put phone away" onClick={close}>✕</button>
          </div>
        </div>
        <div className="ph-chips"><span title={wx.text}>{wx.icon} {wx.temp}°C</span><span>📍 {where}</span></div>
        {plan && (
          <button className="ph-plan" data-app="plan-card" onClick={() => open('plan')}>
            <span className="h">🏡</span>
            <span className="t"><b>Home Plan · {plan.name}</b><i><em style={{ width: plan.pct + '%' }} /></i></span>
            <span className="p">{plan.left > 0 ? plan.pct + '%' : 'Ready'}</span>
          </button>
        )}
        <label className="ph-search"><span aria-hidden>🔍</span><input value={q} placeholder="Search apps" onChange={(e) => setQ(e.target.value)} /></label>
      </div>
      <div className="ph-main">
        {found ? (
          <div className="ph-pages one"><div className="ph-grid">{found.map((a) => <Icon key={a.id} a={a} badge={badgeOf(a.id)} onOpen={open} />)}{!found.length && <p className="ph-none">No app by that name</p>}</div></div>
        ) : (
          <>
            <div className="ph-pages" ref={pagesEl} onScroll={(e) => { const el = e.currentTarget; setPage(Math.round(el.scrollLeft / Math.max(1, el.clientWidth))); }}>
              {pages.map((list, i) => <div className="ph-grid" key={i}>{list.map((a) => <Icon key={a.id} a={a} badge={badgeOf(a.id)} onOpen={open} />)}</div>)}
            </div>
            <div className="ph-dots">{pages.map((_, i) => <button key={i} className={i === page ? 'on' : ''} aria-label={`Page ${i + 1}`} onClick={() => goPage(i)} />)}</div>
          </>
        )}
      </div>
      <div className="ph-dock">{DOCK.map((id) => { const a = APPS.find((x) => x.id === id)!; return <Icon key={id} a={a} badge={badgeOf(id)} onOpen={open} />; })}</div>
    </div>
  );
}

/** Short labels for the home-screen grid: the full English app names do not fit under an icon (the full name still shows inside the app and in search) */
const SHORT: Record<string, string> = { bank: 'Bank', house: 'Homes', plan: 'Home Plan', task: 'Hustle', guide: 'Guide', biz: 'Business', life: 'My Life', rank: 'Rich List', vroom: 'Voice', slang: 'Slang', stock: 'Stocks', album: 'Stamps', paper: 'News', garden: 'Garden', nb: 'Neighbours', qq: 'Community' };
/** The strip along the top of the screen, as on any phone: the time, then signal, "5G" and the battery. No carrier name.
    The battery drains over the day and is back to full each morning (it is decoration: nothing in the game reads it) */
function StatusBar({ dark }: { dark: boolean }) {
  const mins = useGame((s) => s.mins), c = clock(worldMins(mins)), t = time12(c.hh, c.mm);
  const awake = (c.hh * 60 + c.mm - 420 + 1440) % 1440, pct = Math.max(9, 100 - Math.round(awake / 1440 * 88));
  return (
    <div className={'ph-status' + (dark ? ' dark' : '')} aria-hidden>
      <span>{t.text} {t.ap}</span>
      <span><i className="sig"><b /><b /><b /><b /></i>5G<i className="bat"><b style={{ width: pct + '%' }} /></i>{pct}%</span>
    </div>
  );
}
export default function Phone() {
  const show = useGame((s) => s.panel === 'phone');
  const [momentGroup, setMomentGroup] = useState<Group | null>(null);
  const [app, setApp] = useState<string | null>(null); const [peer, setPeer] = useState<Pub | null>(null);
  const seq = usePhoneSequence();
  const wasOpen = useRef(false);
  useEffect(() => {
    if (show) {
      const target = takePhoneTarget();
      if (target || !wasOpen.current) { setApp(target?.app ?? null); setPeer(target?.peer ?? null); setMomentGroup(target?.group ?? null); }
    }
    wasOpen.current = show;
  }, [seq, show]);
  /* The page was opened from a friend's game invite (?game=…&room=…): open the phone on Games, which goes straight to that room.
     Phone is only mounted once there is a character, so a brand-new player gets here right after sign-up */
  useEffect(() => { if (readInviteFromAddress()) openPhone('game'); }, []);
  useEffect(() => { if (!show && getResidentChat().fromInbox) closeResident(); }, [show]);
  if (!show) return null;
  const back =() => { if (getResidentChat().fromInbox) closeResident(); setApp(null); setPeer(null); setMomentGroup(null); }; const close = () => set({ panel: get().shift ? null : insideNow()?.place ?? null });
  const open = (id: string) => { if (id === 'map') { tapMap(); return; } setApp(id); };
  let screen: ReactNode;
  if (!app) screen = <Home open={open} close={close} />;
  else if (app === 'plan') screen = <PlanApp back={back} open={open} />;
  else if (app === 'find') screen = <FindApp back={back} />;
  else if (app === 'wx') screen = <Wx key={momentGroup?.id || peer?.id || 'inbox'} back={back} startWith={peer} startGroup={momentGroup} />;
  else if (app === 'qq') screen = <Qq back={back} />;
  else if (app === 'paper') screen = <PaperApp back={back} />;
  else if (app === 'garden') screen = <GardenApp back={back} />;
  else if (app === 'nb') screen = <NeighborApp back={back} />;
  else if (app === 'guide') screen = <GuideApp back={back} />;
  else if (app === 'meetups' || app === 'memories') screen = <MeetupHub back={back} album={app === 'memories'} peer={peer} />;
  else if (app === 'album') screen = <AlbumApp back={back} />;
  else if (app === 'stock') screen = <StockApp back={back} />;
  else if (app === 'slang') screen = <SlangApp back={back} />;
  else if (app === 'vroom') screen = <Vroom back={back} />;
  else if (app === 'game') screen = <GamesApp back={back} startWith={peer} />;
  else if (app === 'red') screen = <Chirp back={back} />;
  else if (SCREENS[app]) screen = SCREENS[app]({ back });
  else screen = <div className="ph-app"><Head title={APPS.find((a) => a.id === app)?.name || ''} onBack={back} /><div className="ph-body"><div className="ph-empty">This app is still in development.</div></div></div>;
  return (
    <div className="ph-scrim" onClick={close}>
      <div className="ph" onClick={(e) => e.stopPropagation()}>
        <div className="ph-notch" />
        <div className={'ph-screen' + (app ? ' in-app' : '')}><StatusBar dark={!!app} />{screen}</div>
        <button className="ph-bar" onClick={app ? back : close} aria-label={app ? 'Back to home screen' : 'Put phone away'} />
      </div>
    </div>
  );
}

'use client';
import { shiftComplete, NEXT_SHIFT, pausedWork, pauseShift, onDuty } from './store';
import CityMore from './CityMore';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import {
  FOODS, FURN, JOBS, advance, buyEbike, buyFurn, canTake, changeLook, submitShiftTask, settleWorkedShift, rideWaitMs, plateEbike, activateFurn, clock, dayOf, doAct, eat, enterPlace, homeDo, input, moodLabel, payOwed, publicToilet, quitJob,
  resetGame, rotateFurn, set, sleep, storeFurn, takeJob, todayEvent, travel, useGame, work, type District, setStyle, applyGongzu, startStall, finishStall, closeEnding, reopenEnding, nextDream, worthOf, savingStopped, actCost, buyGold, sellGold, rollMoment } from './store';
import { BY_NAME, MOMENTS, momentOdds, type Moment } from './moments';
import { GOLD_BACK, GOLD_FEE, goldMove, goldPrice } from './gold';
import { VEG_PRICE, vegDeal } from './data';
import { buyVeg, vegMax } from './store';
import PosterGallery, { AdvertiseHere } from './PosterGallery';
import { COST_TEXT, SPOT_OF_PLACE, hoursText, type Spot } from './spots'; import { shutNow } from './roomDo';
import { STREET_IDS } from './data';
import { ACTS, DISTRICTS, EBIKE_PRICE, HOMES, LOOK_SHOPS, NEEDS, PLACE_DEFS, PLATE_PRICE, QUIZ, SICK, type Need } from './data';
import { PALETTE, packLook, unpackLook } from './Person';
import { StreetTalk } from './Social';
import { realClockOn, todOf, weekName, worldMins } from './realClock';
import { toggleMapNames, useMapNames } from './mapNames';
import { originHomeNote, originIntro, originOf } from './origins';
import FirstMeetGuide from './FirstMeetGuide';
import { Row } from './phone/ui'; import RestartRow from './RestartRow';
import { openPhone } from './phone/Phone';
import GoalChip from './GoalChip';
import FurnShop from './FurnShop'; import { CATALOG, metaOf } from './furnCatalog';
import { insideNow } from './inside'; import { collapseVenue } from './venueSheet';
import { openTrip } from './trip';
import { outOfHome, stayPut, tapHome, tapMap, tapWork } from './moveDo';
import { workWhere } from './workplaces';
import { SHIFT_HOURS, SHIFT_LABEL, normHours, shiftQuote, wageLine, wageText } from './pay'; import { setWorkHours } from './store';
import { openMe } from './meUi'; import { openShare } from './shareUi';
import { ROOM_ITEMS } from './data';
import { isMotorcycle, ownedMotorcycle } from './motorcycles';
import BottomNav from './BottomNav';
import { CashChip, LiveChip } from './TopBits';
import { sfx } from './sfx';
import MusicButton from './MusicButton';
import { finishRide, dropErrand, emote, claimStarter, sellCar, crossBorder, getPermit, adoptPet, applyHukou, attendClass, feedPet, hukouPoints, playPet, rehomePet, setSkin } from './store';
import { loadResidentChat, useResidentUnread } from './residentChat';
import { SHOW_ORDER, inspectCar, openCarList, openUsedCars, openUsedBikes } from './carShopUi'; import { CAR_MODELS } from './carModels'; import { fmtMoney as fmtCarMoney } from './carShop';
import { DREAMS, MASH_CUPS, MASH_HITS, MASH_JOBS, MASH_SECS, mashScore, STALL_GOODS, STALL_SECS, SCREW_JOBS, SCREW_N, STYLES, TALENT_BONUS, weatherOf, type WorkStyle, FREEFOOD_UNDER, wishOf } from './data';
import { ERRANDS, PARTY, STARTER, starterTask, CARS, ABROAD, BORDER_FEE, PERMIT_FEE, COURSES, EDU, FLOORS, HUKOU_NEED, PETS, SHIFTS_PER_MONTH, WALLS, type PetKind } from './data';
import { leaveVisit, restartGame, startParty, unreadTotal, useNet, AD_FEE, bookAd, syncProfile } from './net';

const money = (n: number) => '$' + Math.round(n).toLocaleString('en-US');
const NEED_KEYS = Object.keys(NEEDS) as Need[];

/** 小游戏按真实时间倒计时。切走页面的那段不能算进去（不然回来发现已经超时，或者城管已经把摊收了）：回来时把离开了多久告诉小游戏，让它把起点往后挪 */
function pauseWhileHidden(shift: (awayMs: number) => void): () => void {
  let at = 0;
  const f = () => { if (document.hidden) at = performance.now(); else if (at) { shift(performance.now() - at); at = 0; } };
  document.addEventListener('visibilitychange', f); return () => document.removeEventListener('visibilitychange', f);
}
/** 这个按键是不是敲在输入框里的（是的话，游戏的快捷键不要抢） */
const typing = (e: KeyboardEvent) => { const t = e.target as HTMLElement | null; return !!t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable); };
function Toast() {
  const t = useGame((s) => s.toast), id = useGame((s) => s.toastId);
  const [show, setShow] = useState(false);
  useEffect(() => { if (!id) return; setShow(true); const h = setTimeout(() => setShow(false), 3400); return () => clearTimeout(h); }, [id]);
  return show && t ? <div className="toast">{t}</div> : null;
}
export function Stick() {
  const ref = useRef<HTMLDivElement>(null); const [k, setK] = useState({ x: 0, y: 0 });
  const mv = (e: React.PointerEvent) => {
    const r = ref.current!.getBoundingClientRect(); let dx = e.clientX - r.left - r.width / 2, dy = e.clientY - r.top - r.height / 2;
    const m = Math.hypot(dx, dy), max = r.width / 2 - 22; if (m > max) { dx = (dx / m) * max; dy = (dy / m) * max; }
    input.x = dx / max; input.y = dy / max; setK({ x: dx, y: dy });
  };
  const up = () => { input.x = 0; input.y = 0; setK({ x: 0, y: 0 }); };
  /* 摇杆正推着的时候它被收起来（比如打开了面板）：把方向归零，不然小人会一直朝那个方向走 */
  useEffect(() => () => { input.x = 0; input.y = 0; }, []);
  return (
    <div className="stick" ref={ref}
      onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); mv(e); }}
      onPointerMove={(e) => { if (e.buttons || e.pointerType === 'touch') mv(e); }} onPointerUp={up} onPointerCancel={up}>
      <div className="knob" style={{ transform: `translate(${k.x}px, ${k.y}px)` }} />
    </div>
  );
}
/* 是 0 的不写；负数不要写成“+-3” */
const foodSub = (f: (typeof FOODS)[string]) => ([['Hunger', f.hunger], ['Energy', f.energy], ['Fun', f.fun]] as [string, number][]).filter(([, v]) => v).map(([k, v]) => `${k} ${v > 0 ? '+' : ''}${v}`).join(' · ');

/** 换衣服 / 染发：点色块直接换 */
function LookShop({ kind }: { kind: string }) {
  const look = useGame((s) => s.look), cash = useGame((s) => s.money); const l = unpackLook(look);
  return (
    <>
      {LOOK_SHOPS[kind].map((it) => (
        <div className="lookrow" key={it.part}>
          <div><b>{it.label}</b><small>{money(it.price)} · Pick a colour</small></div>
          <div className="swatches">{PALETTE[it.part].map((c, i) => (
            <button key={c} aria-label={`${it.label} ${i + 1}`} className={l[it.part] === i ? 'on' : ''} style={{ background: c }} disabled={l[it.part] === i || cash < it.price}
              onClick={() => { changeLook(packLook({ ...l, [it.part]: i }), it.price, it.label); syncProfile(); }} />
          ))}</div>
        </div>
      ))}
    </>
  );
}

/** 上班中：进度条走完这一班结束；中途老细考一句多伦多话，答对多拿 15% */
/** 打螺丝：指针在传送带上来回走，走到中间的绿区按下去算拧紧一颗。一共十颗，越往后越快 */
function ScrewGame({ onDone }: { onDone: (score: number) => void }) {
  const [n, setN] = useState(0); const [hits, setHits] = useState(0); const [flash, setFlash] = useState('');
  const pos = useRef(0), dot = useRef<HTMLElement>(null), over = useRef(false), cnt = useRef({ n: 0, hits: 0 }), phase = useRef(0), last = useRef(0);
  const ZONE = 0.13;
  useEffect(() => {
    let raf = 0; last.current = performance.now();
    const tick = (t: number) => {
      // 每拧一颗，传送带快一点
      const speed = 0.75 + cnt.current.n * 0.07; phase.current = (phase.current + ((t - last.current) / 1000) * speed) % 2; last.current = t;
      pos.current = phase.current < 1 ? phase.current : 2 - phase.current;
      if (dot.current) dot.current.style.left = pos.current * 100 + '%';
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    // 干满三十秒还没打完，就按已经打中的算
    const cap = setTimeout(() => { if (!over.current) { over.current = true; doneRef.current(cnt.current.hits / SCREW_N); } }, 30000);
    return () => { cancelAnimationFrame(raf); clearTimeout(cap); };
    /* 只在开工时设一次。以前依赖 onDone，而它每次重画都是新的（顶栏的时钟半秒就重画一次），所以这个“三十秒封顶”每半秒被重置一次，永远到不了 */
  }, []);
  const doneRef = useRef(onDone); doneRef.current = onDone;
  const press = () => {
    if (over.current) return;
    const ok = Math.abs(pos.current - 0.5) <= ZONE; cnt.current = { n: cnt.current.n + 1, hits: cnt.current.hits + (ok ? 1 : 0) };
    setN(cnt.current.n); setHits(cnt.current.hits); setFlash(ok ? '✔ Tight' : '✘ Crooked. Redo it'); sfx(ok ? 'door' : 'bad');
    if (cnt.current.n >= SCREW_N) { over.current = true; const sc = cnt.current.hits / SCREW_N; setTimeout(() => doneRef.current(sc), 600); }
  };
  useEffect(() => {
    const key = (e: KeyboardEvent) => { if (e.repeat || typing(e)) return; if (e.code === 'Space' || e.code === 'Enter') { e.preventDefault(); press(); } };
    window.addEventListener('keydown', key); return () => window.removeEventListener('keydown', key);
    // press 只读 ref，不需要跟着重新绑定
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return (
    <>
      <div className="note">Press when the part reaches the green slot (spacebar works too). There are {SCREW_N} screws in all, and the belt keeps speeding up.</div>
      <div className="belt"><i className="zone" style={{ left: `${(0.5 - ZONE) * 100}%`, width: `${ZONE * 200}%` }} /><b ref={dot as React.RefObject<HTMLElement>}>🔩</b></div>
      <div className="screwrow"><span>Page {Math.min(n + 1, SCREW_N)} / {SCREW_N} screws</span><span>Tightened {hits} screws</span><span className={flash.startsWith('✔') ? 'ok' : 'no'}>{flash}</span></div>
      <button className="screwbtn" disabled={n >= SCREW_N} onPointerDown={(e) => { e.preventDefault(); press(); }}>Drive!</button>
      <div className="note">Miss every one and pay drops to 85%; hit them all for 1.3×. The line lead says: steady hands, quick eyes.</div>
    </>
  );
}

/** 摆摊：客人冒出来就点一下收钱；“城管来了”亮起来要马上喊走鬼，慢了就被逮到。有固定摊位的人不用怕 */
function StallGame({ safe, onDone }: { safe: boolean; onDone: (sold: number, caught: boolean) => void }) {
  const [left, setLeft] = useState(STALL_SECS); const [sold, setSold] = useState(0); const [slots, setSlots] = useState<({ id: number; text: string; until: number } | null)[]>([null, null, null, null]);
  const [raid, setRaid] = useState(0); const [hide, setHide] = useState(0);
  const st = useRef({ sold: 0, over: false, nextId: 1, raids: [] as number[], t0: 0, raidUntil: 0, hideUntil: 0 });
  useEffect(() => {
    const s = st.current; s.t0 = performance.now();
    // 城管来一到两趟，时间不固定
    s.raids = safe ? [] : [3500 + Math.random() * 3500, ...(Math.random() < 0.6 ? [9500 + Math.random() * 3500] : [])];
    const finish = (caught: boolean) => { if (s.over) return; s.over = true; clearInterval(h); setTimeout(() => onDone(s.sold, caught), caught ? 900 : 300); };
    const h = setInterval(() => {
      const t = performance.now() - s.t0;
      setLeft(Math.max(0, Math.ceil(STALL_SECS - t / 1000)));
      if (s.raidUntil && t > s.raidUntil) { s.raidUntil = 0; setRaid(0); return finish(true); } // 没来得及喊
      if (!s.raidUntil && s.raids.length && t > s.raids[0]) { s.raids.shift(); s.raidUntil = t + 1700; setRaid(s.raidUntil); sfx('bad'); }
      if (s.hideUntil && t > s.hideUntil) { s.hideUntil = 0; setHide(0); }
      // 客人：躲城管的时候没人来
      setSlots((cur) => {
        const next = cur.map((c) => (c && t > c.until ? null : c));
        if (!s.hideUntil && !s.raidUntil && Math.random() < 0.34) { const free = next.map((c, i) => (c ? -1 : i)).filter((i) => i >= 0); if (free.length) { const i = free[Math.floor(Math.random() * free.length)]; next[i] = { id: s.nextId++, text: STALL_GOODS[Math.floor(Math.random() * STALL_GOODS.length)], until: t + 1500 }; } }
        return next;
      });
      if (t >= STALL_SECS * 1000) finish(false);
    }, 150);
    const off = pauseWhileHidden((away) => { s.t0 += away; });
    return () => { clearInterval(h); off(); };
  }, [safe, onDone]);
  const sell = (i: number) => { const s = st.current; if (s.over || s.hideUntil || s.raidUntil) return; setSlots((cur) => { if (!cur[i]) return cur; s.sold++; setSold(s.sold); sfx('coin'); const n = cur.slice(); n[i] = null; return n; }); };
  const run = () => { const s = st.current; if (!s.raidUntil || s.over) return; const t = performance.now() - s.t0; s.raidUntil = 0; setRaid(0); s.hideUntil = t + 1400; setHide(s.hideUntil); setSlots([null, null, null, null]); sfx('door'); };
  return (
    <>
      <div className="note">Tap customers as they pop up to take their money.{safe ? 'You have a permanent stall. By-law leaves you alone.' : 'When "By-law\'s coming!" appears, tap the run button right away. Too slow and you\'re caught.'}</div>
      <div className="screwrow"><span>Another {left} sec</span><span>Made {sold} sales</span><span>{hide ? 'Pushing the cart into an alley…' : ''}</span></div>
      <div className={'stall' + (raid ? ' raid' : '') + (hide ? ' hide' : '')}>
        {slots.map((c, i) => <button key={i} className={c ? 'on' : ''} disabled={!c} onPointerDown={(e) => { e.preventDefault(); sell(i); }}>{c ? c.text : ''}</button>)}
      </div>
      {raid ? <button className="screwbtn raidbtn" onPointerDown={(e) => { e.preventDefault(); run(); }}>🚨 By-law's coming! Run!</button> : <div className="note" style={{ textAlign: 'center' }}>{hide ? 'Waiting for them to leave…' : '"Three pairs for ten bucks, take your pick!"'}</div>}
    </>
  );
}
/** 开场白：建好角色后出现一次，三页，点一下翻页 */
function Intro() {
  const seen = useGame((s) => s.seenIntro), created = useGame((s) => s.created);
  const name = useGame((s) => s.name), money0 = useGame((s) => s.money), home = useGame((s) => s.home), rent = useGame((s) => s.rent), origin = useGame((s) => s.origin), dream = useGame((s) => s.dream);
  const debt = useGame((s) => s.debt), today = useGame((s) => Math.floor(s.mins / 1440));
  const [page, setPage] = useState(0), [shownAt] = useState(() => performance.now()); /* 开局按钮连点两下时，第二下会落在开场白上把第一页（出身那一页和「存一张出身签」）翻过去：开场白出来之前、或者出来以后 0.6 秒以内按下的那一下不翻页。按的是手指按下的时刻（event.timeStamp），不是处理的时刻——开局要搭整座城，第二下排队排到一秒以后才处理 */
  if (seen || !created) return null;
  const h = HOMES[home]; const cash = '$' + Math.round(money0).toLocaleString('en-US');
  const pages = [
    /* 头两页跟着出身走：抽到了什么签、怎么到的多伦多（origins.ts） */
    ...originIntro(origin, { name, cash, debt: debt ? { amt: debt.amt, days: debt.due - today } : null }),
    { icon: '🔑', title: h?.name || 'Your first place', text: `${h?.area || 'Parkdale'} · ${cash} on hand · $${rent.toLocaleString('en-CA')} weekly rent.\n\n${originHomeNote(origin)}Your first goal is “${DREAMS[dream]?.name || 'Find your feet in Toronto'}”. Open the map to explore or check the Newcomer Guide on your phone.` },
  ];
  const p = pages[page], last = page === pages.length - 1;
  return (
    <div className="scrim intro" onClick={(e) => (e.timeStamp - shownAt < 600 ? undefined : last ? set({ seenIntro: true }) : setPage(page + 1))}>
      <div className="card introcard">
        <div className="intro-icon">{p.icon}</div>
        <b className="intro-title">{p.title}</b>
        <p className="intro-text">{p.text}</p>
        <div className="intro-foot"><span>{pages.map((_, i) => <i key={i} className={i === page ? 'on' : ''} />)}</span>{/* 出身认不出来（老存档、坏存档）时出不了出身签的分享卡，按钮点了没反应，所以只在认得出时出现 */}{page === 0 && originOf(origin) && <button className="sh-open" onClick={(e) => { e.stopPropagation(); openShare('origin'); }}>Save your origin draw</button>}<button>{last ? 'Explore Toronto' : 'Continue'}</button></div>
      </div>
    </div>
  );
}

/** 结局卡：梦想达成时弹出来，回头看看这一路，再选下一个目标 */
function Ending() {
  const show = useGame((s) => s.endShow); const s = useGame((x) => x); const friends = useNet((x) => x.friends.length);
  if (!show) return null;
  const c = clock(s.mins); const left = Object.keys(DREAMS).filter((id) => !s.dreamsDone.includes(id));
  const rows: [string, string][] = [
    ['In Toronto', `Day ${c.day}`], ['Net worth', '$' + worthOf(s).toLocaleString('en-US')], ['Work', s.job ? JOBS[s.job].name : 'Between jobs'],
    ['Living in', HOMES[s.home]?.name || ''], ['Status', s.hukou ? 'Toronto status' : 'No PR yet'], ['Friends', friends + ' total'], ['Achievements', s.ach.length + ' total'], ['Check-ins', s.stamps.length + ' stamps'],
  ];
  return (
    <div className="scrim intro">
      <div className="card introcard ending">
        <div className="intro-icon">🏆</div>
        <b className="intro-title">Made It: {DREAMS[s.dream]?.name}</b>
        <p className="intro-text" style={{ textAlign: 'center' }}>{s.name}, remember the day you landed in Toronto? One suitcase, and you didn't know a soul.</p>
        <div className="endgrid">{rows.map(([k, v]) => <div key={k}><small>{k}</small><b>{v}</b></div>)}</div>
        {left.length > 0 ? (
          <>
            <div className="note" style={{ margin: '10px 0 6px' }}>There's a long road ahead. Set yourself a new goal (another $5,000 when you reach it):</div>
            <div className="endnext">{left.map((id) => <button key={id} onClick={() => nextDream(id)}><b>{DREAMS[id].name}</b><small>{DREAMS[id].desc}</small></button>)}</div>
          </>
        ) : <div className="note" style={{ margin: '10px 0 6px' }}>All six dreams achieved. This city has a place for you now.</div>}
        <div className="intro-foot"><button className="sh-open" onClick={() => openShare('dream')}>Save as image</button><button onClick={closeEnding}>{left.length ? 'Not yet, just keep living' : 'Carry on'}</button></div>
      </div>
    </div>
  );
}

function StallCard() {
  const mini = useGame((s) => s.mini), safe = useGame((s) => !!s.biz.stall);
  const done = useRef((sold: number, caught: boolean) => finishStall(sold, caught)).current;
  if (mini !== 'stall') return null;
  return (
    <div className="scrim">
      <div className="card">
        <div className="card-h"><b>🧺 Market stall</b></div>
        <div className="card-b"><StallGame safe={safe} onDone={done} /></div>
      </div>
    </div>
  );
}

/** 手打柠檬茶：每杯要捶够 12 下再封杯，不多不少。少了没味，多了柠檬皮的苦味全出来 */
function MashGame({ onDone }: { onDone: (score: number, note: string) => void }) {
  const [cup, setCup] = useState(0); const [taps, setTaps] = useState(0); const [left, setLeft] = useState(MASH_SECS); const [flash, setFlash] = useState('');
  const st = useRef({ cup: 0, taps: 0, t0: 0, scores: [] as number[], perfect: 0, busy: false, over: false });
  const seal = () => {
    const s = st.current; if (s.busy || s.over) return; s.busy = true;
    const sc = mashScore(s.taps); s.scores.push(sc); if (sc === 1) s.perfect++;
    setFlash(sc === 1 ? '✔ Just right. The customer says it hits the spot' : s.taps < MASH_HITS ? `✘ Only ${s.taps} pounds. No flavour` : `✘ ${s.taps} pounds. Overdone, it's bitter`); sfx(sc === 1 ? 'ok' : 'bad');
    setTimeout(() => {
      if (s.scores.length >= MASH_CUPS) { s.over = true; onDone(s.scores.reduce((a, b) => a + b, 0) / MASH_CUPS, `${MASH_CUPS} lemon teas, ${s.perfect} just right`); return; }
      s.cup++; s.taps = 0; s.t0 = performance.now(); s.busy = false; setCup(s.cup); setTaps(0); setFlash(''); setLeft(MASH_SECS);
    }, 650);
  };
  const tap = () => { const s = st.current; if (s.busy || s.over) return; s.taps++; setTaps(s.taps); sfx('door'); };
  useEffect(() => {
    const s = st.current; s.t0 = performance.now();
    const h = setInterval(() => { if (s.busy || s.over) return; const l = MASH_SECS - (performance.now() - s.t0) / 1000; setLeft(Math.max(0, l)); if (l <= 0) seal(); }, 100);
    const key = (e: KeyboardEvent) => { if (e.repeat || typing(e)) return; if (e.code === 'Space') { e.preventDefault(); tap(); } else if (e.code === 'Enter') { e.preventDefault(); seal(); } };
    window.addEventListener('keydown', key);
    const off = pauseWhileHidden((away) => { s.t0 += away; });
    return () => { clearInterval(h); window.removeEventListener('keydown', key); off(); };
    // seal 和 tap 只读写 ref，不需要跟着重新绑定
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return (
    <>
      <div className="note">Pound each cup {MASH_HITS} times, then seal it, no more, no less (spacebar to pound, Enter to seal). Too few and there's no flavour; too many and the bitterness of the peel comes out.</div>
      <div className="screwrow"><span>Page {Math.min(cup + 1, MASH_CUPS)} / {MASH_CUPS} cups</span><span>Pounded <b style={{ fontSize: 18, color: taps === MASH_HITS ? '#1b9e4b' : taps > MASH_HITS ? '#d0453a' : '#2b2540' }}>{taps}</b> times</span><span className={flash.startsWith('✔') ? 'ok' : 'no'}>{flash}</span></div>
      <div className="shiftbar"><i style={{ width: (left / MASH_SECS) * 100 + '%' }} /></div>
      <div className="mashrow">
        <button className="screwbtn" onPointerDown={(e) => { e.preventDefault(); tap(); }}>🍋 Pound!</button>
        <button className="screwbtn seal" onPointerDown={(e) => { e.preventDefault(); seal(); }}>Seal</button>
      </div>
      <div className="note">All three cups just right earns 1.3× pay; way off earns only 85%. Cups seal automatically when time runs out.</div>
    </>
  );
}

function ShiftCard() {
  const shift = useGame((s) => s.shift), job = useGame((s) => s.job);
  const [pct, setPct] = useState(0); const [picked, setPicked] = useState<number | null>(null); const barT = useRef<ReturnType<typeof setInterval> | null>(null);
  const phoneOpen=useGame(s=>s.panel==='phone');
  const [seconds, setSeconds] = useState(0);
  const screw = !!job && SCREW_JOBS.includes(job), mash = !!job && MASH_JOBS.includes(job);
  useEffect(() => {
    if (!shift) return;
    if (shift.result) {
      const tick = () => { setSeconds(Math.max(0, Math.ceil(((shift.until || 0) - Date.now()) / 1000))); settleWorkedShift(); };
      tick(); const interval = setInterval(tick, 250); return () => clearInterval(interval);
    }
    if (screw || mash) return; setPct(0); setPicked(null); const t0 = Date.now();
    const h = setInterval(() => { const p = Math.min(100, ((Date.now() - t0) / 16000) * 100); /* 关键时刻要读三个选项，给 16 秒 */ setPct(p); if (p >= 100) { clearInterval(h); submitShiftTask(shift, null); } }, 100);
    barT.current = h;
    return () => clearInterval(h);
  }, [shift, screw, mash]);
  if (!shift || !job) return null;
  const submit = (answer: number | null, score?: number, note?: string) => submitShiftTask(shift, answer, score, note);
  if (phoneOpen) return null;
  if (shift.result) return <aside className="shift-check"><b>{JOBS[job].name}</b><span>{Math.floor(seconds/60)}:{String(seconds%60).padStart(2,'0')} until payday</span><button onClick={()=>openPhone('wx')}>Messages</button> <button onClick={()=>openPhone('meetups')}>Meetups</button> <button onClick={pauseShift}>Pause shift</button></aside>;
  if (mash) return (
    <div className="scrim">
      <div className="card">
        <div className="card-h"><b>🍋 {JOBS[job].name} · Open for business</b></div>
        <div className="card-b"><MashGame key={shift.q + ':' + shift.order.join('')} onDone={(sc, note) => submit(null, sc, note)} /></div>
      </div>
    </div>
  );
  if (screw) return (
    <div className="scrim">
      <div className="card">
        <div className="card-h"><b>🔩 {JOBS[job].name} · Online</b></div>
        <div className="card-b"><ScrewGame key={shift.q + ':' + shift.order.join('')} onDone={(sc) => submit(null, sc)} /></div>
      </div>
    </div>
  );
  const mo = shift.m !== undefined ? MOMENTS[shift.m] : null;
  if (mo) return <MomentCard key={shift.q + ':' + shift.m} mo={mo} job={JOBS[job].name} pct={pct} finish={() => submit(null)} stop={() => { if (barT.current) clearInterval(barT.current); }} />;
  const q = QUIZ[shift.q];
  const choose = (i: number) => { if (picked !== null) return; if (barT.current) clearInterval(barT.current); /* 选了就停表：不然最后一秒选的答案会被“超时没答”抢先 */ setPicked(i); setTimeout(() => submit(i), 900); };
  return (
    <div className="scrim">
      <div className="card">
        <div className="card-h"><b>💼 {JOBS[job].name} · On shift</b></div>
        <div className="card-b">
          <div className="shiftbar"><i style={{ width: pct + '%' }} /></div>
          <div className="note">The boss quizzes you while you work:</div>
          <b className="quizq">{q.q}</b>
          <div className="quiz">{shift.order.map((i) => <button key={i} className={picked === null ? '' : i === q.ok ? 'right' : i === picked ? 'wrong' : ''} onClick={() => choose(i)}>{q.a[i]}</button>)}</div>
          <div className="note">Answer correctly for 15% extra. Skip the quiz for base pay. Your paycheque arrives when the shift ends.</div>
        </div>
      </div>
    </div>
  );
}

function Panel() {
  const panel = useGame((s) => s.panel), cash = useGame((s) => s.money), xp = useGame((s) => s.xp), job = useGame((s) => s.job), district = useGame((s) => s.district);
  const ebike = useGame((s) => s.ebike), style = useGame((s) => s.style), gongzu = useGame((s) => s.gongzu), vol = useGame((s) => s.vol), hours = 8;
  const atHome = useGame((s) => s.mode === 'room'); /* 家具店的窗口在家里和在街上那家店里都能开，话要跟着变 */
  const ad = useNet((s) => (s.ad && s.ad.until > Date.now() ? s.ad : null)); const [adText, setAdText] = useState('');
  const edu = useGame((s) => s.edu), study = useGame((s) => s.study), shebao = useGame((s) => s.shebao), shebaoWork = useGame((s) => s.shebaoWork), hukou = useGame((s) => s.hukou);
  useGame((s) => s.skills);
  const pet = useGame((s) => s.pet), permit = useGame((s) => s.permit), car = useGame((s) => s.car);
  const wall = useGame((s) => s.wall), floorSkin = useGame((s) => s.floor), skins = useGame((s) => s.skins);
  const owned = useGame((s) => s.owned), rentDay = useGame((s) => s.rentDay), mins = useGame((s) => s.mins), rent = useGame((s) => s.rent), owed = useGame((s) => s.owed), home = useGame((s) => s.home);
  const worked = useGame(shiftComplete), busy = useGame(onDuty), paused = useGame(pausedWork);
  if (!panel) return null;
  const close = () => set({ panel: null });
  const def = PLACE_DEFS[panel];
  const foods = (at: string) => Object.entries(FOODS).filter(([, f]) => f.at === at).map(([id, f]) => (
    <Row key={id} title={f.name} sub={foodSub(f)} btn={money(f.price)} off={cash < f.price} onClick={() => eat(id)} />
  ));
  const jobRows = (ids: string[]) => ids.map((id) => { const j = JOBS[id]; const why = canTake(id); return (
    <Row key={id} title={j.name} sub={`${wageLine(id)} · ${j.where}${why ? ` · ${why}` : ''}`} btn={job === id ? 'Current' : 'Take job'} off={job === id || !!why} onClick={() => takeJob(id)} />
  ); });
  const ev = todayEvent();
  const workRow = job
    ? <>
        <Row title={`Work: ${JOBS[job].name}${workWhere(job)}`} sub={worked ? NEXT_SHIFT : ev?.noWork ? 'Blizzard: the whole city is shut down' : 'Optional shift · ' + shiftQuote(job, hours, { style })} btn={worked ? 'Completed' : busy ? 'Pause shift' : paused ? 'Resume shift' : 'Walk to work'} off={worked || (!busy && !!ev?.noWork)} onClick={busy ? pauseShift : () => tapWork()} />
        <p>{paused ? Math.ceil(paused.remaining/60000)+' min left. Resume this job before midnight in Toronto.' : '8 game hours in 20 minutes. Finish to collect one paycheque per Toronto day.'}</p>
        <div className="note">Base pay {wageText(job)}. Explore and meet friends anytime. You can pause after your work task.</div>
        <div className="styles">{(Object.keys(STYLES) as WorkStyle[]).map((k) => <button key={k} className={style === k ? 'on' : ''} title={STYLES[k].desc} onClick={() => setStyle(k)}>{STYLES[k].icon} {STYLES[k].name}</button>)}</div>
        <div className="note">{STYLES[style].desc}.</div>
      </>
    : <div className="note">No job yet. Go to the North York Job Centre, or open "Jobs" on your phone.</div>;
  const left = Math.max(0, rentDay - dayOf(mins));
  let title = def?.name || '', icon = def?.icon || '', body: ReactNode = null;
  if (panel === 'work') { title = 'Work'; body = <>{workRow}{job && <Row title="Quit" sub="Walk out and start the search over" btn="Quit" onClick={quitJob} />}<div className="note">XP {Math.floor(xp)} · Next rent {money(rent)} · days left: {left} </div></>; }
  else if (panel === 'ad') { title = 'City billboards'; icon = '📺'; body = (
    <>
      <PosterGallery />
      <details className="board-booking"><summary>Book the city screen with game cash</summary>
      {ad
        ? <div className="note">Now showing:<b>"{ad.text}"</b> —— {ad.by}, for another {(() => { const m = Math.max(1, Math.ceil((ad.until - Date.now()) / 60000)); return m >= 90 ? `${Math.round(m / 60)} hours` : `${m} minutes`; })()}. Come back and book when the time is up.</div>
        : <>
          <input value={adText} maxLength={16} placeholder="Ad text, up to 16 characters. E.g. Ming's Tea, now open" onChange={(e) => setAdText(e.target.value)} style={{ width: '100%', padding: '9px 10px', borderRadius: 10, border: '1px solid #ddd', fontSize: 14, margin: '6px 0' }} />
          <Row title="Book a day" sub="Your game cash is charged when your message is approved" btn={money(AD_FEE)} off={cash < AD_FEE || adText.trim().length < 2} onClick={() => { bookAd(adText); close(); }} />
        </>}
      </details>
      <AdvertiseHere location="Toronto city billboards" />
    </>
  ); }
  else if (panel === 'party') { title = 'Throw a party · Book a venue'; icon = '🎉'; body = (
    <>
      {Object.entries(PARTY).map(([k, p]) => <Row key={k} title={`${+k >= 4 ? '📍 Venue: ' : '🏠 At home: '}${p.name}`} sub={`${p.desc}. Each guest gets Fun +${p.fun}, Social +${p.social}`} btn={money(p.cost)} off={cash < p.cost} onClick={() => { startParty(+k); close(); }} />)}
      <div className="note">A party lasts 30 minutes. Online friends get a notice, and visiting your home counts as attending; for each guest you get Social +14, Fun +10.</div>
    </>
  ); }
  else if (panel === 'menu') { title = 'Settings'; body = <RestartRow go={() => { restartGame(); }} />; }
  else if (def?.special === 'home') body = (
    <>
      <Row title="Go home" sub={HOMES[home]?.name} btn="How to get there" onClick={() => tapHome()} />
      {owed > 0 && <Row title="Pay back rent" sub={`You owe your landlord ${money(owed)}; your mood stays low while you owe`} btn="Pay" off={cash < owed} onClick={payOwed} />}
      {!pet && <Row title="Adopt a pet" sub="A cat, a dog or a parrot from the shelter; feed it every day and play with it often" btn="See them" onClick={() => set({ panel: 'pet' })} />}{/* the pet shop is no longer a door on the street (budget.ts): adoption is arranged from home */}
      <div className="note">{HOMES[home]?.name} · Rent {money(rent)}/week · due in {left} days. Want to move? Open "Find a Home" on your phone.</div>
    </>
  );
  else if (def?.special === 'shop') { if (atHome) title = 'Furniture catalog'; body = <FurnShop atHome={atHome} />; } /* catalog with tabs, thumbnails, wall paint and flooring (FurnShop.tsx) */
  else if (def?.special === 'metro') body = (
    <>
      {STREET_IDS.filter((d) => d !== district && !ABROAD.includes(d)).map((d) => <Row key={d} title={DISTRICTS[d].name} sub={`${DISTRICTS[d].line} · ${DISTRICTS[d].blurb}`} btn="How to get there" onClick={() => { set({ panel: null }); openTrip(d); }} />)}
      <div className="note">Tap "How to get there" to pick a way: walk (free), motorcycle, GO train or GO Train, Uber, or your own car; fare and time depend on distance. The GO train is most crowded at rush hour.</div>
    </>
  );
  else if (def?.special === 'ebike') body = (
    <>
      {ebike === 0 && <Row title="Buy an e-bike" sub="No more GO train fares wherever you go, and it's faster; a must for couriers" btn={money(EBIKE_PRICE)} off={cash < EBIKE_PRICE} onClick={buyEbike} />}
      {ebike === 1 && <Row title="Get a plate" sub="Ride without a plate and police may stop you for a $50 fine" btn={money(PLATE_PRICE)} off={cash < PLATE_PRICE} onClick={plateEbike} />}
      {ebike === 2 && <div className="note">Your motorcycle has its plate. Ride easy.</div>}
      <div className="note">E-bikes are all over Toronto. Some routes don't allow them, and don't charge one in the hallway: the fire inspector checks.</div>
    </>
  );
  else if (def?.special === 'cars') body = (
    <>
      {/* 2026-11-28: no more one-tap car rows. Every model opens its inspection card (AutoMallSheets.tsx); you buy from the checkout sheet, which shows every dollar first */}
      <Row title="Used Car Sales" sub="Pre-owned cars and motorcycles · compare year, mileage and price" btn="Used inventory" onClick={openUsedCars} />
      <Row title="🚗 Walk the showroom floor" sub="Eight models, all electric. Inspect them, compare up to three, see the full price before you pay" btn="Browse" onClick={openCarList} />
      {SHOW_ORDER.map((id) => { const c = CARS[id]; return (
        <Row key={id} title={c.name} sub={`${CAR_MODELS[id]?.bodyName ?? 'Car'} · Mood +${c.mood} · ${fmtCarMoney(c.price)}`} btn={car === id ? 'Driving' : 'Details'} off={car === id} onClick={() => inspectCar(id)} />
      ); })}
      {car && <Row title="Sell your current car" sub="Bought back at 70%" btn={money(Math.round(CARS[car].price * 0.7))} onClick={sellCar} />}
      <Row title="Motorcycles" sub="Browse commuter, scrambler and touring bikes" btn="See motorcycles" onClick={openUsedBikes} />
      {ebike === 1 && <Row title="Get your M2 licence and motorcycle plate" sub="Ride without a plate and police may stop you for a $50 fine" btn={money(PLATE_PRICE)} off={cash < PLATE_PRICE} onClick={plateEbike} />}
      <div className="note">{def.note} Driving is the fastest way around, but you pay for parking everywhere you go.</div>
    </>
  );
  else if (def?.special === 'port') body = (
    <>
      <Row title="Cross the border to Buffalo" sub={permit ? (panel === 'port_szb' ? 'After the border, a bus into the city, about 70 minutes' : 'Cross-border bus to Buffalo station, about 70 minutes') : 'Get a US visa first (City Hall, Downtown)'} btn={money(BORDER_FEE)} off={!permit || cash < BORDER_FEE} onClick={() => crossBorder('hk')} />
      {def.acts?.map((id) => { const a = ACTS[id]; return <Row key={id} title={a.name} sub={`${a.sub} · ${a.mins} min`} btn={actCost(id) ? money(actCost(id)) : 'Go'} off={cash < actCost(id)} onClick={() => (id === 'stall' ? startStall() : doAct(id))} />; })}
      <div className="note">{def.note}</div>
    </>
  );
  else if (def?.special === 'hkport') body = (
    <>
      <Row title="Back to Toronto" sub="Cross-border bus back over the border to St. Lawrence, about 70 minutes" btn={money(BORDER_FEE)} off={cash < BORDER_FEE} onClick={() => crossBorder('back')} />
      <div className="note">{def.note}</div>
    </>
  );
  else if (def?.special === 'pet') body = pet ? (
    <>
      <div className="note">{PETS[pet.kind].icon} {pet.name}({PETS[pet.kind].name}) · Closeness {pet.love} · {pet.fed === dayOf(mins) ? 'Fed today' : dayOf(mins) - pet.fed >= 2 ? 'Hungry for two days!' : 'Not fed yet today'}</div>
      <Row title="Feed" sub="Once a day, Mood +" btn={money(PETS[pet.kind].food)} off={pet.fed === dayOf(mins) || cash < PETS[pet.kind].food} onClick={feedPet} />
      <Row title="Play with it" sub="20 min · Fun +18 · Social +8" btn="Play" onClick={playPet} />
      <Row title="Rehome" sub="If you really can't keep up, find it a good home" btn="Rehome" onClick={() => { rehomePet(); close(); }} />
    </>
  ) : (
    <>
      {(Object.keys(PETS) as PetKind[]).map((k) => <Row key={k} title={`${PETS[k].icon} ${PETS[k].name}`} sub={`${PETS[k].desc} Food $${PETS[k].food}/day`} btn={money(PETS[k].price)} off={cash < PETS[k].price} onClick={() => adoptPet(k)} />)}
      <div className="note">{def.note}</div>
    </>
  );
  else if (def?.special === 'school') { const c = COURSES[edu]; body = (
    <>
      <div className="note">Current education: {EDU[edu]}{c ? ` · studying "${c.name}" ${study}/${c.lessons} classes` : ' · top level reached'}</div>
      {c && <Row title={`Take a ${c.name} class`} sub="2 hours · Energy -14 · Tech or Charisma +0.15" btn={money(c.fee)} off={cash < c.fee} onClick={attendClass} />}
      {def.acts?.map((id) => { const a = ACTS[id]; return <Row key={id} title={a.name} sub={`${a.sub} · ${a.mins} min`} btn={actCost(id) ? money(actCost(id)) : 'Go'} off={cash < actCost(id)} onClick={() => (id === 'stall' ? startStall() : doAct(id))} />; })}
      <div className="note">Each education level adds 8% pay and more immigration points (diploma 60, bachelor's 100).</div>
    </>
  ); }
  else if (def?.special === 'civic') { const p = hukouPoints(); body = (
    <>
      <div className="note">{hukou ? 'You already have Toronto status. You\'re a Torontonian now.' : `Immigration points ${p.total} / ${HUKOU_NEED}`}</div>
      <Row title="Education" sub={`${EDU[edu]} (night school at the Adult Learning Centre raises it)`} btn={`${p.edu} pts`} off onClick={() => {}} />
      <Row title="CPP" sub={`${shebao} months total, 5 pts a month, max 60 · this month ${shebaoWork}/${SHIFTS_PER_MONTH} shifts`} btn={`${p.shebao} pts`} off onClick={() => {}} />
      <Row title="Volunteering" sub={`${vol} hours total, 1 pt per 4 hours, max 10. Volunteer at the University of Toronto info booth`} btn={`${p.vol} pts`} off onClick={() => {}} />
      <Row title="Skills" sub="All five skills added up ×2, max 30 pts" btn={`${p.skill} pts`} off onClick={() => {}} />
      <Row title="Get a US visa" sub={permit ? 'All set. Cross the border at Union Station in St. Lawrence' : 'Needed for Buffalo. Photo and fingerprints, done in 40 minutes'} btn={permit ? 'Done' : money(PERMIT_FEE)} off={permit || cash < PERMIT_FEE} onClick={getPermit} />
      {!hukou && <Row title="Apply for PR" sub={`Apply once you have the points; the result is immediate. Settlement package $2,000, plus a talent grant of $${TALENT_BONUS[1]} with a diploma or $${TALENT_BONUS[2]} with a bachelor's`} btn="Apply" off={p.total < HUKOU_NEED} onClick={applyHukou} />}
      <Row title="Community housing waitlist" sub={gongzu === 1 ? 'You won the draw: Community Housing Unit (TCHC) in Regent Park, weekly rent $280. Move in through "Find a Home" on your phone' : gongzu === 0 ? 'On the waitlist. There\'s a draw every rent day; the result comes by text' : 'Government housing at a fraction of market rent. PR card holders only, by waitlist and draw'} btn={gongzu === 1 ? 'Selected' : gongzu === 0 ? 'Waitlisted' : 'Apply'} off={!hukou || gongzu >= 0} onClick={applyGongzu} />
      <div className="note">Gig work like day jobs and flyering doesn't pay into CPP; get a regular job, and every {SHIFTS_PER_MONTH} shifts count as one month.</div>
    </>
  ); }
  else if (def?.special === 'bank') { const shut = shutNow(panel, mins), spot = SPOT_OF_PLACE[panel]; /* 营业厅有营业时间：关着门的时候和别的地标那张卡一样写「没开门」、理财小课上不了（look-4-find：晚上从「找地方」坐车过去，卡上照常能上课，屋里却只剩值班的）；手机银行不看钟点 */ body = <>{shut && spot && <div className="note">Closed right now ({hoursText(spot)}); mobile banking still works.</div>}<Row title="Open mobile banking" sub="Deposit, withdraw, see transactions" btn="Turn on" onClick={() => openPhone('bank')} />{def.acts?.map((id) => { const a = ACTS[id]; return <Row key={id} title={a.name} sub={`${a.sub} · ${a.mins} min`} btn={shut ? 'Closed' : actCost(id) ? money(actCost(id)) : 'Go'} off={shut || cash < actCost(id)} onClick={() => doAct(id)} />; })}{def.jobs && jobRows(def.jobs)}<div className="note">Savings earn 0.05% interest daily.</div></>; }
  else if (def) { const spot = SPOT_OF_PLACE[panel] || null, shut = shutNow(panel, mins); /* 和屋里🖐那一列同一句：地标里的展厅、演出厅跟着这栋楼开门关门（roomDo.ts 的 hoursOf） */ body = (
    <>
      {spot && <SpotCard s={spot} shut={shut} />}
      {def.special === 'board' && <div className="note">Your XP: {Math.floor(xp)} (work raises it). More openings in "Jobs" on your phone.</div>}
      {def.foods && foods(def.foods)}
      {def.foods === 'store' && <Row title="Use the washroom" sub="The boss says: customers only. Ah, fine, go ahead" btn="Go" onClick={publicToilet} />}
      {def.acts?.map((id) => { const a = ACTS[id]; return <Row key={id} title={a.name} sub={`${a.sub} · ${a.mins} min`} btn={shut ? 'Closed' : actCost(id) ? money(actCost(id)) : 'Go'} off={shut || cash < actCost(id)} onClick={() => (id === 'stall' ? startStall() : doAct(id))} />; })}
      {panel === 'goldmkt' && <GoldRows />}
      {panel === 'qdm' && <QdmRows />}
      {def.special === 'house' && <Row title="See what's for rent now" sub="Open &quot;Find a Home&quot; on your phone: rent, deposit, distance to the GO train" btn="Turn on" onClick={() => openPhone('house')} />}
      {def.look && <LookShop kind={def.look} />}
      {def.jobs && jobRows(def.jobs)}
      {def.note && <div className="note">{def.note}</div>}
      {def.jobs && workRow}
    </>
  ); }
  return (
    <div className="scrim place-scrim" onClick={close}>{/* place-scrim: hidden while you are inside this place with its card collapsed (insidecam.css, venueSheet.ts) */}
      <div className="card" onClick={(e) => e.stopPropagation()}>
        <div className="card-h"><b>{icon} {title}</b><span className="cash">{money(cash)}</span><button className="x" onClick={() => { if (insideNow()?.place === panel) collapseVenue(); else close(); }}>✕</button></div>{/* inside the place ✕ folds the card back into the bar (going out is the bar's ← button); elsewhere it closes as before */}
        <div className="card-b">{body}</div>
      </div>
    </div>
  );
}

/** 最缺的那一项低于 35 时，给一个“一键解决”的按钮（上班答题、开着面板时不打扰） */
/** 这一页已经停止存档的时候，屏幕上方一直挂着一条提示（只弹一下的话，切回来的人看不到） */
function NoSaveBar() {
  const stopped = useGame(() => savingStopped());
  return stopped ? <div className="nosave">This tab no longer saves (the game is open in another tab, or the save was replaced). Play in that tab, or close it and refresh here.</div> : null;
}
function Smart() {
  const low = useGame((s) => { let k: Need | null = null, v = 35; for (const n of NEED_KEYS) if (s[n] < v) { v = s[n]; k = n; } return k; });
  const mode = useGame((s) => s.mode), busy = useGame((s) => !!s.panel || !!s.shift || !!s.placing || !!s.mini), visit = useNet((s) => s.visit);
  // 身上的钱连一份外卖都点不起（现金加存款不到爱心盒饭的线）；有没有好友在线；今天的心愿满足了没有
  const broke = useGame((s) => s.money + s.bank < FREEFOOD_UNDER), freeToday = useGame((s) => s.freeDay === dayOf(s.mins));
  const friendOn = useNet((s) => s.friends.some((f) => f.on));
  const dreamOpen = useGame((s) => s.dreamDone && !s.endShow && Object.keys(DREAMS).some((id) => !s.dreamsDone.includes(id)));
  const wishDone = useGame((s) => s.wishDay === dayOf(s.mins)), day = useGame((s) => dayOf(s.mins)), created = useGame((s) => s.created);
  if (busy || visit || !created) return null;
  // 没有哪项告急的时候，轻轻提一下今天的心愿
  if (!low && dreamOpen) return <button className="smart" onClick={reopenEnding}>🎯 Dream achieved · Pick your next goal</button>;
  if (!low) { if (wishDone || mode === 'room') return null; /* 屋里右边有一整块面板，心愿提示会被挡住一半，就不在屋里提了 */ const w = wishOf(day); return <button className="smart wish" title={w.how} onClick={() => openPhone('task')}>{w.icon} Today's wish: {w.text}</button>; }
  const home = (then?: 'sleep' | 'shower') => tapHome(then); /* 人在水牛城时第一次点只提醒、回不了屋：那就别接着睡觉冲凉 */
  const fix: Record<Need, { label: string; run: () => void }> = {
    hunger: broke && !freeToday ? { label: 'Hungry and broke · Grab a free meal', run: () => set({ panel: 'store' }) }
      : broke ? { label: 'No money for food and today\'s free meal is gone · Sleep early, get another tomorrow', run: () => { if (home('sleep')) sleep(); } } : { label: 'Hungry · Order delivery', run: () => openPhone('food') },
    energy: { label: 'Sleepy · Go home to sleep', run: () => { if (home('sleep')) sleep(); } },
    hygiene: { label: 'Sweaty · Go home and shower', run: () => { if (home('shower')) homeDo('shower'); } },
    bladder: { label: mode === 'room' ? 'Can\'t hold it · Use the toilet' : 'Can\'t hold it · Find a public washroom', run: () => (mode === 'room' ? homeDo('toilet') : publicToilet()) },
    fun: { label: 'Bored · Play a board game', run: () => openPhone('game') },
    social: friendOn ? { label: 'Haven\'t talked in a while · Chat with a friend', run: () => openPhone('wx') } : { label: 'Haven\'t talked in a while · Chat with a neighbour', run: () => openPhone('nb') },
  };
  return <button className="smart" onClick={fix[low].run}>{NEEDS[low].icon} {fix[low].label}</button>;
}

/** 头几次上街时提示怎么操作；十几秒后自己消失，也可以点掉。看过三次就不再出现 */
function WalkTip() {
  const spadina = useGame(s => s.district === 'zhongying');
  const [show, setShow] = useState(false);
  useEffect(() => {
    let n = 0; try { n = +(localStorage.getItem('szlife3d_tipwalk') || 0); } catch { /* 忽略 */ }
    if (n >= 3) return; try { localStorage.setItem('szlife3d_tipwalk', String(n + 1)); } catch { /* 忽略 */ }
    setShow(true); const h = setTimeout(() => setShow(false), 14000); return () => clearTimeout(h);
  }, []);
  if (!show) return null;
  return <button className="hint walk" onClick={() => setShow(false)}>{spadina ? 'Tap the pavement to walk · ' : ''}WASD or the joystick at bottom left to walk · Hold RUN to run · Drag to look around, scroll or pinch to zoom, Q/E to turn · Press E at a shop door to enter · Tap passersby to chat</button>;
}

/** 跑单时屏幕上方的计时条 */
function RideBar() {
  const ride = useGame((s) => s.ride); const [, tick] = useState(0);
  useEffect(() => { if (!ride) return; const h = setInterval(() => tick((n) => n + 1), 250); return () => clearInterval(h); }, [!!ride]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!ride) return null;
  const left = Math.max(0, Math.ceil((ride.end - performance.now()) / 1000));
  return (
    <div className="ridebar">
      <b>🛵 {left}″</b><span>Delivered {ride.n} sales</span><span className={ride.kind}>{ride.kind === 'pick' ? 'Pick up the order (yellow beam)' : 'Drop it off (green beam)'}</span>
      {rideWaitMs() > 0 ? <button onClick={pauseShift}>Pause shift</button> : <button onClick={finishRide}>Clock out</button>}
    </div>
  );
}

/** 手机竖着拿的时候提示横过来（横屏才看得全街景）。不强制：可以点掉，这次打开期间不再提示 */
function Rotate() {
  const [hide, setHide] = useState(false);
  if (hide) return null;
  return (
    <div className="rotate">
      <div><span>📱</span><b>Turn your phone sideways</b><small>Landscape shows the whole street and gives the buttons room.</small><button onClick={() => setHide(true)}>Play like this for now</button></div>
    </div>
  );
}

/** 手上接着的跑腿：提醒去哪、能放弃 */
function ErrandChip() {
  const id = useGame((s) => s.errand), panel = useGame((s) => s.panel), hasGuide = useGame((s) => !!STARTER[s.starter.step]);
  const e = id ? ERRANDS[id] : null; if (!e || panel === 'phone') return null;
  return (
    <div className="guide errand" style={{ top: hasGuide ? 140 : 66 }}>
      <b>🧧 Errand: {e.task}</b><small>{e.district ? `go to ${DISTRICTS[e.district].name}` : 'any district works'} · Fee ${e.reward}</small>
      <button className="x" title="Cancel errand" onClick={dropErrand}>✕</button>
    </div>
  );
}

/** 新手任务小条：常驻在屏幕左上，告诉新玩家下一步做什么；做完了点一下领奖 */
function Guide() {
  const st = useGame((s) => s.starter), panel = useGame((s) => s.panel); const [fold, setFold] = useState(false);
  const cur = starterTask(st);
  if (cur?.id === 'meetPlayer') return <FirstMeetGuide ready={st.ready} reward={cur.reward} hint={cur.hint} />;
  if (!cur || panel === 'phone') return null;
  if (fold && !st.ready) return <button className="guide fold" title="Starter task" onClick={() => setFold(false)}>🎯 {st.step + 1}/{STARTER.length}</button>;
  return (
    <div className={'guide' + (st.ready ? ' ready' : '')}>
      <b>🎯 Starter task {st.step + 1}/{STARTER.length}: {cur.name}</b>
      <small>{st.ready ? 'Done!' : cur.hint}</small>
      {st.ready ? <button onClick={claimStarter}>Claim ${cur.reward}</button> : <button className="x" title="Hide" onClick={() => setFold(true)}>–</button>}
    </div>
  );
}

export default function Hud() {
  const evDay = useGame((s) => s.event.day), evId = useGame((s) => s.event.id);
  const mode = useGame((s) => s.mode), mins = useGame((s) => s.mins), cash = useGame((s) => s.money), mood = useGame((s) => Math.round(s.mood));
  const mapNames = useMapNames();
  // 顶栏写的是现在住的地方：自己买的房叫“我的家”，订了场地办聚会的时候是场地的名字，别的时候是住处的名字
  const homeName = useGame((g) => (g.owns.includes(g.home) ? 'My Home · ' : '') + (HOMES[g.home]?.name || 'Rented room'));
  const petName = useGame(s => s.pet?.name);
  const bikeToPlace = useGame(s => s.ebike > 0 ? ownedMotorcycle(s.motorcycle) : null);
  const near = useGame((s) => s.near), district = useGame((s) => s.district), owned = useGame((s) => s.owned), placing = useGame((s) => s.placing);
  const cam = useGame((s) => s.cam), sick = useGame((s) => s.sick);
  const furn = useGame((s) => s.furn), sel = useGame((s) => s.panel), smsNew = useGame((s) => s.sms.filter((m) => !m.read).length);
  const unread = useNet(unreadTotal), visit = useNet((s) => s.visit);
  useEffect(() => {
    const kd = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null; if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT')) return;
      const k = e.key.toLowerCase(); if (k === 'p') set({ panel: sel === 'phone' ? null : 'phone' }); if (mode === 'street' && !sel) { if (k === '1') emote(3); if (k === '2') emote(4); if (k === '3') emote(5); } if (k === 'm') tapMap(); if (k === 'h') tapHome();
    };
    addEventListener('keydown', kd); return () => removeEventListener('keydown', kd);
  }, [sel, mode]);
  const c = clock(worldMins(mins)); /* 钟点是现实里的多伦多时间；“第几天”还是游戏里过的天数 */
  const where = mode === 'map' ? 'Toronto' : mode === 'room' ? (visit ? (visit.venue && PARTY[visit.venue] ? visit.name + '\'s ' + PARTY[visit.venue].name : visit.name + '\'s home') : homeName) : DISTRICTS[district].name;
  const selFurn = sel?.startsWith('f:') ? furn.find((f) => f.id === +sel.slice(2)) : null;
  useEffect(loadResidentChat, []);
  const badge = unread + smsNew + useResidentUnread();
  const nearDef = near ? PLACE_DEFS[near] : null;
  const wx = weatherOf(c.day - 1, evDay === c.day - 1 ? evId : null);
  return (
    <>
      <div className="top">
        <span className="top-where">📍 {where}</span>
        <button className="clock" title={realClockOn() ? `Today: ${wx.text}. The clock shows real-world time; tap to move the day ahead 3 hours (the clock doesn't change)` : `Today: ${wx.text}. Tap to skip ahead 3 hours`} onClick={() => advance(180)}>{wx.icon} <span className="wk">{weekName(c.week)} · </span>{c.text}<span className="dy"> · Day {c.day}</span><span className="tp"> · {wx.temp}℃</span></button>{/* 星期、气温各包一层：竖着拿的窄屏上顶栏放不下，先收这两样（globals.css 末尾） */}
        <button className="mood" title="My profile: status, goals, skills, relationships, career" onClick={() => openMe('needs')}>{moodLabel(mood)}</button>
        {sick && <button className="sick" title={SICK[sick].cure} onClick={() => set({ toast: `${SICK[sick].name}:${SICK[sick].desc} ${SICK[sick].cure}.`, toastId: Date.now() })}>{SICK[sick].icon} {SICK[sick].name}</button>}
        <LiveChip />
        <GoalChip />
        <MusicButton className="gear music" />
        <CashChip />
      </div>
      {/* the second row, under the bar (2026-11-28, the owner's reference): where you are, the Names switch on the map, More (the menu the gear used to open) */}
      <div className="top2">
        <span className="top2-where">📍 {where}</span>
        {mode === 'map' && <button className={'top2-btn' + (mapNames ? ' on' : '')} title="Keep the names of places up on the map (off: icons only, the name shows when you point at one)" aria-pressed={mapNames} onClick={toggleMapNames}>🏷️ Names</button>}
        <CityMore />
      </div>
      {mode === 'street' && sel === null && <Rotate />}
      <RideBar />
      <Smart /><NoSaveBar />
      <Guide />
      <ErrandChip />

      {mode === 'map' && <div className="hint">Drag to pan · Scroll/pinch to zoom · Every marker is a place you can enter: tap it to go there · Zoom in for neighbours' door plates · P opens the phone</div>}

      {mode === 'street' && (
        <>
          <Stick />
          <button className="run" onPointerDown={() => { input.run = true; }} onPointerUp={() => { input.run = false; }} onPointerLeave={() => { input.run = false; }}>Run</button>{/* 按住跑起来：屏幕上的字都是中文 */}
          {near && nearDef && <button className="enter" onClick={() => { if (!stayPut()) enterPlace(near); }}>{nearDef.icon} Enter {nearDef.name}<small> or press E</small></button>}
          <WalkTip />
          <StreetTalk />
          <div className="emotes">
            <button title="Clap (key 1)" onClick={() => emote(3)}>👏</button><button title="Sit (key 2)" onClick={() => emote(4)}>🧘</button><button title="Jump (key 3)" onClick={() => emote(5)}>🤸</button>
          </div>
          <button className="camsw" title="Switch view" onClick={() => set({ cam: cam === 'inside' ? 'above' : cam === 'above' ? 'eyes' : 'inside' })}>{cam === 'inside' ? '🧍 Over shoulder' : cam === 'above' ? '🏙️ Top-down' : '👁️ First person'}</button>
        </>
      )}

      {mode === 'room' && visit && (
        <>
          <div className="palette"><b>{visit.venue && PARTY[visit.venue] ? `You're at ${visit.name}'s ${PARTY[visit.venue].name}` : `You're visiting ${visit.name}'s home`}</b><div className="items"><span className="note">{visit.venue ? 'Eat, drink and say hi to everyone.' : 'Look around, but don\'t touch their things.'}</span></div></div>
          <button className="done" onClick={leaveVisit}>✓ Say goodbye</button>
        </>
      )}
      {mode === 'room' && !visit && (
        <>
          <div className="palette home-tools">
            <button className="home-pet-entry" onClick={() => set({panel:'pet'})}>{petName ? '🐾 '+petName : '🐾 Adopt a pet'}</button>
            <details className="home-actions"><summary>Home actions</summary>
            <div className="acts">
              <button onClick={sleep} title="At night you sleep until 7 am; in the day it's just a nap">{todOf(mins) >= 420 && todOf(mins) < 1080 ? '😴 Nap' : '😴 Sleep'}</button><button onClick={() => homeDo('shower')}>🚿 Shower</button><button onClick={() => homeDo('toilet')}>🚽 Toilet</button>
              <CookBtn /><button onClick={() => homeDo('tv')}>📺 Watch TV</button><button onClick={() => homeDo('study')}>📖 Study</button><button onClick={() => set({ panel: 'party' })}>🎉 Throw a party</button><button onClick={() => openPhone('garden')}>🥬 Garden</button>
            </div>
            </details>
            <details className="home-inventory">
              <summary>{placing ? `Place ${ROOM_ITEMS[placing].name} · tap the floor` : 'Arrange furniture'}</summary>
            <div className="items">
              {bikeToPlace && <button className={placing === bikeToPlace ? 'on' : ''} onClick={() => set({placing:placing === bikeToPlace ? null : bikeToPlace,panel:null})}>{furn.some(f => f.t === bikeToPlace) ? 'Move' : 'Place'} {ROOM_ITEMS[bikeToPlace].name}</button>}
              {Object.entries(owned).filter(([t, n]) => n > 0 && FURN[t]).map(([t, n]) => (
                <button key={t} className={placing === t ? 'on' : ''} onClick={() => set({ placing: placing === t ? null : t, panel: null })}>{FURN[t].name} ×{n}</button>
              ))}
              {!bikeToPlace && !Object.values(owned).some((n) => n > 0) && <span className="note">No furniture waiting to be placed. Open the furniture shop to buy some.</span>}
            </div>
            </details>
          </div>
          {selFurn && (
            <div className="furn-act">
              <b>{ROOM_ITEMS[selFurn.t].name}</b>
              {isMotorcycle(selFurn.t) ? <button onClick={() => set({placing:selFurn.t,panel:null})}>Move motorcycle</button> : <button onClick={() => { activateFurn(selFurn.t); set({ panel: null }); }}>{({ bed: 'Sleep', tv: 'Watch TV', desk: 'Study', sofa: 'Rest', chair: 'Sit', fridge: 'Eat', plant: 'Water', shelf: 'Change clothes' } as Record<string, string>)[selFurn.t] || (CATALOG[selFurn.t] ? metaOf(selFurn.t).fx.use : 'Look')}</button>}
              <button onClick={() => rotateFurn(selFurn.id)}>↻ Rotate</button>
              <button onClick={() => { storeFurn(selFurn.id); set({ panel: null }); }}>Put away</button>
              <button onClick={() => set({ panel: null })}>✕</button>
            </div>
          )}
          <button className="done" onClick={() => outOfHome()}>✓ Go out</button>
        </>
      )}

      {/* 底下那一排：左边头像（外圈是六项需求）、中间去处、右边手机。2026-11-27 起在 BottomNav.tsx 里 */}
      <BottomNav badge={badge} />
      {!sel?.startsWith('f:') && !sel?.startsWith('p:') && sel !== 'phone' && <Panel />}
      <ShiftCard />
      <StallCard />
      <Intro />
      <Ending />
      <Toast />
    </>
  );
}

/** 小印度交易中心里的金豆柜台：今天的克价、买一颗、卖一颗 */
function GoldRows() {
  const mins = useGame((s) => s.mins), cash = useGame((s) => s.money), gold = useGame((s) => s.gold);
  const day = Math.floor(mins / 1440), p = goldPrice(day), mv = goldMove(day);
  return (
    <>
      <div className="note">Big screen at the door · Today's price <b>${p}</b> / gram ({mv === 0 ? 'same as yesterday' : mv > 0 ? `up ${mv} from yesterday` : `down ${-mv} from yesterday`}). Your jar holds {gold} gold beans{gold > 0 ? `, worth ${money(gold * p)} at today's price` : ''}.</div>
      <Row title="Buy one gold bean (1 g)" sub={`Price $${p}/g + workmanship $${GOLD_FEE} · counts toward net worth`} btn={money(p + GOLD_FEE)} off={cash < p + GOLD_FEE} onClick={() => buyGold(1)} />
      <Row title="Sell one to the counter" sub={`Price $${p}/g − buyback discount $${GOLD_BACK}`} btn={`+${money(p - GOLD_BACK)}`} off={gold < 1} onClick={() => sellGold(1)} />
    </>
  );
}

/** 地标的属性牌：一句话、几条事实、几点开门、花不花钱、最养什么、人气 */
function SpotCard({ s, shut }: { s: Spot; shut: boolean }) {
  return (
    <div className="spotcard">
      <div className="spot-blurb">{s.blurb}</div>
      <div className="spot-facts">{s.facts.map(([k, v]) => <span key={k}><i>{k}</i>{v}</span>)}</div>
      <div className="spot-tags"><em className={shut ? 'shut' : ''}>{shut ? `Closed right now (${hoursText(s)})` : hoursText(s)}</em><em>Cost: {COST_TEXT[s.cost]}</em><em>Best for: {s.good}</em><em>Buzz {'🔥'.repeat(s.hot)}</em></div>
    </div>
  );
}

/** 上班时的“关键时刻”：一件突发的事，三个办法，各标着靠什么、有几成把握 */
function MomentCard({ mo, job, pct, stop, finish }: { finish: () => void; mo: Moment; job: string; pct: number; stop: () => void }) {
  const skills = useGame((s) => s.skills); const [res, setRes] = useState<{ i: number; ok: boolean; text: string } | null>(null);
  const done = useRef(false);
  const pick = (i: number) => { if (res || done.current) return; done.current = true; stop(); const r = rollMoment(i); if (!r) { finish(); return; } setRes({ i, ok: r.ok, text: r.text }); setTimeout(() => finish(), 1900); };
  const skip = () => { if (res || done.current) return; done.current = true; stop(); finish(); };
  return (
    <div className="scrim">
      <div className="card moment">
        <div className="card-h"><b>💼 {job} · On shift</b><span className="mtag">Key moment</span></div>
        <div className="card-b">
          <div className="shiftbar"><i style={{ width: pct + '%' }} /></div>
          <b className="quizq">{mo.title}</b>
          <div className="note mtext">{mo.text}</div>
          <div className="mopts">
            {mo.opts.map((o, i) => { const odds = Math.round(momentOdds(o, skills) * 100); const risky = o.lose <= 0.8 || odds < 35;
              return (
                <button key={i} className={'mopt' + (res ? (res.i === i ? (res.ok ? ' right' : ' wrong') : ' dim') : '')} onClick={() => pick(i)} disabled={!!res}>
                  <span className="mlabel">{o.label}</span>
                  <span className={'mchip' + (risky ? ' risky' : '')}>{BY_NAME[o.by]} · {odds}%</span>
                  <small>Success {o.win >= 1 ? '+' : ''}{Math.round((o.win - 1) * 100)}% · Fail {Math.round((o.lose - 1) * 100)}%</small>
                </button>
              ); })}
          </div>
          {res ? <div className={'mres ' + (res.ok ? 'ok' : 'bad')}>{res.ok ? 'It worked: ' : 'It flopped: '}{res.text}</div>
            : <button className="mskip" onClick={skip}>Keep your head down and let it pass (normal pay)</button>}
        </div>
      </div>
    </div>
  );
}

/** 出租屋里的“做饭”按钮：屋里有买回来的菜就用它，没有就花 8 块随手买 */
function CookBtn() {
  const veg = useGame((s) => s.veg);
  return <button onClick={() => homeDo('cook')} title={veg > 0 ? 'Cook with the meat and greens you have at home, no extra cost' : 'Pick up a few groceries and cook a meal'}>🍳 {veg > 0 ? `Cook (${veg} portions at home)` : 'Cook $8'}</button>;
}

/** “不卖隔夜”的肉菜店：现在打几折、下一次什么时候再降、买一份 */
function QdmRows() {
  const mins = useGame((s) => s.mins), cash = useGame((s) => s.money), veg = useGame((s) => s.veg); useGame((s) => s.furn);
  const deal = vegDeal(mins), price = deal === null ? VEG_PRICE : Math.round(VEG_PRICE * deal), max = vegMax();
  let now: string;
  if (deal === null) now = 'Not open yet. Shelves are stocked at 7 am.';
  else if (deal === 1) now = 'Full price right now. From 7 pm tonight it\'s 10% off, with another 10% off every half hour; whatever\'s left at 11:30 is free.';
  else if (deal === 0) now = 'It\'s 11:30: leftovers are given away free, one per person.';
  else { const steps = Math.round(10 - deal * 10), next = 19 * 60 + steps * 30, hh = Math.floor(next / 60), mm = next % 60;
    now = `Everything is now at ${Math.round(deal * 10)}0% of full price; at ${hh}:${mm ? '30' : '00'} ${deal <= 0.1 ? 'it is free to take' : 'it drops another 10%'}.`; }
  return (
    <>
      <div className="note">{now} You have {veg} portions at home (room for {max} in all{max === 1 ? ', a fridge would hold 3' : ''}).</div>
      <Row title="Buy one portion of groceries (meat + greens)" sub="For cooking at home: Hunger +58, no more grocery cost" btn={deal === null ? 'Closed' : price === 0 ? 'Free' : money(price)} off={deal === null || cash < price || veg >= max} onClick={buyVeg} />
    </>
  );
}

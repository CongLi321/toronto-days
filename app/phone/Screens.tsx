'use client';
import { ownedMotorcycle } from '../motorcycles';
import { shiftComplete, NEXT_SHIFT, onDuty, pausedWork, pauseShift } from '../store';
import { MOTORCYCLES, MOTORCYCLE_IDS, isMotorcycle } from '../motorcycles';
import { CHAINS, chainShort } from '../brands';
import { NB_PERK_AT, NEIGHBORS, nbLine } from '../neighbors';
import { streetReply } from '../talk';
import { TIER_LABEL, normHours, shiftQuote, tierLabel, wageLine, fmtMoney as payMoney } from '../pay'; import { HOME_HOOD, fmtPrice, fmtRent } from '../housePrice';
import { tapWork } from '../moveDo';
import { workWhere } from '../workplaces';
import { ACHIEVEMENTS, borrow, buyHome, buyInsurance, extendHome, insured, repayDebt, set, closeCo, fire, hire, hukouPoints, learnPerk, openCo, openFixed, payLoan, perkPoints, withdrawGjj, worthOf } from '../store';
import { STREET_IDS, STYLES, WISH_XP, weatherOf, wishOf } from '../data';
import { CO, DEBT_DAYS, DEBT_OPTIONS, DEBT_RATE, INS_DAYS, INS_FEE, PERKS, levelOf } from '../data';
import { openTrip } from '../trip'; import { goPlace } from '../placeGo';
import { ABROAD, CARS, DOWN_RATE, EDU, FIXED_DAYS, FIXED_MAX, FIXED_MIN, FIXED_RATE, HUKOU_NEED, JOB_LEVELS, LET_RATE, PROMOTE_AT, EXT_MAX, EXT_RATE, homePrice, roomSize } from '../data';
import { useEffect, useMemo, useRef, useState, useSyncExternalStore, type ReactNode } from 'react';
import { openSocialSquare } from '../socialSquare';
import { residentRanks } from '../residentLife'; import { messageResident, openPhone } from './Phone';
import {
  FOODS, JOBS, addSms, bump, buyBiz, canTake, checkin, claimBonus, claimMission, claimStarter, selectFirstMeet, clock, dayOf, deposit, get, mark, moodLabel, moveHome, order, payOwed, quitJob, readSms,
  resetGame, takeJob, toast, todayEvent, todayGem, useGame, withdraw, work, type District,
} from '../store';
import { BIZ, CHECKIN, DISTRICTS, HOMES, MISSIONS, NEEDS, SICK, SKILLS, STARTER, starterTask, type Need, type Skill } from '../data';
import { act, restartGame, sceneName, send, transferCode, rotateSecret, useNet, redeemTransferCode, getNet, setOpenChat, type Pub, type Rank } from '../net';
import { rememberMail, useLocalConversations, chatStorageKey } from '../localConversations';
import { reviewDraft, reviewNotice } from '../reviewDraft';
import { checkText, explicitChat } from '../../server/moderation.mjs';
import { startCall } from '../voice';
import { useShareOffer } from '../shareBonus';
import { openShare } from '../shareUi'; import { nextCards, shownTitle } from '../achCards'; import { openWall } from '../achUi';
import { isMuted, setMuted, subscribeSound } from '../sfx';
import { graphicsMode, setGraphicsMode, type GraphicsMode } from '../lite'; import { HideRow, rankTail } from '../ShowRow';
import { Avatar, Empty, Head, Row, time12 } from './ui'; import RestartRow from '../RestartRow'; import { Account } from './Account';

const money = (n: number) => '$' + Math.round(n).toLocaleString('en-US');
const App = ({ title, sub, back, children, foot }: { title: string; sub?: string; back: () => void; children: ReactNode; foot?: ReactNode }) => (
  <div className="ph-app"><Head title={title} sub={sub} onBack={back} /><div className="ph-body">{children}</div>{foot}</div>
);

// ── AI 小枫 ──
type Turn = { role: 'user' | 'assistant'; content: string; at?: number };
const AIKEY = 'szlife3d_ai';
function mapleHistory(): Turn[] {
  try {
    const key = chatStorageKey('maple'), legacy = localStorage.getItem(AIKEY);
    if (legacy !== null && !localStorage.getItem(key)) { localStorage.setItem(key,legacy); localStorage.removeItem(AIKEY); }
    const turns = JSON.parse(localStorage.getItem(key) || '[]');
    return Array.isArray(turns) ? turns.filter(t => t && (t.role === 'user' || t.role === 'assistant') && typeof t.content === 'string' && t.content && !explicitChat(t.content)) : [];
  } catch { return []; }
}
const mapleEmpty: {turns:Turn[];busy:boolean} = {turns:[],busy:false};
let maple = mapleEmpty, mapleKey = '';
const mapleListeners = new Set<() => void>();
function mapleState() {
  if (typeof localStorage !== 'undefined') {
    const key = chatStorageKey('maple');
    if (key !== mapleKey) { mapleKey = key; maple = {turns:mapleHistory(),busy:false}; }
  }
  return maple;
}
function setMaple(p: Partial<typeof maple>) {
  maple = {...maple,...p};
  mapleListeners.forEach(f => f());
}
export function useMapleThread() {
  return useSyncExternalStore(f => {mapleListeners.add(f);return () => {mapleListeners.delete(f);};},mapleState,() => mapleEmpty);
}
export function Ai({ back }: { back: () => void }) {
  const {turns:list,busy} = useMapleThread();
  const setList = (turns: Turn[]) => setMaple({turns});
  const [text, setText] = useState(''); const [setup, setSetup] = useState(false);
  const end = useRef<HTMLDivElement>(null);
  useEffect(() => { end.current?.scrollIntoView({ block: 'end' });  }, [list]);
  const ask = async () => {
    const q = text.trim(); if (!q || mapleState().busy) return;
    const s = get(), c = clock(s.mins), lv = getNet().love;
    const wx = weatherOf(c.day - 1, s.event.day === c.day - 1 ? s.event.id : null);
    const ctx = `Day ${c.day} ${c.week} ${c.text}; cash $${Math.round(s.money)}, savings $${s.bank}; lives at ${HOMES[s.home]?.name}, weekly rent $${s.rent}${s.owed ? `, rent owed $${s.owed}` : ''}; job: ${s.job ? JOBS[s.job].name : 'none yet'}; XP ${Math.floor(s.xp)}; mood ${moodLabel(s.mood)}; Hunger ${Math.round(s.hunger)} Energy ${Math.round(s.energy)} Fun ${Math.round(s.fun)} Social ${Math.round(s.social)} Hygiene ${Math.round(s.hygiene)}; currently at: ${s.mode === 'map' ? 'Open the city map' : s.mode === 'room' ? 'Rented room' : DISTRICTS[s.district].name}; weather today: ${wx.text}, ${wx.temp} degrees; level ${levelOf(s.xp)}, ${EDU[s.edu]}, ${s.hukou ? 'has PR status' : 'No PR yet'}${s.sick ? `; sick: ${SICK[s.sick].name}` : ''}${s.co ? `; runs a company "${s.co.name}" with ${s.co.staff} staff` : ''}${s.debt ? `; owes a small loan of $${s.debt.amt}` : ''}; work style: ${STYLES[s.style].name}; ${lv.partner ? `partner: ${lv.partner.name}${lv.married ? ' (married)' : ''}` : 'single'}`;
    if (!checkText(q, {max:400}).ok) { toast('That message cannot be sent.'); return; }
    const key = chatStorageKey('maple'), store = (turns: Turn[]) => { try { localStorage.setItem(key,JSON.stringify(turns)); } catch { /* Current session remains available. */ } };
    const hist: Turn[] = [...list, { role: 'user', content: q, at:Date.now() }];
    setMaple({busy:true});
    const verdict = await reviewDraft(q);
    if (key !== chatStorageKey('maple')) return;
    if (verdict !== 'allow') { setMaple({busy:false}); toast(reviewNotice(verdict)); return; }
    store(hist);
    setList([...hist, { role: 'assistant', content: '' }]); setText(''); setMaple({busy:true});
    const put = (text: string, persist = true) => { const next: Turn[] = [...hist,{role:'assistant', content:text, at:Date.now()}]; setList(next); if (persist) store(next); };
    try {
      const r = await fetch('/api/ai', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ messages: hist.slice(-20).map(({role,content}) => ({role,content})), ctx }) });
      if (!r.ok || !r.body) {
        const e = await r.json().catch(() => ({ error: '' }));
        if (e.error === 'blocked') { store(list); setList(list); toast('That message cannot be sent.'); }
        else if (e.error === 'review_unavailable') { store(list); setList(list); setText(q); toast(reviewNotice('unavailable')); }
        else if (e.error === 'no_key' || e.error === 'bad_key') { setSetup(true); store(list); setList(list); setText(q); }
        else put(e.error === 'rate_limited' ? 'You\'re chatting too fast. Take a minute, then try again.' : e.error === 'busy_today' ? 'Maple talked too much today and lost her voice. Come find me tomorrow.' : e.error === 'no_credit' ? 'Maple is out of phone credit (or the model service isn\'t set up yet). We can chat again once the site admin sorts it out.' : e.error === 'blocked' ? 'Maple doesn\'t talk about that. Pick another topic.' : e.error === 'too_long' ? 'That\'s too long. Keep it under 400 characters.' : 'Maple can\'t connect right now. Try again in a bit.');
        return;
      }
      const reader = r.body.getReader(), dec = new TextDecoder(); let acc = '';
      for (;;) { const { done, value } = await reader.read(); if (done) break; acc += dec.decode(value, { stream: true }); put(acc,false); }
      if (acc) put(acc);
      if (!acc) put('(Maple didn\'t say anything. Try asking again)');
      /* 真聊上了才算数：整段只有一句括号里的系统提示（没配好、限流、网络）不加社交 */
      if (acc && !/^\s*（[^）]*）\s*$/.test(acc)) { bump('social', 5); mark('ai'); }
    } catch { put('The network wandered off. Let\'s chat later.'); } finally { setMaple({busy:false}); }
  };
  return (
    <div className="ph-app chat">
      <Head title="Maple AI" sub="AI assistant · Answers are AI-generated and may be wrong" onBack={back} right={<button title="Clear chat" disabled={busy} onClick={() => { localStorage.removeItem(chatStorageKey('maple')); setList([]); }}>🗑</button>} />
      <div className="msgs">
        {setup && <div className="ph-offline">AI chat has no API key configured yet.<br />In the project's <b>.env.local</b> file, add a line: <b>OPENAI_API_KEY=your-key</b> or <b>ANTHROPIC_API_KEY=your-key</b>, then restart the site. The key stays on the server and is never sent to players' browsers.</div>}
        {list.map((m, i) => <div key={i} className={'msg' + (m.role === 'user' ? ' mine' : '')}><div className="bub">{m.content || '…'}</div></div>)}
        <div ref={end} />
      </div>
      <div className="inbar"><input value={text} maxLength={400} aria-label="Message" onChange={(e) => setText(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter' && !e.nativeEvent.isComposing && e.keyCode !== 229) ask(); }} /><button className="go" disabled={!text.trim() || busy} onClick={ask}>{busy ? '…' : 'Send'}</button></div>
    </div>
  );
}

// ── 短信 ──
/** 能回短信的联系人和他们的口头禅（按关键词挑一句，没有命中就随机） */
const NPC_SMS: Record<string, { hint: string; rules: [RegExp, string][]; any: string[] }> = {
  Mom: { hint: 'Family', rules: [[/money|pay|wage|salary|paid/i, 'As long as you have enough, don\'t scrimp. Mom has some put away, so say the word if you\'re short.'], [/eat|ate|food|meal|dinner|lunch/i, 'Eat your meals on time, and not instant noodles every day. It\'s hard on your stomach.'], [/tired|overtime|exhaust|hard|tough/i, 'If you\'re worn out, rest. Your health comes first. And if it really doesn\'t work out, come home. There\'s always a place at the table for you.'], [/new\s*year|holiday|christmas|thanksgiving|go\s*home|come\s*home|visit/i, 'Book your flight early for the holidays, the prices only go up. I\'ll make all your favourites.']], any: ['Sweetie, is it cold in Toronto? Wear your toque.', 'Video call us on Sunday when you have time.', 'I don\'t understand all that stuff. I just want you safe and well.'] },
  'Mrs. Kowalski (Landlord)': { hint: 'Landlord', rules: [[/cheap|less|lower|discount|expensive|pricey/i, 'Oh, dear, it\'s already so cheap. Next door charges more than I do.'], [/broke|leak|fix|repair|light|water/i, 'Okay, okay. I\'ll send the repairman up tomorrow to take a look.'], [/late|extension|extra\s*time|delay|few\s*days/i, 'Two days late at most. Don\'t drag it out again.']], any: ['Don\'t forget the rent is due.', 'Don\'t charge your e-bike in the hallway. The fire inspector checks.', 'If anything comes up, email me or knock. I\'m on the ground floor.'] },
  'The boss': { hint: 'Your manager', rules: [[/job|work|hire|hiring|shift/i, 'We\'re short this week. If you want extra shifts, say the word and I\'ll put you on the schedule.'], [/raise|pay|wage|money/i, 'Keep showing up on time and we\'ll talk at your next review. I do notice.']], any: ['Schedule for next week is posted. Check your shifts.', 'Busy day today. Thanks for hanging in there.', 'Grab a coffee on your break, it\'s on me.'] },
};
export const textContacts = Object.keys(NPC_SMS);
/** 给好友发短信：和枫信用的是同一条线路（服务器照样做文字检查），这里只显示文字 */
function SmsFriend({ peer, back }: { peer: Pub; back: () => void }) {
  const list = useNet((s) => s.chats[peer.id]) || [], me = useNet((s) => s.me), on = useNet((s) => s.status === 'on'); const [text, setText] = useState(''); const end = useRef<HTMLDivElement>(null);
  useEffect(() => { setOpenChat(peer.id); return () => setOpenChat(null); }, [peer.id]);
  /* 跟着最后一条消息滚到底。以前看的是条数，而列表有上限，满了以后条数不再变，新消息来了也不滚 */
  const lastKey = list.length ? (list[list.length - 1] as { id?: string; t?: number }).id || String((list[list.length - 1] as { t?: number }).t || list.length) : '';
  useEffect(() => { end.current?.scrollIntoView({ block: 'end' }); }, [lastKey, list.length]);
  const sendIt = () => { const t = text.trim(); if (!t) return; if (act({ t: 'dm', to: peer.id, kind: 'text', text: t })) setText(''); };
  const show = list.filter((m) => m.kind === 'text' || m.kind === 'sys');
  return (
    <div className="ph-app chat">
      <Head title={peer.name} sub={`Mail · ${peer.on ? 'online' : 'offline — they will see it when they are back'}`} onBack={back} />
      <div className="msgs">
        {show.map((m) => (m.kind === 'sys' ? <div key={m.id} className="sysmsg">{m.text}</div> : <div key={m.id} className={'msg' + (m.from === me?.id ? ' mine' : '')}><div className="bub">{m.text}</div></div>))}
        <div ref={end} />
      </div>
      <div className="inbar"><input value={text} maxLength={200} aria-label="Message" placeholder={on ? undefined : 'Not connected to the server'} disabled={!on} onChange={(e) => setText(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter' && !e.nativeEvent.isComposing && e.keyCode !== 229) sendIt(); }} /><button className="go" disabled={!text.trim() || !on} onClick={sendIt}>Send</button></div>
    </div>
  );
}

/** Notices are stored with the sender repeated in square brackets at the front ("[Bay Street Bank] Your …"), the way bulk texts are written
    where this game came from. Mail already shows who it is from, so the tag is dropped on screen (the stored text is untouched) */
const noTag = (t: string) => t.replace(/^\[[^\]]{2,40}\]\s*/, '');
export function MailThread({ name: open, back }: { name: string; back: () => void }) {
  const sms = useGame(s => s.sms);
  const thread = useLocalConversations()['mail:'+open]?.lines || [];
  const contact = Object.entries(NEIGHBORS).find(([, n]) => n.name === open);
  const neighbour = contact?.[1];
  const npc = NPC_SMS[open], [text,setText] = useState('');
  useEffect(() => { rememberMail([...sms].reverse()); readSms(open); }, [open,sms]);
  const end = useRef<HTMLDivElement>(null);
  const last = thread.at(-1)?.id;
  useEffect(() => { end.current?.scrollIntoView({block:'end'}); }, [last]);
  const reviewing = useRef(false);
  const send = async () => {
    if (reviewing.current) return;
    const checked = checkText(text.trim(), {max:200});
    if (!checked.ok) return toast(checked.why || 'That message cannot be sent.');
    const message = text.trim();
    reviewing.current = true;
    const verdict = await reviewDraft(message);
    reviewing.current = false;
    if (verdict !== 'allow') return toast(reviewNotice(verdict));
    let reply: string;
    if (npc) {
      const hit = npc.rules.find(([re]) => re.test(message));
      reply = hit ? hit[1] : npc.any[Math.floor(Math.random() * npc.any.length)];
    } else if (contact) {
      const [id, person] = contact, state = get();
      const turn = thread.filter(m => m.mine).length;
      reply = streetReply(message, person.where, nbLine(id, state.nb[id]?.v || 0, dayOf(state.mins) + turn));
    } else return;
    setText('');
    addSms(open, message, true);
    if (npc) bump('social', 4);
    setTimeout(() => addSms(open, reply), 1400);
  };
  return (
    <div className="ph-app chat">
      <Head title={open} sub={npc ? npc.hint : neighbour ? 'Met in person · '+DISTRICTS[neighbour.where].name : 'Message history'} onBack={back} />
      <div className="msgs">{thread.map((m) => <div key={m.id} className={'msg' + (m.mine ? ' mine' : '')}><div className="bub">{noTag(m.text)}</div></div>)}<div ref={end} /></div>
      {(npc || neighbour) && <div className="inbar"><input value={text} maxLength={200} aria-label="Message" onChange={(e) => setText(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter' && !e.nativeEvent.isComposing && e.keyCode !== 229) send(); }} /><button className="go" disabled={!text.trim()} onClick={send}>Send</button></div>}
    </div>
  );
}
function SmsApp({ back }: { back: () => void }) {
  const sms = useGame((s) => s.sms); const [open, setOpen] = useState<string | null>(null);
  const friends = useNet((s) => s.friends), convos = useNet((s) => s.convos); const [peer, setPeer] = useState<Pub | null>(null);
  const froms = [...new Set([...sms.map((m) => m.from), ...Object.keys(NPC_SMS)])];

  if (open) return <MailThread key={open} name={open} back={() => setOpen(null)} />;
  if (peer) return <SmsFriend peer={peer} back={() => setPeer(null)} />;
  return (
    <App title="Mail" sub={`Inbox · ${sms.filter((m) => !m.read && !m.me).length} unread`} back={back}>
      <div className="list">
        <h4>Inbox: family, landlord, bank and city notices</h4>
        {froms.map((f) => { const last = sms.find((m) => m.from === f); const n = sms.filter((m) => m.from === f && !m.read).length; return (
          <div className={'li tap' + (n > 0 ? ' unread' : '')} key={f} onClick={() => setOpen(f)}><Avatar id={'npc_' + f} name={f} /><div><b>{f}</b><small>{last ? noTag(last.text) : 'No mail yet'}</small></div><span className="meta">{n > 0 && <i className="num">{n}</i>}</span></div>
        ); })}
        {friends.length > 0 && <h4>Friends</h4>}
        {friends.map((f) => { const c = convos.find((x) => x.with.id === f.id); return (
          <div className="li tap" key={f.id} onClick={() => setPeer(f)}><Avatar id={f.id} name={f.name} on={f.on} /><div><b>{f.name}</b><small>{c?.last ? (c.last.kind === 'text' ? c.last.text : 'Sent you something in Messages') : 'Write them a note'}</small></div><span className="meta">{(c?.unread || 0) > 0 && <i className="num">{c!.unread}</i>}</span></div>
        ); })}
      </div>
    </App>
  );
}

// ── 电话 ──
function Tel({ back }: { back: () => void }) {
  const friends = useNet((s) => s.friends), status = useNet((s) => s.status);
  return (
    <App title="Phone" sub="Friends can voice-call each other" back={back}>
      <div className="list">
        <h4>Favourites</h4>
        <div className="li"><Avatar id="npc_mom" name="Mom" /><div><b>Mom</b><small>Call home to say you're okay (10 min, Social +20)</small></div><button onClick={() => { bump('social', 20); bump('fun', 6); toast('"Sweetie, are you eating properly? Is your coat warm enough?" Ten minutes on the phone, and you feel a lot steadier'); }}>Call</button></div>
        <h4>Contacts</h4>
        {friends.map((f) => <div className="li" key={f.id}><Avatar id={f.id} name={f.name} on={f.on} /><div><b>{f.name}</b><small>{f.on ? `Online · ${sceneName(f.where)}` : 'Offline'}</small></div><button className={f.on ? '' : 'ghost'} onClick={() => startCall(f)}>📞 Voice</button></div>)}
        {!friends.length && <Empty>{status === 'on' ? 'Once you\'ve added a friend, you can voice-call them here.' : 'Not connected to the server. Calls aren\'t available right now.'}</Empty>}
        <small className="tip">Voice is a direct peer-to-peer connection and needs your browser's microphone permission. On the street you can only shout (by typing), not use the mic.</small>
      </div>
    </App>
  );
}

// ── 直聘 ──
function Jobs({ back }: { back: () => void }) {
  const paycheques = useGame(s => s.paycheques);
  const bike=useGame(s=>s.savingsBike), funds=useGame(s=>s.money+s.bank);
  const worked = useGame(shiftComplete), busy = useGame(onDuty), paused = useGame(pausedWork);
  const job = useGame((s) => s.job), xp = useGame((s) => s.xp), skills = useGame((s) => s.skills), hours = 8, style = useGame((s) => s.style);
  /* The tier keys are the game's own (data.ts JOBS[].tier); the headings and every wage come from pay.ts, the same as everywhere else in the game */
  const tiers: [string, string][] = Object.keys(TIER_LABEL).map((t) => [t, tierLabel(t)]);
  const [only, setOnly] = useState(false);
  const all = Object.entries(JOBS), open = all.filter(([id]) => !canTake(id)).length;
  return (
    <App title="Jobs" sub={job ? `Employed: ${JOBS[job].name}` : `${open} jobs you qualify for today`} back={back}>
      <div className="list jobs">
        {job && (
          <div className="jb-mine"><small>{worked ? NEXT_SHIFT : "Optional shift · 8 game hours in 20 minutes"}</small><b>{JOBS[job].name}{workWhere(job)}</b><span>{shiftQuote(job, hours, { style })}</span>
            <small>{paused ? Math.ceil(paused.remaining/60000)+' min left. Resume this job before midnight in Toronto.' : 'Explore and meet friends anytime. Pay arrives when you finish a shift.'}</small>
            <div><button disabled={worked} onClick={busy ? pauseShift : () => tapWork()}>{worked ? "Completed" : busy ? "Pause shift" : paused ? "Resume shift" : "Walk to work"}</button><button className="ghost" onClick={quitJob}>Quit</button></div></div>
        )}
        <div className="meet-goal"><label>Savings goal <select aria-label="Savings goal" value={bike||''} onChange={e=>set({savingsBike:isMotorcycle(e.target.value)?e.target.value:null})}><option value="">Choose a motorcycle</option>{MOTORCYCLE_IDS.map(k=><option key={k} value={k}>{MOTORCYCLES[k].name} · ${MOTORCYCLES[k].price.toLocaleString('en-CA')}</option>)}</select></label>{bike&&<p>{funds>=MOTORCYCLES[bike].price?'You have enough saved.':'Still to save: $'+Math.ceil(MOTORCYCLES[bike].price-funds).toLocaleString('en-CA')}</p>}</div>
        <button onClick={()=>openPhone('meetups')}>Open meetups →</button>
        <details className="jb-pay"><summary>Paycheques ({paycheques.length})</summary>
          {paycheques.length === 0 && <p>Your first completed shift will appear here.</p>}
          {paycheques.map(p => <details key={p.day}><summary>
            {new Date(p.day * 86400000).toLocaleDateString('en-CA', {month:'short',day:'numeric',year:'numeric',timeZone:'UTC'})} · {JOBS[p.job].name} · {payMoney(p.takeHome)}
          </summary><ul>{p.lines.map(line => <li key={line}>{line}</li>)}</ul></details>)}
        </details>
        <div className="chips"><button className={!only ? 'on' : ''} onClick={() => setOnly(false)}>All jobs {all.length}</button><button className={only ? 'on' : ''} onClick={() => setOnly(true)}>I qualify {open}</button></div>
        {tiers.map(([t, label]) => { const rows = all.filter(([id, j]) => j.tier === t && (!only || !canTake(id))); return !rows.length ? null : (
          <div key={t}><h4>{label}</h4>
            {rows.map(([id, j]) => { const why = canTake(id); return (
              <div className="jb" key={id}>
                <div className="jb-h"><b>{j.name}</b><em>{wageLine(id)}</em></div>
                <small className="jb-w">📍 {j.where} · {j.edu ? 'Diploma or degree' : 'No degree needed'}{j.car ? ' · Own car' : ''}{j.ebike ? ' · Own motorcycle' : ''}</small>
                <p>{j.desc}</p>
                <div className="jb-f">{job === id ? <span className="ok">✓ You work here</span> : why ? <span className="no">{why}</span> : <span className="ok">You qualify</span>}
                  <button className={why || job === id ? 'ghost' : ''} disabled={!!why || job === id} onClick={() => takeJob(id)}>{job === id ? 'Current' : 'Easy apply'}</button></div>
              </div>
            ); })}
          </div>
        ); })}
        <small className="tip">XP {Math.floor(xp)}. Skills: {(Object.keys(SKILLS) as Skill[]).map((k) => `${SKILLS[k].name} ${skills[k].toFixed(1)}`).join(' · ')}. Working raises the matching skill. "Self-study" in your room raises Tech.</small>
      </div>
    </App>
  );
}

// ── 6ix Eats: food delivery ──
/** The places that deliver: the neighbourhood kitchen (shawarma, pho, patties, butter chicken, sushi, burgers) first, then the chains on the street.
    Same shops and the same menu as before (FOODS by `at`), in the order someone here would scroll them; the names come from brands.ts */
const DELIVERY: { at: string; name: string; icon: string; tags: string }[] = [
  { at: 'eat', name: 'Neighbourhood Kitchen', icon: '🥙', tags: 'Shawarma · Pho · Patties · Sushi' },
  ...(['mcd', 'wallace', 'mdw', 'luckin', 'shaxian', 'lamian', 'huangmen', 'malatang', 'heytea', 'mixue'] as const).map((id) => ({ at: id as string, name: chainShort(id), icon: CHAINS[id].icon, tags: CHAINS[id].generic })),
];
/** What `order()` in store.ts adds to every order. Shown as the delivery fee; there is no separate tip to pay, so the screen says the tip is included */
const DELIVERY_FEE = 4;
function Food({ back }: { back: () => void }) {
  const cash = useGame((s) => s.money), orders = useGame((s) => s.orders), mins = useGame((s) => s.mins);
  return (
    <App title="6ix Eats" sub="Delivering to wherever you are · About 20 min" back={back}>
      <div className="list eats">
        {orders.map((o, i) => <div className="eat-track" key={i}><span>🛵</span><div><b>{FOODS[o.food].name}</b><small>Your courier is on the way · arriving in {Math.max(0, Math.ceil(o.eta - mins))} min</small></div></div>)}
        <div className="eat-note">🚲 ${DELIVERY_FEE} delivery on every order · Tip included · Up to 2 orders at a time</div>
        {DELIVERY.map((r) => (
          <div className="eat-shop" key={r.at}>
            <div className="eat-h"><span>{r.icon}</span><div><b>{r.name}</b><small>{r.tags}</small><small>★ {(4.3 + (r.name.length % 6) / 10).toFixed(1)} · 15–25 min · ${DELIVERY_FEE} delivery</small></div></div>
            {Object.entries(FOODS).filter(([, f]) => f.at === r.at).map(([id, f]) => (
              <div className="eat-i" key={id}>
                <div><b>{f.name}</b><small>{money(f.price)} · {[f.hunger > 0 ? `Hunger +${f.hunger}` : '', f.energy > 0 ? `Energy +${f.energy}` : '', f.fun > 0 ? `Fun +${f.fun}` : ''].filter(Boolean).join(' · ')}</small></div>
                <button disabled={cash < f.price + DELIVERY_FEE} title={`${money(f.price)} + $${DELIVERY_FEE} delivery`} onClick={() => order(id)}>Order {money(f.price + DELIVERY_FEE)}</button>
              </div>
            ))}
          </div>
        ))}
      </div>
    </App>
  );
}

// ── 多村银行 ──
function Bank({ back }: { back: () => void }) {
  const ins = useGame((x) => x.ins), insNow = useGame((x) => insured(x)), debt = useGame((x) => x.debt), cashB = useGame((x) => x.money);
  const cash = useGame((s) => s.money), bank = useGame((s) => s.bank), ledger = useGame((s) => s.ledger), owed = useGame((s) => s.owed); const [amt, setAmt] = useState('100');
  const gjj = useGame((s) => s.gjj), rent = useGame((s) => s.rent); const worth = useGame((s) => worthOf(s));
  const fixed = useGame((s) => s.fixed), today = useGame((s) => dayOf(s.mins));
  return (
    <App title="Bay Street Bank" sub="Mobile banking · Savings earn 0.05% a day" back={back}>
      <div className="list bank">
        {/* Chequing is the money you spend from (the game's `money`, "cash" everywhere else on screen); Savings is `bank`. Same two numbers and the same buttons as before */}
        <div className="acct chq"><small>Chequing · your spending money</small><b>{money(cash)}</b><span>Card ending 8848 · No monthly fee</span></div>
        <div className="acct-row">
          <div className="acct sm"><small>Savings</small><b>{money(bank)}</b><span>0.05% a day</span></div>
          <div className="acct sm"><small>RRSP</small><b>{money(gjj)}</b><span>For a down payment</span></div>
          <div className="acct sm"><small>Net worth</small><b>{money(worth)}</b><span>Everything you own</span></div>
        </div>
        <h4>Move money</h4>
        <div className="search"><input value={amt} inputMode="numeric" aria-label="Amount" onChange={(e) => setAmt(e.target.value)} /><button title="Chequing to savings" onClick={() => deposit(+amt)}>To savings</button><button title="Savings to chequing" onClick={() => withdraw(+amt)}>To chequing</button></div>
        <small className="tip">To send money to a friend, open a chat in Messages and tap 💸 Send money.</small>
        {owed > 0 && <Row title="Rent owed to the landlord" sub="Your mood picks up once it's paid" btn={`Pay ${money(owed)}`} off={cash < owed} onClick={payOwed} />}
        <h4>Save & invest</h4>
        <Row title={`RRSP ${money(gjj)}`} sub={rent > 0 ? `Every shift at a regular job adds to it. Use it for a down payment, or withdraw once every 7 days for rent (up to ${money(rent)})` : 'Every shift at a regular job adds to it. It goes toward your down payment automatically when you buy'} btn="Withdraw for rent" off={gjj < 1 || rent <= 0} onClick={withdrawGjj} />
        <Row title={`GIC (${FIXED_DAYS}-day term, ${FIXED_RATE * 100}% interest)`} sub={fixed.length ? fixed.map((f) => `$${f.amt.toLocaleString('en-US')}, matures in ${Math.max(0, f.due - today)} days`).join('; ') : `Locks the amount entered above, from savings, into a guaranteed term deposit. Minimum $${FIXED_MIN}. It can't be cashed before it matures`} btn="Buy GIC" off={bank < FIXED_MIN || fixed.length >= FIXED_MAX} onClick={() => openFixed(+amt)} />
        <h4>Insurance · Borrowing</h4>
        <Row title={`Comprehensive insurance (${INS_DAYS} days)`} sub={insNow ? `Covered through Day ${ins}. Medical bills fully covered; half of fines and accident losses paid back` : 'Medical bills fully covered; half of fines and accident losses paid back. Buying again before it expires extends the coverage'} btn={`$${INS_FEE}`} off={cashB < INS_FEE} onClick={buyInsurance} />
        {debt
          ? <Row title="Small loan" sub={`You owe $${debt.amt.toLocaleString('en-US')}, withdrawn automatically on Day ${debt.due}. If it can't be withdrawn, it rolls over to the next period and interest keeps adding up`} btn="Repay now" off={cashB < debt.amt} onClick={repayDebt} />
          : <div className="li"><div><b>Small loan</b><small style={{ whiteSpace: 'normal' }}>{DEBT_DAYS} days until principal and interest are withdrawn automatically. Interest: {DEBT_RATE * 100}%. One loan at a time. Loans have to be repaid, so don't spend it on bubble tea.</small><div style={{ display: 'flex', gap: 6, marginTop: 6, flexWrap: 'wrap' }}>{DEBT_OPTIONS.map((a) => <button key={a} onClick={() => borrow(a)}>Borrow ${a}</button>)}</div></div></div>}
        <h4>Recent transactions</h4>
        {ledger.slice(0, 30).map((l, i) => { const c = clock(l.t), t = time12(c.hh, c.mm), n = Math.round(l.amt); return <div className="li" key={i}><div><b>{l.note}</b><small>Day {c.day} · {t.text} {t.ap}</small></div><span className="meta" style={{ color: n > 0 ? '#0b6e4f' : '#2b2540', fontSize: 14, fontWeight: 700 }}>{n > 0 ? '+' : n < 0 ? '−' : ''}${Math.abs(n).toLocaleString('en-US')}</span></div>; })}
        {!ledger.length && <Empty>No transactions yet. Your first paycheque will show up here.</Empty>}
      </div>
    </App>
  );
}

// ── 多伦多通 ──
const STOPS: { id: District | null; name: string; line: string }[] = [
  ...(STREET_IDS as District[]).filter((id) => !ABROAD.includes(id)).map((id) => ({ id, name: DISTRICTS[id].name, line: `${DISTRICTS[id].line} · ${DISTRICTS[id].blurb}` })),
  { id: null, name: 'Vaughan Centre', line: 'Line 6 · Opening soon' }, { id: null, name: 'Oshawa', line: 'Lines 14/16 · Opening soon' }, { id: null, name: 'Humber Bay', line: 'Lines 1/5/11 · Opening soon' },
];
function Metro({ back }: { back: () => void }) {
  /* On good terms with the cabbie neighbour (neighbors.ts `deng`, bond 30+): 20% off taxis */
  const off = useGame((s) => (s.nb.deng?.v || 0) >= NB_PERK_AT), mins = useGame((s) => s.mins), money0 = useGame((s) => s.money);
  /* "Next vehicle" board: decoration only. Streetcars every 6 minutes, GO train every 4, counted off the game clock; fares and trip times are still worked out by the trip sheet (transit.ts) */
  const m = Math.floor(mins), tram = 6 - (m % 6), sub = 4 - (m % 4), goT = 30 - (m % 30);
  return (
    <App title="Transit" sub="Trip planner · Walk, motorcycle, GO train, GO Train, Uber, car" back={back}>
      <div className="list transit">
        <div className="farecard"><small>TAP & GO FARE CARD</small><b>Pay as you ride</b><span>Fares come out of your spending money ({money(money0)}) when you arrive</span></div>
        <div className="next"><div><b>🚋 {tram} min</b><small>Next streetcar</small></div><div><b>🚆 {sub} min</b><small>Next GO train</small></div><div><b>🚆 {goT} min</b><small>Next GO Train</small></div></div>
        <h4>Where to?</h4>
        {STOPS.map((s) => <div className="li" key={s.name}><span className="ava sq">{s.id ? '📍' : '🚧'}</span><div><b>{s.name}</b><small>{s.line}</small></div>{s.id ? <button onClick={() => { set({ panel: null }); openTrip(s.id!); }}>How to get there</button> : <span className="meta">Not open yet</span>}</div>)}
        <small className="tip">Tap "How to get there" to pick a way: walking is free but slowest, a motorcycle is quick and costs a dollar or two of gas, the GO train is handiest but packed at rush hour (long trips take the GO Train), an Uber is door to door, and your own car is the most comfortable. The sheet shows each way's own name, fare and time. Tapping a place marker on the city map does the same. {off ? `${NEIGHBORS.deng.name}'s friend rate is on: 20% off car rides.` : `Get on good terms with ${NEIGHBORS.deng.name} downtown and car rides are 20% off.`}</small></div>
    </App>
  );
}

// ── 找房 ──
function House({ back }: { back: () => void }) {
  const home = useGame((s) => s.home), cash = useGame((s) => s.money), rent = useGame((s) => s.rent), owns = useGame((s) => s.owns), loan = useGame((s) => s.loan), loanPay = useGame((s) => s.loanPay), ext = useGame((s) => s.ext), gz = useGame((s) => s.gongzu);
  return (
    <App title="Find a Home" sub={`You live at: ${HOMES[home]?.name} · ${owns.includes(home) ? 'You own it' : `${money(rent)}/wk`}`} back={back}>
      <div className="list homes">
        {loan > 0 && <div className="li"><span className="ava sq">🏦</span><div><b>Mortgage</b><small style={{ whiteSpace: 'normal' }}>Remaining {money(loan)}, weekly payment {money(loanPay)}</small></div><button disabled={cash < loan} onClick={payLoan}>Pay off in full</button></div>}
        {Object.entries(HOMES).map(([id, h]) => { const price = homePrice(id), mine = owns.includes(id), down = Math.round(price * DOWN_RATE), size = roomSize(id, ext[id]); return (
        <div className={'hm' + (id === home ? ' cur' : '')} key={id}>
          <div className="hm-h"><b>{mine ? (id === home ? 'Your home' : `Rented out · +${fmtRent(Math.round(h.rent * LET_RATE))}`) : fmtRent(h.rent)}</b><em>{HOME_HOOD[id] || h.area}</em>{h.pub && <em>Community housing</em>}{id === home && !mine && <em>You live here</em>}{price > 0 && !mine && <em className="sale">For sale {fmtPrice(price)}</em>}</div>
          <b className="hm-n">{h.name}</b>
          <small className="hm-w">📍 {h.area} · {size.w * size.d} tiles{(ext[id] || 0) > 0 ? ` (expanded ${ext[id]}x)` : ''}{roomSize(id).view ? ' · Big windows' : ''} · Mood {h.comfort >= 0 ? '+' : ''}{h.comfort}</small>
          <p>{h.desc}</p>
          {price > 0 && !mine && <small className="hm-w">To buy: {money(down)} down ({Math.round(DOWN_RATE * 100)}%), the rest as a mortgage</small>}
          <div className="hm-f">
            <button className={id === home ? 'ghost' : ''} disabled={id === home || (!mine && cash < h.rent) || (!!h.pub && gz !== 1)} onClick={() => moveHome(id)}>{id === home ? 'Current' : mine ? 'Move back' : h.pub && gz !== 1 ? (gz === 0 ? 'Waitlisted' : 'Draw needed') : 'Rent'}</button>
            {price > 0 && !mine && <button disabled={cash < down || loan > 0} onClick={() => buyHome(id)}>Buy</button>}
            {mine && (ext[id] || 0) < EXT_MAX && <button title="Width +2, depth +2" disabled={cash < Math.round(price * EXT_RATE)} onClick={() => extendHome(id)}>Expand {money(Math.round(price * EXT_RATE))}</button>}
            {mine && (ext[id] || 0) >= EXT_MAX && <button className="ghost" disabled>Fully expanded</button>}
          </div></div>
        ); })}<small className="tip">No first-and-last here: renting means paying one week's rent up front. Buying takes 30% down, with the rest repaid over 40 weeks at 15% total interest; you can carry only one mortgage at a time. In a home you own you pay no rent, and you can expand it twice (each time costs 4% of the home's price and makes the place a size bigger).</small></div>
    </App>
  );
}

// ── 今日搞钱 ──
function Task({ back }: { back: () => void }) {
  const share = useShareOffer('https://app.torontodays.com/');
  const daily = useGame((s) => s.daily), ck = useGame((s) => s.checkin), gem = useGame((s) => s.gem), mins = useGame((s) => s.mins), starter = useGame((s) => s.starter);
  const cur = starterTask(starter); const wishDone = useGame((s) => s.wishDay === dayOf(s.mins)), wish = wishOf(dayOf(mins));
  const day = dayOf(mins), ev = todayEvent(), g = todayGem(); const signed = ck.last === day; const next = signed ? ck.streak : (ck.last === day - 1 ? (ck.streak % 7) + 1 : 1);
  return (
    <App title="Today's Hustle" sub={`Day ${day + 1}`} back={back}>
      <div className="list">
        {ev && <div className="ph-offline" style={{ margin: '6px 0' }}><b>Today: {ev.name}</b><br />{ev.text}</div>}
        {cur && <><h4>Starter task ({starter.step + 1}/{STARTER.length})</h4><Row title={cur.name} sub={`${cur.hint} · Reward $${cur.reward}`} btn={starter.ready ? 'Claim' : cur.id === 'meetPlayer' ? 'Find players' : 'Not done'} off={!starter.ready && cur.id !== 'meetPlayer'} onClick={starter.ready ? claimStarter : () => { selectFirstMeet(0); openSocialSquare(); }} /></>}
        <h4>Daily streak (7 days in a row, Day 7 pays ${CHECKIN[6]})</h4>
        <div className="week">{CHECKIN.map((c, i) => <span key={i} className={i < (signed ? ck.streak : next - 1) ? 'on' : ''}>${c}</span>)}</div>
        <Row title={signed ? 'Streak kept today' : `Claim today's $${CHECKIN[next - 1]}`} sub={`Day ${next} of your streak`} btn={signed ? 'Done' : 'Claim'} off={signed} onClick={checkin} />
        <Row title="Daily sharing bonus" sub={share.hint || ''} btn="Share" onClick={() => openShare('life')} />
        <h4>Today's wish 💫</h4>
        <div className="li"><span className="ava sq">{wish.icon}</span><div><b>{wish.text}</b><small style={{ whiteSpace: 'normal' }}>{wishDone ? 'Today\'s wish is fulfilled. A new one comes tomorrow.' : `${wish.how}. Fulfilling it gives XP +${WISH_XP} and a better mood`}</small></div><span className="meta">{wishDone ? '✅' : ''}</span></div>
        <h4>Today's tasks</h4>
        {daily.ids.map((id) => { const done = daily.done.includes(id), got = daily.claimed.includes(id); return <Row key={id} title={MISSIONS[id].name} sub={`Reward $${MISSIONS[id].reward}`} btn={got ? 'Claimed' : done ? 'Claim' : 'Not done'} off={!done || got} onClick={() => claimMission(id)} />; })}
        <Row title="All three done" sub="Extra $150, XP +3" btn={daily.bonus ? 'Claimed' : 'Claim'} off={daily.bonus || daily.claimed.length < 3} onClick={claimBonus} />
        <h4>Daily treasure hunt 💎</h4>
        <div className="ph-offline" style={{ margin: '6px 0', background: '#ede7f6', color: '#4527a0' }}>{gem.found && gem.day === day ? 'Today\'s gem has been found. Come back tomorrow.' : <>Clue: {g.riddle}<br />Walk to that place and go inside to collect $200.</>}</div>
      </div>
    </App>
  );
}

// ── 我的人生 ──
function Life({ back }: { back: () => void }) {
  const s = useGame((x) => x); const me = useNet((x) => x.me); const love = useNet((x) => x.love);
  return (
    <App title="My Life" sub={moodLabel(s.mood)} back={back}>
      <div className="list">
        <div className="mecard"><Avatar id={me?.id || 'me'} name={me?.name || 'Newcomer '} size={56} /><div><b>{me?.name || 'Newcomer '}</b><small>{shownTitle(s)} · Day {dayOf(s.mins) + 1} in Toronto · {s.job ? `${JOB_LEVELS[s.jobLv] || ''}${JOBS[s.job].name}${s.jobLv < PROMOTE_AT.length ? ` (${Math.max(0, PROMOTE_AT[s.jobLv] - s.jobShifts)} more shifts to a promotion)` : ''}` : 'Unemployed'}</small><small>Home: {HOMES[s.home]?.name} · Net worth {money(worthOf(s))}</small></div></div>
        {s.sick && <div className="ph-offline" style={{ margin: '6px 0' }}><b>{SICK[s.sick].icon} {SICK[s.sick].name}</b><br />{SICK[s.sick].desc}<br />{SICK[s.sick].cure}.</div>}
        {/* 这几行的小字可以折行：竖着拿手机（1280 × 720 的桌面上手机是竖的，352 像素宽）时右边的按钮会把「移民积分 30/100」挤成「…」（look-4-find） */}
        <div className="li"><div><b>Relationship</b><small style={{ whiteSpace: 'normal' }}>{love.partner ? `${love.married ? '💍 Married' : '💕 Dating'} · ${love.partner.name}` : 'Single. Reach closeness 25 with a friend you click with, and you can confess on their profile'}</small></div></div>
        <div className="li"><div><b>Car</b><small style={{ whiteSpace: 'normal' }}>{s.car ? `${CARS[s.car].name} (Ontario green plate)` : 'Shop for a new or used car at the Downtown Auto Mall.'}</small></div><button onClick={() => goPlace('cars')}>To the dealership</button></div>
        <div className="li"><div><b>🏍️ {s.ebike ? MOTORCYCLES[ownedMotorcycle(s.motorcycle)].name : 'Motorcycle'}</b><small style={{ whiteSpace: 'normal' }}>{s.ebike === 0 ? 'None yet. The Auto Mall downtown sells them' : s.ebike === 1 ? 'You have one; no M2 licence and plate yet' : 'You have one, M2 licence and plate'}</small></div>{s.ebike < 2 && <button onClick={() => goPlace('cars')}>To the Auto Mall</button>}{/* 2026-11-27: the e-bike became a motorcycle (store id 'ebike' kept for saves); sold and plated on the Auto Mall's card, and 'ebike' is no longer a row goPlace knows */}</div>
        <div className="li"><div><b>Education · CPP · Status</b><small style={{ whiteSpace: 'normal' }}>{EDU[s.edu]} · CPP {s.shebao} mo · {s.hukou ? 'Toronto status' : `Immigration points ${hukouPoints(s).total}/${HUKOU_NEED} (apply at City Hall downtown)`}</small></div>{!s.hukou && <button onClick={() => goPlace('civic')}>To City Hall</button>}</div>
        <h4>Status</h4>
        {(Object.keys(NEEDS) as Need[]).map((k) => <div className="bar" key={k}><span>{NEEDS[k].icon} {NEEDS[k].name}</span><div><i style={{ width: `${s[k]}%`, background: NEEDS[k].color }} /></div><em>{Math.round(s[k])}</em></div>)}
        <h4>Perks · Lv {levelOf(s.xp)} (XP {Math.floor(s.xp)}, next level at {3 * (levelOf(s.xp) + 1) ** 2}) · {perkPoints(s)} points</h4>
        {Object.entries(PERKS).map(([id, p]) => { const n = s.perks[id] || 0; return <Row key={id} title={`${p.icon} ${p.name} ${'●'.repeat(n)}${'○'.repeat(p.max - n)}`} sub={p.desc} btn={n >= p.max ? 'Maxed' : '+1'} off={n >= p.max || perkPoints(s) <= 0} onClick={() => learnPerk(id)} />; })}
        <h4>Achievement cards {s.ach.length} / {ACHIEVEMENTS.length}</h4>
        <div>
          <Row title="Achievement card book" sub={(() => { const n = nextCards(s, 0, {}, 1)[0], a = n && ACHIEVEMENTS.find((x) => x.id === n.id); return s.ach.length >= ACHIEVEMENTS.length ? `All ${ACHIEVEMENTS.length} cards collected` : n && a ? `Next: ${a.icon} ${a.name}${n.need > 1 ? ` ${n.now.toLocaleString('en-US')}/${n.need.toLocaleString('en-US')}` : ''}` : 'Each card\'s conditions, progress and rewards are inside'; })()} btn="Open" onClick={() => openWall()} />
        </div>
        <h4>Skills (max level 10)</h4>
        {(Object.keys(SKILLS) as Skill[]).map((k) => <div className="bar" key={k}><span>{SKILLS[k].icon} {SKILLS[k].name}</span><div><i style={{ width: `${s.skills[k] * 10}%`, background: '#5c6bc0' }} /></div><em>{s.skills[k].toFixed(1)}</em></div>)}
        <small className="tip">XP {Math.floor(s.xp)}. Eat when you're hungry, sleep when you're tired, shower when you're grubby, and watch TV or find someone to talk to when you're bored. Keep all six needs high for a good mood, and a good mood earns you 10% more at work.</small>
      </div>
    </App>
  );
}

// ── 相机 ──
function Cam({ back }: { back: () => void }) {
  return (
    <App title="Camera" sub="Your Toronto through the lens" back={back}>
      <div className="list">
        <button className="primary" onClick={() => openShare('photo')}>Take a photo</button>
        <small className="tip">Capture the current game scene, then share it or save a copy.</small>
      </div>
    </App>
  );
}

// ── 设置 ──
function Settings({ back }: { back: () => void }) {
  const status = useNet((s) => s.status), me = useNet((s) => s.me); const mute = useSyncExternalStore(subscribeSound, isMuted, () => false);
  const [qualityError, setQualityError] = useState(false);
  return (
    <App title="Settings" back={back}>
      <div className="list">
        <div className="li"><div><b>Connection</b><small>{status === 'on' ? `Connected · MapleChat ID ${me?.no}` : status === 'connecting' ? 'Connecting…' : 'Not connected'}</small></div></div>
        <label className="row"><span><b>Graphics quality</b><small>{qualityError ? 'Your browser could not save this setting.' : 'Auto adjusts clarity on mobile. Changing this setting reloads the game.'}</small></span>
          <select className="graphics-select" aria-label="Graphics quality" value={graphicsMode()}
            onChange={e => setQualityError(!setGraphicsMode(e.target.value as GraphicsMode))}>
            <option value="auto">Auto</option><option value="high">High</option><option value="saver">Power saver</option>
          </select>
        </label>
        <Row title="Sound" sub="Background music, room ambience and sound effects" btn={mute ? 'Off' : 'On'} onClick={() => setMuted(!mute)} />
        <div className="li"><div><b>Change nickname / bio / block list</b><small>Change them in Messages → Me</small></div></div><HideRow />
        <RestartRow sub="Wipe the save on this device and start over from Day 1 (friends and chats aren't affected)" go={() => { restartGame(); back(); }} />
        <h4>Account</h4><Account /><h4>Switch devices</h4>
        <Transfer />
        <h4>About</h4>
        <small className="tip" style={{ whiteSpace: 'normal' }}>Toronto Days · City life, Toronto edition. Keyboard: P phone, M map, H home, E enter, WASD move, Shift run.<br />3D models by Quaternius and Kenney (CC0). The apps, shops and characters in the game are all fictional.<br />You can exchange social handles in chat. Block or report anyone who harasses you.</small>
      </div>
    </App>
  );
}

/** 账号迁移码：在旧设备上复制，在新设备上粘贴 */
function Transfer() {
  const [show, setShow] = useState(false); const [code, setCode] = useState(''); const [sure, setSure] = useState(false);
  useNet((s) => s.keyAt); /* 钥匙换了以后重新显示迁移码 */
  const mine = transferCode();
  return (
    <>
      <div className="li"><div><b>My transfer code</b><small style={{ whiteSpace: 'normal', wordBreak: 'break-all' }}>{!mine ? 'Available once you\'re connected to the server' : show ? mine : 'Tap the button on the right to show it. It\'s the key to this account, so don\'t send it to anyone'}</small></div>
        {mine && <button onClick={() => { if (show) { navigator.clipboard?.writeText(mine).then(() => toast('Copied'), () => toast('Copy failed. Please select and copy it by hand')); } else setShow(true); }}>{show ? 'Copy' : 'Show'}</button>}</div>
      <div className="search"><input value={code} placeholder="On the new device, paste the old device's transfer code" onChange={(e) => setCode(e.target.value)} /><button disabled={code.trim().length < 20} onClick={() => { if (!redeemTransferCode(code)) toast('Wrong transfer code'); }}>Switch to this account</button></div>
      <div className="li"><div><b>Get a new key</b><small style={{ whiteSpace: 'normal' }}>{sure ? 'Are you sure? The old transfer code stops working right away, and other devices on this account get logged out' : 'Did someone see your transfer code? Get a new key and the old one is useless'}</small></div>
        {mine && <button onClick={() => { if (!sure) return setSure(true); setSure(false); setShow(false); if (!rotateSecret()) toast('Not connected to the server'); }}>{sure ? 'Confirm' : 'Change'}</button>}</div>
      <small className="tip" style={{ whiteSpace: 'normal' }}>Switching accounts discards the character and progress now on this device, then pulls that account's save from the server (saved automatically every 45 seconds).</small>
    </>
  );
}

// ── 我的生意 ──
function BizApp({ back }: { back: () => void }) {
  const biz = useGame((s) => s.biz), cash = useGame((s) => s.money), lv = useGame((s) => s.skills.biz), co = useGame((s) => s.co);
  const [coName, setCoName] = useState('');
  return (
    <App title="My Business" sub={`Business level ${lv.toFixed(1)} · Books close every morning`} back={back}>
      <div className="list">
        {Object.entries(BIZ).map(([id, b]) => (
          <div className="li" key={id}><span className="ava sq">{biz[id] ? '✅' : '🏪'}</span>
            <div><b>{b.name} <em className="badge">${b.min}–{b.max}/day</em></b><small style={{ whiteSpace: 'normal' }}>{b.desc}{b.needBiz ? ` Needs Business level ${b.needBiz}.` : ''}</small></div>
            <button className={biz[id] ? 'ghost' : ''} disabled={!!biz[id] || cash < b.price || lv < b.needBiz} onClick={() => buyBiz(id)}>{biz[id] ? 'Running' : money(b.price)}</button>
          </div>
        ))}
        <h4>Start a company</h4>
        {co ? (
          <>
            <div className="li"><span className="ava sq">🏢</span><div><b>{co.name}</b><small style={{ whiteSpace: 'normal' }}>{co.staff} staff · Daily wages ${co.staff * CO.wage} + rent ${CO.office} · Each one brings in ${CO.min}–{CO.max} a day in revenue (more at higher Business levels)</small></div></div>
            <Row title="Hire one person" sub={`Hiring fee $${CO.hire}, then $${CO.wage} a day in wages. Up to ${CO.maxStaff} staff`} btn="Hire" off={co.staff >= CO.maxStaff || cash < CO.hire} onClick={hire} />
            <Row title="Let one person go" sub="When business is bad, survive first" btn="Let go" off={co.staff <= 0} onClick={fire} />
            <Row title="Close the company" sub="Registration fee isn't refunded" btn="Close" onClick={() => { if (co.staff > 0) toast('Settle your staff first (let them all go), then close'); else closeCo(); }} />
          </>
        ) : (
          <div className="li"><span className="ava sq">🏢</span>
            <div><b>Register a company</b><small style={{ whiteSpace: 'normal' }}>Registration plus office deposit: {money(CO.fee)}, needs Business level {CO.needBiz} . With only a few people you lose money. It starts paying off at three or four hires.</small>
              <input value={coName} maxLength={12} placeholder="Company name, e.g. 6ix Tech" onChange={(e) => setCoName(e.target.value)} style={{ marginTop: 6, width: '100%', padding: '6px 8px', borderRadius: 8, border: '1px solid #ddd', fontSize: 13 }} /></div>
            <button disabled={cash < CO.fee || lv < CO.needBiz} onClick={() => openCo(coName)}>Register</button>
          </div>
        )}
        <small className="tip">The higher your Business level, the more comes in each day. To raise Business: work in sales, run a stall, or do cross-border shopping runs.</small>
      </div>
    </App>
  );
}

// ── 多伦多身家榜 ──
function RankApp({ back }: { back: () => void }) {
  const rank = useNet((s) => s.rank), status = useNet((s) => s.status), me = useNet((s) => s.me), friends = useNet((s) => s.friends);
  useEffect(() => { if (status === 'on') send({ t: 'rank.list' }); }, [status]);
  /* 2026-11-28: the 300 residents play the game too (residentLife.ts) and are on the list with the players. Their rows carry `resident`: no server id behind them,
     so the button opens a chat with them instead of a friend request. My own place counts the residents above me as well */
  const mine = rank.me ? rank.list.find((r) => r.id === me?.id)?.worth : undefined;
  const [now] = useState(() => Date.now()), folk = useMemo(() => residentRanks(now), [now]);
  const list: (Rank & { resident?: number })[] = [...rank.list, ...folk].sort((a, b) => b.worth - a.worth).slice(0, 30);
  const place = rank.me ? rank.me + folk.filter((r) => r.worth > (mine ?? worthOf(get()))).length : 0;
  return (
    <App title="Toronto Rich List" sub={place ? `You rank #${place}` : 'Homes, cars and savings all count · Self-reported from each device'} back={back}>
      <div className="list">
        {list.map((r, i) => (
          <div className="li" key={r.id}><span className="rk">{i < 3 ? ['🥇', '🥈', '🥉'][i] : i + 1}</span><Avatar id={r.id} name={r.name} on={r.on} />
            <div><b>{r.name}{r.id === me?.id ? ' (me)' : ''}{rankTail(r.show)}</b>{/* 房和车的记号跟在名字后面（和街上头顶的牌子一样）：下面那一行又长又窄、超出截成省略号，有〔加好友〕的行只露得出八九个字，接在那一行里谁也看不见 */}<small>Day {r.day} in Toronto · {r.job}</small></div>
            <span className="meta" style={{ fontSize: 14, fontWeight: 800, color: '#b8860b' }}>{money(r.worth)}</span>
            {r.resident !== undefined ? <button onClick={() => messageResident(r.resident!)}>Message</button>
              : r.id !== me?.id && <button onClick={() => openPhone('wx', friends.find(f => f.id === r.id) || { id: r.id, name: r.name, look: 0, no: '', bio: '', on: r.on, where: '' })}>Message</button>}
          </div>
        ))}
        {!list.length && <Empty>{status === 'on' ? 'The list is empty. Be the first.' : 'Not connected to the server, so the list can\'t be shown.'}</Empty>}
        <small className="tip">Net worth is a game number self-reported from each device. It's just for fun.</small>
      </div>
    </App>
  );
}

export const SCREENS: Record<string, (p: { back: () => void }) => ReactNode> = {
  rank: (p) => <RankApp {...p} />, biz: (p) => <BizApp {...p} />,
  ai: (p) => <Ai {...p} />, sms: (p) => <SmsApp {...p} />, tel: (p) => <Tel {...p} />, jobs: (p) => <Jobs {...p} />, food: (p) => <Food {...p} />, bank: (p) => <Bank {...p} />,
  metro: (p) => <Metro {...p} />, house: (p) => <House {...p} />, task: (p) => <Task {...p} />, life: (p) => <Life {...p} />, cam: (p) => <Cam {...p} />, set: (p) => <Settings {...p} />,
};

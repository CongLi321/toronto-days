'use client';
import { useEffect, useRef, useState } from 'react';
import { RESIDENT_COUNT, STAFF_BASE, people, awayAt, sceneOf, type Resident } from './residents';
import { WHY_TEXT } from './routine';
import { FAMILIAR, familiarity, hauntNames } from './residentProfile';
import { hobbyName } from './routine';
import { Composer, ContactHeader, EmptyConversation } from './phone/Conversation'; import './phone/phone.css';
import { insideNow } from './inside';
import { insideCtx } from './households'; import { shutNow } from './roomDo';
import { messageResident } from './phone/Phone';
import { MAX_SAY, clearResident, closeResident, sayToResident, useResidentChat, type Turn } from './residentChat';
import { placeName, type TalkCtx } from './residentTalk';
import { bump, get, hit, set, toast, useGame } from './store';
import { lifeOf } from './residentLife';
import { DISTRICTS, seasonOf, weatherOf, type DistrictId } from './data';
import { SPOTS } from './spots';
import { streetLines } from './talk';
import Face from './Face';
import './resident.css';

const NONE: Turn[] = [];
/** A small picture for each thing a resident can be into (routine.ts HOBBIES ids): the badges on their card */
const HOBBY_ICON: Record<string, string> = { gym: '🏋️', net: '📱', mahjong: '🎲', ball: '🏀', park: '🌳', tea: '🫖', ktv: '🎤', fish: '🎣', shop: '🛍️', read: '📚', art: '🎨', cafe: '☕', bar: '🍺', beach: '🏖️', hike: '🥾', movie: '🎬', food: '🍜', pet: '🐶', church: '⛪' };
/** 写在资料卡和聊天窗口里的那一行小字。2026-11-27 主人要求去掉“对话由 AI 生成”这几个字，去掉了。
 *  留着“游戏里的街坊”：让玩家分得清这是游戏里的角色、不是在线的真人玩家（他们也不计入“几人在线”）。
 *  认真问 TA 是不是真人，TA 还是会照实说（residents.ts 的 RESIDENT_RULES）——这一条没有动 */
export const RESIDENT_NOTE = 'AI neighbour';
/** 每位居民每个游戏日头一次聊上话，涨一点社交（记在内存里就够：刷新以后多涨一次无伤大雅） */
const greeted = new Set<string>();

/** Where this person is right now, in a few words, for the line under their name: "at Momo House", "on King St W", "at home" */
function nowAt(r: Resident, here: string): string {
  if (r.i >= RESIDENT_COUNT) return here ? 'at ' + here : 'in Toronto';
  const g = sceneOf(r.i, Date.now()); if (!g) return 'at home';
  const d = DISTRICTS[g.d as DistrictId]?.name || SPOTS[g.d]?.name || 'Toronto';
  return 'at ' + (g.place && !SPOTS[g.d] ? `${placeName({ d: g.d, place: g.place, spot: false })}, ${d}` : d);
}

/** Open a city resident’s thread, or inspect their profile from the conversation. */
export default function ResidentSheet({ inbox = false }: { inbox?: boolean } = {}) {
  const open = useResidentChat((s) => s.open), busy = useResidentChat((s) => s.busy), typing = useResidentChat((s) => s.typing);
  const log = useResidentChat((s) => (s.open === null ? NONE : s.logs['r' + s.open] || NONE));
  const district = useGame((s) => s.district), name = useGame((s) => s.name);
  const isFriend = useGame(s => open !== null && s.residentFriends.includes(open));
  const [profileFor, setProfileFor] = useState<number | null>(null);
  const [text, setText] = useState(''); const end = useRef<HTMLDivElement>(null);
  useEffect(() => { setText(''); setProfileFor(null); }, [open]);
  useEffect(() => { if (inbox) end.current?.scrollIntoView({ block: 'end' }); }, [log, open, inbox, typing]);
  const fromInbox = useResidentChat((s) => !!s.fromInbox);

  const inside = insideNow(), where = inside ? inside.title + ' (inside)' : DISTRICTS[district]?.name || '';
  /* What the written lines may use (residentTalk.ts): where the player is, today's weather and season, whether this is their first day */
  const talk = (): Omit<TalkCtx, 'ms' | 'lines' | 'n'> => { const s = get(), day = Math.floor(s.mins / 1440); return { district, place: inside?.place, weather: weatherOf(day, s.event.day === day ? s.event.id : null).text, season: seasonOf(day), firstDay: s.mins < 1440 }; };
  const r = open === null ? null : people()[open];
  if (open === null || !r || fromInbox !== inbox) return null;
  const send = async (q: string, retry = false) => {
    if (!q.trim() || busy) return; if (!retry) setText('');
    const res = await sayToResident(q, `Name: ${name || '(no name yet)'}; currently at ${where}` + (inside ? '。' + insideCtx(inside, open, !!inside.place && shutNow(inside.place)) : ''), streetLines(district), undefined, { known: familiarity(log).lit, talk: talk(), retry });
    if (res === 'blocked') { toast('That message can\'t be sent. Try saying it another way'); setText(q); }
    else if (res === 'review_unavailable') { toast('Message review is unavailable. Try again shortly.'); setText(q); }
    else if (res === 'too_long') { toast(`Max ${MAX_SAY} characters per message`); setText(q); }
    else if (res === 'ok' || res === 'canned') {
      const key = `${r.id}:${Math.floor(get().mins / 1440)}`;
      if (!greeted.has(key)) { greeted.add(key); bump('social', 6); bump('fun', 2); hit('talk'); }
    }
  };
  const fam = familiarity(log), haunts = hauntNames(r), life = lifeOf(r.i, Date.now());
  /* 街上的居民：这会儿为什么在这儿（上班、吃饭、来玩、办事）；在自己家里的不写 */
  const why = r.i < RESIDENT_COUNT ? awayAt(r.i, Date.now())?.why : undefined;
  const role = r.i >= STAFF_BASE ? 'Works here' : r.i >= RESIDENT_COUNT ? 'Lives here' : why && why !== 'stroll' ? WHY_TEXT[why] : '';
  if (!inbox || profileFor === open) {
    const lvl = life ? 1 + Math.floor(life.day / 12) : 1;
    const tier = lvl >= 20 ? 'Gold' : lvl >= 10 ? 'Silver' : 'Bronze';
    const said = log.filter(m => m.role === 'assistant').length, next = FAMILIAR.find(([n]) => n > said);
    const back = inbox ? () => setProfileFor(null) : closeResident;
    return (
      <div className={inbox ? 'ph-app rs-inphone' : 'scrim rs-scrim'} onClick={back}>
        <section className="rs-pass" aria-label={r.name + ' profile'} onClick={e => e.stopPropagation()}>
          <header className="rs-pass-head">
            <Face look={r.look} name={r.name} className="rs-portrait" />
            <div><h2>{r.name}</h2><p>{r.job}</p></div>
            <button type="button" aria-label={inbox ? 'Back to chat' : 'Close profile'} onClick={back}>×</button>
          </header>
          <div className="rs-pass-body">
            <p className="rs-location"><i aria-hidden />{nowAt(r, inside ? inside.title : DISTRICTS[district]?.name || '')}{role && ' · ' + role.toLowerCase()}</p>
            <dl className="rs-facts">
              <div><dt>Hometown</dt><dd>{r.from}</dd></div>
              <div><dt>In Toronto</dt><dd>{r.years ? `${r.years} ${r.years === 1 ? 'year' : 'years'}` : 'New arrival'}</dd></div>
              <div><dt>Age</dt><dd>{r.age}</dd></div>
            </dl>
            <div className="rs-connection"><strong>{fam.label}</strong><span>{said} {said === 1 ? 'reply' : 'replies'}</span>
              <progress aria-label="Closeness" max={next?.[0] || Math.max(1, said)} value={said} />
              {next && <small>{next[1]} at {next[0]} {next[0] === 1 ? 'reply' : 'replies'}</small>}
            </div>
            {(isFriend || (log.some(m => m.role === 'user' && m.content.trim()) && log.some(m => m.role === 'assistant' && m.content.trim()))) &&
              <button type="button" className="rs-contact" disabled={isFriend} onClick={() => {
                const friends = get().residentFriends;
                if (!friends.includes(open)) set({ residentFriends: [...friends, open] });
              }}>{isFriend ? 'In your contacts' : 'Add friend'}</button>}
            <blockquote>“{r.say}”</blockquote>
            <p className="rs-about">{r.temper}{haunts.length > 0 && ' · Often at ' + haunts.join(', ')}</p>
            {!!r.hobbies.length && <ul className="rs-interests" aria-label="Interests">{r.hobbies.slice(0, 5).map(h => <li key={h}><span aria-hidden>{HOBBY_ICON[h]}</span> {hobbyName(h)}</li>)}</ul>}
            {life && <div className="rs-record"><b>Lv {lvl} · {tier}</b><span>Day {life.day} · ${life.worth.toLocaleString('en-US')}{life.owns.length > 0 && ` · ${life.owns.length} ${life.owns.length === 1 ? 'home' : 'homes'}`}{life.car && ' · Car owner'}</span></div>}
            <small className="rs-note">{RESIDENT_NOTE}</small>
          </div>
          {!inbox && <footer><button onClick={() => messageResident(open)}>{log.length ? 'Continue chat' : 'Chat'} <span aria-hidden>↗</span></button></footer>}
        </section>
      </div>
    );
  }
  return (
    <div className="ph-app rs-phone thread-screen">
      <ContactHeader name={r.name} look={r.look} sub={RESIDENT_NOTE} back={closeResident} actions={<><button aria-label="View profile" title="View profile" onClick={() => setProfileFor(open)}>ⓘ</button>{log.length > 0 && <button className="rs-clear" title="Clear chat" aria-label="Clear chat" onClick={() => clearResident(open)}>🗑</button>}</>} />
      <div className="ph-body rs-thread">
        <div className="rs-log thread-log" role="log" aria-label="Conversation">
          {!log.length && <EmptyConversation name={r.name} look={r.look} detail={r.job} />}
          {log.map((m, k) => m.role === 'note'
            ? <div key={k} className="rs-mid">{m.content}{m.retryable && k === log.length - 1 && log[k-1]?.role === 'user' &&
              <button className="thread-retry" disabled={busy} onClick={() => send(log[k-1].content, true)}>Retry reply</button>}</div>
            : <div key={k} className={'rs-row' + (m.role === 'user' ? ' rs-me' : '')}><div className="rs-bub">{m.content || '…'}{m.offline && <small className="thread-offline">Offline reply</small>}</div></div>)}
          {/* TA 正在打字：三个一跳一跳的小点 */}
          {typing && <div className="rs-row"><div className="rs-bub tdots" aria-label="Typing"><i /><i /><i /></div></div>}
          <div ref={end} />
        </div>
        <Composer value={text} change={setText} send={() => void send(text)} limit={MAX_SAY} disabled={busy} />
      </div>
    </div>
  );
}

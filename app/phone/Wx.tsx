'use client';
import { useEffect, useRef, useState } from 'react';
import { act, imgUrl, sceneName, send, sendGift, sendRedPacket, setNet, setOpenChat, useNet, type Group, type Msg, type Pub } from '../net';
import { playVoice, recordStart, recordStop, startCall } from '../voice';
import { toast, useGame } from '../store';
import { DISTRICTS, GIFTS, closeLabel, type DistrictId } from '../data'; import { originOf } from '../origins'; import { stayPut } from '../moveDo';
import { shot } from '../shot';
import { Card } from './Feed'; import ShowRow from '../ShowRow';
import { openPhone } from './Phone';
import { Ai, MailThread, textContacts } from './Screens';
import { CommunityRoom } from './Qq';
import { localLineId, rememberLines, useLocalConversations } from '../localConversations';
import { streetLines, streetReply } from '../talk';
import { reviewDraft, reviewNotice } from '../reviewDraft';
import { checkText } from '../../server/moderation.mjs';
import { sceneKey } from '../net';
import { Composer, ContactHeader, EmptyConversation } from './Conversation';
import Inbox, { initialInbox } from './Inbox';
import ResidentSheet from '../ResidentSheet';
import Face from '../Face';
import { people, RESIDENT_COUNT } from '../residents';
import { chatWithResident, useResidentChat } from '../residentChat';
import { GroupView, NewGroup } from './Group';
import { Avatar, Empty, Head, Offline } from './ui';

/** Quick reactions: emoji and the short things people here actually text. The server keeps only the first 8 characters of a sticker
    (server/index.mjs, `slice(0, 8)`; an emoji counts as 2), so every one of these fits in 8 */
export const STICKERS = ['👍', '❤️', '😂', '🔥', '🙏', '🎉', '😭', '💯', 'LOL', 'OMG', 'OMW', 'BRB', 'Thx!', 'Sorry!', 'Cheers', 'Ahlie?', 'TGIF', 'Payday!', 'Broke 😭', 'Brunch?'];

function Bubble({ m, mine, peer }: { m: Msg; mine: boolean; peer: Pub }) {
  if (m.kind === 'sys') return <div className="sys">{m.text}</div>;
  let body;
  if (m.kind === 'sticker') body = <div className={'sticker' + (/^[\p{L}\p{N}!? ]/u.test(m.text || '') ? ' word' : '')}>{m.text}</div>;
  else if (m.kind === 'voice') body = <button className="bub voice" onClick={() => (m.data ? playVoice(m.data) : toast('This voice message has expired'))}>▶ {m.secs}″</button>;
  else if (m.kind === 'redpacket') {
    const can = !mine && !m.claimed;
    body = (
      <button className={'rp' + (m.claimed ? ' got' : '')} onClick={() => (can ? act({ t: 'dm.claim', with: peer.id, id: m.id }) : undefined)}>
        {/* The same message kind as before (`redpacket`: money held until the other side claims it), shown as a money transfer */}
        <small className="rp-k">💸 Money transfer</small><b>{m.amount ? `$${m.amount}.00` : 'Money for you'}</b><small>{m.text ? `"${m.text}" · ` : ''}{m.claimed ? 'Deposited ✓' : mine ? 'Pending: waiting for them to accept' : 'Tap to deposit'}</small>
      </button>
    );
  } else if (m.kind === 'photo') {
    body = m.img ? <img className="chat-img" src={imgUrl(m.img)} alt="Game photo taken by a friend" loading="lazy" /> : <div className="bub">{m.text}</div>;
  } else if (m.kind === 'gift') {
    const g = GIFTS[m.item || '']; const can = !mine && !m.claimed;
    body = (
      <button className={'rp gift' + (m.claimed ? ' got' : '')} onClick={() => (can ? act({ t: 'dm.claim', with: peer.id, id: m.id }) : undefined)}>
        <b>{g?.icon || '🎁'} {m.text}</b><small>{m.claimed ? 'Accepted' : mine ? 'Waiting to be accepted' : 'Tap to accept the gift'}</small>
      </button>
    );
  } else body = <div className="bub">{m.text}</div>;
  // 两分钟内自己发的消息可以撤回
  const canRecall = mine && (m.kind === 'text' || m.kind === 'sticker' || m.kind === 'voice' || m.kind === 'photo') && Date.now() - m.t < 120000;
  return <div className={'msg' + (mine ? ' mine' : '')}>{body}{canRecall && <button className="recall" onClick={() => act({ t: 'dm.recall', with: peer.id, id: m.id })}>Unsend</button>}</div>;
}

// 从手机外面（比如街上的名片）直接打开某个人的主页：先记下是谁，枫信打开时取走
let pendingProfile: string | null = null;
export function openProfile(id: string) { pendingProfile = id; openPhone('wx'); }

/** 个人主页：资料、和你的关系、最近的动态，下面是各种“找 TA”的入口 */
export function ProfileView({ id, back, chat }: { id: string; back: () => void; chat: (p: Pub) => void }) {
  const p = useNet((s) => s.profile), me = useNet((s) => s.me), love = useNet((s) => s.love);
  const [sure, setSure] = useState(false); /* 分手、离婚要点两次 */
  useEffect(() => { setNet({ profile: null }); send({ t: 'profile.get', id }); }, [id]);
  if (!p || p.who.id !== id) return <div className="ph-app"><Head title="Profile" onBack={back} /><Empty>Opening…</Empty></div>;
  const w = p.who, mine = w.id === me?.id, og = originOf(w.og || ''); const days = p.since ? Math.max(1, Math.ceil((Date.now() - p.since) / 86400000)) : 0;
  return (
    <div className="ph-app">
      <Head title={w.name} sub={w.on ? `Online · ${sceneName(w.where)}` : 'Offline'} onBack={back} />
      <div className="ph-body"><div className="list">
        <div className="mecard"><Avatar id={w.id} name={w.name} size={64} on={w.on} /><div><b>{w.name}</b>{w.founder && <small>★ Founding Resident</small>}{og && <small>{og.icon} {og.name}</small>}{/* 出身：服务器抽的那支签（放下了就是白手起家）；本机报的不作数，所以只看服务器给的 og */}{(p.friend || mine) && <small>MapleChat ID {w.no}</small>}<small style={{ whiteSpace: 'normal' }}>{w.bio || 'This person hasn\'t written anything'}</small></div></div>
        <div className="prof-stats">
          <div><b>{p.rank ? `Day ${p.rank.day}` : '—'}</b><small>in Toronto</small></div>
          <div><b>{p.rank?.job || '—'}</b><small>Job</small></div>
          <div><b>{p.rank ? '$' + Math.round(p.rank.worth).toLocaleString('en-US') : '—'}</b><small>Net worth</small></div>
          <div><b>{p.friends}</b><small>Friends</small></div>
        </div>
        <ShowRow show={p.show} mine={mine} />{!mine && <small className="tip">{p.friend ? `You're friends · 💞 ${closeLabel(p.close)} (${p.close})` : 'Not friends yet'}{days ? ` · Joined ${days} days ago` : ''}</small>}
        {/* 看的是自己对象的主页时，用实时的状态（主页资料是打开那一刻拉的，求婚成功后不会自己变） */}
        {love.partner?.id === w.id ? <small className="tip">{love.married ? '💍 Married to ' : '💕 Dating '}<b>{me?.name || 'you'}</b> (that's you)</small>
          : p.love && p.love.id !== me?.id && <small className="tip">{p.love.married ? '💍 Married to ' : '💕 Dating '}<b>{p.love.name}</b></small>}
        {!mine && p.friend && (
          <div className="prof-acts">
            {!love.partner && !p.love && <button title="Closeness must reach 25 to confess" onClick={() => act({ t: 'love.ask', to: w.id, kind: 'date' })}>💕 Confess</button>}
            {love.partner?.id === w.id && !love.married && <button title="Closeness must reach 60 to propose" onClick={() => act({ t: 'love.ask', to: w.id, kind: 'marry' })}>💍 Propose</button>}
            {love.partner?.id === w.id && <button className={sure ? 'warn' : ''} onClick={() => { if (!sure) return setSure(true); act({ t: 'love.end' }); back(); }}>{sure ? (love.married ? 'Really divorce? Tap again' : 'Really break up? Tap again') : love.married ? 'Divorce' : 'Break up'}</button>}
          </div>
        )}
        {!mine && (
          <div className="prof-acts">
            <button className="primary" onClick={() => chat(w)}>💬 Message</button>
            {p.friend && <button disabled={!p.hasRoom} onClick={() => { if (!stayPut()) act({ t: 'room.get', id: w.id }); }}>{p.party ? '🎉 Join party' : '🏠 Visit'}</button>}
            {p.friend && <button onClick={() => openPhone('game', w)}>♟️ Play</button>}
            {p.friend && <button onClick={() => { sendGift(w.id, 'tea'); }}>{GIFTS.tea?.icon || '🎁'} Send {GIFTS.tea?.name || 'a treat'}</button>}
          </div>
        )}
        <h4>{mine ? 'My posts' : 'Their posts'}</h4>
        {p.posts.map((x) => <Card key={x.id} p={x} mine={mine} />)}
        {!p.posts.length && <Empty>{p.friend || mine ? 'No posts yet.' : 'No public posts yet. Friends-only posts show up once you\'re friends.'}</Empty>}
        {!mine && <div className="prof-acts"><button onClick={() => { act({ t: 'report', id: w.id, reason: 'Profile' }); }}>Report</button><button onClick={() => { act({ t: 'block', id: w.id }); back(); }}>Block</button></div>}
      </div></div>
    </div>
  );
}

function ChatView({ peer, back }: { peer: Pub; back: () => void }) {
  const list = useNet((s) => s.chats[peer.id]) || [], me = useNet((s) => s.me), contact = useNet((s) => s.friends.find((f) => f.id === peer.id));
  const thread = useNet(s => s.convos.find(c => c.with.id === peer.id)), incoming = useNet(s => s.requests.some(r => r.from.id === peer.id));
  const friend = contact || thread?.with || peer;
  const cash = useGame((s) => s.money);
  const [text, setText] = useState(''); const [tray, setTray] = useState<'' | 'actions' | 'stk' | 'rp' | 'menu' | 'gift'>(''); const [rec, setRec] = useState(false);
  const [amount, setAmount] = useState('20'); const [wish, setWish] = useState('Coffee\'s on me');
  const end = useRef<HTMLDivElement>(null); const [prof, setProf] = useState(false);
  useEffect(() => { setOpenChat(peer.id); return () => setOpenChat(null); }, [peer.id]);
  /* 跟着最后一条消息滚到底。以前看的是条数，而列表有上限，满了以后条数不再变，新消息来了也不滚 */
  const lastKey = list.length ? (list[list.length - 1] as { id?: string; t?: number }).id || String((list[list.length - 1] as { t?: number }).t || list.length) : '';
  useEffect(() => { end.current?.scrollIntoView({ block: 'end' }); }, [lastKey, list.length]);
  const sendText = () => { const t = text.trim(); if (t && act({ t: 'dm', to: peer.id, text: t })) setText(''); };
  /* 按住说话：want 记着“手指现在还按着吗”。第一次要等浏览器问完麦克风权限，那时手指多半已经松开了——等到能录的时候发现没人按着，就立刻取消，不然会一直录下去 */
  const want = useRef(false);
  const micDown = async () => { want.current = true; if (await recordStart()) { if (want.current) setRec(true); else recordStop(true); } };
  /* 聊天界面关掉的时候如果还在录，停掉并丢弃（以前麦克风会一直开着，之后也录不了新的） */
  useEffect(() => () => { want.current = false; recordStop(true); }, []);
  const micUp = async (cancel: boolean) => { want.current = false; if (!rec) return; setRec(false); const r = await recordStop(cancel); if (r) act({ t: 'dm', to: peer.id, kind: 'voice', data: r.data, secs: r.secs }); else if (!cancel) toast('Recording too short'); };
  if (prof) return <ProfileView id={peer.id} back={() => setProf(false)} chat={() => setProf(false)} />;
  return (
    <div className="ph-app chat thread-screen">
      <ContactHeader name={friend.name} look={friend.look} sub={`${friend.on ? `Online · ${sceneName(friend.where)}` : 'Offline'} · 💞 ${closeLabel(friend.close || 0)} ${friend.close || 0}`} back={back}
        actions={<>{contact && <button title="Voice call" onClick={() => startCall(friend)}>📞</button>}<button title="More" onClick={() => setTray(tray === 'menu' ? '' : 'menu')}>⋯</button></>} />
      {tray === 'menu' && (
        <div className="sheet">
          <button onClick={() => { setTray(''); setProf(true); }}>View their profile</button>
          <button onClick={()=>openPhone('meetups',peer)}>Invite to a meetup</button>
          {contact && <><button onClick={() => { if (!stayPut()) act({ t: 'room.get', id: peer.id }); setTray(''); }}>Visit their home</button>
          <button onClick={() => { openPhone('game', peer); }}>Invite to a game</button>
          <button onClick={() => { act({ t: 'friend.remove', id: peer.id }); back(); }}>Remove friend</button></>}
          {!contact && incoming && <button onClick={() => act({ t: 'friend.accept', id: peer.id })}>Accept friend request</button>}
          {!contact && !incoming && thread?.canAdd && <button disabled={thread.requested} onClick={() => act({ t: 'friend.add', id: peer.id })}>{thread.requested ? 'Friend request sent' : 'Add friend'}</button>}
          <button onClick={() => { act({ t: 'block', id: peer.id }); back(); }}>Block</button>
          <button onClick={() => { act({ t: 'report', id: peer.id, reason: 'Chat harassment', ref: list.slice(-5).map((m) => m.text || m.kind).join(' / ') }); act({ t: 'block', id: peer.id }); back(); }}>Report and block</button>
        </div>
      )}
      <div className="msgs" role="log" aria-label="Conversation">
        {!list.length && <EmptyConversation name={friend.name} look={friend.look} detail={friend.on ? sceneName(friend.where) : 'Offline'} />}
        {list.map((m) => <Bubble key={m.id} m={m} mine={m.from === me?.id} peer={peer} />)}
        {/* Under your own last message, as in any messaging app. "Delivered" is all the client knows: the server took it; there is no read flag per message */}
        {list.length > 0 && list[list.length - 1].from === me?.id && list[list.length - 1].kind !== 'sys' && <div className="rcpt">Delivered</div>}
        <div ref={end} />
      </div>
      {tray === 'stk' && <div className="tray stickers">{STICKERS.map((s) => <button key={s} onClick={() => { act({ t: 'dm', to: peer.id, kind: 'sticker', text: s }); setTray(''); }}>{s}</button>)}</div>}
      {tray === 'rp' && (
        <div className="tray rpform">
          <b>Send money to {friend.name}</b>
          <div className="quick">{[10, 20, 50, 100].map((n) => <button key={n} className={+amount === n ? 'on' : ''} onClick={() => setAmount(String(n))}>${n}</button>)}</div>
          <label>Amount $<input value={amount} inputMode="decimal" onChange={(e) => setAmount(e.target.value)} /></label>
          <label>Note<input value={wish} maxLength={20} placeholder="What's it for?" onChange={(e) => setWish(e.target.value)} /></label>
          <small>${Math.floor(cash)} available. Whole dollars, $1–$2,000, no fee. It leaves your account as soon as it sends, and lands in theirs when they tap to deposit.</small>
          <button onClick={() => { sendRedPacket(peer.id, Math.floor(+amount), wish); setTray(''); }}>Send ${Math.floor(+amount) || 0}</button>
        </div>
      )}
      {tray === 'gift' && (
        <div className="tray gifts">
          {Object.entries(GIFTS).map(([id, g]) => <button key={id} disabled={cash < g.price} onClick={() => { sendGift(peer.id, id); setTray(''); }}><span>{g.icon}</span><b>{g.name}</b><small>${g.price}</small></button>)}
        </div>
      )}
      {tray === 'actions' && <div className="tray message-actions">
        <button title="Reactions" onClick={() => setTray('stk')}>😀 Reactions</button>
        <button title="Send money" onClick={() => setTray('rp')}>💸 Money</button>
        <button title="Send a gift" onClick={() => setTray('gift')}>🎁 Gift</button>
        <button title="Snap the current game view and send it" onClick={() => { setTray(''); const u = shot.small?.(); if (u) act({ t: 'dm', to: peer.id, kind: 'photo', img: u }); else toast('Can\'t take a photo right now'); }}>📷 Photo</button>
      </div>}
      <Composer value={text} change={setText} send={sendText} limit={400} actions={contact && <>
        <button type="button" aria-label="More message actions" aria-expanded={tray === 'actions'} onClick={() => setTray(tray === 'actions' ? '' : 'actions')}>＋</button>
        <button type="button" className={'mic' + (rec ? ' rec' : '')} title="Hold to talk" onPointerDown={micDown} onPointerUp={() => micUp(false)} onPointerLeave={() => micUp(true)}>{rec ? 'Release to send' : '🎤'}</button>
      </>} />
    </div>
  );
}

function Contacts({ open, profile }: { open: (p: Pub) => void; profile: (id: string) => void }) {
  const love = useNet((s) => s.love);
  const friends = useNet((s) => s.friends), requests = useNet((s) => s.requests), found = useNet((s) => s.found), me = useNet((s) => s.me), parties = useNet((s) => s.parties);
  useEffect(() => { send({ t: 'party.list' }); }, []);
  const partying = (id: string) => parties.some((p) => p.id === id && p.until > Date.now());
  const [q, setQ] = useState('');
  const residentFriends = useGame(s => s.residentFriends).map(i => people()[i]).filter(Boolean);
  const sorted = [...friends].sort((a, b) => +b.on - +a.on);
  return (
    <div className="list">
      <div className="search"><input value={q} placeholder="Search by MapleChat ID or name" onChange={(e) => setQ(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter' && !e.nativeEvent.isComposing && e.keyCode !== 229) act({ t: 'friend.find', q }); }} /><button onClick={() => act({ t: 'friend.find', q })}>Search</button></div>
      <small className="tip">Your MapleChat ID: {me?.no}. Share it so people can find your chat.</small>
      {q && found.map((p) => (
        <div className="li" key={p.id}><span onClick={() => profile(p.id)} style={{ cursor: 'pointer' }}><Avatar id={p.id} name={p.name} on={p.on} /></span><div><b>{p.name}</b><small>MapleChat ID {p.no} · Tap the avatar for their profile</small></div>
          <button onClick={() => open(p)}>Message</button>
        </div>
      ))}
      {love.asks.length > 0 && <h4>Someone is waiting for your answer</h4>}
      {love.asks.map((a) => (
        <div className="li" key={a.from.id + a.kind}><Avatar id={a.from.id} name={a.from.name} /><div><b>{a.from.name}</b><small>{a.kind === 'marry' ? '💍 proposed to you: "Let\'s get married."' : '💕 confessed to you: "Will you be my partner?"'}</small></div>
          <button onClick={() => act({ t: 'love.answer', from: a.from.id, yes: true })}>{a.kind === 'marry' ? 'I do' : 'Yes!'}</button><button className="ghost" onClick={() => act({ t: 'love.answer', from: a.from.id, yes: false })}>{a.kind === 'marry' ? 'Not yet' : 'Let\'s be friends'}</button>
        </div>
      ))}
      {love.partner && <div className="li"><Avatar id={love.partner.id} name={love.partner.name} on={love.partner.on} /><div><b>{love.partner.name} <em className="badge">{love.married ? '💍 Married' : '💕 Partner'}</em></b><small>{love.since ? `Together for ${Math.max(1, Math.ceil((Date.now() - love.since) / 86400000))} days` : ''}</small></div></div>}
      {requests.length > 0 && <h4>Friend requests</h4>}
      {requests.map((r) => (
        <div className="li" key={r.from.id}><Avatar id={r.from.id} name={r.from.name} /><div><b>{r.from.name}</b><small>{r.hi}</small></div>
          <button onClick={() => act({ t: 'friend.accept', id: r.from.id })}>Accept</button><button className="ghost" onClick={() => act({ t: 'friend.decline', id: r.from.id })}>Ignore</button>
        </div>
      ))}
      <h4>Friends {friends.length + residentFriends.length}</h4>
      {sorted.map((f) => (
        <div className="li tap" key={f.id} onClick={() => open(f)}><span onClick={(e) => { e.stopPropagation(); profile(f.id); }}><Avatar id={f.id} name={f.name} on={f.on} /></span><div><b>{f.name}</b><small>{f.on ? `Online · ${sceneName(f.where)}` : 'Offline'}</small></div>{partying(f.id) ? <button onClick={(e) => { e.stopPropagation(); if (!stayPut()) act({ t: 'room.get', id: f.id }); }}>🎉 Join party</button> : <span className="meta">💞 {closeLabel(f.close || 0)}</span>}</div>
      ))}
      {residentFriends.map(r => <div className="li" key={r.id}>
        <Face look={r.look} name={r.name} className="ava" style={{ width: 40, height: 40 }} /><div><b>{r.name}</b><small>{r.job}</small></div>
        <button onClick={() => chatWithResident(r.i, true)}>Message</button>
      </div>)}
      {!friends.length && !residentFriends.length && <Empty>Tap someone in the city to start a chat. After you’ve both replied, you can add them to your contacts.</Empty>}
    </div>
  );
}

function Me() {
  const me = useNet((s) => s.me), blocked = useNet((s) => s.blocked); const [name, setName] = useState(me?.name || ''); const [bio, setBio] = useState(me?.bio || '');
  if (!me) return null;
  return (
    <div className="list me">
      <div className="mecard"><Avatar id={me.id} name={me.name} size={64} /><div><b>{me.name}</b><small>MapleChat ID: {me.no}</small><small>{me.bio || 'This person hasn\'t written anything'}</small></div></div>
      <label>Nickname<input value={name} maxLength={12} onChange={(e) => setName(e.target.value)} /></label>
      <label>Bio<input value={bio} maxLength={40} placeholder="e.g. New to the 6ix. Coffee first." onChange={(e) => setBio(e.target.value)} /></label>
      <button className="primary" onClick={() => act({ t: 'profile', name, bio })}>Save</button>
      {blocked.length > 0 && <><h4>Block list</h4>{blocked.map((id) => <div className="li" key={id}><div><b>{id}</b></div><button onClick={() => act({ t: 'unblock', id })}>Remove</button></div>)}</>}
    </div>
  );
}

/** What the chat list shows under a name when the last message isn't plain text */
function LocalTranscript({ id, back }: { id: string; back: () => void }) {
  const thread = useLocalConversations()[id], blocked = useNet(s => s.blocked);
  const scene = useGame(s => sceneKey(s.mode,s.district)), [text,setText] = useState('');
  const lines = thread?.lines.filter(m => !m.uid || !blocked.includes(m.uid)) || [];
  const end = useRef<HTMLDivElement>(null), last = lines.at(-1)?.id;
  useEffect(() => { end.current?.scrollIntoView({block:'end'}); },[last]);
  const nearby = id.startsWith('street:');
  const [, districtId, number] = id.split(':');
  const district = districtId as DistrictId;
  const passer = id.startsWith('passer:') && Object.hasOwn(DISTRICTS, district) && /^\d+$/.test(number);
  const reviewing = useRef(false);
  const say = async () => {
    if (reviewing.current) return;
    const message = text.trim();
    if (!message) return;
    if (nearby) {
      if (id === 'street:'+scene && act({t:'say',text:message})) setText('');
      return;
    }
    if (!passer || !thread) return;
    const checked = checkText(message, {max:200});
    if (!checked.ok) return toast(checked.why || 'That message cannot be sent.');
    reviewing.current = true;
    const verdict = await reviewDraft(message);
    reviewing.current = false;
    if (verdict !== 'allow') return toast(reviewNotice(verdict));
    const pool = streetLines(district), turn = lines.filter(m => m.mine).length;
    const reply = streetReply(message, district, pool[(Number(number) + turn) % pool.length] || 'Good to hear from you.');
    const at = Date.now();
    rememberLines(id, thread.title, [
      {id:localLineId(), at, text:message, mine:true},
      {id:localLineId(), at, text:reply},
    ]);
    setText('');
  };
  return <div className="ph-app chat thread-screen"><Head title={thread?.title || 'Conversation'} sub={nearby ? 'Nearby chat' : 'Met in person'} onBack={back}/>
    <div className="msgs">{lines.map(m => <div key={m.id} className={'msg'+(m.mine?' mine':'')}><div>{m.author && <small>{m.author}</small>}<div className="bub">{m.text}</div></div></div>)}<div ref={end}/></div>
    {(passer || id === 'street:'+scene) && <Composer value={text} change={setText} send={say} limit={nearby ? 80 : 200} label={nearby ? 'Nearby message' : 'Message'} />}
  </div>;
}

function NewMessage({ back, peer, resident, mail }: {
  back: () => void; peer: (p: Pub) => void; resident: (i: number) => void; mail: (name: string) => void;
}) {
  const friends = useNet(s => s.friends), convos = useNet(s => s.convos), blocked = useNet(s => s.blocked);
  const logs = useResidentChat(s => s.logs);
  const [query, setQuery] = useState(''), [limit, setLimit] = useState(24);
  const players = new Map(convos.map(c => [c.with.id, c.with]));
  for (const p of friends) players.set(p.id,p);
  const contacts = [
    ...Array.from(players.values()).filter(p => !blocked.includes(p.id)).map(p => ({id:p.id, name:p.name, open:() => peer(p)})),
    ...textContacts.map(name => ({id:'mail:'+name, name, open:() => mail(name)})),
    ...people().filter(r => r.i < RESIDENT_COUNT || logs[r.id]?.length).map(r => ({id:r.id, name:r.name, open:() => resident(r.i)})),
  ];
  const matches = contacts.filter(c => c.name.toLocaleLowerCase().includes(query.trim().toLocaleLowerCase()));
  return <div className="ph-app">
    <Head title="New message" onBack={back} />
    <div className="ph-body hood-inbox">
      <input type="search" aria-label="Find a recipient" placeholder="Find a recipient" value={query} onChange={e => { setQuery(e.target.value); setLimit(24); }} />
      {matches.slice(0,limit).map(c => <button type="button" className="inbox-row" key={c.id} onClick={c.open}>
        <Avatar id={c.id} name={c.name} /><span className="inbox-copy"><strong>{c.name}</strong></span>
      </button>)}
      {matches.length > limit && <button className="inbox-requests" onClick={() => setLimit(limit + 24)}>Show more</button>}
      {!matches.length && <Empty>No matching contacts.</Empty>}
    </div>
  </div>;
}

/** Messages (the `wx` app): Chats / Contacts / Me. The friends-only feed that used to be a fourth tab here now lives in Chirp (Feed.tsx) */
export default function Wx({ back, startWith, startGroup }: { back: () => void; startWith?: Pub | null; startGroup?: Group | null }) {
  const status = useNet((s) => s.status), reqs = useNet((s) => s.requests.length + s.love.asks.length), groups = useNet((s) => s.groups);
  const [group, setGroup] = useState<Group | null>(startGroup || null); const [making, setMaking] = useState(false);
  const [tab, setTab] = useState<'chats' | 'contacts' | 'me'>('chats'); const [peer, setPeer] = useState<Pub | null>(startWith || null);
  const [prof, setProf] = useState<string | null>(() => { const p = pendingProfile; pendingProfile = null; return p; });
  const [local,setLocal] = useState<string | null>(null);
  const threads = useLocalConversations();
  const [inbox, setInbox] = useState(initialInbox);
  const [composing, setComposing] = useState(false);
  const finishChoosing = () => { setComposing(false); setInbox(initialInbox); };
  const residentOpen = useResidentChat((s) => !!s.fromInbox && s.open !== null);
  if (residentOpen) return <ResidentSheet inbox />;
  if (local === 'maple') return <Ai back={() => setLocal(null)} />;
  if (local?.startsWith('mail:')) return <MailThread name={local.slice(5)} back={() => setLocal(null)}/>;
  if (local?.startsWith('channel:')) return <CommunityRoom room={local.slice(8)} name={threads[local]?.title || local.slice(8)} back={() => setLocal(null)}/>;
  if (local) return <LocalTranscript id={local} back={() => setLocal(null)}/>;
  if (prof) return <ProfileView id={prof} back={() => setProf(null)} chat={(p) => { setProf(null); setPeer(p); }} />;
  if (peer) return <ChatView peer={peer} back={() => setPeer(null)} />;
  if (group) return <GroupView group={groups.find((g) => g.id === group.id) || group} back={() => setGroup(null)} />;
  if (composing) return <NewMessage back={() => setComposing(false)}
    peer={p => { finishChoosing(); setPeer(p); }}
    resident={i => { finishChoosing(); chatWithResident(i,true); }}
    mail={name => { finishChoosing(); setLocal('mail:'+name); }} />;
  if (making) return <NewGroup back={() => setMaking(false)} />;
  const titles = { chats: 'Messages', contacts: 'Contacts', me: 'Me' };
  return (
    <div className="ph-app imsg">
      <Head title={titles[tab]} onBack={back} right={tab === 'chats' && (inbox.section === 'Groups'
        ? status === 'on' && <button title="New group chat" aria-label="New group chat" onClick={() => setMaking(true)}>✏️</button>
        : <button className="compose-message" onClick={() => setComposing(true)}>New message</button>)} />
      <div className="ph-body">
        {status !== 'on' && tab !== 'chats' && <Offline />}
        {tab === 'chats' && <Inbox options={inbox} update={setInbox} openPeer={setPeer} openGroup={setGroup} openLocal={setLocal} contacts={() => setTab('contacts')} />}
        {tab === 'contacts' && <Contacts open={setPeer} profile={setProf} />}
        {tab === 'me' && <Me />}
      </div>
      <div className="ph-tabs">
        {(['chats', 'contacts', 'me'] as const).map((t) => (
          <button key={t} className={tab === t ? 'on' : ''} onClick={() => setTab(t)}>{{ chats: '💬', contacts: '👥', me: '🙂' }[t]}<small>{{ chats: 'Chats', contacts: 'Contacts', me: 'Me' }[t]}</small>{t === 'contacts' && reqs > 0 && <i className="num">{reqs}</i>}</button>
        ))}
      </div>
    </div>
  );
}

'use client';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { alertsAvailable, alertsEnabled, changeAlerts } from '../messageAlerts';
import { rememberMail, useLocalConversations } from '../localConversations';
import { useGame } from '../store';
import { useMapleThread } from './Screens';
import Face from '../Face';
import { onMsg, send, useNet, type Group, type Msg, type Pub } from '../net';
import { chatWithResident, loadResidentChat, useResidentChat } from '../residentChat';
import { people } from '../residents';
import { GIFTS } from '../data';
import { Avatar, Empty, ago } from './ui';
import './inbox.css';
import { openPhone } from './navigation';
import { usePlans } from '../meetPlans';

type Filter = 'All' | 'Unread' | 'Read' | 'Online';
type Section = 'Chats' | 'Groups' | 'Gifts';
export interface InboxOptions { section: Section; filter: Filter; search: string }
export const initialInbox: InboxOptions = { section: 'Chats', filter: 'All', search: '' };
interface Row { key: string; name: string; preview: string; at: number; unread: number; online: boolean; avatar: ReactNode; open: () => void }
type Gift = Pick<Msg, 'id' | 'from' | 'to' | 't' | 'item' | 'claimed'>;
const previews: Record<string, string> = { voice: 'Voice message', gift: 'Gift', redpacket: 'Money transfer', photo: 'Photo' };

export default function Inbox({ openPeer, openGroup, openLocal, contacts, options, update }: {
  openLocal: (key: string) => void;
  openPeer: (peer: Pub) => void; openGroup: (group: Group) => void; contacts: () => void;
  options: InboxOptions; update: (s: InboxOptions) => void;
}) {
  const { section, filter, search } = options;
  const { offers,rows:meetRows } = usePlans();
  const plans=offers.filter(o=>!meetRows.some(r=>r.code===o.code)).length+meetRows.filter(r=>!r.done).length;
  const convos = useNet((s) => s.convos), groups = useNet((s) => s.groups), groupUnread = useNet((s) => s.groupUnread);
  const requests = useNet((s) => s.requests.length), me = useNet((s) => s.me?.id), status = useNet((s) => s.status);
  const logs = useResidentChat((s) => s.logs);
  const [gifts, setGifts] = useState<Gift[] | null>(null);
  const giftInbox = useNet((s) => s.giftInbox);
  const historyAsked = useRef(new Set<string>());
  const recentMessages = useNet((s) => s.chats);
  useEffect(loadResidentChat, []);
  useEffect(() => { historyAsked.current.clear(); setGifts(null); }, [me, status]);
  // Older city servers supply gifts through the existing conversation history.
  // History requests do not mark conversations read. Fetch one recent thread at a time.
  useEffect(() => {
    if (section !== 'Gifts' || status !== 'on' || giftInbox) return;
    const thread = convos.find((c) => c.last && !historyAsked.current.has(c.with.id));
    if (!thread) return;
    const timer = setTimeout(() => {
      if (send({ t: 'dm.history', with: thread.with.id })) historyAsked.current.add(thread.with.id);
    }, 250);
    return () => clearTimeout(timer);
  }, [section, status, giftInbox, convos, recentMessages]);
  useEffect(() => {
    if (section !== 'Gifts' || status !== 'on' || !giftInbox) return;
    onMsg.set('dm.gifts', (m) => { if (Array.isArray(m.list)) setGifts(m.list as Gift[]); });
    send({ t: 'dm.gifts' });
    return () => { onMsg.delete('dm.gifts'); };
  }, [section, status, recentMessages, me, giftInbox]);
  const [alerts, setAlerts] = useState(false), [alertNote, setAlertNote] = useState('');
  useEffect(() => { setAlerts(alertsEnabled()); }, []);
  const toggleAlerts = async () => {
    const enabled = await changeAlerts(!alerts);
    setAlertNote(!alerts && !enabled ? 'Check notification permissions in your browser.' : '');
    setAlerts(enabled);
  };
  const maple = useMapleThread().turns.filter(t => t.content).at(-1);
  const local = useLocalConversations(), sms = useGame(s => s.sms), blocked = useNet(s => s.blocked);
  useEffect(() => { rememberMail([...sms].reverse()); }, [sms]);
  const rows: Row[] = [];
  if (section === 'Chats') {
    for (const c of convos) {
      if (!c.last) continue;
      const p = c.with, last = c.last;
      rows.push({ key: 'dm:' + p.id, name: p.name, at: last.t, unread: c.unread, online: p.on,
        preview: (last.from === me ? 'You: ' : '') + (previews[last.kind] || last.text || 'Message'),
        avatar: <Avatar id={p.id} name={p.name} on={p.on} />, open: () => openPeer(p) });
    }
    for (const [id, turns] of Object.entries(logs)) {
      const i = Number(id.slice(1)), p = people()[i], last = turns.at(-1);
      if (!p || !last) continue;
      rows.push({ key: id, name: p.name, at: last.at || 0, unread: turns.filter((t) => t.unread).length, online: false,
        preview: (last.role === 'user' ? 'You: ' : '') + last.content,
        avatar: <Face look={p.look} name={p.name} className="inbox-face" />, open: () => chatWithResident(i, true) });
    }
    for (const thread of Object.values(local)) {
      const last = blocked.length ? [...thread.lines].reverse().find(m => !m.uid || !blocked.includes(m.uid)) : thread.lines.at(-1);
      if (!last) continue;
      const mail = thread.key.startsWith('mail:');
      rows.push({key:thread.key, name:thread.title, at:last.at, online:false,
        unread:mail ? sms.filter(m => m.from === thread.title && !m.read && !m.me).length : 0,
        preview:(last.mine ? 'You: ' : last.author ? last.author + ' · ' : '') + last.text,
        avatar:<Avatar id={'npc_'+thread.key} name={thread.title} />, open:() => openLocal(thread.key)});
    }
    if (maple) rows.push({key:'maple',name:'Maple AI',preview:(maple.role === 'user' ? 'You: ' : '') + maple.content,
      at:maple.at || 0,unread:0,online:false,avatar:<span className="inbox-symbol">🍁</span>,open:()=>openLocal('maple')});
  }
  if (section === 'Groups' || section === 'Chats') {
    for (const g of groups) if (section === 'Groups' || g.last) rows.push({ key: g.id, name: g.name, at: g.last?.t || 0, unread: groupUnread[g.id] || 0, online: false,
      preview: g.last ? (g.last.name ? g.last.name + ' · ' : '') + g.last.text : g.n + ' members',
      avatar: <span className="inbox-symbol" aria-hidden>#</span>, open: () => openGroup(g) });
  } else if (section === 'Gifts' && status === 'on') {
    const list = giftInbox ? gifts || [] : Object.values(recentMessages).flatMap((thread) => thread.filter((m) => m.kind === 'gift'));
    for (const gift of list) {
      const p = convos.find((c) => c.with.id === (gift.from === me ? gift.to : gift.from))?.with;
      if (!p) continue;
      const item = GIFTS[gift.item || ''];
      rows.push({ key: gift.id, name: p.name, at: gift.t, unread: 0, online: p.on,
        preview: (gift.from === me ? 'Sent ' : 'Received ') + (item?.name || 'a gift') + (gift.claimed ? ' · Accepted' : ' · Pending'),
        avatar: <span className="inbox-symbol" aria-hidden>{item?.icon || '🎁'}</span>, open: () => openPeer(p) });
    }
  }
  const term = search.trim().toLocaleLowerCase();
  const visible = rows.filter((r) => (r.name.toLocaleLowerCase().includes(term) || r.preview.toLocaleLowerCase().includes(term)) &&
    (filter === 'All' || (filter === 'Unread' && r.unread > 0) || (filter === 'Read' && !r.unread) || (filter === 'Online' && r.online))).sort((a, b) => b.at - a.at);
  const filters: Filter[] = section === 'Chats' ? ['All', 'Unread', 'Read', 'Online'] : ['All', 'Unread', 'Read'];
  return <section className="hood-inbox" aria-label="Message inbox">
    {section==='Chats' && <button className="meet-inbox" onClick={()=>openPhone('meetups')}>Meetups{plans ? " · "+plans : ""} →</button>}
    <div className="inbox-sections">{(['Chats', 'Groups', 'Gifts'] as const).map((s) =>
      <button key={s} aria-pressed={section === s} onClick={() => update({ section: s, filter: 'All', search: '' })}>{s}</button>)}</div>
    <input type="search" aria-label={'Search ' + section.toLowerCase()} placeholder={'Search ' + section.toLowerCase()} value={search} onChange={(e) => update({ ...options, search: e.target.value })} />
    {section !== 'Gifts' && <div className="inbox-filters">{filters.map((f) => <button key={f} aria-pressed={filter === f} onClick={() => update({ ...options, filter: f })}>{f}</button>)}</div>}
    {section === 'Chats' && <button className="inbox-requests" onClick={contacts}><span>Friend requests</span><b>{requests || 'View'} ›</b></button>}
    {visible.map((r) => <button key={r.key} className="inbox-row" onClick={r.open}>
      {r.avatar}<span className="inbox-copy"><strong>{r.name}</strong><small>{r.preview}</small></span>
      <span className="inbox-meta">{r.at > 0 && ago(r.at)}{r.unread > 0 && <b>{r.unread}</b>}</span>
    </button>)}
    {!visible.length && <Empty>{term ? 'No matches for this search.' : filter !== 'All' ? 'No ' + filter.toLowerCase() + ' conversations.' :
      section === 'Gifts' ? status !== 'on' ? 'Connect to see gifts from friends.' : (giftInbox ? gifts === null : convos.some((c) => c.last && !recentMessages[c.with.id])) ? 'Loading gifts…' : 'Gifts you exchange with friends will appear here.' :
      section === 'Groups' ? 'No group chats yet.' : 'No conversations yet.'}</Empty>}
    {section === 'Chats' && alertsAvailable() && <div className="inbox-alerts">
      <button role="switch" aria-checked={alerts} onClick={toggleAlerts}>Background tab alerts <b>{alerts ? 'On' : 'Off'}</b></button>
      {alertNote && <small role="status">{alertNote}</small>}
    </div>}
  </section>;
}

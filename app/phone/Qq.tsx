'use client';
import { useEffect, useRef, useState } from 'react';
import { act, sceneKey, sceneName, send, useNet } from '../net';
import { rememberLines, useLocalConversations } from '../localConversations';
import { useGame } from '../store';
import { openPhone } from './navigation';
import { Avatar, Empty, Head, Offline, ago } from './ui';

export function CommunityRoom({ room, name, back }: { room: string; name: string; back: () => void }) {
  const list = useNet((s) => s.roomMsgs[room]), me = useNet((s) => s.me?.id), blocked = useNet((s) => s.blocked);
  const history = useLocalConversations()['channel:'+room]?.lines;
  useEffect(() => {
    if (list && me) rememberLines('channel:'+room,name,list.filter(m => !blocked.includes(m.uid)).map(m => ({
      id:m.id, at:m.t, text:m.text, author:m.name, uid:m.uid, mine:m.uid === me,
    })));
  }, [list,me,room,name,blocked]);
  const shown = (history || []).filter(m => !blocked.includes(m.uid || ''));
  const [text, setText] = useState(''); const end = useRef<HTMLDivElement>(null);
  useEffect(() => { send({ t: 'room.history', room }); }, [room]);
  /* 跟着最后一条消息滚到底。以前看的是条数，而列表有上限，满了以后条数不再变，新消息来了也不滚 */
  const lastKey = shown.at(-1)?.id;
  useEffect(() => { end.current?.scrollIntoView({ block: 'end' }); }, [lastKey]);
  const say = () => { const t = text.trim(); if (t && act({ t: 'room', room, text: t })) setText(''); };
  return (
    <div className="ph-app chat">
      <Head title={name} sub="Public channel · Be respectful" onBack={back} />
      <div className="msgs">
        {shown.map(m => <div key={m.id} className={'msg room' + (m.mine ? ' mine' : '')}>
          {!m.mine && <Avatar id={m.uid || ''} name={m.author || ''} size={30} />}
          <div><small>{m.author} · {ago(m.at)}</small><div className="bub">{m.text}</div></div>
          {!m.mine && m.uid && <button className="tiny" aria-label={'Message ' + m.author} onClick={() => openPhone('wx', { id: m.uid!, name: m.author || 'Neighbour', look: 0, no: '', bio: '', on: false, where: '' })}>Message</button>}
        </div>)}
        <div ref={end} />
      </div>
      <div className="inbar"><input value={text} maxLength={120} aria-label="Message" onChange={(e) => setText(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter' && !e.nativeEvent.isComposing && e.keyCode !== 229) say(); }} /><button className="go" disabled={!text.trim()} onClick={say}>Send</button></div>
    </div>
  );
}

/** How each public room reads on this phone, by room id. The server still sends its own names (server/index.mjs ROOMS); a room it adds later shows under the name it sends */
const ROOM_NAMES: Record<string, [string, string]> = {
  world: ['#toronto-general', 'Everyone in the city'], village: ['#parkdale-neighbours', 'Rooms for rent, lost cats, who has a ladder'],
  hqb: ['#buy-and-sell', 'Used furniture, phones, winter tires'], job: ['#jobs-and-gigs', 'Who is hiring, shift swaps, resume help'], night: ['#late-night', 'Night shift, night owls, 2 a.m. shawarma'],
};
/** Community (the `qq` app): public channels + people nearby + everyone online */
export default function Qq({ back }: { back: () => void }) {
  const status = useNet((s) => s.status), rooms = useNet((s) => s.rooms), who = useNet((s) => s.who), today = useNet((s) => s.today);
  const mode = useGame((s) => s.mode), district = useGame((s) => s.district);
  const [tab, setTab] = useState<'rooms' | 'near' | 'all'>('rooms'); const [room, setRoom] = useState<string | null>(null);
  const scene = sceneKey(mode, district);
  useEffect(() => { if (status !== 'on') return; if (tab === 'near') send({ t: 'who', scene }); if (tab === 'all') send({ t: 'who' }); }, [tab, scene, status]);
  if (room) return <CommunityRoom room={room} name={ROOM_NAMES[room]?.[0] || rooms[room] || 'Channel'} back={() => setRoom(null)} />;
  const icons: Record<string, string> = { world: '🌆', village: '🏘️', hqb: '🛋️', job: '💼', night: '🌙' };
  return (
    <div className="ph-app">
      <Head title="Community" sub={`${today} visited today`} onBack={back} />
      <div className="seg">{(['rooms', 'near', 'all'] as const).map((t) => <button key={t} className={tab === t ? 'on' : ''} onClick={() => setTab(t)}>{{ rooms: 'Channels', near: 'Nearby', all: 'Online' }[t]}</button>)}</div>
      <div className="ph-body">
        {status !== 'on' && <Offline />}
        {tab === 'rooms' && <div className="list">{Object.entries(rooms).map(([id, name]) => <div className="li tap" key={id} onClick={() => setRoom(id)}><span className="ava sq">{icons[id] || '💬'}</span><div><b>{ROOM_NAMES[id]?.[0] || name}</b><small>{ROOM_NAMES[id]?.[1] || 'Tap to join'}</small></div><span className="meta">›</span></div>)}</div>}
        {tab !== 'rooms' && (
          <div className="list">
            <small className="tip">{tab === 'near' ? `People in "${sceneName(scene)}", same as you` : 'Players online now'}</small>
            {who.map((p) => (
              <div className="li" key={p.id}><Avatar id={p.id} name={p.name} on /><div><b>{p.name}</b><small>{sceneName(p.where)}{p.bio && ` · ${p.bio}`}</small></div>
                <button onClick={() => openPhone('wx', p)}>Message</button>
              </div>
            ))}
            {status === 'on' && !who.length && <Empty>{tab === 'near' ? 'Explore the city to meet someone.' : 'Invite a friend to play.'}</Empty>}
          </div>
        )}
      </div>
    </div>
  );
}

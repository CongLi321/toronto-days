'use client';
import { useEffect, useState } from 'react';
import { send, useNet } from '../net';
import { joinVroom, leaveVroom, muteCall } from '../voice';
import { Avatar, Empty, Head, Offline } from './ui';

/** 语音房：几个固定主题的多人语音聊天室（最多 8 人，点对点连接） */
export default function Vroom({ back }: { back: () => void }) {
  const rooms = useNet((s) => s.vrooms), cur = useNet((s) => s.vroom), me = useNet((s) => s.me), status = useNet((s) => s.status);
  const [muted, setMuted] = useState(false);
  useEffect(() => { if (status !== 'on') return; send({ t: 'vroom.list' }); const h = setInterval(() => send({ t: 'vroom.list' }), 5000); return () => clearInterval(h); }, [status]);
  useEffect(() => { if (!cur.id) setMuted(false); }, [cur.id]);
  if (status !== 'on') return <div className="ph-app"><Head title="Voice Rooms" onBack={back} /><Offline /></div>;
  const room = rooms.find((r) => r.id === cur.id);
  if (cur.id) return (
    <div className="ph-app">
      <Head title={room?.name || 'Voice Rooms'} sub={`${cur.members.length} on mic · Going back won't leave the room`} onBack={back} />
      <div className="ph-body">
        <div className="vr-seats">
          {cur.members.map((m) => <div key={m.id} className="vr-seat"><Avatar id={m.id} name={m.name} size={52} on /><b>{m.name}{m.id === me?.id ? ' (me)' : ''}</b></div>)}
        </div>
        <p className="tip" style={{ textAlign: 'center' }}>{room?.sub}</p>
        <div className="list">
          <button className="primary" style={{ width: '100%' }} onClick={() => { muteCall(!muted); setMuted(!muted); }}>{muted ? '🔇 Muted. Tap to unmute' : '🎙️ Mic is on. Tap to mute'}</button>
          <button style={{ width: '100%', marginTop: 8 }} onClick={leaveVroom}>Leave room</button>
          <p className="tip">Chat respectfully. If someone harasses you, block or report them from their profile card. Once blocked, you can't hear each other.</p>
        </div>
      </div>
    </div>
  );
  return (
    <div className="ph-app">
      <Head title="Voice Rooms" sub="Join a room and start talking. Up to 8 people" onBack={back} />
      <div className="ph-body"><div className="list">
        {rooms.map((r) => (
          <div className="li" key={r.id}><span className="ava sq">{r.icon}</span><div><b>{r.name}</b><small>{r.sub}</small></div>
            <button disabled={r.n >= r.cap} onClick={() => joinVroom(r.id)}>{r.n >= r.cap ? 'Full' : `Join ${r.n}/${r.cap}`}</button></div>
        ))}
        {!rooms.length && <Empty>Loading rooms…</Empty>}
        <p className="tip">Joining a room needs microphone permission. Voice connects directly between players, and the server doesn't record it.</p>
      </div></div>
    </div>
  );
}

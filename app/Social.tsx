'use client';
import { useEffect, useState } from 'react';
import { act, useNet } from './net';
import { acceptCall, endCall, muteCall, setStreetMic, leaveVroom } from './voice';
import { useGame } from './store';

/** 语音电话的浮条：来电 / 呼叫中 / 通话中 */
/** 在语音房里时，屏幕上常驻的小条 */
function VroomBar() {
  const cur = useNet((s) => s.vroom), rooms = useNet((s) => s.vrooms); const [muted, setMuted] = useState(false);
  useEffect(() => { if (!cur.id) setMuted(false); }, [cur.id]);
  const inPhone = useGame((s) => s.panel === 'phone');
  // 手机开着的时候房间界面里已经有按钮了，不再挡住手机顶部
  if (!cur.id || inPhone) return null;
  return (
    <div className="callbar">
      <div><b>🎙️ {rooms.find((r) => r.id === cur.id)?.name || 'Voice Rooms'}</b><small>{cur.members.length}  on mic</small></div>
      <button className={'mute' + (muted ? ' on' : '')} title="Mute" onClick={() => { muteCall(!muted); setMuted(!muted); }}>{muted ? '🔇' : '🎙️'}</button>
      <button className="no" title="Leave room" onClick={leaveVroom}>✕</button>
    </div>
  );
}

export function CallBar() {
  const call = useNet((s) => s.call); const [muted, setMuted] = useState(false); const [, tick] = useState(0);
  useEffect(() => { if (call.state !== 'active') { setMuted(false); return; } const h = setInterval(() => tick((n) => n + 1), 1000); return () => clearInterval(h); }, [call.state]);
  if (call.state === 'idle' || !call.peer) return <VroomBar />;
  const secs = Math.floor((Date.now() - call.since) / 1000);
  return (
    <div className="callbar">
      <div><b>{call.peer.name}</b><small>{call.state === 'incoming' ? 'Incoming voice call…' : call.state === 'ringing' ? 'Calling…' : `In call ${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, '0')}`}</small></div>
      {call.state === 'incoming' && <button className="yes" title="Answer" onClick={acceptCall}>📞</button>}
      {call.state === 'active' && <button className={'mute' + (muted ? ' on' : '')} title="Mute" onClick={() => { muteCall(!muted); setMuted(!muted); }}>{muted ? '🔇' : '🎙️'}</button>}
      <button className="no" title="Hang up" onClick={() => endCall()}>✕</button>
    </div>
  );
}

/** 街头语音（走近开麦的人能互相听到）先不开放：主人 2026-11-27 定的，街上先只留喊话。代码都留着，要开的时候把它改成 true */
const STREET_MIC = false;
/** 街头：喊话输入框 + 这条街有几个人（街头语音的开关见 STREET_MIC） */
export function StreetTalk() {
  const micOn = useNet((s) => s.micOn);
  const [text, setText] = useState('');
  const say = () => { const t = text.trim(); if (t && act({ t: 'say', text: t })) setText(''); };
  return (
    <div className="talk">
      <input value={text} maxLength={80} placeholder="Shout something (everyone on this street sees it)" onChange={(e) => setText(e.target.value)} onKeyDown={(e) => { e.stopPropagation(); if (e.key === 'Enter' && !e.nativeEvent.isComposing && e.keyCode !== 229) say(); }} />
      <button onClick={say}>Shout</button>
      {STREET_MIC && <button className={micOn ? 'on' : ''} title="Street voice: people with mics on can hear each other up close" onClick={() => setStreetMic(!micOn)}>{micOn ? '🎙️ Mic on' : '🎙️ Mic'}</button>}
    </div>
  );
}

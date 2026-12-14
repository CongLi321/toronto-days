'use client';
import { hooks, net, peers, send, setNet, type Pub } from './net';
import { toast } from './store';
import { sfx } from './sfx';

// 语音三件事：
// 1) 语音条：按住录音，作为一条私聊消息发出去（走服务器存储转发）
// 2) 语音电话：好友之间一对一，WebRTC 点对点，服务器只转发信令
// 3) 街头语音：在同一条街上开麦，走近了能听到，离得越远声音越小
// 注意：没有 TURN 中继服务器，两边都在严格 NAT 后面时可能连不通；上线时要配一台。

const ICE: RTCIceServer[] = (process.env.NEXT_PUBLIC_STUN || 'stun:stun.miwifi.com:3478,stun:stun.l.google.com:19302').split(',').map((u) => ({ urls: u.trim() }));
type Kind = 'call' | 'near' | 'room';
type Link = { pc: RTCPeerConnection; audio: HTMLAudioElement; kind: Kind; pending: RTCIceCandidateInit[] };
const links = new Map<string, Link>();
let mic: MediaStream | null = null;
/** 自己在街上的位置（街头语音算距离用） */
export const myPos = { x: 0, z: 0 };

async function getMic(): Promise<MediaStream | null> {
  if (mic) return mic;
  if (!navigator.mediaDevices?.getUserMedia) { toast('This browser doesn\'t support the microphone'); return null; }
  try { mic = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } }); return mic; }
  catch { toast('No microphone permission. Please allow it in your browser'); return null; }
}
function releaseMic() {
  // 通话中、街头开麦中、录音中都要留着麦克风
  if (links.size || net().micOn || recorder || net().call.state !== 'idle' || net().vroom.id || joining) return;
  mic?.getTracks().forEach((t) => t.stop()); mic = null;
}
function drop(id: string) {
  const l = links.get(id); if (!l) return;
  links.delete(id); try { l.pc.close(); } catch { /* 已关闭 */ } l.audio.srcObject = null;
  releaseMic();
}
function link(id: string, kind: Kind, initiator: boolean): Link {
  const old = links.get(id); if (old) return old;
  const pc = new RTCPeerConnection({ iceServers: ICE }); const audio = new Audio(); audio.autoplay = true;
  const l: Link = { pc, audio, kind, pending: [] }; links.set(id, l);
  pc.onicecandidate = (e) => { if (e.candidate) send({ t: 'rtc', to: id, data: { k: 'ice', c: e.candidate.toJSON(), kind } }); };
  pc.ontrack = (e) => { audio.srcObject = e.streams[0]; audio.play().catch(() => { /* 等用户点一下页面后自动恢复 */ }); };
  pc.onconnectionstatechange = () => {
    if (pc.connectionState === 'failed') { if (kind === 'call') { toast('Voice couldn\'t connect (your network may be blocking it)'); endCall(false); } else drop(id); }
    else if (pc.connectionState === 'closed') drop(id);
  };
  if (mic) for (const t of mic.getTracks()) pc.addTrack(t, mic);
  if (initiator) pc.createOffer().then((o) => pc.setLocalDescription(o)).then(() => send({ t: 'rtc', to: id, data: { k: 'offer', sdp: pc.localDescription, kind } })).catch(() => drop(id));
  return l;
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const lastOffer = new Map<string, number>();
let ringTimer: ReturnType<typeof setTimeout> | null = null;
hooks.rtc = async (from: string, _name: string, data: any) => {
  if (!data || typeof data !== 'object') return;
  const s = net();
  if (data.k === 'offer') {
    const kind: Kind = data.kind === 'call' ? 'call' : data.kind === 'room' ? 'room' : 'near';
    // 只接受自己同意过的连接：正在通话的对方、同一个语音房里的人，或者自己开着街头语音且对方就在这条街上
    const ok = kind === 'call' ? s.call.state === 'active' && s.call.peer?.id === from
      : kind === 'room' ? !!s.vroom.id && s.vroom.members.some((x) => x.id === from) && !s.blocked.includes(from)
      : s.micOn && !!peers.get(from)?.v && Math.hypot(peers.get(from)!.x - myPos.x, peers.get(from)!.z - myPos.z) < FAR; /* 街头语音：对方也开着麦、而且真的在附近 */
    /* 同一个人两秒内反复发邀请：不理（每个邀请都要新建一条连接） */
    const nowT = Date.now(); if (nowT - (lastOffer.get(from) || 0) < 2000) return; lastOffer.set(from, nowT); if (lastOffer.size > 500) lastOffer.clear();
    if (!ok || !(await getMic())) return;
    // 同一个人重新发来邀请：只关掉旧连接，不动麦克风
    const old = links.get(from); if (old) { links.delete(from); try { old.pc.close(); } catch { /* 已关闭 */ } old.audio.srcObject = null; }
    const l = link(from, kind, false);
    try {
      await l.pc.setRemoteDescription(data.sdp); for (const c of l.pending.splice(0)) await l.pc.addIceCandidate(c).catch(() => {});
      const a = await l.pc.createAnswer(); await l.pc.setLocalDescription(a);
      send({ t: 'rtc', to: from, data: { k: 'answer', sdp: l.pc.localDescription, kind } });
    } catch { drop(from); /* 对方发来的邀请是坏的：把这条连接收掉，不然麦克风会一直开着 */ }
  } else if (data.k === 'answer') {
    const l = links.get(from); if (!l) return;
    await l.pc.setRemoteDescription(data.sdp).catch(() => {}); for (const c of l.pending.splice(0)) await l.pc.addIceCandidate(c).catch(() => {});
  } else if (data.k === 'ice') {
    const l = links.get(from); if (!l) return;
    if (l.pc.remoteDescription) await l.pc.addIceCandidate(data.c).catch(() => {}); else if (l.pending.length < 50) l.pending.push(data.c);
  } else if (data.k === 'bye') drop(from);
};

// 掉线了：所有语音连接都失效（信令走不通了），通话、街头开麦、语音房一起收掉
hooks.down = () => {
  for (const id of [...links.keys()]) drop(id);
  if (net().call.state !== 'idle') { setNet({ call: { state: 'idle', peer: null, since: 0 } }); toast('Connection lost. The call has ended'); }
  if (net().micOn) setNet({ micOn: false });
  releaseMic();
};

// ── 语音电话 ──
export async function startCall(peer: Pub) {
  if (net().call.state !== 'idle') return toast('Already on a call');
  if (!peer.on) return toast('They\'re offline');
  if (!(await getMic())) return;
  setNet({ call: { state: 'ringing', peer, since: Date.now() } });
  if (!send({ t: 'call', to: peer.id, op: 'ring' })) { setNet({ call: { state: 'idle', peer: null, since: 0 } }); toast('Not connected to the server'); }
}
export async function acceptCall() {
  const c = net().call; if (c.state !== 'incoming' || !c.peer) return;
  if (!(await getMic())) { send({ t: 'call', to: c.peer.id, op: 'decline' }); setNet({ call: { state: 'idle', peer: null, since: 0 } }); return; }
  setNet({ call: { state: 'active', peer: c.peer, since: Date.now() } });
  send({ t: 'call', to: c.peer.id, op: 'accept' });
}
export function endCall(tell = true) {
  const c = net().call; if (!c.peer) return;
  if (tell) send({ t: 'call', to: c.peer.id, op: c.state === 'incoming' ? 'decline' : 'end' });
  send({ t: 'rtc', to: c.peer.id, data: { k: 'bye' } });
  setNet({ call: { state: 'idle', peer: null, since: 0 } }); drop(c.peer.id); releaseMic();
}
hooks.call = (op: string, from: Pub) => {
  const c = net().call;
  if (op === 'ring') {
    if (c.state !== 'idle') { send({ t: 'call', to: from.id, op: 'busy' }); return; }
    setNet({ call: { state: 'incoming', peer: from, since: Date.now() } }); sfx('ring');
    /* 半分钟没接就当没接到：不然会一直占着线，别人打进来全是“忙线” */
    if (ringTimer) clearTimeout(ringTimer);
    ringTimer = setTimeout(() => { const now = net().call; if (now.state === 'incoming' && now.peer?.id === from.id) { send({ t: 'call', to: from.id, op: 'decline' }); setNet({ call: { state: 'idle', peer: null, since: 0 } }); toast(`Missed voice call from ${from.name}`); } }, 30000);
  } else if (c.peer?.id !== from.id) return;
  else if (op === 'accept' && c.state === 'ringing') { setNet({ call: { state: 'active', peer: c.peer, since: Date.now() } }); link(from.id, 'call', true); }
  else if (op === 'decline' || op === 'busy' || op === 'end') {
    toast(op === 'busy' ? 'They\'re on another call' : op === 'decline' ? 'No answer' : 'Call ended');
    setNet({ call: { state: 'idle', peer: null, since: 0 } }); drop(from.id); releaseMic();
  }
};
export function muteCall(muted: boolean) { mic?.getAudioTracks().forEach((t) => { t.enabled = !muted; }); }

// ── 语音房 ──
let joining = false;
export async function joinVroom(id: string) {
  if (net().call.state !== 'idle') return toast('You\'re on a call. Hang up first');
  joining = true;
  try { if (!(await getMic())) return; muteCall(false); if (!send({ t: 'vroom.join', id })) toast('Not connected to the server'); }
  finally { setTimeout(() => { joining = false; releaseMic(); }, 3000); }
}
export function leaveVroom() {
  send({ t: 'vroom.leave' });
  for (const [id, l] of links) if (l.kind === 'room') { send({ t: 'rtc', to: id, data: { k: 'bye' } }); drop(id); }
  setNet({ vroom: { id: '', members: [] } }); releaseMic();
}
hooks.vroom = () => {
  const s = net(); const ids = new Set(s.vroom.members.map((m) => m.id));
  for (const [id, l] of links) if (l.kind === 'room' && !ids.has(id)) drop(id);
  if (!s.vroom.id || !s.me) { releaseMic(); return; }
  // 两个人之间只由 id 小的一方发起，避免双方同时呼叫
  for (const m of s.vroom.members) if (m.id !== s.me.id && !links.has(m.id) && !s.blocked.includes(m.id) && s.me.id < m.id) link(m.id, 'room', true);
};

// ── 街头语音 ──
const NEAR = 28, FAR = 34;
export async function setStreetMic(on: boolean) {
  if (on && !(await getMic())) return;
  setNet({ micOn: on });
  if (!on) { for (const [id, l] of links) if (l.kind === 'near') { send({ t: 'rtc', to: id, data: { k: 'bye' } }); drop(id); } releaseMic(); }
  else toast('Street voice is on: walk up to anyone with their mic on and you\'ll hear each other');
}
hooks.peers = () => {
  const s = net(); if (!s.micOn || !s.me) { return; }
  for (const p of peers.values()) {
    const d = Math.hypot(p.x - myPos.x, p.z - myPos.z); const l = links.get(p.id);
    if (!l) { if (p.v && d < NEAR && s.me.id < p.id) link(p.id, 'near', true); }
    else if (l.kind === 'near') { if (!p.v || d > FAR) { send({ t: 'rtc', to: p.id, data: { k: 'bye' } }); drop(p.id); } else l.audio.volume = Math.max(0.05, Math.min(1, 1 - d / FAR)); }
  }
  for (const [id, l] of links) if (l.kind === 'near' && !peers.has(id)) drop(id);
};

// ── 语音条 ──
let recorder: MediaRecorder | null = null, chunks: Blob[] = [], recStart = 0;
export async function recordStart(): Promise<boolean> {
  if (recorder) return false;
  const m = await getMic(); if (!m) return false;
  if (typeof MediaRecorder === 'undefined') { toast('This browser doesn\'t support recording'); return false; }
  const mime = ['audio/webm;codecs=opus', 'audio/mp4', 'audio/ogg;codecs=opus'].find((t) => MediaRecorder.isTypeSupported(t));
  recorder = new MediaRecorder(m, { mimeType: mime, audioBitsPerSecond: 16000 }); chunks = []; recStart = Date.now();
  recorder.ondataavailable = (e) => { if (e.data.size) chunks.push(e.data); };
  recorder.start(); return true;
}
/** 结束录音；cancel=true 时丢弃。返回 data URL 和秒数 */
export function recordStop(cancel = false): Promise<{ data: string; secs: number } | null> {
  return new Promise((resolve) => {
    const r = recorder; if (!r) return resolve(null);
    const secs = Math.round((Date.now() - recStart) / 1000);
    r.onstop = () => {
      recorder = null; releaseMic();
      if (cancel || secs < 1) return resolve(null);
      const fr = new FileReader(); fr.onload = () => resolve({ data: String(fr.result), secs: Math.min(20, secs) }); fr.onerror = () => resolve(null);
      fr.readAsDataURL(new Blob(chunks, { type: r.mimeType }));
    };
    r.stop();
  });
}
export const recording = () => !!recorder;
export const recordSecs = () => (recorder ? (Date.now() - recStart) / 1000 : 0);
let playing: HTMLAudioElement | null = null;
export function playVoice(data: string) { if (typeof data !== 'string' || !data.startsWith('data:audio/')) return toast('Playback failed'); try { playing?.pause(); playing = new Audio(data); playing.play().catch(() => toast('Playback failed')); } catch { toast('Playback failed'); } }

// 开发时的调试入口：查看连接状态、用代码发起/接听通话（正式构建不暴露）
if (typeof window !== 'undefined' && process.env.NODE_ENV !== 'production') {
  (window as unknown as Record<string, unknown>).__voice = {
    call: (id: string) => { const f = net().friends.find((x) => x.id === id); if (f) return startCall(f); },
    accept: acceptCall, end: () => endCall(), mic: setStreetMic, join: joinVroom, leave: leaveVroom, room: () => net().vroom, rec: recordStart, stop: recordStop, state: () => net().call.state,
    friends: () => net().friends.map((f) => ({ id: f.id, name: f.name, on: f.on })), me: () => net().me?.name,
    stats: async () => Promise.all([...links].map(async ([id, l]) => {
      let inBytes = 0, outBytes = 0; (await l.pc.getStats()).forEach((r) => { if (r.type === 'inbound-rtp') inBytes += r.bytesReceived || 0; if (r.type === 'outbound-rtp') outBytes += r.bytesSent || 0; });
      return { id, kind: l.kind, conn: l.pc.connectionState, ice: l.pc.iceConnectionState, inBytes, outBytes, sending: l.pc.getSenders().filter((x) => x.track).length };
    })),
  };
}

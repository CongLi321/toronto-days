// 测试用机器人玩家：加你好友、陪你聊天、发红包、在老街区街上走来走去并喊话。
// 用法：node server/bot.mjs <你的枫信号> [运行秒数，默认 180]
// 仅用于本机开发测试，不要在正式服上跑。
import WebSocket from 'ws';
import { randomBytes } from 'node:crypto';

const target = process.argv[2]; const secs = +(process.argv[3] || 180);
if (!target) { console.log('Usage: node server/bot.mjs <your MapleChat ID> [seconds]'); process.exit(1); }
const ws = new WebSocket(process.env.WS_URL || 'ws://localhost:3001');
const send = (m) => ws.readyState === 1 && ws.send(JSON.stringify(m));
let me = null, friend = null, greeted = false, t0 = Date.now(), groups = [];
const lines = ['Anybody up for shawarma?', 'Pacific Mall is packed with buyers today', 'Done for the day! Gotta make that money', 'Freezing rain again, and my laundry won\'t dry', 'Stouffville line is too packed to get on, again'];

ws.on('open', () => send({ t: 'hello', secret: randomBytes(16).toString('hex'), name: 'Tester Dave' }));
ws.on('message', (d) => {
  const m = JSON.parse(d.toString());
  if (m.t === 'welcome') { me = m.me; console.log('Bot online, MapleChat ID', me.no); send({ t: 'friend.find', q: target }); }
  if (m.t === 'friend.found') { const p = m.list[0]; if (!p) { console.log('That MapleChat ID wasn\'t found'); process.exit(1); } friend = p; send({ t: 'friend.add', id: p.id, hi: 'Hey, we\'re from the same hometown. Add me and let\'s hustle together' }); console.log('Friend request sent to', p.name, '- waiting for them to accept…'); }
  if (m.t === 'social') groups = m.groups || [];
  if (m.t === 'group.msg' && m.msg.uid && m.msg.uid !== me?.id) setTimeout(() => send({ t: 'group.send', id: m.gid, text: 'Got it, no problem!' }), 800);
  if (m.t === 'social' && friend && m.friends.some((f) => f.id === friend.id) && !greeted) {
    greeted = true; console.log('Now friends. Starting to chat');
    send({ t: 'dm', to: friend.id, text: 'Buddy, have you eaten yet?' });
    setTimeout(() => send({ t: 'dm', to: friend.id, kind: 'sticker', text: 'Hustle!' }), 1200);
    setTimeout(() => send({ t: 'dm', to: friend.id, kind: 'redpacket', amount: 66, text: 'Shawarma is on me' }), 2400);
    setTimeout(() => send({ t: 'feed.post', app: 'moments', text: 'Had a plate of fried noodles at the mouth of a Parkdale alley today. Extra meat and an egg for $10, and full of wok hei.' }), 3000);
    send({ t: 'room.put', furn: [{ t: 'bed', x: -3.5, z: -3, r: 0 }, { t: 'sofa', x: 1, z: -3.6, r: 0 }, { t: 'tv', x: 1, z: 1.5, r: 2 }, { t: 'plant', x: 4.5, z: -3.5, r: 0 }, { t: 'rug', x: 1, z: -1, r: 1 }, { t: 'fridge', x: -5, z: 2, r: 1 }], home: 'shangsha' });
    send({ t: 'rank.put', worth: 23456, day: 12, job: 'Pacific Mall PC Assembler' });
    setTimeout(() => send({ t: 'group.create', name: 'Parkdale Hustle Squad', members: [friend.id] }), 3600);
    setTimeout(() => { const g = groups[0]; if (g) send({ t: 'group.send', id: g.id, text: 'Hey everybody, I\'m setting up a stall at the market this Saturday. Anyone want in?' }); }, 5200);
  }
  if (m.t === 'dm' && friend && m.msg.from === friend.id) {
    console.log('Received:', m.msg.kind, m.msg.text || m.msg.amount || '');
    if (m.msg.kind === 'redpacket') send({ t: 'dm.claim', with: friend.id, id: m.msg.id });
    else if (m.msg.kind === 'text') setTimeout(() => send({ t: 'dm', to: friend.id, text: `Got it: "${m.msg.text}". No problem!` }), 900);
  }
  if (m.t === 'dm.claimed') send({ t: 'dm', to: friend.id, text: `Thanks for the $${m.amount} red envelope, boss!` });
  if (m.t === 'call' && m.op === 'ring') { console.log('Incoming voice call; declining in 2 seconds (the bot has no microphone)'); setTimeout(() => send({ t: 'call', to: m.from.id, op: 'decline' }), 2000); }
  if (m.t === 'err') console.log('Server says:', m.msg);
});
// 在老街区主街上来回走，偶尔喊一句
setInterval(() => {
  const t = (Date.now() - t0) / 1000; const x = -44 + Math.sin(t / 6) * 10, z = Math.cos(t / 4) * 2.2;
  send({ t: 'state', scene: 'street:village', x, z, ry: Math.cos(t / 6) > 0 ? Math.PI / 2 : -Math.PI / 2, mv: true, voice: false });
}, 120);
setInterval(() => send({ t: 'say', text: lines[Math.floor(Math.random() * lines.length)] }), 7000);
setTimeout(() => { console.log('Bot offline'); ws.close(); process.exit(0); }, secs * 1000);

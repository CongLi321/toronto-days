// 命令行管理工具：连到正在运行的实时服务器，看举报、封号、禁言、删动态。
// 网页版的管理后台（/admin）功能更全，走的是同一条通道；这个工具留着给只有终端的时候用。
// 口令至少 16 位；站长的口令（ADMIN_TOKEN）和管理员的口令（MOD_TOKENS 里的）都能用。
//
// 先在启动服务器时设一个口令：  ADMIN_TOKEN=一串够长的随机字符 node server/index.mjs
// 然后（同一个口令）：            ADMIN_TOKEN=… node server/admin.mjs <命令>
//
//   stats                     总体数字：玩家数、在线、动态数、举报数、封号和禁言的人数
//   reports [条数]            最近的举报（默认 30 条）
//   user <id 或枫信号>        某个玩家的资料、最近的动态、被举报次数
//   ban <id 或枫信号>         封号（会立刻踢下线，之后登录不了）
//   unban <id 或枫信号>       解封
//   mute <id 或枫信号> [小时]  禁言（默认 2 小时；不能发言、发动态、打语音）
//   unmute <id 或枫信号>      解除禁言
//   delpost <动态 id>         删一条动态（连图片一起删）
//   delad                     把全城大屏上现在的广告撤下来
//
// 服务器地址默认 ws://localhost:3001，用环境变量 WS_URL 改。
// 服务器限制了网页来源（ALLOWED_ORIGINS）的话，把同一个变量也带上，或者用 ORIGIN=https://你的域名 指定。
import WebSocket from 'ws';

/** 打一行字。玩家写的东西（名字、举报原因、动态）里可能夹着控制字符，原样打到终端上能改颜色、挪光标、清屏，所以先换成空格 */
const out = (s) => process.stdout.write(String(s).replace(/[\p{Cc}\p{Cf}]/gu, ' ') + '\n');
const [op, a1, a2] = process.argv.slice(2);
const token = process.env.ADMIN_TOKEN || '';
const OPS = ['stats', 'reports', 'user', 'ban', 'unban', 'mute', 'unmute', 'delpost', 'delad'];
if (!op || !OPS.includes(op)) { out('Usage: ADMIN_TOKEN=token node server/admin.mjs <' + OPS.join(' | ') + '> [args]'); process.exit(op ? 1 : 0); }
if (!token) { console.error('ADMIN_TOKEN is not set (it must match the one used to start the server)'); process.exit(1); }

const msg = { t: 'admin', token, op };
if (op === 'reports') msg.n = +a1 || 30;
else if (op === 'delpost') msg.post = a1;
else if (op !== 'stats') { if (!a1) { console.error('Give the player\'s id or MapleChat ID'); process.exit(1); } msg.user = a1; if (op === 'mute') msg.hours = +a2 || 2; }

const when = (t) => (t ? new Date(t).toLocaleString('zh-CN', { hour12: false }) : '—');
// 服务器设了 ALLOWED_ORIGINS 的话，不报来源的连接会被拒绝：这里报上清单里的第一个（也可以用 ORIGIN 另外指定）
const origin = process.env.ORIGIN || (process.env.ALLOWED_ORIGINS || '').split(',')[0].trim();
const ws = new WebSocket(process.env.WS_URL || 'ws://localhost:3001', origin ? { origin } : undefined);
const timer = setTimeout(() => { console.error('No response from the server: wrong token, or the server has no admin channel (ADMIN_TOKEN wasn\'t set at startup)'); process.exit(1); }, 5000);
ws.on('open', () => ws.send(JSON.stringify(msg)));
ws.on('error', (e) => { console.error('Can\'t connect to the server: ', e.message); process.exit(1); });
ws.on('close', () => { if (!done) { clearTimeout(timer); console.error('The server closed the connection (wrong token?)'); process.exit(1); } });
let done = false;
ws.on('message', (d) => {
  const r = JSON.parse(d.toString()); if (r.t !== 'admin') return;
  done = true; clearTimeout(timer);
  if (!r.ok) { console.error('Failed: ' + r.msg); ws.close(); process.exit(1); }
  if (op === 'stats') out(`Players ${r.users}, online ${r.online}, posts ${r.posts}, reports ${r.reports}, banned ${r.banned}, muted ${r.muted}`);
  else if (op === 'reports') {
    if (!r.list.length) out('No reports.');
    for (const x of r.list) out(`${when(x.t)}  ${x.by} reported ${x.targetName || '(no longer exists)'} [${x.target}]  Reason: ${x.reason}${x.ref ? '  Related content: ' + x.ref : ''}`);
  } else if (op === 'delpost') out('Deleted post ' + r.deleted);
  else if (op === 'delad') out(r.removed ? 'Ad removed: ' + r.removed : 'There\'s no ad on the big screen right now');
  else {
    const u = r.user;
    out(`${u.name}  id ${u.id}  MapleChat ID ${u.no}  ${u.online ? 'Online' : 'Offline'}  friends ${u.friends}  joined ${when(u.created)}`);
    out(`Status: ${u.banned ? 'Banned' : 'normal'}${u.mutedUntil ? ', muted until ' + when(u.mutedUntil) : ''}, auto-muted ${u.strikes} times in the past week`);
    if (op === 'user') { out(`Reported ${r.reportsAgainst} times. Recent posts:`); for (const p of r.posts) out(`  [${p.id}] ${p.app === 'red' ? 'Little Orange Book' : 'Feed'}:${p.text}${p.img ? ' (with image)' : ''}`); if (!r.posts.length) out('  (none)'); }
  }
  ws.close(); process.exit(0);
});

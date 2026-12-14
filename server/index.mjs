// 多漂逆袭记 · 实时服务器
// 负责：在线人数、同场景玩家位置同步、附近喊话、聊天室、好友、私聊（文字/表情/语音条/红包）、
//       朋友圈和小橙书动态、语音通话的 WebRTC 信令转发、举报。
// 运行：node server/index.mjs   （默认端口 3001，可用环境变量 PORT 改）
// 存储：server/data/db.json（单文件，够小规模用；人多了要换数据库）

import { reviewChat } from './chat-review.mjs';
import { makePollTransport } from './poll-transport.mjs';
import { MOMENT_GROUPS } from './moment-groups.mjs';
import { canVisitHome, directoryView, setHomeStar, HOME_VISIT_ITEMS } from './home-directory.mjs';
import * as xiangqi from './xiangqi.mjs';
import * as reversi from './reversi.mjs';
import { WebSocketServer } from 'ws';
import { createServer } from 'node:http';
import { writeFile, readFile, readFileSync, writeFileSync, existsSync, mkdirSync, renameSync, createReadStream, unlinkSync } from 'node:fs';
import { randomBytes, createHash } from 'node:crypto';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { SEED_POSTS } from './seed.mjs';
import { checkText, setExtraWords, tidy } from './moderation.mjs';
import { createAdmin } from './adminops.mjs';
import { createActivity } from './activity.mjs';
import { createPromos } from './promos.mjs';
import { awardFounder, occupiedSpots, partyPhase } from './firstParty.mjs';
import { AT_RE } from './where.mjs';
import { backMsg, BRAG_TAG, hideOf, mayShow, noteAway, peerTags, putShow, roomExtra } from './showoff.mjs';
import { lotMark, lotView, nextLot, takeLot } from './originLot.mjs';
import { normLook } from './looks.mjs';
import { checkName } from './names.mjs';
import { PITCH_MAX, rollGov, runFor, viewGov, voteFor, withdraw as withdrawGov } from './gov.mjs';
import { creditedSave } from './accountCredit.mjs';
import { citySocial } from './citySocial.mjs';
import { shareStats } from './sharelog.mjs';
import { createMiniRooms } from './minirooms.mjs';
import { createMailer } from './mailer.mjs';
import { createAccounts } from './accounts.mjs';
import { createClerkAccounts, createClerkVerifier } from './clerk.mjs';
import { createRoommates, roommateHttp } from './roommates.mjs';
import { markUse, peersMsg, readRoomPose } from './inroom.mjs';
import { gameDestination } from './sharedCards.mjs';
import { meetups } from './meetups.mjs';
import { cityDay } from './cityClock.mjs';

const PORT = +(process.env.PORT || 3001);
const DIR = process.env.DATA_DIR || join(dirname(fileURLToPath(import.meta.url)), 'data');
const FILE = join(DIR, 'db.json');
const now = () => Date.now();
const sha = (s) => createHash('sha256').update(String(s)).digest('hex');
const rid = (n = 6) => randomBytes(n).toString('base64url');

// ── 存储 ──
let db = { users: {}, dms: {}, posts: [], rooms: {}, groups: {}, reports: [], seq: 1 };
if (existsSync(FILE)) {
  try { db = { ...db, ...JSON.parse(readFileSync(FILE, 'utf8')) }; }
  catch (e) {
    // 读不出来就先把坏文件改名留着（以前是直接用空库，下一次保存就把原文件盖掉了，没有回头路）
    const keep = FILE + '.corrupt-' + Date.now(); try { renameSync(FILE, keep); } catch { /* 改不了名也继续 */ }
    console.error('Failed to read db.json; the original file was saved as ' + keep + ', starting with an empty database this time: ', e.message);
  }
}
// 这几张表都是“用玩家发来的 id 当键去查”的。普通对象上查 "__proto__"、"constructor" 会查到原型上的东西，
// 往上面写还会污染所有对象。改成没有原型的对象，这类键就和别的键一样，查不到就是 undefined。
for (const k of ['users', 'dms', 'groups', 'rooms', 'close']) db[k] = Object.assign(Object.create(null), db[k] || {});
if (!db.posts.length) db.posts = SEED_POSTS.map((p, i) => ({ id: 'seed' + i, uid: p.uid, name: p.name, app: p.app, text: p.text, tag: p.tag || '', t: now() - (SEED_POSTS.length - i) * 3600e3, likes: [], comments: [], official: true }));
// 以后新加的官方帖：老数据库启动时补上它没见过的那几条（记着已经放过多少条，所以管理员删掉的不会又冒出来）
if (typeof db.seedCount !== 'number') db.seedCount = Math.min(SEED_POSTS.length, db.posts.filter((p) => p.official).length ? 26 : SEED_POSTS.length); /* 26 是加这段逻辑之前的条数 */
if (db.seedCount < SEED_POSTS.length) {
  const fresh = SEED_POSTS.slice(db.seedCount).map((p, k) => ({ id: 'seed' + (db.seedCount + k), uid: p.uid, name: p.name, app: p.app, text: p.text, tag: p.tag || '', t: now() - (k + 1) * 1800e3, likes: [], comments: [], official: true }));
  db.posts.push(...fresh); db.posts.sort((x, y) => x.t - y.t); db.seedCount = SEED_POSTS.length;
  console.log(`Added ${fresh.length} new official posts`);
}
/* Official accounts that were renamed in seed.mjs (the Pacific Mall booth boss): posts already in an old database take the new name too. Only the name; text, likes and comments stay */
for (const p of db.posts) { const m = p.official && typeof p.id === 'string' ? /^seed(\d+)$/.exec(p.id) : null, s = m ? SEED_POSTS[+m[1]] : null; if (s && s.uid === p.uid && p.name !== s.name) p.name = s.name; }
// 云存档的目录和文件名（玩家编号只会是字母数字、下划线、短横线；不是的话不碰磁盘）
const SAVES = join(DIR, 'saves');
const saveSeq = new Map();
// 文件名用编号的十六进制写法：编号是区分大小写的，而 Windows、macOS 的文件名不区分，直接拿编号当文件名会让两个人撞到同一个文件上
const saveFile = (id) => (/^[A-Za-z0-9_-]{1,40}$/.test(String(id)) ? join(SAVES, Buffer.from(String(id)).toString('hex') + '.json') : '');
// 老数据搬家：以前存档内容直接放在玩家记录里，启动时搬到各自的文件里
{
  let moved = 0;
  for (const u of Object.values(db.users)) {
    if (!u.save || typeof u.save.data !== 'string') continue; const file = saveFile(u.id); if (!file) continue;
    try { mkdirSync(SAVES, { recursive: true }); writeFileSync(file, u.save.data); u.save = { mins: u.save.mins || 0, t: u.save.t || now() }; moved++; } catch (e) { console.error('Failed to move save', u.id, e.message); }
  }
  if (moved) { console.log(`Moved ${moved} cloud saves from the main data file to the saves/ directory`); try { writeFileSync(FILE + '.tmp', JSON.stringify(db)); renameSync(FILE + '.tmp', FILE); } catch (e) { console.error('Failed to save after the move', e.message); } }
}
const grantsFile = join(DIR, 'cash-grants.json');
const grants = existsSync(grantsFile) ? JSON.parse(readFileSync(grantsFile, 'utf8')) : {};
const testFundsFor = user => Number.isSafeInteger(grants[user.id]) ? Math.max(0, grants[user.id] - (user.retiredTestFunds || 0)) : 0;
// Apply private grants to offline saves before accepting writes. Rebase uploads from older tabs as well.
for (const id of Object.keys(grants)) {
  const user = db.users[id], file = saveFile(id);
  if (!user?.save || !file || !existsSync(file)) continue;
  const current = readFileSync(file, 'utf8'), updated = creditedSave(current, testFundsFor(user));
  if (updated !== current) {
    writeFileSync(file + '.credit.tmp', updated, { mode: 0o600 });
    renameSync(file + '.credit.tmp', file);
  }
}
let dirty = false;
const save = () => { dirty = true; };
let writing = false;
setInterval(() => {
  if (!dirty || writing) return; dirty = false; writing = true;
  // 写盘不堵住别的事；写失败了把“有改动”的记号放回去，下一轮再试
  let text; try { mkdirSync(DIR, { recursive: true }); text = JSON.stringify(db); } catch (e) { writing = false; dirty = true; return console.error('Save failed', e.message); }
  writeFile(FILE + '.tmp', text, (e) => {
    if (!e) { try { renameSync(FILE + '.tmp', FILE); } catch (x) { e = x; } }
    writing = false; if (e) { dirty = true; console.error('Save failed', e.message); }
  });
}, 3000);
/** 进程要退出了：把还没写的改动当场写完 */
function flushNow() { if (!dirty && !writing) return; /* 正在异步写的那一份可能还没落盘，退出前同步再写一遍 */ try { mkdirSync(DIR, { recursive: true }); writeFileSync(FILE + '.final.tmp', JSON.stringify(db)); renameSync(FILE + '.final.tmp', FILE); dirty = false; } catch (e) { console.error('Failed to save before exit', e.message); } }
for (const sig of ['SIGINT', 'SIGTERM']) process.on(sig, () => { activity.checkpoint(); flushNow(); process.exit(0); });

// ── 连接 ──
const socks = new Map(); // uid -> Set<ws>
const activity = createActivity({db,socks,now,save});
activity.sweep();
setInterval(activity.sweep, 3600e3).unref();
setInterval(activity.checkpoint, 30000).unref();
const activeToday = new Map(); // uid -> day
const dayKey = () => new Date().toISOString().slice(0, 10);
/** The date in Toronto (server/cityClock.mjs), like 2026-11-27: the daily counters (stats, ad cooldowns, share log) roll over at Toronto midnight */
const torontoDay = () => cityDay(now());
/** 给今天的某项统计加数（新注册、活跃、发帖、举报），只留最近 90 天 */
function stat(k, n = 1) {
  const d = torontoDay(); db.daily ??= {}; const x = (db.daily[d] ??= { new: 0, active: 0, posts: 0, reports: 0, peak: 0 }); x[k] = (x[k] || 0) + n;
  const keys = Object.keys(db.daily); if (keys.length > 90) for (const old of keys.sort().slice(0, keys.length - 90)) delete db.daily[old];
  save();
}
const send = (ws, m) => { if (ws.readyState === 1) ws.send(JSON.stringify(m)); };
const sendTo = (uid, m) => { const s = socks.get(uid); if (s) for (const ws of s) send(ws, m); };
const online = (uid) => socks.has(uid);
const pairKey = (a, b) => (a < b ? a + '|' + b : b + '|' + a);
/* og 是给别人看的出身：只可能是服务器抽出的那支签、白手起家，或者空的（不显示）。玩家自己报的出身只用来对账，见 originLot.mjs */
function checkParty(ws, user) {
  if (!awardFounder(user, ws, now())) return;
  save();
  sendTo(user.id, { t: 'square.badge' });
}
const pub = (u) => ({ founder: !!u.foundingResident, id: u.id, no: u.no, name: u.name, look: u.look || 0, bio: u.bio || '', on: online(u.id), where: whereOf(u.id), og: lotMark(u.lot) });
function whereOf(uid) { const s = socks.get(uid); if (!s) return ''; for (const ws of s) return ws.scene || 'map'; return ''; }
const friendsOf = (u) => (u.friends || []).map((id) => db.users[id]).filter(Boolean).map((f) => ({ ...pub(f), close: closeOf(u.id, f.id) }));
// 亲密度（0–100）：聊天、红包、送礼、下棋都会涨；每种方式每天有上限，刷不上去
function closeOf(a, b) { return db.close?.[pairKey(a, b)]?.v || 0; }
function closer(a, b, n, key, cap) {
  db.close ??= {}; const c = (db.close[pairKey(a, b)] ??= { v: 0, d: '', n: {} }); const d = dayKey();
  if (c.d !== d) { c.d = d; c.n = {}; }
  const used = c.n[key] || 0; if (used >= cap || c.v >= 100) return;
  const add = Math.min(n, cap - used, 100 - c.v); c.n[key] = used + add; c.v += add;
  sendTo(a, { t: 'close', id: b, v: c.v }); sendTo(b, { t: 'close', id: a, v: c.v });
}
// 全城大屏：大地图上一块广告牌，谁订了就显示谁的字，所有人都看得到。一次一小时，同一时间只有一条
/* 全城大屏一次订多久：默认一天（2026-11-27 以前是一小时；站长定的“广告位招租 500 一天”） */
const AD_MS = (+process.env.AD_MINUTES || 1440) * 60000;
/** 还剩多久，说成人话：不到一个半小时说分钟，再长说小时 */
const leftText = (ms) => { const m = Math.max(1, Math.ceil(ms / 60000)); return m >= 90 ? `${Math.round(m / 60)} hours` : `${m} minutes`; };
// 同一个人订过之后要隔一阵才能再订，免得一个人一直续订把大屏霸占住（游戏币在玩家本机，服务器收不了钱，只能限次数）
// 订大屏的另外两道限制：新号要待满多久、同一个网络地址是不是共用冷却（自测时关掉，因为自测的几个身份都从本机连）
const AD_MIN_AGE_MS = (process.env.AD_MIN_AGE_MINUTES === undefined ? 60 : +process.env.AD_MIN_AGE_MINUTES) * 60000;
const AD_PER_IP = process.env.AD_PER_IP !== '0';
const LOVE_ASK_GAP_MS = (process.env.LOVE_ASK_GAP_SEC === undefined ? 60 : +process.env.LOVE_ASK_GAP_SEC) * 1000;
const adByIp = new Map();
const visitTold = new Map(); // 谁去谁家串门，上次通知房主是什么时候
const AD_COOLDOWN_MS = (process.env.AD_COOLDOWN_MINUTES === undefined ? 180 : +process.env.AD_COOLDOWN_MINUTES) * 60000;
const adNow = () => (db.ad && db.ad.until > now() ? { text: db.ad.text, by: db.ad.name, uid: db.ad.uid, until: db.ad.until } : null);
function tellAll(msg) { for (const set of socks.values()) for (const o of set) send(o, msg); }
// 情侣 / 领证：都要对方点头。表白要先是好友、亲密度够“朋友”；求婚要先是情侣、亲密度更高。一个人同时只能有一个对象
const LOVE_NEED = +process.env.LOVE_NEED || 25, MARRY_NEED = +process.env.MARRY_NEED || 60;
function loveOf(u) {
  const p = u.partner && db.users[u.partner];
  return { partner: p ? pub(p) : null, married: !!(p && u.married), since: p ? u.loveAt || 0 : 0,
    asks: (u.loveIn || []).map((a) => ({ from: db.users[a.from] ? pub(db.users[a.from]) : null, kind: a.kind })).filter((a) => a.from) };
}
function sysDm(a, b, text) { const list = (db.dms[pairKey(a.id, b.id)] ??= []); const msg = { id: rid(), from: a.id, to: b.id, kind: 'sys', text, t: now() }; list.push(msg);
  if (list.length > 300) for (const old of list.splice(0, list.length - 300)) dropImage(old.img); /* 系统消息也占位置：反复表白、分手不能把会话撑爆 */ sendTo(a.id, { t: 'dm', msg }); sendTo(b.id, { t: 'dm', msg }); }
/** 分开：两边都清掉 */
function endLove(u) {
  const f = u.partner && db.users[u.partner]; const was = !!u.married;
  u.partner = null; u.married = false; u.loveAt = 0;
  if (f && f.partner === u.id) { f.partner = null; f.married = false; f.loveAt = 0; f.loveIn = (f.loveIn || []).filter((a) => a.from !== u.id); sendTo(f.id, { t: 'love.over', from: pub(u), married: was }); }
  u.loveIn = (u.loveIn || []).filter((a) => a.kind !== 'marry');
  return f || null;
}
/** 可以送的礼物（价钱和效果在客户端） */
const GIFTS = { tea: 'a hand-shaken lemon tea', rice: 'an order of pork knuckle rice', oyster: 'a dozen charcoal-grilled oysters', flower: 'A bouquet', cake: 'a birthday cake' };

/** 每个连接、每类操作的每分钟次数上限 */
const LIMITS = { say: 15, room: 20, dm: 40, post: 6, comment: 30, like: 120, friend: 20, report: 10, rtc: 600, state: 1200, activity: 90, other: 240,
  // 会给别人弹提示的动作：每分钟只能几次（约棋、串门、表白、订大屏、打电话）
  nudge: +process.env.NUDGE_PER_MIN || 12,
  // 邮箱账号的三条消息（要验证码、验码、换进角色）：真正的次数限制在 accounts.mjs 里按邮箱、账号、网络算；12 是让自测轰炸的三种消息各 4 条都打得到处理函数
  acct: 12,
  // Phone mini-game rooms (sit down, move, rematch, get up): a fast game of pairs is about one flip a second
  mini: 120 };
function allow(ws, kind) {
  const t = Math.floor(now() / 60000); ws.rl ??= {};
  const r = (ws.rl[kind] ??= { t, n: 0 }); if (r.t !== t) { r.t = t; r.n = 0; }
  return ++r.n <= (LIMITS[kind] ?? LIMITS.other);
}
const err = (ws, msg) => send(ws, { t: 'err', msg });

// Once two players have exchanged text, remember it even after older messages expire.
function sentText(u, other, thread) {
  return !!u.textContacts?.includes(other.id) || thread.some(m => m.kind === 'text' && m.from === u.id);
}
function exchangedText(u, f, thread) {
  return sentText(u, f, thread) && sentText(f, u, thread);
}

function convos(u) {
  const out = [];
  for (const fid of new Set([...(u.friends || []), ...(u.houseChats || [])])) {
    const f = db.users[fid];
    if (!f || u.blocked?.includes(fid) || f.blocked?.includes(u.id)) continue;
    const list = db.dms[pairKey(u.id, fid)] || []; const last = list[list.length - 1];
    out.push({ with: pub(f), canAdd: exchangedText(u, f, list), requested: !!f.reqIn?.some(r => r.from === u.id), last: last ? { kind: last.kind, text: last.kind === 'text' ? last.text : '', from: last.from, t: last.t } : null, unread: (u.unread || {})[fid] || 0 });
  }
  return out.sort((a, b) => (b.last?.t || 0) - (a.last?.t || 0));
}
const groupsOf = (u) => Object.values(db.groups).filter((g) => g.members.includes(u.id)).map((g) => { const last = g.msgs[g.msgs.length - 1]; return { id: g.id, name: g.name, n: g.members.length, owner: g.owner, last: last ? { name: last.name, text: last.text, t: last.t } : null }; }).sort((a, b) => (b.last?.t || 0) - (a.last?.t || 0));
function sync(u) { sendTo(u.id, { t: 'social', groups: groupsOf(u), friends: friendsOf(u), love: loveOf(u), requests: (u.reqIn || []).map((r) => ({ from: db.users[r.from] ? pub(db.users[r.from]) : null, hi: r.hi, t: r.t })).filter((r) => r.from), convos: convos(u), blocked: u.blocked || [] }); }
/** 换场景、改资料会通知所有好友（最多 500 个）。来回切场景可以把这个放大成几十万条消息，所以每人两秒最多通知一次，期间的变化合并成最后一次 */
const notifyAt = new Map(), notifyTimer = new Map();
function notifyFriendsSoon(u) {
  const wait = (notifyAt.get(u.id) || 0) + 2000 - now();
  if (wait <= 0) { notifyAt.set(u.id, now()); if (notifyAt.size > 20000) notifyAt.clear(); return notifyFriends(u); }
  if (notifyTimer.has(u.id)) return;
  notifyTimer.set(u.id, setTimeout(() => { notifyTimer.delete(u.id); notifyAt.set(u.id, now()); if (db.users[u.id]) notifyFriends(u); }, wait));
}
function notifyFriends(u) { for (const fid of u.friends || []) if (online(fid)) sendTo(fid, { t: 'presence', id: u.id, on: online(u.id), where: whereOf(u.id) }); }

const ROOMS = { world: 'Toronto Lobby', village: 'Parkdale Hometown Group', hqb: 'Pacific Mall Buyers Group', job: 'Hustle Help Group', night: 'Late Night Diner' };
/** 这条动态我看不看得到：我拉黑的人、拉黑了我的人的看不到；朋友圈只看好友和自己的 */
const canSee = (u, p) => p.official || p.uid === u.id || (!(u.blocked || []).includes(p.uid) && !(db.users[p.uid]?.blocked || []).includes(u.id) && (p.app !== 'moments' || (u.friends || []).includes(p.uid)));
const feedView = (p, uid) => ({ id: p.id, uid: p.uid, name: p.name, app: p.app, text: p.text, tag: p.tag, t: p.t, img: p.img || '', likes: p.likes.length, liked: p.likes.includes(uid), comments: p.comments.slice(-30), official: !!p.official });

// 语音房：固定几个主题房间，服务器只管谁在房里，声音走玩家之间的 WebRTC
const VROOMS = [
  { id: 'night', icon: '🌙', name: 'Late Night Diner', sub: 'Can\'t sleep? Just off work? Come in and chat' },
  { id: 'money', icon: '💰', name: 'Money Talk', sub: 'Side gigs, market stalls, job hopping: swap tips' },
  { id: 'rant', icon: '😮‍💨', name: 'Working Stiffs Vent Session', sub: 'Bosses, landlords, rush hour: rant away' },
  { id: 'home', icon: '🏡', name: 'Hometown Club', sub: 'Speak your home dialect and find people from back home' },
  { id: 'canton', icon: '🗣️', name: 'Cantonese Corner', sub: 'Practise your Cantonese. It\'s fine if it\'s not great' },
  { id: 'sing', icon: '🎤', name: 'Karaoke Room', sub: 'A cappella is fine. Don\'t be shy' },
];
const VCAP = 8;
const vrooms = new Map(VROOMS.map((r) => [r.id, new Set()]));
function vTell(id) { const set = vrooms.get(id); if (!set) return; for (const x of [...set]) if (!db.users[x]) set.delete(x); /* 账号已经不在了 */ const members = [...set].map((x) => pub(db.users[x])); for (const uid of set) sendTo(uid, { t: 'vroom', id, members }); }
function vLeave(ws) { const id = ws.vroom; if (!id) return; ws.vroom = ''; vrooms.get(id)?.delete(ws.uid); vTell(id); }

// ── 封号、禁言 ──
// 说话类的操作：被禁言时全部拦下
/** 短的公开文字（话题、职业、红包祝福）：过一遍审核，不过就留空 */
const cleanShort = (v, max) => { if (typeof v !== 'string' || !v) return ''; const c = checkText(v, { max, strict: true }); return c.ok ? c.text : ''; };
const groupCount = (uid) => { let n = 0; for (const g of Object.values(db.groups)) if (g.members.includes(uid)) n++; return n; };
const SPEECH = new Set(['say', 'room', 'dm', 'feed.post', 'feed.comment', 'group.send', 'group.plan', 'group.moment', 'group.create', 'call', 'vroom.join', 'party.start', 'profile', 'ad.book']);
const MUTE_STEPS = [2, 12, 24]; // 一周内第一、二、三次被自动禁言的小时数
const AUTOMUTE_REPORTERS = +(process.env.AUTOMUTE_REPORTERS || 3);
// 默认按“不同的网络”算举报人数，免得一个人开几个小号就能把别人禁言；测试时可以放开
const REPORT_MIN_AGE_MS = (process.env.REPORT_MIN_AGE_MINUTES === undefined ? 60 : +process.env.REPORT_MIN_AGE_MINUTES) * 60000;
const AUTOMUTE_SAME_IP = process.env.AUTOMUTE_SAME_IP === '1';
function muteUser(f, hours, why) {
  f.mutedUntil = now() + hours * 3600e3;
  if (db.ad && db.ad.uid === f.id) { db.ad = null; tellAll({ t: 'ad', ad: null }); } // 被禁言的人挂着的广告一并撤下
  save();
  sendTo(f.id, { t: 'err', msg: `${why}. You're muted for ${hours} hours. Until then you can't chat, post or make voice calls.` });
  // 正在语音房里的话请出去
  for (const ws of socks.get(f.id) || []) if (ws.vroom) { vLeave(ws); send(ws, { t: 'vroom', id: '', members: [] }); }
}
function autoMute(targetId) {
  const f = db.users[targetId]; if (!f || (f.mutedUntil || 0) > now()) return;
  const day = now() - 24 * 3600e3; const recent = db.reports.filter((r) => r.target === targetId && r.t > day && r.t > (f.muteCleared || 0));
  // 刚注册的号不计入“自动禁言”的人数（记录照留，给管理员看）：不然随手注册三个号就能禁言任何人
  const who = new Set(recent.filter((r) => now() - (db.users[r.by]?.created || 0) >= REPORT_MIN_AGE_MS).map((r) => (AUTOMUTE_SAME_IP ? r.by : r.ip || r.by)));
  if (who.size < AUTOMUTE_REPORTERS) return;
  const week = now() - 7 * 24 * 3600e3; f.strikes = (f.strikes || []).filter((t) => t > week); f.strikes.push(now());
  f.muteCleared = now(); // 这批举报已经处理过了，下次要重新攒够人数
  muteUser(f, MUTE_STEPS[Math.min(f.strikes.length, MUTE_STEPS.length) - 1], 'Multiple players reported you');
}
function banUser(f, on) {
  if (on && db.ad && db.ad.uid === f.id) { db.ad = null; tellAll({ t: 'ad', ad: null }); }
  f.banned = !!on; save();
  if (on) for (const ws of [...(socks.get(f.id) || [])]) { send(ws, { t: 'err', msg: 'This account has been suspended' }); try { ws.close(4003, 'banned'); } catch { /* 已断开 */ } }
}
// ── 管理通道 ──
// 口令、角色、每一个管理操作、操作日志都在 adminops.mjs。网页后台（/admin）和命令行工具（server/admin.mjs）走同一条通道。
const startedAt = now();
// 商业广告的投放（哪条广告挂在哪个广告位、看了多少次）。玩家自己用游戏币订的“全城大屏”是另一回事，在 ad.book 里
const promos = createPromos({ db, save, now, rid, torontoDay, checkText, tellAll });
// 邮箱账号（规格 accounts 3.3–3.7）：发信器默认「没开通」（MAIL_MODE 不设），本机开发用 MAIL_MODE=dev 把信写进数据目录的 outbox.jsonl。
// 邮箱 → 账号的对照表在 DATA_DIR/accounts.json，由 accounts.mjs 自己读写，不进 db.json。验证码、票据、次数只在内存里
const mailer = createMailer({ env: process.env, dataDir: DIR, now });
for (const w of mailer.warn) console.warn('Email: ' + w);
const accounts = createAccounts({ db, save, now, rid, sha, send, sendTo, env: process.env, dataDir: DIR, mailer, clerk: createClerkAccounts(process.env,{
  onLinked(id,subject) {
    const user=db.users[id], key=sha(subject);
    if (user && !user.banned && user.roommateAccount!==key) {user.roommateAccount=key;save();}
  },
}) });
for (const w of accounts.warn) console.warn('Email: ' + w);
/* 对照表平时一改就同步写；写失败时留着的改动在退出前再写一次。排在下面那个会 process.exit 的处理前面 */
for (const sig of ['SIGINT', 'SIGTERM']) process.prependListener(sig, () => accounts.flush());
/** 云存档的版本号：服务器收下这份存档的时刻（u.save.t），没有存档是 0。两台设备登同一个账号时靠它判断谁手里的是旧的（规格 accounts 3.6） */
const saveAtOf = (u) => (u.save ? +u.save.t || 0 : 0);
/** 账号被删掉的时候：把他从语音房、棋局、派对里拿掉。这三样只在内存里，删账号的代码（adminops.mjs）看不到，所以由这边提供 */
function dropLive(f) {
  accounts.forgetContact(f.id);
  for (const ws of socks.get(f.id) || []) if (ws.vroom) vLeave(ws);
  for (const [vid, set] of vrooms) if (set.delete(f.id)) vTell(vid);
  for (const [gid, g] of games) { if (g.a !== f.id && g.b !== f.id) continue; if (!g.winner) { g.winner = g.a === f.id ? 2 : 1; g.t = now(); gSend(g); } /* 没下完的算对手赢，先告诉对手 */ games.delete(gid); }
  parties.delete(f.id); for (const p of parties.values()) p.guests = p.guests.filter((x) => x !== f.id);
  for (const r of mini.drop(f.id)) miniTell(r); /* phone mini-game rooms: free the seat and tell whoever is still there */
}
const meetings = meetups(db,{save,tell:sendTo,sessions:id=>socks.get(id),storePhoto:saveImage,dropPhoto:dropImage,record:activity.meetup});
const roommates = createRoommates(db,save);
const roommateOrigins = new Set((process.env.ALLOWED_ORIGINS || 'http://localhost:3000,http://127.0.0.1:3000,http://localhost:3100,http://127.0.0.1:3100').split(',').map(s=>s.trim()));
const handleRoommates = roommateHttp(roommates,createClerkVerifier(process.env),clientIp,roommateOrigins);
const adminApi = createAdmin({ activity, meetings, roommates, ownerEmail: id => accounts.ownerEmail(id), db, save, now, rid, socks, online, send, sendTo, tellAll, muteUser, banUser, adNow, dropImage, saveFile, endLove, pub, setExtraWords, env: process.env, dataDir: DIR, dbFile: FILE, startedAt, promos, dropLive, syncUser: sync });
for (const w of adminApi.warn) console.warn('Admin channel: ' + w);
// 自动备份：每天一份，放在 data/backups/，只留最近 10 份（启动时如果最近一份已经超过一天，也补一份）
const autoBackup = () => { try { if (Object.keys(db.users).length) adminApi.backupIfStale(); } catch (e) { console.error('Auto backup failed', e.message); } };
setTimeout(autoBackup, 5000); setInterval(autoBackup, 3600e3);

// 正在开的派对（只放内存）
const parties = new Map();
setInterval(() => { for (const [id, p] of parties) if (p.until < now()) parties.delete(id); }, 60000);

// 五子棋对局（只放内存，不落盘；一小时没人动就清掉）
const games = new Map();
const GN = 15;
function gWins(b, x, y, who) {
  for (const [dx, dy] of [[1, 0], [0, 1], [1, 1], [1, -1]]) {
    let n = 1;
    for (const s of [1, -1]) { let i = x + dx * s, j = y + dy * s; while (i >= 0 && i < GN && j >= 0 && j < GN && b[j * GN + i] === who) { n++; i += dx * s; j += dy * s; } }
    if (n >= 5) return true;
  }
  return false;
}
const gView = (g) => ({ id: g.id, kind: g.kind || 'gomoku', a: pub(db.users[g.a]), b: pub(db.users[g.b]), board: g.board, xq: g.xq, from: g.from, turn: g.turn, winner: g.winner, last: g.last, t: g.t });
/** 两个下棋的人都还在（账号没被删） */
const gAlive = (g) => !!db.users[g.a] && !!db.users[g.b];
const gSend = (g) => { if (!gAlive(g)) { games.delete(g.id); return; } const v = { t: 'game.state', game: gView(g) }; sendTo(g.a, v); sendTo(g.b, v); };
setInterval(() => { for (const [id, g] of games) if (now() - g.t > 3600e3) games.delete(id); }, 60000);

// Phone mini-game rooms opened from an invite link (memory only; rules live on the phones, see minirooms.mjs). Idle rooms go after 30 minutes
const mini = createMiniRooms();
/** Send a room's seats and move list to the (at most two) players sitting in it. Nobody else ever hears about a room */
const miniTell = (r) => { for (const id of r.seats) if (id) sendTo(id, mini.view(r, id, (x) => db.users[x]?.name)); };
setInterval(() => { mini.sweep(now()); }, 60000);

/** Elections: bring db.gov up to this week (count the race that just ended), and the name a seat or a ballot shows for a player (none for a deleted or banned one) */
const govNow = () => { const r = rollGov(db.gov, now()); db.gov = r.gov; if (r.changed) save(); };
const govName = (id) => { const x = db.users[id]; return x && !x.banned ? x.name : ''; };const lotRows = JSON.parse(readFileSync(new URL('./houseLots.json', import.meta.url), 'utf8'));
// Registered lots are shared across devices. Infill streets can have fewer rendered houses in lite mode.
const neighbourhoodLots = JSON.parse(readFileSync(new URL('./neighbourhoodLots.json', import.meta.url),'utf8'));
const salePrices = new Map([...lotRows,...neighbourhoodLots].filter(row => row.length === 3).map(([x,z,price]) => ['p:'+Math.round(x)+':'+Math.round(z), price]));
if (!db.deeds) {
  db.deeds = {};
  // Import previous titles before opening the market.
  for (const u of Object.values(db.users).sort((a,b) => saveAtOf(a)-saveAtOf(b))) {
    const f = saveFile(u.id);
    if (!u.save || !f || !existsSync(f)) continue;
    try { for (const p of JSON.parse(readFileSync(f,'utf8')).plots || []) {
      if (salePrices.has(p.key) && !db.deeds[p.key]) db.deeds[p.key] = { uid: u.id, paid: p.paid };
    } } catch { /* Old saves without a title need no migration. */ }
  }
  save();
}
const publicDeeds = () => Object.fromEntries(Object.entries(db.deeds).flatMap(([key,deed]) => {
  const owner = db.users[deed.uid];
  return owner ? [[key,{id:owner.id,name:owner.name,look:owner.look || 0,paid:deed.paid}]] : [];
}));
const cityShares = citySocial(db, { newCode: () => rid(12), day: torontoDay, save, notify: sendTo });
const handlers = {
  ...Object.fromEntries(['list','create','accept','cancel','turn','pin'].map(op=>['meet.'+op,(ws,u,m)=>{
    if(op==='list') { meetings.markReturn(u); send(ws,{t:'meet.offers',offers:meetings.offers(u.id)}); }
    if(u.mutedUntil>now() && op==='create')return err(ws,'Invitations are paused while muted.');
    meetings.handle(ws,u,m);
  }])),
  'city.open'(ws, u, m) {
    const result = cityShares.open(ws, u, m);
    if (result) send(ws, { ...result, testFunds: testFundsFor(u) });
  },
  'share.preview'(ws, u, m) {
    if (typeof m.request !== 'string' || !/^[a-f0-9-]{36}$/.test(m.request)) return;
    const reply = id => send(ws, { t: 'share.preview.result', request: m.request, id });
    const game = gameDestination(m.link), caption = checkText(m.caption, {max: 350});
    if (!game || !caption.ok || u.mutedUntil > now() || now() - (u.previewAt || 0) < 1500) return reply(null);
    const image = saveImage(m.img);
    if (!image) return reply(null);
    db.shareCards ??= {};
    db.shareCards[image] = { caption: caption.text, game };
    u.previewAt = now();
    const cards = u.shareCards ??= [];
    cards.push(image);
    while (cards.length > 48) {
      const oldest = cards.shift();
      delete db.shareCards[oldest];
      dropImage(oldest);
    }
    save(); reply(image);
  },
  'share.sent'(ws, u, m) { cityShares.shared(ws, u, m); },
  'plot.buy'(ws,u,m) {
    const key = String(m.key), price = salePrices.get(key);
    if (!price) return err(ws,'This house is not listed.');
    if (db.deeds[key] && !db.users[db.deeds[key].uid]) delete db.deeds[key];
    const owned = db.deeds[key];
    if (owned && owned.uid !== u.id) return err(ws,'Another owner has already bought this house.');
    if (!owned) {
      let snapshot;
      try { snapshot = JSON.parse(readFileSync(saveFile(u.id),'utf8')); }
      catch { return err(ws,'Save your progress before buying.'); }
      const paid = new Set((Array.isArray(snapshot.plots) ? snapshot.plots : []).map(p=>p.key));
      const unsettled = Object.entries(db.deeds).reduce((sum,[k,d])=>sum+(d.uid===u.id && !paid.has(k) ? d.paid : 0),0);
      if (!snapshot.created || !Number.isFinite(snapshot.money) || snapshot.money-unsettled < price)
        return err(ws,'You need the full purchase price.');
      db.deeds[key] = {uid:u.id,paid:price};
      save();
    }
    tellAll({t:'plot.titles', owners:publicDeeds()});
  },
  'vroom.list'(ws) { send(ws, { t: 'vroom.list', list: VROOMS.map((r) => ({ ...r, n: vrooms.get(r.id).size, cap: VCAP })) }); },
  'vroom.join'(ws, u, m) {
    const set = vrooms.get(m.id); const fail = (msg) => { send(ws, { t: 'vroom', id: '', members: [] }); err(ws, msg); };
    if (!set) return fail('No such room');
    if (ws.vroom === m.id) return;
    if (set.has(u.id)) return fail('You\'re already in this room on another device');
    if (set.size >= VCAP) return fail('The room is full. Try another one');
    vLeave(ws); set.add(u.id); ws.vroom = m.id; vTell(m.id);
  },
  'vroom.leave'(ws) { vLeave(ws); send(ws, { t: 'vroom', id: '', members: [] }); },
  'game.invite'(ws, u, m) {
    const f = db.users[m.to]; if (!f || !(u.friends || []).includes(f.id)) return err(ws, 'You can only play with friends');
    const mine = [...games.values()].filter((g) => g.a === u.id || g.b === u.id);
    if (mine.filter((g) => !g.winner).length >= 5) return err(ws, 'You have too many games going at once');
    // 下完的棋会留一个小时给双方回看。连同这些一起算，一个人最多挂 20 盘；同一对人 20 秒内只能约一次（不然“约了就认输”能把内存和对方的提示刷爆）
    if (mine.length >= 20) return err(ws, 'The boards are all taken. Wait for old games to expire before starting another');
    const want = m.kind === 'xiangqi' ? 'xiangqi' : m.kind === 'reversi' ? 'reversi' : 'gomoku';
    if (mine.some((g) => (g.a === f.id || g.b === f.id) && (g.kind || 'gomoku') === want && now() - (g.made || g.t) < 20000)) return err(ws, 'You just started one of these. Wait a bit');
    const xq = m.kind === 'xiangqi', rv = m.kind === 'reversi';
    const g = { id: 'k' + rid(5), kind: xq ? 'xiangqi' : rv ? 'reversi' : 'gomoku', a: u.id, b: f.id, board: xq ? [] : rv ? reversi.initBoard() : Array(GN * GN).fill(0), xq: xq ? xiangqi.initBoard() : undefined, turn: 1, winner: 0, last: -1, t: now(), made: now() };
    games.set(g.id, g); activity.select(ws,u,g,g.kind); gSend(g); sendTo(f.id, { t: 'ok', msg: `${u.name} invited you to a game of ${xq ? 'Chinese Chess' : rv ? 'Reversi' : 'Gomoku'} (Phone → Games → Board Games)` });
  },
  'game.move'(ws, u, m) {
    const g = games.get(m.id); if (!g || g.winner) return;
    const who = g.a === u.id ? 1 : g.b === u.id ? 2 : 0; if (!who || g.turn !== who) return err(ws, 'It\'s not your turn yet');
    if (g.kind === 'xiangqi') {
      const from = +m.from, to = +m.to; if (!xiangqi.legal(g.xq, from, to, who)) return err(ws, 'That move isn\'t allowed');
      g.xq = xiangqi.apply(g.xq, from, to); g.from = from; g.last = to; g.t = now();
      activity.move(ws,u,g,g.kind);
      const w = xiangqi.winnerOf(g.xq); if (w) { g.winner = w; closer(g.a, g.b, 3, 'game', 6); } else g.turn = who === 1 ? 2 : 1;
      return gSend(g);
    }
    if (g.kind === 'reversi') {
      const i = +m.i; if (!reversi.flips(g.board, i, who).length) return err(ws, 'You can\'t play here: the move has to flank an opponent\'s piece');
      g.board = reversi.apply(g.board, i, who); g.last = i; g.t = now();
      activity.move(ws,u,g,g.kind);
      const nx = reversi.nextTurn(g.board, who);
      if (!nx) { g.winner = reversi.winnerOf(g.board); closer(g.a, g.b, 3, 'game', 6); } else g.turn = nx;
      return gSend(g);
    }
    const i = m.i | 0; if (i < 0 || i >= GN * GN || g.board[i]) return;
    g.board[i] = who; g.last = i; g.t = now();
    activity.move(ws,u,g,g.kind);
    if (gWins(g.board, i % GN, Math.floor(i / GN), who)) { g.winner = who; closer(g.a, g.b, 3, 'game', 6); } else if (!g.board.includes(0)) g.winner = 3; else g.turn = who === 1 ? 2 : 1;
    gSend(g);
  },
  'game.resign'(ws, u, m) { const g = games.get(m.id); if (!g || g.winner) return; const who = g.a === u.id ? 1 : g.b === u.id ? 2 : 0; if (!who) return; g.winner = who === 1 ? 2 : 1; g.t = now(); gSend(g); },
  'game.get'(ws, u, m) {
    const g = games.get(m.id);
    if (g && gAlive(g) && (g.a === u.id || g.b === u.id)) {
      if (!g.winner) activity.select(ws,u,g,g.kind);
      send(ws, { t: 'game.state', game: gView(g) });
    }
  },
  'game.list'(ws, u) { send(ws, { t: 'game.list', list: [...games.values()].filter((g) => (g.a === u.id || g.b === u.id) && gAlive(g)).map(gView) }); },
  // Phone mini-games by invite link: { code, game } to sit down, { code, round, i } to move, { code, round } for a rematch, { code } to get up.
  // All checking (code shape, game name, seat, small whole-number move, two seats only) is in minirooms.mjs; a message that fails is dropped without a reply,
  // except sitting down, which answers 'mini.no' so the phone can say the room is full
  'mini.join'(ws, u, m) {
    const r = mini.join(u.id, m, now());
    if (r.fail) return send(ws, { t: 'mini.no', code: typeof m.code === 'string' ? m.code.slice(0, 6) : '', why: r.fail });
    if (r.left) miniTell(r.left);
    activity.select(ws,u,r.room,r.room.game,r.room.round);
    miniTell(r.room);
  },
  'mini.move'(ws, u, m) { const r = mini.move(u.id, m, now()); if (r) { activity.move(ws,u,r,r.game,r.round); miniTell(r); } },
  'mini.again'(ws, u, m) { const r = mini.again(u.id, m, now()); if (r) { activity.select(ws,u,r,r.game,r.round); miniTell(r); } },
  'mini.leave'(ws, u, m) { const r = mini.leave(u.id, m); if (r) miniTell(r); },
  // 各个场景现在有几个人（一个人开了几个页面只算一次）：大地图上的地名旁边显示用
  // rooms 是每栋楼里有几个账号：只列和提问的人同一个场景里的楼，按门牌数；最多列 64 栋，多出来的不列（只会少报，不会多报）。
  // 人在楼里仍然算在这条街上，所以 counts 不会因为有人进了楼而变少。街坊（AI）不连服务器，永远不在这两个数里
  'square.list'(ws, u) {
    send(ws, { t: 'square.list', spots: occupiedSpots(socks, db.users, u), now: now() });
  },
  'scene.counts'(ws) {
    const counts = Object.create(null), rooms = Object.create(null), mine = String(ws.scene || 'map'); let listed = 0;
    for (const set of socks.values()) for (const o of set) {
      const s = String(o.scene || 'map'); counts[s] = (counts[s] || 0) + 1;
      if (o.at && s === mine) { if (rooms[o.at]) rooms[o.at]++; else if (listed < 64) { rooms[o.at] = 1; listed++; } }
      break;
    }
    send(ws, { t: 'scene.counts', counts, rooms });
  },
  // 同屋的玩家（规格 indoors 1.7、第 4 节；规矩都在 inroom.mjs，测试见 app/inroom.test.ts）：只在内存里，不进 db.json。
  // at.use：我在用这间屋的第几个点（只认 0–15，记下时刻和当时的门牌）。at.who：同一个场景、同一个门牌的别的账号——一个账号一次、最多 12 个、互相拉黑的不给，
  // 只有编号、名字、形象和点（8 秒以内、门牌没换才给，不然 −1），没有枫信号和坐标；自己不在楼里回空表。限流走“其他”那一档
  'at.use'(ws, u, m) { markUse(ws, m.i, now()); },
  'at.pose'(ws, u, m) {
    if (!ws.at || ws.at !== m.at) return;
    const pose = readRoomPose(m);
    if (pose) ws.roomPose = pose;
  },
  'at.who'(ws) { send(ws, peersMsg(socks, db.users, ws, now())); },
  'activity.play'(ws,u,m) { activity.play(ws,u,m); },
  // 同场景位置：{scene:'street:village', x, z, ry, mv}
  state(ws, u, m) {
    const scene = /^(map|room|street:[a-z]{2,12})$/.test(String(m.scene || 'map')) ? String(m.scene || 'map') : 'map';
    ws.locationUpdated = now();
    if(scene!=='room' || m.ownHome===true) ws.visiting='';
    // A reconnect can lose the room.get handshake. Resolve an accessible host for
    // history only. A client-supplied ID must never grant a home visit or meetup.
    const host = typeof m.visiting === 'string' ? db.users[m.visiting] : null;
    ws.guestHost = scene !== 'room' ? undefined : ws.visiting ||
      (m.ownHome === false ? (host?.room && host.id !== u.id && canVisitHome(u,host) ? host.id : null) : undefined);
    if (scene !== ws.scene) { ws.scene = scene; notifyFriendsSoon(u); }
    /* Only the door and scene go to private visit history. Poses stay in memory. */
    if (ws.at !== m.at) ws.roomPose = null;
    ws.at = typeof m.at === 'string' && AT_RE.test(m.at) ? m.at : '';
    // Private lots deliberately have no public door. Keep this identifier off the
    // proximity, public room count, and moderator presence paths.
    ws.privateLot = scene === 'map' && !ws.at && Number.isInteger(m.privateLot) &&
      m.privateLot >= 0 && m.privateLot <= 1000000 ? m.privateLot : undefined;
    activity.enter(ws,u,m.entry);
    checkParty(ws, u);
    const lim = (v, r) => { const n = +v; return Number.isFinite(n) ? Math.max(-r, Math.min(r, n)) : 0; };
    ws.pos = { x: lim(m.x, 500), z: lim(m.z, 500), ry: lim(m.ry, 7), mv: Math.max(0, Math.min(5, m.mv | 0)) }; /* 0 站 1 走 2 跑，3–5 是动作表情 */
    ws.voice = !!m.voice && !((u.mutedUntil || 0) > now()); /* 开着街头语音（被禁言的人不算） */
  },
  profile(ws, u, m) {
    let nameFixed = false, nameBad = '', nameSet = false;
    /* 先存形象，再看名字：以前名字没通过就提前返回了，形象没存上，别人看到的是默认长相。九位的编码见 looks.mjs */
    if (m.look !== undefined) u.look = normLook(m.look);
    /* 名字和现在存的一样就不查：客户端每次连上都会把本机的名字再报一遍，已经在用的老名字不受后来加的规则影响 */
    if (typeof m.name === 'string' && m.name !== u.name) {
      const c = checkName(m.name);
      /* 没通过：不改名，把原因放在回话里（nameBad），别的照样存。客户端会改用服务器上的名字，所以只提示这一次 */
      if (!c.ok) nameBad = c.why;
      /* 被管理员改掉的名字不让原样改回去（客户端每次登录都会把本机存的名字再报一遍）。告诉客户端一声，它会把本机的名字也改过来 */
      else if ((u.badNames || []).includes(c.text)) nameFixed = true;
      else if (c.text !== u.name) { u.name = c.text; nameSet = true; }
    }
    if (typeof m.bio === 'string') { const c = checkText(m.bio, { max: 40, strict: true }); if (c.ok) u.bio = c.text; }
    /* 这一世按什么开的局：只拿来和服务器抽出的那支签对账（接下、放下、对不上），从不照抄，所以冒充不了别的出身 */
    if (typeof m.origin === 'string') takeLot(u.lot, m.origin);
    save(); send(ws, { t: 'me', me: { ...pub(u) }, ...(nameFixed ? { nameFixed: true } : {}), ...(nameBad ? { nameBad } : {}), ...(nameSet ? { nameSet: true } : {}) }); notifyFriendsSoon(u);
  },
  // 出身签：服务器抽、服务器记（u.lot）。出新签要同时满足两件事：上一支满 24 小时、这个账号在云端没有存档（见 originLot.mjs）。
  // 有存档却没有签的记录（加这个功能之前的老玩家）给不出签，回一个空的，客户端改用本机的规则
  'origin.draw'(ws, u) {
    const t = now(), { lot, fresh } = nextLot(u.lot, t, randomBytes(4).readUInt32BE(0) / 4294967296, !!u.save);
    if (!lot) return send(ws, { t: 'origin', id: '' });
    if (fresh) { u.lot = lot; save(); }
    send(ws, { t: 'origin', ...lotView(lot, t), fresh });
  },
  // 附近喊话（同一条街的人都能看到头顶气泡）
  say(ws, u, m) {
    const c = checkText(m.text, { max: 80, strict: true, chat: true }); if (!c.ok) return err(ws, c.why);
    const msg = { t: 'say', msgId: rid(), at: now(), id: u.id, name: u.name, text: c.text, scene: ws.scene };
    for (const set of socks.values()) for (const o of set) if (o.scene === ws.scene) send(o, msg);
  },
  // 聊天室
  room(ws, u, m) {
    const room = Object.hasOwn(ROOMS, String(m.room)) ? String(m.room) : 'world'; const c = checkText(m.text, { max: 120, strict: true, chat: true }); if (!c.ok) return err(ws, c.why);
    const msg = { id: rid(), room, uid: u.id, name: u.name, text: c.text, t: now() };
    (db.rooms[room] ??= []).push(msg); if (db.rooms[room].length > 80) db.rooms[room].shift(); save();
    for (const set of socks.values()) for (const o of set) send(o, { t: 'room', msg });
  },
  'room.history'(ws, u, m) { const room = Object.hasOwn(ROOMS, String(m.room)) ? String(m.room) : 'world'; send(ws, { t: 'room.history', room, list: db.rooms[room] || [], rooms: ROOMS }); },
  // 好友
  'friend.find'(ws, u, m) {
    const q = String(m.q || '').trim(); const hit = Object.values(db.users).filter((x) => x.id !== u.id && (x.no === q || x.name === q)).slice(0, 8).map(pub);
    send(ws, { t: 'friend.found', q, list: hit });
  },
  'friend.add'(ws, u, m) {
    const f = db.users[m.id]; if (!f || f.id === u.id) return err(ws, 'Person not found');
    if ((u.friends || []).includes(f.id)) return err(ws, 'You\'re already friends');
    if ((f.blocked || []).includes(u.id)) return err(ws, 'This person can\'t be added right now');
    if ((u.blocked || []).includes(f.id)) return err(ws, 'You\'ve blocked this person. Unblock them first');
    const c = (u.mutedUntil || 0) > now() ? { ok: false } : checkText(m.hi || 'Hi, I\'m ' + u.name, { max: 40, strict: true }); /* 禁言期间申请好友只能用默认的招呼语 */
    // 对方已经申请过我：直接成为好友
    if ((u.reqIn || []).some((r) => r.from === f.id)) return handlers['friend.accept'](ws, u, { id: f.id });
    if (!exchangedText(u, f, db.dms[pairKey(u.id, f.id)] || [])) return err(ws, 'Exchange a message with each other first');
    f.reqIn = (f.reqIn || []).filter((r) => r.from !== u.id); f.reqIn.push({ from: u.id, hi: c.ok ? c.text : 'Hello', t: now() });
    if (f.reqIn.length > 50) f.reqIn.shift();
    save(); sync(f); sync(u); send(ws, { t: 'ok', msg: 'Friend request sent' });
  },
  'friend.accept'(ws, u, m) {
    const f = db.users[m.id]; if (!f || !(u.reqIn || []).some((r) => r.from === f.id)) return err(ws, 'Request not found');
    if ((f.blocked || []).includes(u.id) || (u.blocked || []).includes(f.id)) { u.reqIn = u.reqIn.filter((r) => r.from !== f.id); save(); sync(u); return err(ws, 'This request is no longer valid'); }
    if ((u.friends || []).length >= 500 || (f.friends || []).length >= 500) return err(ws, 'You\'ve hit the friend limit (500)');
    u.reqIn = u.reqIn.filter((r) => r.from !== f.id);
    u.friends = [...new Set([...(u.friends || []), f.id])]; f.friends = [...new Set([...(f.friends || []), u.id])];
    const hello = { id: rid(), from: f.id, to: u.id, kind: 'sys', text: 'You\'re friends now. Start chatting!', t: now() };
    (db.dms[pairKey(u.id, f.id)] ??= []).push(hello);
    save(); sync(u); sync(f);
  },
  'friend.decline'(ws, u, m) { u.reqIn = (u.reqIn || []).filter((r) => r.from !== m.id); save(); sync(u); if (db.users[m.id]) sync(db.users[m.id]); },
  'ad.get'(ws) { send(ws, { t: 'ad', ad: adNow() }); },
  // 商业广告：玩家的画面里出现了某条广告、或者点开看了详情。只计数，不回话
  'promo.seen'(ws, u, m) { if (typeof m.slot === 'string') promos.hit(u, m.id, m.slot, 'view'); },
  'promo.click'(ws, u, m) { promos.hit(u, m.id, '', 'click'); },
  'ad.book'(ws, u, m) {
    if (db.config.adOff) return err(ws, 'The citywide big screen isn\'t taking new ads right now');
    const cur = adNow(); if (cur) return err(ws, `The big screen is booked by ${cur.by} for another ${leftText(cur.until - now())}`);
    // 账号是随便注册的，光按账号限不住：新号要等一小时才能订，同一个网络地址也共用冷却时间
    if (now() - (u.created || 0) < AD_MIN_AGE_MS) return err(ws, `Newcomers have to be in Toronto for ${Math.ceil(AD_MIN_AGE_MS / 60000)} minutes before booking the big screen`);
    const ipWait = AD_PER_IP ? (adByIp.get(ws.ip) || 0) + AD_COOLDOWN_MS - now() : 0;
    const wait = Math.max(ipWait, (u.adAt || 0) + AD_COOLDOWN_MS - now());
    if (wait > 0) return err(ws, `You booked not long ago. Wait another ${Math.ceil(wait / 60000)} minutes and give others a turn`);
    const c = checkText(m.text, { max: 16, strict: true }); if (!c.ok) return err(ws, 'Ad text: ' + c.why);
    const text = c.text.replace(/\s+/g, ' ').trim(); if (text.length < 2) return err(ws, 'The ad needs at least two characters');
    db.ad = { text, uid: u.id, name: u.name, until: now() + AD_MS, t: now() }; u.adAt = now(); adByIp.set(ws.ip, now()); if (adByIp.size > 5000) adByIp.clear(); save();
    send(ws, { t: 'ad.ok' }); tellAll({ t: 'ad', ad: adNow() });
  },
  'love.ask'(ws, u, m) {
    const f = db.users[m.to]; const kind = m.kind === 'marry' ? 'marry' : 'date';
    if (!f || f.id === u.id) return err(ws, 'Person not found');
    if (!(u.friends || []).includes(f.id)) return err(ws, 'Add them as a friend first');
    const c = closeOf(u.id, f.id);
    if (kind === 'date') {
      if (u.partner) return err(ws, 'You\'re already seeing someone');
      if (f.partner) return err(ws, 'They\'re already seeing someone');
      if (c < LOVE_NEED) return err(ws, `You need ${LOVE_NEED} closeness to ask them out (now ${c}). Chat more, play board games together, send little gifts`);
    } else {
      if (u.partner !== f.id || f.partner !== u.id) return err(ws, 'You can only propose to your own partner');
      if (u.married) return err(ws, 'You\'re already married');
      if (c < MARRY_NEED) return err(ws, `You need ${MARRY_NEED} closeness to propose (now ${c})`);
    }
    const prev = (f.loveIn || []).find((a) => a.from === u.id);
    if (prev && now() - prev.t < LOVE_ASK_GAP_MS) return err(ws, 'You just asked. Give them time to think');
    f.loveIn = (f.loveIn || []).filter((a) => a.from !== u.id && now() - a.t < 7 * 86400e3); f.loveIn.push({ from: u.id, kind, t: now() }); if (f.loveIn.length > 20) f.loveIn.shift();
    save(); sync(f); sendTo(f.id, { t: 'love.ask', from: pub(u), kind });
    send(ws, { t: 'ok', msg: kind === 'date' ? 'You asked them out. Waiting for their answer' : 'Proposal sent. Waiting for their answer' });
  },
  'love.answer'(ws, u, m) {
    const a = (u.loveIn || []).find((x) => x.from === m.from); if (!a) return err(ws, 'This has expired');
    u.loveIn = u.loveIn.filter((x) => x !== a); const f = db.users[a.from];
    if (!f) { save(); sync(u); return; }
    if (!m.yes) { save(); sync(u); sendTo(f.id, { t: 'love.no', from: pub(u), kind: a.kind }); return; }
    if (a.kind === 'date') {
      if (u.partner || f.partner || !(u.friends || []).includes(f.id)) { save(); sync(u); return err(ws, 'Too late: one of you is already seeing someone'); }
      u.partner = f.id; f.partner = u.id; u.married = f.married = false; u.loveAt = f.loveAt = now();
      // 别人发来的表白作废
      u.loveIn = (u.loveIn || []).filter((x) => x.kind !== 'date'); f.loveIn = (f.loveIn || []).filter((x) => x.kind !== 'date');
      sysDm(u, f, '💕 You\'re together now');
    } else {
      if (u.partner !== f.id || f.partner !== u.id) { save(); sync(u); return err(ws, 'You\'re no longer a couple'); }
      u.married = f.married = true; u.marryAt = f.marryAt = now();
      sysDm(u, f, '💍 You\'re married. Congratulations!');
    }
    save(); sync(u); sync(f);
    sendTo(u.id, { t: 'love.update', kind: a.kind, with: pub(f) }); sendTo(f.id, { t: 'love.update', kind: a.kind, with: pub(u) });
  },
  'love.end'(ws, u) {
    if (!u.partner) return err(ws, 'You\'re single right now');
    const f = endLove(u); if (f) { sysDm(u, f, '💔 You\'ve broken up'); sync(f); }
    save(); sync(u); send(ws, { t: 'ok', msg: 'You\'ve broken up' });
  },
  'friend.remove'(ws, u, m) {
    if (u.partner && u.partner === m.id) endLove(u); // 删好友、拉黑对象 = 分开
    // 两个人之间还挂着的表白 / 求婚作废；互发过的照片从磁盘上删掉（不然文件一直留着，地址还能打开）
    u.loveIn = (u.loveIn || []).filter((a) => a.from !== m.id);
    { const other = db.users[m.id]; if (other) other.loveIn = (other.loveIn || []).filter((a) => a.from !== u.id);
      for (const x of db.dms[pairKey(u.id, m.id)] || []) if (x.img) { dropImage(x.img); delete x.img; if (x.kind === 'photo') x.text = '[Photo deleted]'; } }
    const f = db.users[m.id]; u.friends = (u.friends || []).filter((x) => x !== m.id); if (f) { f.friends = (f.friends || []).filter((x) => x !== u.id); sync(f); }
    save(); sync(u);
  },
  block(ws, u, m) {
    if (!db.users[m.id]) return; u.blocked = [...new Set([...(u.blocked || []), m.id])].slice(-500);
    // 两个人之间还挂着的好友申请一并作废（不然我申请了你、再拉黑你，你还能“通过申请”变成我的好友）
    u.reqIn = (u.reqIn || []).filter((r) => r.from !== m.id); db.users[m.id].reqIn = (db.users[m.id].reqIn || []).filter((r) => r.from !== u.id);
    handlers['friend.remove'](ws, u, m);
  },
  unblock(ws, u, m) { u.blocked = (u.blocked || []).filter((x) => x !== m.id); save(); sync(u); },
  report(ws, u, m) {
    const target = String(m.id || '').slice(0, 20);
    if (!db.users[target] || target === u.id) return err(ws, 'Couldn\'t find the person to report');
    // 同一个人一天内对同一个对象只记一次（不然一个人刷举报就能把真的举报从记录里挤掉）
    if (db.reports.some((r) => r.by === u.id && r.target === target && now() - r.t < 24 * 3600e3)) return send(ws, { t: 'ok', msg: 'Report received. We\'ll look into it' });
    db.reports.push({ id: rid(), status: 'open', by: u.id, ip: ws.ip || '', target, reason: tidy(m.reason, 40), ref: tidy(m.ref, 200) /* 去掉控制字符：这些字会原样显示在后台和命令行里 */, t: now() }); stat('reports');
    if (db.reports.length > 2000) db.reports.shift(); save(); send(ws, { t: 'ok', msg: 'Report received. We\'ll look into it' });
    autoMute(target);
  },
  // 私聊：text / sticker / voice（语音条）/ redpacket（红包）
  dm(ws, u, m) {
    const f = db.users[m.to]; if (!f) return err(ws, 'That person doesn\'t exist');
    if (u.blocked?.includes(f.id) || f.blocked?.includes(u.id)) return err(ws,'Chat unavailable.');
    const friends = (u.friends || []).includes(f.id);
    if (!friends) {
      if (u.id === f.id) return err(ws, 'Choose another player to message');
      if (m.kind && m.kind !== 'text') return err(ws, 'This action is for friends');
    }
    const msg = { id: rid(), from: u.id, to: f.id, kind: 'text', t: now() };
    if (m.kind === 'sticker') { msg.kind = 'sticker'; msg.text = String(m.text || '').slice(0, 8); }
    else if (m.kind === 'voice') {
      const data = String(m.data || ''); if (!data.startsWith('data:audio/') || data.length > 160000) return err(ws, 'Voice message too long. 20 seconds max');
      msg.kind = 'voice'; msg.data = data; msg.secs = Math.max(1, Math.min(20, m.secs | 0));
    } else if (m.kind === 'redpacket') {
      const amount = Math.floor(+m.amount || 0); if (amount < 1 || amount > 2000) return err(ws, 'Red envelope amount: 1–2000');
      msg.kind = 'redpacket'; msg.amount = amount; msg.text = cleanShort(m.text, 20) || 'Wishing you luck and prosperity'; msg.claimed = false;
    } else if (m.kind === 'photo') {
      const img = saveImage(m.img); if (!img) return err(ws, 'That image isn\'t allowed (only photos taken in the game can be sent)');
      msg.kind = 'photo'; msg.img = img; msg.text = '[Photo]';
    } else if (m.kind === 'gift') {
      if (typeof m.item !== 'string' || !Object.hasOwn(GIFTS, m.item)) return err(ws, 'No such gift');
      msg.kind = 'gift'; msg.item = String(m.item); msg.text = GIFTS[m.item]; msg.claimed = false;
    } else { const c = checkText(m.text, { max: 400 }); if (!c.ok) return err(ws, c.why); msg.text = c.text; }
    if (!friends) {
      u.textContacts ||= [];
      if (!u.textContacts.includes(f.id)) u.textContacts.push(f.id);
      u.houseChats ||= []; f.houseChats ||= [];
      if (!u.houseChats.includes(f.id)) u.houseChats.push(f.id);
      if (!f.houseChats.includes(u.id)) f.houseChats.push(u.id);
    }
    const list = (db.dms[pairKey(u.id, f.id)] ??= []); list.push(msg);
    closer(u.id, f.id, 1, 'chat', 10);
    // 语音条占空间：每对好友只保留最近 12 条语音的数据，更早的只留一个“已过期”的气泡
    let voices = 0; for (let i = list.length - 1; i >= 0; i--) if (list[i].kind === 'voice' && list[i].data && ++voices > 12) delete list[i].data;
    if (list.length > 300) for (const old of list.splice(0, list.length - 300)) dropImage(old.img);
    // 照片也占空间：每对好友只留最近 40 张
    let photos = 0; for (let i = list.length - 1; i >= 0; i--) if (list[i].kind === 'photo' && list[i].img && ++photos > 40) { dropImage(list[i].img); delete list[i].img; list[i].text = '[Photo expired]'; }
    f.unread ??= {}; f.unread[u.id] = (f.unread[u.id] || 0) + 1;
    const canAdd = exchangedText(u, f, list);
    save(); sendTo(f.id, { t: 'dm', msg, from: pub(u), peer: pub(u), canAdd }); sendTo(u.id, { t: 'dm', msg, from: pub(u), peer: pub(f), canAdd });
  },
  // 撤回：两分钟内自己发的文字、表情、语音
  'dm.recall'(ws, u, m) {
    const other = String(m.with); const msg = (db.dms[pairKey(u.id, other)] || []).find((x) => x.id === m.id);
    if (!msg || msg.from !== u.id || !['text', 'sticker', 'voice', 'photo'].includes(msg.kind)) return;
    if (now() - msg.t > 120000) return err(ws, 'It\'s been over two minutes. Too late to unsend');
    dropImage(msg.img); msg.kind = 'sys'; msg.text = `${u.name} unsent a message`; delete msg.data; delete msg.secs; delete msg.img; save();
    const up = { t: 'dm.update', id: msg.id, recalled: true, text: msg.text };
    send(ws, { ...up, with: other }); sendTo(other, { ...up, with: u.id });
  },
  'dm.gifts'(ws, u) {
    const gifts = [];
    for (const id of u.friends || []) {
      const recent = (db.dms[pairKey(u.id, id)] || []).slice(-80);
      for (const msg of recent) if (msg.kind === 'gift') {
        const { id, from, to, t, item, claimed } = msg;
        gifts.push({ id, from, to, t, item, claimed });
      }
    }
    send(ws, { t: 'dm.gifts', list: gifts.sort((a, b) => b.t - a.t).slice(0, 100) });
  },
  'dm.history'(ws, u, m) { send(ws, { t: 'dm.history', with: m.with, list: (db.dms[pairKey(u.id, String(m.with))] || []).slice(-300) }); },
  'dm.read'(ws, u, m) { if (u.unread) { delete u.unread[m.with]; save(); } },
  'dm.claim'(ws, u, m) {
    const list = db.dms[pairKey(u.id, String(m.with))] || []; const msg = list.find((x) => x.id === m.id);
    if (!msg || (msg.kind !== 'redpacket' && msg.kind !== 'gift') || msg.to !== u.id) return;
    if (msg.claimed) return err(ws, msg.kind === 'gift' ? 'The gift has already been accepted' : 'The red envelope has already been opened');
    msg.claimed = true;
    if (msg.kind === 'gift') closer(u.id, msg.from, 8, 'gift', 16); else closer(u.id, msg.from, 5, 'rp', 10);
    save();
    send(ws, { t: 'dm.claimed', id: msg.id, with: m.with, amount: msg.amount || 0, gift: msg.kind === 'gift' ? msg.item : '' }); sendTo(msg.from, { t: 'dm.update', with: u.id, id: msg.id, claimed: true });
  },
  // 动态：moments = 朋友圈（只看好友和自己），red = 小橙书（公开）
  'feed.list'(ws, u, m) {
    const app = m.app === 'moments' ? 'moments' : 'red';
    let list = db.posts.filter((p) => p.app === app && !(u.blocked || []).includes(p.uid));
    if (app === 'moments') list = list.filter((p) => p.uid === u.id || (u.friends || []).includes(p.uid) || p.official);
    send(ws, { t: 'feed', app, list: list.slice(-60).reverse().map((p) => feedView(p, u.id)) });
  },
  'feed.post'(ws, u, m) {
    const c = checkText(m.text, { max: 280, strict: true }); if (!c.ok) return err(ws, c.why);
    const p = { id: rid(), uid: u.id, name: u.name, app: m.app === 'moments' ? 'moments' : 'red', text: c.text, tag: cleanShort(m.tag, 16), t: now(), likes: [], comments: [] };
    if (m.img) { const img = saveImage(m.img); if (!img) return err(ws, 'That image isn\'t allowed (only photos taken in the game can be sent)'); p.img = img; }
    db.posts.push(p); stat('posts');
    const dropPost = (i) => { const [old] = db.posts.splice(i, 1); if (old?.img) { try { unlinkSync(join(IMG, old.img + '.jpg')); } catch { /* 已不存在 */ } } };
    // 每人最多留 40 条，多了删自己最老的（以前只有全站 800 条的上限，一个人连发就能把别人的帖子全挤掉）
    while (db.posts.filter((x) => x.uid === u.id).length > 40) dropPost(db.posts.findIndex((x) => x.uid === u.id));
    // 全站超出上限时删最老的，但官方帖不删
    while (db.posts.length > 800) { const i = db.posts.findIndex((x) => !x.official); if (i < 0) break; dropPost(i); }
    save();
    handlers['feed.list'](ws, u, { app: p.app });
  },
  'feed.like'(ws, u, m) {
    const p = db.posts.find((x) => x.id === m.id); if (!p || !canSee(u, p)) return;
    p.likes = p.likes.includes(u.id) ? p.likes.filter((x) => x !== u.id) : [...p.likes, u.id];
    /* 点上了赞（不是取消）、不是自己的帖、作者这会儿不在线：给作者记一笔，等 TA 回来时告诉 TA（k = 1 表示点的是一条喜报） */
    if (p.likes.includes(u.id) && p.uid !== u.id && !p.official && !online(p.uid)) noteAway(db.users[p.uid], 'likes', { id: u.id, name: u.name, t: now(), k: p.tag === BRAG_TAG ? 1 : 0 });
    save();
    send(ws, { t: 'feed.one', post: feedView(p, u.id) });
  },
  'feed.comment'(ws, u, m) {
    const p = db.posts.find((x) => x.id === m.id); if (!p || !canSee(u, p)) return;
    const c = checkText(m.text, { max: 200, strict: true }); if (!c.ok) return err(ws, c.why);
    p.comments.push({ uid: u.id, name: u.name, text: c.text, t: now() }); if (p.comments.length > 100) p.comments.shift(); save();
    send(ws, { t: 'feed.one', post: feedView(p, u.id) });
  },
  'feed.delete'(ws, u, m) { const i = db.posts.findIndex((x) => x.id === m.id && x.uid === u.id); if (i >= 0) { const app = db.posts[i].app; if (db.posts[i].img) { try { unlinkSync(join(IMG, db.posts[i].img + '.jpg')); } catch { /* 已不存在 */ } } db.posts.splice(i, 1); save(); handlers['feed.list'](ws, u, { app }); } },
  // 群聊：建群（拉好友）、发言、拉人、退群
  'group.moment'(ws, u, m) {
    if (typeof m.event !== 'string' || !Object.hasOwn(MOMENT_GROUPS, m.event)) return err(ws, 'Unknown street moment');
    const activity = MOMENT_GROUPS[m.event], time = now();
    const available = Object.values(db.groups).filter(g => g.moment === m.event && g.meetUntil > time);
    let group = available.find(g => g.members.includes(u.id));
    if (!group) {
      if (groupCount(u.id) >= 30) return err(ws, 'Leave a group before joining another.');
      group = available.find(g => g.members.length < 20 && g.members.every(id =>
        !u.blocked?.includes(id) && !db.users[id]?.blocked?.includes(u.id)));
      if (!group) {
        const plan = { what: activity.what, where: activity.where, at: time, in: [] };
        const message = { id: rid(), uid: u.id, name: u.name, text: activity.name, t: time, plan };
        group = { id: 'g' + rid(5), name: activity.name, moment: m.event, meetUntil: time + 3600000,
          owner: u.id, members: [], msgs: [message] };
        db.groups[group.id] = group;
      }
      group.members.push(u.id);
      const meetup = group.msgs.find(entry => entry.plan?.what === activity.what);
      if (meetup && !meetup.plan.in.some(person => person.id === u.id)) meetup.plan.in.push({id: u.id, name: u.name});
      save();
      for (const id of group.members) {
        sync(db.users[id]);
        if (meetup) sendTo(id, {t: 'group.plan', gid: group.id, id: meetup.id, in: meetup.plan.in});
      }
    }
    send(ws, {t: 'group.moment', event: m.event, group: groupsOf(u).find(g => g.id === group.id)});
  },
  'group.create'(ws, u, m) {
    const c = checkText(m.name, { max: 16, strict: true }); if (!c.ok) return err(ws, 'Group name: ' + c.why);
    if (Object.values(db.groups).filter((g) => g.owner === u.id).length >= 10) return err(ws, 'You can create up to 10 groups');
    // 一个人最多在 30 个群里（以前“建群 → 退群”会把群主让给好友，自己的名额又空出来，可以无限建）
    if (groupCount(u.id) >= 30) return err(ws, 'You\'re in too many groups. Leave a few first');
    const members = [u.id, ...new Set((Array.isArray(m.members) ? m.members : []).filter((id) => typeof id === 'string' && (u.friends || []).includes(id) && groupCount(id) < 30))].slice(0, 50);
    if (members.length < 2) return err(ws, 'Add at least one friend to the group');
    const g = { id: 'g' + rid(5), name: c.text, owner: u.id, members: [...new Set(members)], msgs: [{ id: rid(), uid: '', name: '', text: `${u.name} created this group`, t: now(), sys: true }] };
    db.groups[g.id] = g; save(); for (const id of g.members) if (db.users[id]) sync(db.users[id]);
  },
  'group.send'(ws, u, m) {
    const g = db.groups[m.id]; if (!g || !g.members.includes(u.id)) return err(ws, 'You\'re not in this group');
    const c = checkText(m.text, { max: 200, strict: true, chat: true }); if (!c.ok) return err(ws, c.why);
    const msg = { id: rid(), uid: u.id, name: u.name, text: c.text, t: now() };
    g.msgs.push(msg); if (g.msgs.length > 200) g.msgs.shift(); save();
    for (const id of g.members) sendTo(id, { t: 'group.msg', gid: g.id, msg });
  },
  // 约局：群里发起一个聚会，群友点“我去”
  'group.plan'(ws, u, m) {
    const g = db.groups[m.id]; if (!g || !g.members.includes(u.id)) return err(ws, 'You\'re not in this group');
    const what = String(m.what || ''), where = String(m.where || ''), mins = [0, 10, 30, 120].includes(+m.mins) ? +m.mins : 10;
    if (!/^[a-z]{2,12}$/.test(what) || !/^[a-z]{2,12}$/.test(where)) return err(ws, 'Invalid hangout details');
    if (g.msgs.filter((x) => x.plan && x.plan.at > now() - 3600e3).length >= 5) return err(ws, 'The group has enough hangouts lined up. Finish those first');
    const msg = { id: rid(), uid: u.id, name: u.name, text: `${u.name} started a hangout`, t: now(), plan: { what, where, at: now() + mins * 60000, in: [{ id: u.id, name: u.name }] } };
    g.msgs.push(msg); if (g.msgs.length > 200) g.msgs.shift(); save();
    for (const id of g.members) sendTo(id, { t: 'group.msg', gid: g.id, msg });
  },
  'group.join'(ws, u, m) {
    const g = db.groups[m.id]; if (!g || !g.members.includes(u.id)) return;
    const msg = g.msgs.find((x) => x.id === m.msg && x.plan); if (!msg) return;
    const i = msg.plan.in.findIndex((x) => x.id === u.id);
    if (i >= 0) msg.plan.in.splice(i, 1); else if (msg.plan.in.length < 20) msg.plan.in.push({ id: u.id, name: u.name });
    save();
    for (const id of g.members) sendTo(id, { t: 'group.plan', gid: g.id, id: msg.id, in: msg.plan.in });
  },
  'group.history'(ws, u, m) { const g = db.groups[m.id]; if (g && g.members.includes(u.id)) send(ws, { t: 'group.history', gid: g.id, list: g.msgs.slice(-200), members: g.members.map((id) => db.users[id]).filter(Boolean).map(pub) }); },
  'group.add'(ws, u, m) {
    const g = db.groups[m.id]; const f = db.users[m.uid]; if (!g || !f || !g.members.includes(u.id)) return;
    if (!(u.friends || []).includes(f.id)) return err(ws, 'You can only add your own friends');
    if (g.members.includes(f.id)) return err(ws, 'They\'re already in the group'); if (g.members.length >= 50) return err(ws, 'The group is full');
    if (groupCount(f.id) >= 30) return err(ws, 'They\'re in too many groups');
    g.members.push(f.id); const msg = { id: rid(), uid: '', name: '', text: `${u.name} added ${f.name} to the group`, t: now(), sys: true }; g.msgs.push(msg); if (g.msgs.length > 200) g.msgs.splice(0, g.msgs.length - 200); save();
    for (const id of g.members) { sendTo(id, { t: 'group.msg', gid: g.id, msg }); if (db.users[id]) sync(db.users[id]); }
  },
  'group.leave'(ws, u, m) {
    const g = db.groups[m.id]; if (!g || !g.members.includes(u.id)) return;
    g.members = g.members.filter((id) => id !== u.id);
    if (g.moment) for (const entry of g.msgs) {
      if (!entry.plan?.in.some(person => person.id === u.id)) continue;
      entry.plan.in = entry.plan.in.filter(person => person.id !== u.id);
      for (const id of g.members) sendTo(id, {t:'group.plan',gid:g.id,id:entry.id,in:entry.plan.in});
    }
    if (!g.members.length) delete db.groups[g.id];
    else { if (g.owner === u.id) g.owner = g.members[0]; const msg = { id: rid(), uid: '', name: '', text: `${u.name} left the group chat`, t: now(), sys: true }; g.msgs.push(msg); if (g.msgs.length > 200) g.msgs.splice(0, g.msgs.length - 200); for (const id of g.members) { sendTo(id, { t: 'group.msg', gid: g.id, msg }); if (db.users[id]) sync(db.users[id]); } }
    save(); sync(u);
  },
  // 出租屋：上传自己的布置，好友可以来串门（只读）
  'room.put'(ws, u, m) {
    const lim = (v) => Math.max(-20, Math.min(20, +v || 0));
    const furn = (Array.isArray(m.furn) ? m.furn : []).slice(0, HOME_VISIT_ITEMS).filter((f) => f && typeof f === 'object' && /^[a-z][a-z0-9_]{1,31}$/.test(String(f.t)))
      .map((f) => ({ t: String(f.t), x: lim(f.x), z: lim(f.z), r: (f.r | 0) & 3 }));
    const skin = (v) => (/^[a-z]{2,12}$/.test(String(v || '')) ? String(v) : '');
    u.room = { furn, home: /^[a-z]{2,16}$/.test(String(m.home || '')) ? String(m.home) : '', wall: skin(m.wall), floor: skin(m.floor), ext: Math.max(0, Math.min(2, Math.floor(+m.ext || 0))), t: now() }; save();
  },
  // 开派对：30 分钟内，在线好友会收到通知；来串门的人算作到场
  'party.start'(ws, u, m) {
    const tier = [1, 2, 3, 4, 5, 6].includes(+m.tier) ? +m.tier : 1;
    if (!u.room) return err(ws, 'Go home once (and set up your room) before inviting people over');
    const old = parties.get(u.id); if (old && old.until > now()) return err(ws, 'Your party is still going');
    parties.set(u.id, { until: now() + 30 * 60000, tier, guests: [] });
    send(ws, { t: 'party', id: u.id, name: u.name, until: now() + 30 * 60000, tier, mine: true });
    for (const fid of u.friends || []) if (online(fid) && !(db.users[fid]?.blocked || []).includes(u.id)) sendTo(fid, { t: 'party', id: u.id, name: u.name, until: now() + 30 * 60000, tier });
    send(ws, { t: 'ok', msg: 'Your party is open for 30 minutes.' });
  },
  'party.list'(ws, u) {
    const list = []; for (const fid of u.friends || []) { const p = parties.get(fid); if (p && p.until > now() && db.users[fid]) list.push({ id: fid, name: db.users[fid].name, until: p.until, tier: p.tier }); }
    send(ws, { t: 'party.list', list });
  },
  'homes.list'(ws, u, m) {
    send(ws, { t: 'homes.list', ...directoryView(db.users, u, m, online) });
  },
  'homes.open'(ws, u, m) {
    if (!u.room) return err(ws, 'Set up your home first');
    u.homeOpen = m.open === true;
    save();
    send(ws, { t: 'homes.list', ...directoryView(db.users, u, m, online) });
  },
  'homes.star'(ws, u, m) {
    if (!setHomeStar(u, db.users[m.id], m.on === true)) return err(ws, 'This home is closed');
    save();
    send(ws, { t: 'homes.list', ...directoryView(db.users, u, m, online) });
  },
  'room.get'(ws, u, m) {
    const f = db.users[m.id]; if (!f) return err(ws, 'Person not found');
    if (!f.room || (!canVisitHome(u, f) && !meetings.homePass(u.id,f.id,m.meet))) return err(ws, 'This home is private or unavailable');
    ws.visiting=f.id===u.id?'':f.id;
    const party = (u.friends || []).includes(f.id) ? parties.get(f.id) : undefined;
    const on = !!party && party.until > now();
    const first = on && !party.guests.includes(u.id); if (first) party.guests.push(u.id);
    send(ws, { t: 'room.data', id: f.id, memory:meetings.wall(f.id), name: f.name, look: f.look || 0, furn: f.room.furn, home: f.room.home, wall: f.room.wall || '', floor: f.room.floor || '', ext: f.room.ext || 0, party: first ? party.tier : 0, venue: party && party.until > now() && party.tier >= 4 ? party.tier : 0, ...roomExtra(f) /* own 这间屋是不是房主自己买下的、car 房主开的车 */ });
    if (first) { sendTo(f.id, { t: 'party.guest', who: pub(u), n: party.guests.length }); closer(u.id, f.id, 4, 'party', 4); }
    else if (f.id !== u.id) { const k = u.id + '>' + f.id; if (now() - (visitTold.get(k) || 0) > 60000) { visitTold.set(k, now()); if (visitTold.size > 20000) visitTold.clear(); sendTo(f.id, { t: 'ok', msg: `${u.name} dropped by your place` }); if (!online(f.id)) { noteAway(f, 'visits', { id: u.id, name: u.name, t: now() }); save(); } /* 房主不在线：记一笔，等 TA 回来时告诉 TA */ } }
  },
  // 身家榜：客户端自己上报（数值在玩家本机，仅供娱乐）
  // 个人主页：公开资料 + 最近的动态。小橙书的帖子谁都能看；朋友圈的只有好友和本人能看
  'profile.get'(ws, u, m) {
    const f = db.users[m.id]; if (!f) return err(ws, 'Person not found');
    if ((f.blocked || []).includes(u.id) || (u.blocked || []).includes(f.id)) return err(ws, 'Can\'t view their profile');
    const friend = (u.friends || []).includes(f.id), me = f.id === u.id;
    const posts = db.posts.filter((p) => p.uid === f.id && (p.app === 'red' || friend || me)).slice(-6).reverse().map((p) => feedView(p, u.id));
    const party = parties.get(f.id);
    const shown = mayShow(f, me, friend); /* 身家和家当给不给这个人看：本人总能看；TA 选了“只给好友”就要是好友；选了“不公开”谁也看不到 */
    send(ws, { t: 'profile', who: pub(f), friend, close: closeOf(u.id, f.id), rank: f.rank && shown ? { worth: f.rank.worth, day: f.rank.day, job: f.rank.job } : null, show: shown ? f.show || null : null,
      love: f.partner && db.users[f.partner] ? { id: f.partner, name: db.users[f.partner].name, married: !!f.married } : null,
      posts, hasRoom: !!f.room, party: !!party && party.until > now(), since: f.created || 0, friends: (f.friends || []).length });
  },
  // 换钥匙：旧的迁移码全部作废，别的设备被登出。新钥匙由客户端生成，服务器只存哈希
  'secret.rotate'(ws, u, m) {
    const sec = typeof m.secret === 'string' ? m.secret : ''; if (sec.length < 16 || sec.length > 80) return err(ws, 'The new key isn\'t valid');
    if (now() - (u.rotatedAt || 0) < 60000) return err(ws, 'You just changed it. Wait a minute before changing again');
    u.hash = sha(sec); u.keys = []; /* 邮箱登录加进来的那几把钥匙一起作废：换钥匙的意思就是「退出其他所有设备」 */ u.rotatedAt = now(); save();
    for (const o of [...(socks.get(u.id) || [])]) if (o !== ws) { send(o, { t: 'err', msg: 'This account\'s key was changed somewhere else. This device has been signed out' }); try { o.close(4001, 'rotated'); } catch { /* 已断开 */ } }
    send(ws, { t: 'secret.ok' });
  },
  // 邮箱账号：要验证码、验码（绑定或者找回）、换进邮箱里的那个角色。都在 hello 之后才收（设备永远先是游客）。
  // 处理函数是异步的（要等发信），错都在 accounts.mjs 里接住，返回的 Promise 永远不拒绝。不进 SPEECH：被禁言的人也要能绑邮箱、找回角色
  'acct.clerk'(ws, u, m) { accounts.clerk(ws, u, m); },
  'acct.code'(ws, u, m) { accounts.code(ws, u, m); },
  'acct.verify'(ws, u, m) { accounts.verify(ws, u, m); },
  'acct.enter'(ws, u, m) { accounts.enter(ws, u, m); },
  // 家当：别人看得到的那一份（住哪、几套房、什么车、称号、成就数），和身家一样是各人本机上报的。带了 hide 或 ask 才回话（show.ok）
  'show.put'(ws, u, m) { const r = putShow(u, m); save(); if (r) send(ws, r); },
  'rank.put'(ws, u, m) { u.rank = { worth: Math.max(0, Math.min(1e9, Math.floor(+m.worth || 0))), day: Math.max(1, m.day | 0), job: (u.mutedUntil || 0) > now() ? '' : cleanShort(m.job, 16), t: now() }; save(); },
  'rank.list'(ws, u) {
    /* 家当选了“只给好友”或“不公开”的人不上榜；榜上每一行多带两样：家当（show）和出身（og，服务器抽的那支签） */
    const ranked = Object.values(db.users).filter((x) => x.rank && hideOf(x) === 0);
    const list = ranked.sort((a, b) => b.rank.worth - a.rank.worth).slice(0, 30).map((x) => ({ id: x.id, name: x.name, worth: x.rank.worth, day: x.rank.day, job: x.rank.job, on: online(x.id), show: x.show || null, og: lotMark(x.lot) }));
    /* 自己的名次只在上榜的人里数；自己不在榜上（没报过身家，或者藏起来了）就是 0，界面上不会写“你排第几名” */
    send(ws, { t: 'rank', list, me: u.rank && hideOf(u) === 0 ? 1 + ranked.filter((x) => x.rank.worth > u.rank.worth).length : 0 });
  },
  // Elections (gov.mjs): the seats of the "Who runs Toronto" sheet. Every message first brings the week up to date (a finished race is counted), then answers with the whole picture.
  // Only real players run and vote. A campaign line goes through the same check as any public text; a muted player cannot post one.
  'gov.get'(ws, u) { govNow(); send(ws, { t: 'gov', ...viewGov(db.gov, u.id, govName, now()) }); },
  'gov.run'(ws, u, m) {
    govNow(); if ((u.mutedUntil || 0) > now()) return send(ws, { t: 'err', msg: 'You are muted and cannot run for a seat right now' });
    const why = runFor(db.gov, u.id, String(m.seat || ''), cleanShort(m.pitch, PITCH_MAX), now()); if (why) return send(ws, { t: 'err', msg: why });
    save(); send(ws, { t: 'gov', ...viewGov(db.gov, u.id, govName, now()) });
  },
  'gov.withdraw'(ws, u) { govNow(); if (withdrawGov(db.gov, u.id)) save(); send(ws, { t: 'gov', ...viewGov(db.gov, u.id, govName, now()) }); },
  'gov.vote'(ws, u, m) {
    govNow(); const why = voteFor(db.gov, u.id, String(m.seat || ''), m.cand); if (why) return send(ws, { t: 'err', msg: why });
    save(); send(ws, { t: 'gov', ...viewGov(db.gov, u.id, govName, now()) });
  },  // 分享的次数：只给今天的几项统计加一（sh_open、sh_save……见 sharelog.mjs）。不记是谁、不记发到哪、不存图，也不回消息
  'share.log'(ws, u, m) { for (const k of shareStats(u, m, torontoDay())) stat(k); },
  // 云存档：整份进度由客户端生成，服务器只负责保管（上限 80KB）
  // 云存档：内容单独存成“每人一个文件”，主数据文件里只记“有存档、游戏里第几分钟、什么时候存的”。
  // 以前存档内容也放在主数据文件里，一个存档最多 80 KB，人一多，每 3 秒整个重写一遍就吃不消了
  'save.put'(ws, u, m) {
    const raw = String(m.data || ''); if (!raw || raw.length > 80000) return;
    const data = creditedSave(raw, testFundsFor(u)); const file = saveFile(u.id); if (!file) return;
    /* 带了 base（这台设备最后一次和云端对上的版本号）、又不是玩家点了「用这台的」（force），而云端已经不是那一版（别的设备传过、清过）：不收，告诉它云端现在是哪一版。
       base 写法不对也一样不收，宁可不存也不盖掉别人的进度。不带 base 的照旧收下（老客户端、自测） */
    if (m.base !== undefined && m.force !== true && m.base !== saveAtOf(u)) return send(ws, { t: 'save.stale', at: saveAtOf(u), mins: u.save ? +u.save.mins || 0 : 0 });
    const tmp = file + '.' + rid(4) + '.tmp';
    try { mkdirSync(SAVES, { recursive: true }); } catch { /* 已存在 */ }
    /* 每次存、每次清都给这个玩家的“存档序号”加一。写完的时候序号变了，说明后面又有人存了或者清了：这一份作废，不能把更新的结果盖回去 */
    const seq = (saveSeq.get(u.id) || 0) + 1; saveSeq.set(u.id, seq); if (saveSeq.size > 50000) saveSeq.clear();
    writeFile(tmp, data, (e) => {
      const stale = saveSeq.get(u.id) !== seq || !db.users[u.id];
      if (!e && !stale) { try { renameSync(tmp, file); } catch (x) { e = x; } }
      if (e || stale) { if (e) console.error('Failed to write save', e.message); try { unlinkSync(tmp); } catch { /* 没有临时文件 */ } return; }
      /* 新版本号就是收下的时刻，但至少比上一版大 1：同一毫秒里存两次也要变，不然另一台设备分不出云端换过 */
      const at = Math.max(now(), saveAtOf(u) + 1); u.save = { mins: +m.mins || 0, t: at }; save(); send(ws, { t: 'save.ok', at });
      if (typeof m.buyHouse === 'string') handlers['plot.buy'](ws,u,{key:m.buyHouse});
    });
  },
  'save.clear'(ws, u) {
    if (testFundsFor(u)) { u.retiredTestFunds = grants[u.id]; save(); }
    if (u.shareRewards) { u.shareRewards = 0; save(); }
    const owned = Object.entries(db.deeds).filter(([,d])=>d.uid===u.id);
    if (owned.length) {
      for (const [key] of owned) delete db.deeds[key];
      save(); tellAll({t:'plot.titles',owners:publicDeeds()});
    }
    saveSeq.set(u.id, (saveSeq.get(u.id) || 0) + 1); const file = saveFile(u.id); if (file) { try { unlinkSync(file); } catch { /* 本来就没有 */ } } if (u.save) { delete u.save; save(); } send(ws, { t: 'save.ok', at: 0 }); /* 云端清空了：版本号回到 0，别的设备拿着旧版本号再传会被拦下（它手里是被重新开始掉的那段人生） */ },
  'save.get'(ws, u) {
    if (!u.save) return; const file = saveFile(u.id); if (!file) return;
    /* 带上版本号（at）：客户端导入以后就记着它。读文件的时候云端又换了一版，读到的可能是旧内容配新版本号，所以重新读一次 */
    const at = saveAtOf(u);
    readFile(file, 'utf8', (e, data) => { if (e || !data || !db.users[u.id]) return; if (saveAtOf(u) !== at) return handlers['save.get'](ws, u); send(ws, { t: 'save.data', data, mins: u.save?.mins || 0, at }); });
  },
  // 谁在线 / 谁在这条街
  who(ws, u, m) {
    const list = []; for (const [uid, set] of socks) { if (uid === u.id) continue; const x = db.users[uid]; if (!x) continue; const p = pub(x); if (m.scene && p.where !== m.scene) continue; list.push(p); if (list.length >= 60) break; }
    send(ws, { t: 'who', scene: m.scene || '', list });
  },
  // 语音通话 / 附近语音：WebRTC 信令原样转发
  rtc(ws, u, m) {
    if ((u.mutedUntil || 0) > now()) return; const f = db.users[m.to]; if (!f || (f.blocked || []).includes(u.id)) return;
    // 语音连接的信令只在三种人之间转：好友（打电话）、同一条街上的人（街头语音）、同一个语音房里的人。以前是谁都能发给任何人，内容大小也不限
    let ok = (u.friends || []).includes(f.id);
    if (!ok) for (const o of socks.get(f.id) || []) if ((ws.scene && ws.scene !== 'map' && o.scene === ws.scene) || (ws.vroom && o.vroom === ws.vroom)) { ok = true; break; }
    if (!ok) return;
    let size = 0; try { size = JSON.stringify(m.data ?? null).length; } catch { return; }
    if (size > 20000) return;
    sendTo(f.id, { t: 'rtc', from: u.id, name: u.name, data: m.data });
  },
  call(ws, u, m) {
    const f = db.users[m.to]; if (!f) return;
    // 只转发这几种信令；只能发给好友；对方拉黑了我就一概不转（以前只有“响铃”查好友，别的类型谁都能发、内容也不限）
    if (!['ring', 'accept', 'decline', 'busy', 'end'].includes(m.op)) return;
    if (!(u.friends || []).includes(f.id) || (f.blocked || []).includes(u.id)) return m.op === 'ring' ? err(ws, 'You can only voice call friends') : undefined;
    if (m.op === 'ring' && !online(f.id)) return err(ws, 'They\'re offline');
    sendTo(f.id, { t: 'call', op: String(m.op), from: pub(u) });
  },
};

const kindOf = (t) => (t.startsWith('mini.') ? 'mini' : (t === 'state' || t === 'at.pose') ? 'state' : t === 'rtc' ? 'rtc' : t === 'say' ? 'say' : t === 'room' || t === 'group.send' || t === 'group.plan' ? 'room' : t === 'dm' ? 'dm' : t === 'feed.post' || t === 'share.preview' ? 'post' : t === 'feed.comment' ? 'comment' : t === 'feed.like' ? 'like' : t.startsWith('friend') ? 'friend' : t === 'report' ? 'report' : t.startsWith('acct.') ? 'acct' : t === 'game.invite' || t === 'room.get' || t.startsWith('love.') || t === 'ad.book' || t === 'call' ? 'nudge' : 'other');
// 同一个人开好几个连接也共用一份额度（按连接数的限流挡不住“多开页面一起发”）
const perUser = new Map();
function allowUser(uid, kind) {
  const lim = LIMITS[kind] ?? LIMITS.other, slot = Math.floor(now() / 60000); let b = perUser.get(uid);
  if (!b || b.slot !== slot) { b = { slot, n: Object.create(null) }; perUser.set(uid, b); if (perUser.size > 20000) perUser.clear(); }
  b.n[kind] = (b.n[kind] || 0) + 1; return b.n[kind] <= lim * 2; // 每人的额度是单个连接的两倍
}

const IMG = join(DIR, 'img');
/** 保存动态配图：只收 JPEG、最大约 90KB。返回图片编号 */
function saveImage(dataUrl) {
  if (typeof dataUrl !== 'string' || !dataUrl.startsWith('data:image/jpeg;base64,')) return null;
  const buf = Buffer.from(dataUrl.slice(23), 'base64');
  if (buf.length < 200 || buf.length > 90 * 1024 || buf[0] !== 0xff || buf[1] !== 0xd8) return null;
  mkdirSync(IMG, { recursive: true }); const id = rid(9); writeFileSync(join(IMG, id + '.jpg'), buf); return id;
}
/** 删掉一张存着的图片（没有就算了） */
function dropImage(id) { if (!id) return; try { unlinkSync(join(IMG, id + '.jpg')); } catch { /* 已不存在 */ } }
const http = createServer((req, res) => {
  const requestUrl=new URL(req.url || '/', 'http://localhost');
  if (requestUrl.pathname === '/ws' && requestUrl.searchParams.get('transport') === 'poll') {
    void pollTransport(req, res).catch(() => { if (!res.headersSent) res.writeHead(503); res.end(); });
    return;
  }
  if ((requestUrl.pathname==='/' || requestUrl.pathname==='/ws') && requestUrl.searchParams.has('roommates')) {
    void handleRoommates(req,res); return;
  }
  if((requestUrl.pathname==='/'||requestUrl.pathname==='/ws')&&requestUrl.searchParams.has('meetup')){
    const data=meetings.summary(requestUrl.searchParams.get('meetup'));
    res.writeHead(data?200:404,{'content-type':'application/json','cache-control':'no-store'});
    res.end(JSON.stringify(data));return;
  }
  // 照片地址：/img/<编号>.jpg。前面允许带一段路径前缀（比如反向代理把整个服务挂在 /ws 下面时是 /ws/img/…）
  const m = /^(?:\/[A-Za-z0-9_-]{1,20})?\/img\/([A-Za-z0-9_-]{6,20})\.jpg$/.exec((req.url || '').split('?')[0]);
  if (m) {
    if (new URL(req.url, 'http://localhost').searchParams.get('card') === '1') {
      const card = db.shareCards && Object.hasOwn(db.shareCards, m[1]) && db.shareCards[m[1]];
      res.writeHead(card ? 200 : 404, { 'content-type': 'application/json', 'cache-control': 'no-store' });
      res.end(JSON.stringify(card || null)); return;
    }
    const file = join(IMG, m[1] + '.jpg');
    if (!existsSync(file)) { res.writeHead(404); res.end(); return; }
    res.writeHead(200, { 'content-type': 'image/jpeg', 'cache-control': 'public, max-age=31536000, immutable', 'access-control-allow-origin': '*', 'x-content-type-options': 'nosniff' });
    createReadStream(file).on('error', () => res.destroy()).pipe(res); return;
  }
  res.writeHead(200, { 'content-type': 'application/json', 'access-control-allow-origin': '*' });
  res.end(JSON.stringify({ ok: true, views: db.gameViews, online: socks.size, today: activeToday.size }));
});
// 可选：只允许这些来源的网页连进来（逗号分隔，例如 https://chengshilife.cn）。不设就不限制，方便本机开发。
const ORIGINS = (process.env.ALLOWED_ORIGINS || '').split(',').map((x) => x.trim()).filter(Boolean);
const MAX_PER_IP = +(process.env.MAX_PER_IP || 12), MAX_TOTAL = +(process.env.MAX_TOTAL || 3000);
// 前面有几层反向代理：1 = 只有自己的 nginx；nginx 前面还套了一层 CDN 就是 2。不设就是没有代理
const PROXY_HOPS = Math.max(0, Math.min(5, Math.floor(+process.env.TRUST_PROXY || 0)));
const TRUST_PROXY = PROXY_HOPS > 0;
/** 玩家的网络地址。X-Forwarded-For 里只信自己的代理加上去的那一段（从右往左数）：左边那些是客户端自己想写什么就写什么的 */
function clientIp(req) {
  if (TRUST_PROXY) { const parts = String(req.headers['x-forwarded-for'] || '').split(',').map((x) => x.trim()).filter(Boolean); const ip = parts[parts.length - PROXY_HOPS] || parts[0]; if (ip) return ip; }
  return req.socket.remoteAddress || '';
}
const perIp = new Map();
// 同一个网络一小时内最多新建多少个游客账号（防止脚本刷号把数据库撑爆）
const MAX_NEW_PER_IP = +(process.env.MAX_NEW_PER_IP || 30);
const newByIp = new Map();
function mayCreate(ip) {
  const h = Math.floor(now() / 3600e3); const r = newByIp.get(ip);
  if (!r || r.h !== h) { if (newByIp.size > 20000) newByIp.clear(); newByIp.set(ip, { h, n: 1 }); return true; }
  return ++r.n <= MAX_NEW_PER_IP;
}
const wss = new WebSocketServer({
  server: http, maxPayload: 600 * 1024,
  verifyClient: (info, done) => {
    if (ORIGINS.length && !ORIGINS.includes(info.origin)) return done(false, 403, 'origin not allowed');
    if (wss.clients.size >= MAX_TOTAL) return done(false, 503, 'server full');
    // 只有明确放在反向代理后面（TRUST_PROXY=1）时才信 X-Forwarded-For；否则这个头谁都能伪造，按 IP 的限制就形同虚设
    const ip = clientIp(info.req);
    if ((perIp.get(ip) || 0) >= MAX_PER_IP) return done(false, 429, 'too many connections');
    info.req.clientIp = ip; done(true);
  },
});

wss.on('connection', (ws, req) => {
  const ip = req.clientIp || ''; perIp.set(ip, (perIp.get(ip) || 0) + 1); ws.ip = ip;
  ws.alive = true; ws.on('pong', () => { ws.alive = true; });
  // 连上 10 秒还没登录就断开
  const helloTimer = setTimeout(() => { if (!ws.uid) ws.close(4008, 'hello timeout'); /* 4001 专门留给“钥匙不对”。超时、注册被限流用别的代码，客户端会过一会儿自己重连 */ }, 10000);
  ws.on('close', () => { clearTimeout(helloTimer); const n = (perIp.get(ip) || 1) - 1; if (n <= 0) perIp.delete(ip); else perIp.set(ip, n); });
  let chatQueue = Promise.resolve(), waitingChats = 0;
  ws.on('message', (raw) => {
    /* 已经在关的连接（被封号、被请下线）不再处理它发来的东西：关连接要等对方回话，最长拖 30 秒，这期间它还能接着发 */
    if (ws.readyState !== 1) return;
    let m; try { m = JSON.parse(raw.toString()); } catch { return; }
    if (!m || typeof m.t !== 'string') return;
    try {
      if (m.t === 'admin') {
        // 口令不对、或者这个地址被锁了：一律当没看见（同一条连接连错几次会被断开，同一个地址连错几次会被锁一阵）
        void adminApi.handle(ws, m).then(ok => { if (ok) clearTimeout(helloTimer); })
          .catch(() => console.error('Admin request failed'));
        return;
      }
      if (m.t === 'hello') {
        if (ws.uid) return;
        // 维护中：谁都先不让进（管理通道不受影响）
        if (db.config.maintenance) { send(ws, { t: 'err', code: 'maintenance', msg: db.config.maintenanceMsg || 'Server maintenance in progress. Come back in a bit' }); try { ws.close(4010, 'maintenance'); } catch { /* 已断开 */ } return; }
        // 游客身份：客户端自己生成并保存 id + 密钥；服务器只存密钥的哈希
        let u = db.users[m.id];
        if (u && !accounts.unlock(u, sha(m.secret))) { /* 最初那把钥匙，或者邮箱登录时加进来的某一把（u.keys），都认 */ err(ws, 'Identity check failed. Please reset your account in Settings'); try { ws.close(4001, 'bad secret'); } catch { /* 已断开 */ } return; }
        if (u && u.banned) { err(ws, 'This account has been suspended'); try { ws.close(4003, 'banned'); } catch { /* 已断开 */ } return; }
        if (!u) {
          if (typeof m.secret !== 'string' || m.secret.length < 16 || m.secret.length > 128) return err(ws, 'Your game version is out of date');
          if (db.config.noNewUsers) return err(ws, 'New sign-ups are closed for now. Come back in a few days');
          if (!mayCreate(ws.ip || '')) return err(ws, 'Too many new accounts from this network. Try again in an hour');
          const id = rid(6); let no; do { no = String(10000000 + Math.floor(Math.random() * 89999999)); } while (Object.values(db.users).some((x) => x.no === no));
          const c = checkName(m.name || ''); /* 建号时带的名字和改名走同一套规则：不然在这里起一个「官方客服」，之后改名时又会因为“和现在的一样”被放过去 */
          stat('new');
          u = db.users[id] = { id, no, hash: sha(m.secret), name: c.ok && c.text ? c.text : 'Newcomer' + no.slice(-4), look: 0, friends: [], reqIn: [], blocked: [], unread: {}, created: now() };
          save();
        }
        const prevLast = u.last || 0; ws.uid = u.id; ws.scene = 'map'; u.last = now(); /* prevLast：上次下线（或上次上线）的时刻，下面算“你不在的时候”用 */
        { const d = torontoDay(); if (u.lastDay !== d) { u.lastDay = d; stat('active'); } } /* 今天第一次上线：算一个活跃 */
        if (!socks.has(u.id)) socks.set(u.id, new Set()); socks.get(u.id).add(ws);
        const d = dayKey(); for (const [k, v] of activeToday) if (v !== d) activeToday.delete(k); activeToday.set(u.id, d);
        send(ws, { t: 'welcome', views: db.gameViews, plotOwners: publicDeeds(), giftInbox: true, me: pub(u), online: socks.size, today: activeToday.size, rooms: ROOMS, hasSave: !!u.save, saveAt: saveAtOf(u), saveMins: u.save ? +u.save.mins || 0 : 0, /* 云端那份的版本号和游戏分钟数：客户端拿它和自己记着的版本号比 */ acct: accounts.view(u) /* 邮箱开没开通、绑的是哪个（打了码）、几台设备 */, ad: adNow(), notice: adminApi.activeNotice(), promos: promos.view() });
        // 不在线的时候管理员留的话：现在送到，送完就清
        if (u.inbox?.length) { for (const n of u.inbox) send(ws, { t: 'notice', notice: n }); u.inbox = []; save(); }
        // 你不在的时候谁来串过门、谁给你点了赞、好友发了什么喜报：三张单子都空就不发。另一台设备还连着的话不算“回来”，单子留着
        { const b = socks.get(u.id).size === 1 ? backMsg(u, db.posts, prevLast, now(), (p) => canSee(u, p)) : null; if (b) { send(ws, b); save(); } }
        sync(u); notifyFriends(u);
        return;
      }
      const u = db.users[ws.uid]; if (!u) return err(ws, 'Not signed in yet');
      /* 维护中：还留在线上的人什么都做不了（公告照样收得到），免得一边维护一边有人改数据。提示语隔 10 秒最多说一次 */
      if (db.config.maintenance) { if (now() - (ws.maintAt || 0) > 10000) { ws.maintAt = now(); send(ws, { t: 'err', code: 'maintenance', msg: db.config.maintenanceMsg || 'Server maintenance in progress. Come back in a bit' }); } return; }
      // 指向别人的字段必须是字符串。传数组进来的话，查表时会被当成字符串用，比较时却对不上，会弄出“我删了你、你没删我”这种单边状态
      // （下棋走子例外：那里的 from / to 是棋盘格子的编号，是数字）
      for (const k of m.t === 'game.move' ? ['id'] : ['id', 'to', 'with', 'from', 'gid', 'post']) if (m[k] !== undefined && typeof m[k] !== 'string') return err(ws, 'Invalid parameters');
      const kind = m.t === 'activity.play' ? 'activity' : kindOf(m.t);
      if (!allow(ws, kind) || !allowUser(u.id, kind)) return kind === 'activity' || kind === 'state' || kind === 'rtc' ? undefined : err(ws, 'You\'re going too fast. Take a breather');
      if (SPEECH.has(m.t) && (u.mutedUntil || 0) > now()) return m.t === 'profile' ? undefined : err(ws, `You're muted for another ${Math.ceil((u.mutedUntil - now()) / 60000)} minutes`);
      // 只认我们自己定义的消息类型（"__proto__"、"toString" 这类名字不算）
      const h = Object.hasOwn(handlers, m.t) ? handlers[m.t] : null;
      if (typeof h !== 'function') return;
      const dmText = m.t === 'dm' && !['voice','photo','gift'].includes(m.kind);
      const chatLimit = dmText && m.kind === 'redpacket' ? (typeof m.text === 'string' && m.text.trim() ? 400 : 0) : dmText ? 400
        : m.t === 'group.send' ? 200 : m.t === 'room' ? 120 : m.t === 'say' ? 80 : 0;
      if (!chatLimit) return h(ws,u,m);
      const checked = checkText(m.text,{max: chatLimit, chat: true, strict: m.t !== 'dm'});
      if (!checked.ok) return err(ws,checked.why);
      if (waitingChats >= 4) return err(ws,'Please wait for your previous messages.');
      waitingChats++;
      chatQueue = chatQueue.then(async () => {
        const verdict = await reviewChat(checked.text);
        if (ws.readyState !== 1 || ws.uid !== u.id || !db.users[u.id]) return;
        if (verdict !== 'allow') return err(ws, verdict === 'block' ? 'Please keep this chat appropriate.' : 'Message review is unavailable. Try again shortly.');
        if (db.config.maintenance || u.banned || u.mutedUntil > now()) return err(ws,'Chat unavailable.');
        h(ws,u,m);
      }).catch(() => err(ws,'Message could not be sent.')).finally(() => { waitingChats--; });
    } catch (e) { console.error('Error handling message', m.t, e); }
  });
  ws.on('close', () => {
    /* 这里出错没有人接着，整个服务器会退出，所以包一层 */
    try {
      vLeave(ws);
      activity.leave(ws);
      const set = socks.get(ws.uid); if (!set) return; set.delete(ws);
      if (!set.size) { socks.delete(ws.uid); const u = db.users[ws.uid]; if (u) { u.last = now(); save(); notifyFriends(u); } }
    } catch (e) { console.error('Error handling disconnect', e); }
  });
  ws.on('error', () => {});
});

// 同场景玩家位置：每 100ms 广播一次（只发给街上的人）
setInterval(() => {
  const scenes = new Map();
  /* 进了楼的人（ws.at 有门牌）不发给街上的人，自己也不再收：不然别人会看到他一直僵在门口 */
  for (const [uid, set] of socks) for (const ws of set) { if (!ws.scene || !ws.scene.startsWith('street:') || !ws.pos || ws.at) continue; if (!scenes.has(ws.scene)) scenes.set(ws.scene, []); scenes.get(ws.scene).push(ws); break; }
  for (const list of scenes.values()) {
    if (list.length < 2) { for (const ws of list) if (ws.hadPeers) { ws.hadPeers = false; send(ws, { t: 'peers', list: [] }); } continue; }
    const all = list.map((ws) => ({ id: ws.uid, name: db.users[ws.uid]?.name || '', look: db.users[ws.uid]?.look || 0, x: +ws.pos.x.toFixed(2), z: +ws.pos.z.toFixed(2), ry: +ws.pos.ry.toFixed(2), mv: ws.pos.mv, v: ws.voice ? 1 : 0, ...peerTags(db.users[ws.uid]) /* 家当里上街的几样：称号、车、几套房；是 0、是空、或者不公开就不带 */ }));
    for (const ws of list) { ws.hadPeers = true; send(ws, { t: 'peers', list: all.filter((p) => p.id !== ws.uid).slice(0, 40) }); }
  }
}, 100);
// 心跳：30 秒没回应的连接直接关掉（手机切后台、断网时常见）
setInterval(() => { for (const ws of wss.clients) { if (!ws.alive) { ws.terminate(); continue; } ws.alive = false; try { ws.ping(); } catch { /* 已断开 */ } } }, 30000);
// 在线人数：每 5 秒广播
setInterval(() => {
  { const x = (db.daily[torontoDay()] ??= { new: 0, active: 0, posts: 0, reports: 0, peak: 0 }); if (socks.size > (x.peak || 0)) { x.peak = socks.size; save(); } } /* 今天同时在线的最高人数 */
  // Include players who arrived before the doors opened and are standing still.
  if (partyPhase(now()) === 'live') for (const [id, tabs] of socks) {
    for (const ws of tabs) if (ws.readyState === 1) checkParty(ws, db.users[id]);
  }
  const m = JSON.stringify({ t: 'online', views: db.gameViews, n: socks.size, today: activeToday.size }); for (const set of socks.values()) for (const ws of set) if (ws.readyState === 1) ws.send(m); }, 5000);

// 放在反向代理后面（TRUST_PROXY=1）时默认只听本机：不然有人直连这个端口、自己编一个 X-Forwarded-For，按 IP 的限制就全废了
const HOST = process.env.HOST || (TRUST_PROXY ? '127.0.0.1' : undefined);
const socketPath = process.env.REALTIME_SOCKET;
const pollTransport = makePollTransport({socketPath, origins: ORIGINS, clientIp});
const listenOptions = socketPath ? { path: socketPath } : { port: PORT, host: HOST };
const endpoint = socketPath || `ws://localhost:${PORT}`;
http.listen(listenOptions, () => console.log(`Realtime server started at ${endpoint}  (users ${Object.keys(db.users).length}, posts ${db.posts.length}; admin console ${adminApi.enabled ? 'On' : 'off: ADMIN_TOKEN is not set'}; email ${mailer.mode === 'off' ? 'not set up' : mailer.mode === 'dev' ? 'dev mode: codes are only written to outbox.jsonl in the data folder and to this window' : 'set up'})`));

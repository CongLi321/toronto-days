// 管理后台的服务器部分：谁能进（口令和角色）、能做什么（每一个操作）、做了什么（操作日志）。
// 网页后台（/admin）和命令行工具（server/admin.mjs）走的都是这里。
//
// 首次登录使用环境变量。站长改密后仅接受私有目录中的加盐密码验证记录。
//   ADMIN_TOKEN=一串至少 16 位的随机字符           站长：什么都能做
//   MOD_TOKENS=小王:口令一,小李:口令二               管理员：处理玩家、举报和内容；不能改配置、发全服公告、删账号、做备份
// 以 dev-only- 开头的口令只给本机开发用，NODE_ENV=production 时不认。
//
// 防猜口令：同一个网络地址一小时内输错 ADMIN_LOCK_FAILS 次（默认 5），锁 ADMIN_LOCK_MINUTES 分钟（默认 15）。
// 锁着的时候新连接用对的口令也不理；已经登录成功的那条连接不受影响。
// 所有会改动数据的操作都写进操作日志：后台里看最近 3000 条（db.audit），同时一行一行追加到 data/audit.log（只加不删）。
// 管理员（不是站长）改动数据的操作有频率上限：ADMIN_MOD_OPS_PER_10MIN（默认 120），其中给玩家留言 ADMIN_MOD_NOTICES_PER_10MIN（默认 20）。
import { createHash, timingSafeEqual } from 'node:crypto';
import { adminAuth } from './adminAuth.mjs';
import { appendFile, existsSync, mkdirSync, readFileSync, readdirSync, renameSync, statSync, unlinkSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const MIN_TOKEN = 16;
const digest = (s) => createHash('sha256').update(String(s)).digest();
const int = (v, lo, hi, dflt) => { const n = Math.floor(Number(v)); return Number.isFinite(n) ? Math.max(lo, Math.min(hi, n)) : dflt; };
import { tidy } from './moderation.mjs';
import { cityDate } from './cityClock.mjs';
import { savedActivity, savedProgress } from './activity.mjs';

/** 从环境变量里读出所有能进后台的口令。返回 { creds, warn }：warn 是要打在启动日志里的提醒 */
export function readCredentials(env) {
  const creds = [], warn = []; const prod = env.NODE_ENV === 'production';
  const add = (name, token, role) => {
    if (!token) return;
    if (token.length < MIN_TOKEN) return warn.push(`The token for ${name} is shorter than ${MIN_TOKEN} characters; ignored`);
    if (prod && token.startsWith('dev-only-')) return warn.push(`${name} uses a token meant for local development only (starts with dev-only-); not accepted in production`);
    creds.push({ name, role, hash: digest(token) });
  };
  add('Owner', env.ADMIN_TOKEN || '', 'owner');
  for (const part of String(env.MOD_TOKENS || '').split(',')) {
    const i = part.indexOf(':'); if (i <= 0) continue;
    add(tidy(part.slice(0, i), 12) || 'Moderator', part.slice(i + 1).trim(), 'mod');
  }
  return { creds, warn };
}

/** 只有站长能做的操作 */
const OWNER_ONLY = new Set(['activity', 'notice.all', 'notice.del', 'post.official', 'config.set', 'words.set', 'backup', 'deluser',
  /* 敏感词表、运营开关、备份清单：管理员用不到，也不给看 */ 'config', 'words', 'backups',
  /* 广告投放里有价钱和商家的联系方式：只给站长看和改 */ 'camps', 'poster.link', 'camp.save', 'camp.del', 'camp.toggle']);
/** 只是看、不改数据的操作（不记日志） */
const READ_ONLY = new Set(['whoami', 'stats', 'presence', 'users', 'user', 'activity', 'reports', 'posts', 'post', 'audit', 'config', 'words', 'notices', 'backups', 'camps']);
export const CONFIG_DEFAULT = { maintenance: false, maintenanceMsg: '', noNewUsers: false, adOff: false, /** 空着的广告牌上写的“招租”联系方式 */ adContact: '' };

/**
 * @param ctx 实时服务器交过来的东西：数据库对象和一批现成的函数
 */
export function createAdmin(ctx) {
  const { db, save, now, rid, socks, online, send, sendTo, tellAll, muteUser, banUser, adNow, dropImage, saveFile, endLove, pub, setExtraWords, env, dataDir, dbFile, startedAt, promos, dropLive, syncUser } = ctx;
  const { creds, warn } = readCredentials(env);
  const auth = adminAuth(dataDir, creds, now, warn);
  const LOCK_FAILS = int(env.ADMIN_LOCK_FAILS, 1, 1000, 5), LOCK_MS = int(env.ADMIN_LOCK_MINUTES, 1, 24 * 60, 15) * 60000, FAIL_WINDOW = 60 * 60000;
  const MOD_OPS = int(env.ADMIN_MOD_OPS_PER_10MIN, 1, 1e6, 120), MOD_NOTES = int(env.ADMIN_MOD_NOTICES_PER_10MIN, 1, 1e6, 20);
  const fails = new Map(); // 网络地址 -> { n, first, until }

  // 老数据补齐：举报要有编号和状态；几张后台用的表要存在
  for (const r of db.reports) { r.id ??= rid(); r.status ??= 'open'; }
  db.audit ??= []; db.notices ??= []; db.words ??= []; db.daily ??= {};
  db.config = { ...CONFIG_DEFAULT, ...(db.config || {}) };
  setExtraWords(db.words);

  const findUser = (key) => db.users[key] || Object.values(db.users).find((x) => x.no === String(key)) || null;
  const nameOf = (id) => db.users[id]?.name || '';
  const brief = (x) => (x ? { id: x.id, no: x.no, name: x.name, bio: x.bio || '', banned: !!x.banned, mutedUntil: (x.mutedUntil || 0) > now() ? x.mutedUntil : 0, friends: (x.friends || []).length, created: x.created || 0, last: x.last || 0, online: online(x.id), strikes: (x.strikes || []).length } : null);
  const reportView = (r) => ({ id: r.id, t: r.t, by: nameOf(r.by) || r.by, byId: r.by, target: r.target, targetName: nameOf(r.target), reason: tidy(r.reason, 40), ref: tidy(r.ref, 200), status: r.status || 'open', handledBy: r.handledBy || '', handledAt: r.handledAt || 0, note: r.note || '' });
  const postView = (p) => ({ id: p.id, uid: p.uid, name: p.name, app: p.app, text: p.text, tag: p.tag || '', img: p.img || '', t: p.t, likes: (p.likes || []).length, comments: (p.comments || []).length, official: !!p.official });
  const noticeView = (n) => ({ id: n.id, text: n.text, t: n.t, until: n.until, by: n.by });
  /* 操作日志除了放在数据库里（最近 3000 条，后台里看），还一行一行追加到 audit.log：只加不删，谁也没法靠“多做几千个操作”把早先的记录挤掉 */
  const AUDIT_FILE = join(dataDir, 'audit.log'); let auditWarned = false;
  try { mkdirSync(dataDir, { recursive: true }); } catch { /* 写的时候会再报错 */ }
  const log = (actor, op, target, detail) => {
    const e = { t: now(), by: actor.name, role: actor.role, op, target: target || '', detail: tidy(String(detail ?? ''), 160) };
    db.audit.push(e); if (db.audit.length > 3000) db.audit.splice(0, db.audit.length - 3000); save();
    appendFile(AUDIT_FILE, JSON.stringify(e) + '\n', (err) => { if (err && !auditWarned) { auditWarned = true; console.error('Failed to write the action log to file (the log in the admin console isn\'t affected): ', err.message); } });
  };

  /** 现在挂着的全服公告（最新的一条、还没过期的） */
  const activeNotice = () => { const t = now(); const n = [...db.notices].reverse().find((x) => x.until > t); return n ? noticeView(n) : null; };
  /** 给一个玩家留一条系统消息：在线就当场送到，不在线存着等他下次上线 */
  function tellUser(u, text) {
    const notice = { id: rid(), text, t: now(), personal: true };
    if (online(u.id)) sendTo(u.id, { t: 'notice', notice });
    else { u.inbox = [...(u.inbox || []), notice].slice(-10); save(); }
  }

  // ── 备份：把当前的数据库整个另存一份到 data/backups/，只留最近 10 份 ──
  const BACKUPS = join(dataDir, 'backups');
  const listBackups = () => {
    let names = []; try { names = readdirSync(BACKUPS); } catch { return []; }
    /* 某一份看不了大小也照样列出来：以前一份出错整张清单就成了空的，旧备份不再清理，自动备份也会变成每小时一份 */
    return names.filter((f) => /^db-\d{8}-\d{6}\.json$/.test(f)).sort().reverse().map((f) => { let size = 0; try { size = statSync(join(BACKUPS, f)).size; } catch { /* 看不了 */ } return { file: f, size }; });
  };
  function backupNow() {
    mkdirSync(BACKUPS, { recursive: true });
    const d = cityDate(now()).toISOString().replace(/[-:T]/g, '').slice(0, 14); // Toronto time (server/cityClock.mjs)
    const file = `db-${d.slice(0, 8)}-${d.slice(8, 14)}.json`; const text = JSON.stringify(db);
    /* 先写到临时文件再改名：写到一半断电，不会留下一份看着像备份、其实是半截的文件 */
    const tmp = join(BACKUPS, file + '.tmp'); writeFileSync(tmp, text); renameSync(tmp, join(BACKUPS, file));
    for (const old of listBackups().slice(10)) { try { unlinkSync(join(BACKUPS, old.file)); } catch { /* 删不掉就留着 */ } }
    return { file, size: Buffer.byteLength(text) };
  }

  /** 最近一份备份超过一天（或者还没有）就补一份 */
  function backupIfStale() {
    const last = listBackups()[0]; if (last) { try { if (now() - statSync(join(BACKUPS, last.file)).mtimeMs < 23 * 3600e3) return null; } catch { /* 看不了就当没有 */ } }
    return backupNow();
  }

  /** 把一个账号连同它留下的东西全部删掉 */
  function removeUser(f) {
    const id = f.id; const touched = new Set();
    /* 语音房、棋局、派对只在内存里：趁账号还在先清掉（通知棋友的时候还要用到他的名字）。
       不清的话，别人退出语音房时服务器会去读一个已经不存在的人，整个进程会跟着出错退出 */
    dropLive(f);
    ctx.activity?.forgetHost(id);
    for (const image of f.shareCards || []) {
      if (db.shareCards) delete db.shareCards[image];
      dropImage(image);
    }
    for (const ws of [...(socks.get(id) || [])]) { send(ws, { t: 'err', msg: 'This account has been deleted' }); try { ws.close(4003, 'removed'); } catch { /* 已断开 */ } }
    socks.delete(id); /* 连接要过一会儿才真的断开，这期间不能再算他在线 */
    if (f.partner) { touched.add(f.partner); endLove(f); }
    for (const x of Object.values(db.users)) {
      if (x.id === id) continue; let hit = false;
      if ((x.friends || []).includes(id)) { x.friends = x.friends.filter((k) => k !== id); hit = true; }
      if ((x.reqIn || []).some((r) => r.from === id)) { x.reqIn = x.reqIn.filter((r) => r.from !== id); hit = true; }
      if ((x.loveIn || []).some((r) => r.from === id)) { x.loveIn = x.loveIn.filter((r) => r.from !== id); hit = true; }
      if ((x.blocked || []).includes(id)) { x.blocked = x.blocked.filter((k) => k !== id); hit = true; }
      for (const field of ['houseChats', 'textContacts']) {
        if (x[field]?.includes(id)) { x[field] = x[field].filter(uid => uid !== id); hit = true; }
      }
      if (x.homeStars?.includes(id)) x.homeStars = x.homeStars.filter(uid => uid !== id);
      if (x.unread && x.unread[id] !== undefined) { delete x.unread[id]; hit = true; }
      if (hit) touched.add(x.id);
    }
    for (const key of Object.keys(db.dms)) { const [a, b] = key.split('|'); if (a !== id && b !== id) continue; for (const msg of db.dms[key] || []) dropImage(msg.img); delete db.dms[key]; }
    if (db.close) for (const key of Object.keys(db.close)) { const [a, b] = key.split('|'); if (a === id || b === id) delete db.close[key]; }
    for (let i = db.posts.length - 1; i >= 0; i--) {
      const p = db.posts[i];
      if (p.uid === id) { dropImage(p.img); db.posts.splice(i, 1); continue; }
      p.likes = (p.likes || []).filter((k) => k !== id); p.comments = (p.comments || []).filter((c) => c.uid !== id);
    }
    /* 聊天室和群里他说过的话也一起删 */
    for (const k of Object.keys(db.rooms)) if ((db.rooms[k] || []).some((x) => x.uid === id)) db.rooms[k] = db.rooms[k].filter((x) => x.uid !== id);
    for (const g of Object.values(db.groups)) {
      if (!g.members.includes(id)) continue;
      g.members = g.members.filter((k) => k !== id); g.msgs = (g.msgs || []).filter((x) => x.uid !== id);
      if (!g.members.length) { delete db.groups[g.id]; continue; }
      if (g.owner === id) g.owner = g.members[0];
      for (const k of g.members) touched.add(k);
    }
    if (db.ad && db.ad.uid === id) { db.ad = null; tellAll({ t: 'ad', ad: null }); }
    const file = saveFile(id); if (file) { try { unlinkSync(file); } catch { /* 没有云存档 */ } }
    ctx.roommates?.forget(db.users[id]?.roommateAccount);
    ctx.meetings?.remove(id); delete db.users[id]; save();
    /* 好友、群、会话里有他的人：把最新的名单发过去，不用等他们重新登录 */
    for (const k of touched) if (db.users[k]) syncUser(db.users[k]);
  }

  /** 云存档里挑几样给后台看（不把整份存档发出去） */
  function saveSummary(u,owner) {
    if (!u.save) return null; const file = saveFile(u.id); if (!file || !existsSync(file)) return { t: u.save.t || 0 };
    try {
      const raw = readFileSync(file, 'utf8'); const s = JSON.parse(raw);
      const num = v => Number.isFinite(v) ? v : 0;
      const wealth = Object.fromEntries(['money','bank','mins','gold','gjj','loan','owed'].map(k => [k, num(s[k])]));
      wealth.car = typeof s.car === 'string' ? s.car : null;
      wealth.owns = Array.isArray(s.owns) ? s.owns.filter(id => typeof id === 'string') : [];
      wealth.plots = Array.isArray(s.plots) ? s.plots.map(p => ({ key: typeof p?.key === 'string' ? p.key : '', paid: num(p?.paid) })) : [];
      wealth.fixed = Array.isArray(s.fixed) ? s.fixed.map(f => ({ amt: num(f?.amt) })) : [];
      wealth.debt = s.debt ? { amt: num(s.debt.amt) } : null;
      wealth.stocks = Object.fromEntries(Object.entries(s.stocks || {}).map(([id,h]) => [id, { n: num(h?.n) }]));
      return { wealth, ...(owner && {activity:savedActivity(s.tally?.n),progress:savedProgress(s)}), t: u.save.t || 0, size: raw.length, day: typeof s.mins === 'number' ? Math.floor(s.mins / 1440) + 1 : 0, money: Math.round(+s.money || 0), bank: Math.round(+s.bank || 0), job: typeof s.job === 'string' ? s.job : '', home: typeof s.home === 'string' ? s.home : '' };
    } catch { return { t: u.save.t || 0 }; }
  }

  const ownerFields = u => ({
    email:ctx.ownerEmail?.(u.id) || null,location:ctx.activity?.latest(u) || null,
    ...ctx.activity?.recent(u),
  });
  const ops = {
    whoami: (m, a) => ({ name: a.name, role: a.role, startedAt }),
    presence(m,actor) {
      const players = [];
      for (const [id, connections] of socks) {
        let latest;
        for (const socket of connections) {
          if (socket.readyState === 1 && (!latest || (socket.locationUpdated || 0) >= (latest.locationUpdated || 0))) latest = socket;
        }
        if (latest) {
          const place = actor.role === 'owner' && latest.visitRecord ? ctx.activity.latest(db.users[id]) : null;
          players.push({ id, name: nameOf(id), scene: place?.scene || latest.scene || 'map',
            at: place?.at || latest.at || '', ...(place?.homeOwner && {homeOwner:place.homeOwner}), ...(place?.entry && {entry:place.entry}) });
        }
      }
      return { asOf: now(), players };
    },
    stats() {
      const t = now(), users = Object.values(db.users); const day = t - 24 * 3600e3;
      const days = Object.keys(db.daily).sort().slice(-14).map((d) => ({ d, ...db.daily[d] }));
      const mem = process.memoryUsage();
      return { users: users.length, online: socks.size, posts: db.posts.length, reports: db.reports.length, openReports: db.reports.filter((r) => (r.status || 'open') === 'open').length,
        banned: users.filter((x) => x.banned).length, muted: users.filter((x) => (x.mutedUntil || 0) > t).length,
        new24h: users.filter((x) => (x.created || 0) > day).length, active24h: users.filter((x) => (x.last || 0) > day || online(x.id)).length,
        posts24h: db.posts.filter((p) => !p.official && p.t > day).length, groups: Object.keys(db.groups).length,
        days, meetups:ctx.meetings?.stats(), roommates:ctx.roommates?.stats(), ad: adNow(), notice: activeNotice(), config: db.config,
        server: { startedAt, uptime: Math.round(process.uptime()), rss: Math.round(mem.rss / 1048576), heap: Math.round(mem.heapUsed / 1048576), node: process.version, dbSize: (() => { try { return statSync(dbFile).size; } catch { return 0; } })() } };
    },
    users(m, actor) {
      const owner = actor.role === 'owner';
      const q = tidy(m.q, owner ? 254 : 30).toLowerCase(), t = now(); let list = Object.values(db.users);
      if (q) list = list.filter((x) => x.id.toLowerCase() === q || String(x.no).includes(q) || String(x.name || '').toLowerCase().includes(q) || (owner && ctx.ownerEmail?.(x.id)?.toLowerCase().includes(q)));
      if (m.filter === 'online') list = list.filter((x) => online(x.id));
      else if (m.filter === 'banned') list = list.filter((x) => x.banned);
      else if (m.filter === 'muted') list = list.filter((x) => (x.mutedUntil || 0) > t);
      else if (m.filter === 'reported') { const open = new Set(db.reports.filter((r) => (r.status || 'open') === 'open').map((r) => r.target)); list = list.filter((x) => open.has(x.id)); }
      const key = m.sort === 'created' ? 'created' : 'last';
      list.sort((x, y) => (m.sort === 'created' ? 0 : Number(online(y.id)) - Number(online(x.id))) || (y[key] || 0) - (x[key] || 0));
      const off = int(m.offset, 0, 1e7, 0), lim = int(m.limit, 1, 50, 20);
      return { total: list.length, offset: off, list: list.slice(off, off + lim).map(u => ({ ...brief(u), ...(owner && ownerFields(u)) })) };
    },
    activity(m,a,f) { return ctx.activity.view(f); },
    user(m, a, f) {
      const against = db.reports.filter((r) => r.target === f.id);
      return { user: { ...brief(f), ...(a.role === 'owner' && ownerFields(f)) }, partner: f.partner ? nameOf(f.partner) : '', married: !!(f.partner && f.married), groups: Object.values(db.groups).filter((g) => g.members.includes(f.id)).length,
        posts: db.posts.filter((p) => p.uid === f.id).slice(-10).reverse().map(postView), reportsAgainst: against.length, reportList: against.slice(-10).reverse().map(reportView),
        reportsMade: db.reports.filter((r) => r.by === f.id).length, save: saveSummary(f,a.role === 'owner'), inbox: (f.inbox || []).length };
    },
    reports(m) {
      let list = [...db.reports].reverse();
      if (m.status === 'open' || m.status === 'done') list = list.filter((r) => (r.status || 'open') === m.status);
      const off = int(m.offset, 0, 1e7, 0), lim = int(m.n ?? m.limit, 1, 200, 30);
      return { total: list.length, offset: off, list: list.slice(off, off + lim).map((r) => ({ ...reportView(r), targetState: brief(db.users[r.target]) })) };
    },
    posts(m) {
      const q = tidy(m.q, 30).toLowerCase(); let list = [...db.posts].reverse();
      if (m.app === 'red' || m.app === 'moments') list = list.filter((p) => p.app === m.app && !p.official);
      else if (m.app === 'official') list = list.filter((p) => p.official);
      if (typeof m.uid === 'string' && m.uid) list = list.filter((p) => p.uid === m.uid);
      if (q) list = list.filter((p) => String(p.text || '').toLowerCase().includes(q) || String(p.name || '').toLowerCase().includes(q));
      const off = int(m.offset, 0, 1e7, 0), lim = int(m.limit, 1, 50, 20);
      return { total: list.length, offset: off, list: list.slice(off, off + lim).map(postView) };
    },
    post(m) { const p = db.posts.find((x) => x.id === m.post); if (!p) return { fail: 'Post not found' }; return { post: postView(p), commentList: (p.comments || []).map((c, i) => ({ i, uid: c.uid, name: c.name, text: c.text, t: c.t })) }; },
    /* 站长做的那些事（改开关、广告投放的价钱……）不给管理员看 */
    audit(m, a) { const off = int(m.offset, 0, 1e7, 0), lim = int(m.limit, 1, 100, 50); const list = [...db.audit].reverse().filter((x) => a.role === 'owner' || !OWNER_ONLY.has(x.op)); return { total: list.length, offset: off, list: list.slice(off, off + lim) }; },
    config: () => ({ config: db.config }),
    words: () => ({ words: db.words }),
    notices: () => ({ list: [...db.notices].reverse().map(noticeView), active: activeNotice()?.id || '' }),
    backups: () => ({ list: listBackups() }),

    // ── 处理玩家 ──
    ban(m, a, f) { banUser(f, true); log(a, 'ban', f.id, f.name); return { user: brief(f) }; },
    unban(m, a, f) { banUser(f, false); log(a, 'unban', f.id, f.name); return { user: brief(f) }; },
    mute(m, a, f) { const hours = int(m.hours, 1, 24 * 30, 2); muteUser(f, hours, 'Moderator action'); log(a, 'mute', f.id, `${f.name} ${hours} hours`); return { user: brief(f) }; },
    unmute(m, a, f) { f.mutedUntil = 0; save(); log(a, 'unmute', f.id, f.name); return { user: brief(f) }; },
    /** 名字不合适：改回默认的“多漂 + 枫信号后四位”，顺手清掉签名 */
    rename(m, a, f) { const old = f.name; f.name = 'Newcomer' + String(f.no).slice(-4); f.bio = '';
      /* 记下被改掉的名字：玩家的客户端每次登录都会把本机存的名字再报一遍，不记的话下次登录就改回去了 */
      if (old !== f.name) f.badNames = [...new Set([...(f.badNames || []), old])].slice(-5);
      for (const p of db.posts) if (p.uid === f.id) p.name = f.name; save(); log(a, 'rename', f.id, `${old} → ${f.name}`); tellUser(f, 'Your nickname or bio broke the rules and was reset to the default. You can set it again under "My Life" on your phone.'); return { user: brief(f) }; },
    'notice.user'(m, a, f) { const text = tidy(m.text, 200); if (!text) return { fail: 'The message is empty' }; tellUser(f, text); log(a, 'notice.user', f.id, text); return { sent: online(f.id) ? 'now' : 'inbox' }; },
    deluser(m, a, f) {
      if (String(m.confirm || '') !== String(f.no)) return { fail: 'The MapleChat ID entered to confirm doesn\'t match. Nothing was deleted' };
      const who = `${f.name} (MapleChat ID ${f.no})`; removeUser(f); log(a, 'deluser', f.id, who); return { deleted: f.id };
    },

    // ── 处理内容 ──
    delpost(m, a) {
      const i = db.posts.findIndex((p) => p.id === m.post); if (i < 0) return { fail: 'Post not found' };
      const p = db.posts[i]; if (p.official && a.role !== 'owner') return { fail: 'Only the site owner can delete official posts' };
      dropImage(p.img); db.posts.splice(i, 1); save(); log(a, 'delpost', p.uid, `${p.name}:${p.text}`); return { deleted: p.id };
    },
    delcomment(m, a) {
      const p = db.posts.find((x) => x.id === m.post); if (!p) return { fail: 'Post not found' };
      const i = int(m.i, 0, 1e6, -1), c = p.comments?.[i]; if (!c || c.t !== m.at) return { fail: 'This comment has changed. Refresh and try again' };
      p.comments.splice(i, 1); save(); log(a, 'delcomment', c.uid, `${c.name}:${c.text}`); return { deleted: true };
    },
    delad(m, a) { const had = adNow(); db.ad = null; save(); tellAll({ t: 'ad', ad: null }); if (had) log(a, 'delad', had.uid, had.text); return { removed: had ? had.text : '' }; },
    'post.official'(m, a) {
      const text = tidy(m.text, 280); if (!text) return { fail: 'The message is empty' };
      const p = { id: rid(), uid: 'npc_official', name: tidy(m.name, 12) || 'Toronto Days Official', app: m.app === 'moments' ? 'moments' : 'red', text, tag: tidy(m.tag, 16), t: now(), likes: [], comments: [], official: true };
      db.posts.push(p); save(); log(a, 'post.official', '', text); return { post: postView(p) };
    },

    // ── 处理举报 ──
    'report.done'(m, a) {
      const r = db.reports.find((x) => x.id === m.id); if (!r) return { fail: 'Report not found' };
      const note = tidy(m.note, 100); const batch = m.all ? db.reports.filter((x) => x.target === r.target && (x.status || 'open') === 'open') : [r];
      for (const x of batch) { x.status = 'done'; x.handledBy = a.name; x.handledAt = now(); x.note = note; }
      save(); log(a, 'report.done', r.target, `${nameOf(r.target) || r.target}:${note || 'Handled'}${batch.length > 1 ? ` (plus ${batch.length - 1} more)` : ''}`); return { done: batch.length };
    },
    'report.reopen'(m, a) { const r = db.reports.find((x) => x.id === m.id); if (!r) return { fail: 'Report not found' }; r.status = 'open'; r.handledBy = ''; r.handledAt = 0; save(); log(a, 'report.reopen', r.target, nameOf(r.target)); return { reopened: true }; },

    // ── 全服公告 ──
    'notice.all'(m, a) {
      const text = tidy(m.text, 200); if (!text) return { fail: 'The message is empty' };
      const n = { id: rid(), text, t: now(), until: now() + int(m.hours, 1, 24 * 30, 72) * 3600e3, by: a.name };
      db.notices.push(n); if (db.notices.length > 20) db.notices.splice(0, db.notices.length - 20); save();
      tellAll({ t: 'notice', notice: noticeView(n) }); log(a, 'notice.all', '', text); return { notice: noticeView(n), reached: socks.size };
    },
    'notice.del'(m, a) { const i = db.notices.findIndex((x) => x.id === m.id); if (i < 0) return { fail: 'Announcement not found' }; const [n] = db.notices.splice(i, 1); save(); log(a, 'notice.del', '', n.text); return { deleted: true }; },

    // ── 运营开关、敏感词、备份 ──
    'config.set'(m, a) {
      const p = m.patch && typeof m.patch === 'object' ? m.patch : {}; const before = JSON.stringify(db.config);
      for (const k of ['maintenance', 'noNewUsers', 'adOff']) if (typeof p[k] === 'boolean') db.config[k] = p[k];
      if (typeof p.maintenanceMsg === 'string') db.config.maintenanceMsg = tidy(p.maintenanceMsg, 80);
      if (typeof p.adContact === 'string') db.config.adContact = tidy(p.adContact, 40);
      save(); let kicked = 0;
      if (db.config.maintenance && m.kick) for (const set of [...socks.values()]) for (const ws of [...set]) { send(ws, { t: 'err', code: 'maintenance', msg: db.config.maintenanceMsg || 'Server maintenance in progress. Come back in a bit' }); try { ws.close(4010, 'maintenance'); kicked++; } catch { /* 已断开 */ } }
      const was = JSON.parse(before), names = { maintenance: 'Maintenance mode', noNewUsers: 'Close new sign-ups', adOff: 'Close billboard booking' };
      const changed = Object.keys(names).filter((k) => was[k] !== db.config[k]).map((k) => `${names[k]}:${db.config[k] ? 'Turn on' : 'Close'}`);
      if (was.maintenanceMsg !== db.config.maintenanceMsg) changed.push(`Maintenance message changed to "${db.config.maintenanceMsg}"`);
      if (was.adContact !== db.config.adContact) { changed.push(`Ad space contact info changed to "${db.config.adContact}"`); promos.push(true); }
      if (changed.length || kicked) log(a, 'config.set', '', `${changed.join('；') || 'No switches changed'}${kicked ? `; disconnected ${kicked} connections` : ''}`);
      return { config: db.config, kicked };
    },
    'words.set'(m, a) {
      const list = [...new Set((Array.isArray(m.list) ? m.list : []).map((w) => tidy(w, 20).replace(/\s/g, '')).filter(Boolean))].slice(0, 500);
      db.words = list; setExtraWords(list); save(); log(a, 'words.set', '', `${list.length} words in total`); return { words: list };
    },
    // ── 广告投放（能卖钱的广告位在 adslots.mjs，投放的规则在 promos.mjs） ──
    camps: () => ({ list: promos.list(), totals: promos.totals(), contact: db.config.adContact || '' }),
    'poster.link'(m, a) {
      if (!['hotpot', 'bell', 'blue-mountain'].includes(m.id) || typeof m.url !== 'string') return { fail: 'Unknown poster' };
      const value = m.url.trim();
      if (value) {
        let url;
        try { url = new URL(value); } catch { return { fail: 'Enter a valid HTTPS link' }; }
        if (url.protocol !== 'https:' || url.username || url.password || value.length > 500) return { fail: 'Use a public HTTPS link without credentials' };
      }
      const links = db.config.posterLinks ??= {};
      if (value) links[m.id] = value; else delete links[m.id];
      save(); promos.push(true); log(a, 'poster.link', m.id, value || 'Restored the scheduled link');
      return { updated: true };
    },
    'camp.save'(m, a) {
      const r = promos.put(m.camp, a.name); if (r.fail) return r;
      log(a, 'camp.save', '', `${r.created ? 'Created' : 'Edited'}: ${r.camp.adv} "${r.camp.title}", ${r.camp.slots.length} ad slots, $${r.camp.price}${r.camp.paid ? ' (paid)' : ' (unpaid)'}`); return { camp: r.camp };
    },
    'camp.del'(m, a) { const r = promos.remove(String(m.id || '')); if (r.fail) return r; log(a, 'camp.del', '', `${r.camp.adv}"${r.camp.title}"`); return { deleted: r.camp.id }; },
    'camp.toggle'(m, a) { const r = promos.toggle(String(m.id || ''), !!m.on); if (r.fail) return r; log(a, 'camp.toggle', '', `${r.camp.adv}"${r.camp.title}"${m.on ? 'Resume' : 'Pause'}`); return { camp: r.camp }; },
    backup(m, a) { const b = backupNow(); log(a, 'backup', '', `${b.file}(${Math.round(b.size / 1024)} KB)`); return { ...b, list: listBackups() }; },
  };
  /** 这些操作要先找到玩家（用 id 或枫信号） */
  const NEED_USER = new Set(['user', 'activity', 'ban', 'unban', 'mute', 'unmute', 'rename', 'notice.user', 'deluser']);

  /** 管理员（不是站长）改动数据的操作，每 10 分钟有上限：挡手滑连点，也挡拿着管理员口令刷日志、给全服的人挨个发消息 */
  const busy = new Map();
  function roomFor(actor, kind, max, t) {
    const k = actor.name + '|' + kind, w = Math.floor(t / 600000), r = busy.get(k);
    if (!r || r.w !== w) { busy.set(k, { w, n: 1 }); return true; }
    return ++r.n <= max;
  }

  /**
   * 处理一条管理消息。返回 true = 口令对、已经处理；false = 口令不对或被锁，什么都没回。
   */
  async function handle(ws, m) {
    const ip = ws.ip || '', t = now();
    /* 操作名、口令、请求编号都只认字符串。传数组进来的话，查表时会被当成字符串用（['config.set'] 查得到 config.set），
       查“是不是只有站长能做”时却对不上——管理员就能做站长的事。所以不是字符串的一律当成没有 */
    const opName = typeof m.op === 'string' ? m.op.slice(0, 40) : '', token = typeof m.token === 'string' ? m.token : '';
    const reply = (data) => send(ws, { t: 'admin', op: opName, rid: typeof m.rid === 'string' ? m.rid.slice(0, 40) : undefined, ...data });
    if (!auth.enabled) return false;
    const lock = fails.get(ip);
    /* 这个地址被锁了。已经用对的口令登录过的这条连接不受影响：不然同一个网络里谁乱输几次，就能把正在干活的人踢出去 */
    if (lock && lock.until > t && (!ws.adminCredential || !timingSafeEqual(ws.adminCredential, digest(token)))) return false;
    const actor = await auth.identify(token);
    if (!actor) {
      if (auth.isSession(token)) {
        reply({ ok: false, expired: true, msg: 'Your session ended. Sign in again.' });
        return false;
      }
      // Count concurrent attempts even when the socket closed during scrypt.
      const latest = fails.get(ip);
      const f = latest && t - latest.first < FAIL_WINDOW ? latest : { n: 0, first: t, until: 0 }; f.n++;
      if (f.n >= LOCK_FAILS) { f.until = t + LOCK_MS; f.n = 0; f.first = t; console.warn(`Admin channel: ${ip || 'unknown address'} entered the wrong token repeatedly; locked for ${Math.round(LOCK_MS / 60000)} minutes`); }
      fails.delete(ip); fails.set(ip, f);
      /* 记得太多了：先扔掉已经过期的，还多就从最早的扔起（以前是整张表清空，等于把所有被锁的地址一起放了） */
      if (fails.size > 5000) { for (const [k, v] of fails) if (v.until <= t && t - v.first >= FAIL_WINDOW) fails.delete(k); while (fails.size > 5000) fails.delete(fails.keys().next().value); }
      if (opName === 'session.open' && ws.readyState === 1) reply({ ok: false, msg: 'Could not sign in.' });
      ws.badAdmin = (ws.badAdmin || 0) + 1; if (ws.badAdmin >= 3) { try { ws.close(4004, 'bad admin token'); } catch { /* 已断开 */ } }
      return false;
    }
    /* 口令对了也不把之前的错误次数清零：不然拿着一个管理员的口令，就能一边登录一边不限次数地猜站长的口令 */
    if (ws.readyState !== undefined && ws.readyState !== 1) return false;
    ws.adminOk = true; ws.admin = actor.name; ws.adminCredential = digest(token);
    if (opName === 'session.open') {
      if (auth.isSession(token)) return false;
      const session = auth.issue(actor);
      ws.adminCredential = digest(session);
      reply({ ok: true, name: actor.name, role: actor.role, session });
      return true;
    }
    if (opName === 'session.close') {
      auth.revoke(token);
      reply({ ok: true });
      return true;
    }
    if (opName === 'password.change') {
      if (actor.role !== 'owner') { reply({ ok: false, msg: 'Only the site owner can do this' }); return true; }
      const error = await auth.change(token, m.current, m.next);
      if (error) reply({ ok: false, msg: error });
      else {
        log(actor, 'password.change', '', 'Owner password changed');
        reply({ ok: true });
      }
      return true;
    }
    const op = opName && Object.hasOwn(ops, opName) ? ops[opName] : null;
    if (!op) { reply({ ok: false, msg: 'No such action' }); return true; }
    if (OWNER_ONLY.has(opName) && actor.role !== 'owner') { reply({ ok: false, msg: 'Only the site owner can do this' }); return true; }
    if (actor.role !== 'owner' && !READ_ONLY.has(opName) && (!roomFor(actor, 'ops', MOD_OPS, t) || (opName === 'notice.user' && !roomFor(actor, 'note', MOD_NOTES, t)))) { reply({ ok: false, msg: 'Too many actions too fast. Continue in a few minutes' }); return true; }
    let f = null;
    if (NEED_USER.has(opName)) { const key = m.user ?? (opName === 'activity' ? m.id : undefined); f = typeof key === 'string' || typeof key === 'number' ? findUser(String(key)) : null; if (!f) { reply({ ok: false, msg: 'Player not found (use an id or MapleChat ID)' }); return true; } }
    try {
      const out = op(m, actor, f) || {};
      if (out.fail) reply({ ok: false, msg: out.fail }); else reply({ ok: true, ...out });
    } catch (e) { console.error('Admin action error', opName, e); reply({ ok: false, msg: 'The server hit an error handling this action. Check the server log' }); }
    return true;
  }

  return { handle, activeNotice, backupNow, backupIfStale, enabled: auth.enabled, warn, isReadOnly: (op) => READ_ONLY.has(op) };
}

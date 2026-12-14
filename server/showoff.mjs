// 「家当」在服务器这一头的规矩（2026-11-27）：别人看得到的那一份记录怎么收、给谁看、屋里和街上各带哪几样，
// 还有「你不在的时候谁来过、谁道了喜」怎么攒、怎么交回去。
// 全是纯函数：不引 node: 模块，不碰数据库和连接，服务器（index.mjs）和 app/ 的测试都能引。
// 家当是各人本机上报的游戏数值，和身家一样可以改存档伪造。这里只保证三件事：收进来的东西形状对、数不越界、不认识的键一个不留。

/** 发喜报用的话题。客户端发帖、服务器认帖，认的是同一个词 */
export const BRAG_TAG = 'Good News';
/** 「谁来过」「谁道了喜」各最多留几条；回来时好友的喜报最多带几条；离开不到这么久不算「不在」 */
export const AWAY_MAX = 20, NEWS_MAX = 5, AWAY_MIN_MS = 10 * 60000;

const HOME_RE = /^[a-z]{2,16}$/, CAR_RE = /^[a-z]{2,12}$/, TID_RE = /^[a-z0-9]{2,12}$/;
/** 只读对象自己身上的键：原型链上的东西（比如 { __proto__: { car: 'lux' } }）不算数 */
const own = (o, k) => (Object.hasOwn(o, k) ? o[k] : undefined);
/** 夹成整数：不是数、NaN、无穷大都当 0；小数去掉零头；1e308 夹到上限 */
const int = (v, hi) => { const n = typeof v === 'number' ? Math.floor(v) : NaN; return Number.isFinite(n) ? Math.max(0, Math.min(hi, n)) : 0; };
const word = (v, re) => (typeof v === 'string' && re.test(v) ? v : '');
const isObj = (x) => !!x && typeof x === 'object' && !Array.isArray(x);

/**
 * 收一份家当：只留九个键，别的丢掉。房、车、称号卡只查「长得像不像编号」，是不是真有这个编号由看的那台设备自己查表。
 * @param {unknown} x 客户端发来的东西，什么都可能是
 * @returns {{ home: string, own: 0 | 1, homes: number, plots: number, car: string, eb: number, tl: number, ach: number, tid: string }}
 */
export function cleanShow(x) {
  const o = isObj(x) ? x : {};
  return {
    home: word(own(o, 'home'), HOME_RE), own: own(o, 'own') === 1 ? 1 : 0, homes: int(own(o, 'homes'), 9), plots: int(own(o, 'plots'), 600),
    car: word(own(o, 'car'), CAR_RE), eb: int(own(o, 'eb'), 2), tl: int(own(o, 'tl'), 20), ach: int(own(o, 'ach'), 200), tid: word(own(o, 'tid'), TID_RE),
  };
}

/**
 * 这个人的「谁能看」：0 所有人 / 1 只给好友 / 2 不公开。记录里没有或者是别的值，都算 0。
 * @param {unknown} u 用户记录
 * @returns {0 | 1 | 2}
 */
export function hideOf(u) { const h = isObj(u) ? u.hide : 0; return h === 1 || h === 2 ? h : 0; }

/**
 * 处理一条 show.put：带了家当就收下（没带不动原来的，所以只改「谁能看」时不会把家当清空）；hide 只认 0 / 1 / 2，别的值不动原来的。
 * 带了 hide 或 ask 就返回要回给这台设备的 show.ok，否则返回 null。
 * @param {any} u 用户记录（会被改）
 * @param {any} m 收到的消息
 * @returns {{ t: 'show.ok', hide: 0 | 1 | 2 } | null}
 */
export function putShow(u, m) {
  if (!isObj(u) || !isObj(m)) return null;
  if (isObj(m.show)) u.show = cleanShow(m.show);
  if (m.hide === 0 || m.hide === 1 || m.hide === 2) u.hide = m.hide;
  return m.hide !== undefined || m.ask ? { t: 'show.ok', hide: hideOf(u) } : null;
}

/**
 * 能不能看这个人的家当和身家：本人总能看；所有人可见；只给好友时要是好友。
 * @param {unknown} f 被看的那个人的用户记录
 * @param {boolean} me 看的人就是本人
 * @param {boolean} friend 看的人是 TA 的好友
 * @returns {boolean}
 */
export function mayShow(f, me, friend) { if (!isObj(f)) return false; const h = hideOf(f); return !!me || h === 0 || (h === 1 && !!friend); }

/**
 * 街上每秒十次的位置流里，每个人多带的几样：tl 称号序号、c 车、h 几套房、tid 戴着的称号卡。
 * 是 0 或空就不带这个键（新玩家一个字节不多）；没报过家当、或者「谁能看」不是所有人，什么都不带。
 * @param {unknown} u 用户记录
 * @returns {{ tl?: number, c?: string, h?: number, tid?: string }}
 */
export function peerTags(u) {
  /** @type {{ tl?: number, c?: string, h?: number, tid?: string }} */
  const t = {};
  if (!isObj(u) || !isObj(u.show) || hideOf(u) !== 0) return t;
  const s = cleanShow(u.show);
  if (s.tl) t.tl = s.tl; if (s.car) t.c = s.car; if (s.homes) t.h = s.homes; if (s.tid) t.tid = s.tid;
  return t;
}

/**
 * 去别人家串门时 room.data 多带的两样：own 这间屋是不是房主自己买下的、car 房主开的车。
 * own 要家当里住的那套和这间屋对得上才算（家当是后报的，可能已经搬了家）；房主选了「不公开」时两样都是空的。
 * @param {unknown} f 房主的用户记录
 * @returns {{ own: 0 | 1, car: string }}
 */
export function roomExtra(f) {
  if (!isObj(f) || !isObj(f.show) || hideOf(f) === 2) return { own: 0, car: '' };
  const s = cleanShow(f.show), home = isObj(f.room) ? f.room.home : '';
  return { own: s.own && s.home && s.home === home ? 1 : 0, car: s.car };
}

/** 一张「谁来过」的单子里合规的那些行（记录被手改坏了也不抛错） */
const rows = (v) => (Array.isArray(v) ? v.filter((x) => isObj(x) && typeof x.id === 'string' && x.id) : []);

/**
 * 房主（或发帖的人）不在线时记一笔：visits 谁来串过门，likes 谁点了赞（k = 1 表示点的那条是喜报）。
 * 同一个人只留最新的一条（之前给喜报道过喜的，k 留着）；超过 20 条丢最老的。只记是谁、什么时候，不存帖子正文。
 * @param {any} u 被串门、被点赞的那个人的用户记录（会被改）
 * @param {'visits' | 'likes'} kind 记在哪一张单子上
 * @param {{ id: string, name?: string, t?: number, k?: unknown }} e 来的那个人
 * @returns {boolean} 记上了没有
 */
export function noteAway(u, kind, e) {
  if (!isObj(u) || (kind !== 'visits' && kind !== 'likes') || !isObj(e) || typeof e.id !== 'string' || !e.id) return false;
  const a = isObj(u.away) ? u.away : {}, list = rows(a[kind]), id = e.id.slice(0, 40), old = list.find((x) => x.id === id);
  /** @type {{ id: string, name: string, t: number, k?: 0 | 1 }} */
  const row = { id, name: String(e.name ?? '').slice(0, 20), t: Number.isFinite(e.t) ? Number(e.t) : 0 };
  if (kind === 'likes') row.k = e.k || (old && old.k) ? 1 : 0;
  u.away = { visits: rows(a.visits), likes: rows(a.likes), [kind]: [...list.filter((x) => x.id !== id), row].slice(-AWAY_MAX) };
  return true;
}

/**
 * 上线时把攒着的两张单子取走：取完就清，下次登录不会再送一遍。
 * @param {any} u 用户记录（会被改）
 * @returns {{ visits: { id: string, name: string, t: number }[], likes: { id: string, name: string, t: number, k?: 0 | 1 }[] }}
 */
export function takeAway(u) {
  const a = isObj(u) && isObj(u.away) ? u.away : {};
  const out = { visits: rows(a.visits).slice(-AWAY_MAX), likes: rows(a.likes).slice(-AWAY_MAX) };
  if (isObj(u)) delete u.away;
  return out;
}

/**
 * 上次下线以后，好友发的喜报（最新的在前，最多 5 条，正文截到 120 个字）。
 * 只要好友的、话题是喜报的、时间在上次下线之后的；官方帖不算；拉黑的人不算；离开不到十分钟、或者从来没下过线，返回空。
 * @param {unknown} posts 全部动态（db.posts，按时间从老到新）
 * @param {unknown} u 回来的这个人的用户记录
 * @param {number} since 上次下线的时间（毫秒）
 * @param {number} now 现在
 * @param {(p: any) => boolean} [see] 这条帖 TA 看不看得到（服务器传 canSee；不传就不另外筛）
 * @returns {{ id: string, uid: string, name: string, text: string, t: number }[]}
 */
export function backNews(posts, u, since, now, see) {
  if (!Array.isArray(posts) || !isObj(u) || !(since > 0) || !(now - since >= AWAY_MIN_MS)) return [];
  const friends = new Set(Array.isArray(u.friends) ? u.friends : []), blocked = new Set(Array.isArray(u.blocked) ? u.blocked : []), out = [];
  for (let i = posts.length - 1; i >= 0 && out.length < NEWS_MAX; i--) {
    const p = posts[i];
    if (!isObj(p) || p.tag !== BRAG_TAG || p.official || !(p.t > since) || typeof p.uid !== 'string' || !friends.has(p.uid) || blocked.has(p.uid) || (see && !see(p))) continue;
    out.push({ id: String(p.id ?? ''), uid: p.uid, name: String(p.name ?? '').slice(0, 20), text: String(p.text ?? '').slice(0, 120), t: p.t });
  }
  return out;
}

/**
 * 登录时要不要发一条 back：把攒着的单子取走，加上好友的喜报；三张单子都空就返回 null（什么都没发生，就什么都不弹）。
 * 返回了消息就说明用户记录被改过（单子清了），调用的人要存盘。
 * @param {any} u 用户记录（会被改）
 * @param {unknown} posts 全部动态
 * @param {number} since 上次下线的时间
 * @param {number} now 现在
 * @param {(p: any) => boolean} [see] 同 backNews
 * @returns {{ t: 'back', visits: { id: string, name: string, t: number }[], likes: { id: string, name: string, t: number, k?: 0 | 1 }[], news: { id: string, uid: string, name: string, text: string, t: number }[] } | null}
 */
export function backMsg(u, posts, since, now, see) {
  const { visits, likes } = takeAway(u), news = backNews(posts, u, since, now, see);
  return visits.length || likes.length || news.length ? { t: 'back', visits, likes, news } : null;
}

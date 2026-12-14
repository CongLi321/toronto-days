// 同屋的玩家（规格 spec-indoors 1.7、第 4 节、N7）：同一栋楼里的真人玩家画在屋里，谁在用哪件家具，同屋的人也看得见。
// 服务器那一头（谁算同屋、给什么、不给什么）和客户端收消息的规矩放在同一个文件里，两头说的是同一套话——和 where.mjs 一样两边共用。
// 全是纯函数：不引 node: 模块，不碰数据库；连接表、用户表、现在几点都由调用的人传进来，所以 app/inroom.test.ts 能拿假的连接表来测。
// Furniture activity and indoor floor positions belong to a live connection and are never saved.
// 在哪栋楼、在用哪件家具，都是各人自己报的，改过的客户端可以乱报；所以只拿来画小人，不拿来发任何东西。街坊（AI）不连服务器，永远不在这张表里。
import { AT_RE } from './where.mjs';
import { normLook } from './looks.mjs';

/** Only game-world floor coordinates and yaw may be relayed to other players. */
export function readRoomPose(value) {
  if (!value || ![value.x, value.z, value.ry].every(n => Number.isFinite(n) && Math.abs(n) <= 500)) return null;
  return { x: value.x, z: value.z, ry: value.ry };
}

/** 用家具的那个点，别人看得到多久（毫秒）：报上来 8 秒以内才给，过了就是 −1 */
export const USE_MS = 8000;
/** 点的编号只认 0–15 的整数（一间屋最多 6 个点，留了余量）；别的一律当成 −1（没在用） */
export const USE_TOP = 15;
/** 一次最多回几位同屋的人 */
export const MATES_MAX = 12;
/** 多久问一次“这栋楼里还有谁”（毫秒）：一分钟 20 次，落在服务器“其他”那一档的限流（每分钟 240 次）里 */
export const ASK_MS = 3000;
/** 一直做着的事（钓鱼：面板开着就一直坐在钓位上）隔多久再报一次（毫秒）：比 8 秒短，同屋的人那里就一直看得到他在钓位上 */
export const REFRESH_MS = 4000;
/** 屋里最多画几位别的玩家：平常 6 位，省电模式 3 位；再多的只算在顶上那句人数里，不画 */
export const MATES_SHOWN = 6, MATES_SHOWN_LITE = 3;
/** 看的人这边：别人的“在用”每被问到一次，至少再留这么久（毫秒）。比问的间隔多一秒：一直在用的人，不会在两问之间走回去又走过来 */
export const KEEP_MS = ASK_MS + 1000;

/* 账号编号长什么样（服务器发的是 8 个字的 base64url）；名字最多几个字（和街上 net.ts 收 peers 的一样） */
const ID_RE = /^[\w-]{1,40}$/, NAME_MAX = 20;
const has = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
const byId = (x, y) => (x.id < y.id ? -1 : x.id > y.id ? 1 : 0);

/**
 * 收一个点的编号：0–15 的整数原样留下，别的（小数、负数、16 以上、字符串、NaN、数组……）都是 −1。-0 收成 0。
 * @param {unknown} v
 * @returns {number}
 */
export function cleanUse(v) { return typeof v === 'number' && Number.isInteger(v) && v >= 0 && v <= USE_TOP ? v + 0 : -1; }

/**
 * 处理一条 at.use（index.mjs 的处理函数只调这一个）：记下这条连接在用第几个点、什么时候报的、报的时候在哪栋楼。
 * 记“当时的门牌”是为了：出了这栋楼、换了一栋楼，刚才那个编号就不作数（编号只在同一间屋的图纸里有意义）。
 * @param {any} ws 这条连接（会被改：use、useAt、useKey）
 * @param {unknown} i 客户端报的编号
 * @param {number} now 现在（毫秒）
 */
export function markUse(ws, i, now) { ws.use = cleanUse(i); ws.useAt = now; ws.useKey = typeof ws.at === 'string' ? ws.at : ''; }

/**
 * @typedef {{ id: string, name: string, look: number, use: number, pos?: {x:number,z:number,ry:number} }} Mate 同屋的一位：账号编号、名字、形象编码、在用第几个点（没在用是 −1）
 */
/**
 * 这栋楼里还有谁（at.peers 的 list）：和提问的人同一个场景、同一个门牌的别的账号。
 * - 一个账号算一次：开了几个页面都只出现一次；有一条连接在这栋楼里就算在，几条都在的，用最近报过“在用”的那一条。提问的人自己不在表里。
 * - 互相拉黑的不给（谁拉黑谁都一样，两边都看不到对方）；用户表里没有的连接不算。人数那句话（scene.counts）照算，不归这里管。
 * - use：只在 8 秒以内报的、而且报的时候的门牌还等于他现在的门牌，才给那个编号；不然是 −1。
 * - 按账号编号排好再截到 max 个：同一时刻谁来问，截掉的都是同几位。
 * - 提问的人自己不在楼里（这条连接没有门牌）：空表。
 * @param {Map<string, Iterable<any>>} socks 账号 → 这个账号的几条连接（index.mjs 的 socks）
 * @param {Record<string, any>} users 用户表（db.users）
 * @param {any} ws 提问的那条连接（uid、scene、at）
 * @param {number} now 现在（毫秒）
 * @param {number} [max] 最多几位，默认 12
 * @returns {Mate[]}
 */
export function roomMates(socks, users, ws, now, max = MATES_MAX) {
  const at = ws && typeof ws.at === 'string' && AT_RE.test(ws.at) ? ws.at : '';
  if (!at || !socks || !users || typeof users !== 'object') return [];
  const me = String(ws.uid || ''), scene = String(ws.scene || 'map'), meU = has(users, me) ? users[me] : null;
  const mine = meU && Array.isArray(meU.blocked) ? meU.blocked : [], out = [];
  for (const [uid, set] of socks) {
    if (uid === me || !has(users, uid)) continue;
    const u = users[uid]; if (!u || typeof u !== 'object') continue;
    if (mine.includes(uid) || (Array.isArray(u.blocked) && u.blocked.includes(me))) continue;
    let here = false, use = -1, best = -Infinity, pos;
    for (const o of set || []) {
      if (!o || String(o.scene || 'map') !== scene || o.at !== at) continue;
      here = true; if (o.roomPose) pos = o.roomPose;
      const t = typeof o.useAt === 'number' ? o.useAt : NaN, i = cleanUse(o.use);
      if (i >= 0 && o.useKey === at && now - t >= 0 && now - t <= USE_MS && t > best) { best = t; use = i; }
    }
    if (here) out.push({ id: uid, name: String(u.name || '').slice(0, NAME_MAX), look: normLook(u.look), use, ...(pos && {pos}) });
  }
  out.sort(byId);
  return out.slice(0, Number.isFinite(max) ? Math.max(0, Math.floor(max)) : MATES_MAX);
}

/**
 * 回给提问的人的那一整条 at.peers（index.mjs 的 at.who 只调这一个）：at 是他现在的门牌（不在楼里是空的），list 见 roomMates。
 * @param {Map<string, Iterable<any>>} socks
 * @param {Record<string, any>} users
 * @param {any} ws
 * @param {number} now
 * @returns {{ t: 'at.peers', at: string, list: Mate[] }}
 */
export function peersMsg(socks, users, ws, now) {
  const at = ws && typeof ws.at === 'string' && AT_RE.test(ws.at) ? ws.at : '';
  return { t: 'at.peers', at, list: at ? roomMates(socks, users, ws, now) : [] };
}

// ── 下面是客户端用的（app/Roomies.tsx）：收消息、接着演、站哪、头上写什么、该不该问、该报什么 ──

/**
 * @typedef {{ i: number, start: number, until: number }} Act 看的人这边：这位在第几个点上，从什么时候做到什么时候（Date.now 的毫秒），和 roomUi.ts 的 Doing 一个样子
 */
/**
 * @typedef {Mate & { act: Act | null }} Seen 收下来的一位，带着他在用家具的那一段
 */
/**
 * 看的人这边，一位同屋的人“在用哪件家具”怎么接着演。服务器 3 秒才回一次，只说“现在在用第几个”，不说用了多久：
 * - 回的是 −1：手上这一段照旧演完（走过去、做、走回来），不硬切；演完很久了（超过 8 秒）就扔掉。
 * - 还是同一个点、这一段还没演完：接着做，至少再留 KEEP_MS（一直坐在钓位上的人，两问之间不会走回去）。
 *   一件 6 秒的事，服务器给 8 秒，所以别人那里大约看到 8–10 秒。
 * - 换了一个点，或者上一段已经演完了还报着这个点（是新做的一次）：从现在起重新走过去，演 USE_MS。
 * @param {Act | null} prev
 * @param {number} use 服务器回的编号（已经洗过）
 * @param {number} now
 * @returns {Act | null}
 */
export function stepUse(prev, use, now) {
  if (use < 0) return prev && now - prev.until < USE_MS ? prev : null;
  if (prev && prev.i === use && now < prev.until) return { i: use, start: prev.start, until: Math.max(prev.until, now + KEEP_MS) };
  return { i: use, start: now, until: now + USE_MS };
}

/**
 * 收一条 at.peers。问的是哪栋楼（at）就只认那栋楼的回话：出了门、换了楼以后才到的旧回话，返回 null（手上的表不动）。
 * 每一位都重新洗一遍：编号只认像账号编号的字、不能是自己、拉黑的不要（服务器已经筛过；这边刚拉黑、下一次回话还没到的那几秒也不画）、
 * 同一个人只留一次；名字最多 20 个字，形象按 looks.mjs 的规矩洗，点的编号按 cleanUse；按账号编号排好，最多 12 位。
 * @param {unknown} m 收到的消息
 * @param {string} at 我问的时候在哪栋楼（门牌）
 * @param {string} me 我自己的账号编号
 * @param {readonly string[]} blocked 我拉黑的人
 * @param {readonly Seen[]} prev 手上那张表（各人在用家具的那一段接着演）
 * @param {number} now
 * @returns {Seen[] | null}
 */
export function takeMates(m, at, me, blocked, prev, now) {
  if (!m || typeof m !== 'object' || typeof at !== 'string' || !AT_RE.test(at)) return null;
  const o = /** @type {Record<string, unknown>} */ (m);
  if (o.at !== at) return null;
  const list = Array.isArray(o.list) ? o.list : [], seen = new Set(), out = [], no = Array.isArray(blocked) ? blocked : [];
  for (const x of list) {
    if (!x || typeof x !== 'object' || Array.isArray(x)) continue;
    const id = typeof x.id === 'string' && ID_RE.test(x.id) ? x.id : '';
    if (!id || id === me || seen.has(id) || no.includes(id)) continue;
    seen.add(id);
    const use = cleanUse(x.use), was = (Array.isArray(prev) ? prev : []).find((p) => p.id === id);
    const pos = readRoomPose(x.pos);
    out.push({ id, name: typeof x.name === 'string' ? x.name.trim().slice(0, NAME_MAX) : '', look: normLook(x.look), use, ...(pos && { pos }), act: stepUse(was ? was.act : null, use, now) });
  }
  out.sort(byId);
  return out.slice(0, MATES_MAX);
}

/**
 * 屋里画哪几位、各站哪个空位：自己永远站第 0 个空位（门这一侧的前排，RoomSpots.tsx 的老规矩），别的人按账号编号依次站第 1、2、3……个。
 * 画几位 = 表里的人数、上限 cap（平常 6、省电 3）、空位数减一，三个里最小的。多出来的人只算在顶上那句人数里，不画。
 * @template {{ id: string }} T
 * @param {readonly T[]} list 已经按账号编号排好的
 * @param {number} slots 这间屋给得出几个空位（visitorSpots 的个数，含自己那个）
 * @param {number} cap 最多画几位
 * @returns {(T & { home: number })[]}
 */
export function seatMates(list, slots, cap) {
  const all = Array.isArray(list) ? list : [], n = Math.max(0, Math.min(all.length, Math.floor(cap) || 0, (Math.floor(slots) || 0) - 1));
  return all.slice(0, n).map((p, k) => ({ ...p, home: k + 1 }));
}

/**
 * 该不该问“这栋楼里还有谁”：连着、在一栋有门牌的楼里、服务器报回来这栋楼的在线玩家 ≥ 2。只有自己、没连上、买下的小楼（没有门牌）：一句都不多问。
 * @param {boolean} online
 * @param {string} at 门牌
 * @param {Readonly<Record<string, number>> | null | undefined} counts net.ts 的 roomCounts（服务器按账号数的真人）
 * @returns {boolean}
 */
export function askMates(online, at, counts) {
  if (!online || typeof at !== 'string' || !AT_RE.test(at) || !counts || typeof counts !== 'object' || !has(counts, at)) return false;
  const n = counts[at]; return Number.isInteger(n) && n >= 2;
}

/**
 * 自己这边：roomUi.ts 的 doing 一变，该报给服务器的编号（at.use 的 i）。
 * 正在做着：报这个点；一直做着的那种（钓鱼：做的时长超过 doMs）提前停了：报 −1，同屋的人不用再等 8 秒才看到人走开；别的情形不报（null）。
 * @param {{ i: number, start: number, until: number } | null | undefined} doing
 * @param {number} now
 * @param {number} doMs 一件事平常做多久（roomUi.ts 的 DO_MS）
 * @returns {number | null}
 */
export function tellUse(doing, now, doMs) {
  if (!doing) return null;
  if (doing.until > now) return cleanUse(doing.i);
  return doing.until - doing.start > doMs ? -1 : null;
}

/**
 * 别的玩家头上那块名字牌上的字：在用家具的时候名字后面带那件事的图标（「阿明 · 🎤」），平常只有名字；名字是空的写「在线玩家」。
 * @param {string} name
 * @param {string} [icon]
 * @returns {string}
 */
export function mateTag(name, icon) { const n = name || 'Online player'; return icon ? `${n} · ${icon}` : n; }

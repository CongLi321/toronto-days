// 分享的次数统计（纯函数，不碰数据库、不发消息）。
//
// 玩家把一张卡存成图片时，客户端发一条 { t: 'share.log', how, kind }。服务器只想知道“今天这个功能被用了多少次”，
// 所以这里只算出“今天要加一的那几项的名字”，交给 index.mjs 里现成的 stat(k) 去加。
// 不记是谁、不记发到哪、不存图、不回消息：发不发图是玩家自己的事，我们只数次数。
// 长按保存在网页里看不见，'hold' 只是“长按过”，不等于存了；这组数是下限，不是准数。

/** 怎么用的：open 打开面板、save 点了保存图片、hold 长按了图、sys 系统分享成功、copy 点了复制文案 */
export const SHARE_HOW = ['open', 'save', 'hold', 'sys', 'copy'];
/** 六种卡：出身签、成就、梦想达成、大事记、留影、渔获 */
export const SHARE_KINDS = ['origin', 'ach', 'dream', 'life', 'photo', 'fish'];
/** 每个玩家每天最多记这么多次：挡住一个人挂着手刷，把后台的数刷得没法看（挡不住开很多号，所以这组数只当参考） */
export const SHARE_DAILY_CAP = 30;

/**
 * 这条消息今天要给哪几项加一。不认的消息、今天已经记满的玩家，返回空数组。
 * 记下来的那一次会写在 u.sh = { d: 哪一天, n: 今天记了几次 } 上；不算数的消息不占名额。
 * @param {{ sh?: { d: string, n: number } }} u 发消息的玩家（服务器上的那份记录）
 * @param {{ how?: unknown, kind?: unknown }} m 收到的消息
 * @param {string} day 今天是哪一天（index.mjs 的 torontoDay()，如 2026-11-27）
 * @returns {string[]} 如 ['sh_open', 'shk_ach']、['sh_save']、[]
 */
export function shareStats(u, m, day) {
  if (!u || typeof u !== 'object' || !m || typeof m !== 'object' || typeof day !== 'string' || !day) return [];
  /* 一定先看是不是字符串：数组 ['save'] 拼进名字里会变成 'sh_save'，'__proto__' 这类名字也只有对着名单查才挡得住 */
  const how = m.how; if (typeof how !== 'string' || !SHARE_HOW.includes(how)) return [];
  const sh = u.sh, n = sh && typeof sh === 'object' && sh.d === day && Number.isFinite(sh.n) && sh.n > 0 ? Math.floor(sh.n) : 0; /* 换了一天、或者记录坏了，都从零数起 */
  if (n >= SHARE_DAILY_CAP) return [];
  u.sh = { d: day, n: n + 1 };
  const out = ['sh_' + how];
  /* 哪种卡只在打开面板时记一次：同一张卡接着保存、复制，不重复算成“又看了一种卡”。卡的种类不认得，打开照样算，只是不记种类 */
  if (how === 'open' && typeof m.kind === 'string' && SHARE_KINDS.includes(m.kind)) out.push('shk_' + m.kind);
  return out;
}

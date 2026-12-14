// 一辈子的累计数（2026-11-27）。存档里只为成就卡加这一个字段 tally，里面三样：
//   n    —— 累计数，只增不减：上了几个班、清了几天今日任务、每样东西吃过几次、每扇门进过几次……
//   at   —— 每张成就卡是哪天拿到的
//   wear —— 戴着哪张卡给的称号
// 以后别的地方要多数一样东西（钓了几条鱼、年度卡上的数），在那个动作的行尾加一句 tallyUp 就行，不用再给存档开第二个字段。
// 这个文件只引一样东西：the city clock's offset (server/cityClock.mjs, pure arithmetic, imports nothing itself)：store.ts 引它不会成环，测试、别的纯逻辑文件也都能直接引。
import { torontoOffsetMin } from '../server/cityClock.mjs';

// 每一类键都有上限：存档要传到云端，超过 80,000 个字符服务器会不声不响地丢掉，不能让哪一个数把它撑大。

export interface Tally {
  /** 累计数，只增不减。键：'shift' 上了几个班；'clear' 清了几天今日任务；'eat:<FOODS 的 id>' 这样东西吃过几次；'in:<片区>:<场所>' 这扇门进过几次 */
  n: Record<string, number>;
  /** 每张成就卡哪天拿到的：[游戏里第几天（从 0 数）, 现实里的北京日期，如 20261127]。这一版以前拿到的卡没有记录，不补、不编 */
  at: Record<string, [number, number]>;
  /** 戴着哪张卡给的称号（卡的 id）；空 = 用按经验升的称号 */
  wear: string;
}
export const TALLY0 = (): Tally => ({ n: {}, at: {}, wear: '' });

/** 带前缀的键，每一类最多记几个不同的（吃的 120 种、门 240 扇、鱼 40 种） */
export const TALLY_CAP: Record<string, number> = { eat: 120, in: 240, fish: 40 };
/** 不带前缀的键（'shift'、'clear' 这种固定的词），加上前缀不在上面那张表里的键，一共最多 40 个 */
export const TALLY_PLAIN = 40;
/** n 里最多能有几个键：各类上限加起来（现在是 440） */
export const TALLY_KEYS_MAX = Object.values(TALLY_CAP).reduce((a, b) => a + b, TALLY_PLAIN);
/** 一个键最多 40 个字符（游戏里最长的是 'in:片区:场所'，现在 29 个字符） */
export const TALLY_KEY_LEN = 40;
/** 一个数最多记到 99,999：一个班是两分钟，这个数够不间断上四个多月的班；到了顶就停在这里，存档里每个数不超过五位 */
export const TALLY_TOP = 99999;
/** at 里最多记 200 张卡的日期（现在一共 57 张，以 ACHIEVEMENTS.length 为准） */
export const TALLY_AT_MAX = 200;

const ID = /^[a-z0-9]{2,12}$/;
const isObj = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v);
/* 只认对象自己身上的键。存档读回来是普通对象，'constructor' 这种名字会查到原型上的函数：不这样查，它就成了“已经记过的键”。 */
const own = (o: object, k: string): boolean => Object.prototype.hasOwnProperty.call(o, k);
const isCount = (v: unknown): v is number => typeof v === 'number' && Number.isInteger(v) && v >= 0 && v <= TALLY_TOP;
const count = (v: unknown): number => (isCount(v) ? v : 0);
const ymdOk = (v: unknown): v is number => typeof v === 'number' && Number.isInteger(v) && v >= 20000101 && v <= 99991231 && Math.floor(v / 100) % 100 >= 1 && Math.floor(v / 100) % 100 <= 12 && v % 100 >= 1 && v % 100 <= 31;
/** 这个键归哪一类：冒号前面那一段在 TALLY_CAP 里就是那一类，别的都归“不带前缀的”那 40 个里 */
const kindOf = (key: string): string => { const i = key.indexOf(':'), p = i > 0 ? key.slice(0, i) : ''; return p && own(TALLY_CAP, p) ? p : ''; };
const capOf = (kind: string): number => (kind ? TALLY_CAP[kind] : TALLY_PLAIN);
/* 拿到的不像一份累计数（比如手搭的存档里根本没有这个字段）：当成空的，不让“吃一顿饭”“进一扇门”这种最平常的动作抛错。 */
const sane = (t: unknown): Tally => (isObj(t) && isObj(t.n) && isObj(t.at) && typeof t.wear === 'string' ? (t as unknown as Tally) : TALLY0());

/** 某个数加上 by（默认 1）。返回新的一份，原来那份不动。
 *  这几种情形原样返回：by 不是正整数；键是空的或者超过 40 个字符；这一类已经记满了、来的又是个新键；这个数已经到顶。 */
export function tallyUp(t: Tally, key: string, by = 1): Tally {
  const b = sane(t);
  if (typeof key !== 'string' || !key || key.length > TALLY_KEY_LEN || !Number.isInteger(by) || by < 1) return b;
  const had = own(b.n, key), cur = had ? count(b.n[key]) : 0;
  if (!had) { const kind = kindOf(key); let used = 0; for (const k of Object.keys(b.n)) if (kindOf(k) === kind) used++; if (used >= capOf(kind)) return b; }
  if (cur >= TALLY_TOP) return b;
  return { ...b, n: { ...b.n, [key]: Math.min(TALLY_TOP, cur + by) } };
}
/** 记下一张成就卡是哪天拿到的：day 是游戏里第几天（从 0 数），ymd 是现实里的北京日期（cityYmd 给的）。
 *  已经记过的不覆盖（日期是第一次的）；id 不合规矩、日期不像日期、已经记了 200 张：原样返回——宁可这张卡没有日期，也不往存档里写一个读档时过不了校验的数。 */
export function tallyGot(t: Tally, id: string, day: number, ymd: number): Tally {
  const b = sane(t);
  if (typeof id !== 'string' || !ID.test(id) || own(b.at, id)) return b;
  if (typeof day !== 'number' || !Number.isFinite(day) || !ymdOk(ymd) || Object.keys(b.at).length >= TALLY_AT_MAX) return b;
  const when: [number, number] = [Math.max(0, Math.min(TALLY_TOP, Math.floor(day))), ymd];
  return { ...b, at: { ...b.at, [id]: when } };
}
/** 戴上某张卡给的称号（传卡的 id），传空就是摘下。id 只认两到十二个小写字母或数字；这张卡拿没拿到、有没有称号，由调用的人先查（achCards.ts 的 wornId 显示时还会再查一遍）。 */
export function tallyWear(t: Tally, id: string): Tally {
  const b = sane(t);
  if (typeof id !== 'string' || !(id === '' || ID.test(id)) || b.wear === id) return b;
  return { ...b, wear: id };
}
/** 某个数现在是多少（没记过就是 0） */
export const tallyN = (t: Tally, key: string): number => { const b = sane(t); return own(b.n, key) ? count(b.n[key]) : 0; };
/** 某一类里记过哪些：'eat' → 所有 'eat:…' 键的后半截。只算真的发生过的（数是 0 的不算） */
export const tallyKinds = (t: Tally, prefix: string): string[] => { const b = sane(t), p = prefix + ':'; return Object.keys(b.n).filter((k) => k.startsWith(p) && k.length > p.length && count(b.n[k]) > 0).map((k) => k.slice(p.length)); };
/** 某张卡是哪天拿到的：[游戏里第几天, 北京日期]；没有记录（这一版以前拿到的，或者根本没拿到）是 null */
export const tallyAt = (t: Tally, id: string): [number, number] | null => {
  const b = sane(t), a: unknown = own(b.at, id) ? b.at[id] : null; if (!Array.isArray(a) || a.length !== 2) return null;
  const day: unknown = a[0], ymd: unknown = a[1]; return isCount(day) && ymdOk(ymd) ? [day, ymd] : null;
};

/** 读档校验：三样都在；n 里的数都是 0 到 99,999 的整数，键不超过 40 个字符，每一类的键数不超上限；at 里的 id 合规矩、日期像日期、不超过 200 张；wear 是空的或者一个合规矩的 id。
 *  有一处不对就整个不要（store.ts 的 cleanSave 会换成空的累计数），不去猜哪一半还能用。 */
export function tallyOk(v: unknown): v is Tally {
  if (!isObj(v)) return false;
  const n = v.n, at = v.at, wear = v.wear;
  if (!isObj(n) || !isObj(at) || typeof wear !== 'string' || !(wear === '' || ID.test(wear))) return false;
  const keys = Object.keys(n); if (keys.length > TALLY_KEYS_MAX) return false;
  const used: Record<string, number> = Object.create(null);
  for (const k of keys) {
    if (!k || k.length > TALLY_KEY_LEN || !isCount(n[k])) return false;
    const kind = kindOf(k); used[kind] = (used[kind] || 0) + 1; if (used[kind] > capOf(kind)) return false;
  }
  const ids = Object.keys(at); if (ids.length > TALLY_AT_MAX) return false;
  for (const id of ids) { const a = at[id]; if (!ID.test(id) || !Array.isArray(a) || a.length !== 2 || !isCount(a[0]) || !ymdOk(a[1])) return false; }
  return true;
}

/** 现实里的多伦多日期 (the date in Toronto, daylight saving included)，写成一个八位数（20261127）。加上多伦多的时差再按世界时取年月日：不看设备的时区。不是正常的时间戳就返回 0。 */
export const cityYmd = (ms: number): number => {
  if (typeof ms !== 'number' || !Number.isFinite(ms)) return 0;
  const d = new Date(ms + torontoOffsetMin(ms) * 60000), y = d.getUTCFullYear(); if (!Number.isFinite(y)) return 0;
  return y * 10000 + (d.getUTCMonth() + 1) * 100 + d.getUTCDate();
};

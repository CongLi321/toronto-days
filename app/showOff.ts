// 「家当」：别人看得到的那一份（2026-11-27）。住哪、是不是自己的房、名下几套、几栋小楼、什么车、电鸡、称号、成就张数。
// 全是从存档里现成的字段算出来的，不加存档字段；不带枫信号、不带钱数、不带出身（出身由服务器抽了以后另外带，本机报的作不了证）。
// 这里只做算术和拼字：怎么发给服务器在 loopNet.ts，服务器那一头的规矩在 server/showoff.mjs。不引 store.ts。
// 规矩：家当和身家一样是各人本机上报的游戏数值，界面上要写明，对外不写名次。
// 2026-11-28 主人改了规矩：300 位居民也像玩家一样玩（residentLife.ts），他们的家当由 showOfLife 按同样的九个键算出来，不经过服务器。
import { achTitle } from './achTitles';
import { CAR_MODELS } from './carModels';
import { CARS, HOMES, TITLES } from './data';
import { BUYABLE } from './homeGoal';

/** 别人看得到的那一份。正好九个键，服务器（cleanShow）也只留这九个 */
export interface Show {
  /** 现在住的那套（HOMES 的编号） */ home: string;
  /** 住的这套是不是自己买下的 */ own: 0 | 1;
  /** 名下几套房 */ homes: number;
  /** 大地图上的小楼几栋 */ plots: number;
  /** 开的车（CARS 的编号），没有是空的 */ car: string;
  /** 电鸡：0 没有 1 没上牌 2 上了牌（先带上，街上还不画） */ eb: number;
  /** 经验称号是 TITLES 里的第几个 */ tl: number;
  /** 成就张数 */ ach: number;
  /** 戴着的称号卡的 id（achTitles.ts），没戴是空的。传的是 id 不是字：玩家敲的字到不了别人的屏幕 */ tid: string;
}

/** 五档车的颜色（和 RideScene.tsx 里赶路时那辆方块车一样）。2026-11-28: every model's paint comes from carModels.ts (the showroom draws the same colour) */
export const CAR_COLOR: Record<string, string> = Object.fromEntries(Object.entries(CAR_MODELS).map(([id, m]) => [id, m.color]));
/** 主页上家当那一行下面的小字 */
export const SHOW_NOTE = 'Like net worth, your stuff is a game number reported from each player\'s own device. It\'s just for fun.';

const isObj = (x: unknown): x is Record<string, unknown> => !!x && typeof x === 'object' && !Array.isArray(x);
/** 只读对象自己身上的键（别人发来的东西，原型链上的不算数） */
const own = (o: Record<string, unknown>, k: string): unknown => (Object.hasOwn(o, k) ? o[k] : undefined);
/** 夹成 0 到 hi 的整数：不是数、NaN、无穷大都当 0 */
const int = (v: unknown, hi: number): number => { const n = typeof v === 'number' ? Math.floor(v) : NaN; return Number.isFinite(n) ? Math.max(0, Math.min(hi, n)) : 0; };
/** 表里真有这个编号才留（'constructor'、'__proto__' 这种靠原型才查得到的不算） */
const known = (v: unknown, table: object): string => (typeof v === 'string' && Object.hasOwn(table, v) ? v : '');
const TL_MAX = TITLES.length - 1, HOMES_MAX = BUYABLE.length, PLOTS_MAX = 600, ACH_MAX = 200;

/** 把九样东西收拾成合规的一份：不认识的房、车、称号卡变成空的，数字夹住。自己算的和别人发来的都过这一道，所以两头永远对得上 */
function tidy(o: Record<string, unknown>): Show {
  const home = known(own(o, 'home'), HOMES);
  return {
    home, own: home && own(o, 'own') === 1 ? 1 : 0, homes: int(own(o, 'homes'), HOMES_MAX), plots: int(own(o, 'plots'), PLOTS_MAX),
    car: known(own(o, 'car'), CARS), eb: int(own(o, 'eb'), 2), tl: int(own(o, 'tl'), TL_MAX), ach: int(own(o, 'ach'), ACH_MAX), tid: achTitle(own(o, 'tid')) ? String(own(o, 'tid')) : '',
  };
}

/** 从存档算出自己的家当。tally.wear 是戴着的称号卡：要真拿到了这张卡（在 ach 里）才带 */
export function showOf(s: { home: string; owns: string[]; plots: unknown[]; car: string | null; ebike: number; xp: number; ach: string[]; tally?: { wear?: string } }): Show {
  const owns = [...new Set(Array.isArray(s.owns) ? s.owns : [])].filter((id) => known(id, HOMES)), ach = Array.isArray(s.ach) ? s.ach : [], wear = s.tally?.wear;
  let tl = 0; TITLES.forEach(([need], i) => { if (s.xp >= need) tl = i; });
  return tidy({ home: s.home, own: owns.includes(s.home) ? 1 : 0, homes: owns.length, plots: Array.isArray(s.plots) ? s.plots.length : 0, car: s.car ?? '', eb: s.ebike, tl, ach: ach.length, tid: typeof wear === 'string' && ach.includes(wear) ? wear : '' });
}

/** 收到别人的家当：不是对象返回 null（这个人没报过，或者不给看，那一行就不显示）；是对象就收拾成合规的一份 */
export function readShow(x: unknown): Show | null { return isObj(x) ? tidy(x) : null; }

/** 称号：戴着称号卡就用卡上的，没有就用经验称号 */
const titleOf = (tl: number, tid: string): string => achTitle(tid) || TITLES[int(tl, TL_MAX)][1];
const icons = (homes: number, car: string): string => [homes > 1 ? `🏠${homes}` : homes === 1 ? '🏠' : '', car ? '🚗' : ''].filter(Boolean).join(' ');

/** 主页上那一行：`🏠 住在 士巴丹拿一房一厅（自己的）· 名下 2 套 · 小楼 1 栋 · 🚗 车名 · 搞钱能手 · 成就 12/55`。没有的那一段不写 */
export function showLine(s: Show, achTotal: number): string {
  const h = HOMES[known(s.home, HOMES)], car = CARS[known(s.car, CARS)], total = int(achTotal, ACH_MAX);
  const parts = [
    /* 政府廉租房的名字自己带着括号（「政府廉租公寓」），后面不再跟一个「（租的）」 */
    h ? `🏠 Lives at ${h.name}${s.own ? ' (owned)' : h.name.endsWith(')') ? '' : ' (rented)'}` : '',
    s.homes > 0 ? `Owns ${s.homes} home${s.homes === 1 ? '' : 's'}` : '', s.plots > 0 ? `${s.plots} small house${s.plots === 1 ? '' : 's'}` : '', car ? `🚗 ${car.name}` : '',
    titleOf(s.tl, s.tid), total > 0 ? `Achievements ${Math.min(s.ach, total)}/${total}` : `${s.ach} achievement${s.ach === 1 ? '' : 's'}`,
  ];
  return parts.filter(Boolean).join(' · ');
}

/** 身家榜那一行后面的短记号：'🏠2 🚗'；没房没车是空的 */
export function showIcons(s: Show): string { return icons(s.homes, s.car); }

/** 街上同屏的人身上带的几样（net.ts 的 Peer）。服务器是 0 或空就不带，所以都是可选的 */
export interface PeerTags { tl?: number; c?: string; h?: number; tid?: string }
/** net.ts 收 peers 时用：把对方发来的这四样收拾干净（放在展开的最后，盖掉原值） */
export function peerTagsOf(p: unknown): { tl: number; c: string; h: number; tid: string } {
  const o: Record<string, unknown> = isObj(p) ? p : {}, tid = own(o, 'tid');
  return { tl: int(own(o, 'tl'), TL_MAX), c: known(own(o, 'c'), CARS), h: int(own(o, 'h'), HOMES_MAX), tid: achTitle(tid) ? String(tid) : '' };
}
/** 头顶那一行：'阿明 · 打工人 🏠2 🚗'。什么都没有就只有名字（经验称号第 0 级服务器不带，所以新来的头上不挂称号） */
export function headTag(name: string, p: PeerTags): string {
  const t = peerTagsOf(p), title = achTitle(t.tid) || (t.tl > 0 ? TITLES[t.tl][1] : ''), ic = icons(t.h, t.c);
  return name + (title ? ` · ${title}` : '') + (ic ? ` ${ic}` : '');
}
/** 街上点开别人的名片，「同一条街上的多漂」后面接的那一段：' · 打工人 · 开车名'；什么都没有是空的 */
export function peerNote(p: PeerTags): string {
  const t = peerTagsOf(p), title = achTitle(t.tid) || (t.tl > 0 ? TITLES[t.tl][1] : '');
  return (title ? ` · ${title}` : '') + (t.c ? ` · 🚗 ${CARS[t.c].name}` : '');
}

// ── 谁能看我的家当（设置里那一行） ──
export const HIDE_TITLE = 'Who can see my stuff';
/** 0 所有人 / 1 只给好友 / 2 不公开；按钮按这个顺序轮换 */
export const HIDE_NAMES = ['Everyone', 'Friends only', 'Private'] as const;
/** 只认 0 / 1 / 2，别的都当 0（所有人） */
export const asHide = (h: unknown): 0 | 1 | 2 => (h === 1 ? 1 : h === 2 ? 2 : 0);
export const hideName = (h: unknown): string => HIDE_NAMES[asHide(h)];
export const nextHide = (h: unknown): 0 | 1 | 2 => asHide((asHide(h) + 1) % 3);
/** 那一行的说明。出身不在家当里（它由服务器抽了另外带），所以这里不提；选了后两种，身家也跟着藏起来，要说一声 */
export const hideNote = (h: unknown): string => `Your stuff means: where you live, how many homes, what car, your title, your achievement count and your net worth. Now: ${hideName(h)}${asHide(h) ? '. It is left off the net-worth board too' : ''}`;

// ── 回来卡：你不在的时候，真人做了什么（服务器的 back 消息） ──
/** 来过的人。k = 1 表示 TA 点赞的那条是喜报（道喜），串门的单子里都是 0 */
export interface BackWho { id: string; name: string; t: number; k: 0 | 1 }
/** 好友发的一条喜报 */
export interface BackPost { id: string; uid: string; name: string; text: string; t: number }
export interface Back { visits: BackWho[]; likes: BackWho[]; news: BackPost[] }
const BACK_MAX = 20;
/** How much of a friend's good-news post is kept (server/showoff.mjs cuts at the same length), and how much of it the card shows. English lines run about twice as long as the Chinese ones did */
const NEWS_MAX = 120, NEWS_SHOWN = 80;
const cut = (v: unknown, n: number): string => (typeof v === 'string' ? [...v.trim()].slice(0, n).join('') : '');
const time = (v: unknown): number => (typeof v === 'number' && Number.isFinite(v) && v > 0 ? v : 0);
const whoList = (v: unknown): BackWho[] => (Array.isArray(v) ? v : []).filter(isObj)
  .map((x) => ({ id: cut(own(x, 'id'), 40), name: cut(own(x, 'name'), 20), t: time(own(x, 't')), k: (own(x, 'k') === 1 ? 1 : 0) as 0 | 1 })).filter((x) => x.id && x.name).slice(-BACK_MAX);
const newsList = (v: unknown): BackPost[] => (Array.isArray(v) ? v : []).filter(isObj)
  .map((x) => ({ id: cut(own(x, 'id'), 40), uid: cut(own(x, 'uid'), 40), name: cut(own(x, 'name'), 20), text: cut(own(x, 'text'), NEWS_MAX).replace(/\s+/g, ' '), t: time(own(x, 't')) })).filter((x) => x.name && x.text).slice(0, BACK_MAX);
/** 收服务器的 back：吃什么垃圾都返回三张单子（空的也是单子），每张最多 20 条，名字截 20 个字，没有名字的行不要 */
export function readBack(m: unknown): Back { const o: Record<string, unknown> = isObj(m) ? m : {}; return { visits: whoList(own(o, 'visits')), likes: whoList(own(o, 'likes')), news: newsList(own(o, 'news')) }; }
export const backEmpty = (b: Back): boolean => !b.visits.length && !b.likes.length && !b.news.length;

/** 名字最多列 3 个，多了写「等 5 人」。按人数（id），不按名字数：同一个人只说一次，两个重名的人是两个人 */
const names = (list: { id: string; name: string }[]): string => {
  const seen = new Set<string>(), n: string[] = []; for (const x of list) if (!seen.has(x.id)) { seen.add(x.id); n.push(x.name); }
  return n.slice(0, 3).join(', ') + (n.length > 3 ? ` and ${n.length - 3} more` : '');
};
/** the names, then a space before the verb */
const gap = (s: string): string => s + ' ';
/** 回来卡上的几行（只写真的发生过的；「下一步」那一行和按钮由卡自己加）。好友的喜报最多 3 条，每条截 40 个字 */
export function backLines(b: Back): string[] {
  const brag = b.likes.filter((x) => x.k), plain = b.likes.filter((x) => !x.k), out: string[] = [];
  if (b.visits.length) out.push(`🏠 ${names(b.visits)} dropped by your place`);
  if (brag.length) out.push(`👏 ${names(brag)} congratulated you on your good news`);
  if (plain.length) out.push(`♥ ${names(plain)} liked your post`);
  for (const p of b.news.slice(0, 3)) { const t = [...p.text]; out.push(`📣 Your friend ${p.name}: ${t.length > NEWS_SHOWN ? t.slice(0, NEWS_SHOWN).join('').trimEnd() + '…' : p.text}`); }
  return out;
}
/** 同时记进短信的那一条（发件人「枫信」），卡关了以后还查得到；什么都没发生是空的 */
export function backSms(b: Back): string {
  const brag = b.likes.filter((x) => x.k), plain = b.likes.filter((x) => !x.k), out: string[] = [];
  if (b.visits.length) out.push(`${gap(names(b.visits))}dropped by your place`);
  if (brag.length) out.push(`${gap(names(brag))}congratulated you`);
  if (plain.length) out.push(`${gap(names(plain))}liked your post`);
  if (b.news.length) out.push(`your friend ${gap(names(b.news.map((p) => ({ id: p.uid || p.name, name: p.name }))))}shared good news`); /* 一位好友发了两条喜报，短信里只说一次 */
  return out.length ? `While you were away: ${out.join('; ')}.` : '';
}

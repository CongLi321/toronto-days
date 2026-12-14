// 分享卡上写什么（纯函数，不碰浏览器）：出身签、成就、梦想达成、大事记、留影、渔获，一共六种。
// 图怎么排在 shareLayout.ts，怎么画在 shareDraw.ts，面板在 ShareSheet.tsx；这里只管“字从哪来”。
// 规矩（shareCard.test.ts 一条一条钉着）：
//   · 字只从存档和游戏自己的数据表里来，不编；没做到的事出不来卡（返回 null，入口就不弹面板）。
//   · 图会出游戏，所以天数一律写“游戏里第 N 天”：游戏里的一天比现实里的一天短得多，写“来多伦多第 N 天”会被当成真的天数。
//   · 不带枫信号、迁移码、连续 8 位数字、网址、在线人数、排名；对象只写“有了对象 / 领了证”，不写名字；车用不带品牌的叫法。
//   · 发图不给钱、不给东西、不算任务：这个文件只读存档，一个字段也不改。
import { exhibits } from './gtaOutings';
import { CAR_NAMES } from './brands';
import { DISTRICTS, DREAMS, HOMES, JOBS } from './data';
import { moments } from './meView';
import { originOdds, originOf, type OriginId } from './origins';
import { ACHIEVEMENTS, dayOf, worthOf, type State } from './store';

export type ShareKind = 'origin' | 'ach' | 'dream' | 'life' | 'photo' | 'fish';
/** 入口带过来的东西：成就卡要成就的编号；渔获卡要钓鱼那边给的三句现成的字（这边不换算） */
export interface ShareArg { id?: string; fish?: { name: string; size: string; spot: string } }
/** 存档里没有、要别处告诉的几样：好友数、有没有对象、领没领证（都只要是与否，不要名字）；
 *  down = 这一世放下了抽到的签、按白手起家开的局；visiting = 正在别人家串门（留影卡上就不写自己住处的名字） */
export type ShareWho = ShareArg & { friends: number; partner: boolean; married: boolean; down?: boolean; visiting?: boolean };
export interface ShareCard {
  kind: ShareKind;
  /** 小标签 */ tag: string;
  /** 大字 */ title: string;
  /** 大字下面一句（可以是空的） */ sub: string;
  /** 小格子，最多 6 个 */ cells: [string, string][];
  /** 一行一行的字，最多 7 行 */ lines: string[];
  /** 复制出去的文案，不带网址 */ caption: string;
  /** 用 HOUSE_SKINS 的第几套颜色 */ skin: number;
  /** 保存时的文件名，不带扩展名，不含 \ / : * ? " < > | 和空白 */ file: string;
}

const GAME = 'Toronto Days', CITY = 'Toronto';
/** 每张图底下固定的一行：看图的人不在游戏里，要先说清这是游戏 */
export const SHARE_FOOT = 'Life in a game: game money, numbers from my own save.';
/** 没连上服务器、名字没被认过的时候，图上写的称呼 */
export const SHARE_NOBODY = 'A newcomer';

const has = (o: object, k: string) => Object.prototype.hasOwnProperty.call(o, k);
/** 会把人引出去、或者把账号露出去的东西：网址和连续 8 位数字（枫信号、迁移码、手机号都是这个样子） */
const LINKY = [/http/i, /www\./i, /\d{8}/];
/** Words that must not leave the game: account ids, transfer codes, how many players are online, rankings, and "Day N in Toronto" (reads like real days). "Online" alone is fine (a job is called Online Customer Service): only a head count next to it is caught */
const LEAKY = [/MapleChat ID/i, /transfer code/i, /\d[\d,]*\s+(?:\w+\s+)?online\b/i, /\bonline\s*[:·]?\s*\d/i, /\brank(?:ed|ing|ings)?\b/i, /\bDay \d[\d,]* in Toronto\b/i];
/** 一段要出游戏的字里有没有不该出去的东西。卡上所有的字最后都过一遍，有就整张卡不出 */
export const shareLeak = (t: string): boolean => LINKY.some((r) => r.test(t)) || LEAKY.some((r) => r.test(t));

/** 图上写的名字：只用服务器认过的那个，最多 12 个字；没有（没连上），或者名字本身像网址、像一串号码，就写“一位多漂” */
export const shareName = (netName?: string): string => {
  const t = typeof netName === 'string' ? netName.trim() : '';
  return t && !LINKY.some((r) => r.test(t)) ? Array.from(t).slice(0, 12).join('') : SHARE_NOBODY;
};
/** 游戏是在哪个 App 里打开的：微信安卓的标识里同时带 MQQBrowser 和 MicroMessenger，所以先认微信，再认 QQ */
export const shareEnv = (ua: string): 'wechat' | 'qq' | 'other' => (/MicroMessenger/i.test(ua) ? 'wechat' : /\bQQ\//.test(ua) ? 'qq' : 'other');
/** 这一刻的画面能不能放进分享图：串门时不能（那是朋友的家）；人站在街上、街上有别的玩家时也不能（会拍到他们头顶的名字和气泡）。
 *  进了楼、在路上、看地图的时候画面里没有别的玩家，可以。peers 离开街以后不会清零，所以要连 mode 一起看 */
export const frameOk = (v: { mode: string; inside: boolean; riding: boolean; peers: number; visiting: boolean }): boolean =>
  !v.visiting && !(v.mode === 'street' && !v.inside && !v.riding && v.peers > 0);

/** 每种出身用哪一套底色 */
const ORIGIN_SKIN: Record<OriginId, number> = { poor: 3, grad: 0, debt: 4, rich: 2, wealthy: 1 };
/** 这三个成就说的是房子：卡上第四格写买下了哪一套，不写住在哪 */
const HOUSE_ACH = ['home', 'landlord', 'debtfree'];
/** 大事记里对象那一条先用这个记号占着位置，再整条换成不带名字的写法（私用区的字符，谁的名字里也不会有） */
const MARK = '';

const jobOf = (s: State): string => (s.job && has(JOBS, s.job) ? JOBS[s.job].name : 'Between jobs');
const homeOf = (s: State): string => (has(HOMES, s.home) ? HOMES[s.home].name : 'Rented room');
/** 已经拿到的成就有几个：只数成就表里现在还有的，所以不会比总数多 */
const gotAch = (s: State): number => ACHIEVEMENTS.filter((a) => s.ach.includes(a.id)).length;
/** 渔获卡的三句字：1 到 12 个字，不是空白，里面没有换行这类看不见的字符 */
const WORD_MAX = 32;
const word = (v: unknown): v is string => { if (typeof v !== 'string' || !v.trim()) return false; const cs = Array.from(v); return cs.length <= WORD_MAX && cs.every((c) => c.charCodeAt(0) >= 32); };
/** 保存时的文件名：系统不认的字符、空白、间隔号和引号都换成短横，最多 40 个字 */
function fileOf(...parts: string[]): string {
  const t = Array.from(parts.join('-')).map((c) => (c.charCodeAt(0) < 32 || '\\/:*?"<>|·「」“”'.includes(c) || /\s/.test(c) ? '-' : c)).join('').replace(/-+/g, '-');
  return Array.from(t).slice(0, 64).join('').replace(/^[-.]+|[-.]+$/g, '') || GAME;
}

/** 把一种卡要写的字备好。出不来的时候（没抽过签、成就没拿到、梦想没达成、渔获没给全、字里有不该出去的东西）返回 null */
export function cardOf(kind: ShareKind, s: State, x: ShareWho): ShareCard | null {
  const c = build(kind, s, x); if (!c) return null;
  c.cells = c.cells.slice(0, 6); c.lines = c.lines.slice(0, 7);
  return [c.tag, c.title, c.sub, c.caption, c.file, ...c.lines, ...c.cells.flat()].some((t) => shareLeak(t) || t.includes(MARK)) ? null : c;
}

function build(kind: ShareKind, s: State, x: ShareWho): ShareCard | null {
  const n = Math.max(0, dayOf(s.mins)) + 1, day = `Day ${n}`, inGame = `Day ${n} in the game`;
  if (kind === 'origin') {
    const o = originOf(s.origin); if (!o) return null;
    /* 放下过签的人，存档里的出身是白手起家：再写“抽到白手起家、机会 47%”就是编的，所以这种卡上不写机会，也不说是抽到的 */
    const down = !!x.down && o.id === 'poor', pct = originOdds().find((v) => v.id === o.id)?.pct ?? 0;
    const cells: [string, string][] = [['Living in', homeOf(s)]]; if (has(DREAMS, s.dream)) cells.push(['Goals', DREAMS[s.dream].name]);
    return {
      kind, tag: 'My backstory', title: `${o.icon} ${o.name}`, sub: down ? 'Skipped the draw, chose my own start' : `Chance of drawing this: ${pct}%`,
      cells, lines: [o.tip],
      caption: down ? `I chose the "${o.name}" backstory for my life in ${GAME}.` : `My backstory in ${GAME} is "${o.name}". I had a ${pct}% chance of drawing it. What’s yours?`,
      skin: ORIGIN_SKIN[o.id], file: fileOf(GAME, 'My backstory', o.name),
    };
  }
  if (kind === 'ach') {
    /* 只认成就表里有、并且存档里已经拿到的：没做到的事做不出图。奖金不写在卡上 */
    const a = typeof x.id === 'string' ? ACHIEVEMENTS.find((v) => v.id === x.id) : undefined; if (!a || !s.ach.includes(a.id)) return null;
    const lastHome = [...s.owns].reverse().find((id) => has(HOMES, id)), car = s.car && has(CAR_NAMES, s.car) ? CAR_NAMES[s.car][1] : '';
    const fourth: [string, string] = HOUSE_ACH.includes(a.id) && lastHome ? ['Home', `Bought "${HOMES[lastHome].name}"`] : a.id === 'car' && car ? ['Wheels', car] : ['Living in', homeOf(s)];
    return {
      kind, tag: 'Achievement card', title: `${a.icon} ${a.name}`, sub: a.desc,
      cells: [['In game', day], ['Achievements', `${gotAch(s)} / ${ACHIEVEMENTS.length}`], ['Work', jobOf(s)], fourth], lines: [],
      caption: `Earned the "${a.name}" achievement in ${GAME}: ${a.desc.replace(/[.。]+$/, '')}.`, skin: 2, file: fileOf(GAME, 'Achievements', a.name),
    };
  }
  if (kind === 'dream') {
    if (!s.dreamDone || !has(DREAMS, s.dream)) return null; const d = DREAMS[s.dream].name;
    return {
      kind, tag: 'Dream achieved', title: `Made it: ${d}`, sub: '',
      cells: [['In game', day], ['Net worth', '$' + worthOf(s).toLocaleString('en-US')], ['Work', jobOf(s)], ['Living in', homeOf(s)], ['Achievements', `${gotAch(s)} earned`], ['Check-ins', `${s.stamps.length} stamps`]], lines: [],
      caption: `${inGame}: I achieved "${d}" in ${GAME}.`, skin: 1, file: fileOf(GAME, 'Dream achieved', d),
    };
  }
  if (kind === 'life') {
    const love = x.partner ? (x.married ? '💍 Got married in Toronto' : '💕 Found a partner in Toronto') : '', brand = s.car && has(CAR_NAMES, s.car) ? CAR_NAMES[s.car] : null;
    /* 大事记的头一条是“来多伦多第 N 天”，换成自己的写法；车的名字换成不带品牌的；对象那一条整条换掉，名字根本不传进去 */
    const rest = moments(s, { friends: Math.max(0, Math.floor(+x.friends || 0)), partner: x.partner ? MARK : '', married: !!x.married, company: !!s.co }).slice(1)
      .map((m) => (m.text.includes(MARK) ? love : `${m.icon} ${brand ? m.text.split(brand[0]).join(brand[1]) : m.text}`)).filter((t) => t && !/\bDay \d[\d,]* in Toronto\b/i.test(t));
    return { kind, tag: 'Milestones', title: 'My Toronto milestones', sub: '', cells: [], lines: [`🧳 ${inGame}`, ...rest.slice(0, 6)], caption: `My Toronto days in ${GAME} · ${inGame}.`, skin: 0, file: fileOf(GAME, 'Milestones', `Day ${n}`) };
  }
  if (kind === 'photo') {
    const exhibit = !x.visiting && s.district === 'motormuseum' && exhibits.find(car=>car.id===x.id);
    if (exhibit) return {kind,tag:'Oshawa collection',title:exhibit.name,sub:String(exhibit.year)+' · Canadian Automotive Museum',cells:[],lines:[],caption:'My museum pick: the '+exhibit.year+' '+exhibit.name+' in '+GAME+'.',skin:4,file:fileOf(GAME,'Collection',exhibit.id)};
    /* 在屋里写住处的名字，在街上写片区的名字，别的（看地图、在别人家串门）只写多伦多 */
    const place = x.visiting ? CITY : s.mode === 'room' ? (has(HOMES, s.home) ? HOMES[s.home].name : CITY) : s.mode === 'street' && has(DISTRICTS, s.district) ? DISTRICTS[s.district].name : CITY;
    return { kind, tag: 'Toronto snapshot', title: place, sub: inGame, cells: [], lines: [], caption: `${place} in ${GAME} · ${inGame}.`, skin: 4, file: fileOf(GAME, 'Snapshot', place, `Day ${n}`) };
  }
  if (kind === 'fish') {
    const f = x.fish; if (!f || !word(f.name) || !word(f.size) || !word(f.spot)) return null;
    return { kind, tag: 'Catch', title: `🎣 ${f.name}`, sub: `${f.size} · ${f.spot}`, cells: [], lines: [], caption: `Caught at ${f.spot} in ${GAME}: ${f.name} (${f.size}).`, skin: 3, file: fileOf(GAME, 'Catch', f.name) };
  }
  return null;
}

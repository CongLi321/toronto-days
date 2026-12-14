// 成就卡卡面要的东西（2026-11-27）：每张卡归哪一类、哪一档；没拿到的卡现在走到哪了；奖励怎么说；“下一张”提哪张；戴着哪个称号；整张卡上的每一行字。
// 纯函数：不碰浏览器，只读存档，一个字段也不改。界面在 AchCard.tsx（横幅和整张卡）、AchWall.tsx（卡册）。
// 成就表本身不在这里：老的 34 张在 store.ts，新的 21 张在 achNew.ts，称号的字在 achTitles.ts；这里不搬、不改它们。
// 规矩（achCards.test.ts 一条一条钉着）：
//   · 进度的口径和成就表里那张卡的 ok 是同一个：ok 成立，进度就是满的；不成立，进度一定还差着。不会出现“10/10 却没拿到”。
//   · “第一桶金”“十万元户”只算自己挣的：家里给的那一笔（headStart.ts）在进度里也减掉。
//   · “下一张”永远不提签到、熬天数、加好友、找对象、领证这五张：不催人天天来，也不催人去加真人。
//   · 卡会被截图发出去：天数写“游戏里第 N 天”（游戏里的一天比现实里短得多）；卡上没有枫信号、在线人数、名次、车的品牌、网址。
//   · 卡、称号、张数都是各人本机的数，所以这里不给名次，也没有“超过百分之几的玩家”这种算不出来的话。
import { STAMP_TOTAL } from './album';
import { DOOR_GOALS, doorsOf, eatenOf, fishOf, shiftsOf } from './achNew';
import { achTitle } from './achTitles';
import { BIZ, DREAMS, FURN, PLACE_DEFS, STARTER, titleOf } from './data';
import { receivedGrant } from './headStart';
import { BUYABLE } from './homeGoal';
import { LAYOUTS } from './layouts';
import { NB_PERK_AT, NEIGHBORS } from './neighbors';
import { originOf } from './origins';
import { linkOnly } from './roomLinks';
import { ACHIEVEMENTS, dayOf, worthOf, type State } from './store';
import { tallyAt, tallyN, type Tally } from './tally';

// ── 档次和分类 ──
export type Tier = 'cu' | 'ag' | 'au';
export const TIER_NAME: Record<Tier, string> = { cu: 'Bronze', ag: 'Silver', au: 'Gold' };
export type CatId = 'work' | 'money' | 'home' | 'car' | 'people' | 'city' | 'food' | 'fish' | 'root';
/** 九类，跟着日子的顺序排。哪一类要是一张卡都没有，卡册里就不出它的页签（没法拿到的卡不摆出来）；“钓鱼”在钓台落地以后有了两张 */
export const CATS: { id: CatId; name: string; icon: string }[] = [
  { id: 'work', name: 'Work', icon: '💼' }, { id: 'money', name: 'Money', icon: '💰' }, { id: 'home', name: 'Home', icon: '🏠' },
  { id: 'car', name: 'Wheels', icon: '🚗' }, { id: 'people', name: 'People', icon: '🤝' }, { id: 'city', name: 'Explore Toronto', icon: '🗺️' },
  { id: 'food', name: 'Food & Drink', icon: '🍜' }, { id: 'fish', name: 'Fishing', icon: '🎣' }, { id: 'root', name: 'Roots', icon: '🌱' },
];

/* 别的玩家发来的、存档里读出来的 id 都拿来查这几张表：表没有原型，'constructor'、'__proto__' 查不到东西 */
const bare = <T>(o: Record<string, T>): Record<string, T> => Object.assign(Object.create(null), o);
const has = (o: object, k: string): boolean => Object.prototype.hasOwnProperty.call(o, k);

const META: Record<string, { cat: CatId; tier?: Tier }> = {
  // 打工
  lead: { cat: 'work' }, skill: { cat: 'work' }, degree: { cat: 'work' }, iron: { cat: 'work' },
  wage1: { cat: 'work', tier: 'cu' }, shift30: { cat: 'work', tier: 'ag' }, shift100: { cat: 'work', tier: 'au' }, topjob: { cat: 'work', tier: 'ag' },
  // 搞钱
  gold: { cat: 'money' }, rich: { cat: 'money' }, saver: { cat: 'money' }, stock: { cat: 'money' }, gold10: { cat: 'money' }, boss: { cat: 'money' }, ceo: { cat: 'money' }, team: { cat: 'money' },
  million: { cat: 'money', tier: 'au' }, biz6: { cat: 'money', tier: 'au' },
  // 安家
  home: { cat: 'home' }, landlord: { cat: 'home' }, debtfree: { cat: 'home' }, cozy: { cat: 'home' }, gongzu: { cat: 'home' }, farmer: { cat: 'home' }, pet: { cat: 'home' },
  plot: { cat: 'home', tier: 'au' }, homes5: { cat: 'home', tier: 'au' },
  // 座驾
  car: { cat: 'car' }, ebike: { cat: 'car' },
  quota: { cat: 'car', tier: 'cu' }, topcar: { cat: 'car', tier: 'au' },
  // 人情
  love: { cat: 'people' }, wed: { cat: 'people' }, nb1: { cat: 'people' }, nb6: { cat: 'people' }, friends: { cat: 'people' }, vol: { cat: 'people' },
  nb12: { cat: 'people', tier: 'au' },
  // 逛多伦多
  trip3: { cat: 'city' }, trip10: { cat: 'city' }, stamps: { cat: 'city' }, permit: { cat: 'city' },
  door10: { cat: 'city', tier: 'cu' }, door40: { cat: 'city', tier: 'ag' }, door100: { cat: 'city', tier: 'au' }, albumall: { cat: 'city', tier: 'au' },
  // 吃喝
  eat10: { cat: 'food', tier: 'cu' }, eat30: { cat: 'food', tier: 'ag' },
  // 钓鱼
  fish1: { cat: 'fish', tier: 'cu' }, fish20: { cat: 'fish', tier: 'ag' },
  // 扎根
  hukou: { cat: 'root' }, month: { cat: 'root' }, checkin: { cat: 'root' },
  starter: { cat: 'root', tier: 'cu' }, clear7: { cat: 'root', tier: 'ag' }, dream1: { cat: 'root', tier: 'ag' }, dream6: { cat: 'root', tier: 'au' },
};
/** 每张卡归哪一类、哪一档。成就表里的每个 id 都要在这里（测试查着），没有原型。
 *  老的 34 张不写 tier：按奖金算（见 tierOf），不按口味；新卡不发钱，必须自己写。 */
export const ACH_META: Record<string, { cat: CatId; tier?: Tier }> = bare(META);

type Ach = (typeof ACHIEVEMENTS)[number];
type Soc = { partner?: boolean; married?: boolean };
const achOf = (id: unknown): Ach | undefined => (typeof id === 'string' ? ACHIEVEMENTS.find((a) => a.id === id) : undefined);
const metaOf = (id: unknown): { cat: CatId; tier?: Tier } | undefined => (typeof id === 'string' ? ACH_META[id] : undefined);
/** 这张卡是哪一档：写了用写的；没写的（老卡）按奖金——不超过 $200 是铜卡，不超过 $600 是银卡，更多是金卡。不认识的 id 当铜卡 */
export const tierOf = (id: string): Tier => { const t = metaOf(id)?.tier; if (t) return t; const r = achOf(id)?.reward ?? 0; return r <= 200 ? 'cu' : r <= 600 ? 'ag' : 'au'; };

// ── 进度 ──
/* 跟几位街坊处熟了：只数街坊表里现在有的那十二位（和“这条街都认识我”“十二位街坊”的 ok 一样） */
const nbKnown = (s: State): number => Object.keys(NEIGHBORS).filter((id) => (s.nb[id]?.v || 0) >= NB_PERK_AT).length;
/* 自己挣的：身家减掉开局时家里给的那一笔（和“第一桶金”“十万元户”的 ok 一样） */
const earned = (s: State): number => worthOf(s) - receivedGrant(s);
const N_BIZ = Object.keys(BIZ).length, N_NB = Object.keys(NEIGHBORS).length, N_DREAM = Object.keys(DREAMS).length;
/**
 * 数得出来的卡：现在数到几、要数到几。每一条数的东西都和成就表里那张卡的 ok 是同一样（测试拿“差一个”和“刚好够”的存档逐张对过）。
 * 这里没写的卡只有是 / 否（买没买第一手股票、拿没拿到身份……），进度是 0/1 或者 1/1，卡册里不给它们画进度条。
 */
const COUNTS: Record<string, (s: State, friends: number) => [number, number]> = bare<(s: State, friends: number) => [number, number]>({
  gold: (s) => [earned(s), 10000], rich: (s) => [earned(s), 100000], saver: (s) => [s.bank + s.fixed.reduce((a, f) => a + f.amt, 0), 20000],
  landlord: (s) => [s.owns.length, 2], ebike: (s) => [s.ebike, 2], degree: (s) => [s.edu, 2], iron: (s) => [s.shebao, 12], lead: (s) => [s.jobLv, 2],
  skill: (s) => [Math.max(0, ...Object.values(s.skills)), 5], cozy: (s) => [s.furn.length, 8], pet: (s) => [s.pet?.love || 0, 50],
  trip3: (s) => [s.trips.length, 3], trip10: (s) => [s.trips.length, 10], gold10: (s) => [s.gold, 10], stamps: (s) => [s.stamps.length, 30],
  nb6: (s) => [nbKnown(s), 6], vol: (s) => [s.vol, 20], friends: (_s, friends) => [friends, 5], month: (s) => [dayOf(s.mins), 30],
  team: (s) => [s.co?.staff || 0, 5], farmer: (s) => [s.garden.filter(Boolean).length, 4], checkin: (s) => [s.checkin.streak, 7],
  wage1: (s) => [shiftsOf(s), 1], shift30: (s) => [shiftsOf(s), 30], shift100: (s) => [shiftsOf(s), 100],
  million: (s) => [worthOf(s), 1000000], biz6: (s) => [Object.keys(BIZ).filter((id) => (s.biz[id] || 0) > 0).length, N_BIZ],
  homes5: (s) => [BUYABLE.filter((id) => s.owns.includes(id)).length, BUYABLE.length], nb12: (s) => [nbKnown(s), N_NB],
  door10: (s) => [doorsOf(s), DOOR_GOALS[0]], door40: (s) => [doorsOf(s), DOOR_GOALS[1]], door100: (s) => [doorsOf(s), DOOR_GOALS[2]], albumall: (s) => [s.stamps.length, STAMP_TOTAL],
  eat10: (s) => [eatenOf(s), 10], eat30: (s) => [eatenOf(s), 30], starter: (s) => [s.starter.step, STARTER.length],
  clear7: (s) => [tallyN(s.tally, 'clear'), 7], dream1: (s) => [s.dreamsDone.length, 1], dream6: (s) => [Object.keys(DREAMS).filter((id) => s.dreamsDone.includes(id)).length, N_DREAM],
  fish1: (s) => [fishOf(s), 1], fish20: (s) => [fishOf(s), 20],
});
const whole = (v: number): number => (Number.isFinite(v) ? Math.max(0, Math.floor(v)) : 0);
/* 好友数是联网层给的、对象是别处告诉的：不是正常的数当 0，没传当“都没有” */
const socOf = (soc: object | null | undefined): Soc => { const o = (soc || {}) as { partner?: unknown; married?: unknown }; return { partner: !!o.partner, married: !!o.married }; };

/**
 * 这张卡走到哪了：[现在, 要多少]，都是整数。只有是 / 否的卡是 [0, 1] 或者 [1, 1]；不认识的 id 是 [0, 1]。
 * 达没达成以成就表里的 ok 为准：成立就是 [要多少, 要多少]（显示用的“现在”不超过“要多少”）；不成立，“现在”最多到“要多少”减一——
 * 比如身家是负的显示 0；章都盖齐了、集齐的奖还没记上的那一下显示差一个，不显示“满了却没拿到”。
 */
export function progOf(id: string, s: State, friends: number, soc: { partner?: boolean; married?: boolean }): [number, number] {
  const a = achOf(id); if (!a) return [0, 1];
  const f = whole(friends), done = !!a.ok(s, f, socOf(soc)), count = has(COUNTS, a.id) ? COUNTS[a.id] : null;
  const [got, want] = count ? count(s, f) : [0, 1], need = Math.max(1, whole(want));
  return [done ? need : Math.min(whole(got), need - 1), need];
}

// ── 奖励怎么说 ──
/** 送的摆设在卡上怎么叫（带量词）。成就表里用到的每一件都要在这里（测试查着）；鱼缸是钓鱼那张“开竿”送的 */
export const GIFT_NAMES: Record<string, string> = bare({ plant: 'a potted plant', moneytree: 'a potted money tree', teatable: 'a coffee table', fishtank: 'a fish tank' });
/** 这张卡给什么：'$1,000'、'称号「搬砖人」'、'一盆发财树'，有两样的用“＋”连起来（'$1,000 ＋ 称号「十万元户」'）。不认识的 id 是空的 */
export function rewardText(id: string): string {
  const a = achOf(id); if (!a) return '';
  const out: string[] = [], title = achTitle(a.id), gift = a.gift;
  if (a.reward > 0) out.push('$' + a.reward.toLocaleString('en-US'));
  if (title) out.push(`Title "${title}"`);
  if (gift && has(FURN, gift)) out.push(GIFT_NAMES[gift] || `1 × ${FURN[gift].name}`);
  return out.join(' + ');
}

// ── 下一张 ──
/** “下一张”永远不提的五张：全勤（签到）、老多漂（熬天数）、朋友遍多伦多、脱单、领证（催人去加真人） */
export const NEVER_NEXT = ['checkin', 'month', 'friends', 'love', 'wed'];
const TIER_RANK: Record<Tier, number> = { cu: 0, ag: 1, au: 2 };
/**
 * 离得最近的几张：没拿到的、不在 NEVER_NEXT 里的，按走了几成从多到少排；n 是要几张（默认 3），给了 cat 就只在那一类里找。
 * “几成”按整一成算，同一成里的算并列：并列时铜卡在前、银卡其次，再看谁走得多，再按分类的顺序（打工排最前）、成就表里的顺序。
 * 为什么不按精确的比例排：刚落地的人“十万元户”也走了百分之一，按精确比例它会排在“上完第一个班”前面——那不叫差一点。
 */
export function nextCards(s: State, friends: number, soc: object, n = 3, cat?: string): { id: string; now: number; need: number }[] {
  const max = n === Infinity ? ACHIEVEMENTS.length : whole(n), so = socOf(soc); if (!max) return [];
  const rows = ACHIEVEMENTS.map((a, i) => ({ a, i })).filter(({ a }) => !s.ach.includes(a.id) && !NEVER_NEXT.includes(a.id) && (!cat || metaOf(a.id)?.cat === cat)).map(({ a, i }) => {
    const [now, need] = progOf(a.id, s, friends, so), c = metaOf(a.id)?.cat;
    return { id: a.id, now, need, tenth: Math.floor((now * 10) / need), tier: TIER_RANK[tierOf(a.id)], cat: c ? CATS.findIndex((x) => x.id === c) : CATS.length, i };
  });
  rows.sort((x, y) => y.tenth - x.tenth || x.tier - y.tier || y.now / y.need - x.now / x.need || x.cat - y.cat || x.i - y.i);
  return rows.slice(0, max).map(({ id, now, need }) => ({ id, now, need }));
}

// ── 称号 ──
/* 手搭的、这一版以前的存档对象可能根本没有累计数：当成没戴 */
const wearOf = (s: State): string => { const t = (s as State & { tally?: Tally }).tally; return t && typeof t.wear === 'string' ? t.wear : ''; };
/** 现在戴着哪张卡的称号（卡的 id）：那张卡得已经拿到、而且真的带称号才算，否则是空（改存档戴一张没拿到的卡，显示的还是经验称号） */
export const wornId = (s: State): string => { const id = wearOf(s); return id && s.ach.includes(id) && achTitle(id) ? id : ''; };
/** 自己的资料上写的称号：戴着成就称号就用它，没戴用按经验升的那个 */
export const shownTitle = (s: State): string => achTitle(wornId(s)) || titleOf(s.xp);
/** 称号别人看不看得到。称号的 id 已经跟着“家当”发出去了，但实时服务器重启之前别人收不到：这里是 false 的时候，卡上那句话不说“别人看得到”。重启以后改成 true */
export const TITLE_PUBLIC: boolean = false;

// ── 整张卡 ──
/** 卡面最下面固定的一行：看截图的人不在游戏里，要先说清这是游戏里的成绩 */
export const CARD_FOOT = 'Toronto Days · In-game achievements';
export interface CardModel {
  id: string; tier: Tier;
  /** 左上角：档次和分类，“金卡 · 安家” */ ribbon: string;
  icon: string; name: string;
  /** 玩家看到的条件 */ desc: string;
  /** 谁的卡：“阿明 · 白手起家”；出身认不出来（老存档）就只有名字 */ who: string;
  /** 哪天拿到的：“游戏里第 212 天 · 2026-11-27”；这一版以前拿到的没有记录，写“以前拿到的”，不补、不编 */ when: string;
  /** “奖励：”加 rewardText */ reward: string;
  /** 右上角：这是拿到的第几张，“第 7 张” */ no: string;
  /** 最下面那一行（CARD_FOOT） */ foot: string;
}
const two = (v: number): string => String(v).padStart(2, '0');
/** 整张卡上的每一行字。没拿到的卡、不认识的 id 是 null（没做到的事出不来卡）。name 传服务器认过的那个名字，空的话用存档里的，再没有就叫“多漂” */
export function cardOf(id: string, s: State, name: string): CardModel | null {
  const a = achOf(id), m = metaOf(id); if (!a || !m || !s.ach.includes(a.id)) return null;
  const tier = tierOf(a.id), cat = CATS.find((c) => c.id === m.cat), at = tallyAt(s.tally, a.id), origin = originOf(s.origin);
  const who = Array.from((typeof name === 'string' ? name.trim() : '') || (s.name || '').trim() || 'Newcomer').slice(0, 12).join('');
  /* 第几张：按拿到的先后数，只数成就表里现在还有的卡，同一张不数两次 */
  const mine = [...new Set(s.ach)].filter((x) => !!achOf(x));
  return {
    id: a.id, tier, ribbon: TIER_NAME[tier] + (cat ? ' · ' + cat.name : ''), icon: a.icon, name: a.name, desc: a.desc,
    who: origin ? `${who} · ${origin.name}` : who,
    when: at ? `Game day ${at[0] + 1} · ${Math.floor(at[1] / 10000)}-${two(Math.floor(at[1] / 100) % 100)}-${two(at[1] % 100)}` : 'Earned earlier',
    reward: 'Reward: ' + rewardText(a.id), no: `Card #${mine.indexOf(a.id) + 1}`, foot: CARD_FOOT,
  };
}

// ── 全城有多少家店和场所 ──
let DOORS: string[] | null = null;
/**
 * 全城现在记得上的每一家店和场所，写成“片区:场所”——和进门时存档里记的那个键（'in:' 后面那一截）是同一个写法。
 * 数的是场所，不是门：一条街上同一家店开了三个门还是一家（进门那一下存档里也分不出是第几个门）。
 * 从哪来：每条街、每个地标场景里挂在楼上的场所、立牌的场所（地标的主场所、楼里别的场所、地铁口）、街口的招工栏，
 * 再加街上没有门、只能从别的屋里走进去的（机场的安检口、登机口）。第一次用的时候才算，算一次记着。
 */
export function allDoors(): string[] {
  if (!DOORS) {
    const out = new Set<string>();
    for (const [d, make] of Object.entries(LAYOUTS)) {
      const L = make();
      for (const p of [...L.blds.map((b) => b.place), ...(L.board ? ['jobs'] : []), ...Object.keys(L.placeAt || {}), ...linkOnly(d)]) if (p && has(PLACE_DEFS, p)) out.add(d + ':' + p);
    }
    DOORS = [...out];
  }
  return [...DOORS];
}
/** 全城现在有几家店和场所（“没有我没进过的门”那张卡旁边的数；不写死，街上添了店它跟着变） */
export const doorTotal = (): number => allDoors().length;
/** 卡册里“没有我没进过的门”那张卡多出来的一句 */
export const doorLine = (): string => `The city now has ${doorTotal()} shops and venues.`;

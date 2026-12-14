// 开局剧本（出身）：建好角色以后抽一次签，决定带多少钱、住哪、有什么底子、背着什么，开场的故事也跟着不一样。
//
// Percentages are gameplay weights. The IDs are persisted in local saves and server draw records.
import type { Skill } from './data';

export type OriginId = 'poor' | 'grad' | 'debt' | 'rich' | 'wealthy';
export interface Origin {
  id: OriginId; name: string; icon: string;
  /** 抽中的比例（所有剧本加起来是 100） */ weight: number;
  gift: string; preview: string;
  /** 抽中以后屏幕上那一句：这个出身带来什么 */ tip: string;
  /** 起步的现金：null = 落脚点自带的那笔钱再加上 cashAdd */ cash: number | null; cashAdd: number;
  /** 住处：null = 玩家自己选的落脚点；有值的话是家里给安排好的 */ home: string | null;
  /** 第一次交租在几天以后（平常是 7 天） */ rentDays: number;
  /** 学东西（技能涨得快慢）是平常的几倍 */ learn: number;
  /** 开局自带的技能 */ skills: Partial<Record<Skill, number>>;
  /** 开局的学历：0 高中及以下 / 1 大专 / 2 本科 */ edu: number;
  /** 开局背着的债：要还多少、几天以后自动扣 */ debt: { amt: number; days: number } | null;
  /** 家里人发来的第一条短信：谁、说了什么 */ sms: [string, string];
  /** 抽签那一页的故事 */ story: string;
  /** 到多伦多那一页。正文里的 {name} {cash} {debt} {days} 会被换成真的 */ arrive: { icon: string; title: string; text: string };
  /** 拿到钥匙那一页最后补的一句（没有就不补） */ homeNote: string;
}

export const ORIGINS: Record<OriginId, Origin> = {
  poor: {
    id: 'poor', name: "Working-Class Roots", icon: "🌙", weight: 47,
    gift: "lamp", preview: "Your mum worked mornings. You worked nights at a Hamilton café and saved your tips for Toronto.", tip: "Choose a room and learn skills 25% faster",
    cash: null, cashAdd: 0, home: null, rentDays: 7, learn: 1.25, skills: {}, edu: 0, debt: null,
    sms: ["Mina", "Still awake? I kept that floor lamp for you. It fits in the back seat if we take the shade off."],
    story: "Your mum worked mornings and you closed the café. On Sundays you had breakfast together and counted what you’d saved for Toronto. The morning you left, she packed two sandwiches. Mina brought the car.",
    arrive: { icon: "🚗", title: "Queen Street, after closing", text: "Mina pulls over on Queen Street West. {name}, a floor lamp and two grocery bags fit in one trip up the steps. Your phone shows {cash} until the next paycheque." },
    homeNote: "",
  },
  grad: {
    id: 'grad', name: "First-Gen Graduate", icon: "🎓", weight: 29,
    gift: "desk", preview: "You’re the first in your family to finish college. Your co-op supervisor offered to be a reference.", tip: "Start with a college diploma, extra moving money, skills in Tech and Charisma, and 10% faster learning",
    cash: null, cashAdd: 4000, home: null, rentDays: 7, learn: 1.1, skills: { code: 1.5, talk: 1 }, edu: 1, debt: null,
    sms: ["Mom", "Your old desk came apart just fine. The screws are in the envelope taped underneath."],
    story: "Your mum keeps your graduation photo on the fridge. No one in the family had crossed that stage before. On your last day of co-op, your supervisor wrote her number on the back of your reference letter.",
    arrive: { icon: "🚆", title: "The train into Union", text: "At Union Station, {name} finds a bench and opens the job listing a classmate sent. Your moving budget is {cash}. The desk can wait until the weekend." },
    homeNote: "Your diploma qualifies you for jobs with a college requirement.",
  },
  debt: {
    id: 'debt', name: "Raised in a Garage", icon: "🧰", weight: 12,
    gift: "wireshelf", preview: "You grew up in Dad’s garage in Oshawa. The first set of tools you can call your own came with a loan.", tip: "Learn 30% faster and repay a $3,000 tool loan in 14 game days",
    cash: null, cashAdd: -1200, home: null, rentDays: 7, learn: 1.3, skills: {}, edu: 0, debt: { amt: 3000, days: 14 },
    sms: ["Dad", "Put the heavy tools on the bottom shelf. If you ever need an extra pair of hands, call me."],
    story: "As a kid you sorted sockets in Dad’s garage in Oshawa. When the mechanic next door retired, you put down some of your savings and borrowed the rest for his tools. He threw in the steel shelves. Dad helped you load them for Toronto.",
    arrive: { icon: "🔧", title: "Unload before the rain", text: "{name} ties the shelves down for the drive into Toronto. You have {cash} for the move. Your banking app shows a payment of {debt} due in {days} days." },
    homeNote: "You can repay the loan early from the bank.",
  },
  rich: {
    id: 'rich', name: "Family in the City", icon: "🔑", weight: 10,
    gift: "plant", preview: "You spent school breaks with your cousin Jo in Toronto. Now Jo has a place on Spadina for you to rent.", tip: "Move into a Spadina one-bedroom with money to settle in",
    cash: 16000, cashAdd: 0, home: 'shangsha', rentDays: 7, learn: 1, skills: {}, edu: 0, debt: null,
    sms: ["Cousin Jo", "Streetcar side is the front. Text me from the buzzer and I’ll bring the spare keys down."],
    story: "As kids, you and Jo watched streetcars from your aunt’s kitchen window. Now Jo is heading out west for work and offers you a sublet on that same street. Your family passes a birthday card around and tucks moving money inside.",
    arrive: { icon: "🚋", title: "The buzzer on Spadina", text: "The streetcar rattles past as {name} tries the buzzer. Jo has taped your name below hers. You have {cash} and a sunny windowsill for the plant." },
    homeNote: "Your cousin arranged the sublet. The first rent payment is yours.",
  },
  wealthy: {
    id: 'wealthy', name: "Generational Wealth", icon: "🎵", weight: 2,
    gift: "turntable", preview: "Your grandparents built a family business. Now Aunt Rae can cover your first four weeks by the lake.", tip: "Start with a family moving fund and four weeks of prepaid rent in a lakefront one-bedroom",
    cash: 60000, cashAdd: 0, home: 'bay', rentDays: 28, learn: 1, skills: {}, edu: 0, debt: null,
    sms: ["Aunt Rae", "The record player is yours. Try the blue sleeve first. I used to play that one every moving day."],
    story: "Your grandparents opened the family’s first shop. By the time you were old enough to work the till, Aunt Rae was running three. When she moved out of her lakefront apartment, she left you her record player, a moving fund and four weeks of rent.",
    arrive: { icon: "📦", title: "The service elevator", text: "{name} signs out the elevator key and wheels the last box upstairs. You have {cash}. The lake is grey today. From inside the box, a record slides against its sleeve." },
    homeNote: "Your family covered four weeks. Your first rent payment is due on game day 29.",
  },
};

/** Spendable cash after moving expenses. The outstanding loan is tracked separately. */
export function startingCash(origin: Origin, housingCash: number): number {
  return origin.cash ?? Math.max(300, housingCash + origin.cashAdd);
}

/** 抽签的顺序：一个 0 到 1 的数从头往后数，落在谁的那一段就是谁。把“家里有底”的两种放在最前面，小的数 = 运气好 */
export const ORIGIN_ORDER: OriginId[] = ['rich', 'wealthy', 'grad', 'debt', 'poor'];
/** 所有剧本的比例加起来（应该正好是 100） */
export const ORIGIN_TOTAL = ORIGIN_ORDER.reduce((a, id) => a + ORIGINS[id].weight, 0);

/** 抽一次出身：r 是 0（含）到 1（不含）之间的数，一般传 Math.random() */
export function drawOrigin(r: number): OriginId {
  const x = (Number.isFinite(r) ? Math.min(Math.max(r, 0), 0.999999) : 0.999999) * ORIGIN_TOTAL; let acc = 0;
  for (const id of ORIGIN_ORDER) { acc += ORIGINS[id].weight; if (x < acc) return id; }
  return 'poor';
}
/** 存档里的出身（一个字符串，老存档可能是空的）对应的剧本；认不出来就是 null */
export const originOf = (id: string): Origin | null => (Object.prototype.hasOwnProperty.call(ORIGINS, id) ? ORIGINS[id as OriginId] : null);
/** 这个出身学东西的速度是平常的几倍（认不出来的出身按 1 倍） */
export const learnOf = (id: string): number => originOf(id)?.learn ?? 1;
/** 每种剧本抽中的百分比，从多到少（建角色那一页拿来给玩家看） */
export const originOdds = (): { id: OriginId; name: string; icon: string; pct: number }[] =>
  ORIGIN_ORDER.map((id) => ({ id, name: ORIGINS[id].name, icon: ORIGINS[id].icon, pct: Math.round((ORIGINS[id].weight / ORIGIN_TOTAL) * 100) })).sort((a, b) => b.pct - a.pct);

/** 拿到钥匙那一页补的一句，后面带一个空行；这个出身没有要补的就是空的 */
export const originHomeNote = (id: string): string => { const n = originOf(id)?.homeNote; return n ? n + '\n\n' : ''; };

/** 开场白的头两页：抽到了什么出身、怎么到的多伦多。认不出来的出身（老存档）按“白手起家”讲 */
export function originIntro(id: string, v: { name: string; cash: string; debt?: { amt: number; days: number } | null }): { icon: string; title: string; text: string }[] {
  const o = originOf(id) || ORIGINS.poor, d = v.debt || o.debt || { amt: 0, days: 0 }; /* 开场白是建好角色马上看的，债还在；万一不在了，就按剧本里写的数讲 */
  const fill = (t: string) => t.replace('{name}', v.name).replace('{cash}', v.cash).replace('{debt}', '$' + Math.round(d.amt).toLocaleString('en-US')).replace('{days}', String(Math.max(0, Math.round(d.days))));
  return [
    { icon: o.icon, title: o.name, text: `${o.story}\n\n${o.tip}.` },
    { icon: o.arrive.icon, title: o.arrive.title, text: fill(o.arrive.text) },
  ];
}

// 三百位街坊的日子怎么过：按行当去上班，到饭点去吃饭，下了班去干自己喜欢的事，隔一阵办点过日子的事（买菜、取快递、去银行）。
// 这里只有“表”和纯算术：哪一行在哪上班、有哪些爱好、每个爱好去哪、什么钟点合适。不碰浏览器，也不引 residents.ts（它反过来要引这里）。
// residents.ts 拿它来决定每个人此刻在哪、为什么在那；households.ts 再把人分进具体的那间屋子。测试见 routine.test.ts。

/** 为什么在那儿：上班、吃饭、干自己喜欢的事、办事、随便逛 */
export type Why = 'work' | 'meal' | 'hobby' | 'errand' | 'stroll';
/** 去了哪：d 是一条街或者一个地标，place 是那儿具体的哪个场所（没写的就在街上、广场上） */
export interface Going { d: string; place?: string; why: Why }
export type Site = { d: string; place?: string };
export const WHY_TEXT: Record<Why, string> = { work: 'Works here', meal: 'Here to eat', hobby: 'Here for fun', errand: 'Running an errand', stroll: 'Passing by' };

/** 行当里带这些字的，在哪上班。从上往下，先中先用 */
/* 2026-11-27, the enter budget (budget.ts): every site below is a street, one of the seven landmarks, or one of the 34 doors — a resident never goes "inside" a building that is scenery.
   Trades whose old workplace is scenery now work out on that street (no place), or at the nearest door of the same kind. */
const SITE_RULES: [RegExp, string, string?][] = [
  [/assembly line|QC|electronics|factory/i, 'longhua', 'factory'], [/bubble tea|milk tea|boba/i, 'zhongying', 'tea'], [/convenience store|pharmacy/i, 'village', 'store'], [/server|waiter|waitress|cook|chef|roti shop|restaurant/i, 'dongmen', 'mcd'],
  [/GO train/i, 'tech'], [/realtor|real estate|broker/i, 'village'], [/e-commerce|ecommerce|online store|streamer|livestream/i, 'hqb', 'market'],
  [/jewellery|jewelry|gold shop|goldsmith/i, 'shuibei', 'goldmkt'], [/PC assembly|PC build|stall|booth|Pacific Mall/i, 'hqb', 'market'], [/phone/i, 'hqb', 'phones'],
  [/drone/i, 'tech', 'office'], [/hardware|chip/i, 'tech', 'office'], [/algorithm|machine learning|devops|ops engineer|sysadmin/i, 'tech', 'office'], [/programmer|developer|software|test|\bQA\b|product manager|designer|\bUI\b/i, 'tech', 'office'], [/admin|\bHR\b|human resources|office assistant|secretary/i, 'tech', 'office'],
  [/sales|accountant|accounting|finance|financial|securities|analyst/i, 'bankhall', 'bank'], [/tutor|teacher/i, 'cbd', 'school'], [/nurse|doctor|walk-in clinic|clinic/i, 'hospital', 'clinic'],
  [/hairdresser|hair stylist|barber|nail|hair/i, 'dongmen'], [/fitness|gym|personal trainer/i, 'fitness', 'gym'], [/fruit/i, 'village', 'store'], [/market vendor/i, 'dongmen', 'snack'], [/tailor|seamstress|clothing|garment/i, 'dongmen'],
  [/paint|artist/i, 'dafen', 'artshop'], [/stock clerk|stocker|supermarket|grocery/i, 'village', 'store'], [/airport|ground crew|flight attendant/i, 'airport', 'checkin'], [/grad student|graduate student|university|\bstudent\b/i, 'szu'], [/barista/i, 'tech', 'luckin'], [/courier|parcel|package|sorter|sorting/i, 'village'],
  [/gaming lounge|internet cafe|net admin/i, 'hqb', 'market'], [/bank|teller/i, 'bankhall', 'bank'], [/mechanic|auto repair|auto shop/i, 'cbd', 'cars'], [/warehouse|forklift|logistics/i, 'longhua', 'factory'], [/construction|builder|crane/i, 'bay'],
  [/hotel/i, 'dapeng', 'inn'], [/trade|import|export|merchandiser/i, 'cbd'], [/security|cleaner|cleaning|janitor|property/i, 'bay'],
];
/** 这一行在哪上班；满城跑的（骑手、司机）和不上班的（退休、带孙、在找工作、自由职业）返回 null */
export function siteOf(job: string): Site | null {
  if (/retired|job hunting|freelance|nanny|grandkids|landlord|rider|food courier|delivery courier|driver/i.test(job)) return null;
  for (const [re, d, place] of SITE_RULES) if (re.test(job)) return place ? { d, place } : { d };
  return null;
}
/** 写字楼里的行当：周末多半休息。店里、厂里、医院照常开门 */
export const OFFICE_JOB = /programmer|developer|software|test|hardware|design|product|algorithm|devops|accountant|admin|\bHR\b|human resources|sales|e-commerce|tutor|teacher|realtor|real estate|grad student|\bstudent\b|bank|drone/i;

/** 一天分四段：早上（6–10）、白天（10–18）、晚上（18–23）、深夜（23–6） */
export const slotOf = (h: number): 0 | 1 | 2 | 3 => (h >= 6 && h < 10 ? 0 : h >= 10 && h < 18 ? 1 : h >= 18 && h < 23 ? 2 : 3);
/** 这个钟点是不是这种作息的人上班的时候：早班六点半到下午三点，坐班九点到六点半，夜班晚八点到凌晨四点半，时间自由的十点到五点 */
export function onShift(rhythm: string, h: number): boolean {
  return rhythm === 'early' ? h >= 6.5 && h < 15 : rhythm === 'night' ? h >= 20 || h < 4.5 : rhythm === 'office' ? h >= 9 && h < 18.5 : h >= 10 && h < 17;
}

/** 爱好：叫什么、去哪（几处里挑一处）、四段时间各有多合适、周末是不是更爱去、偏年轻人（-1）还是偏年纪大的（1） */
export interface Hobby { id: string; name: string; at: [string, string?][]; when: [number, number, number, number]; weekend?: number; age?: -1 | 1 }
export const HOBBIES: Hobby[] = [
  { id: 'gym', name: 'Working out', at: [['fitness', 'gym']], when: [0.5, 0.3, 1, 0.3], age: -1 },
  { id: 'net', name: 'Browsing the electronics booths', at: [['hqb', 'market']], when: [0.1, 0.4, 1, 1], age: -1 },
  { id: 'mahjong', name: 'Board games', at: [['zhongying', 'mahjong']], when: [0.1, 0.7, 1, 0.5], age: 1 },
  { id: 'ktv', name: 'Live music at the pub', at: [['shekou', 'bar']], when: [0, 0.2, 1, 0.8], age: -1 },
  { id: 'read', name: 'Reading', at: [['szu', 'trip_szu']], when: [0.3, 1, 0.5, 0] },
  { id: 'shop', name: 'Mall browsing', at: [['hqb', 'market']], when: [0, 0.8, 1, 0], weekend: 1.5 },
  { id: 'film', name: 'Catching a ball game', at: [['chunjian', 'sp_chunjian']], when: [0, 0.5, 1, 0.3], weekend: 1.5, age: -1 },
  { id: 'ball', name: 'Playing ball', at: [['ballcourt', 'sp_ballcourt']], when: [0.6, 0.3, 1, 0.1], weekend: 1.3, age: -1 },
  { id: 'park', name: 'Walk by the lake', at: [['bay', 'seaside'], ['meisha', 'beach'], ['oct']], when: [1, 0.6, 0.7, 0], weekend: 1.5, age: 1 },
  { id: 'night', name: 'Market strolls', at: [['dongmen', 'snack']], when: [0, 0, 1, 1] },
  { id: 'tea', name: 'Dim sum mornings', at: [['dongmen', 'snack']], when: [1, 0.5, 0, 0], weekend: 1.6, age: 1 },
  { id: 'coffee', name: 'Hanging out in cafés', at: [['tech', 'luckin']], when: [0.3, 1, 0.4, 0], age: -1 },
  { id: 'bath', name: 'Beach days', at: [['meisha', 'beach']], when: [0, 0.3, 1, 0.8], weekend: 1.3 },
  { id: 'bar', name: 'Grab a drink', at: [['shekou', 'bar']], when: [0, 0, 0.9, 1], age: -1 },
  { id: 'art', name: 'Seeing exhibits', at: [['oct', 'themepark'], ['dafen', 'artmuseum']], when: [0, 1, 0.3, 0], weekend: 1.6 },
  { id: 'pet', name: 'Walking the dog', at: [['tech']], when: [0.3, 0.8, 0.6, 0] },
];
const HOBBY: Record<string, Hobby> = Object.fromEntries(HOBBIES.map((h) => [h.id, h]));
export const hobbyName = (id: string): string => HOBBY[id]?.name || id;
/** 这个人的两样爱好。rand(k) 给第 k 样爱好一个 0–1 的数（同一个人每次都一样）；年纪大的偏公园、早茶、麻将，年轻的偏健身、上网、唱 K */
export function hobbiesOf(age: number, rand: (k: number) => number): string[] {
  const lean = age >= 42 ? 1 : age <= 30 ? -1 : 0;
  return HOBBIES.map((h, k) => ({ id: h.id, s: rand(k) * (h.age === undefined || lean === 0 ? 1 : h.age === lean ? 1.6 : 0.55) })).sort((a, b) => b.s - a.s).slice(0, 2).map((x) => x.id);
}

/** 过日子要办的事：去哪、几点到几点办得了、是不是只有工作日开门 */
export interface Errand { id: string; name: string; at: [string, string?][]; hours: [number, number]; weekday?: boolean }
export const ERRANDS: Errand[] = [
  { id: 'veg', name: 'Grocery run', at: [['dongmen', 'snack']], hours: [6, 11] },
  { id: 'veg2', name: 'After-work groceries', at: [['dongmen', 'snack'], ['yantian', 'fishmkt']], hours: [17, 20] },
  { id: 'super', name: 'Corner-store run', at: [['village', 'store']], hours: [10, 22] },
  { id: 'parcel', name: 'Pick up a parcel', at: [['village']], hours: [17, 22] },
  { id: 'hair', name: 'Getting a haircut', at: [['dongmen']], hours: [10, 21] },
  { id: 'bank', name: 'Banking errand', at: [['bankhall', 'bank']], hours: [9, 17], weekday: true },
  { id: 'civic', name: 'Getting paperwork done', at: [['cbd', 'civic']], hours: [9, 17], weekday: true },
  { id: 'doc', name: 'Seeing a doctor', at: [['hospital', 'clinic']], hours: [8, 20] },
  { id: 'fix', name: 'Car repair', at: [['cbd', 'cars']], hours: [9, 19] },
  { id: 'fruit', name: 'Buying fruit', at: [['village', 'store']], hours: [9, 22] },
];
/** Which streets have somewhere to eat (doors that are still open) */
export const EATS: Record<string, string[]> = {
  village: ['store'], zhongying: ['tea'], dongmen: ['snack', 'mcd'], tech: ['luckin'],
};
export const isMealTime = (h: number): boolean => (h >= 11.5 && h < 13.5) || (h >= 18 && h < 20);

/** 一个人出门的时候要用到的那几样：常去的地方、爱好、上班的地方、这会儿的“大本营”（上班的日子是公司那一片，不然是家那一片） */
export interface Outgoer { haunts: string[]; hobbies: string[]; base: string }
/**
 * 出了门去哪。u 是四个 0–1 的数（residents.ts 按人和时段算好了给，这里不自己掷骰子，所以同一个人同一个时段每次都一样）；
 * roam(x) 是“满城随便走”挑一处。饭点四成多去吃饭；一成去办事；晚上、周末更爱去干自己喜欢的事；剩下的就是逛——七成去常去的地方。
 */
export function outingOf(p: Outgoer, h: number, weekend: boolean, u: readonly [number, number, number, number], roam: (x: number) => string): Going {
  const slot = slotOf(h), pick = <T,>(list: readonly T[], x: number): T => list[Math.min(list.length - 1, Math.floor(x * list.length))];
  if (isMealTime(h) && u[0] < 0.42) { const d = EATS[p.base] ? p.base : p.haunts.find((x) => EATS[x]) || 'village'; return { d, place: pick(EATS[d], u[1]), why: 'meal' }; }
  if (u[0] >= 0.42 && u[0] < 0.52) {
    const fit = ERRANDS.filter((e) => h >= e.hours[0] && h < e.hours[1] && !(e.weekday && weekend));
    if (fit.length) { const at = pick(pick(fit, u[1]).at, u[2]); return at[1] ? { d: at[0], place: at[1], why: 'errand' } : { d: at[0], why: 'errand' }; }
  }
  const odds = [0.2, 0.16, 0.34, 0.3][slot] * (weekend ? 1.4 : 1);
  if (u[0] >= 0.52 && u[0] < 0.52 + odds) {
    const mine = p.hobbies.map((id) => HOBBY[id]).filter(Boolean).map((hb) => ({ hb, w: hb.when[slot] * (weekend ? hb.weekend ?? 1 : 1) })).filter((x) => x.w > 0), total = mine.reduce((a, x) => a + x.w, 0);
    if (total > 0 && u[1] < Math.min(1, total)) { let x = u[2] * total; for (const m of mine) { x -= m.w; if (x < 0 || m === mine[mine.length - 1]) { const at = pick(m.hb.at, u[3]); return at[1] ? { d: at[0], place: at[1], why: 'hobby' } : { d: at[0], why: 'hobby' }; } } }
  }
  const w = (u[0] * 7.31 + u[1] * 3.17) % 1;
  if (w < 0.7) return { d: p.haunts[Math.min(p.haunts.length - 1, Math.floor(Math.pow(w / 0.7, 1.6) * p.haunts.length))], why: 'stroll' };
  return { d: roam(u[3]), why: 'stroll' };
}

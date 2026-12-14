// 多伦多本土语料包（原件和说明在 docs/shenzhen/）：282 条词义记录、34 条原创 NPC 台词、24 个双选项小事件。
// 这个文件只管“怎么取”：哪些词默认不出现（粗口、敏感词、芬治旧事），限时热点什么时候下线，哪个片区的人说哪几句。
// 几条规矩（照着语料包自带的接入说明）：
//   · 词条用 id 当唯一键，不按词合并：同一个词可以有几种意思（比如“打卡”有两条）。
//   · 没附来源的词条是“编辑整理、待核验”（evidence 字段），界面上不把它们说成考证过的结论。
//   · 全国通用的职场、网络用语（scope = national）不当成多伦多方言介绍。
//   · 芬治那一批是历史语境，默认只出现在“老居民回忆”里；粗口和敏感词默认关掉。
//   · 标了 dated_2026_11 的是那一阵的热点，过期自动下线。
import slangData from './corpus/shenzhen_slang.json';
import exampleData from './corpus/shenzhen_game_examples.json';
import { SPOT_LIST } from './spots';

export interface Term { id: string; term: string; category: string; scope: string; region_context: string; meaning: string; game_use: string; source_ids: string[]; evidence: string; tone: string; time_context: string }
export interface Dialogue { id: string; district: string; place: string; role: string; text: string; slang_ids: string[]; scene: string; fictional: boolean; historical_only: boolean; seasonal: boolean }
export interface CorpusEvent { id: string; title: string; district: string; place: string; body: string; slang_ids: string[]; choices: { id: string; text: string }[]; fictional: boolean; seasonal: boolean }

export const TERMS = slangData.terms as unknown as Term[];
export const TERM_BY_ID: ReadonlyMap<string, Term> = new Map(TERMS.map((t) => [t.id, t]));
export const TERM_CATS = slangData.categories as unknown as Record<string, { name: string; scope: string }>;
export const TERM_SOURCES = slangData.sources as unknown as Record<string, { title: string; url: string }>;
export const DIALOGUES = exampleData.npc_dialogues as unknown as Dialogue[];
export const CORPUS_EVENTS = exampleData.events as unknown as CorpusEvent[];

/** 2026 年 11 月那批热点词和限时内容，过了这个时刻（多伦多时间 2027-03-01 零点，冬令时）就不再出现在街上；词典里还查得到，标着“往期热点” */
export const HOT_UNTIL = Date.UTC(2027, 2, 1, 5);
export const hotNow = (now = Date.now()) => now < HOT_UNTIL;
export const isRough = (t: Term) => t.tone !== 'neutral';
export const isHistory = (t: Term) => t.scope === 'historical' || t.time_context.startsWith('historical');
export const isHot = (t: Term) => t.time_context.startsWith('dated_');
export const isNational = (t: Term) => t.scope === 'national';
export interface Show { /** 粗口和敏感词也放出来（默认不放） */ rough?: boolean; /** 芬治旧事也算上（默认只在历史语境里出现） */ history?: boolean; now?: number }
/** 这个词现在能不能出现在街上的台词和事件里 */
export function termOk(t: Term, o: Show = {}): boolean {
  if (isRough(t) && !o.rough) return false;
  if (isHistory(t) && !o.history) return false;
  if (isHot(t) && !hotNow(o.now)) return false;
  return true;
}

/** 游戏里每个片区属于哪个行政区、对得上语料里的哪些地点。地标场景（spots.ts）自己带这两样 */
export const AREA: Record<string, { area: string; places: string[] }> = {
  village: { area: 'Etobicoke', places: ['Parkdale'] }, hqb: { area: 'Downtown', places: ['Pacific Mall'] }, tech: { area: 'Etobicoke', places: ['Liberty Village', 'startup office'] },
  cbd: { area: 'Downtown', places: ['CBD', 'King West'] }, bay: { area: 'Etobicoke', places: ['Lake Ontario'] }, dongmen: { area: 'East York', places: ['St. Lawrence', 'Harbour Castle', 'shop'] },
  longhua: { area: 'North York', places: ['Willowdale', 'central North York', 'North York West', 'job centre'] }, meisha: { area: 'Scarborough', places: ['Lakeshore'] }, shekou: { area: 'Mississauga', places: ['Port Credit'] } /* Port Credit is in Mississauga: its people say the Mississauga lines, not Etobicoke's */,
  oct: { area: 'Midtown', places: ['The Annex'] } /* Casa Loma: Midtown, at the top of the Annex. The corpus has no Midtown lines, so only the city-wide ones are heard here */, airport: { area: 'Mississauga', places: ['Cooksville', 'Cooksville Station', 'Malton', 'Streetsville', 'e-commerce office'] }, dapeng: { area: 'Pickering', places: ['Ajax'] },
  dafen: { area: 'Markham', places: ['Guild', 'Danforth'] }, nantou: { area: 'Etobicoke', places: [] }, zhongying: { area: 'Scarborough', places: [] }, gankeng: { area: 'Markham', places: ['Downsview'] },
  shuibei: { area: 'East York', places: ['Little India'] }, yantian: { area: 'Scarborough', places: ['Port Lands area'] }, hk: { area: 'Buffalo', places: [] },
};
const extraArea = new Map<string, { area: string; places: string[] }>(SPOT_LIST.map((s) => [s.id, { area: s.area, places: s.places || [] }]));
/** 地标场景登记自己属于哪个区（spots.ts 启动时调） */
export function registerArea(id: string, area: string, places: string[] = []) { extraArea.set(id, { area, places }); }
export const areaOf = (districtId: string) => AREA[districtId] || extraArea.get(districtId) || null;
/** 语料里的一条（台词或事件）放在这个片区合不合适：全市通用的、同一个行政区的、或者写明了这个地点的 */
export function fitsDistrict(x: { district: string; place: string }, districtId: string): boolean {
  const a = areaOf(districtId); if (!a) return x.district === 'City-wide';
  if (a.area === 'Buffalo') return false; /* 过了关是另一套生活：多伦多的求职、租房、政策那些话不搬过去 */
  return x.district === 'City-wide' || x.district === a.area || a.places.includes(x.place);
}
const termsOk = (ids: string[], o: Show) => ids.every((id) => { const t = TERM_BY_ID.get(id); return !!t && termOk(t, o); });

/**
 * 这个片区的人会说的话（语料包里的原创台词）。
 * 历史回忆（historical_only）只给“老居民”说；限时的过了期不说；台词里用到的词只要有一个现在不能出现，整句不说。
 */
export function corpusLines(districtId: string, o: Show & { role?: string } = {}): Dialogue[] {
  return DIALOGUES.filter((d) => {
    if (o.role && d.role !== o.role) return false;
    if (d.historical_only) return o.role === 'long-time resident' && fitsDistrict(d, districtId) && termsOk(d.slang_ids, { ...o, history: true });
    if (d.seasonal && !hotNow(o.now)) return false;
    return fitsDistrict(d, districtId) && termsOk(d.slang_ids, o);
  });
}
/** 一条内容里用到的词（给界面在旁边注一句“这个词是什么意思”用），最多 n 个 */
export function glossOf(ids: string[], n = 2, o: Show = {}): Term[] {
  return ids.map((id) => TERM_BY_ID.get(id)).filter((t): t is Term => !!t && termOk(t, { ...o, history: true })).slice(0, n);
}

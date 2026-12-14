'use client';
import { recordPlay, type TaskPhase } from './activityPlay';
import { currentDestination } from './budget';
import { rememberInPerson, rememberMail } from './localConversations';
import {config,metric} from './trialMetrics';
import { NB_GIFT, NB_GIFT_LIKED, NB_MAX, NB_PERK_AT, NB_TALK, NEIGHBORS, nbLine } from './neighbors';
import { useSyncExternalStore } from 'react';
import { sfx } from './sfx';
import { SPOTS } from './spots';
import { netWorth, portfolioValue } from './wealth';
import { LOT, STOCKS, isOpen, priceAt } from './stocks';
import { GOLD_BACK, GOLD_FEE, GOLD_MAX, goldPrice } from './gold';
import { MOMENTS, momentOdds, pickMoment } from './moments';
import { VEG_PRICE, isMeal, vegDeal } from './data';
import { CATALOG, bestRest, roomComfort } from './furnCatalog';
import { creditPatch } from '../server/accountCredit.mjs';
import { ERRANDS, ERRANDS_PER_DAY, FIXED_DAYS, FIXED_MAX, FIXED_MIN, FIXED_RATE, LET_RATE, RIDE_MAX_X, RIDE_PAR, RIDE_SECS, TAX_FREE, TAX_RATE, CO, CROPS, PERKS, POTS, levelOf, EXT_MAX, EXT_RATE, GIFTS, STYLES, TAXI_FEE, TAXI_MINS, YIBAO_RATE, INS_FEE, INS_DAYS, DEBT_RATE, DEBT_DAYS, DEBT_OPTIONS, type WorkStyle, TALENT_BONUS, GONGZU_ODDS, screwPay, SCREW_N, FREEFOOD_UNDER, DEBT_CAP, STALL_FULL, STALL_FINE, stallPay, STATIONS, wishOf, WISH_XP, VOL_HOURS, VOL_PER_POINT, VOL_MAX_POINTS, festivalOf } from './data';
import { ROOM_ITEMS, roomSize, CARS, GJJ_RATE, JOB_LEVELS, PARKING_FEE, PROMOTE_AT, SHEBAO_RATE } from './data';
import { MOTORCYCLES, isMotorcycle, motorcycleCredit, ownedMotorcycle, type MotorcycleId } from './motorcycles';
import { carQuote, fmtMoney, insWeek } from './carShop';
import { ABROAD, BORDER_FEE, BORDER_MINS, FLOORS, PERMIT_FEE, PETS, WALLS, type PetKind } from './data';
import { BUYABLE, goalView, milestoneLine, milestoneSms, newMilestone, MILESTONES } from './homeGoal';
import { travelKm, tripOf, type Way } from './transit';
import { plotKey, plotPrice, plotRent, type Plot } from './plots';
import { ALBUM, ALBUM_REWARD, STAMPS, STAMP_REWARD, STAMP_TOTAL } from './album';
import { BIZ, HEATY, PLATE_PRICE, MASH_JOBS, SCREW_JOBS, WISHES, QUIZ, SICK, starterTask, type StarterProgress, type Sick, COURSES, EDU, HUKOU_NEED, NO_SHEBAO, SHIFTS_PER_MONTH, DOWN_RATE, LOAN_INTEREST, LOAN_WEEKS, homePrice } from './data';
import { ACTS, CHECKIN, DISTRICTS, DREAMS, EVENTS, FOODS, FURN, GEMS, HOMES, JOBS, MISSIONS, NEEDS, STARTS, type DistrictId, type Need, type Skill } from './data';
import { ORIGINS, drawOrigin, learnOf, startingCash } from './origins'; import { headStart, receivedGrant } from './headStart'; import { runOriginBeat } from './originBeats';
import { cityDayNumber, todOf } from './realClock'; import { TALLY0, cityYmd, tallyGot, tallyOk, tallyUp, type Tally } from './tally'; import { newCards } from './achNew';

import { OT_AFTER, OT_RATE, SHIFT_HOURS, SHIFT_LABEL, STD_HOURS, DAILY_SHIFT_HOURS, shiftDurationMs, validPaycheques, type Paycheque, deductions, fmtHours, fmtWage, hoursRefusal, normHours, payStub, shiftCost, shiftPay, wageLine, type ShiftHours } from './pay';
export { FOODS, FURN, JOBS } from './data';
/** 起步住处（帕克代尔单间）的周租，仅作展示用的基准；实际房租看 state.rent */
export const RENT = HOMES.baishizhou.rent;

// ── 状态 ──
export type Furn = { id: number; t: string; x: number; z: number; r: number };
export type Mode = 'map' | 'street' | 'room';
export type District = DistrictId;
export type Sms = { id: number; from: string; text: string; t: number; at?: number; read: boolean; me?: boolean };
export type Ledger = { t: number; amt: number; note: string };
type TaskResult = { answer: number | null; score?: number; note?: string };
type CompletedTask = { q: number; result: TaskResult; multiplier: number; note: string };
type WorkProgress = {
  job: string; day: number; remaining: number; deliveries: number;
  hours?: ShiftHours; task?: CompletedTask;
};

export interface State {
  trialNotes: string[];
  created: boolean; name: string; look: number; traits: string[]; dream: string; origin: string; familyGrant: number | null; /** 签上第一关（originBeats.ts）：1 第二条短信发过，2 过境，4 到期没过 */ ob: number; dreamDone: boolean;
  mins: number; money: number; bank: number;
  hunger: number; energy: number; fun: number; social: number; hygiene: number; bladder: number; mood: number;
  xp: number; skills: Record<Skill, number>; job: string | null;
  home: string; rent: number; rentDay: number; owed: number;
  ledger: Ledger[]; sms: Sms[];
  daily: { day: number; ids: string[]; done: string[]; claimed: string[]; bonus: boolean };
  checkin: { streak: number; last: number };
  gem: { day: number; found: boolean };
  event: { day: number; id: string | null };
  orders: { eta: number; food: string }[];
  /** 生病：哪种病；上火的累计值 */ sick: Sick | null; heat: number;
  /** 电动车：0 没有，1 没上牌，2 已上牌 */ ebike: number; motorcycle: MotorcycleId; bikeStoredAway: boolean;
  /** 名下的生意 */ biz: Record<string, number>;
  /** 学历 0 高中及以下 / 1 大专 / 2 本科；当前课程上了几节 */ edu: number; study: number;
  /** CPP累计月数；本月已上的正规班次 */ shebao: number; shebaoWork: number;
  /** 是否已入枫叶卡 */ hukou: boolean;
  /** 名下的房子；房贷还剩多少（含利息）；每周月供 */ owns: string[]; loan: number; loanPay: number;
  /** 有没有美国签证 */ permit: boolean;
  /** 骑手跑单中：什么时候结束（performance.now 的毫秒）、送了几单、现在是去取餐还是去送达、目标点（没定时是 null，由街景挑一个） */
  sharePaid: number; testFundsPaid: number;
  savingsBike: MotorcycleId | null;
  workProgress: WorkProgress | null;
  lastShiftDay: number; paycheques: Paycheque[]; residentFriends: number[];
  ride: { day?: number; end: number; n: number; kind: 'pick' | 'drop'; at: [number, number] | null } | null;
  /** 已经拿到的成就 */ ach: string[];
  /** 天赋：每样点了几级 */ perks: Record<string, number>;
  /** 扩建：哪套房加建了几次 */ ext: Record<string, number>;
  /** 政府廉租房：-1 没申请，0 在轮候，1 摇到号了 */ gongzu: number;
  /** 开场白看过没有（老存档默认看过） */ seenIntro: boolean;
  /** 已经达成过的梦想 */ dreamsDone: string[];
  /** “去一趟”去过哪些（ACTS 里 t_ 开头的 id） */ trips: string[];
  /** 哪一天的心愿已经满足了 */ wishDay: number;
  /** 哪一天的黑话小考已经考过了 */ quizDay: number;
  /** 累计做了多少小时义工 */ vol: number;
  /** 结局卡正开着（不存档） */ endShow: boolean;
  /** 正在玩的小游戏（不存档） */ mini: 'stall' | null;
  /** 哪一天领过爱心盒饭 */ freeDay: number;
  /** 上班的干法 */ style: WorkStyle;
  /** 综合险保到哪一天（不含） */ ins: number;
  /** 小额贷：要还多少、哪天扣 */ debt: { amt: number; due: number } | null;
  /** 街坊：跟每个人的交情，今天聊没聊、送没送 */ nb: Record<string, { v: number; talk: number; gift: number }>;
  /** 阳台菜园：每个泡沫箱里种的什么、哪天种的 */ garden: ({ crop: string; day: number } | null)[];
  /** 自己的公司：名字和雇了几个人 */ co: { name: string; staff: number } | null;
  /** 定期存款：每笔的本金和哪天到期 */ fixed: { amt: number; due: number }[];
  /** 街坊跑腿：手上正接着的那个；今天接了几个 */ errand: string | null; errandLog: { day: number; n: number };
  /** RRSP账户余额；上次租房提取是哪天 */ gjj: number; gjjDay: number;
  /** 攒的金豆（克） */ gold: number;
  /** 屋里的菜（份）：在肉菜店买的，做饭时用掉 */ veg: number;
  /** 现在这份工作：级别 0–2、已经上了几个班 */ jobLv: number; jobShifts: number;
  /** Legacy permit flag retained for previously earned badges. */ quota: boolean; car: string | null;
  /** 买房计划（homeGoal.ts）：盯着哪一套（null = 游戏自己挑还没买的里面最便宜的那套）；上一次庆祝到首付的百分之几（记着是哪一套的） */ goal: string | null; goalHit: { id: string; m: number };
  /** 在大地图上买下的小楼（plots.ts）：哪一栋、花了多少钱 */ plots: Plot[]; /** 一辈子的累计数、每张成就卡哪天拿到的、戴着哪个称号（tally.ts） */ tally: Tally;
  /** 宠物：种类、名字、最后一次喂是哪天、最后一次陪玩是哪天、亲密度 0–100 */ pet: { kind: PetKind; name: string; fed: number; played: number; love: number } | null;
  /** 出租屋的墙面和地板：现在用的、买过的 */ wall: string; floor: string; skins: string[];
  /** 打卡集邮：盖过的章；已领过集齐奖的组 */ stamps: string[]; stampSets: string[];
  /** 持有的股票：股数、总成本、最后一次买入是哪天（T+1 用） */ stocks: Record<string, { n: number; cost: number; day: number }>;
  /** 新手任务：做到第几步、这一步是否已完成待领奖 */ starter: StarterProgress;
  /** 正在上班（弹出小测验）：题号和选项顺序 */ shift: { day?: number; until?: number; result?: TaskResult; q: number; order: number[]; /** 这一班遇到的“关键时刻”是哪一件 */ m?: number; /** hours picked for this shift (pay.ts SHIFT_HOURS); missing = 4 */ h?: number } | null;
  /** Shift length the player last picked: 4, 8 or 12 hours (pay.ts). Not saved; missing = the 4-hour reference shift. */ hours?: number;
  mode: Mode; district: District; near: string | null; panel: string | null;
  furn: Furn[]; owned: Record<string, number>; placing: string | null;
  toast: string; toastId: number;
  /** 街上的视角：过肩 / 俯视 / 第一人称 */ cam: 'inside' | 'above' | 'eyes';
}
const KEY = 'szlife3d_v1';
const SAVED: (keyof State)[] = ['workProgress', 'savingsBike', 'testFundsPaid', 'sharePaid', 'lastShiftDay', 'paycheques', 'residentFriends', 'trialNotes', 'district', 'gold', 'veg', 'created', 'name', 'look', 'traits', 'dream', 'origin', 'familyGrant', 'ob', 'dreamDone', 'mins', 'money', 'bank', 'hunger', 'energy', 'fun', 'social', 'hygiene', 'bladder', 'mood', 'xp', 'skills', 'job', 'home', 'rent', 'rentDay', 'owed', 'ledger', 'sms', 'daily', 'checkin', 'gem', 'event', 'orders', 'furn', 'owned', 'starter', 'sick', 'heat', 'ebike', 'motorcycle', 'bikeStoredAway', 'biz', 'edu', 'study', 'shebao', 'shebaoWork', 'hukou', 'owns', 'loan', 'loanPay', 'stocks', 'stamps', 'stampSets', 'wall', 'floor', 'skins', 'pet', 'permit', 'quota', 'car', 'gjj', 'gjjDay', 'jobLv', 'jobShifts', 'errand', 'errandLog', 'fixed', 'ach', 'perks', 'garden', 'co', 'ext', 'nb', 'style', 'ins', 'debt', 'gongzu', 'freeDay', 'seenIntro', 'dreamsDone', 'trips', 'wishDay', 'quizDay', 'vol', 'goal', 'goalHit', 'plots', 'tally'];
const fresh = (): State => ({
  trialNotes: [], created: false, name: '', look: 4321, traits: [], dream: 'house', origin: '', familyGrant: null, ob: 0, dreamDone: false,
  mins: 8 * 60 + 20, money: 1100, bank: 0,
  hunger: 70, energy: 80, fun: 60, social: 55, hygiene: 75, bladder: 80, mood: 60,
  xp: 0, gold: 0, veg: 0, skills: { fit: 0, talk: 0, code: 0, cook: 0, biz: 0 }, job: null,
  home: 'baishizhou', rent: HOMES.baishizhou.rent, rentDay: 7, owed: 0,
  ledger: [], sms: [{ id: 1, from: '10086', text: '[Toronto Mobile] Welcome to Toronto. You\'re a Torontonian now. Your monthly plan is active, with plenty of data.', t: 500, read: false }],
  daily: { day: -1, ids: [], done: [], claimed: [], bonus: false }, checkin: { streak: 0, last: -1 }, gem: { day: -1, found: false }, event: { day: 0, id: null }, orders: [], starter: { step: 0, ready: false }, workProgress:null, savingsBike:null, testFundsPaid: 0, sharePaid: 0, lastShiftDay: -1, paycheques: [], residentFriends: [], shift: null, sick: null, heat: 0, ebike: 0, motorcycle: 'commuter', bikeStoredAway:false, biz: {}, edu: 0, study: 0, shebao: 0, shebaoWork: 0, hukou: false, owns: [], loan: 0, loanPay: 0, stocks: {}, stamps: [], stampSets: [], wall: 'cream', floor: 'wood', skins: [], pet: null, permit: false, quota: false, car: null, gjj: 0, gjjDay: -99, jobLv: 0, jobShifts: 0, errand: null, errandLog: { day: -1, n: 0 }, ride: null, fixed: [], ach: [], perks: {}, garden: [], co: null, ext: {}, nb: {}, style: 'normal', ins: 0, debt: null, gongzu: -1, freeDay: -1, mini: null, seenIntro: true, dreamsDone: [], trips: [], endShow: false, wishDay: -1, quizDay: -1, vol: 0,
  mode: 'map', district: 'village', near: null, panel: null,
  furn: [{ id: 1, t: 'bed', x: -3, z: -2.5, r: 0 }, { id: 2, t: 'chair', x: 2.5, z: -3, r: 0 }],
  owned: {}, placing: null, toast: '', toastId: 0, cam: 'inside', goal: null, goalHit: { id: '', m: 0 }, plots: [], tally: TALLY0(),
});
// ── 读档校验 ──
// 存档可能来自旧版本、别的设备，或者被改坏了。类型不对的字段一律丢掉、用默认值，不能让一个坏字段把界面弄崩。
const isObj = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v);
const num = (v: unknown) => typeof v === 'number' && Number.isFinite(v);
/** 默认值是空（null）的字段，或者取值有限定的字段：各自说清楚什么样才算对 */
const CHECK: Partial<Record<keyof State, (v: unknown) => boolean>> = {
  familyGrant: v => typeof v === 'number' && Number.isSafeInteger(v) && v >= 0,
  testFundsPaid: v => typeof v === "number" && Number.isSafeInteger(v) && v >= 0,
  sharePaid: v => typeof v === "number" && Number.isSafeInteger(v) && v >= 0,
  savingsBike:isMotorcycle,
  workProgress: v => {
    if (!isObj(v)) return false;
    const p = v as WorkProgress;
    if (!Object.hasOwn(JOBS,p.job) || !Number.isSafeInteger(p.day) ||
        (p.hours !== undefined && !SHIFT_HOURS.includes(p.hours)) ||
        !Number.isFinite(p.remaining) || p.remaining < 0 || p.remaining > shiftDurationMs(p.hours ?? DAILY_SHIFT_HOURS) ||
        !Number.isSafeInteger(p.deliveries) || p.deliveries < 0) return false;
    const t = p.task;
    if (t === undefined) return true;
    return !!t && Number.isInteger(t.q) && !!QUIZ[t.q] && typeof t.note === 'string' &&
      Number.isFinite(t.multiplier) && t.multiplier >= 0 && t.multiplier <= 5 &&
      !!t.result && (t.result.answer === null || [0,1,2].includes(t.result.answer)) &&
      (t.result.score === undefined || (Number.isFinite(t.result.score) && t.result.score >= 0 && t.result.score <= 1)) &&
      (t.result.note === undefined || typeof t.result.note === 'string');
  },
  paycheques: validPaycheques,
  residentFriends: v => Array.isArray(v) && v.every(i => Number.isSafeInteger(i) && i >= 0) && new Set(v).size === v.length,
  lastShiftDay: v => typeof v === "number" && Number.isSafeInteger(v) && v >= -1,
  job: (v) => typeof v === 'string' && !!JOBS[v], home: (v) => typeof v === 'string' && !!HOMES[v], dream: (v) => typeof v === 'string' && !!DREAMS[v],
  district: (v) => typeof v === 'string' && !!DISTRICTS[v as District], style: (v) => typeof v === 'string' && !!STYLES[v as WorkStyle],
  sick: (v) => typeof v === 'string' && !!SICK[v as Sick], car: (v) => typeof v === 'string' && !!CARS[v],
  motorcycle: isMotorcycle,
  goal: (v) => typeof v === 'string' && BUYABLE.includes(v), goalHit: (v) => isObj(v) && typeof v.id === 'string' && num(v.m),
  plots: (v) => Array.isArray(v) && v.length <= 600 && v.every((p) => isObj(p) && typeof p.key === 'string' && p.key.length <= 40 && num(p.paid) && (p.paid as number) >= 0),
  pet: (v) => isObj(v) && typeof v.kind === 'string' && !!PETS[v.kind as PetKind] && typeof v.name === 'string' && num(v.love),
  orders: (v) => Array.isArray(v) && v.every((o) => isObj(o) && num(o.eta) && typeof o.food === 'string' && !!FOODS[o.food]),
  stocks: (v) => isObj(v) && Object.entries(v).every(([k, h]) => !!STOCKS[k] && isObj(h) && num((h as { n: unknown }).n)),
  co: (v) => isObj(v) && typeof v.name === 'string' && num(v.staff), debt: (v) => isObj(v) && num(v.amt) && num(v.due),
  garden: (v) => Array.isArray(v) && v.every((g) => g === null || (isObj(g) && typeof g.crop === 'string' && !!CROPS[g.crop] && num(g.day))),
  nb: (v) => isObj(v) && Object.values(v).every((x) => isObj(x) && num(x.v) && num(x.talk) && num(x.gift)),
  perks: (v) => isObj(v) && Object.values(v).every(num), ext: (v) => isObj(v) && Object.values(v).every(num), biz: (v) => isObj(v) && Object.values(v).every(num),
  skills: (v) => isObj(v) && Object.values(v).every(num),
  fixed: (v) => Array.isArray(v) && v.every((f) => isObj(f) && num(f.amt) && num(f.due)),
  furn: (v) => Array.isArray(v) && v.every((f) => isObj(f) && typeof f.t === 'string' && num(f.x) && num(f.z)),
  gold: (v) => num(v) && Number.isInteger(v) && (v as number) >= 0 && (v as number) <= GOLD_MAX,
  veg: (v) => num(v) && Number.isInteger(v) && (v as number) >= 0 && (v as number) <= 3, tally: tallyOk,
  ach: (v) => Array.isArray(v) && v.every((x) => typeof x === 'string'), stamps: (v) => Array.isArray(v) && v.every((x) => typeof x === 'string'),
  owns: (v) => Array.isArray(v) && v.every((x) => typeof x === 'string' && !!HOMES[x]), dreamsDone: (v) => Array.isArray(v) && v.every((x) => typeof x === 'string'), trips: (v) => Array.isArray(v) && v.length <= 200 && v.every((x) => typeof x === 'string'),
  trialNotes: v => Array.isArray(v) && v.length <= 200 && v.every(n => typeof n === 'string' && n.length <= 500),
  ledger: (v) => Array.isArray(v) && v.every((l) => isObj(l) && num(l.amt) && typeof l.note === 'string'),
  sms: (v) => Array.isArray(v) && v.every((m) => isObj(m) && typeof m.from === 'string' && typeof m.text === 'string'),
};
/** 从一份读进来的东西里挑出能用的字段 */
// Pick a clear display spot near the front of the room. A trade keeps the spot the player chose.
function displayBike(furn: Furn[], bike: MotorcycleId, home: string, ext = 0): Furn[] {
  if (furn.some(f => isMotorcycle(f.t))) return furn.map(f => isMotorcycle(f.t) ? {...f, t:bike} : f);
  const room = roomSize(home, ext);
  const footprint = ROOM_ITEMS[bike];
  for (let z=room.d/2-footprint.d/2-.75; z>=-room.d/2+footprint.d/2+.75; z--) {
    for (let x=room.w/2-footprint.w/2-.75; x>=-room.w/2+footprint.w/2+.75; x--) {
      const clear = furn.every(f => {
        const item=ROOM_ITEMS[f.t] || {w:2,d:2};
        const [w,d]=f.r%2 ? [item.d,item.w] : [item.w,item.d];
        return Math.abs(f.x-x)>(w+footprint.w)/2+.35 || Math.abs(f.z-z)>(d+footprint.d)/2+.35;
      });
      if (clear) return [...furn,{t:bike, x, z, r:0, id:furn.reduce((n,f)=>Number.isFinite(f.id)?Math.max(n,f.id):n,0)+1}];
    }
  }
  return furn;
}

export function cleanSave(o: unknown): Partial<State> {
  const out: Record<string, unknown> = {}; if (!isObj(o)) return out; const def = fresh() as unknown as Record<string, unknown>;
  for (const k of SAVED) {
    const v = k === 'district' && typeof o[k] === 'string' ? currentDestination(o[k]) : o[k]; if (v === undefined || v === null) continue; const d = def[k], check = CHECK[k];
    let ok: boolean;
    if (check) ok = check(v);
    else if (d === null || d === undefined) ok = true; // 默认是空、又没有专门的检查：照收（只有少数几个不会让界面出错的字段）
    else if (Array.isArray(d)) ok = Array.isArray(v);
    else if (typeof d === 'number') ok = num(v);
    else if (typeof d === 'object') ok = isObj(v);
    else ok = typeof v === typeof d;
    if (ok) out[k] = v;
  }
  if (out.skills) out.skills = { ...(def.skills as object), ...(out.skills as object) };
  const saved = out as Partial<State>;
  if (saved.stamps?.some(key => key === 'd:xichong' || key === 'p:xichong:sp_xichong')) {
    saved.stamps = [...new Set(saved.stamps.map(key => key === 'd:xichong' ? 'd:maluan' : key === 'p:xichong:sp_xichong' ? 'p:maluan:sp_maluan' : key))];
  }
  if (saved.stamps?.includes('p:nantou:guandi')) {
    saved.stamps = [...new Set(saved.stamps.map(key => key === 'p:nantou:guandi' ? 'p:cathedral:sp_cathedral' : key))];
  }
  if (saved.ebike && !saved.bikeStoredAway) {
    const home = saved.home || String(def.home);
    saved.furn = displayBike(saved.furn || def.furn as Furn[], ownedMotorcycle(saved.motorcycle), home, saved.ext?.[home]);
  }
  return saved;
}

function load(): State {
  const s = fresh();
  try {
    const j = typeof localStorage !== 'undefined' ? localStorage.getItem(KEY) : null;
    if (j) Object.assign(s, cleanSave(JSON.parse(j)));
  } catch { /* 存档坏了就用新档 */ }
  if (s.created && ABROAD.includes(s.district)) s.mode = 'street'; /* 人在水牛城时关掉页面，回来还站在水牛城街上：不然刷新一下就白白回了多伦多，省掉过境费 */
  return s;
}
let state: State = load();
let workHiddenSince = 0;
const subs = new Set<() => void>();
let saveT: ReturnType<typeof setTimeout> | null = null, noSave = false;
function writeSave() { if (noSave) return; try { localStorage.setItem(KEY, exportSave()); } catch { /* 忽略 */ } }
/* 每次改动之后过两秒半存一次（以前是 0.8 秒，等于一直在写）；页面要关、要切走的时候立刻存一次，所以不会丢 */
function save() {
  if (saveT || noSave) return;
  saveT = setTimeout(() => { saveT = null; writeSave(); }, 2500);
}
/** 马上把还没写的改动写下去（页面要关了、切到后台了） */
export function flushSave() { if (saveT || state.shift || state.ride) { if(saveT) clearTimeout(saveT); saveT = null; writeSave(); } }
/** 这一页从现在起不再存档。两种情况要用：马上要清掉存档再刷新（不然刷新前排着队的那次存档会把旧角色又写回去，接着被传到新账号上）；
 *  同一个游戏在另一个标签页里也开着（两边每隔几秒互相覆盖，后台那一页的旧进度会赢） */
export function stopSaving() { noSave = true; if (saveT) { clearTimeout(saveT); saveT = null; } }
export const savingStopped = () => noSave;
export const get = () => state;
export function set(p: Partial<State>) { state = { ...state, ...p }; subs.forEach((f) => f()); save(); }
const sub = (f: () => void) => { subs.add(f); return () => { subs.delete(f); }; };
export function useGame<T>(sel: (s: State) => T): T { return useSyncExternalStore(sub, () => sel(state), () => sel(state)); }

// ── 时间 ──
const WEEK = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
export function clock(mins: number) {
  const day = Math.floor(mins / 1440), m = Math.floor(mins % 1440), hh = Math.floor(m / 60), mm = m % 60;
  return { day: day + 1, week: WEEK[day % 7], hh, mm, text: `${hh < 10 ? '0' : ''}${hh}:${mm < 10 ? '0' : ''}${mm}`, night: hh >= 19 || hh < 6 };
}
export const dayOf = (mins: number) => Math.floor(mins / 1440);
export function toast(t: string) { set({ toast: t, toastId: state.toastId + 1 }); }
const clamp = (v: number) => Math.max(0, Math.min(100, v));
const NEED_KEYS = Object.keys(NEEDS) as Need[];

/** 心情 0–100：六项需求的平均，加上钱和住处带来的加减 */
export function moodOf(s: State): number {
  const avg = NEED_KEYS.reduce((a, k) => a + s[k], 0) / NEED_KEYS.length;
  let m = avg;
  if (s.money < 50) m -= 8; if (s.money + s.bank >= 20000) m += 6; if (s.owed > 0) m -= 12;
  m += HOMES[s.home]?.comfort ?? 0; m += Math.min(10, s.furn.length * 1.2);
  m += roomComfort(s.furn, !!s.pet) * 0.6; /* catalog pieces: lighting, art, luxury … make the room nicer (furnCatalog.ts) */
  for (const k of NEED_KEYS) if (s[k] < 15) m -= 5;
  if (s.sick) m -= s.sick === 'heat' ? 8 : 14;
  if (s.car) m += CARS[s.car]?.mood ?? 0;
  // 宠物：喂过的日子心情好一点；饿着它，自己也不好受
  if (s.pet) m += dayOf(s.mins) - s.pet.fed <= 1 ? 3 + Math.round(s.pet.love / 25) : -6;
  return clamp(m);
}
export const moodLabel = (m: number) => (m >= 80 ? '😄 Very happy' : m >= 62 ? '😀 Happy' : m >= 45 ? '😐 Okay' : m >= 28 ? '😕 A bit down' : '😣 Very down');

// ── 钱、短信、需求 ──
/** 所有收支都走这里，会记进银行流水 */
/** 欠款滚滞纳金的上限 */
const OWED_CAP = 20000;
/** 自动扣款（房租、月供、工资、贷款）：现金不够就从银行存款里补。以前只看现金，钱都存在银行的人会被当成“没钱” */
function charge(amt: number, note: string): boolean {
  if (!(amt > 0)) return true;
  if (state.money + state.bank < amt) return false;
  if (state.money < amt) { const short = amt - state.money; set({ bank: state.bank - short, money: state.money + short }); }
  pay(-amt, note); return true;
}
export function remember(tag:string, message:string) {
  if (!config().enabled || state.trialNotes.some(n=>n.startsWith(tag+'|'))) return;
  set({trialNotes:[...state.trialNotes, tag+'|Day '+(dayOf(state.mins)+1)+'|'+message].slice(-200)});
}
export function receiveTestFunds(total: number) {
  if (savingStopped()) return false;
  const patch = creditPatch(state, total);
  if (!patch) return false;
  set(patch); flushSave(); checkGoal();
  toast('Testing funds added to your wallet');
  return true;
}
export function collectShareBonus(total: number) {
  if (!state.created || !Number.isSafeInteger(total) || total <= state.sharePaid || savingStopped()) return false;
  const amount = total - state.sharePaid, note = 'Sharing bonus';
  set({ sharePaid: total, money: state.money + amount, ledger: [{ t: state.mins, amt: amount, note }, ...state.ledger].slice(0, 60) });
  flushSave(); checkGoal(); toast('Sharing bonus +$' + amount + ' in game cash');
  return true;
}
export function pay(amt: number, note: string) {
  if (!amt || !Number.isFinite(amt)) return; // 不是正常数字的金额一律不记账
  if(config().enabled && state.created) {
    if(amt>0 && /wage|salary|paycheque|\bpay\b|earnings|revenue|business income/i.test(note)){remember('firstIncome',note+' +$'+amt);metric('achievement');}
    if(note.startsWith('First week\'s rent'))remember('firstMove',note);
    if(note.startsWith('Took over') || note==='Lemon tea supplies and space')remember('firstBusiness',note);
  }
  sfx(amt > 0 ? 'coin' : 'spend');
  set({ money: state.money + amt, ledger: [{ t: state.mins, amt, note }, ...state.ledger].slice(0, 60) });
  checkGoal();
}
export function addSms(from: string, text: string, me = false) {
  const id = state.sms.reduce((a, m) => Math.max(a, m.id), 0) + 1;
  const message = { id, from, text, t: state.mins, at: Date.now(), read: me, me };
  set({ sms: [message, ...state.sms].slice(0, 120) });
  rememberMail([message]);
}
export function readSms(from: string) { if (!state.sms.some(m => m.from === from && !m.read)) return; set({ sms: state.sms.map((m) => (m.from === from ? { ...m, read: true } : m)) }); }
/** 给某项需求加减 */
export function bump(k: Need, v: number) { if (k === 'social' && v > 0 && state.traits.includes('social')) v *= 1.5; set({ [k]: clamp(state[k] + v) } as Partial<State>); }
export function gainSkill(k: Skill, v: number) {
  v *= 1 + 0.15 * perk('quick'); if (k === 'code' && nbOk('li')) v *= 1.1; v *= learnOf(state.origin); /* 出身不同，学东西快慢不同（origins.ts） */ if (k === 'fit' && state.traits.includes('gym')) v *= 1.5; if (k === 'code' && state.traits.includes('nerd')) v *= 1.5;
  set({ skills: { ...state.skills, [k]: Math.min(10, +(state.skills[k] + v).toFixed(2)) } });
}

// ── 每日：任务、签到、寻宝、随机事件 ──
function seeded(n: number) { let s = (n + 1) * 2654435761 % 2147483647; return () => (s = (s * 48271) % 2147483647) / 2147483647; }
// Only report accepted game transitions. Assigned objectives, deliberate
// choices and collected rewards are different actions in the admin timeline.
function task(key: string, phase: TaskPhase, result: {choice?:number; score?:number} = {}) {
  if (!state.created) return;
  recordPlay(key, phase, result.score, {gameDay:dayOf(state.mins) + 1, choice:result.choice});
}
export function selectFirstMeet(choice: 0 | 1) {
  if (!state.starter.ready && starterTask(state.starter)?.id === 'meetPlayer') task('starter:meetPlayer', 'selected', {choice});
}
function assignStarter() {
  const current = starterTask(state.starter);
  if (current) task('starter:' + current.id, 'assigned');
}
function assignDaily() {
  const {day, ids} = state.daily;
  if (day < 0 || !state.created) return;
  for (const id of ids) task('daily:' + id, 'assigned');
  task('wish:' + WISHES.indexOf(wishOf(day)), 'assigned');
  task('treasure:' + (day % GEMS.length), 'assigned');
}
function rollDay(day: number) {
  if(day===1 && state.created)remember('dayOne','Day one done: cash $'+state.money+', living in '+HOMES[state.home].name);
  if(day===7 && state.created)remember('week','First week in Toronto done: cash on hand $'+state.money);
  const r = seeded(day * 7 + 13); const pool = Object.keys(MISSIONS); const ids: string[] = [];
  while (ids.length < 3) { const id = pool[Math.floor(r() * pool.length)]; if (!ids.includes(id)) ids.push(id); }
  // 第 1 天不出事；之后大约六成的日子有一件事
  let ev: string | null = null;
  // 节日按日子固定出现，优先于随机事件；随机事件只从不是节日的那些里抽
  const fest = festivalOf(day);
  if (fest) { ev = fest; r(); r(); }
  else if (day > 0 && r() < 0.6) { const keys = Object.keys(EVENTS).filter((k) => !EVENTS[k].fest); ev = keys[Math.floor(r() * keys.length)]; }
  set({ daily: { day, ids, done: [], claimed: [], bonus: false }, gem: { day, found: false }, event: { day, id: ev } }); assignDaily(); runOriginBeat(state, day, worthOf(state), { set, addSms, toast }); /* 签上第一关（originBeats.ts）：要在下面自动扣小额贷之前看，背债那一关靠这个顺序 */
  // 宠物两天没喂：邻居来敲门
  if (state.pet && day - state.pet.fed >= 2) {
    set({ pet: { ...state.pet, love: Math.max(0, state.pet.love - 10) } });
    addSms('Auntie next door', `Hey buddy, the ${PETS[state.pet.kind].name} in your room cried all night. Did you forget to feed it?`);
  }
  if (ev) {
    const e = EVENTS[ev];
    // 罚款、破财这类事件最多扣到身上没钱为止，不会扣成负数
    if (e.money) {
      const loss = e.money < 0 ? Math.min(-e.money, Math.max(0, Math.floor(state.money))) : 0;
      pay(e.money < 0 ? -loss : e.money, e.name);
      if (loss > 0 && insured()) { const back = Math.round(loss / 2); pay(back, 'Comprehensive insurance payout'); addSms('6ix Insurance', `[6ix Insurance] Your claim for "${e.name}" has been paid: $${back}.00.`); }
    }
    if (e.rent && state.rent > 0) set({ rent: Math.max(100, state.rent + e.rent) }); // 住自己的房，房东涨租管不着
    if (e.need) for (const [k, v] of Object.entries(e.need)) bump(k as Need, v as number);
    if (e.sms) addSms(e.sms[0], e.sms[1]);
    toast(e.text);
  }
  // 小额贷：到期自动扣；扣不到就连本带息滚到下一期，催收短信也来了
  if (state.debt && day >= state.debt.due) {
    const d = state.debt;
    if (charge(d.amt, 'Small loan repayment due')) { set({ debt: null }); addSms('Bay Street Bank', `[Bay Street Bank] Your small loan of $${d.amt}.00 is paid in full.`); toast(`Small loan came due: $${d.amt} repaid automatically`); }
    else { const more = Math.min(DEBT_CAP, Math.round(d.amt * (1 + DEBT_RATE))); /* 利滚利有个顶，不会滚成天文数字 */ set({ debt: { amt: more, due: day + DEBT_DAYS } }); addSms('Bay Street Bank', `[Bay Street Bank] We couldn't withdraw your small loan payment. The loan has been extended ${DEBT_DAYS} days and you now owe $${more}.00. Please pay soon to protect your credit score.`); toast(`No money for the small loan, so it rolled over: you now owe $${more}`); }
  }
  // 生意：每天早上结一次账
  let income = 0; for (const [id, n] of Object.entries(state.biz)) { const b = BIZ[id]; if (b && n > 0) income += Math.round((b.min + r() * (b.max - b.min)) * (1 + state.skills.biz * 0.08) * (1 + 0.08 * perk('trade'))); }
  if (income > 0) { pay(income, 'Business income'); addSms('Bay Street Bank', `[Bay Street Bank] Your business took in $${income}.00 yesterday.`); }
  // 公司：每个员工带来一份营收，要发工资、交办公室租金。人少的时候是亏的
  if (state.co) {
    const co = state.co; let rev = 0;
    for (let i = 0; i < co.staff; i++) rev += Math.round((CO.min + r() * (CO.max - CO.min)) * (1 + state.skills.biz * 0.06) * (1 + 0.08 * perk('trade')));
    const cost = co.staff * CO.wage + CO.office, net = rev - cost;
    if (net < 0 && state.money + state.bank < -net) {
      // 发不出工资：有人就走一个，没人了就关门
      if (co.staff > 0) { set({ co: { ...co, staff: co.staff - 1 } }); addSms(co.name, `Boss, there's no pay this month, so I'm leaving. I wish the company all the best.`); toast(`${co.name} couldn't make payroll, and one employee left`); }
      else { set({ co: null }); addSms('Business Registry', `[Toronto Business Registry] ${co.name} has been dissolved for long-overdue office rent.`); toast(`${co.name} couldn't hold on and was dissolved`); }
    } else if (net < 0) { charge(-net, `${co.name} loss`); toast(`${co.name} lost $${-net} today`);
      addSms('Bay Street Bank', `[Bay Street Bank] ${co.name} yesterday: revenue $${rev}.00, wages -$${co.staff * CO.wage}.00, rent -$${CO.office}.00, loss $${-net}.00.`);
    } else if (net) {
      pay(net, net > 0 ? `${co.name} profit` : `${co.name} loss`);
      addSms('Bay Street Bank', `[Bay Street Bank] ${co.name} yesterday: revenue $${rev}.00, wages -$${co.staff * CO.wage}.00, rent -$${CO.office}.00, ${net >= 0 ? 'profit' : 'loss'} $${Math.abs(net)}.00.`);
    }
  }
  // 暴风雪天：阳台上的菜被刮坏
  if (state.event.day === day && state.event.id === 'typhoon' && state.garden.some(Boolean)) { set({ garden: [] }); toast('The blizzard blew every vegetable off the balcony'); }
  // 身体：上火值每天退一点；冰雨天、暴雨、通宵之后容易感冒
  set({ heat: Math.max(0, state.heat - 1) });
  // 小病拖几天自己也会好：不然没钱看病的人会一直上不了班。上火等火气退了就好；肠胃炎每天早上有四成机会自己好
  if (state.sick === 'heat' && state.heat <= 0) { set({ sick: null }); toast('The heartburn has finally settled down'); }
  else if (state.sick === 'stomach' && r() < 0.4) { set({ sick: null }); toast('Your stomach has finally settled. Next time, wash your hands before you eat'); }
  if (!state.sick && day > 0) {
    const risky = ev === 'huinan' || ev === 'rain' || state.energy < 12 || state.hygiene < 12;
    if (risky && r() < 0.45) getSick('cold');
  }
  // 银行活期利息：每天万分之五（游戏数值）
  if (state.bank > 0) { const i = Math.floor(state.bank * 0.0005); if (i > 0) { set({ bank: state.bank + i }); addSms('Bay Street Bank', `[Bay Street Bank] Your savings earned $${i}.00 in interest. Current balance: $${state.bank}.`); } }
}
export const todayGem = () => GEMS[dayOf(state.mins) % GEMS.length];
export const todayEvent = () => (state.event.day === dayOf(state.mins) && state.event.id ? EVENTS[state.event.id] : null);
/** 新手任务：当前这一步做完了 */
export function hit(id: string) {
  const st = state.starter; const cur = starterTask(st); if (!cur || st.ready || cur.id !== id) return;
  task('starter:' + id, 'finish');
  set({ starter: { ...st, ready: true } }); toast(`Starter task done: ${cur.name} (tap the top left to collect $${cur.reward})`); sfx('ok');
}
export function claimStarter() {
  const st = state.starter; const cur = starterTask(st); if (!cur || !st.ready) return;
  set({ starter: { ...st, step: st.step + 1, ready: false } }); pay(cur.reward, 'Starter task'); set({ xp: state.xp + 1 });
  task('starter:' + cur.id, 'claimed'); assignStarter();
}
export function skipFirstMeet() {
  const st = state.starter;
  if (st.ready || starterTask(st)?.id !== 'meetPlayer') return;
  set({ starter: { ...st, step: st.step + 1, ready: false } });
  task('starter:meetPlayer', 'skipped'); assignStarter();
}
const STARTER_OF: Record<string, string> = { eat: 'eat', shower: 'shower', work: 'work', decorate: 'buy', hqb: 'metro', post: 'post', save: 'save' };
/** 完成了某类事情：推进今日任务 */
/** 黑话小考交卷：一天只算一次。答对越多口才涨得越多，全对另有经验 */
export const QUIZ_N = 5;
export function finishSlangQuiz(right: number) {
  const day = dayOf(state.mins); if (state.quizDay === day || !state.created) return false;
  const n = Math.max(0, Math.min(QUIZ_N, Math.floor(right)));
  recordPlay('game:slang', 'finish', Math.round(100 * n / QUIZ_N));
  set({ quizDay: day, xp: state.xp + n * 2 + (n === QUIZ_N ? 6 : 0) }); if (n > 0) gainSkill('talk', n * 0.04); bump('fun', 4 + n * 2);
  advance(10); hit('quiz'); wishHit('quiz');
  toast(n === QUIZ_N ? '🎓 Five out of five! The neighbours say you sound like a local. Charisma and XP went up' : n >= 3 ? `${n} right. A few more months and you'll be a long-time Torontonian` : `Only ${n} right. No worries, try again tomorrow`);
  return true;
}
/** 发生了一件事：看看是不是正好满足了今天的心愿 */
export function wishHit(kind: string, id = '') {
  const day = dayOf(state.mins); if (state.wishDay === day || !state.created) return;
  const w = wishOf(day); if (!w.ok(kind, id)) return;
  task('wish:' + WISHES.indexOf(w), 'finish');
  set({ wishDay: day, xp: state.xp + WISH_XP }); bump('fun', 12); set({ mood: moodOf(state) });
  toast(`💫 Wish granted: ${w.text.replace('I want to ', '')}. That feels good. XP +${WISH_XP}`); sfx('ok');
}
export function mark(id: string) {
  wishHit('mark', id);
  if (STARTER_OF[id]) hit(STARTER_OF[id]);
  const d = state.daily; if (d.day !== dayOf(state.mins) || !d.ids.includes(id) || d.done.includes(id)) return;
  task('daily:' + id, 'finish');
  set({ daily: { ...d, done: [...d.done, id] } }); toast(`Daily task done: ${MISSIONS[id].name} (collect your reward in "Today's Hustle")`);
}
export function claimMission(id: string) {
  const d = state.daily; if (!d.done.includes(id) || d.claimed.includes(id)) return;
  task('daily:' + id, 'claimed');
  set({ daily: { ...d, claimed: [...d.claimed, id] } }); pay(MISSIONS[id].reward, 'Daily task'); toast(`Collected $${MISSIONS[id].reward}`);
}
export function claimBonus() {
  const d = state.daily; if (d.bonus || d.claimed.length < 3) return;
  task('daily:bonus', 'claimed');
  set({ daily: { ...d, bonus: true } }); pay(150, 'Daily tasks all clear'); set({ xp: state.xp + 3 }); toast('All three tasks done: bonus $150, XP +3'); set({ tally: tallyUp(state.tally, 'clear') });
}
export function checkin() {
  const day = dayOf(state.mins), c = state.checkin; if (c.last === day) return toast('Already checked in today');
  const streak = c.last === day - 1 ? (c.streak % 7) + 1 : 1; const amt = CHECKIN[streak - 1];
  set({ checkin: { streak, last: day } }); pay(amt, `Check-in streak: day ${streak}`); toast(`Check-in day ${streak}: collected $${amt}`);
}
/** 进店时调用：算寻宝、去某区的任务 */
/** 盖一个章（已经盖过、或者不在集邮册里的不算）。返回这次是不是新盖的 */
export function stamp(key: string): boolean {
  const def = STAMPS[key]; if (!def || !state.created || state.stamps.includes(key)) return false;
  set({ stamps: [...state.stamps, key] }); hit('stamp'); wishHit('stamp'); pay(STAMP_REWARD, `Stamp: ${def.name}`); bump('fun', 4);
  toast(`📍 Stamped "${def.name}" +$${STAMP_REWARD}  ${def.fact}`);
  for (const s of ALBUM) if (!state.stampSets.includes(s.id) && s.stamps.every((x) => state.stamps.includes(x.key))) {
    set({ stampSets: [...state.stampSets, s.id] }); pay(s.reward, `Completed "${s.name}"`); toast(`🎉 Completed "${s.name}"! Reward $${s.reward}`);
  }
  if (state.stamps.length === STAMP_TOTAL && !state.stampSets.includes('all')) {
    set({ stampSets: [...state.stampSets, 'all'] }); pay(ALBUM_REWARD, 'Stamp Album complete'); toast(`🏆 Stamp Album complete! You really know Toronto now. Reward $${ALBUM_REWARD}`);
  }
  return true;
}
/** 路人有没有事拜托你：手上没活、今天没接满才会有。返回拜托的话（没有就返回 null） */
export function offerErrand(): string | null {
  const day = dayOf(state.mins); const log = state.errandLog.day === day ? state.errandLog : { day, n: 0 };
  if (state.errand || log.n >= ERRANDS_PER_DAY) return null;
  // 不派“就在这条街上就能办”的活，至少要走一段
  const ids = Object.keys(ERRANDS).filter((id) => ERRANDS[id].district !== state.district);
  const id = ids[Math.floor(Math.random() * ids.length)]; if (!id) return null;
  task('errand:' + id, 'assigned');
  set({ errand: id, errandLog: { day, n: log.n + 1 } }); toast(`🧧 Took an errand: ${ERRANDS[id].task} (fee $${ERRANDS[id].reward})`);
  return ERRANDS[id].ask;
}
/** 不想跑了 */
export function dropErrand() { if (!state.errand) return; task('errand:' + state.errand, 'dropped'); set({ errand: null }); toast('You told the neighbour sorry, you can\'t do this run after all'); }
export function enterPlace(place: string) {
  set({ panel: place, tally: tallyUp(state.tally, 'in:' + state.district + ':' + place) }); sfx('door'); stamp(`p:${state.district}:${place}`);
  const er = state.errand ? ERRANDS[state.errand] : null;
  if (er && er.place === place && (!er.district || er.district === state.district)) {
    task('errand:' + state.errand, 'finish');
    set({ errand: null }); pay(er.reward, 'Neighbour errand fee'); bump('social', 10); set({ xp: state.xp + 1 }); toast(`✅ ${er.thanks} +$${er.reward}`);
  }
  const g = todayGem();
  if (state.gem.day === dayOf(state.mins) && !state.gem.found && g.place === place && g.district === state.district) {
    task('treasure:' + GEMS.indexOf(g), 'finish');
    set({ gem: { ...state.gem, found: true } }); pay(200, 'Daily treasure hunt'); bump('fun', 20); toast('💎 Found today\'s gem! $200 in your pocket');
  }
}

/** 时间前进 m 分钟：需求自然下降，处理到货的外卖、每天的事件、到期的房租 */
export function advance(m: number, opt: { rest?: boolean } = {}) {
  const s = state; const mins = s.mins + m; const day = dayOf(mins);
  const p: Partial<State> = { mins };
  const hr = todOf(s.mins) / 60, isNight = hr >= 19 || hr < 6, T = s.traits; /* 是不是夜里，看现实里的钟（realClock.ts；测试里看游戏的钟） */
  for (const k of NEED_KEYS) {
    if (k === 'energy' && opt.rest) continue;
    let rate = NEEDS[k].perHour;
    if (k === 'energy' && isNight && T.includes('night')) rate *= 0.7;
    if (k === 'hygiene' && T.includes('clean')) rate *= 0.65;
    if (k === 'fun' && T.includes('chill')) rate *= 0.7;
    p[k] = clamp(s[k] - (m / 60) * rate);
  }
  set(p);
  if (day !== s.daily.day) rollDay(day);
  // 外卖到了
  const due = state.orders.filter((o) => o.eta <= mins);
  if (due.length) {
    set({ orders: state.orders.filter((o) => o.eta > mins) });
    for (const o of due) { const f = FOODS[o.food]; set({ hunger: clamp(state.hunger + f.hunger), energy: clamp(state.energy + f.energy), fun: clamp(state.fun + f.fun) }); addSms('6ix Eats', `[6ix Eats] Your ${f.name} has been delivered. Your courier says enjoy your meal.`); toast(`Delivery's here: ${f.name}`); set({ tally: tallyUp(state.tally, 'eat:' + o.food) }); if (isMeal(f)) mark('eat'); /* 点一杯奶茶不算“吃了一顿饭” */ }
  }
  // 定期存款到期：本金加利息转回活期
  if (state.fixed.some((f) => f.due <= day)) {
    let back = 0; for (const f of state.fixed) if (f.due <= day) back += Math.round(f.amt * (1 + FIXED_RATE));
    set({ fixed: state.fixed.filter((f) => f.due > day), bank: state.bank + back });
    addSms('Bay Street Bank', `[Bay Street Bank] Your term deposit has matured. $${back}.00 in principal and interest has been moved to your savings.`); toast(`Term deposit matured: $${back.toLocaleString()} moved back to savings`);
  }
  // 憋不住 / 累倒
  /* 睡觉（包括离线补觉）的时候不会“憋不住”：憋到头了就是醒来第一件事要上厕所 */
  if (state.bladder <= 0 && opt.rest) set({ bladder: 4 });
  else if (state.bladder <= 0) { set({ bladder: 60, hygiene: clamp(state.hygiene - 50) }); toast('You just couldn\'t hold it any longer… better go home and shower'); }
  if (state.energy <= 0 && !opt.rest) { set({ energy: 15, mins: state.mins + 180, hygiene: clamp(state.hygiene - 15), hunger: clamp(state.hunger - 12), mood: clamp(state.mood - 8) }); toast('You were so tired you fell asleep by the road and woke up three hours later. Everything aches. Go home and get some real sleep'); }
  // 房租
  if (day >= state.rentDay) {
    const rent = Math.round(state.rent * (nbOk('chen') ? 0.95 : 1)); set({ rentDay: state.rentDay + 7 });
    // 政府廉租房：轮候的人每周摇一次号
    if (state.gongzu === 0) {
      if (Math.random() < GONGZU_ODDS) { set({ gongzu: 1 }); addSms('Toronto Housing', '[Toronto Housing] Congratulations! Your name came up in this round\'s community housing draw. Unit: Community Housing Unit (TCHC), Regent Park. Please arrange your move-in soon.'); toast('🎉 Your community housing number came up! Move in from "Find a Home" on your phone; weekly rent is only $280'); }
      else addSms('Toronto Housing', '[Toronto Housing] Result of this round\'s community housing draw: not selected. You keep your place on the waitlist for the next round.');
    }
    // 包租公 / 包租婆：名下没在住的房子，每周收一次租
    for (const id of state.owns) if (id !== state.home && HOMES[id]) { const got = Math.round(HOMES[id].rent * LET_RATE); pay(got, `Rental income (${HOMES[id].name})`); toast(`Rent collected: ${HOMES[id].name} $${got}`); }
    /* 大地图上买下的小楼：每栋每周一笔租金（plots.ts） */
    for (const p of state.plots) { const got = plotRent(p.paid); if (got > 0) pay(got, 'Rental income (small building)'); }
    /* 之前欠下的：有钱了（现金加存款）就自动补扣；还是没有就加 5% 滞纳金 */
    if (state.owed > 0) { const o = state.owed; if (charge(o, 'Arrears deducted')) { set({ owed: 0 }); toast(`Deducted the $${o} you owed from before`); } else { const more = Math.min(Math.max(o, OWED_CAP), Math.round(o * 1.05)); /* 滞纳金有个顶，不会无限滚 */ set({ owed: more }); toast(`Arrears still unpaid, late fee added: you now owe $${more}`); } }
    // 房贷：和房租同一天扣；钱不够就记到欠款里
    if (state.loan > 0) {
      const due = Math.min(state.loanPay, state.loan); set({ loan: state.loan - due });
      if (charge(due, 'Mortgage payment')) { addSms('Bay Street Bank', `[Bay Street Bank] Your mortgage payment of $${due}.00 has been withdrawn. Remaining balance: $${state.loan}.00.`); }
      else { set({ owed: state.owed + due }); addSms('Bay Street Bank', `[Bay Street Bank] Your mortgage payment of $${due}.00 failed and has been added to your arrears. Please pay as soon as you can.`); toast(`No money for the $${due} mortgage payment; it's been added to your arrears`); }
      if (state.loan <= 0) { set({ loanPay: 0 }); addSms('Bay Street Bank', '[Bay Street Bank] Congratulations! Your mortgage is paid in full.'); toast('🎉 Mortgage paid off!'); }
    }
    /* car insurance (2026-11-28): the weekly premium quoted on the dealer's checkout sheet (carShop.ts insWeek), same day as the rent; no money goes to arrears like the mortgage */
    if (state.car && CARS[state.car]) { const ins = insWeek(state.car); if (ins > 0) { if (charge(ins, `Car insurance (${CARS[state.car].name})`)) { /* paid */ } else { set({ owed: state.owed + ins }); toast(`No money for the $${ins} car insurance; it's been added to your arrears`); } } }
    if (rent <= 0) { /* 住自己的房，不用交租 */ }
    else if (charge(rent, `Rent (${HOMES[state.home].name})`)) { addSms('Mrs. Kowalski (Landlord)', `Got the rent, $${rent}. Thanks a lot. Be on time next week too.`); toast(`Paid rent $${rent}`); }
    else { set({ owed: state.owed + rent }); addSms('Mrs. Kowalski (Landlord)', `Dear, the $${rent} rent still isn't paid. Hurry up, don't drag it out.`); toast(`Not enough for the $${rent} rent. You owe the landlord for now…`); }
  } else if (day === state.rentDay - 1 && dayOf(s.mins) !== day && state.rent > 0) addSms('Mrs. Kowalski (Landlord)', `Hi everyone, rent is due tomorrow: $${state.rent}. Please have it ready.`);
  set({ mood: moodOf(state) });
}
export function payOwed() { if (state.owed <= 0) return; const o = state.owed; if (!charge(o, 'Arrears paid')) return toast('Cash plus savings still isn\'t enough to pay it off'); set({ owed: 0 }); toast(`Paid off $${o} in arrears`); }
let timer: ReturnType<typeof setInterval> | null = null;
/** 游戏时钟：现实 1 秒 = 游戏 2 分钟（一天约 12 分钟） */
const SEEN = 'szlife3d_seen';
/** 离开期间的补算：小人在原地歇一阵（人不挪地方）。最多补 8 个游戏小时，离开不到十分钟不算 */
export function catchUp(awayMs: number): number {
  if (!state.created || awayMs < 10 * 60 * 1000) return 0;
  const mins = Math.min(480, Math.floor((awayMs / 1000) * 2));
  set({ energy: clamp(state.energy + (mins / 60) * 11), bladder: Math.max(state.bladder, 96) });
  advance(mins, { rest: true });
  set({ mood: moodOf(state) });
  toast(`While you were away, your character rested for ${Math.round(mins / 60)} hours. Energy is back, and so is the hunger.`);
  return mins;
}
export function startClock() {
  if (timer) return () => {};
  workHiddenSince=0;
  try {
    const last = +(localStorage.getItem(SEEN) || 0); if (last) catchUp(Date.now() - last);
    localStorage.setItem(SEEN, String(Date.now()));
  } catch { /* 没有本地存储就不补算 */ }
  if (state.daily.day !== dayOf(state.mins)) rollDay(dayOf(state.mins));
  let n = 0, hiddenAt = 0;
  /* 切到后台的时候时钟停下。以前不停：浏览器会让后台页面慢慢走，挂一个小时回来，小人已经不吃不睡过了两天多，累倒好几回。
     回来的时候和“关掉再打开”一样补算：离开超过十分钟算小人原地歇了一阵，不到十分钟什么都不发生 */
  const onVis = () => {
    if (document.hidden) { hiddenAt = Date.now(); workHiddenSince=hiddenAt; flushSave(); try { localStorage.setItem(SEEN, String(hiddenAt)); } catch { /* 忽略 */ } }
    else if (hiddenAt) {
      const away = Date.now() - hiddenAt; hiddenAt = 0;workHiddenSince=0;
      if(state.shift?.until)set({shift:{...state.shift,until:state.shift.until+away}});
      if (state.ride) set({ ride: { ...state.ride, end: state.ride.end + away } }); /* 跑单的倒计时不算离开的这段 */
      catchUp(away); try { localStorage.setItem(SEEN, String(Date.now())); } catch { /* 忽略 */ }
    }
  };
  /* 同一个存档在另一个标签页里被写了：这一页不再存，免得两边互相覆盖 */
  const onStorage = (e: StorageEvent) => { if (e.key === KEY && !noSave) { /* 别的页面写了存档，或者清掉了存档（换账号、重置）：这一页都不能再写 */ stopSaving(); set({}); toast('This game is also open in another tab, so this page has stopped saving. Go back to that tab to play, or close it and refresh here'); } };
  if (typeof document !== 'undefined') { document.addEventListener('visibilitychange', onVis); window.addEventListener('pagehide', flushSave); window.addEventListener('storage', onStorage); }
  timer = setInterval(() => { if (typeof document !== 'undefined' && document.hidden) return; if (state.created && !state.shift && !state.ride) advance(1); if (++n % 20 === 0) { try { localStorage.setItem(SEEN, String(Date.now())); } catch { /* 忽略 */ } } }, 500);
  return () => { if (timer) clearInterval(timer); timer = null; if (typeof document !== 'undefined') { document.removeEventListener('visibilitychange', onVis); window.removeEventListener('pagehide', flushSave); window.removeEventListener('storage', onStorage); } };
}

// ── 动作 ──
/** 每项技能去哪儿练：卡在门槛上的时候告诉玩家 */
export const SKILL_WHERE: Record<Skill, string> = {
  fit: 'Lift at the gym in Liberty Village or jog by Lake Ontario at night; physical jobs count too', talk: 'English conversation class at the Adult Learning Centre downtown; waiting tables and handing out flyers count too',
  code: 'Coding class at the Adult Learning Centre, studying at the library, soldering at Pacific Mall', cook: 'Cooking class at the Adult Learning Centre; cooking at home and growing vegetables count too', biz: 'Small business class at the Adult Learning Centre, a market stall, flipping phones at Pacific Mall',
};
export function canTake(id: string): string | null {
  const j = JOBS[id]; if (!j) return 'No such job';
  if (state.xp < j.needXp) return `Needs ${j.needXp} XP (you have ${Math.floor(state.xp)})`;
  if ((id === 'rider' || j.ebike) && state.ebike === 0) return 'Needs a motorcycle (buy one at the Auto Mall downtown)';
  if (j.car && !state.car) return 'Needs a car of your own (Downtown Auto Mall)';
  if (j.edu && state.edu < j.edu) return `Needs a ${EDU[j.edu]} (go to night school at the Adult Learning Centre downtown)`;
  if (j.skill && state.skills[j.skill[0]] < j.skill[1]) return `Needs ${({ fit: 'Fitness', talk: 'Charisma', code: 'Tech', cook: 'Cooking', biz: 'Business' })[j.skill[0]]} level ${j.skill[1]} (${SKILL_WHERE[j.skill[0]]})`;
  return null;
}
export function takeJob(id: string) {
  if (state.shift || state.ride) return toast("Finish your current shift first.");
  if (state.job === id) return;
  const why = canTake(id); if (why) return toast(why);
  if(config().arm==='control' && state.created)metric('secondAction');
  if (state.job) {
    if (state.workProgress) task('shift:' + state.job, 'dropped');
    task('job:' + state.job, 'dropped');
  }
  task('job:' + id, 'selected');
  hit('job');
  set({ job: id, jobLv: 0, jobShifts: 0, workProgress: null }); toast(`Hired: ${JOBS[id].name}, ${wageLine(id)}`); addSms('Jobs', `[Jobs] Congratulations, you've been hired as "${JOBS[id].name}". ${JOBS[id].desc}`);
}
export function quitJob() { if (!state.job) return;
  if (!state.shift && (state.ride || state.workProgress)) task('shift:' + state.job, 'dropped');
  task('job:' + state.job, 'dropped');
  toast(`You quit your job as ${JOBS[state.job].name}. Grabbed your things and walked.`); if (state.shift) quitShift(); /* 上班上到一半辞职（卡靠右以后底栏的“工作”点得到了）：这一班作废、不发钱；不然没了工作、上班的卡不画，人就一直“在上班”走不开 */ set({ job: null, workProgress:null, ride: null, jobLv: 0, jobShifts: 0 }); }
/** 去上班：先检查能不能上，再弹出这一班的小测验 */
export const shiftComplete = (s: Pick<State, 'lastShiftDay'>, now = Date.now()) => s.lastShiftDay >= cityDayNumber(now);
export const NEXT_SHIFT = 'Shift complete. Your next shift opens at midnight in Toronto.';
export const onDuty = (s: Pick<State,'shift'|'ride'>) => !!(s.shift || s.ride);

export function pausedWork(s: Pick<State,'job'|'workProgress'|'shift'|'ride'>, now = Date.now()) {
  const p = s.workProgress;
  return !s.shift && !s.ride && p && p.job === s.job && p.day === cityDayNumber(now) ? p : null;
}

// Match the order of the station controls in Hud's ShiftCard. The quiz
// index is generated for every shift, even when another task is displayed.
function stationKey(job: string, shift: NonNullable<State['shift']>) {
  if (MASH_JOBS.includes(job)) return 'work:mash';
  if (SCREW_JOBS.includes(job)) return 'work:screw';
  return shift.m !== undefined && MOMENTS[shift.m] ? 'work:moment:' + shift.m : 'work:quiz:' + shift.q;
}
export function work(scheduledHours?:ShiftHours) {
  const resume = pausedWork(state);
  const hrs = resume?.hours ?? scheduledHours ?? normHours(state.hours);
  if (state.shift || state.ride) return;
  if (shiftComplete(state)) return toast(NEXT_SHIFT);
  const day = cityDayNumber(Date.now());
  const j = state.job ? JOBS[state.job] : null;
  if (!j) return toast('No job yet. Check the job ads board or the Jobs app on your phone');
  const ev = todayEvent(); if (ev?.noWork) return toast('The whole city is shut down for the blizzard. No work today');
  if (state.energy < 25) return toast('Too tired. Go back to your room and sleep first');
  if (state.hunger < 10) return toast('Too hungry to work. Go eat something first');
  if (state.sick === 'stomach') return toast('Stomach flu, and you can barely stand. See a walk-in clinic first');
  const tired = scheduledHours===undefined && hoursRefusal(hrs, state.energy); if (tired) return toast(tired); /* longer shifts need more energy in the tank */
  const remaining=resume?.remaining??shiftDurationMs(hrs);
  const progress = {job:state.job!, day, hours:hrs, remaining, deliveries:resume?.deliveries??0};
  momentX = resume?.task?.multiplier ?? 1;
  momentNote = resume?.task?.note ?? '';
  if (resume?.task) {
    // A break must not reroll the quiz, award a second skill gain or discard the bonus.
    task('shift:' + progress.job, 'resumed');
    set({hours:hrs, workProgress:progress, shift:{day, until:Date.now()+remaining, q:resume.task.q,
      order:[0,1,2], h:hrs, result:resume.task.result}, panel:null});
    return;
  }
  // 外卖骑手不答题：直接上街跑一趟单
  if (state.job === 'rider') {
    if (ABROAD.includes(state.district)) return toast('You\'re in Buffalo. Get back to Toronto before you take orders');
    if (state.mode !== 'street') go('street', state.district);
    task('shift:rider', resume ? 'resumed' : 'start');
    set({ hours:hrs,workProgress:progress,ride: { day, end: performance.now() + remaining, n: progress.deliveries, kind: 'pick', at: null }, panel: null });
    toast(`🛵 Deliveries are on! The more you drop off during your shift, the more you earn. Follow the yellow beam`); return;
  }
  const order = [0, 1, 2].sort(() => Math.random() - 0.5);
  set({ hours:hrs,workProgress:progress,shift: { day, until: Date.now() + remaining, q: Math.floor(Math.random() * QUIZ.length), order, m: pickMoment(state.job!), ...(hrs===STD_HOURS?{}:{h:hrs}) }, panel: null });
  task('shift:' + progress.job, resume ? 'resumed' : 'start');
  if (state.shift) task(stationKey(progress.job, state.shift), 'assigned');
}
/** Pick the shift length for the next "Go to work": 4 h (part-time), 8 h (full shift) or 12 h (overtime). Anything else is ignored. */
export function setWorkHours(h: number) { if (!(SHIFT_HOURS as readonly number[]).includes(h) || normHours(state.hours) === h || state.shift || state.ride) return; set({ hours: h }); toast(`🕒 Next shift: ${h} hours (${SHIFT_LABEL[h as ShiftHours]})${h > OT_AFTER ? `, time and a half after ${OT_AFTER} h` : ''}`); }
/** 这一班“关键时刻”的结果：工资倍数和一句话。选了之后先存在这里，收工结算时用掉 */
let momentX = 1, momentNote = ''; /* 中途作废一班（人离开了上班的地方，moveDo.ts 用）：不发钱、不过时间，“关键时刻”记下的倍数一起清掉，免得算进下一班 */ export function quitShift() {
  if (state.job && (state.shift || state.workProgress)) task('shift:' + state.job, 'dropped');
  momentX = 1; momentNote = ''; set({ shift: null,workProgress:null }); }
/** 在“关键时刻”里选了第 i 个办法：当场掷骰子，返回成没成和一句结果。真正结算在 finishShift */
export function rollMoment(i: number): { ok: boolean; text: string; odds: number } | null {
  const sh = state.shift; const m = sh && sh.m !== undefined ? MOMENTS[sh.m] : null; const o = m?.opts[i]; if (!o) return null;
  const odds = momentOdds(o, state.skills); const ok = Math.random() < odds;
  if (!momentNote && !sh?.result) task('work:moment:' + sh?.m, 'finish', {choice:i, score:ok ? 100 : 0});
  momentX = ok ? o.win : o.lose; momentNote = (ok ? '✅ ' : '❌ ') + (ok ? o.ok : o.bad);
  if (o.by !== 'luck') gainSkill(o.by, ok ? 0.08 : 0.04); /* 试过就有长进，成了长得多一点 */
  return { ok, text: ok ? o.ok : o.bad, odds };
}
/** 跑单：街景定好了下一个目标点 */
export function rideTarget(x: number, z: number) { if (state.ride && !state.ride.at) set({ ride: { ...state.ride, at: [x, z] } }); }
/** 跑单：到了目标点。取餐后去送达，送达算一单 */
export function rideHit() {
  const r = state.ride; if (!r || !r.at) return;
  task('work:delivery', r.kind === 'pick' ? 'start' : 'finish');
  if (r.kind === 'pick') { set({ ride: { ...r, kind: 'drop', at: null } }); sfx('door'); }
  else { set({ ride: { ...r, kind: 'pick', at: null, n: r.n + 1 } }); sfx('coin'); }
}
let rideX = 1; // 这一班的工资倍数（只有骑手跑单会改它）
/** 跑单结束（时间到，或者玩家主动收工）：按送的单数结算这一班 */
export function finishRide() {
  const r = state.ride; if (!r || workHiddenSince || rideWaitMs() > 0) return; set({ ride: null });
  if (state.job !== 'rider') return;
  rideX = Math.max(0.35, Math.min(RIDE_MAX_X, r.n / RIDE_PAR)); const n = r.n;
  set({ shift: { day: r.day, q: 0, order: [0, 1, 2], h: normHours(state.hours) } });
  try { finishShift(null); } finally { rideX = 1; }
  toast(`🛵 Shift over: ${n} orders delivered this run${n >= RIDE_PAR ? ', above target' : n === 0 ? ', no orders delivered, base pay only' : ''}. ${state.toast}`);
}
/** 这一班结束：answer 是玩家选的原始选项下标，null 表示没答 */
/** score：小游戏的成绩（0–1）；note：小游戏自己的一句总结，写进收工提示里 */
export function submitShiftTask(expected: NonNullable<State['shift']>, answer: number | null, score?: number, note?: string) {
  if (state.shift !== expected || expected.result) return;
  if (state.job) {
    const key = stationKey(state.job, expected);
    // Decisions are already recorded by rollMoment, before the result card closes.
    if (score !== undefined) task(key, 'finish', {score:Math.round(100 * score)});
    else if (answer !== null) task(key, 'finish', {choice:answer, score:answer === QUIZ[expected.q].ok ? 100 : 0});
    else if (!momentNote) task(key, 'skipped');
  }
  set({ shift: { ...expected, result: { answer, score, note } } });
  settleWorkedShift();
}
export function settleWorkedShift() {
  const sh = state.shift;
  if (workHiddenSince || !sh?.result || Date.now() < (sh.until || 0)) return;
  finishShift(sh.result.answer, sh.result.score, sh.result.note);
}
export function rideWaitMs() {
  return state.ride ? Math.max(0, state.ride.end - performance.now() + (workHiddenSince ? Date.now()-workHiddenSince : 0)) : 0;
}

// Pausing and saving use the same checkpoint. Only time spent on duty counts.
function checkpoint(): WorkProgress | null {
  const {shift, ride, workProgress:p} = state;
  if (!p || (!shift && !ride)) return p;
  const remaining = ride ? rideWaitMs() : Math.max(0, (shift?.until ?? Date.now()) - (workHiddenSince || Date.now()));
  const task = shift?.result ? {q:shift.q, result:shift.result, multiplier:momentX, note:momentNote} : undefined;
  return {...p, remaining:Math.min(shiftDurationMs(p.hours ?? DAILY_SHIFT_HOURS),remaining), deliveries:ride?.n ?? 0, task};
}

export function pauseShift() {
  const {shift,ride} = state;
  if (!shift && !ride) return;
  if (shift && !shift.result) return toast('Finish the task at your station first, then tap Pause shift.');
  const saved = checkpoint();
  if (!saved) return toast('Finish this shift to collect your pay.');
  if (saved.remaining <= 0) return ride ? finishRide() : settleWorkedShift();
  if (saved.day !== cityDayNumber(Date.now())) return toast('It’s past midnight. Finish this shift to keep yesterday’s pay.');
  momentX = 1; momentNote = '';
  task('shift:' + saved.job, 'paused');
  set({workProgress:saved, shift:null, ride:null});
  flushSave();
  toast('Shift paused. Resume in Jobs before midnight in Toronto. You’ll get paid when you finish.');
}
export function finishShift(answer: number | null, score?: number, note?: string) {
  const said = momentNote; finishShiftCore(answer, score, note);
  if (said && state.toast) toast(`${said} ${state.toast}`);
}
function finishShiftCore(answer: number | null, score?: number, note?: string) {
  const sh = state.shift; const j = state.job ? JOBS[state.job] : null; if (!sh || !j) { set({ shift: null }); return; }
  const right = answer !== null && answer === QUIZ[sh.q].ok; const ev = todayEvent();
  const day = sh.day ?? cityDayNumber(Date.now());
  if (state.lastShiftDay >= day) { quitShift(); return; }
  task('shift:' + state.job, 'finish');
  set({ shift: null, workProgress:null, lastShiftDay: day });
  // 流水线这类工作按打螺丝的成绩算，别的工作按答题算
  const mX = momentX, mNote = momentNote; momentX = 1; momentNote = '';
  const screw = score !== undefined; const quizX = (screw ? screwPay(score) : right ? 1.15 : 1) * mX;
  // Hourly pay (pay.ts): hours × rate, time and a half past 8 h, then the same multipliers as always. A 4-hour shift pays what it always did.
  const hrs = normHours(sh.h), cost = shiftCost(hrs, state.style, perk('tough')), units = cost.units;
  const stub = shiftPay(state.job, hrs, state, { quizX, rideX, perkX: 1 + 0.04 * perk('raise'), nbX: nbOk('qiang') ? 1.05 : 1, eventX: ev?.wageX || 1 }), pay4 = stub.gross;
  advance(cost.mins);
  set({ energy: clamp(state.energy - cost.energy), fun: clamp(state.fun - cost.fun), hygiene: clamp(state.hygiene - cost.hygiene), xp: state.xp + cost.xp });
  gainSkill(j.gain, cost.skill);
  // 正规工作有工资条：扣CPP和RRSP，公司再往RRSP账户里配一份。零工是多少拿多少
  // 个税：正规工作一个班应发超过起征点的部分交一成（零工不走工资条，不扣）
  const ded = deductions(state.job, pay4, hrs), formal = ded.formal, gj = ded.rrsp, tax = ded.tax, net = ded.net;
  pay(net, `Wages (${j.name})`); if (formal) set({ gjj: state.gjj + gj * 2 });
  const lines = payStub(stub, ded);
  set({ paycheques: [{ day, job: stub.job, hours: hrs, gross: stub.gross, takeHome: net, lines }, ...state.paycheques].slice(0, 30) });
  addSms('Bay Street Bank', `[Bay Street Bank] Pay stub, ${j.name}: ${lines.join('. ')} to your account ending in 8848.${formal ? ` RRSP deposit $${gj * 2}.00 (including employer match), balance $${Math.round(state.gjj)}.00.` : ` Balance: $${Math.round(state.money)}.00.`}`);
  toast(`${j.name}: ${fmtHours(hrs)} × ${fmtWage(stub.rate)}${stub.otHours ? ` (${fmtHours(stub.otHours)} overtime at ${OT_RATE}×)` : ''}, ${formal ? `take-home $${net} (gross $${pay4}, less CPP and RRSP${tax ? ' and income tax' : ''})` : `take-home $${net}`}, paid by direct deposit${screw ? (note ? ` (${note})` : ` (${Math.round(Math.max(0, Math.min(1, score || 0)) * SCREW_N)} of ${SCREW_N} screws hit)`) : right ? (stub.tipped ? ' (right answer, 15% extra in tips)' : ' (right answer, the boss paid 15% extra)') : ''}`); mark('work'); set({ mood: moodOf(state) });
  // 升职：在同一份工作上干够班数 (an 8-hour shift counts as two 4-hour shifts, 12 hours as three)
  const shifts = state.jobShifts + units; set({ jobShifts: shifts, tally: tallyUp(state.tally, 'shift', units) });
  if (state.jobLv < PROMOTE_AT.length && shifts >= PROMOTE_AT[state.jobLv]) {
    set({ jobLv: state.jobLv + 1 });
    addSms('The boss', `Nice work. Starting next shift you're ${JOB_LEVELS[state.jobLv]}${j.name}, with a 10% raise. Keep it up.`);
    toast(`🎉 Promoted: ${JOB_LEVELS[state.jobLv]}${j.name}, wages +10%`);
  }
  // 正规工作才给交CPP：上满几个班算一个月
  if (state.job && !NO_SHEBAO.includes(state.job)) {
    const n = state.shebaoWork + units;
    if (n >= SHIFTS_PER_MONTH) { set({ shebaoWork: n - SHIFTS_PER_MONTH, shebao: state.shebao + 1 }); addSms('Toronto CPP', `[Toronto CPP] This month's pension and health contributions have been received. Total paid: ${state.shebao} months.`); }
    else set({ shebaoWork: n });
  }
}
export function eat(id: string) {
  const f0 = FOODS[id]; if (!f0) return;
  // 天赋“精打细算”：店里吃饭打折
  // 街坊的交情：肠粉摊阿叔让老街区的小餐馆打九折，奶茶店小妹让奶茶打八折
  const nbX = (f0.at === 'eat' && state.district === 'village' && nbOk('shu') ? 0.9 : 1) * (f0.at === 'tea' && nbOk('mei') ? 0.8 : 1);
  const f = { ...f0, price: Math.max(1, Math.round(f0.price * (1 - 0.06 * perk('thrift')) * nbX)) };
  if (state.money < f.price) return toast('Not enough money');
  pay(-f.price, f.name);
  set({ hunger: clamp(state.hunger + f.hunger * (state.traits.includes('foodie') ? 1.2 : 1)), energy: clamp(state.energy + f.energy), fun: clamp(state.fun + f.fun) });
  advance(isMeal(f0) ? 25 : 5);
  toast(`${f.name}  -$${f.price}`); set({ tally: tallyUp(state.tally, 'eat:' + id) }); if (isMeal(f0)) mark('eat');
  afterEating(id);
  wishHit('food', id);
}
/** 吃完之后对身体的影响：凉茶下火、感冒药治感冒；重口味攒上火值；不讲卫生容易闹肚子 */
function afterEating(id: string) {
  if (id === 'liangcha') { set({ heat: 0 }); if (state.sick === 'heat') cure('Ginger ale down, and the heartburn is gone'); return; }
  if (id === 'med') { if (state.sick === 'cold') cure('You took the medicine, and the cold is much better'); return; }
  if (HEATY.includes(id)) { const h = state.heat + 1; set({ heat: h }); if (h >= 3 && !state.sick) getSick('heat'); }
  const f = FOODS[id]; if (!state.sick && (f.at === 'eat' || f.at === 'snack') && state.hygiene < 18 && Math.random() < 0.25) getSick('stomach');
}
export function getSick(k: Sick) { if (state.sick) return; set({ sick: k }); set({ mood: moodOf(state) }); toast(`${SICK[k].icon} ${SICK[k].name}: ${SICK[k].desc}`); sfx('bad'); }
function cure(text: string) { set({ sick: null }); set({ mood: moodOf(state) }); toast(text); sfx('ok'); }
/** 点外卖：加 $4 配送费，约 20 分钟后送到 */
export function order(id: string) {
  const f = FOODS[id]; if (!f) return; const total = f.price + 4;
  if (state.money < total) return toast('Not enough money');
  if (state.orders.length >= 2) return toast('Two orders are already on the way');
  pay(-total, `Delivery: ${f.name}`); set({ orders: [...state.orders, { eta: state.mins + 20, food: id }] }); toast(`Ordered ${f.name}. The courier will be here in 20 minutes`);
}
export function sleep() {
  const m = Math.floor(todOf(state.mins)); const wake = 7 * 60; /* 现在几点看现实里的钟：现实里是晚上就睡一整觉，白天只补一觉 */
  /* 晚上（18 点以后、早上 7 点以前）躺下：睡到早上 7 点。白天躺下：只补一觉，睡到精力满为止（1–8 小时）。
     以前不分白天晚上一律睡到下一个早上 7 点，早上 8 点点一下床会睡将近 23 个小时，醒来饿瘫 */
  const toWake = m < wake ? wake - m : 1440 - m + wake, night = m < wake || m >= 18 * 60;
  const dur = night ? toWake : Math.max(60, Math.min(480, Math.ceil((100 - state.energy) / 12) * 60)); const hours = dur / 60;
  /* 先回精力再过时间：半夜算“会不会生病”时看到的应该是睡着的人，不是睡前累瘫的人 */
  set({ energy: clamp(state.energy + hours * 12 * (1 + bestRest(state.furn))), bladder: Math.max(state.bladder, 96) }); /* a better bed (furnCatalog rest) recovers more */ /* 睡前上过厕所：一觉十几个小时不至于“憋不住” */
  advance(dur, { rest: true });
  set({ mood: moodOf(state) });
  if (state.sick === 'cold' && Math.random() < 0.5) cure('One long sleep, and the cold is gone');
  else toast(dur < toWake ? `Slept ${hours.toFixed(0)} hours and feel much better` : `Slept until 7 a.m. (${hours.toFixed(1)} hours) and feel much better`);
}
/** 在出租屋里做的事 */
export function homeDo(what: 'shower' | 'toilet' | 'tv' | 'cook' | 'study') {
  if (what === 'shower') { advance(15); set({ hygiene: 100 }); toast('A quick shower, and you feel fresh all over'); mark('shower'); }
  else if (what === 'toilet') { advance(5); set({ bladder: 100 }); toast('Much better'); }
  else if (what === 'tv') { if (!state.furn.some((f) => f.t === 'tv')) return toast('There\'s no TV in your room yet. Go find one at the used furniture shop'); advance(60); bump('fun', 35); toast('Watched TV for an hour'); }
  else if (what === 'cook') {
    /* 屋里有从肉菜店买回来的菜：用掉一份，不用再花钱，比随手买的菜顶饱 */
    if (state.veg > 0) { set({ veg: state.veg - 1 }); advance(40); set({ hunger: clamp(state.hunger + 58), fun: clamp(state.fun + 4) }); gainSkill('cook', 0.25); toast('You stir-fried two dishes with the fresh meat and greens you bought. Better than takeout'); mark('eat'); return; }
    if (state.money < 8) return toast('Not even enough money for groceries'); pay(-8, 'Groceries and cooking'); advance(40); set({ hunger: clamp(state.hunger + 45) }); gainSkill('cook', 0.2); toast('Cooked a meal yourself: cheap and filling'); mark('eat'); }
  else if (what === 'study') { if (state.energy < 15) return toast('Too sleepy. Nothing is sinking in'); advance(90); set({ energy: clamp(state.energy - 10), fun: clamp(state.fun - 8) }); gainSkill('code', 0.3); set({ xp: state.xp + 1 }); toast('Studied at the computer for an hour and a half. Tech went up a little'); }
  set({ mood: moodOf(state) });
}
/** 在某个场所做一件事（数据在 ACTS 里）：花钱、花时间、改需求、涨技能 */
/** 跟某位街坊熟了之后，TA 那条街上的几件事会便宜 */
const NB_DISCOUNT: Record<string, [string, number]> = Object.assign(Object.create(null), { t_paint: ['huang', 0.5], silverring: ['jin', 0.8], pearl: ['jin', 0.8], buyfish: ['chang', 0.8], dried: ['chang', 0.8], makehat: ['po', 0.5] });
/** 做一件事实际要花多少钱（算上街坊的折扣） */
export function actCost(id: string): number { const a = ACTS[id]; if (!a) return 0; const d = NB_DISCOUNT[id]; return d && nbOk(d[0]) ? Math.round(a.cost * d[1]) : a.cost; }
export function doAct(id: string) {
  const a0 = ACTS[id]; if (!a0) return; const a = { ...a0, cost: actCost(id) };
  // 爱心盒饭：留给手头紧的人，一天一份
  if (id === 'freefood') {
    if (state.money + state.bank >= FREEFOOD_UNDER) return toast('Leave the free meal boxes for people who need them more. You still have money');
    if (state.freeDay === dayOf(state.mins)) return toast('You already got one today. Come back tomorrow');
    set({ freeDay: dayOf(state.mins) });
  }
  if (state.money < a.cost) return toast('Not enough money');
  if (a.needEnergy && state.energy < a.needEnergy) return toast('Too tired. Rest first');
  const wasSick = !!state.sick || state.heat > 0; /* 进门的时候有没有病。要在花时间之前看：看病跨过半夜的话，过夜可能先把病带走，那就成了“付了钱、说你没病、也不报销” */
  if (a.cost) pay(-a.cost, a.name);
  if (id.startsWith('t_') && !state.trips.includes(id)) set({ trips: [...state.trips, id] });
  advance(a.mins);
  const p: Partial<State> = {};
  if (a.need) for (const [k, v] of Object.entries(a.need)) p[k as Need] = clamp(state[k as Need] + (v as number));
  if (id === 'clinic') { if (wasSick) for (const k of NEED_KEYS) p[k] = Math.max(30, p[k] ?? state[k]); p.sick = null; p.heat = 0; }
  set(p);
  // 看病报销：买了综合险全报；没买但交过CPP，OHIP报六成
  if (id === 'clinic' && !wasSick) toast('The doctor took a look: "Nothing wrong with you. Go home and drink lots of fluids." The visit fee isn\'t covered');
  if (id === 'clinic' && a.cost > 0 && wasSick) {
    if (insured()) { pay(a.cost, 'Comprehensive insurance refund'); toast(`Doctor's visit $${a.cost}, fully covered by comprehensive insurance`); }
    else if (state.shebao > 0) { const back = Math.round(a.cost * YIBAO_RATE); pay(back, 'OHIP refund'); toast(`Doctor's visit $${a.cost}, OHIP covered $${back}`); }
  }
  if (a.skill) gainSkill(a.skill[0], a.skill[1]);
  if (a.xp) set({ xp: state.xp + a.xp });
  recordPlay('act:' + id);
  if (id.startsWith('c_')) hit('class');
  let text = a.text;
  if (id === 'volunteer') { set({ vol: state.vol + VOL_HOURS + (nbOk('lan') ? 1 : 0) }); /* 跟义工兰姐熟了，每次多记一小时 */ text += ` ${state.vol} volunteer hours in total.`; }
  // 两种小生意：赚多少看技能，带一点运气
  if (id === 'hk') { const got = Math.round(200 + 50 + state.skills.biz * 25 + Math.random() * 70); pay(got, 'Souvenir errand fee'); text += ` Your coworker sent you the money: $${got}.`; }
  if (id === 'temp') { pay(130, 'Day-labour pay'); text += ' You got $130.'; mark('work'); }
  // 倒手机：本钱已经扣了，这里是卖出去收回来的钱。口才和生意差的时候会亏
  if (id === 'flip') { const got = Math.round(a.cost - 50 + (state.skills.talk + state.skills.biz) * 22 + Math.random() * 130); pay(got, 'Sold a used phone'); text += got >= a.cost ? ` Sold for $${got}, a profit of $${got - a.cost}.` : ` The market's slow: it sold for only $${got}, a loss of $${a.cost - got}.`; }
  if (id === 'film') { const got = 40 + Math.floor(Math.random() * 30); pay(got, 'Screen-protector piecework'); text += ` You were paid $${got}.`; }
  if (id === 'stall') {
    const got = Math.round((60 + 30 + (state.skills.talk + state.skills.biz) * 18 + Math.random() * 60) * (nbOk('zhou') ? 1.15 : 1) * stallX); pay(got, 'Stall income');
    text = stallNote ? `${stallNote} Packed up and counted the cash: $${got}.` : text + ` Packed up and counted the cash: $${got}.`; stallX = 1; stallNote = '';
  }
  set({ mood: moodOf(state) }); toast(text);
  // 放在最后：心愿达成的提示要盖在这件事本身的提示上面，不然玩家看不到
  wishHit('act', id);
}
/** 换衣服 / 染发 */
export function changeLook(look: number, price: number, what: string) {
  if (state.money < price) return toast('Not enough money');
  pay(-price, what); set({ look }); bump('fun', 8); toast(what + ', and you feel like a new person');
}
/** 街上的公厕 */
export function publicToilet() { advance(5); set({ bladder: 100 }); toast('Used a public washroom'); }
export function buyFurn(t: string) {
  if (isMotorcycle(t)) return;
  const f = FURN[t]; if (!f) return;
  if (state.money < f.price) return toast('Not enough money');
  pay(-f.price, `Furniture: ${f.name}`); set({ owned: { ...state.owned, [t]: (state.owned[t] || 0) + 1 } });
  addSms('Parcel Pickup', `[Parcel Pickup] Your ${f.name} has arrived. Pickup code ${100 + Math.floor(state.mins % 900)}. Please collect it soon.`);
  toast(`Bought: ${f.name}. It's set up in your room`);
}
export function placeFurn(t: string, x: number, z: number) {
  if (isMotorcycle(t)) {
    if (state.mode !== 'room' || !state.ebike || ownedMotorcycle(state.motorcycle) !== t || !Number.isFinite(x) || !Number.isFinite(z)) return;
    const parked = state.furn.find(f => isMotorcycle(f.t));
    const item = parked ? { ...parked, t, x, z } : { id:state.furn.reduce((max,f) => Math.max(max,f.id),0)+1, t, x, z, r:0 };
    set({ furn:[...state.furn.filter(f => !isMotorcycle(f.t)),item], bikeStoredAway:false, placing:null });
    return;
  }
  if (!(state.owned[t] > 0)) return;
  const id = state.furn.reduce((a, f) => Math.max(a, f.id), 0) + 1;
  const owned = { ...state.owned, [t]: state.owned[t] - 1 };
  set({ furn: [...state.furn, { id, t, x, z, r: 0 }], owned, placing: owned[t] > 0 ? t : null }); mark('decorate'); wishHit('furn');
}
export function rotateFurn(id: number) { set({ furn: state.furn.map((f) => (f.id === id ? { ...f, r: (f.r + 1) % 4 } : f)) }); }
export function storeFurn(id: number) {
  const f = state.furn.find((x) => x.id === id); if (!f) return;
  if (isMotorcycle(f.t)) { set({ bikeStoredAway:true, furn:state.furn.filter(x => x.id !== id) }); return; }
  set({ furn: state.furn.filter((x) => x.id !== id), owned: { ...state.owned, [f.t]: (state.owned[f.t] || 0) + 1 } });
}
export function deposit(amt: number) { amt = Math.floor(amt); if (!Number.isFinite(amt) || amt <= 0 || amt > state.money) return toast('Invalid amount'); pay(-amt, 'Bank deposit'); set({ bank: state.bank + amt }); toast(`Deposited $${amt}`); mark('save'); }
export function withdraw(amt: number) { amt = Math.floor(amt); if (!Number.isFinite(amt) || amt <= 0 || amt > state.bank) return toast('Invalid amount'); set({ bank: state.bank - amt }); pay(amt, 'Bank withdrawal'); toast(`Withdrew $${amt}`); }
/** 搬家：先付一周房租当押金 */
export function moveHome(id: string) {
  const h = HOMES[id]; if (!h || id === state.home) return;
  /* 欠着钱的时候不能往贵的地方搬，但可以搬去更便宜的（不然租不起又搬不走，只能越欠越多） */
  if (state.owed > 0 && !state.owns.includes(id) && h.rent >= state.rent) return toast('You still owe money: pay it off first, or move somewhere cheaper');
  if (state.owns.includes(id)) {
    set({ home: id, rent: 0, rentDay: state.rentDay > dayOf(state.mins) ? state.rentDay : dayOf(state.mins) + 7 }); toast(`Moved back into your own place: ${h.name}. No rent to pay`); set({ mood: moodOf(state) }); return;
  }
  if (h.pub && state.gongzu !== 1) return toast(state.hukou ? 'For community housing, first apply for the waitlist at City Hall. You can move in once your number comes up' : 'Community housing is only for PR card holders. Build up your immigration points first');
  if (state.money < h.rent) return toast(`To move in you pay the first week's rent up front: $${h.rent}`);
  pay(-h.rent, `First week's rent (${h.name})`); set({ home: id, rent: h.rent, rentDay: dayOf(state.mins) + 7 });
  addSms('Find a Home', `[Find a Home] You've moved into "${h.name}" (${h.area}). Weekly rent: $${h.rent}.`); toast(`Moved to ${h.name}`); set({ mood: moodOf(state) });
}
/** 地铁报站：普通话、粤语、英语各一遍，和真的多伦多地铁一样。设备上有哪种语音就读哪种，都没有就只有文字 */
function announce(st: [string, string, string]) {
  if (typeof window === 'undefined') return;
  import('./speak').then(({ speak }) => { speak(`Next station, ${st[0]}`, 'zh', { rate: 1 }); speak(`Next station, ${st[1]}`, 'yue', { queue: true, rate: 0.95 }); speak(`Next station, ${st[2]}`, 'en', { queue: true, rate: 1 }); }).catch(() => { /* 读不了就算了 */ });
}
/** 换场景。返回 false 表示这一次没动（人在水牛城，只提醒了一句或者口岸不开） */
export function go(mode: Mode, district?: District): boolean {
  if (district && !DISTRICTS[district]) district = undefined;
  if (state.mode === 'street' && ABROAD.includes(state.district) && (mode !== 'street' || (district && !ABROAD.includes(district))) && !crossing) {
    /* 第一次点只提醒一句、不动；十秒内再点一次才真的过境收钱（以前一点就直接扣 $45，没有任何提示） */
    const canPay = state.money + state.bank >= BORDER_FEE; /* 现金不够就从卡里扣；两边加起来都不够才由义工垫 */
    if (canPay && todayEvent()?.noWork) { toast('The border is closed for the blizzard. You can\'t get back today'); return false; }
    if (canPay && Date.now() - hkAskAt > 10000) { hkAskAt = Date.now(); toast(`You're in Buffalo: getting back means crossing the border, $${BORDER_FEE} and ${BORDER_MINS} minutes. Tap again to go`); return false; }
    hkAskAt = 0;
    if (canPay && charge(BORDER_FEE, 'Buffalo back to Toronto')) toast(`Crossing back to Toronto: -$${BORDER_FEE}`);
    else toast('You didn\'t have enough to cross, so a volunteer at the border covered your bus fare');
    advance(BORDER_MINS); if (!district) district = 'dongmen' as District; /* 过了关人就在联合车站这边，不再算在水牛城 */
  } /* 不认识的片区名当作没给，不然整个界面会崩 */
  if (state.ride && (mode !== 'street' || (district && district !== state.district))) {
    if (rideWaitMs() > 0) { pauseShift(); if (state.ride) return false; }
    else finishRide();
  } // 跑单途中离开这条街：就地收工
  set({ mode, district: district || state.district, near: null, panel: null, placing: null });
  if (mode === 'street') stamp(`d:${district || state.district}`);
  if (mode === 'street') { const d = district || state.district; if (d === 'hqb' || d === 'village') mark(d); }
  if (mode === 'street') { const sp = SPOTS[district || state.district]; if (sp) toast(`${sp.icon} ${sp.name}: ${sp.blurb}`); }
  return true;
}

/** 买车（换车时旧车按七折抵价）。2026-11-28: the price is the checkout sheet's total (carShop.ts carQuote: price − trade-in, HST, plates, first week of insurance). Returns true when the car is yours */
export function buyCar(id: string, used = false): boolean {
  const c = CARS[id]; if (!c || state.car === id) return false;
  const q = carQuote(id, state.car, used); if (!q) return false;
  if (state.money < q.total) { toast(`${fmtMoney(q.total - state.money)} short`); return false; }
  pay(-q.total, `Car purchase: ${used ? 'Pre-owned ' : ''}${c.name} (${fmtMoney(q.price)}${q.tradeIn ? ` − trade-in ${fmtMoney(q.tradeIn)}` : ''} + HST ${fmtMoney(q.hst)} + plates ${fmtMoney(q.licence)} + first week's insurance ${fmtMoney(q.insurance)})`); set({ car: id }); bump('fun', 25);
  addSms('Auto Mall', `Congratulations on your car! Your ${c.name} has its green Ontario plates on. Insurance is ${fmtMoney(q.weekly)} a week, taken with your rent. Maintenance is free for the first three months, so remember to come back.`);
  toast(`🚗 You picked up your car: ${c.name}. Now you can drive everywhere, though parking costs money`); set({ mood: moodOf(state) });
  return true;
}
/** 卖车：七折 */
export function sellCar() { const id = state.car; if (!id) return; const got = Math.round(CARS[id].price * 0.7); set({ car: null }); pay(got, `Car sale: ${CARS[id].name}`); toast(`Car sold. You got $${got.toLocaleString()}`); set({ mood: moodOf(state) }); }
/** 办美国签证 */
export function getPermit() {
  if (state.permit) return toast('You already have a US visa');
  if (state.money < PERMIT_FEE) return toast('Not enough for the application fee');
  pay(-PERMIT_FEE, 'Get a US visa'); advance(40); set({ permit: true });
  addSms('Visa Office', '[Visa Office] Your US visa is ready. Cross the border from Union Station: the cross-border bus goes straight to the Outlets.');
  toast('📘 Your US visa is ready. Go to Union Station in St. Lawrence to cross the border');
}
let crossing = false, hkAskAt = 0; /* 正在走口岸（已经付过过境费了，go() 里不要再收一次） */
/** 过境：去水牛城，或者从水牛城回来 */
export function crossBorder(to: 'hk' | 'back') {
  if (!state.permit) return toast('Get a US visa first (City Hall, Downtown)');
  if (to === 'hk' && state.district === 'hk' && state.mode === 'street') return toast('You\'re already in Buffalo');
  if (state.money < BORDER_FEE && to === 'hk') return toast(`Crossing the border plus the bus costs $${BORDER_FEE}. You don't have enough`);
  if (state.money < BORDER_FEE) { toast('You didn\'t have enough to cross, so a volunteer at the border covered your bus fare'); advance(BORDER_MINS); crossing = true; try { go('street', 'dongmen'); } finally { crossing = false; } return; }
  if (todayEvent()?.noWork) return toast('The border is closed for the blizzard');
  pay(-BORDER_FEE, to === 'hk' ? 'Cross to Buffalo (cross-border bus)' : 'Buffalo back to Toronto'); advance(BORDER_MINS);
  crossing = true; try { go('street', to === 'hk' ? 'hk' : 'dongmen'); } finally { crossing = false; } toast(to === 'hk' ? 'You crossed the border. The cross-border bus pulls into the Buffalo station, and the street is all neon signs' : 'Back in Toronto. The prices here feel like home');
}
export function travel(district: District) {
  if (state.mode === 'street' && state.district === district) return toast('You\'re already here');
  if (ABROAD.includes(district)) return toast('The GO train doesn\'t go to Buffalo. Cross the border from Union Station in St. Lawrence');
  if (state.mode === 'street' && ABROAD.includes(state.district)) return toast('You\'re in Buffalo. Cross back to Toronto first');
  if (state.car) {
    // 开车：最快，但到哪都要交停车费；钱不够交就改骑车或者坐地铁
    if (state.money >= PARKING_FEE) { pay(-PARKING_FEE, `Parking (${DISTRICTS[district].name})`); advance(8); go('street', district); toast(`Drove to ${DISTRICTS[district].name}, parking $${PARKING_FEE}`); return; }
  }
  if (state.ebike > 0) {
    // 骑电鸡：不花钱、更快；没上牌有可能被交警拦
    advance(12); go('street', district);
    if (state.ebike === 1 && Math.random() < 0.18) { const fine = Math.min(50, Math.max(0, Math.floor(state.money))); pay(-fine, 'Fine for riding without an M2 licence and plate'); if (fine > 0 && insured()) pay(Math.round(fine / 2), 'Comprehensive insurance payout'); toast('Police pulled over your motorcycle: no M2 licence, no plate. $50 fine. Get them at the Auto Mall'); }
    else toast(`Rode your motorcycle to ${DISTRICTS[district].name}`);
    return;
  }
  if (state.money < 3) return toast('You can\'t even afford the GO train. Time to walk');
  pay(-3, `GO Train to ${DISTRICTS[district].name}`); advance(20); go('street', district);
  // 报站：普通话、粤语、英语各一遍
  const st = STATIONS[district]; if (st) { toast(`🚆 The next station is ${st[0]}, ${st[1]} station. Arriving at ${st[2]}. Please mind the gap between the train and the platform.`); announce(st); }
}
let stallX = 1, stallNote = '';
/** 开始摆摊（小游戏）：本钱和精力够才能摆 */
export function startStall() {
  const a = ACTS.stall;
  if (state.money < a.cost) return toast('Not enough capital');
  if (a.needEnergy && state.energy < a.needEnergy) return toast('Too tired. Rest first');
  if (state.mini !== 'stall') task('work:stall', 'start');
  set({ mini: 'stall', panel: null });
}
/** 收摊：卖了几单、有没有被城管抓到 */
export function finishStall(sold: number, caught: boolean) {
  if (state.mini !== 'stall') return;
  const n = Math.max(0, Math.min(STALL_FULL, Math.floor(Number.isFinite(sold) ? sold : 0)));
  task('work:stall', 'finish', {score:Math.round(100 * n / STALL_FULL)});
  set({ mini: null }); stallX = stallPay(n);
  stallNote = caught ? `Sold ${n} orders, but the by-law officers still caught you.` : n >= STALL_FULL ? `Sold ${n} orders. Business was on fire tonight!` : `Sold ${n} orders, and you ran fast enough when by-law showed up.`;
  doAct('stall'); stallX = 1; stallNote = '';
  if (caught) { const fine = Math.min(STALL_FINE, Math.max(0, Math.floor(state.money))); if (fine > 0) { pay(-fine, 'Sidewalk vending fine'); if (insured()) pay(Math.round(fine / 2), 'Comprehensive insurance payout'); } toast(`🚨 By-law caught you: $${fine} fine. Next time you hear "Jau gwai!", run faster`); }
}
/** 打车：贵，但快；人在水牛城或者要去水牛城时打不了 */
export function taxi(district: District) {
  if (state.mode === 'street' && state.district === district) return toast('You\'re already here');
  if (ABROAD.includes(district) || (state.mode === 'street' && ABROAD.includes(state.district))) return toast('Taxis can\'t cross the border. You have to use the border crossing');
  const fare = Math.round(TAXI_FEE * (nbOk('deng') ? 0.8 : 1)); /* 跟的哥邓师傅熟了，打车八折 */
  if (state.money < fare) return toast(`An Uber costs $${fare} and you don't have enough. Take the GO train`);
  pay(-fare, `Taxi to ${DISTRICTS[district].name}`); advance(TAXI_MINS); go('street', district); hit('taxi');
  toast(`The driver floors it, and ${TAXI_MINS} minutes later you're in ${DISTRICTS[district].name}. "Cash or card, buddy?"`);
}
/** 换一种上班的干法 */
export function setStyle(s: WorkStyle) { if (!STYLES[s] || state.style === s) return; set({ style: s }); hit('style'); toast(`${STYLES[s].icon} How you'll work from now on: ${STYLES[s].name}`); }
/** 现在有没有综合险 */
export function insured(s: State = state): boolean { return s.ins > dayOf(s.mins); }
/** 买一个礼拜的综合险（没到期再买就接着往后续） */
export function buyInsurance() {
  if (state.money < INS_FEE) return toast('Not enough for the premium');
  const day = dayOf(state.mins); pay(-INS_FEE, 'Comprehensive insurance premium'); set({ ins: Math.max(state.ins, day) + INS_DAYS }); hit('ins');
  addSms('6ix Insurance', `[6ix Insurance] Your comprehensive insurance is active and covers you until day ${state.ins}. Medical bills are covered in full; fines and accidental losses are paid back at half.`); toast(`🛡️ Comprehensive insurance until day ${state.ins}`);
}
/** 借一笔小额贷 */
export function borrow(amt: number) {
  if (state.debt) return toast('Your last loan isn\'t paid off yet');
  if (!DEBT_OPTIONS.includes(amt)) return toast('Loans only come in a few fixed amounts');
  const back = Math.round(amt * (1 + DEBT_RATE)), due = dayOf(state.mins) + DEBT_DAYS;
  set({ debt: { amt: back, due } }); pay(amt, 'Small loan received');
  addSms('Bay Street Bank', `[Bay Street Bank] Your small loan of $${amt}.00 has been deposited. $${back}.00 will be withdrawn automatically in ${DEBT_DAYS} days. Please keep enough in your account.`); toast(`Borrowed $${amt}; repay $${back} in ${DEBT_DAYS} days`);
}
/** 提前把小额贷还掉 */
export function repayDebt() {
  const d = state.debt; if (!d) return;
  if (state.money < d.amt) return toast(`$${Math.ceil(d.amt - state.money)} short`);
  pay(-d.amt, 'Small loan repayment'); set({ debt: null }); toast('Small loan paid off');
}
/** 开局建好角色 */
export function createCharacter(c: { name: string; look: number; traits: string[]; dream: string; start: string; socialStart?: boolean }, fixedStart=false, drawn?: string) {
  /* 出身抽签：几种开局剧本按比例抽一个（origins.ts）。fixedStart = 不抽，固定是最普通的“白手起家” */
  if (state.created) return;
  const st = Object.prototype.hasOwnProperty.call(STARTS, c.start) ? STARTS[c.start] : STARTS.baishizhou; const o = ORIGINS[fixedStart ? 'poor' : drawn && Object.prototype.hasOwnProperty.call(ORIGINS, drawn) ? (drawn as keyof typeof ORIGINS) : drawOrigin(Math.random())], day = dayOf(state.mins);
  const home = o.home || st.home, money = startingCash(o, st.cash);
  set({ seenIntro: !!c.socialStart, starter: c.socialStart ? { path: 'square', step: 0, ready: false } : state.starter,
    created: true, name: c.name, look: c.look, traits: c.traits.slice(0, 2), dream: c.dream, origin: o.id, familyGrant: headStart(o.id), money, home, owned: { ...state.owned, [o.gift]: (state.owned[o.gift] ?? 0) + 1 }, rent: HOMES[home].rent, rentDay: day + o.rentDays, edu: Math.max(state.edu, o.edu), skills: { ...state.skills, ...o.skills }, debt: o.debt ? { amt: o.debt.amt, due: day + o.debt.days } : state.debt });
  task('dream:' + c.dream, c.socialStart ? 'selected' : 'assigned');
  assignStarter(); assignDaily();
  if(config().arm==='control')metric('consequence');
  remember('arrival','Arrived with $'+state.money+' and moved into '+HOMES[home].name);
  addSms(o.sms[0], o.sms[1]);
  if (o.debt) addSms('Bay Street Bank', `[Bay Street Bank] You have a small loan of $${o.debt.amt}.00. It will be withdrawn automatically in ${o.debt.days} days. Please keep enough in your account.`);
  toast(`Your origin: ${o.name}. ${o.tip}`);
}
/** 给自己买下的房子扩建一次 */
export function extendHome(id: string) {
  if (!state.owns.includes(id)) return toast('You can only expand a home you own. A landlord won\'t let you touch a rental');
  const n = state.ext[id] || 0; if (n >= EXT_MAX) return toast('It\'s as big as it can get. Any bigger and by-law will be at your door');
  const cost = Math.round(homePrice(id) * EXT_RATE); if (state.money < cost) return toast(`The expansion costs $${cost.toLocaleString()} and you don't have enough`);
  pay(-cost, `Expansion: ${HOMES[id].name}`); set({ ext: { ...state.ext, [id]: n + 1 } }); toast(`🧱 ${HOMES[id].name} has been expanded. The place feels a size bigger`);
}
/** 跟某位街坊的交情够不够拿实惠 */
export function nbOk(id: string): boolean { return (state.nb[id]?.v || 0) >= NB_PERK_AT; }
function nbAdd(id: string, n: number, patch: Partial<{ talk: number; gift: number }>) {
  const cur = state.nb[id] || { v: 0, talk: -1, gift: -1 }; const before = cur.v, v = Math.min(NB_MAX, cur.v + n);
  set({ nb: { ...state.nb, [id]: { ...cur, ...patch, v } } });
  if (before < NB_PERK_AT && v >= NB_PERK_AT) { toast(`🤝 You and ${NEIGHBORS[id].name} are close now: ${NEIGHBORS[id].perk}`); sfx('ok'); }
  // 交情到 60、到 100：TA 发短信说一件自己的事，带一份心意
  [60, 100].forEach((at, i) => {
    if (before < at && v >= at) { const [text, gift] = NEIGHBORS[id].stories[i]; addSms(NEIGHBORS[id].name, text); if (gift > 0) pay(gift, `A gift from ${NEIGHBORS[id].name}`); toast(`✉️ ${NEIGHBORS[id].name} sent you a long text`); }
  });
}
/** 当面跟街坊聊两句：每人每天一次，要在 TA 常在的那条街上 */
export function talkNeighbor(id: string) {
  const n = NEIGHBORS[id]; if (!n) return; const day = dayOf(state.mins);
  if (state.mode !== 'street' || state.district !== n.where) return toast(`${n.name} is in ${DISTRICTS[n.where].name}. You have to talk in person`);
  if (state.nb[id]?.talk === day) return toast('You\'ve already chatted today. Come back tomorrow');
  hit('friend'); wishHit('nb');
  const memory = config().on('memory') && id==='chen' && state.trialNotes.some(n=>n.startsWith('landlord|'));
  const line = memory ? 'I remember you dropped off the keys for me last time. You\'re home early today.' : nbLine(id, state.nb[id]?.v || 0, day);
  advance(10); bump('social', 14); bump('fun', 4); nbAdd(id, NB_TALK, { talk: day }); mark('talk'); hit('nb');
  rememberInPerson(n.name, line);
  toast(`${n.icon} ${n.name}: "${line}"`);
  return line;
}
/** 给街坊送点东西：每人每天一次，送对了涨得多 */
export function giftNeighbor(id: string, gift: string) {
  const n = NEIGHBORS[id], g = GIFTS[gift]; if (!n || !g) return; const day = dayOf(state.mins);
  if (state.mode !== 'street' || state.district !== n.where) return toast(`${n.name} is in ${DISTRICTS[n.where].name}. You have to give it in person`);
  if (state.nb[id]?.gift === day) return toast('You\'ve already given a gift today');
  if (state.money < g.price) return toast('Not enough money');
  pay(-g.price, `Gift for ${n.name}: ${g.name}`); bump('social', 8);
  nbAdd(id, gift === n.likes ? NB_GIFT_LIKED : NB_GIFT, { gift: day });
  toast(gift === n.likes ? `${n.icon} ${n.name} is delighted: "Oh my, how did you know I like this!"` : `${n.icon} ${n.name}: "Oh, you shouldn't have."`);
}
/** 某样天赋点了几级 */
export function perk(id: string): number { return state.perks[id] || 0; }
/** 还剩几个天赋点没花 */
export function perkPoints(s: State = state): number { return levelOf(s.xp) - Object.values(s.perks).reduce((a, b) => a + b, 0); }
/** 花一个天赋点 */
export function learnPerk(id: string) {
  const p = PERKS[id]; if (!p) return;
  if (perk(id) >= p.max) return toast('This one is already maxed out');
  if (perkPoints() <= 0) return toast('No perk points left. Working and doing tasks earns XP, and every level gives you one');
  set({ perks: { ...state.perks, [id]: perk(id) + 1 } }); sfx('ok'); hit('perk'); toast(`${p.icon} ${p.name} is now level ${perk(id)}`);
}
/** 在第 i 个泡沫箱里种一样菜 */
export function plant(i: number, crop: string) {
  const c = CROPS[crop]; if (!c || !Number.isInteger(i) || i < 0 || i >= POTS) return;
  if (state.garden[i]) return toast('Something is already growing in this box');
  if (state.money < c.seed) return toast('You can\'t even afford seeds');
  pay(-c.seed, `${c.name} seeds`);
  const g = Array.from({ length: POTS }, (_, k) => state.garden[k] || null); g[i] = { crop, day: dayOf(state.mins) };
  set({ garden: g }); toast(`Planted ${c.name}. Come back to harvest in ${c.days} days`); hit('plant'); wishHit('plant');
}
/** 收第 i 个箱子里的菜：熟了才能收，拿去楼下卖掉 */
export function harvest(i: number) {
  const g = state.garden[i]; const c = g ? CROPS[g.crop] : null; if (!g || !c) return;
  if (dayOf(state.mins) - g.day < c.days) return toast('Not ripe yet. Give it time');
  const got = Math.round(c.sell * (1 + 0.2 * perk('green')) * (1 + state.skills.cook * 0.03));
  const list = [...state.garden]; list[i] = null; set({ garden: list });
  pay(got, `Sold ${c.name}`); gainSkill('cook', 0.05); bump('fun', 6); toast(`${c.icon} Harvested a box of ${c.name}, and the auntie downstairs took all of it: $${got}`);
}
/** 注册公司 */
export function openCo(name: string) {
  if (state.co) return toast('You already have a company');
  const n = String(name || '').trim().slice(0, 12); if (n.length < 2) return toast('Give the company a name (at least two characters)');
  if (state.skills.biz < CO.needBiz) return toast(`Needs Business level ${CO.needBiz}`);
  if (state.money < CO.fee) return toast('Registration plus the first three months\' office deposit comes to $' + CO.fee.toLocaleString());
  pay(-CO.fee, `Registered ${n}`); set({ co: { name: n, staff: 0 } });
  addSms('Business Registry', `[Toronto Business Registry] The business licence for ${n} has been issued. Toronto welcomes every entrepreneur.`); toast(`🎉 ${n} is open for business. Hire someone first: with no staff, all you get each day is the rent bill`);
}
/** 招一个人 */
export function hire() {
  const co = state.co; if (!co) return;
  if (co.staff >= CO.maxStaff) return toast('The office is full');
  if (state.money < CO.hire) return toast('Not enough for the hiring fee');
  pay(-CO.hire, 'Hiring fee'); set({ co: { ...co, staff: co.staff + 1 } }); toast(`Hired one person. You now have ${co.staff + 1} employees`);
}
/** 辞退一个人 */
export function fire() { const co = state.co; if (!co || co.staff <= 0) return; set({ co: { ...co, staff: co.staff - 1 } }); toast(`Let one person go. ${co.staff - 1} left`); }
/** 把公司注销掉（钱不退） */
export function closeCo() { const co = state.co; if (!co) return; set({ co: null }); toast(`${co.name} was dissolved`); }
let lastLv = -1;
/** 成就：名字、怎么算达成、奖多少。条件只看存档里有的东西（好友数由联网层传进来） */
export const ACHIEVEMENTS: { id: string; icon: string; name: string; desc: string; reward: number; /** 送一件家具（FURN 里的编号），直接放进家具库存 */ gift?: string; ok: (s: State, friends: number, soc: { partner?: boolean; married?: boolean }) => boolean }[] = [
  { id: 'gold', icon: '🪙', name: 'First Nest Egg', desc: 'Save $10,000 on your own (family money doesn\'t count)', reward: 200, ok: (s) => worthOf(s) - receivedGrant(s) >= 10000 },
  { id: 'rich', icon: '💰', name: '$100K Club', desc: 'Save $100,000 on your own (family money doesn\'t count)', reward: 1000, ok: (s) => worthOf(s) - receivedGrant(s) >= 100000 },
  { id: 'saver', icon: '🏦', name: 'Piggy Bank', desc: 'Have $20,000 in savings and term deposits', reward: 300, ok: (s) => s.bank + s.fixed.reduce((a, f) => a + f.amt, 0) >= 20000 },
  { id: 'stock', icon: '📈', name: 'Rookie Investor', desc: 'Buy your first lot of stock', reward: 100, ok: (s) => Object.keys(s.stocks).length > 0 },
  { id: 'home', icon: '🏠', name: 'Homeowner', desc: 'Buy a home in Toronto', reward: 1000, ok: (s) => s.owns.length >= 1 },
  { id: 'landlord', icon: '🔑', name: 'Landlord / Landlady', desc: 'Own two homes, one rented out', reward: 2000, ok: (s) => s.owns.length >= 2 },
  { id: 'debtfree', icon: '🎈', name: 'Debt-Free', desc: 'Buy a home and pay off the mortgage', reward: 800, ok: (s) => s.owns.length >= 1 && s.loan <= 0 },
  { id: 'car', icon: '🚗', name: 'Car Owner', desc: 'Pick up a car of your own', reward: 500, ok: (s) => !!s.car },
  { id: 'ebike', icon: '🏍️', name: 'Street Legal', desc: 'Get your M2 licence and plate your motorcycle', reward: 100, ok: (s) => s.ebike === 2 },
  { id: 'hukou', icon: '🏙️', name: 'New Torontonian', desc: 'Get PR status', reward: 500, ok: (s) => s.hukou },
  { id: 'degree', icon: '🎓', name: 'Night School Grad', desc: 'Earn a bachelor\'s degree', reward: 500, ok: (s) => s.edu >= 2 },
  { id: 'iron', icon: '🧾', name: 'Steady Job', desc: 'Pay into CPP for 12 months in total', reward: 800, ok: (s) => s.shebao >= 12 },
  { id: 'lead', icon: '👔', name: 'Made Lead', desc: 'Get promoted to lead in one job', reward: 300, ok: (s) => s.jobLv >= 2 },
  { id: 'boss', icon: '🧮', name: 'Be My Own Boss', desc: 'Take over your first business', reward: 300, ok: (s) => Object.keys(s.biz).length > 0 },
  { id: 'skill', icon: '⭐', name: 'A Real Skill', desc: 'Train one skill to level 5', reward: 300, ok: (s) => Object.values(s.skills).some((v) => v >= 5) },
  { id: 'cozy', icon: '🛋️', name: 'Make the Rental a Home', desc: 'Have 8 pieces of furniture in your room', reward: 300, ok: (s) => s.furn.length >= 8 },
  { id: 'pet', icon: '🐾', name: 'Pet Parent', desc: 'Reach 50 closeness with your pet', reward: 200, ok: (s) => (s.pet?.love || 0) >= 50 },
  { id: 'trip3', icon: '🧭', name: 'Weekend Plans', desc: 'Use "Make a trip" to visit 3 different places (tap a faraway place name on the city map)', reward: 150, ok: (s) => s.trips.length >= 3 },
  { id: 'gold10', icon: '🫘', name: 'The Sweet Clink', desc: 'Save up 10 gold beans in Little India', reward: 300, ok: (s) => s.gold >= 10 },
  { id: 'trip10', icon: '🗺️', name: 'Been all over Toronto', desc: 'Do 10 different things on "Make a trip" outings', reward: 600, ok: (s) => s.trips.length >= 10 },
  { id: 'stamps', icon: '📍', name: 'Toronto Insider', desc: 'Collect 30 check-in stamps', reward: 500, ok: (s) => s.stamps.length >= 30 },
  { id: 'permit', icon: '📘', name: 'Cross the border', desc: 'Get your US visa', reward: 100, ok: (s) => s.permit },
  { id: 'love', icon: '💕', name: 'Off the Market', desc: 'Find a partner in Toronto', reward: 200, ok: (_s, _f, soc) => !!soc.partner },
  { id: 'wed', icon: '💍', name: 'Tied the Knot', desc: 'Get your marriage licence at City Hall with your partner', reward: 520, ok: (_s, _f, soc) => !!soc.married },
  { id: 'nb1', icon: '🏘️', name: 'Good Neighbours', desc: 'Get close to one neighbour', reward: 150, ok: (s) => Object.values(s.nb).some((x) => x.v >= NB_PERK_AT) },
  { id: 'nb6', icon: '🧧', name: 'Everyone on This Street Knows Me', desc: 'Get close to six neighbours', reward: 800, ok: (s) => Object.keys(NEIGHBORS).filter((id) => (s.nb[id]?.v || 0) >= NB_PERK_AT).length >= 6 }, /* 街坊后来加到十二位：任意六位就算，不让老成就越来越难 */
  { id: 'gongzu', icon: '🏢', name: 'My Number Came Up', desc: 'Get picked in the community housing draw', reward: 300, ok: (s) => s.gongzu === 1 },
  { id: 'vol', icon: '🦺', name: 'Red vest', desc: 'Volunteer for 20 hours in total', reward: 300, ok: (s) => s.vol >= 20 },
  { id: 'friends', icon: '🤝', name: 'Friends All Over Toronto', desc: 'Add 5 friends', reward: 300, ok: (_s, friends) => friends >= 5 },
  { id: 'month', icon: '📅', name: 'Seasoned Newcomer', desc: 'Spend 30 days in Toronto', reward: 300, ok: (s) => dayOf(s.mins) >= 30 },
  { id: 'ceo', icon: '🏢', name: 'Toronto Founder', desc: 'Register your own company', reward: 500, ok: (s) => !!s.co },
  { id: 'team', icon: '👥', name: 'Team Leader', desc: 'Employ 5 people at your company', reward: 800, ok: (s) => (s.co?.staff || 0) >= 5 },
  { id: 'farmer', icon: '🥬', name: 'Balcony Farmer', desc: 'Have vegetables growing in all four foam boxes at once', reward: 150, ok: (s) => s.garden.filter(Boolean).length >= 4 },
  { id: 'checkin', icon: '🗓️', name: 'Perfect Attendance', desc: 'Check in 7 days in a row', reward: 200, ok: (s) => s.checkin.streak >= 7 }, ...newCards({ worthOf }), /* 2026-11-27 加的 21 张在 achNew.ts：不发钱，给称号或者一件摆设 */
];
/** 看看有没有新达成的成就：发奖、记下来。返回这次新拿到的 */
export function checkAchievements(friends: number, soc: { partner?: boolean; married?: boolean } = {}): string[] {
  const s = state; if (!s.created) return [];
  // 顺便看看有没有升级：升级了提醒去点天赋
  const lv = levelOf(s.xp); if (lastLv >= 0 && lv > lastLv) { toast(`⬆️ Level ${lv}! You earned a perk point (Phone → My Life)`); sfx('ok'); } lastLv = lv;
  const got: string[] = [];
  for (const a of ACHIEVEMENTS) {
    if (state.ach.includes(a.id) || !a.ok(state, friends, soc)) continue;
    set({ ach: [...state.ach, a.id], tally: tallyGot(state.tally, a.id, dayOf(state.mins), cityYmd(Date.now())), ...(a.gift && FURN[a.gift] ? { owned: { ...state.owned, [a.gift]: (state.owned[a.gift] ?? 0) + 1 } } : {}) }); pay(a.reward, `Achievement: ${a.name}`); got.push(a.id);
    sfx('ok'); /* 屏幕上的提示交给成就卡的横幅（AchCard.tsx）：一张一张排着出，不会互相盖掉 */
  }
  return got;
}
/** 检查梦想是否达成（friends 由联网层传入） */
export function checkDream(friends: number) {
  const s = state; if (s.dreamDone || !s.created) return;
  const ok = s.dream === 'house' ? s.owns.length > 0 || worthOf(s) >= 100000 : s.dream === 'boss' ? s.job === 'boss' : s.dream === 'coder' ? s.job === 'dev' : s.dream === 'friends' ? friends >= 5 : s.dream === 'hukou' ? s.hukou : s.furn.length >= 10;
  if (!ok) return; task('dream:' + s.dream, 'finish'); set({ dreamDone: true, endShow: true, dreamsDone: [...new Set([...s.dreamsDone, s.dream])] }); pay(5000, 'Dream achieved'); toast('🏆 Dream achieved: ' + DREAMS[s.dream].name + '! Reward $5,000'); sfx('ok');
}
/** 梦想达成后点过“先不定”的，可以随时再打开这张卡选下一个 */
export function reopenEnding() { if (state.dreamDone && Object.keys(DREAMS).some((id) => !state.dreamsDone.includes(id))) set({ endShow: true, panel: null }); }
/** 关掉结局卡，日子照常过 */
export function closeEnding() { set({ endShow: false }); }
/** 达成之后换一个新的梦想接着过：只能选还没达成过的 */
export function nextDream(id: string) {
  if (!state.dreamDone || !DREAMS[id] || state.dreamsDone.includes(id) || id === state.dream) return;
  task('dream:' + id, 'selected');
  set({ dream: id, dreamDone: false, endShow: false }); toast(`🎯 New goal: ${DREAMS[id].name} (${DREAMS[id].desc})`);
}
/** 领养宠物（一次只能养一只） */
export function adoptPet(kind: PetKind) {
  const p = PETS[kind]; if (!p) return;
  if (state.pet) return toast(`You already have ${state.pet.name}. One is plenty to look after`);
  if (state.money < p.price) return toast('Not enough for the adoption fee');
  pay(-p.price, `Adoption: ${p.name}`);
  const name = p.names[Math.floor(Math.random() * p.names.length)], day = dayOf(state.mins);
  set({ pet: { kind, name, fed: day, played: -1, love: 10 } }); bump('fun', 15); bump('social', 10);
  toast(state.mode === 'room' ? `${p.icon} Meet ${name}, your new ${p.name.toLowerCase()}!` : `${p.icon} You adopted ${name}. Meet your new ${p.name.toLowerCase()} at home.`); set({ mood: moodOf(state) });
}
/** 喂宠物：一天一次 */
export function feedPet() {
  const pet = state.pet; if (!pet) return; const p = PETS[pet.kind], day = dayOf(state.mins);
  if (pet.fed === day) return toast(`${pet.name} has already eaten today. Don't overfeed`);
  if (state.money < p.food) return toast('Not even enough for pet food…');
  pay(-p.food, `Food for ${pet.name}`); set({ pet: { ...pet, fed: day, love: Math.min(100, pet.love + 3) } }); bump('social', 5);
  toast(`${p.icon} ${pet.name} is eating happily`); set({ mood: moodOf(state) });
}
/** 陪宠物玩：加娱乐和社交；每天第一次玩涨亲密度 */
export function playPet() {
  const pet = state.pet; if (!pet) return; const p = PETS[pet.kind], day = dayOf(state.mins);
  if (state.energy < 10) return toast('Too tired. Rest first');
  advance(20); set({ fun: clamp(state.fun + 18), social: clamp(state.social + 8), energy: clamp(state.energy - 4) });
  const first = pet.played !== day; if (state.pet) set({ pet: { ...state.pet, played: day, love: Math.min(100, state.pet.love + (first ? 5 : 0)) } });
  const lines: Record<PetKind, string[]> = { cat: ['kneaded you and left fur all over your clothes', 'chewed through your charging cable', 'fell asleep on your lap'], dog: ['ran around the room with a slipper in its mouth', 'jumped on you, tail wagging', 'learned to shake a paw'], bird: ['sat on your shoulder preening', 'copied you and said "hustle"', 'scattered sunflower seed shells all over the table'] };
  const l = lines[pet.kind]; toast(`${p.icon} ${pet.name} ${l[Math.floor(Math.random() * l.length)]}`); set({ mood: moodOf(state) });
}
/** 送养 */
export function rehomePet() { const pet = state.pet; if (!pet) return; set({ pet: null }); toast(`You gave ${pet.name} to a family with a backyard`); set({ mood: moodOf(state) }); }
/** 刷墙 / 换地板：第一次要买，买过的随便换 */
export function setSkin(kind: 'wall' | 'floor', id: string) {
  const def = kind === 'wall' ? WALLS[id] : FLOORS[id]; if (!def || state[kind] === id) return;
  const key = kind + ':' + id;
  if (def.price > 0 && !state.skins.includes(key)) {
    if (state.money < def.price) return toast('Not enough money');
    pay(-def.price, (kind === 'wall' ? 'Wall paint: ' : 'New flooring: ') + def.name); set({ skins: [...state.skins, key] });
  }
  set(kind === 'wall' ? { wall: id } : { floor: id }); bump('fun', 6); toast(`${kind === 'wall' ? 'Walls painted ' : 'Floor changed to '} ${def.name}. The room feels like a different place`);
}
/** 身家：现金 + 存款 + 房产 − 房贷 − 欠款 */
export function worthOf(s: State = state): number { return netWorth(s); }
/** 存一笔定期：从活期里划，到期前取不出来 */
export function openFixed(amt: number) {
  amt = Math.floor(amt);
  if (!Number.isFinite(amt) || amt < FIXED_MIN) return toast(`Term deposits start at $${FIXED_MIN}`);
  if (amt > state.bank) return toast('You don\'t have that much in savings (deposit your cash into savings first)');
  if (state.fixed.length >= FIXED_MAX) return toast(`You can hold at most ${FIXED_MAX} term deposits at once`);
  const due = dayOf(state.mins) + FIXED_DAYS;
  set({ bank: state.bank - amt, fixed: [...state.fixed, { amt, due }] });
  toast(`Opened a ${FIXED_DAYS}-day term deposit of $${amt.toLocaleString()}. It pays $${Math.round(amt * FIXED_RATE).toLocaleString()} in interest at maturity`); mark('save');
}
/** 租房提取RRSP：每 7 天一次，最多提一周房租那么多；住自己的房不能提 */
export function withdrawGjj() {
  const day = dayOf(state.mins);
  if (state.gjj < 1) return toast('There\'s nothing in your RRSP yet. You need a formal job for that');
  if (state.rent <= 0) return toast('A rent withdrawal needs a lease, and you live in your own home');
  if (day - state.gjjDay < 7) return toast(`Rent withdrawals are allowed once every 7 days. ${7 - (day - state.gjjDay)} more days to wait`);
  const amt = Math.min(Math.floor(state.gjj), state.rent);
  set({ gjj: state.gjj - amt, gjjDay: day }); pay(amt, 'RRSP rent withdrawal'); toast(`Withdrew $${amt} from your RRSP to pay the rent`);
}
/** 持仓市值 */
export function stockValue(s: State = state): number { return portfolioValue(s); }
/** 在小印度买金豆：一颗一克，按当天克价加工费 */
export function buyGold(n = 1) {
  if (!Number.isInteger(n) || n < 1) return;
  if (state.gold + n > GOLD_MAX) return toast('The jar is full');
  const cost = (goldPrice(dayOf(state.mins)) + GOLD_FEE) * n;
  if (state.money < cost) return toast(`Not enough cash: ${n} gold beans cost $${cost} (crafting fee included)`);
  pay(-cost, `Bought ${n} g of gold beans in Little India`); set({ gold: state.gold + n }); advance(10);
  toast(`🫘 Into the glass jar with a clink. You now have ${state.gold}`);
}
/** 卖回给柜台：按当天克价，每克扣一点回收折价 */
export function sellGold(n = 1) {
  if (!Number.isInteger(n) || n < 1 || state.gold < n) return toast('There aren\'t that many gold beans in the jar');
  const get = (goldPrice(dayOf(state.mins)) - GOLD_BACK) * n;
  set({ gold: state.gold - n }); pay(get, `Sold ${n} g of gold beans in Little India`); advance(10);
  toast(`The clerk put them on the scale: +$${get}. ${state.gold} left in the jar`);
}
/** 屋里能放几份菜：有冰箱 3 份，没有只能放当天吃的一份 */
export const vegMax = (s: State = state): number => (s.furn.some((f) => f.t === 'fridge') ? 3 : 1);
/** 在“不卖隔夜”的肉菜店买一份菜：越晚越便宜，23:30 以后免费送（每人一份） */
export function buyVeg() {
  const deal = vegDeal(state.mins); if (deal === null) return toast('Not open yet. The stock comes in at 7 a.m.');
  if (state.veg >= vegMax()) return toast(vegMax() === 1 ? 'There\'s no fridge in your room, so you can only buy one meal\'s worth. Cook this one first' : 'The fridge is full. Cook a few meals before you buy more');
  if (deal === 0 && state.veg > 0) return toast('The free giveaway is one per person. Leave the rest for the neighbours in line');
  const price = Math.round(VEG_PRICE * deal);
  if (state.money < price) return toast('Not enough money');
  if (price > 0) pay(-price, 'Groceries (fresh meat + greens)');
  set({ veg: state.veg + 1 }); advance(10);
  toast(price === 0 ? '🥬 You caught the free giveaway and got a bag of groceries for nothing. Cook it at home' : `🥬 Bought groceries -$${price}${deal < 1 ? ` (${Math.round(deal * 10)}0% of full price)` : ''}. Cook it at home`);
}
const stockFee = (amount: number) => Math.max(1, Math.round(amount * 0.001));
/** 买股票：按手买，一手 100 股 */
export function buyStock(id: string, lots: number) {
  if (!STOCKS[id] || !Number.isInteger(lots) || lots < 1) return;
  if (!isOpen(state.mins)) return toast('The market is closed. Trading hours are weekdays 9:30–11:30 and 13:00–15:00');
  const amount = Math.round(priceAt(id, state.mins) * LOT * lots), fee = stockFee(amount);
  if (state.money < amount + fee) return toast('Not enough money for one lot');
  pay(-(amount + fee), `Bought ${STOCKS[id].name} × ${lots} lots`);
  const h = state.stocks[id] || { n: 0, cost: 0, day: 0 };
  set({ stocks: { ...state.stocks, [id]: { n: h.n + LOT * lots, cost: h.cost + amount + fee, day: dayOf(state.mins) } } });
  toast(`Bought ${STOCKS[id].name} × ${lots} lots for $${amount.toLocaleString()}, fee $${fee}`);
}
/** 卖股票：今天买的明天才能卖 */
export function sellStock(id: string, lots: number) {
  const h = state.stocks[id]; if (!h || !Number.isInteger(lots) || lots < 1) return;
  if (!isOpen(state.mins)) return toast('The market is closed. Trading hours are weekdays 9:30–11:30 and 13:00–15:00');
  if (h.day === dayOf(state.mins)) return toast('What you buy today can\'t be sold until tomorrow (T+1)');
  const n = LOT * lots; if (h.n < n) return toast('You don\'t hold that many');
  const amount = Math.round(priceAt(id, state.mins) * n), fee = stockFee(amount), costPart = Math.round((h.cost * n) / h.n);
  const rest = { ...state.stocks }; if (h.n === n) delete rest[id]; else rest[id] = { n: h.n - n, cost: h.cost - costPart, day: h.day };
  set({ stocks: rest }); pay(amount - fee, `Sold ${STOCKS[id].name} × ${lots} lots`);
  const gain = amount - fee - costPart;
  toast(`Sold ${STOCKS[id].name} × ${lots} lots, $${(amount - fee).toLocaleString()} received (${gain >= 0 ? 'gain' : 'loss'} $${Math.abs(gain).toLocaleString()})`);
}
/** 买房：付三成首付，剩下的办按揭；买下就搬进去 */
export function buyHome(id: string) {
  const h = HOMES[id], price = homePrice(id); if (!h) return;
  if (!price) return toast('Bunk beds aren\'t for sale');
  if (state.owns.includes(id)) return toast('This place is already yours');
  if (state.loan > 0) return toast('Pay off the mortgage you have first; then the bank will lend again');
  if (state.owed > 0) return toast('You still owe money, so the bank won\'t approve a mortgage');
  const down = Math.round(price * DOWN_RATE);
  // 首付先用RRSP，不够的再掏现金
  const fromGjj = Math.min(Math.floor(state.gjj), down), cashPart = down - fromGjj;
  if (state.money < cashPart) return toast(`The down payment is $${down.toLocaleString()}${fromGjj ? ` (RRSP can cover $${fromGjj.toLocaleString()})` : ''}; you're $${Math.ceil(cashPart - state.money).toLocaleString()} short`);
  const loan = Math.round((price - down) * (1 + LOAN_INTEREST));
  if (fromGjj) set({ gjj: state.gjj - fromGjj });
  pay(-cashPart, `Down payment (${h.name})${fromGjj ? `, plus $${fromGjj} from your RRSP` : ''}`);
  if (goalView(state)?.id === id) task('home:' + id, 'finish');
  set({ owns: [...state.owns, id], loan, loanPay: Math.ceil(loan / LOAN_WEEKS), home: id, rent: 0, rentDay: dayOf(state.mins) + 7 });
  addSms('Bay Street Bank', `[Bay Street Bank] Your mortgage for "${h.name}" has been issued. Total to repay: $${loan}.00, at $${state.loanPay}.00 a week for ${LOAN_WEEKS} payments.`);
  addSms('Mom', 'I heard you bought a place in Toronto?! Mom\'s sending you a little something for the housewarming. Take care of yourself, and don\'t work too hard.');
  toast(`🏠 You're on the property ladder! "${h.name}" is yours. Mortgage payment: $${state.loanPay} a week`); set({ mood: moodOf(state) });
}
/** 提前还清房贷 */
export function payLoan() {
  if (state.loan <= 0) return;
  if (state.money < state.loan) return toast('Not enough money to pay it all off at once');
  const l = state.loan; pay(-l, 'Mortgage paid off early'); set({ loan: 0, loanPay: 0 }); toast(`Paid off the $${l.toLocaleString()} mortgage in one go. No debt, no weight on your shoulders`);
}
/** 移民积分：学历 + CPP + 技能 */
export function hukouPoints(s: State = state) {
  const edu = [0, 60, 100][s.edu] ?? 0, shebao = Math.min(60, s.shebao * 5);
  const skill = Math.min(30, Math.round(Object.values(s.skills).reduce((a, b) => a + b, 0) * 2));
  // 志愿服务：每 4 小时 1 分，最多 10 分
  const vol = Math.min(VOL_MAX_POINTS, Math.floor((s.vol || 0) / VOL_PER_POINT));
  return { edu, shebao, skill, vol, total: edu + shebao + skill + vol };
}
/** 夜校上一节课 */
export function attendClass() {
  const c = COURSES[state.edu]; if (!c) return toast('You already have a bachelor\'s degree. Night school has nothing higher');
  if (state.money < c.fee) return toast('Not enough for tuition');
  if (state.energy < 20) return toast('Too tired to take anything in. Rest first');
  pay(-c.fee, `Night school tuition (${c.name})`); advance(120); hit('class'); wishHit('act', 'class');
  set({ energy: clamp(state.energy - 14), fun: clamp(state.fun - 6), xp: state.xp + 1, study: state.study + 1 });
  gainSkill(state.study % 2 ? 'talk' : 'code', 0.15);
  if (state.study >= c.lessons) {
    set({ edu: state.edu + 1, study: 0 });
    addSms('Toronto Night School', `[Toronto Night School] Congratulations on completing every class of "${c.name}". Your diploma is in the mail. Education: ${EDU[state.edu]}.`);
    toast(`🎓 Graduated from ${c.name}! Your education is now: ${EDU[state.edu]}. Wages are 8% higher from here on`);
  } else toast(`Took one class of ${c.name} (${state.study}/${c.lessons}). The people who still come to class after work all have a light in their eyes.`);
  set({ mood: moodOf(state) });
}
/** 申请移民 */
export function applyHukou() {
  if (state.hukou) return toast('You already have PR status');
  const p = hukouPoints(); if (p.total < HUKOU_NEED) return toast(`Not enough points yet: ${p.total} / ${HUKOU_NEED}`);
  advance(60); set({ hukou: true }); pay(2000, 'PR welcome package');
  // 人才补贴：学历越高给得越多
  const bonus = TALENT_BONUS[state.edu] || 0;
  if (bonus > 0) { pay(bonus, 'Skilled newcomer bonus'); addSms('Newcomer Services', `[Newcomer Services] Your skilled newcomer bonus of $${bonus}.00 has been paid. Welcome to Toronto.`); }
  addSms('Immigration Canada', '[Immigration Canada] Your PR application has been approved. Please bring your ID to the local office to complete your landing. You\'re a Torontonian now.');
  toast('🏙️ You got PR! You now have PR status. Welcome package: $2,000');
}
/** 申请政府廉租房轮候：要枫叶卡。之后每到交租那天摇一次号 */
export function applyGongzu() {
  if (!state.hukou) return toast('Community housing is only for PR card holders. Get PR first');
  if (state.gongzu === 1) return toast('Your number already came up. Move in from "Find a Home" on your phone');
  if (state.gongzu === 0) return toast('You\'re already on the waitlist. Watch for the draw text');
  advance(40); set({ gongzu: 0 });
  addSms('Toronto Housing', '[Toronto Housing] Your community housing waitlist application has been received. A draw is held every week; watch for our text.'); toast('You\'re in line now. There\'s a draw every rent day');
}
/** 云存档：导出 / 导入要保存的那部分状态 */
export function exportSave(): string { const o: Record<string, unknown> = {}; for (const k of SAVED) o[k] = state[k];
  o.workProgress = checkpoint();
  return JSON.stringify(o); }
export function importSave(json: string): boolean {
  try {
    const o = JSON.parse(json); if (!o || typeof o !== 'object' || !o.created) return false;
    const p = cleanSave(o); if (!p.created) return false;
    set({ familyGrant: null, workProgress:null, savingsBike:null, testFundsPaid: 0, sharePaid: 0, lastShiftDay: -1, paycheques: [], residentFriends: [], motorcycle: 'commuter', bikeStoredAway:false, ...p }); if (ABROAD.includes(state.district)) set({ mode: 'street' }); /* 存档里人在水牛城：恢复后也站在水牛城街上 */ toast('Your progress has been restored from the cloud'); return true;
  } catch { return false; }
}
export function buyUsedMotorcycle(id: MotorcycleId): boolean {
  if (!isMotorcycle(id)) return false;
  const current = state.ebike > 0 ? ownedMotorcycle(state.motorcycle) : null;
  if (id === current) return false;
  const bike = MOTORCYCLES[id], due = bike.price - motorcycleCredit(current);
  if (state.money < due) { toast('Not enough money'); return false; }
  pay(-due, 'Motorcycle purchase');
  set({ motorcycle: id, ebike: 1, bikeStoredAway:false, furn:displayBike(state.furn,id,state.home,state.ext[state.home]),
    placing:isMotorcycle(state.placing) ? null : state.placing });
  toast('Your motorcycle is ready: ' + bike.name + '. It’s on display at home. Pick up your M2 licence and plate at the dealer.'); return true;
}
export function buyEbike() {
  if (state.ebike > 0) return toast('You already have a motorcycle');
  buyUsedMotorcycle('commuter');
}
export function plateEbike() {
  if (state.ebike !== 1) return; if (state.money < PLATE_PRICE) return toast('Not enough money');
  pay(-PLATE_PRICE, 'M2 licence and motorcycle plate'); set({ ebike: 2 }); toast('M2 licence in your wallet, plate on the bike. Ride easy');
}
export function buyBiz(id: string) {
  const b = BIZ[id]; if (!b) return;
  if (state.biz[id]) return toast('You\'re already running this business');
  if (state.skills.biz < b.needBiz) return toast(`Needs Business level ${b.needBiz} (jobs, stalls and reselling all build it)`);
  if (state.money < b.price) return toast('Not enough capital');
  pay(-b.price, `Took over ${b.name}`); set({ biz: { ...state.biz, [id]: 1 } }); toast(`${b.name} is open! The books are settled every morning`);
}
/** 在出租屋里用某件家具 */
export function activateFurn(t: string) {
  if (Object.prototype.hasOwnProperty.call(CATALOG, t)) return applyCatalogPiece(t);
  if (t === 'bed' || t === 'bunk') return sleep();
  if (t === 'tv') return homeDo('tv');
  if (t === 'desk') return homeDo('study');
  if (t === 'sofa' || t === 'chair') { advance(30); set({ energy: clamp(state.energy + (t === 'sofa' ? 5 : 3)), fun: clamp(state.fun + 8) }); toast(t === 'sofa' ? 'Flopped on the sofa and scrolled your phone for a while' : 'Sat down and rested a while'); }
  else if (t === 'fridge') { if (state.money < 5) return toast('The fridge is empty, and there\'s no money for groceries'); pay(-5, 'Food from the fridge'); advance(10); set({ hunger: clamp(state.hunger + 22) }); toast('Dug something to eat out of the fridge'); }
  else if (t === 'plant') { advance(5); set({ fun: clamp(state.fun + 6) }); toast('Watered the plant and felt a little better'); }
  else if (t === 'lamp') toast('The lamp is on');
  else if (t === 'shelf') { advance(10); set({ hygiene: clamp(state.hygiene + 6) }); toast('Changed into clean clothes'); }
  else if (t === 'rug') toast('The rug feels nice under your feet');
  set({ mood: moodOf(state) });
}
/** Use a catalog piece (furnCatalog.ts fx): beds put you to sleep; the rest cost time (and maybe money), change needs, train a skill, or cheer up your pet */
function applyCatalogPiece(t: string) {
  const c = CATALOG[t], f = c.fx;
  if (f.sleep) return sleep();
  if (f.pet && !f.noPet && !state.pet) return toast(`You need a pet for the ${c.name.toLowerCase()}. Adopt one from the home card on the street`);
  if (f.cost && state.money < f.cost) return toast('Not enough money');
  if (f.tired && state.energy < f.tired) return toast('Too tired. Rest first');
  if (f.cost) pay(-f.cost, c.name);
  if (f.mins) advance(f.mins);
  const ch: Partial<State> = {};
  for (const [k, v] of Object.entries(f.need || {}) as [Need, number][]) ch[k] = k === 'hygiene' && v >= 100 ? 100 : k === 'bladder' && v >= 100 ? 100 : clamp(state[k] + v);
  set(ch);
  if (f.skill) gainSkill(f.skill[0], f.skill[1]);
  if (f.pet && state.pet) set({ pet: { ...state.pet, love: Math.min(100, state.pet.love + f.pet) } });
  if (f.need?.hygiene && f.need.hygiene >= 100) mark('shower');
  if (f.need?.hunger && f.need.hunger >= 20) mark('eat');
  set({ mood: moodOf(state) }); toast(f.line);
}
export function resetGame() { try { localStorage.removeItem(KEY); } catch { /* 忽略 */ } state = fresh(); subs.forEach((f) => f()); rollDay(0); }

// 摇杆/按键输入（每帧读取，不走 React）
/** 街上的操作输入。emote 是正在做的动作（3 鼓掌、4 坐下、5 跳），until 是它结束的时间（0 表示一直做到走动为止） */
export const input = { x: 0, y: 0, run: false, emote: 0, until: 0 };
/** 做一个动作：同一条街的人都能看到 */
export function emote(code: 3 | 4 | 5) { input.emote = input.emote === code && code === 4 ? 0 : code; input.until = code === 3 ? performance.now() + 3200 : code === 5 ? performance.now() + 1300 : 0; }

// ── 出行（算术在 transit.ts）：大地图上点地名、手机「多伦多通」、站牌，都是先弹“怎么去”的单子（TravelSheet.tsx），选好了走这里 ──
/** 用某一种走法去某个地方：扣钱、过时间，路上的滋味记到精力、心情上。去成了返回 true。
 *  旧的 travel()（自动挑：有车开车、有电鸡骑电鸡、不然地铁）和 taxi() 还留着，价钱是以前的一口价 */
export function travelBy(way: Way, district: District, home = false): boolean {
  if (!DISTRICTS[district]) return false;
  if (!home && state.mode === 'street' && state.district === district) { toast('You\'re already here'); return false; }
  if (ABROAD.includes(district)) { toast('To get to Buffalo, cross the border from Union Station in St. Lawrence'); return false; }
  if (state.mode === 'street' && ABROAD.includes(state.district)) { toast('You\'re in Buffalo. Cross back to Toronto first'); return false; }
  const t = tripOf(way, travelKm(state.district, district, home), todOf(state.mins) / 60, { money: state.money, ebike: state.ebike, car: state.car, taxiOff: nbOk('deng') });
  if (!t.ok) { toast(t.why); return false; }
  const name = DISTRICTS[district].name;
  if (t.fare > 0 && way !== 'walk') pay(-t.fare, way === 'car' ? `Parking (${name})` : way === 'ebike' ? `Gas (motorcycle to ${name})` : `${t.name} to ${name}`); /* walking is never charged */
  advance(t.mins);
  for (const [k, v] of Object.entries(t.fx)) if (v) bump(k as Need, v);
  if (t.fit) gainSkill('fit', t.fit);
  if (!go('street', district)) return false;
  if (way === 'taxi') hit('taxi');
  let line = `${t.icon} ${t.name}, ${t.mins} min, and you're in ${name}${t.fare ? ` (-$${t.fare})` : ''}. `;
  if (way === 'metro') { const st = STATIONS[district]; if (st) announce(st); line += t.crowded ? 'The car was packed shoulder to shoulder. You were squeezed out at your stop.' : 'There were still empty seats.'; }
  else if (way === 'walk') line += 'You worked up a sweat, and your legs ache a little.';
  else if (way === 'ebike') line += 'You backed the bike up to the curb and hung your helmet on the mirror.';
  else if (way === 'taxi') line += '"Five stars if I get you there on time, eh?"';
  else if (way === 'car') line += 'You found a spot and parked.';
  if (way === 'ebike' && state.ebike === 1 && Math.random() < 0.18) { const fine = Math.min(50, Math.max(0, Math.floor(state.money))); pay(-fine, 'Fine for riding without an M2 licence and plate'); if (fine > 0 && insured()) pay(Math.round(fine / 2), 'Comprehensive insurance payout'); line = 'Police pulled over your motorcycle: no M2 licence, no plate. $50 fine. Get them at the Auto Mall.'; }
  toast(line);
  return true;
}

// ── 大地图上的小楼（plots.ts）：空着的可以买 ──
/** 买下大地图上的一栋空房：一次付清。x、z 是它在地图上的位置（拉开以后的坐标）；价钱这里自己算，不听界面报的。买成了返回 true */
export function buyPlot(x: number, z: number): boolean {
  const key = plotKey(x, z), price = plotPrice(x, z);
  if (!Number.isFinite(price) || price <= 0 || state.plots.some((p) => p.key === key)) return false;
  if (state.money < price) { toast(`This building costs $${price.toLocaleString()}; you're $${Math.ceil(price - state.money).toLocaleString()} short`); return false; }
  return settlePlot(key,price);
}
export function settlePlot(key: string, price: number): boolean {
  if (!Number.isFinite(price) || price <= 0 || state.plots.some(p=>p.key===key)) return false;
  pay(-price, 'Bought a small building'); set({ plots: [...state.plots, { key, paid: price }].slice(-600) }); set({ mood: moodOf(state) });
  addSms('Mom', 'You bought a house with a yard in Toronto?! Mom\'s coming to stay a few days over the holidays.'); toast(`🏡 This building is yours. It brings in $${plotRent(price).toLocaleString()} a week in rent`); sfx('ok');
  return true;
}

// ── 买房计划（算术在 homeGoal.ts）──
/** 换一套盯着的房；传 null = 让游戏自己挑（还没买的里面最便宜的那套）。换了以后，已经过了的里程碑不再补着庆祝 */
export function setGoal(id: string | null) {
  if (id !== null && (!BUYABLE.includes(id) || state.owns.includes(id))) return;
  if (id !== state.goal && state.goal && !state.owns.includes(state.goal)) task('home:' + state.goal, 'dropped');
  if (id && id !== state.goal) task('home:' + id, 'selected');
  set({ goal: id }); const v = goalView(state); if (!v) return;
  set({ goalHit: { id: v.id, m: MILESTONES.filter((m) => m <= v.pct).pop() || 0 } }); toast(`🏡 Home Plan: you have your eye on "${v.name}", down payment $${v.down.toLocaleString()}`);
}
/** 钱有了变动就看一眼：首付是不是又跨过了一个里程碑。只说一句话、发一条短信，不发钱 */
function checkGoal() {
  if (!state.created) return; const v = goalView(state); if (!v) return;
  const hit = state.goalHit && state.goalHit.id === v.id ? state.goalHit.m : -1;
  /* 头一回看这一套（刚开档、刚换了目标、刚买下上一套）：从现在的进度记起，不补着庆祝 */
  if (hit < 0) { set({ goalHit: { id: v.id, m: MILESTONES.filter((m) => m <= v.pct).pop() || 0 } }); return; }
  const m = newMilestone(v.pct, hit); if (!m) return;
  set({ goalHit: { id: v.id, m } }); toast(milestoneLine(m, v.name)); const sms = milestoneSms(m, v.name); if (sms) addSms('Mom', sms);
}

// 开发时在浏览器控制台里可用 __sz 调试（正式构建不暴露）
if (typeof window !== 'undefined' && process.env.NODE_ENV !== 'production') {
  (window as unknown as Record<string, unknown>).__sz = { get, set, go, advance, toast, pay, input }; /* input：自动化检查时用来让小人在街上走 */
}

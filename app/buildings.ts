// 全城“能进的楼”的名单：每栋楼的门牌、挑装扮用的编号、名字牌上的地址。
// 为什么要有这个文件：主人要“每一栋能进的楼里面都不一样”“每栋楼显示几个人在线”，两件事都得先答同一个问题——这是哪一栋楼。
//   门牌（whereKey）：服务器按它数人，写法在 server/where.mjs 的 AT_RE（两边共用一份）。门牌里不带“这条街一共几栋楼”，所以街上添一栋楼，别的门牌不变。
//   编号（serialOf）：装扮按它挑。同一种摆法里不重复（只差颜色的几间屋子算同一种摆法，一起排号），所以格局一样的两家店拿到的装扮一定不一样。
// Inside.id 的写法（p:街:场所:第几栋:共几栋 / s:街:第几栋:共几栋 / t:x:z / h:小楼编号）这里只读不改：households.ts 和 Interior.tsx 靠冒号拆它来安排屋里的人。
// 省着算：游戏里用得到的（门牌、编号、门口的位置、地址）只排一张轻的单子，认摆法的时候只搭“这一种屋子”的那几份图纸；
// 把三百多间屋子逐间造出来的 allBuildings() 是给测试和证明用的。纯算术：不碰 three、不碰浏览器。测试见 buildings.test.ts。
import { AT_RE } from '../server/where.mjs';
import { DISTRICTS, JOBS, PLACE_DEFS, isStreet } from './data';
import { hashKey, type Inside } from './households';
import { LAYOUTS, type Layout } from './layouts';
import { insideOfPlace } from './placeInside'; import { LINKS } from './roomLinks'; import { roomOfDoor } from './doorRoom';
import { spotPlace, SPOTS } from './spots';
import { roomPlan, type Part, type RoomPlan, type Stand } from './venueRooms';
import { roomOfPlace, roomOfSign, type RoomRef } from './venues';
import { WORK_AT, workName } from './workplaces';

export { AT_RE };

// ── 屋子的名字、摆法 ──
/** 一间屋子的名字：种类，有变体的再加一截。'shop'、'shop/gift'、'office/tech' */
export const refKey = (r: RoomRef): string => r.kind + (r.v ? '/' + r.v : '');

const fnv = (s: string, seed: number): string => { let h = seed; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return (h >>> 0).toString(36); };
const partShape = (p: Part) => [p.g, p.p, p.s, p.rx || 0, p.ry || 0, p.rz || 0];
/* 帽子的写法是“款式:颜色”，只留款式；工服（wear）只是颜色，不算进摆法 */
const standShape = (s: Stand) => [s.x, s.z, s.y || 0, s.ry || 0, s.a || '', !!s.staff, !!s.on, s.bar || 0, s.walk || 0, (s.hat || '').split(':')[0], s.hold || ''];
/**
 * 一份图纸去掉颜色以后的指纹：只看屋子多大、门在哪、每个零件的形状和位置、人站哪、会动的东西怎么走。
 * 颜色、会不会发亮、灯光、家具叫什么名字都不看——两间屋子只差这些的话，玩家看到的格局是同一个。
 */
export function shapeOf(plan: RoomPlan): string {
  const s = JSON.stringify([plan.w, plan.d, plan.h, plan.door, plan.walls, plan.items.map((it) => [it.layer, it.parts.map(partShape)]), plan.stand.map(standShape), plan.extras.map(standShape),
    plan.movers.map((m) => [m.parts.map(partShape), m.a, m.b, m.t, m.mode || '', m.n || 1, m.spin || 0, m.off || 0])]);
  return fnv(s, 2166136261) + '-' + fnv(s, 0x9747b28c);
}
const SHAPES = new Map<string, string>();
/**
 * 这间屋子是哪一种摆法：“种类:去掉颜色的指纹”，比如 shop 和 shop/gift 是同一个。同一间屋子换配色不换摆法，所以只搭第 0 种配色来认；认过的记着。
 * 前面带着种类，是为了排号的时候只用搭这一种屋子的几份图纸；不同种的屋子本来就没有摆得一模一样的（测试里查着）。
 */
export function shapeKey(ref: RoomRef): string {
  const k = refKey(ref); let s = SHAPES.get(k);
  if (!s) { s = ref.kind + ':' + shapeOf(roomPlan(ref, 0)); SHAPES.set(k, s); }
  return s;
}

// ── 大地图上的格子 ──
/** 大地图按 24 米一格分：两块地至少在一个方向上隔 24.4 米（spec-interiors 设计第 2 节的算术），所以一格里最多一块地，一格一个门牌 */
export const CELL = 24, CELLS_X = 128, CELLS_Z = 94, MAP_X0 = -1320, MAP_Z0 = -1644;
/** 数得出来的楼排 0–223；认不出来的 224–255；地图上的楼和买下的小楼从 256 起 */
export const SERIAL_LISTED = 224, SERIAL_BASE = 256;
const clamp = (n: number, hi: number) => Math.max(0, Math.min(hi, n));
/** 地图上这一点落在哪一格：[cx, cz]，cx 在 0–127，cz 在 0–93。出了地图的收到最边上那一格（门牌里不能有负数） */
export const towerCell = (x: number, z: number): [number, number] => [clamp(Math.floor((x - MAP_X0) / CELL), CELLS_X - 1), clamp(Math.floor((z - MAP_Z0) / CELL), CELLS_Z - 1)];
/** 一格的正中间在地图上的哪（从门牌算回位置，给楼上那块人数小牌用） */
export const cellXZ = (cx: number, cz: number): [number, number] => [MAP_X0 + (cx + 0.5) * CELL, MAP_Z0 + (cz + 0.5) * CELL];

// ── 街上的楼 ──
const LAYS = new Map<string, Layout | null>();
/* 每条街的布局只算一次：LAYOUTS 里是函数，每叫一次都重新排一遍楼 */
const layoutOf = (d: string): Layout | null => { let L = LAYS.get(d); if (L === undefined) { L = (LAYOUTS as Record<string, (() => Layout) | undefined>)[d]?.() || null; LAYS.set(d, L); } return L; };
const districtOf = (d: string): { name: string; line: string } | undefined => (Object.prototype.hasOwnProperty.call(DISTRICTS, d) ? (DISTRICTS as Record<string, { name: string; line: string }>)[d] : undefined);
const whole = (s: string | undefined): number => (s !== undefined && /^\d{1,4}$/.test(s) ? +s : -1);
const coord = (s: string | undefined): number => (s !== undefined && /^-?\d+(?:\.\d+)?$/.test(s) ? +s : NaN);

/**
 * 这栋楼的门牌：p.片区.场所.这家店的第几个门 / s.片区.街上第几栋 / t.格子x.格子z。
 * 买下的小楼没有门牌（只有房主进得去，不上报、不计数），认不出来的也没有：都返回空字符串。
 */
export function whereKey(v: { id: string }): string {
  const [tag, a, b, c] = String(v.id).split(':'); let key = '';
  if (a === undefined || b === undefined) return ''; /* 冒号都没写全的，不是一栋楼 */
  if (tag === 'p') {
    /* id 里记的是“街上第几栋”；门牌里要的是“这家店的第几个门”。立牌的场所、整栋楼的地标、只能从别的屋里走进去的，都算第 0 个门 */
    const blds = layoutOf(a)?.blds || [], k = whole(c); let nth = 0;
    if (k >= 0 && blds[k]?.place === b) for (let i = 0; i < k; i++) if (blds[i].place === b) nth++;
    key = `p.${a}.${b}.${nth}`;
  } else if (tag === 's') key = `s.${a}.${whole(b)}`;
  else if (tag === 't') { const x = coord(a), z = coord(b); if (Number.isFinite(x) && Number.isFinite(z)) { const [cx, cz] = towerCell(x, z); key = `t.${cx}.${cz}`; } }
  return AT_RE.test(key) ? key : '';
}

/**
 * 街上第 i 栋楼进去是哪：挂着场所的（而且那个场所有屋子）是那个场所的这一个门；没挂场所的看招牌，没招牌的高楼是大堂、矮楼是人家。
 * 和游戏里真走进去拿到的是同一份（Street.tsx 第 342 行、placeInside.ts 的 insideOfPlace），只是一家店有几个门的时候，每个门各是一间。
 */
export function bldInside(district: string, i: number): Inside | null {
  const L = layoutOf(district), b = L?.blds[i]; if (!L || !b) return null;
  if (b.place) { const first = insideOfPlace(district, b.place, undefined, i); return first && { ...first, id: `p:${district}:${b.place}:${i}:${L.blds.length}` }; }
  return { ...roomOfSign(b.sign, b.h), id: `s:${district}:${i}:${L.blds.length}`, title: b.sign || (b.h >= 34 ? 'Office Tower' : 'A home in an apartment building'), sub: districtOf(district)?.name || '', from: 'street' };
}

/** 离 (x, z) 最近的那个门是街上第几栋：一家店在这条街上有几个门的时候，人站在哪个门口就进哪一间。这条街上没有这家店：undefined */
export function doorOf(district: string, place: string, x: number, z: number): number | undefined {
  const blds = layoutOf(district)?.blds || []; let best = Infinity, hit = -1;
  /* 量的是 Street.tsx 判断“走到哪家门口”用的同一个点：门前一米 */
  for (let i = 0; i < blds.length; i++) { const b = blds[i]; if (b.place !== place) continue; const d = Math.hypot(x - (b.x + b.w * 0.3), z - (b.z + b.face * (b.d / 2 + 1))); if (d < best) { best = d; hit = i; } }
  return hit >= 0 ? hit : undefined;
}

// ── 名单 ──
/**
 * 哪一类楼：door 街上挂着场所的门；sign 只有招牌的楼；plain 没招牌的背景楼；board 街上立牌的场所；link 街上没有门、只能从别的屋里走进去的；
 * spot 整栋楼的地标；spotmore 地标里别的场所；spotmetro 地标上的地铁牌；work 上班才进的屋子
 */
export type BuildingCat = 'door' | 'sign' | 'plain' | 'board' | 'link' | 'spot' | 'spotmore' | 'spotmetro' | 'work';
export interface Building {
  /** 门牌 */ at: string; cat: BuildingCat; district: string;
  /** 街上第几栋；不是街上的楼（立牌、地标里的场所、上班的屋子）是 -1 */ bld: number;
  /** 进去以后的那一间（和游戏里真走进去拿到的一样） */ v: Inside;
  /** 屋子的名字（refKey） */ ref: string;
  /** 哪一种摆法（shapeKey） */ shape: string;
  /** 编号：在同一种摆法里排第几（0、1、2……）；只此一栋的按门牌算（soleSerial） */ n: number;
}
/**
 * 街上没有楼、也没有立牌，只能从别的屋子里走进去的场所（机场的安检口、登机口）：片区 → 场所。
 * 名单从 roomLinks.ts 的 LINKS 来（片区 → 连着的每个场所）；其中街上本来就有门的（出发大厅、到达大厅）门牌已经记过，下面排名单时不会再记一次。
 */
const LINKED: Record<string, string[]> = Object.fromEntries(Object.entries(LINKS).map(([d, rooms]) => [d, Object.keys(rooms)]));

/* 轻的单子：一栋楼一条，只有门牌、哪一类、是哪间屋子；“进去的那一间”等要用的时候才造 */
interface Slot { at: string; cat: BuildingCat; district: string; bld: number; place?: string; room: RoomRef; make: () => Inside | null }
let SLOTS: Slot[] | null = null;
let SLOT_AT = new Map<string, Slot>();
/**
 * 名单的顺序是定死的（编号按这个顺序排）：
 * 街上的楼（LAYOUTS 的片区顺序，每条街按布局顺序；挂着场所的一个门一条）→ 街上立牌的场所 → 只能从别的屋里走进去的 →
 * 地标的主场所和它里面别的场所、地铁牌 → 上班的屋子和那个场所平常的样子不一样的（港堡楼上的外贸办公室）。
 */
function slots(): Slot[] {
  if (SLOTS) return SLOTS;
  const out: Slot[] = [], seen = new Map<string, Slot>(), ds = Object.keys(LAYOUTS);
  const add = (cat: BuildingCat, district: string, bld: number, at: string, room: RoomRef | null, place: string | undefined, make: () => Inside | null) => {
    /* 同一个门牌只记一次：立牌指的是街上已经有门的那家店、上班的屋子就是那个场所平常的样子，都不另算 */
    if (!room || !AT_RE.test(at) || seen.has(at)) return;
    const s: Slot = { at, cat, district, bld, place, room, make }; out.push(s); seen.set(at, s);
  };
  /* 场所得有屋子（venues.ts），也得有它那张卡（data.ts），才进得去 */
  const roomAt = (place: string): RoomRef | null => (PLACE_DEFS[place] ? roomOfPlace(place) : null);
  for (const d of ds) {
    const nth = new Map<string, number>();
    layoutOf(d)?.blds.forEach((b, i) => {
      const p = b.place; if (!p) return; /* 2026-11-27, the enter budget (budget.ts): a building with no place is scenery — it is not on the list (the 'sign' and 'plain' kinds are no longer produced) */
      const k = nth.get(p) || 0; nth.set(p, k + 1); add('door', d, i, `p.${d}.${p}.${k}`, roomAt(p) && (roomOfDoor(p, b.sign, d)?.room || roomAt(p)), p, () => bldInside(d, i));
    });
  }
  for (const d of ds) { const L = layoutOf(d); if (L && !L.spot) for (const p of Object.keys(L.placeAt || {})) add('board', d, -1, `p.${d}.${p}.0`, roomAt(p), p, () => insideOfPlace(d, p)); }
  for (const d of ds) for (const p of LINKED[d] || []) add('link', d, -1, `p.${d}.${p}.0`, roomAt(p), p, () => insideOfPlace(d, p));
  for (const d of ds) { const L = layoutOf(d), s = SPOTS[d]; if (L?.spot && s) for (const p of Object.keys(L.placeAt || {})) add(p === spotPlace(s) ? 'spot' : p === 'metro' ? 'spotmetro' : 'spotmore', d, -1, `p.${d}.${p}.0`, roomAt(p), p, () => insideOfPlace(d, p)); }
  for (const [job, w] of Object.entries(WORK_AT)) {
    const place = w?.place, room = w?.room; if (!w || !place || !room || !PLACE_DEFS[place]) continue;
    /* 和 commute.ts 进公司的时候写的是同一个名字、同一行小字 */
    for (const d of [w.d, ...(w.also || [])]) add('work', d, -1, `p.${d}.${place}.0`, room, place, () => { const into = insideOfPlace(d, place, room); return into && { ...into, title: workName(job), sub: `Work · ${JOBS[job]?.name || ''}` }; });
  }
  SLOTS = out; SLOT_AT = seen; return out; /* 整张排完才记下来：排到一半出错的话，下次从头再排 */
}
const slotAt = (at: string): Slot | undefined => { slots(); return SLOT_AT.get(at); };

/* FNV-1a 之后再搅一遍（murmur3 的 fmix32）：门牌之间常常只差一个字（s.hqb.3、s.hqb.4），FNV 的低位分得不匀。2026-11-27 按名单量过：光用 FNV 取余，103 栋只此一栋的楼里最多 6 栋说同一句话，再搅一遍是 4 栋 */
const mix32 = (s: string): number => { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } h ^= h >>> 16; h = Math.imul(h, 0x85ebca6b); h ^= h >>> 13; h = Math.imul(h, 0xc2b2ae35); return (h ^ (h >>> 16)) >>> 0; };
/**
 * 只此一栋的楼（同一种摆法名单里只有它）的编号：按门牌算，落在 0–223（数得出来的楼那一段）。
 * 为什么不照“同一种摆法里排第几”：只此一栋的永远排第 0，0 号拆出来的拨盘处处一样，几十栋地标、太古广场六间就摆着同一件报刊架、同一个花架，副标题一字不差。
 * 按门牌算，只看自己的门牌：街上添楼、别处换屋子，它的号都不变；两栋只此一栋的楼碰巧同号也无妨，它们本来就是两间不同的屋子。
 */
export const soleSerial = (at: string): number => mix32(at) % SERIAL_LISTED;

const NUMS = new Map<string, Map<string, number>>();
/* 这一种屋子（比如所有的小店）在名单里各排第几：门牌 → 编号。只搭这一种屋子的几份图纸 */
function numbersOf(kind: string): Map<string, number> {
  let m = NUMS.get(kind); if (m) return m;
  m = new Map<string, number>(); const count = new Map<string, number>(), mine: [string, string][] = [];
  for (const s of slots()) if (s.room.kind === kind) { const shape = shapeKey(s.room), n = count.get(shape) || 0; count.set(shape, n + 1); m.set(s.at, n); mine.push([s.at, shape]); }
  for (const [at, shape] of mine) if (count.get(shape) === 1) m.set(at, soleSerial(at)); /* 只此一栋的不排第 0 个，按门牌拿自己的号（soleSerial 上面那句） */
  NUMS.set(kind, m); return m;
}

let ALL: Building[] | null = null;
const BY_KEY = new Map<string, Building>();
/**
 * 全城数得出来的每一栋能进的楼，逐间造出来：门牌、进去的那一间、哪种摆法、编号。顺序见上面。给测试和“每间都不一样”的证明用；
 * 游戏里要门牌、编号、门口的位置，直接问 whereKey / serialOf / doorsOf，用不着把这张单子整张造出来。
 * 大地图上的普通楼和买下的小楼不在这张单子里：它们的编号直接从位置、从小楼编号算（serialOf）。
 */
export function allBuildings(): readonly Building[] {
  if (ALL) return ALL;
  const out: Building[] = [];
  for (const s of slots()) {
    const v = s.make(); if (!v) continue;
    const b: Building = { at: s.at, cat: s.cat, district: s.district, bld: s.bld, v, ref: refKey(s.room), shape: shapeKey(s.room), n: numbersOf(s.room.kind).get(s.at) || 0 }; out.push(b); BY_KEY.set(b.at, b);
  }
  ALL = out; return out;
}
/** 按门牌找名单里的那栋楼；大地图上的楼、买下的小楼、认不出来的都不在名单里 */
export function buildingAt(at: string): Building | undefined { allBuildings(); return BY_KEY.get(at); }

const TOTALS = new Map<string, number>();
/**
 * 名单里和这栋楼同一种摆法的一共有几栋。只此一栋的（钓台、机场的几个大厅、照着真地方手搭的地标屋……）装扮时不左右对调（roomDress.ts 的 dressOf）：
 * 对调是为了让格局相同的几栋楼互相不一样，只有一栋的用不着；这些屋子又多半照着真地方搭（钓台面朝海，亨伯湾拱桥在右手边），一对调就把真地方画反了。
 * 大地图上的楼、买下的小楼、认不出来的楼不在名单里：0（照旧按编号对调）。不提醒、不出错（提醒是 serialOf 的事）。
 */
export function shapeTotal(v: Inside): number {
  const key = whereKey(v), hit = key ? slotAt(key) : undefined; if (!hit || refKey(hit.room) !== refKey(v)) return 0;
  const shape = shapeKey(hit.room); let n = TOTALS.get(shape);
  if (n === undefined) { n = 0; for (const s of slots()) if (s.room.kind === hit.room.kind && shapeKey(s.room) === shape) n++; TOTALS.set(shape, n); }
  return n;
}
/**
 * 不论“家”的屋子：车站、口岸、机场的几间大厅、行政服务大厅（「皮尔逊机场 · 第 2 家」读着怪）。它们的地址和地标一样只写片区名。
 * 列名字、不按“hall 这一种”认：人才市场（hall/jobs）、职业介绍所（hall/labor）、证券营业部（hall/stocks）也是 hall，却是一家家开的，照旧排号。以后再搭车站一类的大厅，往这里加一个名字。
 */
const NOT_SHOP: ReadonlySet<string> = new Set(['hall', 'hall/airport', 'hall/arrivals', 'hall/security', 'hall/gate', 'hall/station', 'hall/border', 'hall/bus', 'hall/minitrain', 'hall/luohu']);
/** 地址里写不写「第 N 家」：「家」是一家店、一户人家，NOT_SHOP 里的不写 */
export const numbered = (v: Pick<Inside, 'kind' | 'v'>): boolean => !NOT_SHOP.has(refKey(v));

const warned = new Set<string>();
/**
 * 挑装扮用的编号，在同一种摆法里不重复：
 * 数得出来的楼是它在名单里同一种摆法的第几间（0–223；只此一栋的按门牌算，也在 0–223，见 soleSerial）；大地图上的楼是 256 + 格子号；买下的小楼是 256 + 小楼编号
 * （地图上的楼永远不是“人家”这种屋子，所以这两种不会相撞）；认不出来的（开发工具里随手编的 id）落在 224–255。
 */
export function serialOf(v: Inside): number {
  const [tag, a, b] = String(v.id).split(':');
  if (tag === 'h' && whole(a) >= 0) return SERIAL_BASE + whole(a);
  if (tag === 't') { const x = coord(a), z = coord(b); if (Number.isFinite(x) && Number.isFinite(z)) { const [cx, cz] = towerCell(x, z); return SERIAL_BASE + cz * CELLS_X + cx; } }
  const key = whereKey(v), hit = key ? slotAt(key) : undefined;
  if (hit && refKey(hit.room) === refKey(v)) { const n = numbersOf(hit.room.kind).get(hit.at); if (n !== undefined) return n; }
  /* 开发的时候提醒一声（每个 id 只说一次）：正式的玩法里不该有名单以外的楼 */
  if (process.env.NODE_ENV !== 'production' && !warned.has(v.id) && warned.size < 64) { warned.add(v.id); console.warn(`[buildings] this building isn't on the list: ${v.id} (${refKey(v)}). Making up a number from its name for its look for now`); }
  return SERIAL_LISTED + (hashKey(String(v.id)) % (SERIAL_BASE - SERIAL_LISTED));
}

/** 街上一个门（或者一块立牌）：门牌和它在街上的位置。face 是门朝哪边（0 是没有门脸的背景楼和立牌），h 是楼高（立牌是 0） */
export interface Door { at: string; /** 街上第几栋；立牌是 -1 */ bld: number; place?: string; x: number; z: number; face: 1 | -1 | 0; h: number }
const DOORS = new Map<string, Door[]>();
/** 这条街（或者这个地标场景）上每个能进的门：门牌和位置，给门口那块“几人在线”的小牌用。只能从别的屋里走进去的、上班才进的屋子在街上没有门，不在里面 */
export function doorsOf(district: string): readonly Door[] {
  const hit = DOORS.get(district); if (hit) return hit;
  const L = layoutOf(district), out: Door[] = [];
  if (L) for (const s of slots()) {
    if (s.district !== district || s.cat === 'link' || s.cat === 'work') continue;
    const bld = s.bld >= 0 ? L.blds[s.bld] : undefined, sign = s.place ? L.placeAt?.[s.place] : undefined;
    /* 门画在楼的正面偏右三成的地方（Street.tsx 的 Building）；背景楼没有门脸，给楼的正中间 */
    if (bld) out.push({ at: s.at, bld: s.bld, ...(bld.place ? { place: bld.place } : {}), x: bld.x + (bld.face ? bld.w * 0.3 : 0), z: bld.z + bld.face * (bld.d / 2), face: bld.face, h: bld.h });
    else if (sign) out.push({ at: s.at, bld: -1, place: s.place, x: sign[0], z: sign[1], face: 0, h: 0 });
  }
  DOORS.set(district, out); return out;
}

/**
 * 名字牌第二行的地址。是游戏里的排号，不是真的门牌号：
 * 街上的楼「圣劳伦斯市场 · 第 18 家」；地铁站写这一片现成的线路字样；整栋楼的地标、地标里的场所、立牌的场所只写片区名；
 * 大地图上的楼「地块 41-17」；买下的小楼「第 301 栋」。
 */
export function addressOf(v: Inside): string {
  const [tag, a, b, c] = String(v.id).split(':');
  if (tag === 'h' && whole(a) >= 0) return `Building ${whole(a) + 1}`;
  if (tag === 't') { const x = coord(a), z = coord(b); if (Number.isFinite(x) && Number.isFinite(z)) { const [cx, cz] = towerCell(x, z); return `Lot ${cx}-${cz}`; } }
  const d = tag === 'p' || tag === 's' ? districtOf(a) : undefined; if (!d) return v.sub || '';
  if (v.kind === 'metro') return d.line || d.name;
  const blds = layoutOf(a)?.blds || [], k = tag === 's' ? whole(b) : whole(c), onStreet = isStreet(a) && k >= 0 && k < blds.length && (tag === 's' ? !blds[k].place : blds[k].place === b);
  return onStreet && numbered(v) ? `${d.name} · No. ${k + 1}` : d.name; /* 车站、口岸、机场的大厅、行政服务大厅不论“家”：和地标一样只写片区名（numbered 上面那句） */
}

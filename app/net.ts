'use client';
import { setActivitySender } from './activityPlay';
import { cityTransport } from './cityTransport';
import { HOME_VISIT_ITEMS } from '../server/home-directory.mjs';
import { alertMessage } from './messageAlerts';
import { useEffect, useState, useSyncExternalStore } from 'react';
import { pickPromo } from '../server/adslots.mjs'; import { sameCounts } from './sameCounts'; import { AT_RE } from '../server/where.mjs';
import { cleanContact, cleanPromos, type Promo } from './promoClean';
export type { Promo } from './promoClean';
import { loadResidentChat } from './residentChat';
import { blockedChat } from '../server/moderation.mjs';
import { hasLocalThread, localLineId, rememberLines } from './localConversations';
import { addSms, bump, settlePlot, exportSave, get as game, hit, importSave, mark, pay, resetGame, set as setGame, toast, stopSaving, savingStopped } from './store';
import { sfx } from './sfx'; import { nameBadText } from './nameIdeas';
import { peerTagsOf } from './showOff'; import { gotSave, saveBase, saveBlocked, saveWelcome, STALE_TIP } from './saveSync';
import { ABROAD, DISTRICTS, FLOORS, ROOM_ITEMS, GIFTS, HOMES, PARTY, VENUES, WALLS, type DistrictId, type Need } from './data';

// ── 类型 ──
export type Pub = { founder?: boolean; id: string; no: string; name: string; look: number; bio: string; on: boolean; where: string; close?: number; /** 给别人看的出身：服务器抽的那支签或白手起家，'' 是不显示 */ og?: string };
export type Msg = { id: string; from: string; to: string; kind: 'text' | 'sticker' | 'voice' | 'redpacket' | 'gift' | 'photo' | 'sys'; item?: string; img?: string; text?: string; data?: string; secs?: number; amount?: number; claimed?: boolean; t: number };
export type Post = { id: string; uid: string; name: string; app: 'red' | 'moments'; text: string; tag: string; t: number; img: string; likes: number; liked: boolean; comments: { uid: string; name: string; text: string; t: number }[]; official: boolean };
export type RoomMsg = { id: string; room: string; uid: string; name: string; text: string; t: number };
export type Sms = { id: string; from: string; name: string; text: string; t: number; mine?: boolean };
export type Peer = { id: string; name: string; look: number; x: number; z: number; ry: number; mv: number; v: number; /** 家当里上街的四样：称号序号、车、几套房、戴着的称号卡（是 0 或空服务器就不带） */ tl?: number; c?: string; h?: number; tid?: string };
export type Group = { id: string; name: string; n: number; owner: string; last: { name: string; text: string; t: number } | null };
export type Plan = { what: string; where: string; at: number; in: { id: string; name: string }[] };
export type GMsg = { id: string; uid: string; name: string; text: string; t: number; sys?: boolean; plan?: Plan };
export type Visit = { memory?:import('./meetCard').MemoryPrint; id: string; name: string; look: number; furn: { t: string; x: number; z: number; r: number }[]; home: string; wall?: string; floor?: string; ext?: number; party?: number; /** 房主订了场地：看到的是场地不是家 */ venue?: number; /** 这间屋是不是房主自己买下的；房主开的车 */ own?: number; car?: string };
/** One seat of the government as the server sends it: how many hold it at once, who holds it, who is running (most votes first), whom you voted for, whether you are running */
export type GovSeat = { id: string; n: number; holders: { id: string; name: string }[]; cands: { id: string; name: string; pitch: string; votes: number }[]; mine: string; running: boolean };
export type ListedHome = { id: string; name: string; look: number; home: string; items: number; on: boolean; open: boolean; stars: number; starred: boolean };
export type HomeDirectory = { q: string; openOnly: boolean; page: number; total: number; rows: ListedHome[]; myOpen: boolean; myStars: number; hasRoom: boolean };
export type Gov = { term: number; endsAt: number; seats: GovSeat[] };
export type Rank = { id: string; name: string; worth: number; day: number; job: string; on: boolean; show?: unknown };
export type Game = { id: string; kind?: 'gomoku' | 'xiangqi' | 'reversi'; a: Pub; b: Pub; board: number[]; xq?: string[]; from?: number; turn: number; winner: number; last: number; t: number };
export type Profile = { who: Pub; friend: boolean; close: number; rank: { worth: number; day: number; job: string } | null; posts: Post[]; hasRoom: boolean; party: boolean; since: number; friends: number; /** TA 的对象 */ love: { id: string; name: string; married: boolean } | null; /** TA 的家当（用 showOff.ts 的 readShow 读）；没报过或者不给看是 null */ show: unknown };
/** 我的感情状况：对象是谁、领没领证、谁在向我表白或求婚 */
export type Love = { partner: Pub | null; married: boolean; since: number; asks: { from: Pub; kind: 'date' | 'marry' }[] };
export type VRoom = { id: string; icon: string; name: string; sub: string; n: number; cap: number };
export type Call = { state: 'idle' | 'ringing' | 'incoming' | 'active'; peer: Pub | null; since: number };
export interface NetState {
  directory: HomeDirectory | null;
  gameViews?: number; testFunds?: number; shareCode?: string; shareTotal?: number; shareDay?: string;
  pullingSave?: boolean;
  plotOwners: Record<string, Pick<Pub,'id'|'name'|'look'> & {paid:number}>;
  plotMarket?: boolean;
  giftInbox?: boolean;
  /** 正在投放的商业广告；空广告牌上写的招租联系方式；正在看哪一条的详情（'rent' = 在看“广告位招租”） */
  posterLinks: Record<string,string>; promos: Promo[]; promoContact: string; promoOpen: string; promoPoster: number; promoLocation: string;
  publicSpots?: Record<string,number>; squareClockOffset?: number;
  status: 'off' | 'connecting' | 'on';
  me: Pub | null; online: number; today: number;
  friends: Pub[]; requests: { from: Pub; hi: string; t: number }[]; convos: { with: Pub; canAdd?: boolean; requested?: boolean; last: { kind: string; text: string; from: string; t: number } | null; unread: number }[]; blocked: string[];
  chats: Record<string, Msg[]>; feed: { red: Post[]; moments: Post[] };
  rooms: Record<string, string>; roomMsgs: Record<string, RoomMsg[]>;
  found: Pub[]; who: Pub[]; peerIds: string; call: Call; micOn: boolean; vroom: { id: string; members: Pub[] }; vrooms: VRoom[];
  groups: Group[]; groupMsgs: Record<string, GMsg[]>; groupMembers: Record<string, Pub[]>; groupUnread: Record<string, number>;
  visit: Visit | null; rank: { list: Rank[]; me: number }; games: Record<string, Game>;
  /** 正在看的个人主页 */ profile: Profile | null;
  /** Elections (server/gov.mjs): the seats, who holds them, who is running; null until the sheet has asked for it */ gov: Gov | null;
  love: Love;
  /** 每个场景现在有几个人，比如 { 'street:hqb': 3, map: 5 } */ sceneCounts: Record<string, number>;
  /** 和自己同一个场景里，每栋楼现在有几个在线玩家（服务器按账号数的真人，街坊不算），键是门牌，比如 { 'p.dongmen.shaxian.0': 2 } */ roomCounts: Record<string, number>;
  /** 上次换钥匙的时间（只用来让界面刷新） */ keyAt: number;
  /** 全城大屏上现在的广告 */ ad: { text: string; by: string; until: number } | null;
  /** 好友（和自己）正在开的派对 */ parties: { id: string; name: string; until: number; tier: number }[];
  bubbles: Record<string, { text: string; t: number }>;
}
let state: NetState = {
  directory: null, plotOwners: {}, status: 'off', me: null, online: 0, today: 0, friends: [], requests: [], convos: [], blocked: [], chats: {}, feed: { red: [], moments: [] },
  rooms: {}, roomMsgs: {}, found: [], who: [], peerIds: '', call: { state: 'idle', peer: null, since: 0 }, micOn: false, vroom: { id: '', members: [] }, vrooms: [], bubbles: {},
  groups: [], groupMsgs: {}, groupMembers: {}, groupUnread: {}, visit: null, rank: { list: [], me: 0 }, games: {}, parties: [], profile: null, gov: null,
  love: { partner: null, married: false, since: 0, asks: [] }, ad: null, sceneCounts: {}, roomCounts: {}, keyAt: 0,
  posterLinks: {}, promos: [], promoContact: '', promoOpen: '', promoPoster: 0, promoLocation: '',
};
const subs = new Set<() => void>();
export const net = () => state;
/** 不在组件里的时候读一下现在的联网状态 */
export function getNet(): NetState { return state; }
export function setNet(p: Partial<NetState>) { state = { ...state, ...p }; subs.forEach((f) => f()); }
const sub = (f: () => void) => { subs.add(f); return () => { subs.delete(f); }; };
export function useNet<T>(sel: (s: NetState) => T): T { return useSyncExternalStore(sub, () => sel(state), () => sel(state)); }

/** 同一条街上的其他玩家（每 100ms 更新，3D 场景每帧直接读，不走 React） */
export const peers = new Map<string, Peer>();
/** 语音模块挂在这里的回调（避免循环依赖） */
export const hooks: { rtc?: (from: string, name: string, data: unknown) => void; call?: (op: string, from: Pub) => void; peers?: () => void; vroom?: () => void; down?: () => void; /** 账号（acct.ts）：welcome 带的账号情况、这台设备被 4001 请下线、云存档的回话（save.ok 是 true） */ acct?: (m: unknown) => void; kicked?: () => void; saved?: (ok: boolean) => void } = {};
/** 新的消息类型在自己的文件里登记（比如 loopNet.ts 登记 show.ok、back），这里不用再加 case。不许登记下面 switch 里已经有的类型：登记了的会先被拿走，switch 就收不到了 */
export const onMsg = new Map<string, (m: Record<string, unknown>) => void>();

// ── 连接 ──
const IDKEY = 'szlife3d_id', NOSAVE = 'szlife3d_nosave';
/** 重新开始：清本机存档，也清云端存档（离线时先记下来，下次连上再清） */
export function restartGame() {
  resetGame();
  try { if (state.status === 'on' && send({ t: 'save.clear' })) localStorage.removeItem(NOSAVE); else localStorage.setItem(NOSAVE, '1'); } catch { /* 忽略 */ }
}
/** 账号迁移码：等于这个账号的钥匙，拿到的人就能登录这个账号 */
export function transferCode(): string { try { const j = localStorage.getItem(IDKEY); return j && JSON.parse(j).id ? btoa(j) : ''; } catch { return ''; } }
/** 换钥匙：旧的迁移码全部作废，别的设备被登出。新钥匙先发给服务器，服务器说收到了才存到本机（先存的话，万一消息没送到，这台设备自己也登不上了） */
let pendingSecret = '';
const PENDKEY = 'szlife3d_newkey';
/** 换钥匙换到一半的那把新钥匙：有的话写成正式的钥匙，返回 true */
function takePendingSecret(): boolean {
  try {
    const p = pendingSecret || localStorage.getItem(PENDKEY) || ''; pendingSecret = ''; localStorage.removeItem(PENDKEY);
    const j = localStorage.getItem(IDKEY); const idn = j ? JSON.parse(j) : null; if (!p || !idn?.id) return false;
    localStorage.setItem(IDKEY, JSON.stringify({ id: idn.id, secret: p })); return true;
  } catch { return false; }
}
export function rotateSecret(): boolean {
  const a = new Uint8Array(16); crypto.getRandomValues(a); pendingSecret = [...a].map((b) => b.toString(16).padStart(2, '0')).join('');
  try { localStorage.setItem(PENDKEY, pendingSecret); } catch { /* 存不了就只留在内存里 */ }
  if (send({ t: 'secret.rotate', secret: pendingSecret })) return true; pendingSecret = ''; try { localStorage.removeItem(PENDKEY); } catch { /* 忽略 */ } return false;
}
/** 用迁移码换成另一个账号：会丢掉本机现在的角色和进度，然后从云端拉那个账号的存档 */
export function redeemTransferCode(code: string): boolean {
  try {
    const o = JSON.parse(atob(code.trim()));
    if (!o || typeof o.id !== 'string' || typeof o.secret !== 'string' || o.secret.length < 16) return false;
    stopSaving(); /* 先停掉这一页的存档，再清、再刷新 */
    localStorage.setItem(IDKEY, JSON.stringify({ id: o.id, secret: o.secret }));
    localStorage.removeItem('szlife3d_v1'); localStorage.removeItem(NOSAVE); localStorage.removeItem('szlife3d_ai');
    location.reload(); return true;
  } catch { return false; }
}
let ws: ReturnType<typeof cityTransport> | null = null, retry = 0, timer: ReturnType<typeof setTimeout> | null = null, started = false;
function identity(): { id?: string; secret: string } {
  try { const j = localStorage.getItem(IDKEY); if (j) return JSON.parse(j); } catch { /* 重新生成 */ }
  const a = new Uint8Array(16); crypto.getRandomValues(a);
  const idn = { secret: [...a].map((b) => b.toString(16).padStart(2, '0')).join('') };
  localStorage.setItem(IDKEY, JSON.stringify(idn)); return idn;
}
export function wsUrl(): string {
  const env = process.env.NEXT_PUBLIC_WS_URL; if (env) return env;
  return `${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.hostname}:3001`;
}
/** 服务器上图片的地址（实时服务器同时提供 /img/） */
export function imgUrl(id: string): string { if (!/^[\w-]{1,40}$/.test(String(id))) return ''; return wsUrl().replace(/^ws/, 'http').replace(/\/$/, '') + '/img/' + id + '.jpg'; }
setActivitySender(message => {
  if (state.status !== 'on' || !game().created) return;
  // Clock-in and entering a shop can resolve a task in the same interaction
  // that changes rooms. Let RoomOnline commit the new location first.
  const connection = ws;
  setTimeout(() => {
    if (connection !== ws || state.status !== 'on' || !game().created) return;
    try { send(message); } catch { /* A lost connection must never interrupt gameplay. */ }
  }, 0);
});
export function send(m: Record<string, unknown>): boolean { if (ws && ws.readyState === 1) { ws.send(JSON.stringify(m)); return true; } return false; }
/** 需要联网的操作：没连上就提示 */
/** 已经结过账（扣过或者入过账）的红包 / 礼物消息，存在本机，刷新也记得；最多记 400 条 */
const SETTLED = 'szlife3d_settled';
const settled = new Set<string>((() => { try { return JSON.parse(localStorage.getItem(SETTLED) || '[]') as string[]; } catch { return []; } })());
function settle(id: string) { settled.add(id); try { localStorage.setItem(SETTLED, JSON.stringify([...settled].slice(-400))); } catch { /* 忽略 */ } }
/** 我点过“领”、还没等到回话的红包 */
const claiming = new Set<string>();
export function act(m: Record<string, unknown>): boolean {
  if (['dm','say','room','group.send'].includes(String(m.t)) && blockedChat(m.text)) {
    toast('That message cannot be sent. Please keep chat appropriate.');
    return false;
  }
  const ok = send(m); if (!ok) { toast('Can\'t reach the server. Try again later'); return false; }
  if (m.t === 'dm.claim' && typeof m.id === 'string') claiming.add(m.id);
  // 和人说话会涨“社交”，也算今日任务
  if (m.t === 'dm' || m.t === 'say' || m.t === 'room' || m.t === 'group.send') { bump('social', 4); mark('chat'); }
  if (m.t === 'feed.post') { bump('social', 3); mark('post'); }
  return true;
}

export function connect() {
  if (started) return; started = true; open();
}
function open() {
  setNet({ status: 'connecting' });
  try { ws = cityTransport(wsUrl()); } catch { schedule(); return; }
  ws.onopen = () => { const idn = identity(); send({ t: 'hello', id: idn.id, secret: idn.secret, name: '' }); };
  ws.onmessage = (e: {data: string}) => { try { handle(JSON.parse(e.data)); } catch (err) { console.error('Message handling error', err); } };
  ws.onclose = (e: {code: number}) => {
    ws = null; peers.clear(); reserved.length = 0;
    // 被封号（服务器用 4003 关的连接）：不再自动重连，免得每隔几秒弹一次“已被封停”
    /* 钥匙不对（别的设备换过钥匙，或者本机的身份坏了）：也不再重连。以前会每秒连一次、每次弹一条提示 */
    /* 我自己刚发了“换钥匙”，还没等到回话连接就断了：服务器多半已经换好了。用新钥匙再连一次（只试这一次） */
    if (e.code === 4001 && takePendingSecret()) { schedule(); return; }
    if (e.code === 4001) { setNet({ status: 'off', peerIds: '', vroom: { id: '', members: [] }, parties: [], bubbles: {} }); hooks.down?.(); hooks.kicked?.(); toast('This device\'s login is no longer valid (the account\'s key was changed elsewhere). Log in again under Phone → Settings → Account'); return; }
    if (e.code === 4003) { setNet({ status: 'off', peerIds: '', vroom: { id: '', members: [] }, parties: [], bubbles: {} }); hooks.down?.(); return; }
    /* 服务器在维护（4010）：不用几秒一次地去敲门，一分钟后再试 */
    if (e.code === 4010) { setNet({ status: 'off', peerIds: '', vroom: { id: '', members: [] }, parties: [], bubbles: {} }); hooks.down?.(); if (!timer) timer = setTimeout(() => { timer = null; open(); }, 60000); return; }
    // 语音房、通话、派对、棋局都是服务器记在这条连接上的，断了就没了：本地跟着清掉，免得界面还显示“在房间里”
    setNet({ status: 'off', peerIds: '', vroom: { id: '', members: [] }, parties: [], bubbles: {} });
    hooks.down?.(); schedule();
  };
  ws.onerror = () => { /* onclose 会跟着触发 */ };
}
function schedule() { if (timer) return; const d = Math.min(15000, 1000 * 2 ** retry++); timer = setTimeout(() => { timer = null; open(); }, d); }

// ── 商业广告 ──
/** 服务器发来的广告：先检查、收拾干净（见 promoClean.ts）再放进状态里 */
function gotPromos(m: unknown) {
  const o = (m && typeof m === 'object' ? m : {}) as { list?: unknown; contact?: unknown; posterLinks?: Record<string,unknown> };
  const list = cleanPromos(o.list); const open = state.promoOpen; /* 正在看的那条被撤下了：把详情关掉 */
  const posterLinks: Record<string,string> = {};
  for (const id of ['hotpot','bell','blue-mountain']) {
    const url = o.posterLinks?.[id];
    if (typeof url === 'string' && url.startsWith('https://')) posterLinks[id] = url;
  }
  setNet({ posterLinks, promos: list, promoContact: cleanContact(o.contact), promoOpen: open && open !== 'rent' && !list.some((p) => p.id === open) ? '' : open });
}
/** 这个广告位现在轮到哪一条（同一个位置有几条在投，每 20 秒换一条）；没有就是 null */
export const promoAt = (slot: string, t = Date.now()): Promo | null => pickPromo(state.promos, slot, t) as Promo | null;
/** 组件里用：这个广告位现在显示哪一条。有几条在轮的时候，每 5 秒看一次要不要换 */
export function usePromo(slot: string): Promo | null {
  const list = useNet((s) => s.promos); const [, setTick] = useState(0);
  const many = list.filter((p) => p.slots.includes(slot)).length > 1;
  useEffect(() => { if (!many) return; const h = setInterval(() => setTick((x) => x + 1), 5000); return () => clearInterval(h); }, [many]);
  return pickPromo(list, slot) as Promo | null;
}
const sawToday = new Set<string>();
/** 这条广告出现在玩家的画面里了：告诉服务器一声。同一条、同一个位置一天只报一次（服务器那边还有每人每天的上限） */
export function sawPromo(p: Promo, slot: string) {
  const k = new Date().toDateString() + '|' + p.id + '|' + slot; if (sawToday.has(k)) return;
  if (send({ t: 'promo.seen', id: p.id, slot })) { if (sawToday.size > 2000) sawToday.clear(); sawToday.add(k); }
}
/** 点开一条广告看详情；传 null 是点了一块空着的广告牌（看“广告位招租”） */
export function openPromo(p: Promo | null, poster = 0, location = '') { if (p) send({ t: 'promo.click', id: p.id }); setNet({ promoOpen: p ? p.id : 'rent', promoPoster: poster, promoLocation: location }); }

/** 维护提示说过了没有 */
let maintTold = false;
/** 运营发来的公告或者留言：进短信箱、弹一条提示。同一条只显示一次（记在本机，最多记 40 条） */
const NOTICE_KEY = 'szlife3d_notice';
function gotNotice(n: unknown) {
  if (!n || typeof n !== 'object') return; const o = n as { id?: unknown; text?: unknown; personal?: unknown };
  if (typeof o.id !== 'string' || typeof o.text !== 'string' || !o.text) return; const text = o.text.slice(0, 200);
  let seen: string[] = []; try { const j = JSON.parse(localStorage.getItem(NOTICE_KEY) || '[]'); if (Array.isArray(j)) seen = j.filter((x) => typeof x === 'string'); } catch { /* 记录坏了就当没看过 */ }
  if (seen.includes(o.id)) return;
  try { localStorage.setItem(NOTICE_KEY, JSON.stringify([...seen, o.id].slice(-40))); } catch { /* 存不了也照常显示 */ }
  if (game().created) addSms(o.personal ? 'System message' : 'System Notice', text);
  toast(`📢 ${text}`); sfx('ok');
}
function syncMyDeeds() {
  if (!game().created || !state.me) return;
  for (const [key,owner] of Object.entries(state.plotOwners)) {
    if (owner.id === state.me.id && !game().plots.some(p=>p.key===key)) settlePlot(key,owner.paid);
  }
}
const upsert = (list: Msg[], m: Msg) => (list.some((x) => x.id === m.id) ? list.map((x) => (x.id === m.id ? { ...x, ...m } : x)) : [...list, m].slice(-300));
// eslint-disable-next-line @typescript-eslint/no-explicit-any
function handle(m: any) {
  const redact = (line?: {text?: string}) => { if (line && blockedChat(line.text)) line.text = '[Message removed]'; };
  if (m.t === 'dm.history' || m.t === 'group.history' || m.t === 'room.history') m.list?.forEach(redact);
  if (m.t === 'social') for (const row of [...(m.convos || []), ...(m.groups || [])]) redact(row.last);
  { const f = onMsg.get(m.t); if (f) { f(m); return; } } /* 登记过的新消息类型交给登记的那个函数，不进下面的 switch */
  switch (m.t) {
    case 'plot.titles': {
      setNet({plotOwners: m.owners || {}});
      syncMyDeeds();
      break;
    }
    case 'welcome': {
      retry = 0; /* 真的登录上了才把重连的等待时间归零（连上但被拒绝不算） */
      maintTold = false; if (m.notice) gotNotice(m.notice);
      if (m.promos) gotPromos(m.promos);
      const idn = identity(); if (idn.id !== m.me.id) localStorage.setItem(IDKEY, JSON.stringify({ id: m.me.id, secret: idn.secret }));
      setNet({ status: 'on', publicSpots: undefined, directory: null, gov: null, gameViews: m.views, testFunds: 0, shareCode: '', shareTotal: 0, shareDay: '', pullingSave: false, plotOwners: m.plotOwners || {}, plotMarket: !!m.plotOwners, giftInbox: m.giftInbox === true, me: m.me, online: m.online, today: m.today, rooms: m.rooms || {}, ad: m.ad || null });
      syncMyDeeds(); loadResidentChat();
      lastScene = ''; syncProfile(); hooks.acct?.({ t: 'welcome', acct: m.acct });
      // 断线重连：把正开着的聊天、群、棋局、派对重新拉一遍，补上断线期间错过的
      if (openChat) { send({ t: 'dm.history', with: openChat }); send({ t: 'dm.read', with: openChat }); }
      if (openGroup) send({ t: 'group.history', id: openGroup });
      send({ t: 'game.list' }); send({ t: 'party.list' });
      // 本机没有角色、云端有存档：把进度拉回来
      // 但如果玩家点过“重新开始”，就把云端的旧存档删掉，不要拉回来
      if (localStorage.getItem(NOSAVE)) { send({ t: 'save.clear' }); localStorage.removeItem(NOSAVE); }
      else { const was = saveBlocked(), todo = saveWelcome({ created: game().created, mins: game().mins, hasSave: !!m.hasSave, saveAt: m.saveAt, saveMins: m.saveMins }); if (todo === 'pull') { setNet({ pullingSave: true }); send({ t: 'save.get' }); } else if (todo === 'ask' && !was) toast(STALE_TIP); } /* 云存档的版本号（saveSync.ts）：拉下来、照常传、还是停下来问玩家；断线重连时不重复弹 */
      break;
    }
    case 'save.data': { if (!game().created && typeof m.data === 'string' && importSave(m.data)) { gotSave(m); syncMyDeeds(); setNet({ pullingSave: false }); } break;
    }
    case 'me':
      setNet({ me: m.me });
      /* 我报上去的名字是被管理员改掉过的：本机也跟着用服务器上的名字，不然每次登录都会把旧名字再报一遍 */
      if (m.me && typeof m.me.name === 'string' && m.me.name) { if ((m.nameFixed || m.nameBad || m.nameSet) && game().created && game().name !== m.me.name) setGame({ name: m.me.name }); if (typeof m.nameBad === 'string' && m.nameBad) toast(nameBadText(m.nameBad.slice(0, 40), m.me.name)); }
      break;
    case 'square.list': setNet({ publicSpots: m.spots, squareClockOffset: m.now - Date.now() }); break;
    case 'square.badge':
      if (state.me) setNet({ me: { ...state.me, founder: true } });
      toast('★ Founding Resident earned! Find your badge in Square.');
      break;
    case 'online': setNet({ gameViews: m.views, online: m.n, today: m.today }); break;
    case 'city.opened': setNet({ gameViews: m.views, testFunds: m.testFunds || 0, shareCode: m.code, shareTotal: m.total, shareDay: m.day }); break;
    case 'share.balance': setNet({ shareTotal: m.total, shareDay: m.day }); break;
    case 'social': if ((m.friends || []).length) hit('friend');
      setNet({ friends: m.friends, requests: m.requests, convos: m.convos, blocked: m.blocked, groups: m.groups || [], love: m.love || { partner: null, married: false, since: 0, asks: [] } }); break;
    case 'ad': setNet({ ad: m.ad || null }); break;
    case 'notice': gotNotice(m.notice); break;
    case 'promos': gotPromos(m); break;
    case 'scene.counts': { const c: Record<string, number> = {}; if (m.counts && typeof m.counts === 'object') for (const [k, v] of Object.entries(m.counts)) if (typeof v === 'number' && v > 0) c[k] = v; const r: Record<string, number> = {}; if (m.rooms && typeof m.rooms === 'object') for (const [k, v] of Object.entries(m.rooms)) if (AT_RE.test(k) && typeof v === 'number' && Number.isInteger(v) && v > 0) r[k] = v; /* 两张表都没变才不换对象：换了对象，地图和街上读它的地方会整个重画 */ const sc = sameCounts(c, state.sceneCounts), sr = sameCounts(r, state.roomCounts); if (!sc || !sr) setNet({ ...(sc ? {} : { sceneCounts: c }), ...(sr ? {} : { roomCounts: r }) }); break; }
    case 'ad.ok': unreserve(AD_FEE); pay(-AD_FEE, 'Book the city billboard'); toast(`📺 Billboard booked. The whole city can see it. One day  -$${AD_FEE}`); sfx('ok'); break;
    case 'love.ask': toast(m.kind === 'marry' ? `💍 ${m.from.name} proposed to you! Answer in Messages → Contacts on your phone` : `💕 ${m.from.name} confessed their feelings! Answer in Messages → Contacts on your phone`); sfx('msg'); break;
    case 'love.update':
      if (m.kind === 'marry') { bump('social', 40); bump('fun', 40); toast(`💍 You and ${m.with.name} are married. Congratulations!`); }
      else { bump('social', 30); bump('fun', 25); toast(`💕 You and ${m.with.name} are together now`); }
      sfx('ok'); break;
    case 'love.no': toast(m.kind === 'marry' ? `${m.from.name} says: let's wait a bit longer` : `${m.from.name} says: let's just stay friends`); bump('fun', -8); break;
    case 'love.over': toast(`💔 ${m.from.name} broke up with you`); bump('fun', -15); bump('social', -10); break;
    case 'group.moment': if (m.group) window.dispatchEvent(new CustomEvent('hoodhi-moment-group', {detail: {event: m.event, group: m.group}})); break;
    case 'group.history': setNet({ groupMsgs: { ...state.groupMsgs, [m.gid]: m.list }, groupMembers: { ...state.groupMembers, [m.gid]: m.members } }); break;
    case 'group.plan': setNet({ groupMsgs: { ...state.groupMsgs, [m.gid]: (state.groupMsgs[m.gid] || []).map((x) => (x.id === m.id && x.plan ? { ...x, plan: { ...x.plan, in: m.in } } : x)) } }); break;
    case 'group.msg': {
      const g: GMsg = m.msg; const mine = g.uid === state.me?.id; const open = game().panel === 'phone' && openGroup === m.gid;
      setNet({
        groupMsgs: { ...state.groupMsgs, [m.gid]: [...(state.groupMsgs[m.gid] || []), g].slice(-200) },
        groups: state.groups.map((x) => (x.id === m.gid ? { ...x, last: { name: g.name, text: g.text, t: g.t } } : x)).sort((a, b) => (b.last?.t || 0) - (a.last?.t || 0)),
        groupUnread: mine || open || g.sys ? state.groupUnread : { ...state.groupUnread, [m.gid]: (state.groupUnread[m.gid] || 0) + 1 },
      });
      if (!mine && !g.sys) alertMessage(state.groups.find((x) => x.id === m.gid)?.name || 'Group chat', m.gid);
      if (!mine && !open && !g.sys) sfx('msg');
      if (!mine && !open && !g.sys) toast(`[${state.groups.find((x) => x.id === m.gid)?.name || 'Group chat'}] ${g.name}:${g.text}`);
      break;
    }
    case 'room.data':
      // A visit response can arrive after the player has clocked in.
      if (game().shift || game().ride) { toast('Pause your shift, then try the visit again.'); break; }
      setGame({ mode: 'room', panel: null, near: null, placing: null });
      {
        /* 好友家的布置是对方上传的：家具只留认识的种类、坐标夹在屋里，住处 / 墙 / 地板不认识就用默认的 */
        const num = (v: unknown, lo: number, hi: number) => { const n = +(v as number); return Number.isFinite(n) ? Math.max(lo, Math.min(hi, n)) : 0; };
        const furn = (Array.isArray(m.furn) ? m.furn : []).filter((f: { t?: unknown }) => f && typeof f.t === 'string' && Object.hasOwn(ROOM_ITEMS, f.t)).slice(0, HOME_VISIT_ITEMS)
          .map((f: { t: string; x: unknown; z: unknown; r: unknown }) => ({ t: f.t, x: num(f.x, -20, 20), z: num(f.z, -20, 20), r: (num(f.r, 0, 3) | 0) & 3 }));
        const key = (v: unknown, table: Record<string, unknown>) => (typeof v === 'string' && table[v] ? v : '');
        setNet({ visit: { memory:m.memory||undefined, id: String(m.id || ''), name: String(m.name || '').slice(0, 20), look: +m.look || 0, furn, home: key(m.home, HOMES) || 'village', wall: key(m.wall, WALLS), floor: key(m.floor, FLOORS), ext: num(m.ext, 0, 2) | 0, party: PARTY[m.party] ? m.party : 0, venue: VENUES[m.venue] ? m.venue : 0, own: m.own ? 1 : 0, car: typeof m.car === 'string' ? m.car.slice(0, 12) : '' } });
      }
      // 赶上人家开派对：第一次到场，吃好喝好
      if (m.party && PARTY[m.party]) { const p = PARTY[m.party]; bump('fun', p.fun); bump('social', p.social); bump('hunger', m.party * 12); toast(`🎉 ${m.party >= 4 ? `${m.name} booked a venue` : `${m.name} is throwing a house party`} (${p.name}): ${p.desc}. Fun +${p.fun}, Social +${p.social}`); sfx('ok'); }
      break;
    case 'party': {
      const rest = state.parties.filter((x) => x.id !== m.id && x.until > Date.now());
      setNet({ parties: [...rest, { id: m.id, name: m.name, until: m.until, tier: m.tier }] });
      // 自己开的派对：服务器确认开成了，这时才扣钱
      if (m.mine && PARTY[m.tier]) { const p = PARTY[m.tier]; unreserve(p.cost); pay(-p.cost, `Throw a party: ${p.name}`); bump('fun', 10); toast(`🎉 Party started: ${p.name}  -$${p.cost}. Runs 30 minutes`); }
      if (!m.mine) { toast(`🎉 ${m.name} ${m.tier >= 4 ? `booked ${PARTY[m.tier]?.name || 'court floor'} for a get-together` : 'is throwing a house party'}. On your phone, tap "Join party" in Messages → Contacts`); sfx('msg'); }
      break;
    }
    case 'profile': setNet({ profile: { who: m.who, friend: m.friend, close: m.close, rank: m.rank, posts: m.posts, hasRoom: m.hasRoom, party: m.party, since: m.since, friends: m.friends, love: m.love || null, show: m.show ?? null } }); break;
    case 'party.list': setNet({ parties: [...state.parties.filter((x) => x.id === state.me?.id && x.until > Date.now()), ...m.list] }); break;
    case 'party.guest': bump('social', 14); bump('fun', 10); toast(`🎉 ${m.who.name} came to your party. Social +14`); sfx('ok'); break;
    case 'rank': setNet({ rank: { list: m.list, me: m.me } }); break;
    case 'homes.list': setNet({ directory: m as unknown as HomeDirectory }); break;
    case 'gov': setNet({ gov: { term: m.term | 0, endsAt: +m.endsAt || 0, seats: Array.isArray(m.seats) ? m.seats : [] } }); break;
    case 'game.list': { const games: Record<string, Game> = {}; for (const g of m.list as Game[]) games[g.id] = g; setNet({ games }); break; }
    case 'game.state': {
      const g: Game = m.game; const old = state.games[g.id]; setNet({ games: { ...state.games, [g.id]: g } });
      const mine = g.a.id === state.me?.id ? 1 : 2;
      if (old && !g.winner && g.turn === mine && old.turn !== mine) sfx('door');
      if (g.winner && !old?.winner) { sfx(g.winner === mine ? 'ok' : 'bad'); if (g.winner === mine) bump('fun', 20); }
      break;
    }
    case 'presence': setNet({ friends: state.friends.map((f) => (f.id === m.id ? { ...f, on: m.on, where: m.where } : f)), convos: state.convos.map((c) => (c.with.id === m.id ? { ...c, with: { ...c.with, on: m.on, where: m.where } } : c)) }); break;
    case 'dm': {
      const msg: Msg = m.msg; const other = msg.from === state.me?.id ? msg.to : msg.from;
      const seenBefore = settled.has(msg.id) || (state.chats[other] || []).some((x) => x.id === msg.id); /* 要在把它放进列表之前看 */
      const chats = { ...state.chats, [other]: upsert(state.chats[other] || [], msg) };
      const open = game().panel === 'phone' && openChat === other;
      const existing = state.convos.find(c => c.with.id === other);
      const peer = existing?.with || m.peer || (msg.from === other ? m.from : state.friends.find(f => f.id === other) || state.plotOwners && Object.values(state.plotOwners).find(p => p.id === other));
      let convos = state.convos;
      if (peer && !state.blocked.includes(other)) {
        const last = { kind: msg.kind, text: msg.text || '', from: msg.from, t: msg.t };
        const unread = (existing?.unread || 0) + Number(!seenBefore && msg.from === other && !open);
        const row = { ...existing, with: peer, canAdd: m.canAdd ?? existing?.canAdd, last: existing?.last && existing.last.t > msg.t ? existing.last : last, unread };
        convos = [row, ...convos.filter(c => c.with.id !== other)].sort((a,b) => (b.last?.t || 0) - (a.last?.t || 0));
      }
      setNet({ chats, convos });
      // 自己发的红包 / 礼物：服务器收下并回传了，这时才真的扣钱（被拒绝的话不会回传，也就不扣）
      if (msg.from === state.me?.id && (msg.kind === 'redpacket' || msg.kind === 'gift') && !seenBefore) {
        settle(msg.id);
        /* 同一条消息只扣一次（重复收到不再扣）；金额只认 1–2000 的整数 */
        const amt = msg.kind === 'redpacket' ? Math.max(0, Math.min(2000, Math.floor(+(msg.amount || 0)) || 0)) : GIFTS[msg.item || '']?.price || 0;
        unreserve(amt); pay(-amt, msg.kind === 'redpacket' ? `Money sent to ${state.friends.find((f) => f.id === other)?.name || 'a friend'}` : `Gift: ${msg.text || ''}`);
      }
      if (msg.from === other) { if (!seenBefore) alertMessage(m.from?.name || 'A friend', other); sfx('msg'); if (open) send({ t: 'dm.read', with: other }); else toast(`${m.from?.name || 'A friend'}: ${msg.kind === 'text' || msg.kind === 'sys' ? msg.text : msg.kind === 'redpacket' ? 'sent you money 💸' : msg.kind === 'gift' ? 'sent you a gift 🎁' : msg.kind === 'photo' ? 'sent a photo' : msg.kind === 'voice' ? 'sent a voice message' : msg.text || '👍'}`); }
      break;
    }
    case 'dm.history': {
      /* 补账：红包发出去了、服务器也收了，但回话还没到连接就断了——那一笔当时没扣；或者点了“领”，服务器记了已领，回话没到——那一笔没入账。
         重新拉到聊天记录的时候，把这两种补上。只补“十分钟内发的、还没结过账的”和“我确实点过领的” */
      const meId = state.me?.id, list: Msg[] = Array.isArray(m.list) ? m.list : [];
      for (const x of list) {
        if (!x || typeof x.id !== 'string' || settled.has(x.id) || (x.kind !== 'redpacket' && x.kind !== 'gift')) continue;
        const amt = x.kind === 'redpacket' ? Math.max(0, Math.min(2000, Math.floor(+(x.amount || 0)) || 0)) : GIFTS[x.item || '']?.price || 0;
        if (x.from === meId && Date.now() - x.t < 10 * 60 * 1000 && !(state.chats[m.with] || []).some((y) => y.id === x.id)) { settle(x.id); pay(-amt, x.kind === 'redpacket' ? 'Money sent (late entry)' : 'Gift sent (late entry)'); }
        else if (x.to === meId && x.claimed && claiming.has(x.id)) { settle(x.id); claiming.delete(x.id); if (x.kind === 'redpacket') { pay(amt, 'Money received (late entry)'); toast(`Added the transfer you just accepted: $${amt}`); } }
      }
      setNet({ chats: { ...state.chats, [m.with]: list } }); break;
    }
    case 'dm.update': setNet({ chats: { ...state.chats, [m.with]: (state.chats[m.with] || []).map((x) => (x.id === m.id ? (m.recalled ? { ...x, kind: 'sys' as const, text: m.text, data: undefined, img: undefined } : { ...x, claimed: m.claimed }) : x)) } }); break;
    case 'close': setNet({ friends: state.friends.map((f) => (f.id === m.id ? { ...f, close: m.v } : f)) }); break;
    case 'dm.claimed': {
      /* 只有本机确实有这条“发给我、还没领”的红包 / 礼物才入账，金额用本机那条消息上的，不用这条通知里带的 */
      const mine = (state.chats[m.with] || []).find((x) => x.id === m.id);
      if (!mine || mine.claimed || settled.has(mine.id) || mine.to !== state.me?.id || (mine.kind !== 'redpacket' && mine.kind !== 'gift')) break;
      settle(mine.id); claiming.delete(mine.id);
      m.amount = Math.max(0, Math.min(2000, Math.floor(+(mine.amount || 0)) || 0)); m.gift = mine.kind === 'gift' ? mine.item : '';
      setNet({ chats: { ...state.chats, [m.with]: (state.chats[m.with] || []).map((x) => (x.id === m.id ? { ...x, claimed: true } : x)) } });
      if (m.gift) { const g = GIFTS[m.gift]; if (g) { for (const [k, v] of Object.entries(g.need)) bump(k as Need, v as number); toast(`You received ${g.icon} ${g.name}. It warms your heart`); } }
      else { pay(m.amount, 'Money received'); toast(`💸 Deposited: $${m.amount}`); }
      break;
    }
    case 'feed': setNet({ feed: { ...state.feed, [m.app]: m.list } }); break;
    case 'feed.one': { const p: Post = m.post; setNet({ feed: { ...state.feed, [p.app]: state.feed[p.app].map((x) => (x.id === p.id ? p : x)) } }); break; }
    case 'room.history': setNet({ roomMsgs: { ...state.roomMsgs, [m.room]: m.list }, rooms: m.rooms || state.rooms }); break;
    case 'room': { const r: RoomMsg = m.msg;
      if ((r.uid === state.me?.id || hasLocalThread('channel:'+r.room)) && !state.blocked.includes(r.uid)) rememberLines('channel:'+r.room, state.rooms[r.room] || r.room, [{id:r.id,at:r.t,text:r.text,author:r.name,uid:r.uid,mine:r.uid===state.me?.id}]);
      setNet({ roomMsgs: { ...state.roomMsgs, [r.room]: [...(state.roomMsgs[r.room] || []), r].slice(-80) } }); break; }
    case 'friend.found': setNet({ found: m.list }); break;
    case 'who': setNet({ who: m.list }); break;
    case 'vroom.list': setNet({ vrooms: m.list }); break;
    case 'vroom': setNet({ vroom: { id: m.id, members: m.members } }); hooks.vroom?.(); break;
    case 'say': {
      if (state.blocked.includes(m.id)) break;
      if (typeof m.scene === 'string' && m.text) rememberLines('street:' + m.scene, sceneName(m.scene) + ' · Nearby chat', [{
        id: m.msgId || localLineId(), at: m.at || Date.now(), text: m.text, author: m.name, uid: m.id, mine: m.id === state.me?.id,
      }]);
      { const nowT = Date.now(), keep: typeof state.bubbles = {}; for (const [k, v] of Object.entries(state.bubbles)) if (nowT - v.t < 15000) keep[k] = v; keep[String(m.id)] = { text: String(m.text || '').slice(0, 80), t: nowT }; setNet({ bubbles: keep }); }
      break;
    }
    case 'peers': {
      const seen = new Set<string>();
      for (const p of (Array.isArray(m.list) ? m.list : []) as Peer[]) {
        if (!p || typeof p.id !== 'string' || state.blocked.includes(p.id)) continue;
        /* 位置、朝向必须是正常范围里的数，不然不要这个人（别人的数据不能让我这边算出 NaN 或者卡死） */
        if (![p.x, p.z, p.ry].every((v) => typeof v === 'number' && Number.isFinite(v) && Math.abs(v) < 10000)) continue;
        seen.add(p.id); peers.set(p.id, { ...p, name: String(p.name || '').slice(0, 20), look: +p.look || 0, mv: Math.max(0, Math.min(5, p.mv | 0)), v: p.v ? 1 : 0, ...peerTagsOf(p) });
      }
      for (const id of peers.keys()) if (!seen.has(id)) peers.delete(id);
      const ids = [...peers.keys()].sort().join(','); if (ids !== state.peerIds) setNet({ peerIds: ids });
      hooks.peers?.(); break;
    }
    case 'rtc': hooks.rtc?.(m.from, m.name, m.data); break;
    case 'call': hooks.call?.(m.op, m.from); break;
    case 'ok': toast(m.msg); break; case 'save.ok': case 'save.stale': if (gotSave(m)) toast(STALE_TIP); hooks.saved?.(m.t === 'save.ok'); break; /* 云存档的回话：记下版本号，或者停下来等玩家选；换账号前等这一声的是 acct.ts */
    case 'err':
      /* 维护提示只说一次：维护期间每分钟会重连一次，不能每次都弹 */
      if (m.code === 'maintenance') { if (!maintTold) { maintTold = true; toast(String(m.msg || 'Server maintenance in progress. Come back in a bit')); } break; }
      toast(m.msg); break;
    case 'secret.ok': {
      try { const j = localStorage.getItem(IDKEY); const idn = j ? JSON.parse(j) : null; if (idn?.id && pendingSecret) { localStorage.setItem(IDKEY, JSON.stringify({ id: idn.id, secret: pendingSecret })); toast('Key changed. The old transfer code no longer works'); setNet({ keyAt: Date.now() }); } } catch { toast('The new key wasn\'t saved. Please change it again'); }
      pendingSecret = ''; try { localStorage.removeItem(PENDKEY); } catch { /* 忽略 */ } break;
    }
  }
}

/** 当前打开的聊天对象（打开时新消息直接算已读） */
export let openChat: string | null = null;
export function setOpenChat(id: string | null) {
  openChat = id;
  if (id) { send({ t: 'dm.history', with: id }); send({ t: 'dm.read', with: id }); setNet({ convos: state.convos.map((c) => (c.with.id === id ? { ...c, unread: 0 } : c)) }); }
}
export const unreadTotal = (s: NetState) => s.convos.reduce((a, c) => a + c.unread, 0) + s.requests.length + Object.values(s.groupUnread).reduce((a, n) => a + n, 0);
/** 当前打开的群（打开时新消息不计未读） */
export let openGroup: string | null = null;
export function setOpenGroup(id: string | null) {
  openGroup = id;
  if (id) { send({ t: 'group.history', id }); const u = { ...state.groupUnread }; delete u[id]; setNet({ groupUnread: u }); }
}
/** 离开别人家 */
export function leaveVisit() { setNet({ visit: null }); setGame({ mode: ABROAD.includes(game().district) ? 'street' : 'map' }); /* 人在水牛城时串门回来还站在水牛城街上，不能借串门白白回多伦多 */ }

// ── 位置上报 ──
let lastScene = '', lastVisit = '', lastSent = 0;
/** 现在在哪栋楼里（门牌，见 server/where.mjs）；不在楼里是空的。发出去的每一条位置都带着它，不然断线重连后的第一条会把服务器那边的记录冲掉 */
let curAt = '';
let curEntry: 'auto' | 'venue' | undefined;
/** 街上每帧调用；内部限到每秒约 8 次 */
export function reportState(scene: string, x: number, z: number, ry: number, mv: number) {
  const t = performance.now(); if (scene === lastScene && t - lastSent < 120) return;
  lastScene = scene; lastVisit = ''; lastSent = t; send({ t: 'state', scene, ownHome: scene==='room'&&!state.visit, x, z, ry, mv, voice: state.micOn, ...(curAt ? { at: curAt, entry: curEntry } : {}) });
}
let lastRoomPose: { at: string; x: number; z: number; ry: number; time: number } | null = null;
export function reportRoomPose(at: string, x: number, z: number, ry: number) {
  const now = performance.now();
  if (!curAt || curAt !== at || state.status !== 'on') return;
  if (lastRoomPose?.at === at) {
    if (now - lastRoomPose.time < 250) return;
    if (x === lastRoomPose.x && z === lastRoomPose.z && ry === lastRoomPose.ry) return;
  }
  if (send({ t: 'at.pose', at, x, z, ry })) lastRoomPose = { at, x, z, ry, time: now };
}
/** 不在街上（地图/出租屋）时只报场景 */
export function reportScene(scene: string, privateLot?: number) {
  const visiting = scene === 'room' ? state.visit?.id || '' : '';
  if (scene === lastScene && visiting === lastVisit) return;
  if (send({ t: 'state', scene, ownHome: scene === 'room' && !visiting, ...(visiting ? { visiting } : {}), ...(privateLot === undefined ? {} : { privateLot }),
    x: 0, z: 0, ry: 0, mv: false, voice: false, ...(curAt ? { at: curAt, entry: curEntry } : {}) })) {
    lastScene = scene;
    lastVisit = visiting;
  }
}
/** 进了哪栋楼（at 是门牌）或者出来了（at 是空的）。进楼、或者人不在街上时马上报一次；回到街上不发，街景下一帧会报真实的位置，免得别人看到人闪到街口 */
export function reportAt(scene: string, at: string, privateLot?: number, entry?: 'auto' | 'venue') {
  lastRoomPose = null;
  curAt = AT_RE.test(at) ? at : '';
  curEntry = curAt.startsWith('p.') ? entry : undefined;
  lastScene = '';
  // On exit Game or Street reports the actual destination. Reporting the
  // old parent scene here would add a phantom map visit between two rooms.
  if (curAt || privateLot !== undefined) reportScene(scene, privateLot);
}

// 已经发出去、还在等服务器确认的花销。确认回来才真的扣钱；这期间先“占着”，免得连点几下花超
const reserved: { amt: number; t: number }[] = [];
const held = () => { const now = Date.now(); while (reserved.length && now - reserved[0].t > 8000) reserved.shift(); return reserved.reduce((a, r) => a + r.amt, 0); };
function reserve(amt: number) { reserved.push({ amt, t: Date.now() }); }
function unreserve(amt: number) { const i = reserved.findIndex((r) => r.amt === amt); if (i >= 0) reserved.splice(i, 1); }
/** 现在能花的钱：现金减去还在等确认的 */
const spendable = () => game().money - held();

export function sendRedPacket(to: string, amount: number, text: string) {
  if (!Number.isFinite(amount) || amount < 1 || amount > 2000) return toast('You can send $1 to $2,000 at a time');
  if (spendable() < amount) return toast('Not enough money to send that');
  if (act({ t: 'dm', to, kind: 'redpacket', amount, text })) reserve(amount);
}
/** 订全城大屏：一小时，服务器确认订上了才扣钱 */
export const AD_FEE = 500;
export function bookAd(text: string) {
  const t = text.trim(); if (t.length < 2) return toast('The ad needs at least two characters');
  if (state.status !== 'on') return toast('Not connected to the server, so you can\'t book');
  if (state.ad && state.ad.until > Date.now()) return toast(`The billboard is already booked by ${state.ad.by}`);
  if (spendable() < AD_FEE) return toast(`One day costs $${AD_FEE}. Not enough money`);
  if (act({ t: 'ad.book', text: t })) reserve(AD_FEE);
}
/** 在自己家开派对：自己掏钱，在线好友会收到通知 */
export function startParty(tier: number) {
  const p = PARTY[tier]; if (!p) return;
  if (state.status !== 'on') return toast('Not connected to the server, so you can\'t invite anyone');
  if (state.parties.some((x) => x.id === state.me?.id && x.until > Date.now())) return toast('Your party is still going');
  if (spendable() < p.cost) return toast('Not enough money to host this one');
  if (act({ t: 'party.start', tier })) reserve(p.cost);
}
/** 送礼物：自己掏钱，对方收下后生效 */
export function sendGift(to: string, item: string) {
  const g = GIFTS[item]; if (!g) return;
  if (spendable() < g.price) return toast('Not enough money');
  if (act({ t: 'dm', to, kind: 'gift', item })) { reserve(g.price); toast(`Sent ${g.icon} ${g.name}`); }
}
/** 把本机的名字和形象同步给服务器（建完角色、连上服务器时各调一次） */
export function syncProfile() { const g = game(); if (g.created && state.status === 'on') send({ t: 'profile', name: g.name, look: g.look, origin: g.origin }); }
/** 把进度存到服务器（每 45 秒一次，由 Game 调用） */
export function requestHousePurchase(key: string) {
  if (!state.plotMarket || state.status !== 'on' || saveBlocked() || savingStopped()) {
    toast('Connect and sync your game to purchase this house.'); return;
  }
  send({t:'save.put', data:exportSave(), mins:game().mins, ...saveBase(), buyHouse:key});
}
export function cloudSave() { const g = game(); if (savingStopped()) return; /* 这一页已经不存档了，也不能把它的进度传上云 */ if (g.created && state.status === 'on' && !saveBlocked()) send({ t: 'save.put', data: exportSave(), mins: g.mins, ...saveBase() }); /* 云端有另一份进度、等玩家选的时候不传 */ }
export const sceneKey = (mode: string, district: string) => (mode === 'street' ? `street:${district}` : mode);
export const sceneName = (where: string) => (where.startsWith('street:') ? DISTRICTS[where.slice(7) as DistrictId]?.name || 'Street' : where === 'room' ? 'Rented room' : where ? 'City map' : 'Offline');

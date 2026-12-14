'use client';
// 邮箱账号在这台设备上的那一头（规格 accounts 四·T8；施工总表裁定 3、17）：账号页（手机 → 设置 → 账号）和建角色页「找回角色」卡片共用的一小块状态和几个动作。
// 照 inside.ts、loopNet.ts 的写法自己一个小状态。新消息 acct.* 登记在 net.ts 的 onMsg 上（裁定 3）；老消息里多做的三件事走 net.ts 的 hooks：
// welcome 带的账号情况（acct）、被 4001 请下线（kicked）、云存档的回话 save.ok / save.stale（saved）。net.ts 不反过来引这个文件。
// 状态怎么变（reduceAcct）、能不能换回（prevUsable）、该不该提醒（shouldNudge）都用 acctRules.ts 里有测试的纯函数；版本号的事归 saveSync.ts。这里只管副作用：发消息、读写 localStorage、刷新页面。
// 邮箱地址和验证码只放在这一页的内存里，不写进 localStorage。
import { useSyncExternalStore } from 'react';
import { cloudSave, getNet, hooks, onMsg, redeemTransferCode, send } from './net';
import { addSms, get as game, savingStopped, stopSaving } from './store';
import { config } from './trialMetrics';
import { ACCT0, NUDGE_FROM, cleanCode, cleanEmail, lifeDay, nudgeText, prevOf, prevUsable, reduceAcct, shouldNudge, type AcctState, type Found, type Prev } from './acctRules';
import { clearToken, pushAnyway, saveBlocked, type Stale } from './saveSync';

/**
 * 账号页和找回卡片上的话。规格 3.1 的原话一字不改，只有「游客，没绑」那一句按裁定 17 换成属实的说法：
 * 云端其实每 45 秒存一次，清了浏览器丢的是这台设备上的钥匙，所以不能说「存档只认这台设备」。
 */
export const ACCT_TEXT = {
  mailTitle: 'Email',
  off: 'Email isn\'t set up yet. To switch devices, use the transfer code below for now.',
  guest: 'You\'re playing as a guest. The key to this life lives only on this device, and clearing your browser loses it for good. Link an email and you can get this life back after a new phone or a cleared cache. The email is only used to recover your account: never public, no ads. You can keep playing without one.',
  emailBox: 'Your email', askBtn: 'Send code',
  codeBox: '6-digit code', okBtn: 'OK',
  dev: 'Dev mode: no email was actually sent. The code is in the live server\'s window.',
  done: 'Linked. From now on, this email brings you back to this life on any device.',
  take: 'Switch to email\'s', notNow: 'Not now',
  keep: 'The life on this device won\'t be deleted. You can switch back here within 30 days.',
  prevTitle: 'The life this device had before', prevBtn: 'Switch back',
  useCloud: 'Use cloud', useLocal: 'Use this device',
  cloudSure: 'Use cloud: the life on this device is replaced for good',
  localSure: 'Use this device: the cloud copy is replaced',
  sure: 'OK',
  kicked: 'This device has been logged out (the account\'s key was changed elsewhere). Progress you make here won\'t be uploaded.',
  relogin: 'Log in again',
  reloginSure: 'Clears the progress on this device and goes back to the start, then recover by email or transfer code',
  door: 'Returning player? Recover character', findTitle: 'Recover character', byMail: 'By email', byCode: 'By transfer code',
  findOff: 'Email recovery isn\'t available yet',
  migBox: 'Paste the transfer code from your old device', migBtn: 'Recover',
  badEmail: 'That email doesn\'t look right. Check it again', badCode: 'The code is 6 digits',
  /* 下面几句规格里没有，是今晚补的：没连上、存档对不上、等不到回话的时候，总得说一句真话 */
  offline: 'Can\'t reach the server. Try again later',
  offlineMail: 'Can\'t reach the server. Email works once you\'re connected.',
  other: 'Use another email',
  pickFirst: 'The cloud and this device don\'t match. Pick which one to keep above, then switch.',
  notUp: 'This device\'s progress hasn\'t uploaded yet, so no switch for now. Try again in a bit',
  noReply: 'The server didn\'t answer. Try again in a bit',
  failSwap: 'Switch failed. Refresh the page and try again',
  migBad: 'Wrong transfer code',
  going: 'Returning to that life…',
  close: 'Close',
} as const;

/* 带数字、带名字的几句。验证码几分钟有效、重发等几秒都按服务器回的数，不在这里写死 */
const who = (name: string) => name || 'Newcomer';
const there = (f: Found) => `${who(f.name)} · ${f.day > 0 ? `Day ${f.day} in Toronto` : 'No character yet'}`;
/** 「验证码发到 q***@qq.com 了，10 分钟内有效。没收到先看看垃圾箱。」ttl 是秒 */
export const sentText = (to: string, ttl: number) => `Code sent to ${to}, good for ${Math.max(1, Math.round(ttl / 60))} min. Nothing yet? Check your spam folder.`;
/** 「重发（58 秒）」，到 0 就是「重发」 */
export const resendText = (left: number) => (left > 0 ? `Resend (${left}s)` : 'Resend');
/** 「已绑定 q***@qq.com」 */
export const boundTitle = (mask: string) => `Linked to ${mask}`;
/** 已绑定那一行的小字：devices 是 welcome 里服务器数的设备数 */
export const boundText = (devices: number) => `This life follows your email. Devices logged in now: ${Math.max(1, devices)}. To log out all the others, use "Get a new key" below.`;
/** 邮箱里是另一个角色时那一行：那边是谁、第几天（0 是还没建角色），这台设备上是谁、第几天 */
export const foundText = (f: Found, name: string, day: number) => `This ${f.provider === 'clerk' ? 'account' : 'email'} already has a life: ${there(f)}. This device has: ${who(name)} · Day ${day}. The two won't be merged.`;
/** 找回卡片上找到了以后那一句（这台设备上还没有角色，不再多问，直接换过去） */
export const foundGoing = (f: Found | null) => (f ? `Found it: ${there(f)}. ${ACCT_TEXT.going}` : ACCT_TEXT.going);
/** 「换过账号以后」那一行的小字：（阿明 · 第 3 天） */
export const prevText = (p: Prev) => ` (${who(p.name)} · Day ${Math.max(1, p.day)})`;
/** 云端有另一份进度时那一句。云端版本号是 0 说明云端被清空了（多半是别的设备点了「重新开始」），这时不能说「第 1 天」 */
export const staleText = (s: Stale, day: number) => `${s.at > 0 ? `The cloud has a different save: Day ${s.day} (saved from another device)` : 'The cloud has no save right now (another device may have tapped "Start over")'}. This device is on Day ${day}. The two won't be merged, so this device won't upload for now.`;

/** 账号页的状态：acctRules 的 AcctState，加上这一页自己要记的四样 */
export type AcctNow = AcctState & {
  verifiedAttempt: string;
  /** 正在验的邮箱（整理过的，只在内存里） */ email: string;
  /** 这一轮是绑定（账号页）还是找回（建角色页） */ why: 'bind' | 'find';
  /** 发出去了、还在等服务器回话：按钮先别让连点 */ busy: boolean;
  /** 换账号前存下的那个身份（szlife3d_prev）；能不能换回用 prevUsable 看 */ prev: Prev | null;
};

/* localStorage 的键：前两个是 net.ts、store.ts 现成的（那边没导出，照抄名字），后两个是这份规格新加的 */
const IDKEY = 'szlife3d_id', SAVEKEY = 'szlife3d_v1', PREVKEY = 'szlife3d_prev', NUDGEKEY = 'szlife3d_acctnudge';
/** 服务器多久不回话就把「等回话」放开（发信那一步服务器自己最多等 8 秒） */
const BUSY_MS = 15000;
/** 换账号之前先传一次云存档，最多等多久 */
const UPLOAD_MS = 10000;
/** 多久看一次该不该发提醒短信 */
const NUDGE_EVERY = 30000;

/* 无痕模式、存储满了、Node 里跑测试：读写不了都不报错 */
const ls = {
  get: (k: string): string | null => { try { return localStorage.getItem(k); } catch { return null; } },
  set: (k: string, v: string): boolean => { try { localStorage.setItem(k, v); return true; } catch { return false; } },
  del: (k: string) => { try { localStorage.removeItem(k); } catch { /* 删不掉就算了 */ } },
};

const ST0: AcctNow = { ...ACCT0, verifiedAttempt: '', email: '', why: 'bind', busy: false, prev: null };
let st: AcctNow = { ...ST0, prev: prevOf(ls.get(PREVKEY)) };
const subs = new Set<() => void>();
const put = (p: Partial<AcctNow>) => { st = { ...st, ...p }; subs.forEach((f) => f()); };
/** 不在组件里的时候读一下 */
export const getAcct = (): AcctNow => st;
/** 组件里用（照 inside.ts 的写法） */
export const useAcct = <T,>(sel: (s: AcctNow) => T): T => useSyncExternalStore((f) => { subs.add(f); return () => { subs.delete(f); }; }, () => sel(st), () => sel(ST0));

let busyT: ReturnType<typeof setTimeout> | null = null;
/** 收到一条消息（服务器的，或者自己拼的 kicked、acct.back、acct.err）：状态怎么变全交给 reduceAcct；有回话了就不再「等回话」 */
function got(m: unknown) {
  const n = reduceAcct(st, m, Date.now());
  if (n === st) return;
  if (busyT) { clearTimeout(busyT); busyT = null; }
  put({ ...n, busy: false });
}
/** 在本机就能看出来的错（地址不像、没连上、进度没传上去）：照服务器出错的样子放进状态，界面只有一种显示法 */
const fail = (msg: string, why = 'local') => got({ t: 'acct.err', why, msg });

/* 发出去以后等回话。服务器一直不回（断线、老版本的服务器）就放开按钮，说一声 */
function waitReply() {
  put({ busy: true, err: null });
  if (busyT) clearTimeout(busyT);
  busyT = setTimeout(() => { busyT = null; if (st.busy && !waiter) fail(ACCT_TEXT.noReply); }, BUSY_MS);
}

/** 这台设备现在的身份（net.ts 存的那把钥匙）；还没连上过、没有号的是 null */
function identity(): { id: string; secret: string } | null {
  try {
    const o = JSON.parse(ls.get(IDKEY) || 'null') as { id?: unknown; secret?: unknown } | null;
    return o && typeof o.id === 'string' && o.id && typeof o.secret === 'string' ? { id: o.id, secret: o.secret } : null;
  } catch { return null; }
}
/** 一把新钥匙：照 net.ts 生成钥匙的写法，128 位随机数写成 32 个十六进制字符 */
function newKey(): string { const a = new Uint8Array(16); crypto.getRandomValues(a); return [...a].map((b) => b.toString(16).padStart(2, '0')).join(''); }
/** 把要离开的那个身份记成「原来那段人生」（只留一个）；内容不齐的不记 */
function keepPrev(p: Prev) { const ok = prevOf(p); if (!ok) return; ls.set(PREVKEY, JSON.stringify(ok)); put({ prev: ok }); }
function dropPrev() { ls.del(PREVKEY); put({ prev: null }); }
/** 换成另一个身份：忘掉这一个的云存档版本号（它是上一个账号的），然后走现成的迁移码那条路（停存档、换钥匙、清本机存档、刷新） */
function switchTo(id: string, secret: string) {
  clearToken();
  if (!redeemTransferCode(btoa(JSON.stringify({ id, secret })))) fail(ACCT_TEXT.failSwap);
}

/* ── 换账号之前先把这台设备上的进度传上云 ──
   这台设备上的存档换号时会被清掉，「30 天内可以换回来」靠的就是云端那一份。所以先传一次，等服务器回了 save.ok 才往下走；
   回的是 save.stale（云端已经是别的设备的进度）或者一直不回，就不换，免得这台设备上最近这一段丢了。 */
let waiter: ((ok: boolean) => void) | null = null, waitT: ReturnType<typeof setTimeout> | null = null;
function settle(ok: boolean) {
  const w = waiter; waiter = null;
  if (waitT) { clearTimeout(waitT); waitT = null; }
  if (w) { put({ busy: false }); w(ok); }
}
function uploadThen(next: () => void) {
  if (saveBlocked()) return fail(ACCT_TEXT.pickFirst);
  if (getNet().status !== 'on' || st.kicked) return fail(ACCT_TEXT.offline);
  if (savingStopped()) return fail(ACCT_TEXT.notUp);
  put({ busy: true, err: null });
  waiter = (ok) => { if (ok) next(); else fail(saveBlocked() ? ACCT_TEXT.pickFirst : ACCT_TEXT.notUp); };
  waitT = setTimeout(() => settle(false), UPLOAD_MS);
  cloudSave();
}

// ── 动作 ──
/** 要验证码。why 是这一轮之后验码时用的：账号页是 bind，找回卡片是 find。地址先在本机整理、看像不像（服务器还会再查一遍） */
export const authError = (msg: string) => fail(msg, 'clerk');
export function linkClerk(token: string, attempt?: string) {
  if (st.busy) return;
  if (!send({ t: 'acct.clerk', token, attempt })) return fail(ACCT_TEXT.offline);
  waitReply();
}
export async function signOutPlayer(signOut: (after: () => void) => Promise<void>) {
  if (game().created) {
    const uploaded = await new Promise<boolean>(resolve => {
      if (st.busy || saveBlocked() || savingStopped() || st.kicked || getNet().status !== 'on') { resolve(false); return; }
      put({ busy: true, err: null });
      waiter = resolve;
      waitT = setTimeout(() => settle(false), UPLOAD_MS);
      cloudSave();
    });
    if (!uploaded) { fail(ACCT_TEXT.notUp); return; }
  }
  try { await signOut(() => { dropPrev(); ls.del('szlife3d_newkey'); backAsGuest(); }); }
  catch { authError('Could not sign out. Try again.'); }
}
export function askCode(email: string, why: 'bind' | 'find' = st.why) {
  if (st.busy) return;
  const e = cleanEmail(email);
  if (!e) return fail(ACCT_TEXT.badEmail, 'format');
  if (!send({ t: 'acct.code', email: e })) return fail(ACCT_TEXT.offline);
  put({ email: e, why }); waitReply();
}
/** 验码。邮箱是空的就绑上（bind）或者告诉没有（find）；是别的角色的，回来的是 acct.found */
export function submitCode(email: string, code: string, why: 'bind' | 'find') {
  if (st.busy) return;
  const e = cleanEmail(email), c = cleanCode(code);
  if (!e) return fail(ACCT_TEXT.badEmail, 'format');
  if (!c) return fail(ACCT_TEXT.badCode, 'format');
  if (!send({ t: 'acct.verify', email: e, code: c, why })) return fail(ACCT_TEXT.offline);
  put({ email: e, why }); waitReply();
}
/** 「先不换」「换个邮箱」：回到开头，邮箱地址也忘掉 */
export function backToStart() { got({ t: 'acct.back' }); put({ email: '' }); }
let pendingKey = '';
/**
 * 换成邮箱里的那个角色：生成这台设备的新钥匙，拿票去换（acct.enter）；收到 acct.in 以后存下 { 号, 新钥匙 }，清本机存档、刷新，走现成的「本机没角色就从云端拉」。
 * 本机有角色：先传一次云存档、等服务器收下，换过去的时候把现在这个身份记成「原来那段人生」。
 */
export function enterFound() {
  const f = st.found; if (!f || st.busy) return;
  const go = () => {
    const key = newKey();
    if (!send({ t: 'acct.enter', ticket: f.ticket, secret: key })) return fail(ACCT_TEXT.offline);
    pendingKey = key; waitReply();
  };
  if (!game().created) return go();
  uploadThen(go);
}
/* acct.in 到了：钥匙是这一页刚生成、刚交出去的那把才认 */
function landIn() {
  const key = pendingKey, id = st.inId; pendingKey = '';
  if (st.step !== 'in' || !id || !key) return;
  const g = game(), cur = identity();
  if (g.created && cur && cur.id !== id) keepPrev({ id: cur.id, secret: cur.secret, name: g.name, day: lifeDay(g.mins), t: Date.now() });
  switchTo(id, key);
}
/** 换回这台设备原来的那段人生（30 天内）。两边对调：现在这个身份变成新的「原来那段人生」，所以换过去还能再换回来 */
export function backToPrev() {
  const p = st.prev; if (!p || st.busy || !prevUsable(p, Date.now())) return;
  const go = () => {
    const g = game(), cur = identity();
    /* 被退出了的这把钥匙已经登不上了，记下来也换不回去 */
    if (g.created && !st.kicked && cur && cur.id !== p.id) keepPrev({ id: cur.id, secret: cur.secret, name: g.name, day: lifeDay(g.mins), t: Date.now() }); else dropPrev();
    switchTo(p.id, p.secret);
  };
  if (st.kicked || !game().created) return go();
  uploadThen(go);
}
/** 被退出以后「重新登录」（确认过）：停存档，丢掉这台设备的钥匙和存档，刷新以后是个新游客，再用邮箱或迁移码找回。连带的几样和迁移码换号那一处一样清掉 */
export function backAsGuest() {
  stopSaving(); clearToken();
  for (const k of [IDKEY, SAVEKEY, 'szlife3d_nosave', 'szlife3d_ai']) ls.del(k);
  location.reload();
}
/** 「用云端的」（确认过）：停掉这一页的存档，删本机存档，刷新；之后走「本机没角色就从云端拉」 */
export function takeCloud() { stopSaving(); ls.del(SAVEKEY); location.reload(); }
/** 「用这台的」（确认过）：带 force 再传一次，盖掉云端那份 */
export function keepLocal() {
  if (getNet().status !== 'on') return fail(ACCT_TEXT.offline);
  pushAnyway(); cloudSave();
}

// ── 提醒短信、切到后台时传云存档 ──
const nudgedHere = new Set<string>();
/** 该提醒就发那条只发一次的短信（发件人「系统消息」），回 true 表示刚发了。试玩实验里不发；没连上、被退出了不发。一个账号在一台设备上只发一次：记的是账号的号 */
export function checkNudge(): boolean {
  if (config().enabled || st.kicked) return false;
  const n = getNet(), me = n.me; if (n.status !== 'on' || !me) return false;
  const g = game(), day = lifeDay(g.mins);
  const nudged = nudgedHere.has(me.id) || ls.get(NUDGEKEY) === me.id;
  if (!shouldNudge({ created: g.created, day, mail: st.mail, mask: st.mask, nudged })) return false;
  nudgedHere.add(me.id); ls.set(NUDGEKEY, me.id); /* 存不进去也只在这一页记着，不会每 30 秒发一条 */
  addSms(NUDGE_FROM, nudgeText(day));
  return true;
}
let started = false;
/** 只启动一次（AccountDoor 和账号页都会调）：页面切到后台时马上传一次云存档（规格 3.6，把「最多差 45 秒」缩短）；每 30 秒看一次该不该提醒 */
export function startAcct() {
  if (started || typeof document === 'undefined') return; started = true;
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') cloudSave(); });
  setInterval(checkNudge, NUDGE_EVERY);
}

// ── 接到 net.ts 上 ──
/* hooks 上账号这一块要的三个口子（总装时加进 net.ts 里 hooks 的类型，见交接单）。这里按「多了这三个可选项」来认：没接上之前这个文件也照样过类型检查，接上以后这一句等于原样 */
type AcctHooks = { acct?: (m: unknown) => void; kicked?: () => void; saved?: (ok: boolean) => void };
const hk = hooks as typeof hooks & AcctHooks;
hk.acct = got;
hk.kicked = () => got({ t: 'kicked' });
hk.saved = (ok) => settle(ok);
onMsg.set('acct.clerk.ok', m => { got(m); put({ verifiedAttempt: typeof m.attempt === 'string' ? m.attempt : '' }); });
onMsg.set('acct.sent', got);
onMsg.set('acct.ok', got);
onMsg.set('acct.err', got);
/* 建角色页来的（这台设备上还没有角色）：没有东西会丢，找到了就直接换过去，不再多问一步 */
onMsg.set('acct.found', (m) => { got(m); if (st.step === 'found' && !game().created) enterFound(); });
onMsg.set('acct.in', (m) => { got(m); landIn(); });

/* 开发时挂一个口子：不用起服务器，也能假装服务器回了话，看账号页的每一行（正式构建不暴露） */
if (typeof window !== 'undefined' && process.env.NODE_ENV !== 'production') (window as unknown as { __acct?: unknown }).__acct = { state: getAcct, got, nudge: checkNudge };

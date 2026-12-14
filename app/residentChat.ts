// 和街上的居民聊天：打开的是哪一位、各自聊过什么。只存在玩家自己的设备上（localStorage），不上传。
// 聊天走 /api/resident（服务器上的大模型）。服务器没配密钥、限流、断网时，居民照样回一句写好的话，不会让人对着一个没反应的窗口。
// 不是每个人、每一句都回（replyOdds.ts）：没回的时候窗口里有一行小字说明（“TA 朝你笑了笑，没接话”），那一句不去调模型。
import { useSyncExternalStore } from 'react';
import { chatStorageKey } from './localConversations';
import { reviewDraft, type DraftVerdict } from './reviewDraft';
import { checkText, blockedChat } from '../server/moderation.mjs';
import { cityHour, people } from './residents';
import { cityDayNumber } from './realClock';
import { replyChance, silentNote, willReply } from './replyOdds';
import { gapMs, ignoreMs, paceOf, readMs, splitReply, typeMs } from './replyPace';
import { HONEST_REAL, admitsGame, isRealQuestion } from './realQ';
import { scriptedReply, type TalkCtx } from './residentTalk';

/** 一条记录：你说的、TA 说的，或者一行小字（note：TA 这一句没回） */
export type Turn = { role: 'user' | 'assistant' | 'note'; content: string; at?: number; unread?: boolean; intro?: boolean; retryable?: boolean; offline?: boolean };
type State = { /** 打开的时候直接进聊天，不先看资料卡 */ chatFirst?: boolean; fromInbox?: boolean; open: number | null; /** 他刚才头顶上的那句话（点着这句话过来的） */ opener: string; logs: Record<string, Turn[]>; busy: boolean; /** TA 正在打字（窗口里显示三个小点） */ typing: boolean; /** 上一次回话是不是写好的台词（不是模型回的） */ canned: boolean };
const KEY = 'szlife3d_residents', MODEL_TURNS = 12;
/** 发给服务器的那一条消息最多多少字（和接口那边的上限一致） */
export const MAX_SAY = 200;

function load(): Record<string, Turn[]> {
  try {
    const base = chatStorageKey('resident/'), out: Record<string, Turn[]> = Object.create(null);
    const parse = (id: string, list: unknown) => {
      if (!/^r[0-9]{1,4}$/.test(id) || !Array.isArray(list)) return;
      const turns = list.filter((t): t is Turn => !!t && !t.intro && ['user','assistant','note'].includes(t.role) && typeof t.content === 'string' && t.content.length <= 400 && !blockedChat(t.content));
      if (turns.length) out[id] = turns;
    };
    for (const key of Object.keys(localStorage).filter(k => k.startsWith(base))) parse(key.slice(base.length), JSON.parse(localStorage.getItem(key) || 'null'));
    for (const old of [chatStorageKey('residents'),KEY]) {
      const raw = localStorage.getItem(old);
      if (!raw) continue;
      for (const [id,list] of Object.entries(JSON.parse(raw) || {})) {
        if (out[id]) continue;
        parse(id,list);
        if (out[id]) localStorage.setItem(base+id,JSON.stringify(out[id]));
      }
      localStorage.removeItem(old);
    }
    return out;
  } catch { return {}; }
}
let state: State = { open: null, opener: '', logs: Object.create(null), busy: false, typing: false, canned: false, chatFirst: false }, loadedFor = '';
const subs = new Set<() => void>();
const pendingReplies = new Map<number, { typing: boolean }>();
const set = (p: Partial<State>) => { state = { ...state, ...p }; subs.forEach((f) => f()); };
const save = (id: string) => {
  try {
    const key = chatStorageKey('resident/'+id);
    if (state.logs[id]?.length) localStorage.setItem(key,JSON.stringify(state.logs[id]));
    else localStorage.removeItem(key);
  } catch { /* Private browsing and full storage can limit persistence. */ }
};
const ensure = () => {
  if (typeof localStorage === 'undefined') return false;
  const scope = chatStorageKey('resident/');
  if (scope === loadedFor) return false;
  if (loadedFor && !loadedFor.endsWith(':guest:resident/')) {
    pendingReplies.clear();
    state = {...state, open:null, fromInbox:false, busy:false, typing:false, opener:''};
  }
  loadedFor = scope;
  state = {...state, logs:load()};
  return true;
};

export function useResidentChat<T>(pick: (s: State) => T): T {
  return useSyncExternalStore((f) => { subs.add(f); return () => { subs.delete(f); }; }, () => pick(state), () => pick(state));
}
export function useResidentUnread(): number {
  return useResidentChat((s) => Object.values(s.logs).reduce((total, turns) => total + turns.filter((turn) => turn.unread).length, 0));
}
export const getResidentChat = () => state;
/** 把存在本机的聊天记录读进来（“我的资料”的人际那一页要看聊过谁；平时是点开一位居民的时候才读） */
export function loadResidentChat() { if (ensure()) subs.forEach(f => f()); }
/** 打开和第 i 位居民的聊天；opener 是他头顶上正说着的那句话（有的话） */
function markResidentRead(i: number) {
  const id = 'r' + i, turns = state.logs[id];
  if (turns?.some((turn) => turn.unread)) {
    set({ logs: { ...state.logs, [id]: turns.map((turn) => turn.unread ? { ...turn, unread: false } : turn) } }); save(id);
  }
}
export function openResident(i: number, opener = '') { ensure(); if (!people()[i]) return; set({ fromInbox: false, busy: pendingReplies.has(i), typing: pendingReplies.get(i)?.typing ?? false, open: i, opener: opener.slice(0, 60), canned: false, chatFirst: false }); }
/** 直接打开和这个人的聊天（不先看资料卡）：地图上点别人家的小楼，卡上的“和 TA 聊天”用它 */
export function chatWithResident(i: number, fromInbox = false, opener = '') { ensure(); if (!people()[i]) return; markResidentRead(i); set({ fromInbox, busy: pendingReplies.has(i), typing: pendingReplies.get(i)?.typing ?? false, open: i, opener: opener.slice(0, 120), canned: false, chatFirst: true }); }
export function closeResident() { set({ open: null, fromInbox: false, opener: '', busy: false, typing: false }); }
export function clearResident(i: number) { const id = 'r' + i; pendingReplies.delete(i); const logs = { ...state.logs }; delete logs['r' + i]; set({ logs, ...(state.open === i ? { open: null, fromInbox: false, busy: false, typing: false } : {}) }); save(id); }
/** 这位居民以前聊过没有 */
export const metBefore = (i: number) => { ensure(); return !!state.logs['r' + i]?.length; };

/** 接口不可用的时候，居民回的一句写好的话：先是他自己的口头话，然后轮着说这条街上的话 */
export function cannedReply(i: number, n: number, lines: readonly string[]): string {
  const r = people()[i]; if (!r) return '';
  const pool = [r.say, ...lines.filter((l) => l !== r.say).slice(0, 12)];
  return pool[n % pool.length] || r.say;
}
/** silent = 这一句 TA 没回 */
export type SendResult = 'ok' | 'canned' | 'silent' | 'unavailable' | 'blocked' | 'too_long' | 'review_unavailable' | 'busy' | 'empty';
/** 发给模型的那一段记录：小字不发；连着两句都是你说的（前一句 TA 没回），只留后一句；
 *  TA 连着发的两三条（一段话拆开发的）并回一条——有的模型要求你一句我一句轮着来；并起来最多 200 个字（接口每条的上限） */
export function forModel(list: readonly Turn[]): { role: 'user' | 'assistant'; content: string }[] {
  const out: { role: 'user' | 'assistant'; content: string }[] = [];
  for (const t of list) {
    if (t.intro || t.role === 'note' || !t.content.trim()) continue; const last = out[out.length - 1];
    if (last && last.role === 'user' && t.role === 'user') out[out.length - 1] = { role: 'user', content: t.content };
    else if (last && last.role === 'assistant' && t.role === 'assistant') {
      const joiner = /[\p{Script=Han}]$/u.test(last.content) ? '。' : ' ';
      last.content = [...(last.content + joiner + t.content)].slice(0, 200).join('');
    }
    else out.push({ role: t.role, content: t.content });
  }
  return out;
}
/** 和这个人聊成了几句：你说一句、TA 回了（不管回的是一条还是拆成了几条）算一句。熟悉度按它算 */
export function repliesFrom(list: readonly Turn[]): number { let n = 0, open = false; for (const t of list) { if (t.role === 'user') open = true; else if (t.role === 'assistant' && t.content.trim() && open) { n++; open = false; } } return n; }
export interface SayOpts { review?: (text: string) => Promise<DraftVerdict>; retry?: boolean; /** 和 TA 有多熟（0–5 格），越熟越爱回 */ known?: number; /** 测试用：直接说这一句回不回 */ decide?: (i: number, n: number) => boolean; /** 测试用：没回的时候等多久再出那行小字 */ pause?: (ms: number) => Promise<void>; /** 现在是什么时候（毫秒，默认此刻） */ now?: number; /** What the written replies may use when no model answers: where the player is, the weather, first day (residentTalk.ts) */ talk?: Omit<TalkCtx, 'ms' | 'lines' | 'n'> }
/**
 * 跟打开的这位居民说一句。ctx：一行玩家的资料（名字、在哪）；lines：这条街的路人台词（接口不可用时拿来回话）。
 * post 可以换掉（测试用）；默认是真的去请求 /api/resident。opts：熟悉度、测试用的开关（见 SayOpts）。
 */
export async function sayToResident(text: string, ctx: string, lines: readonly string[], post: (body: unknown) => Promise<Response> = (body) => fetch('/api/resident', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) }), opts: SayOpts = {}): Promise<SendResult> {
  ensure(); const i = state.open, q = text.trim(); if (i === null || !q) return 'empty';
  if (pendingReplies.has(i)) return 'busy'; if ([...q].length > MAX_SAY) return 'too_long';
  if (!checkText(q, {max: MAX_SAY}).ok) return 'blocked';
  const id = 'r' + i, previous = state.logs[id] || [], direct = !!state.fromInbox;
  const retrying = opts.retry && previous.at(-1)?.retryable && previous.at(-2)?.role === 'user' && previous.at(-2)?.content === q;
  if (opts.retry && !retrying) return 'empty';
  const before = retrying ? previous.slice(0, -2) : previous;
  const hist: Turn[] = [...before, retrying ? previous[previous.length - 2] : { role: 'user', content: q, at: Date.now() }];
  const request = { typing: false };
  pendingReplies.set(i, request);
  const current = () => pendingReplies.get(i) === request;
  const indicateTyping = () => {
    if (!current()) return;
    request.typing = true;
    if (state.open === i) set({ typing: true });
  };
  const commit = (turns: Turn[], done: boolean, canned = false) => {
    if (!current()) return;
    request.typing = false;
    if (done) pendingReplies.delete(i);
    set({ logs: { ...state.logs, [id]: turns }, ...(state.open === i ? { busy: !done, typing: false, canned } : {}) }); save(id);
  };
  const wait = opts.pause || ((ms: number) => new Promise<void>((res) => setTimeout(res, ms)));
  const who = people()[i], n = before.filter((t) => t.role === 'user').length, now = opts.now ?? Date.now(), hour = cityHour(now), key = cityDayNumber(now) + ':' + n;
  const pace = paceOf(who), pkey = id + '|' + key, realQ = isRealQuestion(q); /* 认真问是不是真人：这一句一定回、一定照实说（见 realQ.ts） */
  /* 你的话先显示出来；TA 那边暂时什么都没有（还没看到） */
  set({busy:true, typing:false});
  if (typeof window !== 'undefined' || opts.review) {
    const verdict = await (opts.review || reviewDraft)(q);
    if (!current()) return 'empty';
    if (verdict !== 'allow') { commit(before,true); return verdict === 'block' ? 'blocked' : 'review_unavailable'; }
  }
  commit(hist,false);
  /* 先看 TA 这一句回不回：不回就不去调模型，过一会儿出一行小字 */
  if (!direct && !realQ && !(opts.decide ? opts.decide(i, n) : willReply(who, opts.known ?? 0, hour, key))) {
    await wait(ignoreMs(pace, pkey));
    commit([...hist, { role: 'note' as const, content: silentNote(who, hour, key), at: Date.now() }], true); return 'silent';
  }
  /* 回过神来、开始打字：从你发出去那一刻算，等够“看到”的时间，再亮起三个小点 */
  let typingAt = 0;
  const typing = wait(readMs(q, pace, pkey)).then(() => {
    typingAt = performance.now();
    indicateTyping();
  });
  let reply = '', canned = false, unconfigured = false;
  try {
    const r = await post({ rid: id, messages: forModel(hist.slice(-MODEL_TURNS * 2)).slice(-MODEL_TURNS), ctx, opener: before.some(turn => !turn.intro) ? '' : state.opener });
    if (!r.ok || !r.body) {
      const e = await r.json().catch(() => ({ error: '' })) as { error?: string };
      if (e.error === 'blocked') { commit(before, true); return 'blocked'; }
      if (e.error === 'review_unavailable') { commit(before, true); return 'review_unavailable'; }
      if (e.error === 'too_long') { commit(before, true); return 'too_long'; }
      unconfigured = e.error === 'no_key';
      canned = true; /* 没配密钥、限流、今天聊满了、上游出错：照样回一句写好的 */
    } else {
      /* 模型那边一边出字，这边一边“回过神、打字”；字不直接往窗口里冒，等整段收齐再按人的节奏一条条发 */
      const [answer] = await Promise.all([r.text(), typing]);
      reply = answer.trim();
      /* 整段只有一句括号里的系统提示（密钥不对、限流、网络）：不当成他说的话，换成写好的台词 */
      if (!reply || /^\s*（[^）]*）\s*$/.test(reply) || /\((?:The network hiccupped|Too many people are chatting right now|The AI key on the server is wrong)[^)]*\)\s*$/i.test(reply)) canned = true;
    }
  } catch { canned = true; }
  /* No model: a written reply that answers what was asked (residentTalk.ts): their job, where they are from, the weather, a place nearby worth going to */
  const honestAnswer = /[\u3400-\u9fff]/u.test(q) ? '我是游戏里的街坊，由 AI 扮演。' : HONEST_REAL;
  if (canned && direct && !unconfigured) {
    commit([...hist, { role: 'note', content: 'Reply unavailable. Your message is saved.', at: Date.now(), retryable: true }], true);
    return 'unavailable';
  }
  if (canned) { reply = realQ ? honestAnswer : scriptedReply(who, q, { ...opts.talk, ms: now, lines, n }) || cannedReply(i, Math.floor(before.length / 2), lines); await typing; }
  else if (realQ && !admitsGame(reply)) reply = honestAnswer; /* 模型含糊过去、或者说自己是真人：换成照实的那句 */
  const parts = splitReply(reply); if (!parts.length) parts.push(reply || who.say);
  for (let k = 0; k < parts.length; k++) {
    if (!current()) return 'empty';
    // The first bubble can be composed while the model is answering. Later bubbles
    // start their own typing interval. Both keep their timing when the phone closes.
    const elapsed = k === 0 ? performance.now() - typingAt : 0;
    await wait(Math.max(0, typeMs(parts[k], pace, pkey + ':' + k) - elapsed));
    if (!current()) return 'empty';
    const shown = [...(state.logs[id] || hist), { role: 'assistant' as const, content: parts[k], ...(canned ? { offline: true } : {}), at: Date.now(), unread: state.open !== i || !state.chatFirst }]; const last = k === parts.length - 1;
    commit(shown, last, last && canned);
    if (!last) { await wait(gapMs(pace, pkey + ':' + k)); indicateTyping(); }
  }
  return canned ? 'canned' : 'ok';
}

/* 开发时挂一个口子，自动化检查用它直接打开某一位、看他有多爱回话（正式构建不暴露） */
if (typeof window !== 'undefined' && process.env.NODE_ENV !== 'production') (window as unknown as { __resident?: unknown }).__resident = { open: openResident, close: closeResident, state: getResidentChat, chance: (i: number, known = 0) => (people()[i] ? replyChance(people()[i], known, cityHour(Date.now())) : -1) };

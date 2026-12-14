import { blockedChat } from '../server/moderation.mjs';
import { useSyncExternalStore } from 'react';

export interface LocalLine { id: string; text: string; at: number; mine?: boolean; author?: string; uid?: string }
export interface LocalThread { key: string; title: string; lines: LocalLine[] }
const prefix = 'hoodhi:messages:';
const empty: Record<string, LocalThread> = {};
let threads = empty, loadedFor = '';
const listeners = new Set<() => void>();

// Account switches reload the page. A character who starts offline keeps their device history on first connecting.
function owner() {
  try { return JSON.parse(localStorage.getItem('szlife3d_id') || '{}').id || 'guest'; }
  catch { return 'guest'; }
}
let boundTo = '';
export function chatStorageKey(name: string) {
  const id = owner();
  if (id !== boundTo && id !== 'guest') {
    const guest = prefix + 'guest:';
    for (const key of Object.keys(localStorage).filter(k => k.startsWith(guest))) {
      const next = prefix + id + ':' + key.slice(guest.length), value = localStorage.getItem(key);
      if (value !== null && localStorage.getItem(next) === null) localStorage.setItem(next,value);
      localStorage.removeItem(key);
    }
  }
  boundTo = id;
  return prefix + id + ':' + name;
}
export function localLineId() { return globalThis.crypto?.randomUUID?.() || Date.now().toString(36) + Math.random().toString(36).slice(2); }
function ensure() {
  if (typeof localStorage === 'undefined') return;
  const id = owner();
  if (loadedFor === id) return;
  loadedFor = id;
  const next: Record<string,LocalThread> = {};
  try {
    const start = chatStorageKey('thread/');
    for (const key of Object.keys(localStorage).filter(k => k.startsWith(start))) {
      const row = JSON.parse(localStorage.getItem(key) || 'null');
      if (row && row.key === key.slice(start.length) && Array.isArray(row.lines)) next[row.key] = {...row,lines:row.lines.filter((l: LocalLine) => l?.text && !blockedChat(l.text))};
    }
  } catch { /* Device storage may be unavailable. */ }
  threads = next;
}
export function rememberLines(key: string, title: string, incoming: LocalLine[]) {
  if (typeof localStorage === 'undefined') return;
  ensure();
  const existing = threads[key]?.lines || [], ids = new Set(existing.map(l => l.id));
  const added = incoming.filter(l => l.text && !blockedChat(l.text) && !ids.has(l.id));
  if (!added.length) return;
  const lines = [...existing, ...added].sort((a,b) => a.at - b.at);
  threads = {...threads, [key]: {key,title: threads[key]?.title || title,lines}};
  try { localStorage.setItem(chatStorageKey('thread/'+key),JSON.stringify(threads[key])); } catch { /* The current session is still available. */ }
  listeners.forEach(f => f());
}
export function hasLocalThread(key: string) { ensure(); return Object.hasOwn(threads,key); }
const subscribe = (fn: () => void) => { listeners.add(fn); return () => { listeners.delete(fn); }; };
export function useLocalConversations() {
  return useSyncExternalStore(subscribe, () => { ensure(); return threads; }, () => empty);
}
export function rememberInPerson(name: string, text: string) {
  rememberLines('mail:'+name,name,[{id:localLineId(),text,at:Date.now()}]);
}
export function rememberMail(sms: readonly { id: number; t: number; at?: number; from: string; text: string; me?: boolean }[]) {
  const bySender = new Map<string,LocalLine[]>();
  for (const m of sms) {
    const row = bySender.get(m.from) || [];
    row.push({id: 'sms:' + m.id + ':' + m.t, at: m.at || 0, text:m.text, mine:m.me});
    bySender.set(m.from,row);
  }
  for (const [name,lines] of bySender) rememberLines('mail:'+name,name,lines);
}

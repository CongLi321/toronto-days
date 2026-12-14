'use client';
import { useSyncExternalStore } from 'react';
import { achTitle } from './achTitles';
import { get, set, type State } from './store';
import { tallyWear } from './tally';

export interface AchUi { queue: string[]; card: string | null; wall: boolean; cat: string }
const NONE: AchUi = { queue: [], card: null, wall: false, cat: '' };
let ui: AchUi = NONE; const subs = new Set<() => void>();
const put = (p: Partial<AchUi>) => { ui = { ...ui, ...p }; subs.forEach((f) => f()); };
const yuan = (n: number) => '$' + Math.round(n).toLocaleString('en-US');

export function pushCards(ids: string[]): void {
  const add = [...new Set(ids)].filter(id => id !== ui.card && !ui.queue.includes(id) && get().ach.includes(id));
  if (add.length) put({ queue: [...ui.queue, ...add] });
}
export function revealNext(): void {
  if (ui.card || ui.wall || !ui.queue.length) return;
  const [id, ...queue] = ui.queue;
  put({ queue, card: get().ach.includes(id) ? id : null });
}
export function openCard(id: string): void {
  if (get().ach.includes(id) && ui.card !== id) put({ card: id, queue: ui.queue.filter(next => next !== id) });
}
export function closeCard(): void { if (ui.card !== null) put({ card: null }); }
/** 打开卡册；给了类别就停在那一类，不给就停在上次看的那一类 */
export function openWall(cat?: string): void {
  const c = typeof cat === 'string' && cat.length <= 12 ? cat : ui.cat;
  if (!ui.wall || c !== ui.cat) put({ wall: true, cat: c });
}
export function closeWall(): void { if (ui.wall) put({ wall: false }); }
/** 整张卡和卡册都收起来（排着队的横幅不动） */
export function closeAch(): void { if (ui.card !== null || ui.wall) put({ card: null, wall: false }); }
/** 全部清空：成就卡那一层从屏幕上拿掉的时候（重新开始）调，不让上一段人生的横幅留到下一段 */
export function resetAch(): void { if (ui !== NONE) { ui = NONE; subs.forEach((f) => f()); } }

/** 戴上这张卡给的称号；戴着的就是它，再点一次 = 摘下。返回的是“现在戴着的是不是这一张”。
 *  卡要在 s.ach 里、这张卡要真有称号才戴得上；不然返回假，存档一个字不动。 */
export function wearTitle(id: string): boolean {
  const s = get();
  if (typeof id !== 'string' || !s.ach.includes(id) || !achTitle(id)) return false;
  const next = tallyWear(s.tally, s.tally.wear === id ? '' : id);
  if (next !== s.tally) set({ tally: next });
  return get().tally.wear === id;
}

export const achNow = (): AchUi => ui;
export function useAch<T>(sel: (s: AchUi) => T): T { return useSyncExternalStore((f) => { subs.add(f); return () => { subs.delete(f); }; }, () => sel(ui), () => sel(ui)); }

// ── 下面是不碰界面的几个小算术和几句原话 ──

export function popHeld(s: Pick<State, 'shift' | 'mini' | 'ride' | 'endShow' | 'seenIntro'>, riding: boolean, covered: boolean): boolean {
  return !!s.shift || !!s.mini || !!s.ride || !!s.endShow || !s.seenIntro || riding || covered;
}

/** 一张卡给了什么：奖金（老卡才有）、称号（没有是空）、摆设的叫法（“一盆发财树”，没有是空） */
export interface AchPrize { reward: number; title: string; gift: string }

/** 整张卡上“奖励”那一行。钱后面写（已到账），摆设后面写放在哪；什么都没给的卡返回空（那一行不画） */
export function prizeLine(v: AchPrize): string {
  const got: string[] = [];
  if (v.reward > 0) got.push(`${yuan(v.reward)} (received)`);
  if (v.title) got.push(`Title "${v.title}"`);
  if (v.gift) got.push(`${v.gift} (in your furniture inventory; set it up back at your place)`);
  if (!got.length) return '';
  return 'Reward: ' + got.join(' + ');
}

/** 戴上称号以后卡下面那一句。pub：称号是不是已经跟着“家当”给别人看了（achCards.ts 的 TITLE_PUBLIC）——没接上之前不说别人看得到 */
export const wornLine = (title: string, pub: boolean): string =>
  pub ? `Now wearing it. Your profile, and your page when others visit, shows "${title}".` : `Now wearing it. Your profile shows "${title}".`;

/** 整张卡最下面那一行：离得最近的下一张卡和它的进度。没有下一张了（都拿到了）写一句话。只有是 / 否的卡（要 1）不写进度 */
export function nextLine(n: { icon: string; name: string; now: number; need: number } | null): string {
  if (!n) return 'You have every card in this category.';
  const num = (x: number) => Math.max(0, Math.floor(x)).toLocaleString('en-US');
  return `Next: ${n.icon} ${n.name}${n.need > 1 ? ` · ${num(Math.min(n.now, n.need))}/${num(n.need)}` : ''} ›`;
}
/** 没有可以提的下一张、这一类又还没拿齐的时候，最下面那一行写这个。
 *  剩下的只会是“下一张”从来不提的那几张（签到、熬天数、加好友、找对象、领证）：不催，也不能说“都拿到了”，只留一个去卡册的口子 */
export const WALL_LINK = 'Open the card book ›';

/* 开发时挂一个口子，自动化检查用它直接出横幅、开卡、开卡册（正式构建不暴露） */
if (typeof window !== 'undefined' && process.env.NODE_ENV !== 'production') (window as unknown as { __ach?: unknown }).__ach = { pop: pushCards, card: openCard, wall: openWall, close: closeAch, state: achNow };

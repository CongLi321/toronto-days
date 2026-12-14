'use client';
import { recordPlay } from './activityPlay';
// 点了屋里的一件家具以后真的去做：检查做不做得了 → 扣钱 → 过时间 → 改需求 → 涨技能 → 屏幕上方出一句话 → 自己的小人走过去做 6 秒。
// 这是这个专题里唯一碰 store.ts 的文件：roomUse.ts 只管“哪件家具能做什么”的表和点位，roomUi.ts 只管不存档的小状态，界面（RoomUseBar.tsx）只调这里。
// 三种事：普通的（表里自己的数字）、带 act 的（就是 ACTS 里现成的那件事，交给 store.ts 的 doAct）、带 run 的（钓鱼、登机牌、安检、登机，
// 各在自己的文件里用 onRun 登记；名字还没人登记的，点了什么都不做、也不报错）。
// 这里永远不改 panel：在场所的屋里，谁把 panel 改掉或清掉，人就被弹出屋（见 InsideBar.tsx）。
import { ACTS, PLACE_DEFS, type Need } from './data';
import { insideNow } from './inside';
import { worldMins } from './realClock';
import { canDo, lineOf, type Spot, type Thing } from './roomUse';
import { isDoing, pickSpot, roomUiNow, startDoing, tryOnColor, tryColorOf } from './roomUi';
import { SPOT_LIST, SPOT_OF_PLACE, spotOpen, type Spot as Landmark } from './spots';
import { actCost, advance, bump, doAct, gainSkill, get, moodOf, pay, set, toast } from './store';

/** 交给别的文件处理的事（表里写着 run 的那几行）：拿到的是点了的那个点 */
export type RunFn = (spot: Spot) => boolean | void; /* 返回 false = 没办成（那边自己在屏幕上方说了为什么），小人不走过去；true 或者不返回都算办成了 */
const RUNS = new Map<string, RunFn>();
/**
 * 登记一件 run：钓鱼的界面登记 'fish' / 'fishinfo'，机场登记 'pass' / 'security' / 'board'……同一个名字后登记的算数。
 * 返回一个函数，调了就撤掉这次登记（换了别人登记的就不动）。
 */
export function onRun(name: string, fn: RunFn): () => void {
  RUNS.set(name, fn);
  return () => { if (RUNS.get(name) === fn) RUNS.delete(name); };
}
/** 这个名字有没有人登记 */
export const hasRun = (name: string): boolean => RUNS.has(name);

let HOURS: Record<string, Landmark> | null = null;
/**
 * 管这个场所开门时间的地标：地标的主场所；还有“这栋楼里还有”里做的就是这个地标那件事的厅（城市博物馆第二展厅看展、音乐厅听音乐会），它们跟着同一栋楼开门关门，
 * 不然半夜主厅写着「没开门」，走进隔壁展厅照样能看展。招聘栏、口岸过境、商场里的影院和超市做的是平常的事，照旧不看地标的钟点。第一次用的时候才排（data.ts 要先排好）。
 */
export function hoursOf(place: string): Landmark | undefined {
  if (!HOURS) HOURS = Object.assign(Object.create(null) as Record<string, Landmark>, Object.fromEntries(SPOT_LIST.flatMap((s) => (s.more || []).filter((p) => (PLACE_DEFS[p]?.acts || []).some((a) => s.acts.includes(a))).map((p) => [p, s] as const))), SPOT_OF_PLACE);
  return HOURS[place];
}
/** 这个场所现在关着门没有（地标有营业时间的才会关；判断和场所那张卡上的「没开门」是同一句） */
export function shutNow(place: string | undefined, mins: number = get().mins): boolean {
  const s = place ? hoursOf(place) : undefined;
  return !!s && !spotOpen(s, worldMins(mins));
}
/** 这件事要花多少钱：带 act 的按 actCost（算上街坊的折扣），别的按表里写的 */
export const costOf = (t: Thing): number => (t.act ? actCost(t.act) : t.cost);
/**
 * 现在做不做得了，做不了的话按钮上写什么：「钱不够」「太累了，先歇一歇」「没开门」。做得了是空字。
 * 带 act 的事用 ACTS 里那件事的钱和精力；带 run 的事只看表里写的钱和精力（真的能不能办，交给登记它的文件自己说）。
 */
export function whyNot(t: Thing, s: { money: number; energy: number; mins: number } = get(), place: string | undefined = insideNow()?.place): string {
  if (t.act) { const a = ACTS[t.act]; if (a && shutNow(place, s.mins)) return 'Closed'; return canDo(t, s, { cost: costOf(t), needEnergy: a?.needEnergy ?? 0 }); }
  return canDo(t, s);
}

/* 每件事说的话轮着来：记着这件事做到第几次了（只在这一次打开游戏里记） */
const said = new Map<string, number>();
const nextLine = (t: Thing): string => { const k = said.get(t.label) ?? 0; said.set(t.label, k + 1); return lineOf(t, k); };

/**
 * 做第 spot.i 个点上的那件事。做成了返回 true。
 * 不做的情形（都不报错）：正在做着别的（6 秒没到）；在上班、在摆摊、在跑单；钱不够、太累、没开门；run 的名字没人登记；ACTS 里没有这件事；run 那边说没办成（返回 false）。
 */
export function doThing(spot: Spot, now: number = Date.now()): boolean {
  const t = spot.thing, s0 = get();
  if (isDoing(now) || s0.shift || s0.mini || s0.ride) return false;
  if (whyNot(t, s0)) return false;
  if (t.run) {
    const fn = RUNS.get(t.run); if (!fn) return false;
    if (fn(spot) === false) return false; /* 那边没办成（没牌过安检、钱不够登机……）：它自己在屏幕上方说了为什么；小人不走过去，按钮不灰 6 秒 */
    if (!isDoing(now)) startDoing(spot.i, now); /* 办成了小人才走过去。那边自己让小人一直待着的（钓鱼：roomUi.ts 的 holdThing）不再盖成 6 秒；那边把人带去了别的屋（过了安检进登机口），这里记的是旧屋的事，新屋的点一挂上就清掉 */
    return true;
  }
  if (t.act) {
    if (!ACTS[t.act]) return false;
    const before = get().mins; doAct(t.act); /* 钱、时间、需求、那句话都是 doAct 自己的，和卡上点那一行完全一样 */
    if (get().mins === before && ACTS[t.act].mins > 0) return false; /* doAct 自己拦下了（爱心盒饭一天一份这类）：小人不动 */
    startDoing(spot.i, now); return true;
  }
  pay(-t.cost, t.label); advance(t.mins);
  for (const [k, v] of Object.entries(t.need || {}) as [Need, number][]) if (v) bump(k, v);
  if (t.skill) gainSkill(t.skill[0], t.skill[1]);
  set({ mood: moodOf(get()) });
  if (t.tryOn) tryOnColor(tryColorOf(get().look, said.get(t.label) ?? 0), now);
  switch (t.n) {
    case 'treadmill': recordPlay('sport:treadmill'); break;
    case 'volleyball net': recordPlay('sport:volleyball'); break;
    case 'ping pong table': recordPlay('sport:tabletennis'); break;
    case 'computer station': if (t.label === 'Play a round') recordPlay('game:arcade'); break;
  }
  toast(nextLine(t)); startDoing(spot.i, now);
  return true;
}
/** 做 roomUi 里第 i 个点上的事（开发时的钩子、以后同屋的玩家用） */
export function doSpot(i: number, now: number = Date.now()): boolean { const s = roomUiNow().spots[i]; return s ? doThing(s, now) : false; }

/* 开发时在浏览器控制台里可用 __roomUse（正式构建不暴露）：now() 看这间屋的点和状态，pick(i) 选中，do(i) 做，runs() 看哪些 run 有人登记了；无头工具点家具用它 */
if (typeof window !== 'undefined' && process.env.NODE_ENV !== 'production') (window as unknown as Record<string, unknown>).__roomUse = { now: roomUiNow, pick: pickSpot, do: doSpot, runs: () => [...RUNS.keys()] };

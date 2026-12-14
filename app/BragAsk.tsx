'use client';
// 报喜的那一条（2026-11-27，spec-loop 4.6）。买下一套房、提了车、买了小楼、还清房贷、入了户、夜校本科毕业——认出喜事以后，
// 在底栏上方问一句「📣 告诉大家？」，下面是那一句话和几个按钮。玩家自己点了才发；什么都不点，露出来 20 秒后自己收起。
// 发出去就是一条带「喜报」话题的普通动态（现成的 feed.post）：不另起一套系统，不给钱，不给亲密度；碰上今天的任务是「发一条动态」照样算数。
// 没连上服务器就不出这一条：没有人可以告诉。认喜事的算术和原话在 brag.ts，「眼下这件喜事」存在 bragUi.ts；整个游戏只在这里盯一次存档。
// 样式写在组件里：这一条只有这一处用，不为它多开一张样式表。
import { useEffect, useLayoutEffect, useState, type CSSProperties } from 'react';
import { BRAG_ASK, BRAG_BTN, BRAG_SENT, BRAG_SHOW_MS, bragPost, type Brag } from './brag';
import { bragNow, clearBrag, useBrag, useBragWatch } from './bragUi';
import { useInside } from './inside';
import { act, useNet } from './net';
import { set, toast, useGame } from './store';

export type AskId = 'moments' | 'red' | 'party' | 'no';
/** 那一条上的按钮，按这个顺序排。「请朋友来坐坐」只在买房那一种出现：乔迁酒就是现成的开派对 */
export function askBtns(b: Brag): { id: AskId; label: string }[] {
  const out: { id: AskId; label: string }[] = [{ id: 'moments', label: BRAG_BTN.moments }, { id: 'red', label: BRAG_BTN.red }];
  if (b.kind === 'home') out.push({ id: 'party', label: BRAG_BTN.party });
  out.push({ id: 'no', label: BRAG_BTN.no });
  return out;
}

/** 有东西挡在前面：手机、开派对的面板、设置、工作、在家开的家具店这类居中的面板，点开的家具、别人的名片。这时不出这一条，20 秒也不算，等挡着的东西关了再问——
 *  买房、还清房贷都是在手机里办的，手机一关，这一条正好出来。只有一种卡不算挡着：人在某个场所的屋里、开着的正是这个场所的卡（InsideBar.tsx 说的 docked），
 *  那张卡靠在屏幕右边，底栏上方是空的——提车、移民、夜校都是这样在店里办的。place 是现在所在那间屋的场所编号，不在场所里是空的 */
export const askCovered = (panel: string | null, place: string): boolean => !!panel && panel !== place;
/** 这一条现在出不出：有喜事、连着服务器、建好了角色、前面没有东西挡着 */
export const askShown = (p: { brag: Brag | null; on: boolean; created: boolean; panel: string | null; place: string }): boolean => !!p.brag && p.on && p.created && !askCovered(p.panel, p.place);

/** 点了按钮以后要用的几样，从外面给，测试里能换成假的：发一条消息（没连上返回 false）、提示一句、收起这件喜事、打开开派对的面板 */
export interface AskIo { act: (m: Record<string, unknown>) => boolean; toast: (t: string) => void; clear: () => void; party: () => void }
/**
 * 点了哪个按钮。发：发出去了就提示「发出去了。」并收起；没发出去（act 自己会提示「没连上」）这一条留着，可以再点。
 * 请朋友来坐坐：只打开开派对的面板，这一条留着——面板挡着它就先藏起来，面板关了再出来，还能接着发喜报。不用：收起。
 */
export function askDo(b: Brag, id: AskId, io: AskIo): void {
  if (id === 'no') { io.clear(); return; }
  if (id === 'party') { io.party(); return; }
  if (io.act(bragPost(b, id))) { io.toast(BRAG_SENT); io.clear(); }
}
const IO: AskIo = { act, toast, clear: clearBrag, party: () => set({ panel: 'party' }) };

/**
 * 放在哪。平常在底栏上方正中（底栏的圆按钮顶到离底 70 像素，留一点缝）；进了屋，左下角有「🖐」那一列（roomx.css 的 .rx-root，离底 84 像素起、圆按钮 44 像素高），
 * 再往上让一截；场所的卡靠在右边时，放在卡左边那一块的正中，最宽和 .rx-root 让卡的算法一样。底下都加上手机底部横条的安全区，和底栏一个规矩。
 */
export function askSpot(p: { inside: boolean; docked: boolean }): CSSProperties {
  const bottom = `calc(${p.inside ? 140 : 84}px + env(safe-area-inset-bottom, 0px))`;
  return p.docked
    ? { bottom, left: 'calc((100vw - min(400px, 40vw) - 12px) / 2)', maxWidth: 'calc(100vw - min(400px, 40vw) - 40px)' }
    : { bottom, left: '50%', maxWidth: 'min(92vw, 520px)' };
}

/* 颜色照左上角「下一步」那一条和提示条：深紫底、米白字、黄按钮；请朋友那一个用开派对的橙色，「不用」只描一圈边，不抢眼 */
const BAR: CSSProperties = { position: 'fixed', transform: 'translateX(-50%)', zIndex: 10, boxSizing: 'border-box', width: 'max-content', display: 'flex', flexDirection: 'column', gap: 6, padding: '10px 14px 12px', borderRadius: 16, background: 'rgba(43,37,64,.96)', color: '#fff7e6', boxShadow: '0 10px 28px rgba(20,16,40,.35)', textAlign: 'left' };
const ASK: CSSProperties = { fontSize: 14, fontWeight: 800, color: '#ffd23f' };
const LINE: CSSProperties = { fontSize: 14, fontWeight: 700, lineHeight: 1.5 };
const ROW: CSSProperties = { display: 'flex', flexWrap: 'wrap', gap: 6, marginTop: 2 };
const BTN: CSSProperties = { border: 0, borderRadius: 12, padding: '7px 12px', background: '#ffd23f', color: '#2b2540', fontFamily: 'inherit', fontSize: 13, fontWeight: 800, cursor: 'pointer' };
const PARTY: CSSProperties = { ...BTN, background: '#ff7043', color: '#fff' };
const NO: CSSProperties = { ...BTN, background: 'transparent', color: 'rgba(255,247,230,.85)', fontWeight: 600, boxShadow: 'inset 0 0 0 1px rgba(255,247,230,.35)' };

/** 那一条本身：只管画。出不出、什么时候收起由下面的 BragAsk 管；单独拿出来，是为了在 Node 里也画得出来，核上面的原话 */
export function AskBar({ b, spot, go }: { b: Brag; spot: CSSProperties; go: (id: AskId) => void }) {
  return (
    <div role="status" aria-label={BRAG_ASK} style={{ ...BAR, ...spot }}>
      <b style={ASK}>{BRAG_ASK}</b>
      <span style={LINE}>{b.line}</span>
      <div style={ROW}>{askBtns(b).map((x) => <button key={x.id} style={x.id === 'no' ? NO : x.id === 'party' ? PARTY : BTN} onClick={() => go(x.id)}>{x.label}</button>)}</div>
    </div>
  );
}

export default function BragAsk() {
  useBragWatch();
  const b = useBrag(), on = useNet((s) => s.status === 'on'), created = useGame((s) => s.created), panel = useGame((s) => s.panel), mode = useGame((s) => s.mode);
  const place = useInside((s) => s.at?.place || ''), inside = useInside((s) => !!s.at);
  const covered = askCovered(panel, place);
  /* 20 秒从露出来那一刻算：被手机、面板挡着时停下，挡着的东西关了重新算。没连上时这一条不出，喜事照样 20 秒后收起（分享面板那时也读不到了） */
  useEffect(() => { if (!b || covered) return; const h = setTimeout(() => { if (bragNow() === b) clearBrag(); }, BRAG_SHOW_MS); return () => clearTimeout(h); }, [b, covered]);
  const shown = !!b && askShown({ brag: b, on, created, panel, place });
  /* 露出来的时候在 body 上挂一个记号：矮的横屏上进了屋，这一条和左上角「下一步」那一条（top 150）挤在同一块，loop.css 让那一条先让开 */
  useEffect(() => { document.body.classList.toggle('has-ask', shown); return () => { document.body.classList.remove('has-ask'); }; }, [shown]);
  /* 家里摆家具的面板（globals.css 的 .palette）：宽屏横在底栏上方正中，矮的横屏是右边一整条，高矮跟着家具单子变。露出来那一刻量一下它，下面躲开它 */
  const [pal, setPal] = useState<DOMRect | null>(null);
  useLayoutEffect(() => { setPal(shown && mode === 'room' ? document.querySelector('.palette')?.getBoundingClientRect() ?? null : null); }, [shown, mode]);
  if (!b || !shown) return null;
  /* 街上、地标底栏上方还有喊话那一条（globals.css 的 .talk，离底 66–76 像素起，四十来像素高）：除了大地图，都和屋里一样往上让到 140，不压住能点的东西。
     家里的面板在右边就放到它左边那一块的正中，在正中就放到它上面 */
  const dodge: CSSProperties | null = !pal ? null : pal.left > innerWidth / 2 ? { left: pal.left / 2, maxWidth: pal.left - 24 } : { bottom: innerHeight - pal.top + 8 };
  return <AskBar b={b} spot={{ ...askSpot({ inside: inside || mode !== 'map', docked: !!place && panel === place }), ...dodge }} go={(id) => askDo(b, id, IO)} />;
}

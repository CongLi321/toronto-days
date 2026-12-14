'use client';
// 建角色第一步，「随机一个」上面多出来的那一块（2026-11-27）：发型、眼睛、眼镜、帽子。
// 一排四个小标签，点哪个就在下面显示哪一行选项，所以平常只多占两行，手机上面板不会被撑长一大截（发型有七样，窄屏上那一行会折成两行）。
// 眼睛是色块，另外三样是文字小按钮（不矮于 36 像素，手指点得中）。四样都不要钱，也没有哪一样只给某种出身。
// 选项的名字和个数都从 lookCode.ts 的四张表来；四样写进同一个形象整数里，别人看到你的路子一行不用改。
// 没有自己的样式表：两行都用面板里现成的 .sw / .sw.sex，只在行内调一下按钮的边距，不动 globals.css。
import { useEffect, useRef, useState } from 'react';
import { EYE_COLORS, EYE_NAMES, FACE_WEAR, HAIR_STYLES, HEAD_WEAR, randomLook, type Look } from './lookCode';
import { get, set } from './store';

/** 新加的四样在形象里的名字 */
export type ExtraKey = 'cut' | 'eye' | 'face' | 'hat';
const TABS: { k: ExtraKey; name: string; list: string[] }[] = [
  { k: 'cut', name: 'Hair', list: HAIR_STYLES }, { k: 'eye', name: 'Eyes', list: EYE_NAMES }, { k: 'face', name: 'Glasses', list: FACE_WEAR }, { k: 'hat', name: 'Hat', list: HEAD_WEAR },
];
/** 存档里默认的形象：灰头发的男人。没碰过色块的新玩家不该是这个样子 */
const DEFAULT_LOOK = 4321;
/* 文字小按钮：不矮于 36 像素；左右的边距比「性别」那一行收一点，七个发型才不至于折成三行 */
const BTN = { minHeight: 36, padding: '6px 10px' };
/* 标签做成圆角的小药丸，和下面那一行选项分得开 */
const TAB = { ...BTN, borderRadius: 999 };
/* 选项那一行滚进来时，底下留出「下一步」那一条（贴底、约 70 像素高）的位置，不被它盖住 */
const ROW = { scrollMarginBottom: 84 };

/** l 是拆开的形象（新四项没有就按 0）；pick(哪一样, 第几个) 由建角色那一页把它拼回形象整数 */
export default function LookExtras({ l, pick }: { l: Look; pick: (k: ExtraKey, i: number) => void }) {
  const [tab, setTab] = useState<ExtraKey>('cut');
  /* 第一次打开建角色那一页，形象还是默认的那个：先随机一个干净的长相（发色只在黑、深棕、棕里取，新的四样都不戴） */
  useEffect(() => { const s = get(); if (!s.created && s.look === DEFAULT_LOOK) set({ look: randomLook(Math.random, true) }); }, []);
  /* 换了标签就把下面那一行选项滚进面板里：手机横着拿时面板矮，点了「帽子」选项落在折线下面，看着像没反应（2026-11-27 在 844×390 上看到的）。刚打开时不滚 */
  const row = useRef<HTMLDivElement>(null), shown = useRef(tab);
  useEffect(() => { if (shown.current !== tab) row.current?.scrollIntoView({ block: 'nearest' }); shown.current = tab; }, [tab]);
  const cur = TABS.find((t) => t.k === tab) || TABS[0], val = l[cur.k] ?? 0;
  /* 帽子就戴在丸子头、蓬蓬头那个位置，这两种发型的小件戴帽子时不画：说一声，免得以为没选上 */
  const covered = (l.hat ?? 0) > 0 && (HAIR_STYLES[l.cut ?? 0] === 'Bun' || HAIR_STYLES[l.cut ?? 0] === 'Fluffy');
  return (
    <>
      <div className="sw sex" role="tablist" aria-label="More looks">
        <span>More</span>
        <div>{TABS.map((t) => <button type="button" role="tab" key={t.k} aria-selected={t.k === tab} className={t.k === tab ? 'on' : ''} style={TAB} onClick={() => setTab(t.k)}>{t.name}{(l[t.k] ?? 0) > 0 ? ' •' : ''}</button>)}</div>
      </div>
      {cur.k === 'eye' ? (
        <div className="sw" ref={row} style={ROW}><span>{cur.name}</span><div>{EYE_COLORS.map((c, i) => <button type="button" key={c} title={EYE_NAMES[i]} aria-label={`Eyes ${EYE_NAMES[i]}`} aria-pressed={i === val} className={i === val ? 'on' : ''} style={{ background: c }} onClick={() => pick('eye', i)} />)}</div></div>
      ) : (
        <div className="sw sex" ref={row} style={ROW}><span>{cur.name}</span><div>{cur.list.map((t, i) => <button type="button" key={t} aria-pressed={i === val} className={i === val ? 'on' : ''} style={BTN} onClick={() => pick(cur.k, i)}>{t}</button>)}</div></div>
      )}
      {covered && <small style={{ display: 'block', margin: '-2px 0 6px 48px', fontSize: 11.5, color: '#9a98ad' }}>With a hat on, {HAIR_STYLES[l.cut ?? 0]} hair is hidden under it.</small>}
    </>
  );
}

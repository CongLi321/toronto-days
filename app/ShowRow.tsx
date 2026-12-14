'use client';
// 「家当」给人看的三处小界面（2026-11-27）：主页上四个数下面那一行和小字、设置里「谁能看我的家当」那一行、身家榜每行后面的短记号。
// 字全是 showOff.ts 拼的，这里只管摆；「谁能看」现在是几、怎么改，在 loopNet.ts。
// 规矩：家当只有真人玩家有。对方没报过、不给看、服务器还是不认识家当的老版本，这一行就不显示，不拿空的凑数。
import type { CSSProperties } from 'react';
import { CARS, HOMES } from './data';
import { setHide, useLoop } from './loopNet';
import { Row } from './phone/ui';
import { HIDE_TITLE, SHOW_NOTE, asHide, hideName, hideNote, nextHide, readShow, showIcons, showLine } from './showOff';
import { ACHIEVEMENTS } from './store';

/* 样式写在这里：这个文件没有自己的样式表，这一行又只在手机里的白底列表上出现，颜色照 phone.css 里那张「四个数」的卡 */
const CARD: CSSProperties = { margin: '10px 0 4px', padding: '10px 12px', borderRadius: 14, background: '#fff', color: '#2b2540', fontSize: 13, fontWeight: 700, lineHeight: 1.7 };
/* 一段是一个整体：换行只换在两段之间，不会把「名下 2 套」拆成两行；太长的车名在一行里截掉 */
const SEG: CSSProperties = { display: 'inline-block', whiteSpace: 'pre', maxWidth: '100%', overflow: 'hidden', textOverflow: 'ellipsis', verticalAlign: 'top' };

/** 把那一行按间隔号切成几段，间隔号留在前一段的尾巴上：几段接起来和原话一个字不差。
 *  whole 是不许从中间切开的名字：带品牌的车名自己就带着间隔号（「某牌 · 电动 SUV」），先把名字里的那个换成占位的字，切完再换回来 */
export function showSegs(line: string, whole: string[] = []): string[] {
  const HOLD = '·\u0000'; let t = line;
  for (const w of whole) if (w.includes('· ')) t = t.split(w).join(w.split('· ').join(HOLD));
  return t.split('· ').map((seg, i, all) => (i < all.length - 1 ? seg + '· ' : seg)).filter(Boolean).map((seg) => seg.split(HOLD).join('· '));
}

/** 看自己主页时多说一句：这一行现在谁看得到。藏起来的时候，上面的天数、工作、身家也一起藏（服务器是一起挡的），所以一并说 */
export const whoSees = (hide: unknown): string => {
  const h = asHide(hide), who = h === 2 ? 'Only you can see this' : h === 1 ? 'Only friends can see this' : '';
  return `Your setting is "${hideName(h)}": ${who ? `This line, and the days, job and net worth above it: ${who}` : 'anyone who opens your profile can see this line'}. You can change it in Settings on your phone.`;
};

/** 主页上「家当」那一行，下面一行小字写明这是各人本机上报的数。show 是服务器给的原样（没报过、不给看是 null：整块不显示）；mine = 看的是自己的主页 */
export default function ShowRow({ show, mine = false }: { show: unknown; mine?: boolean }) {
  const hide = useLoop((s) => s.hide), ready = useLoop((s) => s.ready);
  const s = readShow(show); if (!s) return null;
  return (
    <>
      <div style={CARD}>{showSegs(showLine(s, ACHIEVEMENTS.length), [HOMES[s.home]?.name, CARS[s.car]?.name].filter(Boolean)).map((seg, i) => <span key={i} style={SEG}>{seg}</span>)}</div>
      <small className="tip">{SHOW_NOTE}{mine && ready ? whoSees(hide) : ''}</small>
    </>
  );
}

/** 设置里「谁能看我的家当」那一行：按钮上写的是现在的选择，点一下换到下一个。服务器回过话才显示（没连上过、或者服务器是老版本，点了也改不了，不摆一个没用的按钮） */
export function HideRow() {
  const hide = useLoop((s) => s.hide), ready = useLoop((s) => s.ready);
  if (!ready) return null;
  return <Row title={HIDE_TITLE} sub={hideNote(hide)} btn={hideName(hide)} onClick={() => setHide(nextHide(hide))} />;
}

/** 身家榜每一行名字后面接的那一小段：' · 🏠2 🚗'（下面「来深第 N 天 · 工作」那一行窄、超出就截掉，接在那里会被截没）。没房没车、没报过家当都是空的 */
export const rankTail = (show: unknown): string => { const s = readShow(show), ic = s ? showIcons(s) : ''; return ic ? ` · ${ic}` : ''; };

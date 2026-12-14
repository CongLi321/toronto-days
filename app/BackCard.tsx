'use client';
// 回来卡（2026-11-27，spec-loop 4.7）：你不在的时候，真人做了什么——谁来你家串过门、谁给你的喜报道了喜、好友报了什么喜。
// 服务器送来 back 才出现（loopNet.ts 收，三张单子都空的不收），只写真的发生过的那几行，最后一行是眼下「下一步」该攒的。
// 什么都没发生就不出卡：原来那句「小人回屋睡了 N 个小时」照旧。不加签到、不加连击、离线不扣东西、不编人：卡上的每个名字都是真人。
// 同时往短信里记一条（发件人「枫信」），卡关了以后还查得到。还没建角色、开场白还没看完、结局卡开着的时候先不出，等那些过去了再出：
// 新设备上 back 比云端存档先到，存档拉回来以后卡才出来，短信也才记得进这份存档。
// 样子借开场白那张卡（.scrim.intro / .introcard）：进了店也不会被挪到右上角；和开场白一样，点哪里都算「知道了」。
import { useEffect } from 'react';
import { rungBold, type Rung } from './bigGoal';
import { clearBack, useLoop } from './loopNet';
import { useRung } from './rungUi';
import { backLines, backSms, type Back } from './showOff';
import { addSms, useGame } from './store';

export const BACK_TITLE = 'While you were away';
export const BACK_GO = 'Back to the hustle';
/** 那条短信的发件人 */
export const BACK_FROM = 'MapleChat';

/** 现在出不出：有一张没看过的回来卡，角色建好了，开场白看完了，结局卡没开着 */
export function backShown(b: Back | null, g: { created: boolean; seenIntro: boolean; endShow: boolean }): b is Back {
  return !!b && g.created && g.seenIntro && !g.endShow;
}
/** 卡上的那几行：谁来过、谁道喜、好友的喜报（showOff.ts 的 backLines），最后一行是眼下的「下一步」；梯子走完了就没有这一行 */
export function backCardLines(b: Back, r: Rung | null): string[] {
  return [...backLines(b), ...(r ? [rungBold(r)] : [])];
}

/* 记过短信的回来卡。开发时组件会被挂两遍、effect 跑两遍，卡也可能被结局卡挡住又露出来：一张卡只记一条 */
const logged = new WeakSet<Back>();
/** 往短信里记那一条（showOff.ts 的 backSms）。每张回来卡只记一次；记了返回 true */
export function backLog(b: Back, add: (from: string, text: string) => void): boolean {
  if (logged.has(b)) return false;
  logged.add(b);
  const t = backSms(b); if (!t) return false;
  add(BACK_FROM, t); return true;
}

/** 露出来的那张卡。「下一步」只在卡开着的时候算（梯子要订十几样存档字段，卡没开没必要跟着重画） */
function Shown({ b }: { b: Back }) {
  const r = useRung();
  useEffect(() => { backLog(b, addSms); }, [b]);
  return (
    <div className="scrim intro" onClick={clearBack}>
      <div className="card introcard" role="dialog" aria-label={BACK_TITLE}>
        <div className="intro-icon">📬</div>
        <b className="intro-title">{BACK_TITLE}</b>
        <p className="intro-text">{backCardLines(b, r).join('\n')}</p>
        <div className="intro-foot"><span /><button onClick={clearBack}>{BACK_GO}</button></div>
      </div>
    </div>
  );
}

export default function BackCard() {
  const b = useLoop((s) => s.back), created = useGame((s) => s.created), seenIntro = useGame((s) => s.seenIntro), endShow = useGame((s) => s.endShow);
  return backShown(b, { created, seenIntro, endShow }) ? <Shown b={b} /> : null;
}

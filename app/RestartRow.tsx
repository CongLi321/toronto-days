'use client';
// 设置里的「重新开始」那一行（2026-11-27）：要点两次才清档。
// 以前点一下就清，清完又抽一次出身签，等于免费无限重抽。现在第一下只把这一行换成确认的样子：
// 写清这段人生到了第几天、身家多少，重开以后出身签会怎样（24 小时内还是同一支，还是会抽新的）；第二下「清空并重开」才真的清。
// 不用浏览器自带的确认框：全屏和内嵌浏览器里它的表现没验证过。确认只拦手滑——真想清档的人多点一下就行。
// 确认的那句话在 originCard.ts 的 restartText（有测试钉着），本机记着的那支签从 lotClient.ts 读。
import { useEffect, useRef, useState } from 'react';
import { Row } from './phone/ui';
import { LOT_TEXT, restartText } from './originCard';
import { lotNow } from './lotClient';
import { dayOf, get, worthOf } from './store';
import './origin.css';

/** 确认的样子摆多久（毫秒）：到点没点就自己收回去，免得一个“已上膛”的按钮一直留在那儿 */
const HOLD_MS = 8000;
/** 第一下以后这么久（毫秒）之内不认第二下：手滑连点两下的，第二下落不到「清空并重开」上 */
const GUARD_MS = 500;

/** go 是真的清档那一下（面板里是 restartGame，手机里还要顺手退回上一页）；sub 是第一下之前那行小字，不传就用面板里原来那一句 */
export default function RestartRow({ go, sub = 'Wipe the save on this device and create a new character (friends and chats are kept)' }: { go: () => void; sub?: string }) {
  /* 空的 = 还没点；有字 = 正在确认，字就是点第一下那一刻算好的那句话（天数、身家、出身签都按那一刻的） */
  const [ask, setAsk] = useState(''); const armedAt = useRef(0);
  useEffect(() => { if (!ask) return; const h = setTimeout(() => setAsk(''), HOLD_MS); return () => clearTimeout(h); }, [ask]);
  const arm = () => { const s = get(); armedAt.current = Date.now(); setAsk(restartText(dayOf(s.mins) + 1, worthOf(s), lotNow(), Date.now())); };
  const yes = () => { if (Date.now() - armedAt.current < GUARD_MS) return; setAsk(''); go(); };
  if (!ask) return <Row title="Start over" sub={sub} btn="Restart" onClick={arm} />;
  return (
    <div className="row rs" role="group" aria-label="Start over">
      <p aria-live="polite">{ask}</p>
      <div className="rs-btns"><button type="button" className="rs-yes" onClick={yes}>{LOT_TEXT.restartYes}</button><button type="button" className="rs-no" onClick={() => setAsk('')}>{LOT_TEXT.restartNo}</button></div>
    </div>
  );
}

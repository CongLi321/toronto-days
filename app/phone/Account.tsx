'use client';
// 手机 → 设置 → 账号（规格 accounts 3.1 入口一、T8）。放在「换设备」上面，用手机里现成的 .li、.search、.tip、.ph-offline、.primary 和 Row。
// 这里只管画：哪一行显示、按钮点了调 acct.ts 的哪个动作。状态怎么变、能不能换回都在 acctRules.ts（有测试），话都在 acct.ts 的 ACCT_TEXT。
// 要确认的按钮照「换一把钥匙」那一行（Screens.tsx 的 Transfer）：点第一下，那几句话换成确认语、按钮变「确定」，再点一下才做；8 秒不点自己收回去。
// 邮箱是可选的：这里没有弹窗，不挡任何功能，不绑也能一直玩。
import { useEffect, useState, type KeyboardEvent, type ReactNode } from 'react';
import { lifeDay, prevUsable, resendLeft } from '../acctRules';
import { ACCT_TEXT as T, askCode, backAsGuest, backToPrev, backToStart, boundText, boundTitle, enterFound, foundText, keepLocal, prevText, resendText, sentText, staleText, startAcct, submitCode, takeCloud, useAcct } from '../acct';
import { useNet } from '../net';
import { useStale } from '../saveSync';
import { useGame } from '../store';
import { ClerkAccount } from '../ClerkAccount';
import { Row } from './ui';

/* 手机里 .li 的小字默认一行、超出截断；这几句都长，要折行 */
const WRAP = { whiteSpace: 'normal' } as const;
const ERR = { whiteSpace: 'normal', color: '#c62828' } as const;
const BOX = { margin: '6px 0' } as const;
const BTNS = { display: 'flex', gap: 8, marginTop: 8, flexWrap: 'wrap' } as const;
const SOFT = { background: '#eceef3', color: '#3d3a52' } as const;
/** 正在确认的是哪一个：用云端的、用这台的、被退出以后重新登录 */
type Sure = '' | 'cloud' | 'local' | 'guest';
/** 确认的样子摆多久（毫秒），和设置里「重新开始」那一行一样 */
const HOLD_MS = 8000;
const enterKey = (e: KeyboardEvent, go: () => void) => { if (e.key === 'Enter' && !e.nativeEvent.isComposing && e.keyCode !== 229) go(); };

export function Account() {
  const s = useAcct((x) => x), on = useNet((x) => x.status === 'on'), meId = useNet((x) => x.me?.id || '');
  const name = useGame((g) => g.name), mins = useGame((g) => g.mins), stale = useStale();
  const [mail, setMail] = useState(s.email), [code, setCode] = useState(''), [sure, setSure] = useState<Sure>(''), [, tick] = useState(0);
  useEffect(() => { startAcct(); }, []);
  useEffect(() => { if (!sure) return; const h = setTimeout(() => setSure(''), HOLD_MS); return () => clearTimeout(h); }, [sure]);
  /* 验证码发出去以后每秒重画一次：「重发（58 秒）」要往下数 */
  useEffect(() => { if (s.step !== 'sent') return; const h = setInterval(() => tick((x) => x + 1), 1000); return () => clearInterval(h); }, [s.step]);
  const day = lifeDay(mins), left = resendLeft(s.sentAt, s.wait, Date.now());
  /* 第一下只「上膛」，同一个按钮的第二下才做 */
  const arm = (k: Sure, go: () => void) => { if (sure === k) { setSure(''); go(); } else setSure(k); };
  const ask = () => askCode(mail, 'bind'), verify = () => submitCode(s.email, code, 'bind');
  const other = () => { backToStart(); setCode(''); };
  /* 自己现在就是那个身份的话，「换回去」没有意义 */
  const prev = s.prev && s.prev.id !== meId && prevUsable(s.prev, Date.now()) ? s.prev : null;

  /* 被退出了：绑邮箱无从谈起，只留上面「重新登录」那一块 */
  let mailPart: ReactNode = null;
  if (s.kicked) mailPart = null;
  else if (s.step === 'found' && s.found) mailPart = (
    <div className="ph-offline" style={BOX}>
      {foundText(s.found, name, day)}
      <div style={BTNS}><button className="primary" disabled={s.busy} onClick={enterFound}>{s.found.provider === 'clerk' ? 'Switch to this character' : T.take}</button><button className="primary" style={SOFT} disabled={s.busy} onClick={other}>{T.notNow}</button></div>
      <small className="tip" style={WRAP}>{T.keep}</small>
    </div>
  );
  else if (!on) mailPart = <div className="li"><div><b>{T.mailTitle}</b><small style={WRAP}>{T.offlineMail}</small></div></div>;
  else if (s.mail === 'off') mailPart = <div className="li"><div><b>{T.mailTitle}</b><small style={WRAP}>{T.off}</small></div></div>;
  else if (s.mask) mailPart = (
    <>
      {s.done && <small className="tip" style={WRAP}>{T.done}</small>}
      <div className="li"><div><b>{boundTitle(s.mask)}</b><small style={WRAP}>{boundText(s.devices)}</small></div></div>
    </>
  );
  else if (s.step === 'sent') mailPart = (
    <>
      <small className="tip" style={WRAP}>{sentText(s.to, s.ttl)}</small>
      {s.dev && <small className="tip" style={WRAP}>{T.dev}</small>}
      <div className="search"><input value={code} inputMode="numeric" autoComplete="one-time-code" maxLength={12} placeholder={T.codeBox} onChange={(e) => setCode(e.target.value)} onKeyDown={(e) => enterKey(e, verify)} /><button disabled={s.busy || !code.trim()} onClick={verify}>{T.okBtn}</button></div>
      <div className="search"><button disabled={s.busy || left > 0} onClick={() => askCode(s.email, 'bind')}>{resendText(left)}</button><button style={SOFT} onClick={other}>{T.other}</button></div>
    </>
  );
  else mailPart = (
    <>
      <div className="li"><div><b>{T.mailTitle}</b><small style={WRAP}>{T.guest}</small></div></div>
      <div className="search"><input type="email" inputMode="email" autoComplete="email" maxLength={254} value={mail} placeholder={T.emailBox} onChange={(e) => setMail(e.target.value)} onKeyDown={(e) => enterKey(e, ask)} /><button disabled={s.busy || !mail.trim()} onClick={ask}>{T.askBtn}</button></div>
    </>
  );

  return (
    <>
      {s.kicked && (
        <div className="ph-offline" style={BOX}>
          {sure === 'guest' ? T.reloginSure : T.kicked}
          <div style={BTNS}><button className="primary" onClick={() => arm('guest', backAsGuest)}>{sure === 'guest' ? T.sure : T.relogin}</button></div>
        </div>
      )}
      {stale && (
        <div className="ph-offline" style={BOX}>
          {sure === 'cloud' ? T.cloudSure : sure === 'local' ? T.localSure : staleText(stale, day)}
          <div style={BTNS}><button className="primary" onClick={() => arm('cloud', takeCloud)}>{sure === 'cloud' ? T.sure : T.useCloud}</button><button className="primary" onClick={() => arm('local', keepLocal)}>{sure === 'local' ? T.sure : T.useLocal}</button></div>
        </div>
      )}
      {!s.kicked && <ClerkAccount />}
      {(!process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY || s.mail !== 'off' || s.step === 'found') && mailPart}
      {s.err && <small className="tip" style={ERR}>{s.err.msg}</small>}
      {prev && <Row title={T.prevTitle} sub={prevText(prev)} btn={T.prevBtn} off={s.busy} onClick={backToPrev} />}
    </>
  );
}

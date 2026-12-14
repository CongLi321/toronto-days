'use client';
// 建角色那一页左上角的小按钮「老玩家？找回角色」和它的小卡片（规格 accounts 3.1 入口二、T8）。
// 邮箱是可选的：按钮不挡建角色，什么都不会自己弹出来；玩家自己点开才有卡片，点 × 或再点一下按钮就收起。
// 只在还没建角色、而且不是试玩实验（config().enabled）时画。建了角色以后什么都不画，但提醒短信和切后台时传云存档还靠这里启动一次 startAcct()。
// 用邮箱找回：这台设备上还没有角色，没有东西会丢，找到了 acct.ts 就直接换过去，不再多问一步。用迁移码：走现成的 redeemTransferCode。
// 样式自己带（account.css，类名都以 acd- 开头），不用手机里的类名，也不动 globals.css。
import { useEffect, useState, type KeyboardEvent, type ReactNode } from 'react';
import { resendLeft } from './acctRules';
import { ACCT_TEXT as T, askCode, backToStart, foundGoing, resendText, sentText, startAcct, submitCode, useAcct } from './acct';
import { redeemTransferCode, useNet } from './net';
import { useGame } from './store';
import { config } from './trialMetrics';
import './account.css';
import { ClerkAccount } from './ClerkAccount';

const enterKey = (e: KeyboardEvent, go: () => void) => { if (e.key === 'Enter' && !e.nativeEvent.isComposing && e.keyCode !== 229) go(); };

export function AccountDoor() {
  const clerkEnabled = Boolean(process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY);
  const authResult = useAcct(s => s.clerkLinked || s.err?.why === 'clerk');
  const created = useGame((g) => g.created); const [open, setOpen] = useState(false);
  useEffect(() => { startAcct(); }, []);
  useEffect(() => { if (authResult) setOpen(true); }, [authResult]);
  if (created || config().enabled || clerkEnabled) return null;
  return (
    <>
      <button type="button" className="acd-door" aria-expanded={open} onClick={() => setOpen((o) => !o)}>{clerkEnabled ? 'Sign up / Sign in' : T.door}</button>
      {open && <FindCard close={() => setOpen(false)} />}
    </>
  );
}

function FindCard({ close }: { close: () => void }) {
  const s = useAcct((x) => x), on = useNet((x) => x.status === 'on');
  const [mail, setMail] = useState(s.email), [code, setCode] = useState(''), [mig, setMig] = useState(''), [migErr, setMigErr] = useState(''), [, tick] = useState(0);
  /* 验证码发出去以后每秒重画一次：「重发（58 秒）」要往下数 */
  useEffect(() => { if (s.step !== 'sent') return; const h = setInterval(() => tick((x) => x + 1), 1000); return () => clearInterval(h); }, [s.step]);
  const left = resendLeft(s.sentAt, s.wait, Date.now());
  const ask = () => askCode(mail, 'find'), verify = () => submitCode(s.email, code, 'find');
  const other = () => { backToStart(); setCode(''); };
  /* 迁移码对了会马上刷新；不对才走到下一句 */
  const byCode = () => { setMigErr(''); if (!redeemTransferCode(mig)) setMigErr(T.migBad); };

  let mailPart: ReactNode;
  if (!on) mailPart = <p>{T.offlineMail}</p>;
  else if (s.mail === 'off') mailPart = <p>{T.findOff}</p>;
  else if (s.step === 'found' || s.step === 'in') mailPart = <p className="acd-ok">{foundGoing(s.found)}</p>;
  else if (s.step === 'sent') mailPart = (
    <>
      <p>{sentText(s.to, s.ttl)}</p>
      {s.dev && <p className="acd-note">{T.dev}</p>}
      <div className="acd-in"><input value={code} inputMode="numeric" autoComplete="one-time-code" maxLength={12} placeholder={T.codeBox} onChange={(e) => setCode(e.target.value)} onKeyDown={(e) => enterKey(e, verify)} /><button type="button" disabled={s.busy || !code.trim()} onClick={verify}>{T.okBtn}</button></div>
      <div className="acd-in"><button type="button" disabled={s.busy || left > 0} onClick={() => askCode(s.email, 'find')}>{resendText(left)}</button><button type="button" className="acd-soft" onClick={other}>{T.other}</button></div>
    </>
  );
  else mailPart = (
    <div className="acd-in"><input type="email" inputMode="email" autoComplete="email" maxLength={254} value={mail} placeholder={T.emailBox} onChange={(e) => setMail(e.target.value)} onKeyDown={(e) => enterKey(e, ask)} /><button type="button" disabled={s.busy || !mail.trim()} onClick={ask}>{T.askBtn}</button></div>
  );

  return (
    <section className="acd-card" aria-label={process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY ? 'Your Toronto Days account' : T.findTitle}>
      <header><b>{process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY ? 'Your Toronto Days account' : T.findTitle}</b><button type="button" className="acd-x" aria-label={T.close} onClick={close}>×</button></header>
      <ClerkAccount />
      {(!process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY || s.mail !== 'off') && <><h3>{T.byMail}</h3>{mailPart}</>}
      {s.err && <p className="acd-err" role="status">{s.err.msg}</p>}
      <h3>{T.byCode}</h3>
      <div className="acd-in"><input value={mig} placeholder={T.migBox} onChange={(e) => setMig(e.target.value)} onKeyDown={(e) => enterKey(e, byCode)} /><button type="button" disabled={mig.trim().length < 20} onClick={byCode}>{T.migBtn}</button></div>
      <a href="/privacy" target="_blank" rel="noopener noreferrer">Privacy notice</a>
      {migErr && <p className="acd-err" role="status">{migErr}</p>}
    </section>
  );
}

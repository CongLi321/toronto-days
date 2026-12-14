'use client';
import { useAuth, useClerk } from '@clerk/react';
import dynamic from 'next/dynamic';
import { useEffect, useState, type ReactNode } from 'react';
import { authError, enterFound, linkClerk, signOutPlayer, useAcct } from './acct';
import { connect, useNet } from './net';
import { get, useGame } from './store';
import { CanDraw } from './NoWebGL';
import SocialTargets from './SocialTargets';
import { useCityOpening, useShareOffer } from './shareBonus';
import styles from './entry.module.css';

const Home = dynamic(() => import('./EntryRoom'), { ssr: false });
const Face = dynamic(() => import('./Face'), { ssr: false });
const key = process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY;
const date = new Intl.DateTimeFormat('en-CA', { weekday: 'long', month: 'short', day: 'numeric', timeZone: 'America/Toronto' });
const dollars = new Intl.NumberFormat('en-CA', { style: 'currency', currency: 'CAD', maximumFractionDigits: 0 });

function Entry({ children, home = false }: { children: ReactNode; home?: boolean }) {
  const offer = useShareOffer('https://torontodays.com/', home);
  return <main className={styles.entry}>
    {home && <div className={styles.scene} aria-hidden="true"><CanDraw fallback={null}><Home /></CanDraw></div>}
    <header className={styles.brand}><img src="/promo/toronto-days/icon.png" alt="" width="34" height="34" />Toronto Days</header>
    <div className={styles.bottom}><section className={styles.card}>{children}</section>
      <nav className={styles.links}><a href="https://torontodays.com/guide" target="_blank" rel="noreferrer">Player playbook ↗</a><a href="https://torontodays.com/privacy" target="_blank" rel="noreferrer">Privacy ↗</a></nav>
      <SocialTargets compact linkFirst caption="Meet me in Toronto on Toronto Days." link={offer.link} hint={offer.hint} onShared={offer.sent} filename="toronto-days-arrival.webp"
        image={{ url: '/promo/toronto-days/arrival.webp', file: null }} />
    </div>
  </main>;
}

function WelcomeBack({ play, logout, busy = false, error }: { play: () => void; logout: () => void; busy?: boolean; error?: string }) {
  const name = useGame(s => s.name), look = useGame(s => s.look), cash = useGame(s => s.money);
  return <Entry home><p className={styles.kicker}>TORONTO</p><h1>Welcome back.</h1>
    <div className={styles.player}><Face name={name} look={look} className={styles.avatar} /><div><strong>{name}</strong><small>{date.format(new Date())} · {dollars.format(cash)} CAD</small></div></div>
    {error && <p role="alert">{error}</p>}
    <button className={styles.primary} disabled={busy} onClick={play}>Continue <span aria-hidden="true">→</span></button>
    <div className={styles.account}><small>Signed in as <b>@{name}</b></small><button disabled={busy} onClick={logout}>Log out</button></div>
  </Entry>;
}

function OpenLife({ children, logout, busy, error }: { children: ReactNode; logout: () => void; busy?: boolean; error?: string }) {
  useCityOpening();
  // One decision per page opening. Finishing a new avatar or switching browser tabs never interrupts play.
  const [playing, setPlaying] = useState(() => !get().created);
  return playing ? children : <WelcomeBack play={() => setPlaying(true)} logout={logout} busy={busy} error={error} />;
}

function SignedIn({ children }: { children: ReactNode }) {
  const { getToken } = useAuth(), clerk = useClerk();
  const playerId = useNet(n => n.status === 'on' ? n.me?.id : undefined);
  const pulling = useNet(n => !!n.pullingSave), account = useAcct(s => s);
  const [attempt, setAttempt] = useState(''), [retry, setRetry] = useState(0);
  const [admitted, setAdmitted] = useState(false), [slow, setSlow] = useState(false);
  useEffect(() => { connect(); }, []);
  useEffect(() => {
    if (admitted || !playerId) return;
    let active = true;
    const id = crypto.randomUUID();
    setAttempt(id);
    void getToken().then(token => {
      if (!active) return;
      if (token) linkClerk(token, id); else authError('Your sign-in expired. Please sign in again.');
    }).catch(() => { if (active) authError('Could not verify your account. Please retry.'); });
    return () => { active = false; };
  }, [playerId, getToken, retry, admitted]);
  useEffect(() => {
    if (attempt && playerId && account.verifiedAttempt === attempt && !pulling) setAdmitted(true);
  }, [attempt, playerId, account.verifiedAttempt, pulling]);
  useEffect(() => {
    setSlow(false);
    if (admitted) return;
    const timer = setTimeout(() => setSlow(true), 12000);
    return () => clearTimeout(timer);
  }, [admitted, retry]);
  if (admitted) return <OpenLife logout={() => void signOutPlayer(after => clerk.signOut(after))} busy={account.busy} error={account.err?.msg}>{children}</OpenLife>;
  const found = account.found;
  return <Entry><p className={styles.kicker}>TORONTO</p><h1>{found ? 'Your character is here.' : 'Opening your game…'}</h1>
    <p role="status">{account.err?.msg || (found ? `Continue as ${found.name || 'your saved character'}.` : pulling ? 'Restoring your saved character.' : 'Connecting to your Toronto Days account.')}</p>
    {found && <button className={styles.primary} disabled={account.busy} onClick={enterFound}>Open saved character</button>}
    {(account.err || slow) && <button className={styles.secondary} disabled={account.busy} onClick={() => playerId && !pulling && !account.kicked ? setRetry(n => n + 1) : location.reload()}>Try again</button>}
    <button className={styles.link} onClick={() => void clerk.signOut({ redirectUrl: location.href })}>Switch Google account</button>
  </Entry>;
}

function SignInCard({ google, email, local, busy, error, reload }: { google?: () => void; email?: () => void; local?: () => void; busy?: boolean; error?: string; reload?: boolean }) {
  return <Entry><p className={styles.kicker}>TORONTO</p><h1>Your life in the city.</h1>
    <p>Sign in to meet your neighbours and save your place in Toronto.</p>
    <button className={styles.primary} disabled={busy || !google} onClick={google}><b className={styles.google} aria-hidden="true">G</b>Continue with Google</button>
    {email && <button className={styles.link} disabled={busy} onClick={email}>Use another sign-in method</button>}
    {local && <button className={styles.link} onClick={local}>Local preview</button>}
    {error && <p role="alert">{error}</p>}
    {reload && <button className={styles.link} onClick={() => location.reload()}>Reload</button>}
  </Entry>;
}

function OnlineEntry({ children }: { children: ReactNode }) {
  const { isLoaded, isSignedIn, sessionId } = useAuth(), clerk = useClerk();
  const [busy, setBusy] = useState(false), [error, setError] = useState('');
  const [loadDelayed, setLoadDelayed] = useState(false);
  useEffect(() => {
    if (isLoaded) return;
    const timer = setTimeout(() => setLoadDelayed(true), 12000);
    return () => clearTimeout(timer);
  }, [isLoaded]);
  const start = async (google: boolean) => {
    setBusy(true); setError('');
    try {
      const back = location.origin + location.pathname + location.search;
      if (google) await clerk.client.signIn.authenticateWithRedirect({ strategy: 'oauth_google', redirectUrl: location.origin + '/sso-callback', redirectUrlComplete: back });
      else await clerk.redirectToSignIn({ redirectUrl: back });
    } catch { setError('Sign-in could not open. Please try again.'); }
    finally { setBusy(false); }
  };
  return isLoaded && isSignedIn ? <SignedIn key={sessionId}>{children}</SignedIn> :
    <SignInCard google={() => void start(true)} email={() => void start(false)} busy={!isLoaded || busy} error={!isLoaded && loadDelayed ? "The sign-in service is taking longer than usual." : error} reload={!isLoaded && loadDelayed} />;
}

export default function GameEntry({ children }: { children: ReactNode }) {
  const [preview, setPreview] = useState(false);
  if (key) return <OnlineEntry>{children}</OnlineEntry>;
  if (process.env.NODE_ENV === 'development') return preview ? <OpenLife logout={() => setPreview(false)}>{children}</OpenLife> :
    <SignInCard local={() => setPreview(true)} />;
  return <SignInCard error="Sign-in is unavailable. Please try again later." />;
}

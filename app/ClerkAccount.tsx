'use client';
import { ClerkProvider, useAuth, useClerk } from '@clerk/react';
import { useState, type ReactNode } from 'react';
import { getNet, useNet } from './net';
import { authError, linkClerk, signOutPlayer, useAcct } from './acct';

const key = process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY;


async function finish(getToken: () => Promise<string | null>, playerId: string) {
  try {
    const token = await getToken();
    if (!token || getNet().me?.id !== playerId) throw new Error();
    linkClerk(token);
  } catch { authError('Sign-in could not finish. Please try again.'); }
}

export function AccountProvider({ children }: { children: ReactNode }) {
  if (!key) return children;
  return <ClerkProvider publishableKey={key}>{children}</ClerkProvider>;
}

export function ClerkAccount() {
  return key ? <AccountActions /> : null;
}

function AccountActions() {
  const clerk = useClerk();
  const { isLoaded, isSignedIn, getToken } = useAuth();
  const playerId = useNet(n => n.status === 'on' ? n.me?.id : undefined);
  const state = useAcct(s => s);
  const [leaving, setLeaving] = useState(false);
  const start = async (register: boolean) => {
    if (!playerId) return;
    if (isSignedIn) return finish(getToken, playerId);
    try {
      const options = { redirectUrl: window.location.origin + '/play' };
      if (register) await clerk.redirectToSignUp(options);
      else await clerk.redirectToSignIn(options);
    } catch { authError('Sign-in could not open. Please try again.'); }
  };
  const disabled = !isLoaded || !playerId || state.busy;
  if (state.step === 'found' || state.step === 'in') return null;
  if (state.clerkLinked && isSignedIn) return <div className="hh-account">
    <strong>Account linked</strong>
    <button type="button" disabled={disabled || leaving} onClick={() => {
      if (!window.confirm('Save your progress and sign out of this device?')) return;
      setLeaving(true);
      void signOutPlayer(after => clerk.signOut(after)).finally(() => setLeaving(false));
    }}>Sign out of this device</button>
  </div>;
  return <div className="hh-account">
    <strong>{state.clerkLinked ? 'Your saved account' : 'Save your character across devices'}</strong>
    {isSignedIn ? <button type="button" disabled={disabled} onClick={() => void start(false)}>Continue with this account</button> :
      <div><button type="button" disabled={disabled} onClick={() => void start(true)}>Create account</button>
      <button type="button" disabled={disabled} onClick={() => void start(false)}>Sign in</button></div>}
    {!isSignedIn && <small>Continue with Google or email.</small>}
  </div>;
}

'use client';
import { AuthenticateWithRedirectCallback, ClerkProvider } from '@clerk/react';

export default function OAuthCallback() {
  const key = process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY;
  return <main className="loading"><section><h1>Finishing sign-in…</h1><a href="/play">Return to Toronto Days</a></section>
    {key && <ClerkProvider publishableKey={key}><AuthenticateWithRedirectCallback signInFallbackRedirectUrl="/play" signUpFallbackRedirectUrl="/play" /></ClerkProvider>}
  </main>;
}

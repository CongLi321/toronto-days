import { normEmail } from './acctcore.mjs';
import { createRemoteJWKSet, jwtVerify } from 'jose';

export function createClerkVerifier(env) {
  const issuer = env.CLERK_ISSUER;
  if (!issuer) return null;
  const origins = new Set((env.ALLOWED_ORIGINS || '').split(',').map(s => s.trim()).filter(Boolean));
  const jwks = createRemoteJWKSet(new URL('/.well-known/jwks.json', issuer));
  return async token => {
    if (typeof token !== 'string' || token.length > 12000) throw new Error('Invalid login');
    const { payload } = await jwtVerify(token, jwks, {
      algorithms: ['RS256'], issuer, requiredClaims: ['exp', 'nbf', 'sub', 'sid', 'azp'],
    });
    if (!origins.has(payload.azp) || payload.sts === 'pending' || !/^user_[A-Za-z0-9]{1,100}$/.test(payload.sub) ||
        typeof payload.sid !== 'string' || !payload.sid.startsWith('sess_')) throw new Error('Invalid login');
    return payload;
  };
}

export function createClerkAccounts(env, { request = fetch, onLinked } = {}) {
  const verify = createClerkVerifier(env);
  const site = env.HOODHI_CONVEX_SITE, key = env.HOODHI_GAME_KEY;
  if (!verify || !site || !key) return null;
  return async (token, playerId) => {
    const payload = await verify(token);
    const res = await request(new URL('/player-account', site), {
      method: 'POST', redirect: 'error', signal: AbortSignal.timeout(6000),
      headers: { Authorization: 'Bearer ' + key, 'Content-Type': 'application/json' },
      body: JSON.stringify({ clerkSubject: payload.sub, playerId }),
    });
    if (!res.ok) throw new Error('Account database unavailable');
    const result = await res.json();
    if (result.status === 'conflict') return { conflict: true };
    if (result.status !== 'linked' || typeof result.playerId !== 'string') throw new Error('Invalid account response');
    const verified = payload.hoodhi_email_verified;
    const email = verified === true || verified === 'true' ? normEmail(payload.hoodhi_email) || null : null;
    onLinked?.(result.playerId,payload.sub);
    return { playerId: result.playerId, ...(verified !== undefined && { email }) };
  };
}

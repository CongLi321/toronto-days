import { createHash, randomBytes, scrypt, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';
import { existsSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const derive = promisify(scrypt);
const hash = value => createHash('sha256').update(value).digest();
const prefix = 'td-session.';
const lifetime = 8 * 60 * 60 * 1000;
const valid = value => typeof value === 'string' && value.length >= 16 && value.length <= 512;
const keyFor = (password, salt) => derive(password, salt, 32, { N: 32768, r: 8, p: 3, maxmem: 48 * 1024 * 1024 });

export function adminAuth(dataDir, credentials, now, warn) {
  const path = join(dataDir, 'owner-password.json');
  const sessions = new Map();
  let verifier = null, generation = 0, pending = 0, changing = false;
  const owner = { name: 'Owner', role: 'owner' };
  if (existsSync(path)) {
    try {
      const saved = JSON.parse(readFileSync(path, 'utf8'));
      if (saved.version !== 1 || !/^[a-f0-9]{32}$/.test(saved.salt) || !/^[a-f0-9]{64}$/.test(saved.key)) throw Error();
      verifier = saved;
    } catch {
      // A broken verifier must never reactivate the old deployment password.
      verifier = false;
      warn.push('Owner sign-in disabled. Restore the private owner-password.json file.');
    }
  }
  const configured = value => {
    const digest = hash(value);
    return credentials.find(c => (c.role !== 'owner' || verifier === null) && timingSafeEqual(c.hash, digest));
  };
  async function password(value) {
    if (!valid(value) || value.startsWith(prefix)) return null;
    const direct = configured(value);
    if (direct || !verifier) return direct || null;
    if (pending >= 2) return null;
    const saved = verifier;
    pending++;
    try {
      const key = await keyFor(value, saved.salt);
      return saved === verifier && timingSafeEqual(key, Buffer.from(saved.key, 'hex')) ? owner : null;
    } finally { pending--; }
  }
  const isSession = value => typeof value === 'string' && value.startsWith(prefix);
  const sessionKey = value => hash(value).toString('hex');
  function lookup(value) {
    const key = sessionKey(value), entry = sessions.get(key);
    if (entry && entry.expires > now()) return entry;
    sessions.delete(key);
    return null;
  }
  function issue(actor) {
    for (const [id, entry] of sessions) if (entry.expires <= now()) sessions.delete(id);
    if (sessions.size >= 256) sessions.delete(sessions.keys().next().value);
    const token = prefix + randomBytes(32).toString('hex');
    sessions.set(sessionKey(token), { actor, expires: now() + lifetime, attempts: 0 });
    return token;
  }
  async function change(token, current, next) {
    const entry = lookup(token);
    if (!entry || entry.actor.role !== 'owner') return 'Sign in again to change the password.';
    if (changing) return 'A password change is already in progress.';
    if (!valid(next) || !next.trim() || next.startsWith(prefix) || next.startsWith('dev-only-'))
      return 'Choose a password of 16 to 512 characters.';
    if (next === current || configured(next)) return 'Choose a different password.';
    changing = true;
    try {
      if ((await password(current))?.role !== 'owner') {
        if (++entry.attempts >= 5) sessions.delete(sessionKey(token));
        return 'The current password is incorrect.';
      }
      const salt = randomBytes(16).toString('hex');
      const saved = { version: 1, salt, key: (await keyFor(next, salt)).toString('hex') };
      if (lookup(token) !== entry) return 'Sign in again.';
      const temp = path + '.' + randomBytes(8).toString('hex');
      writeFileSync(temp, JSON.stringify(saved), { flag: 'wx', mode: 0o600, flush: true });
      renameSync(temp, path);
      verifier = saved;
      generation++;
      for (const [id, session] of sessions) if (session.actor.role === 'owner') sessions.delete(id);
      return '';
    } finally { changing = false; }
  }
  return {
    enabled: credentials.length > 0 || !!verifier, isSession, issue, change,
    revoke: value => sessions.delete(sessionKey(value)),
    async identify(value) {
      if (isSession(value)) return lookup(value)?.actor || null;
      const version = generation, actor = await password(value);
      return version === generation ? actor : null;
    },
  };
}

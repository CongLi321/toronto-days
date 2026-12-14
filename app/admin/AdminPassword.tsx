import { useState } from 'react';
import type { Reply } from './link';
import { logoPath } from '../siteBrand';
import './password.css';

function PasswordField({ id, label, value, change, creating = false, focus = false }: {
  id: string; label: string; value: string; change: (value: string) => void; creating?: boolean; focus?: boolean;
}) {
  const [visible, show] = useState(false);
  return <div className="td-password">
    <label htmlFor={id}>{label}</label>
    <div>
      <input id={id} name={id} required autoFocus={focus} type={visible ? 'text' : 'password'}
        autoComplete={creating ? 'new-password' : 'current-password'} minLength={creating ? 16 : undefined}
        maxLength={512} spellCheck={false} autoCapitalize="none" value={value} onChange={e => change(e.target.value)} />
      <button type="button" aria-label={(visible ? 'Hide ' : 'Show ') + label.toLowerCase()}
        onClick={() => show(!visible)}>{visible ? 'Hide' : 'Show'}</button>
    </div>
  </div>;
}

export function Login({ onLogin, hint }: {
  onLogin: (password: string, remember: boolean) => Promise<string>; hint: string;
}) {
  const [password, setPassword] = useState(''), [remember, setRemember] = useState(false);
  const [busy, setBusy] = useState(false), [error, setError] = useState('');
  return <main className="td-access">
    <form method="post" className="td-signin" onSubmit={async e => {
      e.preventDefault();
      if (!password || busy) return;
      setBusy(true); setError('');
      const message = await onLogin(password, remember);
      setBusy(false); setError(message);
    }}>
      <div className="td-identity">
        <img src={logoPath} width="48" height="48" alt="" />Toronto Days
      </div>
      <h1>Admin sign in</h1>
      <input type="hidden" name="username" autoComplete="username" value="Toronto Days admin" />
      <PasswordField id="password" label="Password" value={password} change={setPassword} focus />
      <label className="td-remember"><input type="checkbox" checked={remember} onChange={e => setRemember(e.target.checked)} />
        Stay signed in on this tab for up to 8 hours</label>
      {(error || hint) && <p role="alert">{error || hint}</p>}
      <button className="td-submit" disabled={!password || busy}>{busy ? 'Signing in…' : 'Sign in'}</button>
      <a href="/">Back to Toronto Days</a>
    </form>
  </main>;
}

export function ChangePassword({ call, signedOut }: {
  call: (op: string, args: Record<string, unknown>) => Promise<Reply>; signedOut: () => void;
}) {
  const [current, setCurrent] = useState(''), [next, setNext] = useState(''), [confirm, setConfirm] = useState('');
  const [busy, setBusy] = useState(false), [error, setError] = useState('');
  return <section className="adm-panel"><h3>Owner password</h3>
    <p>Use at least 16 characters. Changing the password signs out all owner sessions.</p>
    <form method="post" className="td-change" onSubmit={async e => {
      e.preventDefault();
      if (busy) return;
      if (next !== confirm) { setError('The new passwords do not match.'); return; }
      setBusy(true); setError('');
      const result = await call('password.change', { current, next });
      if (result.ok) { signedOut(); return; }
      setError(result.msg || 'Could not update the password.'); setBusy(false);
    }}>
      <input type="hidden" name="username" autoComplete="username" value="Toronto Days admin" />
      <PasswordField id="current" label="Current password" value={current} change={setCurrent} />
      <PasswordField id="new-password" label="New password" value={next} change={setNext} creating />
      <PasswordField id="confirm-password" label="Confirm new password" value={confirm} change={setConfirm} creating />
      {error && <p role="alert">{error}</p>}
      <button className="td-submit" disabled={busy || !current || !next || !confirm}>{busy ? 'Saving…' : 'Change password'}</button>
    </form>
  </section>;
}

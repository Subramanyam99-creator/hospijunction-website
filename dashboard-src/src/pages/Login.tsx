import { useState, type FormEvent } from 'react';
import { useAuth } from '../auth';
import { Icon } from '../components/ui';

function AuthCard({ title, sub, children }: { title: string; sub?: string; children: React.ReactNode }) {
  return (
    <div className="auth-page">
      <div className="auth-card">
        <a className="brand brand-dark" href="/">
          <img src="/logo-mark.png" alt="" width={36} height={36} />
          <span>HospiJunction</span>
        </a>
        <h1>{title}</h1>
        {sub && <p className="muted">{sub}</p>}
        {children}
      </div>
      <p className="auth-foot">
        <a href="/legal/privacy.html">Privacy</a> · <a href="/legal/terms.html">Terms</a> · <a href="/">hospijunction.com</a>
      </p>
    </div>
  );
}

export function Login() {
  const { state, signInWithPassword, signInWithGoogle, sendPasswordReset } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(state.kind === 'signed_out' ? state.message || null : null);
  const [info, setInfo] = useState<string | null>(null);
  const [mode, setMode] = useState<'login' | 'forgot'>('login');

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setErr(null); setInfo(null);
    if (!email.trim()) return setErr('Please enter your email.');
    setBusy(true);
    try {
      if (mode === 'forgot') {
        await sendPasswordReset(email);
        setInfo('If this email is registered, a reset link has been sent. Open it in this same browser.');
      } else {
        if (!password) { setErr('Please enter your password.'); return; }
        await signInWithPassword(email, password);
      }
    } catch (e2) {
      setErr((e2 as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const google = async () => {
    setErr(null);
    try { await signInWithGoogle(); } catch (e2) { setErr((e2 as Error).message); }
  };

  return (
    <AuthCard title={mode === 'login' ? 'Hospital sign in' : 'Reset password'}
      sub={mode === 'login' ? 'Manage your OPD queue and appointments.' : 'We will email you a link to set a new password.'}>
      {err && <div className="banner banner-error">{err}</div>}
      {info && <div className="banner banner-ok">{info}</div>}

      {mode === 'login' && (
        <>
          <button type="button" className="btn btn-google btn-block btn-lg" onClick={google}>
            <Icon name="google" size={20} /> Continue with Google
          </button>
          <div className="or"><span>or</span></div>
        </>
      )}

      <form onSubmit={submit} className="form">
        <label>
          <span>Email</span>
          <input type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="hospital@example.com" />
        </label>
        {mode === 'login' && (
          <label>
            <span>Password</span>
            <input type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} />
          </label>
        )}
        <button className="btn btn-primary btn-block btn-lg" disabled={busy}>
          {busy ? 'Please wait…' : mode === 'login' ? 'Sign in' : 'Send reset link'}
        </button>
      </form>

      <div className="auth-links">
        {mode === 'login'
          ? <button className="link" onClick={() => { setMode('forgot'); setErr(null); }}>Forgot password?</button>
          : <button className="link" onClick={() => { setMode('login'); setInfo(null); }}>Back to sign in</button>}
        <a className="link" href="/for-hospitals/">Register your hospital</a>
      </div>
    </AuthCard>
  );
}

export function Pending() {
  const { state, signOut, refresh } = useAuth();
  const name = state.kind === 'pending' ? state.hospital.name : '';
  const deactivated = state.kind === 'pending' && state.hospital.is_verified && !state.hospital.is_active;
  return (
    <AuthCard title={deactivated ? 'Account paused' : 'Verification in progress'}
      sub={deactivated
        ? `${name || 'Your hospital'} is currently inactive. Please contact support@hospijunction.com.`
        : `Thanks for registering ${name || 'your hospital'}. Our team is checking your documents. This usually takes 1–2 working days. You'll get an email once approved.`}>
      <div className="form">
        <button className="btn btn-primary btn-block" onClick={() => refresh()}>Check again</button>
        <button className="btn btn-ghost btn-block" onClick={() => signOut()}>Sign out</button>
      </div>
    </AuthCard>
  );
}

export function SetPassword() {
  const { setNewPassword, signOut } = useAuth();
  const [p1, setP1] = useState('');
  const [p2, setP2] = useState('');
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (p1.length < 8) return setErr('Use at least 8 characters.');
    if (p1 !== p2) return setErr('The two passwords do not match.');
    setBusy(true);
    try { await setNewPassword(p1); } catch (e2) { setErr((e2 as Error).message); } finally { setBusy(false); }
  };
  return (
    <AuthCard title="Set a new password">
      {err && <div className="banner banner-error">{err}</div>}
      <form className="form" onSubmit={submit}>
        <label><span>New password</span><input type="password" autoComplete="new-password" value={p1} onChange={(e) => setP1(e.target.value)} /></label>
        <label><span>Confirm password</span><input type="password" autoComplete="new-password" value={p2} onChange={(e) => setP2(e.target.value)} /></label>
        <button className="btn btn-primary btn-block btn-lg" disabled={busy}>{busy ? 'Saving…' : 'Save password'}</button>
        <button type="button" className="btn btn-ghost btn-block" onClick={() => signOut()}>Cancel</button>
      </form>
    </AuthCard>
  );
}

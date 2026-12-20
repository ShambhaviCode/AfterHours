import { useState, type FormEvent } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Mascot } from '../../components/Mascot';
import { Icon, Page, Particles, Spinner } from '../../components/ui';
import * as auth from '../../lib/auth';
import { getConfig, isDemo } from '../../lib/config';
import { useSession } from '../../lib/store';

type Mode = 'signup' | 'signin' | 'confirm' | 'forgot' | 'reset';
const emailOk = (e: string) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(e.trim());

export function AuthScreen() {
  const [params, setParams] = useSearchParams();
  const mode = (params.get('mode') as Mode) || 'signup';
  const setMode = (m: Mode) => setParams({ mode: m }, { replace: true });
  const nav = useNavigate();
  const { setUser, refresh } = useSession();
  const [email, setEmail] = useState(params.get('email') ?? '');
  const [password, setPassword] = useState('');
  const [code, setCode] = useState('');
  const [over13, setOver13] = useState(false);
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);

  const finish = async () => {
    const u = await auth.currentUser();
    setUser(u);
    await refresh().catch(() => {});
    nav('/', { replace: true });
  };

  const run = async (fn: () => Promise<void>) => {
    setError(null);
    setInfo(null);
    setBusy(true);
    try {
      await fn();
    } catch (e) {
      setError(auth.friendlyAuthError(e));
    } finally {
      setBusy(false);
    }
  };

  const pwOk = password.length >= 8 && /[a-z]/.test(password) && /\d/.test(password);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (mode === 'signup') {
      if (!emailOk(email)) return setError('Please enter a valid email address.');
      if (!pwOk) return setError('Passwords need at least 8 characters, including a lowercase letter and a number.');
      if (!over13) return setError('Please confirm you’re 13 or older to create an account.');
      return run(async () => {
        const { needsConfirm } = await auth.signUp(email.trim(), password);
        if (needsConfirm) {
          setInfo(`We sent a 6-digit code to ${email.trim()}.`);
          setMode('confirm');
        } else await finish();
      });
    }
    if (mode === 'confirm')
      return run(async () => {
        await auth.confirm(email.trim(), code);
        if (password) {
          await auth.signIn(email.trim(), password);
          await finish();
        } else {
          setInfo('Email confirmed! Sign in to continue.');
          setMode('signin');
        }
      });
    if (mode === 'signin') {
      if (!emailOk(email)) return setError('Please enter a valid email address.');
      if (!password) return setError('Please enter your password.');
      return run(async () => {
        const { needsConfirm } = await auth.signIn(email.trim(), password);
        if (needsConfirm) {
          await auth.resendCode(email.trim());
          setInfo('Please confirm your email first. We sent you a new code.');
          setMode('confirm');
        } else await finish();
      });
    }
    if (mode === 'forgot') {
      if (!emailOk(email)) return setError('Please enter a valid email address.');
      return run(async () => {
        await auth.forgotPassword(email.trim());
        setInfo(`If an account exists for ${email.trim()}, a reset code is on its way.`);
        setMode('reset');
      });
    }
    if (mode === 'reset') {
      if (!pwOk) return setError('Passwords need at least 8 characters, including a lowercase letter and a number.');
      return run(async () => {
        await auth.resetWithCode(email.trim(), code, password);
        setInfo('Password updated. You can sign in now.');
        setMode('signin');
      });
    }
  };

  const titles: Record<Mode, [string, string]> = {
    signup: ['Let’s make your space', 'Your reflections stay private to your account.'],
    signin: ['Welcome back', 'Good to see you again.'],
    confirm: ['Check your inbox', 'Enter the code we emailed you.'],
    forgot: ['Forgot your password?', 'No worries, it happens to everyone.'],
    reset: ['Choose a new password', 'Enter the code from your email.'],
  };

  return (
    <Page className="sky-lavender">
      <Particles count={12} seed={11} />
      <div className="row between above">
        <button className="icon-btn" onClick={() => nav(-1)} aria-label="Back">
          <Icon name="back" />
        </button>
        <Mascot state={mode === 'signup' ? 'welcome' : mode === 'confirm' ? 'thinking' : 'idle'} size={86} />
      </div>
      <div className="stack above" style={{ marginTop: 10 }}>
        <h1 className="display d-lg">{titles[mode][0]}</h1>
        <p className="lede">{titles[mode][1]}</p>
      </div>

      <form className="stack above" style={{ marginTop: 22, ['--gap' as string]: '16px' }} onSubmit={submit} noValidate>
        {isDemo() && <div className="note info">Demo mode: no real account is created. Any email works.</div>}
        {info && <div className="note info" role="status">{info}</div>}
        {error && (
          <div className="note" role="alert">
            {error}
          </div>
        )}

        {mode !== 'confirm' && mode !== 'reset' && (
          <div className="field">
            <label htmlFor="email">Email</label>
            <input id="email" className="input" type="email" autoComplete="email" inputMode="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" />
          </div>
        )}

        {(mode === 'confirm' || mode === 'reset') && (
          <div className="field">
            <label htmlFor="code">Verification code</label>
            <input id="code" className="input" inputMode="numeric" autoComplete="one-time-code" maxLength={8} value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))} placeholder="123456" style={{ letterSpacing: '0.3em', fontSize: '1.4rem' }} />
          </div>
        )}

        {(mode === 'signup' || mode === 'signin' || mode === 'reset') && (
          <div className="field">
            <label htmlFor="pw">{mode === 'reset' ? 'New password' : 'Password'}</label>
            <div style={{ position: 'relative' }}>
              <input
                id="pw"
                className="input"
                type={show ? 'text' : 'password'}
                autoComplete={mode === 'signin' ? 'current-password' : 'new-password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                style={{ paddingRight: 56 }}
              />
              <button type="button" className="icon-btn soft" style={{ position: 'absolute', right: 4, top: 4, width: 46, height: 46 }} onClick={() => setShow(!show)} aria-label={show ? 'Hide password' : 'Show password'}>
                <Icon name="eye" size={20} />
              </button>
            </div>
            {mode !== 'signin' && <span className={`small ${password && !pwOk ? 'err' : 'faint'}`}>At least 8 characters, with a lowercase letter and a number.</span>}
          </div>
        )}

        {mode === 'signup' && (
          <label className="checkbox">
            <input type="checkbox" checked={over13} onChange={(e) => setOver13(e.target.checked)} />
            <span>
              I’m 13 or older. <span className="muted" style={{ fontWeight: 500 }}>If you’re under 18, please let a parent or guardian know you’re using AfterHours.</span>
            </span>
          </label>
        )}

        <button className="btn green block" type="submit" disabled={busy}>
          {busy ? <Spinner /> : { signup: 'Create account', signin: 'Sign in', confirm: 'Confirm email', forgot: 'Send reset code', reset: 'Update password' }[mode]}
        </button>

        {(mode === 'signup' || mode === 'signin') && getConfig().googleEnabled && (
          <button type="button" className="btn ghost block" onClick={() => run(auth.signInWithGoogle)}>
            <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true">
              <path fill="#4285F4" d="M23 12.3c0-.8-.1-1.6-.2-2.3H12v4.4h6.2a5.3 5.3 0 0 1-2.3 3.5v2.9h3.7c2.2-2 3.4-5 3.4-8.5z" />
              <path fill="#34A853" d="M12 23.5c3.1 0 5.7-1 7.6-2.8l-3.7-2.9c-1 .7-2.3 1.1-3.9 1.1-3 0-5.5-2-6.4-4.7H1.8v3A11.5 11.5 0 0 0 12 23.5z" />
              <path fill="#FBBC05" d="M5.6 14.2a6.9 6.9 0 0 1 0-4.4v-3H1.8a11.5 11.5 0 0 0 0 10.4z" />
              <path fill="#EA4335" d="M12 5c1.7 0 3.2.6 4.4 1.7l3.3-3.3A11.5 11.5 0 0 0 1.8 6.8l3.8 3C6.5 7 9 5 12 5z" />
            </svg>
            Continue with Google
          </button>
        )}
      </form>

      <div className="spacer" />
      <div className="stack center above" style={{ marginTop: 18, ['--gap' as string]: '2px' }}>
        {mode === 'signup' && (
          <button className="link-btn" onClick={() => setMode('signin')}>
            Already have an account? Sign in
          </button>
        )}
        {mode === 'signin' && (
          <>
            <button className="link-btn" onClick={() => setMode('forgot')}>
              Forgot password?
            </button>
            <button className="link-btn" onClick={() => setMode('signup')}>
              New here? Create an account
            </button>
          </>
        )}
        {mode === 'confirm' && (
          <button className="link-btn" onClick={() => run(async () => (await auth.resendCode(email.trim()), setInfo('A new code is on its way.')))}>
            Resend code
          </button>
        )}
        {(mode === 'forgot' || mode === 'reset') && (
          <button className="link-btn" onClick={() => setMode('signin')}>
            Back to sign in
          </button>
        )}
      </div>
    </Page>
  );
}

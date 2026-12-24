import { useEffect, useState } from 'react';
import { prepareSignIn, resetPassword, signIn, signInWithGoogle, signUp } from './accounts.js';
import { Field, Problem, useAction } from './ui.jsx';

const GOOGLE = (
  <svg viewBox="0 0 18 18" aria-hidden="true">
    <path fill="#4285F4" d="M17.640 9.200c0-.64-.06-1.250-.16-1.840H9v3.480h4.840a4.140 4.140 0 0 1-1.800 2.720v2.260h2.920c1.700-1.570 2.680-3.880 2.680-6.620z" />
    <path fill="#34A853" d="M9 18c2.430 0 4.470-.8 5.960-2.180l-2.920-2.260c-.8.54-1.840.86-3.040.86-2.340 0-4.330-1.580-5.040-3.710H.96v2.330A9 9 0 0 0 9 18z" />
    <path fill="#FBBC05" d="M3.960 10.710a5.410 5.410 0 0 1 0-3.420V4.960H.96a9 9 0 0 0 0 8.080l3-2.330z" />
    <path fill="#EA4335" d="M9 3.580c1.320 0 2.510.45 3.440 1.350l2.580-2.590A9 9 0 0 0 .96 4.960l3 2.330C4.670 5.160 6.660 3.580 9 3.580z" />
  </svg>
);

// mode: in | up | reset
export default function SignIn({ email: startEmail = '', onDone }) {
  const [mode, setMode] = useState('in');
  const [name, setName] = useState('');
  const [email, setEmail] = useState(startEmail);
  const [password, setPassword] = useState('');
  const [sent, setSent] = useState(false);
  const { busy, error, setError, run } = useAction();
  useEffect(prepareSignIn, []);

  const go = (m) => {
    setMode(m);
    setError('');
    setSent(false);
  };
  const submit = (e) => {
    e.preventDefault();
    run(async () => {
      if (mode === 'reset') {
        await resetPassword(email.trim());
        setSent(true);
        return;
      }
      if (mode === 'up') await signUp(name.trim(), email.trim(), password);
      else await signIn(email.trim(), password);
      onDone?.();
    });
  };
  const action = { in: 'Sign in', up: 'Create account', reset: 'Send reset link' }[mode];

  return (
    <div className="signin">
      {mode !== 'reset' && (
        <>
          <button type="button" className="btn google" disabled={busy} onClick={() => run(async () => { await signInWithGoogle(); onDone?.(); })}>
            {GOOGLE}Continue with Google
          </button>
          <p className="or">or use your email</p>
        </>
      )}
      <form onSubmit={submit}>
        {mode === 'up' && (
          <Field label="Your name" value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" maxLength={60} pattern=".*\S.*" title="Your name" required />
        )}
        <Field label="Email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" required />
        {mode !== 'reset' && (
          <Field
            label={mode === 'up' ? 'Password (at least 8 characters)' : 'Password'}
            type="password" value={password} onChange={(e) => setPassword(e.target.value)}
            autoComplete={mode === 'up' ? 'new-password' : 'current-password'} minLength={mode === 'up' ? 8 : undefined} required
          />
        )}
        {error && <Problem>{error}</Problem>}
        {sent && <p className="good" role="status">If {email.trim()} has an account, a reset link is on its way. Check spam too.</p>}
        <button className="btn main" disabled={busy}>{busy ? 'One moment…' : action}</button>
      </form>
      <div className="links">
        {mode === 'in' && <button type="button" onClick={() => go('up')}>Create an account</button>}
        {mode === 'in' && <button type="button" onClick={() => go('reset')}>Forgot password?</button>}
        {mode !== 'in' && <button type="button" onClick={() => go('in')}>Back to sign in</button>}
      </div>
    </div>
  );
}

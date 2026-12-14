import { useEffect, useMemo, useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { FiMail, FiLock, FiEye, FiEyeOff, FiShield, FiSend, FiCheckCircle, FiZap } from 'react-icons/fi';
import { BrandMark } from '../components/Layout.jsx';
import { api } from '../lib/api.js';
import { useAuth } from '../context/AuthContext.jsx';

export default function LoginPage() {
  const { user, login } = useAuth();
  const navigate = useNavigate();
  const [providers, setProviders] = useState([]);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPw, setShowPw] = useState(false);
  const [provider, setProvider] = useState('auto');
  const [host, setHost] = useState('');
  const [port, setPort] = useState('587');
  const [secure, setSecure] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [testTo, setTestTo] = useState('');
  const [wantTest, setWantTest] = useState(false);

  useEffect(() => {
    api.providers().then((d) => setProviders(d.providers)).catch((e) => setError(e.message));
  }, []);

  const detected = useMemo(() => {
    const domain = email.split('@')[1]?.toLowerCase();
    return providers.find((p) => domain && p.domains.includes(domain))?.id || null;
  }, [email, providers]);

  const effective = provider === 'auto' ? detected : provider;
  const current = providers.find((p) => p.id === effective);

  if (user) return <Navigate to="/app" replace />;

  async function submit(e) {
    e.preventDefault();
    setError('');
    if (!effective) {
      setError('Choose your email provider from the list.');
      return;
    }
    setBusy(true);
    try {
      const d = await login({
        email: email.trim(),
        password,
        provider: effective,
        ...(effective === 'custom' ? { host, port: Number(port), secure } : {}),
        ...(wantTest && testTo.trim() ? { testTo: testTo.trim() } : {}),
      });
      if (d?.test && d.test.ok === false) sessionStorage.setItem('postbox_notice', d.test.error || 'Test email could not be sent.');
      navigate('/app');
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="login-page">
      <div className="login-intro">
        <div className="brand brand-lg">
          <span className="brand-mark" aria-hidden="true"><BrandMark size={40} /></span>
          <span className="brand-name">Postbox</span>
        </div>
        <h1>Send one email to a hundred people. Make each one feel personal.</h1>
        <p>
          Sign in with your own mailbox, pick or design a template, add your list from Excel, CSV, PDF or plain paste, and send
          within your daily limit.
        </p>
        <ul className="login-points">
          <li>Emails go out from your own address, so replies come straight to you.</li>
          <li>Your app password stays in server memory and is dropped when you log out.</li>
          <li>Every send is counted against a 24-hour limit (starts at 100, adjustable).</li>
        </ul>
      </div>

      <div className="envelope">
        <form className="login-card" onSubmit={submit}>
          <h2>Sign in to your mailbox</h2>

          <label className="field">
            <span>Email address</span>
            <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@gmail.com" autoComplete="email" required />
          </label>

          <label className="field">
            <span>App password</span>
            <div className="input-row">
              <input
                type={showPw ? 'text' : 'password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="16-character app password"
                autoComplete="current-password"
                required
              />
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => setShowPw((s) => !s)}>
                {showPw ? <FiEyeOff aria-label="Hide password" /> : <FiEye aria-label="Show password" />}
              </button>
            </div>
          </label>

          <label className="field">
            <span>Email provider</span>
            <select value={provider} onChange={(e) => setProvider(e.target.value)}>
              <option value="auto">
                {detected ? `Detected: ${providers.find((p) => p.id === detected)?.label}` : 'Detect from my email address'}
              </option>
              {providers.map((p) => (
                <option key={p.id} value={p.id}>{p.label}</option>
              ))}
            </select>
          </label>

          {effective === 'custom' && (
            <div className="grid-3">
              <label className="field span-2">
                <span>SMTP host</span>
                <input value={host} onChange={(e) => setHost(e.target.value)} placeholder="smtp.yourhost.com" required />
              </label>
              <label className="field">
                <span>Port</span>
                <input value={port} onChange={(e) => setPort(e.target.value)} inputMode="numeric" required />
              </label>
              <label className="check span-3">
                <input type="checkbox" checked={secure} onChange={(e) => setSecure(e.target.checked)} />
                <span>Use SSL (usually port 465)</span>
              </label>
            </div>
          )}

          {!effective && email.includes('@') && providers.length > 0 && (
            <p className="hint">We could not detect your provider from this address. Choose one from the list.</p>
          )}
          {current && (
            <div className="help-box">
              <strong>{current.label}</strong>
              <span>Starts at {current.dailyLimit} emails per day (provider allows about {current.providerMax}). You can change it later.</span>
              <span>{current.help}</span>
            </div>
          )}

          <label className="check">
            <input type="checkbox" checked={wantTest} onChange={(e) => setWantTest(e.target.checked)} />
            <span>Send a test email after sign-in to confirm everything works</span>
          </label>
          {wantTest && (
            <label className="field">
              <span>Send the test to</span>
              <input type="email" value={testTo} onChange={(e) => setTestTo(e.target.value)} placeholder="any email address" />
            </label>
          )}

          {error && <div className="alert alert-error" role="alert">{error}</div>}

          <button className="btn btn-primary btn-block" disabled={busy}>
            <FiLock aria-hidden="true" /> {busy ? 'Checking your mailbox…' : 'Sign in securely'}
          </button>
        </form>
      </div>
    </div>
  );
}

import { useState } from 'react';
import { FiShield, FiSend, FiCheckCircle, FiAlertTriangle, FiLock, FiKey, FiServer } from 'react-icons/fi';
import { api } from '../lib/api.js';
import { useAuth } from '../context/AuthContext.jsx';
import UsageMeter from '../components/UsageMeter.jsx';

const EMAIL_OK = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export default function AccountPage() {
  const { user, refreshUsage } = useAuth();
  const [check, setCheck] = useState(null); // { ok, text }
  const [checking, setChecking] = useState(false);
  const [to, setTo] = useState('');
  const [sending, setSending] = useState(false);
  const [testResult, setTestResult] = useState(null);

  async function verify() {
    setChecking(true);
    setCheck(null);
    try {
      const d = await api.verifyConnection();
      setCheck({ ok: true, text: `Connected to ${d.provider} as ${d.email} in ${d.ms} ms. Your app password works.` });
    } catch (e) {
      setCheck({ ok: false, text: e.message });
    } finally {
      setChecking(false);
    }
  }

  async function sendTest(e) {
    e.preventDefault();
    setSending(true);
    setTestResult(null);
    try {
      const d = await api.testEmail(to.trim());
      setTestResult({ ok: true, text: `Test email sent to ${d.to}. Ask them to check the inbox (and the spam folder).` });
      refreshUsage();
    } catch (err) {
      setTestResult({ ok: false, text: err.message });
    } finally {
      setSending(false);
    }
  }

  return (
    <div className="page">
      <header className="page-head">
        <div>
          <h1>Account & connection test</h1>
          <p className="muted">Make sure your email and app password work before you send to a list.</p>
        </div>
      </header>

      <div className="two-col">
        <div>
          <section className="card">
            <div className="card-head"><h2><FiShield aria-hidden="true" /> Connection</h2></div>
            <dl className="facts">
              <dt>Email</dt><dd>{user.email}</dd>
              <dt>Provider</dt><dd>{user.providerLabel}</dd>
              <dt>Daily limit</dt><dd>{user.dailyLimit} emails per 24 hours</dd>
            </dl>
            <button className="btn btn-primary" onClick={verify} disabled={checking}>
              <FiCheckCircle aria-hidden="true" /> {checking ? 'Checking…' : 'Check app password'}
            </button>
            <p className="muted small mt">Logs in to your mail server again and tells you if the app password is still accepted. Nothing is sent.</p>
            {check && (
              <div className={`alert ${check.ok ? 'alert-ok' : 'alert-error'} mt`} role="status">
                {check.ok ? <FiCheckCircle aria-hidden="true" /> : <FiAlertTriangle aria-hidden="true" />} <span>{check.text}</span>
              </div>
            )}
          </section>

          <section className="card">
            <div className="card-head"><h2><FiSend aria-hidden="true" /> Send a test email</h2></div>
            <p className="muted small">
              Type any email address (your own or a friend’s). A short test email is sent from <strong>{user.email}</strong>. If it arrives, everything works.
              It counts as 1 email in your daily limit.
            </p>
            <form className="stack" onSubmit={sendTest}>
              <label className="field">
                <span>Send the test to</span>
                <input type="email" value={to} onChange={(e) => setTo(e.target.value)} placeholder="friend@example.com" required />
              </label>
              <div className="row wrap">
                <button className="btn btn-primary" disabled={sending || !EMAIL_OK.test(to.trim())}>
                  <FiSend aria-hidden="true" /> {sending ? 'Sending…' : 'Send test email'}
                </button>
                <button type="button" className="btn btn-ghost" onClick={() => setTo(user.email)}>Use my own address</button>
              </div>
            </form>
            {testResult && (
              <div className={`alert ${testResult.ok ? 'alert-ok' : 'alert-error'} mt`} role="status">
                {testResult.ok ? <FiCheckCircle aria-hidden="true" /> : <FiAlertTriangle aria-hidden="true" />} <span>{testResult.text}</span>
              </div>
            )}
          </section>
        </div>

        <div>
          <section className="card">
            <div className="card-head"><h2>Daily limit</h2></div>
            <UsageMeter />
          </section>

          <section className="card">
            <div className="card-head"><h2><FiLock aria-hidden="true" /> How your data is protected</h2></div>
            <ul className="tick-list">
              <li><FiKey aria-hidden="true" /> The app password is only kept in server memory while you are logged in. It is never saved to disk or logged.</li>
              <li><FiShield aria-hidden="true" /> Five wrong passwords lock the account for 15 minutes.</li>
              <li><FiServer aria-hidden="true" /> Custom mail servers on private or internal addresses are blocked.</li>
              <li><FiLock aria-hidden="true" /> You are logged out after 60 minutes of inactivity, or when you close the tab.</li>
            </ul>
          </section>
        </div>
      </div>
    </div>
  );
}

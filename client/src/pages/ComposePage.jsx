import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../lib/api.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useCampaign } from '../context/CampaignContext.jsx';
import { useToast } from '../hooks/useToast.jsx';
import RecipientsPanel from '../components/RecipientsPanel.jsx';
import UsageMeter from '../components/UsageMeter.jsx';
import EmailPreview from '../components/EmailPreview.jsx';
import Modal from '../components/Modal.jsx';
import { downloadBlob, fmtDuration, SAMPLE_VARS } from '../lib/util.js';
import { ACTIVE, useSendJob, startJob, cancelJob, clearJob } from '../lib/sender.js';
import { reportCsv } from '../lib/csv.js';

const SPEEDS = [
  [500, 'Fast: 0.5 s between emails'],
  [2000, 'Normal: 2 s between emails'],
  [4000, 'Careful: 4 s between emails'],
  [8000, 'Very careful: 8 s between emails'],
];
const STATUS_TEXT = {
  queued: 'Starting…',
  running: 'Sending…',
  completed: 'Finished',
  cancelled: 'Stopped',
  stopped_limit: 'Stopped: provider limit reached',
  stopped_daily: 'Stopped: daily limit reached',
  stopped_errors: 'Stopped: too many errors',
  failed: 'Failed',
};

export default function ComposePage() {
  const { user, usage, refreshUsage } = useAuth();
  const c = useCampaign();
  const navigate = useNavigate();
  const [toastNode, toast] = useToast();

  const job = useSendJob();
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [testOpen, setTestOpen] = useState(false);
  const [testTo, setTestTo] = useState(user.email);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const recipients = c.recipientData.recipients;
  const count = recipients.length;
  const remaining = usage?.remaining ?? 0;
  const over = count > remaining;
  const sendCount = over && c.onLimit === 'partial' ? remaining : count;
  const running = job && ACTIVE.includes(job.status);

  const problems = [];
  if (!count) problems.push('Add at least one recipient');
  if (!c.subject.trim()) problems.push('Write a subject line');
  if (!c.doc.blocks.length) problems.push('The design is empty');
  if (remaining === 0) problems.push('Daily limit reached');
  else if (over && c.onLimit === 'block') problems.push(`${count - remaining} more than your limit allows`);

  const vars = useMemo(() => {
    const first = recipients[0]?.vars;
    return { ...SAMPLE_VARS, sender: c.fromName || SAMPLE_VARS.sender, ...(first || {}) };
  }, [recipients, c.fromName]);

  // Progress arrives after each batch; this keeps the elapsed time moving in between.
  const [, setTick] = useState(0);
  useEffect(() => {
    if (!running) return undefined;
    const timer = setInterval(() => setTick((n) => n + 1), 1000);
    return () => clearInterval(timer);
  }, [running]);

  async function startSend() {
    setConfirmOpen(false);
    setBusy(true);
    setError('');
    try {
      // Fresh numbers: emails sent from another tab or device count too.
      const u = (await api.usage()).usage;
      let toSend = recipients;
      let skipped = [];
      if (recipients.length > u.remaining) {
        if (c.onLimit === 'block' || u.remaining === 0) {
          throw new Error(
            u.remaining === 0
              ? `Daily limit reached (${u.used}/${u.limit}). You can send again when older emails leave the 24-hour window.`
              : `You are about to send ${recipients.length} emails but only ${u.remaining} are left in your daily limit (${u.limit}).`,
          );
        }
        toSend = recipients.slice(0, u.remaining);
        skipped = recipients.slice(u.remaining);
      }
      startJob({ doc: c.doc, subject: c.subject, fromName: c.fromName, replyTo: c.replyTo, recipients: toSend, skipped, delayMs: c.delayMs });
    } catch (e) {
      setError(e.message);
    } finally {
      refreshUsage();
      setBusy(false);
    }
  }

  async function sendTest() {
    setBusy(true);
    try {
      const d = await api.sendTest({ doc: c.doc, subject: c.subject || 'Test email', fromName: c.fromName, to: testTo });
      toast(`Test email sent to ${d.to}`);
      setTestOpen(false);
      refreshUsage();
    } catch (e) {
      toast(e.message, 'error');
    } finally {
      setBusy(false);
    }
  }

  function report() {
    downloadBlob(new Blob([reportCsv(job)], { type: 'text/csv;charset=utf-8' }), 'send-report.csv');
  }

  const finishedMs = job ? (job.finishedAt || Date.now()) - (job.startedAt || Date.now()) : 0;

  return (
    <div className="page">
      <header className="page-head">
        <div>
          <h1>Send emails</h1>
          <p className="muted">Add your list, check the design, then send within your daily limit.</p>
        </div>
      </header>

      <div className="compose">
        <div className="compose-main">
          <RecipientsPanel data={c.recipientData} onChange={c.setRecipientData} />

          <section className="card">
            <div className="card-head"><h2>2. Template</h2></div>
            <div className="tpl-current">
              <EmailPreview doc={c.doc} scale={0.3} height={620} vars={vars} lazy={false} />
              <div className="stack">
                <div>
                  <div className="tpl-name">{c.templateName}</div>
                  <div className="muted small">{c.doc.blocks.length} blocks</div>
                </div>
                <div className="row wrap">
                  <button className="btn btn-primary" onClick={() => navigate('/app/templates')}>Choose a template</button>
                  <button className="btn" onClick={() => navigate('/app/editor')}>Edit this design</button>
                </div>
                <p className="muted small">
                  Use <code className="var">{'{{name|there}}'}</code> in the design to insert each person's name. “there” is used when a name is missing.
                </p>
              </div>
            </div>
          </section>

          <section className="card">
            <div className="card-head"><h2>3. Message</h2></div>
            <div className="stack">
              <label className="field">
                <span>Subject</span>
                <input value={c.subject} onChange={(e) => c.setSubject(e.target.value)} placeholder="e.g. {{name|Hello}}, your invitation is inside" maxLength={200} />
              </label>
              <div className="grid-2">
                <label className="field">
                  <span>Sender name</span>
                  <input value={c.fromName} onChange={(e) => c.setFromName(e.target.value)} placeholder="Your name or company" maxLength={100} />
                </label>
                <label className="field">
                  <span>Reply-to (optional)</span>
                  <input type="email" value={c.replyTo} onChange={(e) => c.setReplyTo(e.target.value)} placeholder={user.email} />
                </label>
              </div>
              <label className="field">
                <span>Sending speed</span>
                <select value={c.delayMs} onChange={(e) => c.setDelayMs(Number(e.target.value))}>
                  {SPEEDS.map(([ms, label]) => (
                    <option key={ms} value={ms}>{label}</option>
                  ))}
                </select>
                <small className="muted">Slower is gentler on spam filters.</small>
              </label>
            </div>
          </section>
        </div>

        <aside className="compose-side">
          <section className="card sticky">
            <UsageMeter pending={running ? 0 : sendCount} />

            <hr className="sep" />

            {!job || !running ? (
              <div className="stack">
                <div className="summary">
                  <div><span className="muted">Recipients</span><strong>{count}</strong></div>
                  <div><span className="muted">Will be sent</span><strong>{sendCount}</strong></div>
                  <div><span className="muted">Takes about</span><strong>{fmtDuration(sendCount * c.delayMs)}</strong></div>
                </div>

                {over && remaining > 0 && (
                  <fieldset className="radio-group">
                    <legend>You have {count} recipients but only {remaining} left today.</legend>
                    <label className="check">
                      <input type="radio" name="onLimit" checked={c.onLimit === 'block'} onChange={() => c.setOnLimit('block')} />
                      <span>Don't send. I'll shorten the list.</span>
                    </label>
                    <label className="check">
                      <input type="radio" name="onLimit" checked={c.onLimit === 'partial'} onChange={() => c.setOnLimit('partial')} />
                      <span>Send to the first {remaining} only.</span>
                    </label>
                  </fieldset>
                )}

                {problems.length > 0 && (
                  <ul className="problems">
                    {problems.map((p) => <li key={p}>{p}</li>)}
                  </ul>
                )}
                {error && <div className="alert alert-error" role="alert">{error}</div>}

                <button className="btn btn-primary btn-block" disabled={problems.length > 0 || busy} onClick={() => setConfirmOpen(true)}>
                  {busy ? 'Starting…' : `Send to ${sendCount} ${sendCount === 1 ? 'person' : 'people'}`}
                </button>
                <button className="btn btn-block" disabled={busy || remaining < 1} onClick={() => setTestOpen(true)}>
                  Send a test email
                </button>
              </div>
            ) : null}

            {job && (
              <div className={`job ${running ? 'job-running' : ''}`}>
                <div className="job-head">
                  <strong>{STATUS_TEXT[job.status] || job.status}</strong>
                  <span className="muted small">{fmtDuration(finishedMs)}</span>
                </div>
                <div className="bar bar-lg">
                  <div className="bar-fill bar-ok" style={{ width: `${((job.sent + job.failed + job.skipped) / Math.max(1, job.total)) * 100}%` }} />
                </div>
                <div className="summary">
                  <div><span className="muted">Sent</span><strong>{job.sent}</strong></div>
                  <div><span className="muted">Failed</span><strong>{job.failed}</strong></div>
                  <div><span className="muted">Not sent</span><strong>{job.skipped}</strong></div>
                </div>
                {job.stopping && <div className="alert alert-warn">Stopping after the emails already on their way…</div>}
                {running && !job.stopping && <p className="muted small">Keep this tab open until sending finishes. You can use other pages of the app meanwhile.</p>}
                {job.message && <div className="alert alert-warn">{job.message}</div>}
                {job.failures.length > 0 && (
                  <details className="small">
                    <summary>Why did {job.failed} fail?</summary>
                    <ul className="fail-list">
                      {job.failures.slice(0, 10).map((f) => (
                        <li key={f.email}><strong>{f.email}</strong><br />{f.error}</li>
                      ))}
                    </ul>
                  </details>
                )}
                <div className="row wrap">
                  {running && <button className="btn btn-danger btn-sm" disabled={job.stopping} onClick={cancelJob}>Stop sending</button>}
                  {!running && <button className="btn btn-sm" onClick={report}>Download report (CSV)</button>}
                  {!running && (
                    <button className="btn btn-ghost btn-sm" onClick={clearJob}>
                      Dismiss
                    </button>
                  )}
                </div>
              </div>
            )}
          </section>
        </aside>
      </div>

      {confirmOpen && (
        <Modal
          title="Send this campaign?"
          onClose={() => setConfirmOpen(false)}
          actions={
            <>
              <button className="btn" onClick={() => setConfirmOpen(false)}>Cancel</button>
              <button className="btn btn-primary" onClick={startSend}>Send {sendCount} emails</button>
            </>
          }
        >
          <dl className="facts">
            <dt>From</dt><dd>{c.fromName ? `${c.fromName} <${user.email}>` : user.email}</dd>
            <dt>Subject</dt><dd>{c.subject}</dd>
            <dt>Template</dt><dd>{c.templateName}</dd>
            <dt>Recipients</dt><dd>{sendCount} of {count}</dd>
            <dt>Duration</dt><dd>about {fmtDuration(sendCount * c.delayMs)}</dd>
          </dl>
          <p className="muted small">Sending runs from this browser tab: keep it open until it finishes. You can stop it any time.</p>
        </Modal>
      )}

      {testOpen && (
        <Modal
          title="Send a test email"
          onClose={() => setTestOpen(false)}
          actions={
            <>
              <button className="btn" onClick={() => setTestOpen(false)}>Cancel</button>
              <button className="btn btn-primary" disabled={busy || !testTo} onClick={sendTest}>Send test</button>
            </>
          }
        >
          <label className="field">
            <span>Send to</span>
            <input type="email" value={testTo} onChange={(e) => setTestTo(e.target.value)} />
          </label>
          <p className="muted small">The test uses sample data ({'{{name}}'} becomes “Test User”) and counts as 1 email in your limit.</p>
        </Modal>
      )}

      {toastNode}
    </div>
  );
}

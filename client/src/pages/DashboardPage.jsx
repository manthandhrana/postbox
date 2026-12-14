import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { FiSend, FiLayout, FiEdit3, FiMail, FiTrendingUp, FiCheckCircle, FiClock, FiUsers, FiShield, FiArrowRight, FiRefreshCw } from 'react-icons/fi';
import { api } from '../lib/api.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useCampaign } from '../context/CampaignContext.jsx';
import UsageMeter from '../components/UsageMeter.jsx';
import { ACTIVE, useSendJob } from '../lib/sender.js';

const STATUS = {
  completed: ['Finished', 'chip-ok'],
  running: ['Sending', 'chip-info'],
  queued: ['Starting', 'chip-info'],
  cancelled: ['Stopped', 'chip-warn'],
  stopped_limit: ['Limit reached', 'chip-warn'],
  stopped_daily: ['Daily limit', 'chip-warn'],
  stopped_errors: ['Errors', 'chip-bad'],
  failed: ['Failed', 'chip-bad'],
};

const dayLabel = (iso) => new Date(`${iso}T00:00:00`).toLocaleDateString(undefined, { day: 'numeric', month: 'short' });
const when = (ts) => (ts ? new Date(ts).toLocaleString(undefined, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : '');

function Kpi({ icon: Icon, label, value, hint, tone = 'blue' }) {
  return (
    <div className={`kpi kpi-${tone}`}>
      <span className="kpi-icon" aria-hidden="true"><Icon /></span>
      <div>
        <div className="kpi-label">{label}</div>
        <div className="kpi-value">{value}</div>
        {hint && <div className="kpi-hint">{hint}</div>}
      </div>
    </div>
  );
}

// 14-day bar chart drawn with plain SVG (no chart library needed).
function SentChart({ daily }) {
  const max = Math.max(5, ...daily.map((d) => d.sent));
  const W = 560;
  const H = 170;
  const pad = { l: 30, r: 6, t: 10, b: 26 };
  const bw = (W - pad.l - pad.r) / daily.length;
  const ticks = [0, Math.round(max / 2), max];
  return (
    <svg className="chart" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`Emails sent per day, last ${daily.length} days`}>
      {ticks.map((t) => {
        const y = pad.t + (H - pad.t - pad.b) * (1 - t / max);
        return (
          <g key={t}>
            <line x1={pad.l} x2={W - pad.r} y1={y} y2={y} className="chart-grid" />
            <text x={pad.l - 6} y={y + 4} textAnchor="end" className="chart-axis">{t}</text>
          </g>
        );
      })}
      {daily.map((d, i) => {
        const h = (H - pad.t - pad.b) * (d.sent / max);
        const x = pad.l + i * bw + bw * 0.18;
        const y = H - pad.b - h;
        return (
          <g key={d.date}>
            <rect x={x} y={d.sent ? y : H - pad.b - 2} width={bw * 0.64} height={d.sent ? h : 2} rx="3" className={d.sent ? 'chart-bar' : 'chart-bar chart-bar-empty'}>
              <title>{`${dayLabel(d.date)}: ${d.sent} sent`}</title>
            </rect>
            {(i % 2 === 1 || daily.length < 8) && (
              <text x={x + bw * 0.32} y={H - 8} textAnchor="middle" className="chart-axis">{dayLabel(d.date)}</text>
            )}
          </g>
        );
      })}
    </svg>
  );
}

export default function DashboardPage() {
  const { user } = useAuth();
  const c = useCampaign();
  const navigate = useNavigate();
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const job = useSendJob();
  const activeJob = job && ACTIVE.includes(job.status) ? job : null;
  const [notice] = useState(() => {
    try {
      const n = sessionStorage.getItem('postbox_notice');
      sessionStorage.removeItem('postbox_notice');
      return n || '';
    } catch { return ''; }
  });

  const load = useCallback(() => {
    setError('');
    api.dashboard().then(setData).catch((e) => setError(e.message));
  }, []);
  useEffect(load, [load]);

  const hour = new Date().getHours();
  const greeting = hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening';
  const s = data?.stats;

  return (
    <div className="page">
      <header className="page-head">
        <div>
          <h1>{greeting} 👋</h1>
          <p className="muted">Here is how {user.email} is doing.</p>
        </div>
        <div className="row">
          <button className="btn" onClick={load} aria-label="Refresh dashboard"><FiRefreshCw aria-hidden="true" /> Refresh</button>
          <button className="btn btn-primary" onClick={() => navigate('/app/compose')}><FiSend aria-hidden="true" /> New campaign</button>
        </div>
      </header>

      {error && <div className="alert alert-error" role="alert">{error}</div>}
      {notice && <div className="alert alert-error" role="alert">Signed in, but the test email failed: {notice}</div>}

      {activeJob && (
        <Link to="/app/compose" className="banner banner-info">
          <FiClock aria-hidden="true" />
          <span>
            A campaign is sending now: <strong>{activeJob.sent}</strong> of {activeJob.total} sent. Open it to watch progress.
          </span>
          <FiArrowRight aria-hidden="true" />
        </Link>
      )}

      <section className="kpis" aria-label="Key numbers">
        <Kpi icon={FiMail} tone="blue" label="Sent in last 24 hours" value={data ? data.usage.used : '–'} hint={data ? `of ${data.usage.limit} allowed` : ''} />
        <Kpi icon={FiTrendingUp} tone="violet" label="Sent in last 7 days" value={s ? s.last7 : '–'} hint={s ? `${s.totalSent} all time` : ''} />
        <Kpi icon={FiCheckCircle} tone="green" label="Delivery success" value={s ? (s.successRate === null ? '–' : `${s.successRate}%`) : '–'} hint={s ? `${s.campaignCount} campaigns` : ''} />
        <Kpi icon={FiUsers} tone="amber" label="Templates ready" value={data ? data.templates.total : '–'} hint={data ? `${data.templates.custom} of your own` : ''} />
      </section>

      <div className="dash-grid">
        <section className="card">
          <div className="card-head">
            <h2>Emails sent, last 14 days</h2>
            {s && <span className="muted small">{s.daily.reduce((a, d) => a + d.sent, 0)} total</span>}
          </div>
          {s ? <SentChart daily={s.daily} /> : <div className="skeleton" style={{ height: 170 }} />}
        </section>

        <section className="card">
          <div className="card-head"><h2>Daily limit</h2></div>
          <UsageMeter />
          {data && (
            <p className="muted small mt">
              {data.user.providerLabel} usually allows about {data.user.providerMax} emails per day. Your limit is set to {data.user.dailyLimit} to keep
              your account safe. Raise it slowly as your sender reputation grows.
            </p>
          )}
        </section>
      </div>

      <div className="dash-grid dash-grid-2">
        <section className="card">
          <div className="card-head">
            <h2>Recent campaigns</h2>
          </div>
          {!s ? (
            <div className="skeleton" style={{ height: 120 }} />
          ) : s.campaigns.length === 0 ? (
            <div className="empty-mini">
              <p>No campaigns yet.</p>
              <button className="btn btn-primary btn-sm" onClick={() => navigate('/app/templates')}>Pick a template to start</button>
            </div>
          ) : (
            <div className="table-wrap table-wrap-flat">
              <table className="table">
                <thead>
                  <tr><th>Subject</th><th>Status</th><th className="num">Sent</th><th className="num">Failed</th><th>Finished</th></tr>
                </thead>
                <tbody>
                  {s.campaigns.map((cp) => {
                    const [label, cls] = STATUS[cp.status] || [cp.status, ''];
                    return (
                      <tr key={cp.id}>
                        <td className="clip" title={cp.subject}>{cp.subject || '(no subject)'}</td>
                        <td><span className={`chip ${cls}`}>{label}</span></td>
                        <td className="num">{cp.sent}/{cp.total}</td>
                        <td className="num">{cp.failed || '–'}</td>
                        <td className="muted small">{when(cp.finishedAt)}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <section className="card">
          <div className="card-head"><h2>Quick actions</h2></div>
          <div className="actions">
            <Link className="action" to="/app/templates"><span className="action-icon"><FiLayout /></span><span><strong>Browse 48 templates</strong><small>Professional designs you can edit</small></span><FiArrowRight /></Link>
            <button
              className="action"
              onClick={() => {
                c.newDesign();
                navigate('/app/editor');
              }}
            >
              <span className="action-icon"><FiEdit3 /></span><span><strong>Design from scratch</strong><small>Drag-and-drop editor with icons</small></span><FiArrowRight />
            </button>
            <Link className="action" to="/app/account"><span className="action-icon"><FiShield /></span><span><strong>Test my connection</strong><small>Check the app password and send a test</small></span><FiArrowRight /></Link>
          </div>
        </section>
      </div>
    </div>
  );
}

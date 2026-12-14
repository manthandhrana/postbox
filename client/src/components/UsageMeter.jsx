import { useState } from 'react';
import { useAuth } from '../context/AuthContext.jsx';
import { fmtResets } from '../lib/util.js';

export default function UsageMeter({ pending = 0 }) {
  const { usage, changeLimit } = useAuth();
  const [editing, setEditing] = useState(false);
  const [value, setValue] = useState('');
  const [error, setError] = useState('');
  if (!usage) return null;

  const usedPct = Math.min(100, (usage.used / usage.limit) * 100);
  const pendingPct = Math.min(100 - usedPct, (Math.min(pending, usage.remaining) / usage.limit) * 100);
  const over = pending > usage.remaining;

  async function save() {
    setError('');
    try {
      await changeLimit(Number(value));
      setEditing(false);
    } catch (e) {
      setError(e.message);
    }
  }

  return (
    <div className="meter">
      <div className="meter-top">
        <div>
          <div className="meter-big">{usage.remaining}</div>
          <div className="muted small">emails left in your 24-hour limit</div>
        </div>
        <div className="meter-side">
          <strong>{usage.used}</strong> / {usage.limit} used
        </div>
      </div>
      <div className="bar bar-lg" aria-label="Daily limit usage">
        <div className={`bar-fill ${usedPct >= 90 ? 'bar-hot' : ''}`} style={{ width: `${usedPct}%` }} />
        <div className={`bar-fill bar-pending ${over ? 'bar-hot' : ''}`} style={{ width: `${pendingPct}%` }} />
      </div>
      {usage.resetsAt && <div className="muted tiny">Oldest sends leave the window {fmtResets(usage.resetsAt)}.</div>}

      {editing ? (
        <div className="row mt">
          <input type="number" min="1" value={value} onChange={(e) => setValue(e.target.value)} aria-label="Daily limit" />
          <button className="btn btn-sm btn-primary" onClick={save}>Save</button>
          <button className="btn btn-sm btn-ghost" onClick={() => setEditing(false)}>Cancel</button>
        </div>
      ) : (
        <button
          className="link small mt"
          onClick={() => {
            setValue(String(usage.limit));
            setEditing(true);
          }}
        >
          Change daily limit
        </button>
      )}
      {error && <div className="alert alert-error mt">{error}</div>}
    </div>
  );
}

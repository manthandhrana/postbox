import { useRef, useState } from 'react';
import { api } from '../lib/api.js';

const ACCEPT = '.csv,.tsv,.txt,.xlsx,.pdf,.json';

// Merge a freshly parsed batch into the existing list (case-insensitive de-duplication).
function merge(prev, next) {
  const map = new Map(prev.recipients.map((r) => [r.email, r]));
  let dup = prev.duplicates + next.duplicates;
  for (const r of next.recipients) {
    if (map.has(r.email)) dup++;
    else map.set(r.email, r);
  }
  return {
    recipients: [...map.values()],
    invalid: [...prev.invalid, ...next.invalid],
    duplicates: dup,
    columns: [...new Set([...prev.columns, ...next.columns])],
  };
}

export default function RecipientsPanel({ data, onChange }) {
  const [tab, setTab] = useState('paste');
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [drag, setDrag] = useState(false);
  const fileRef = useRef(null);

  async function parse(fd, label) {
    setBusy(true);
    setError('');
    setNotice('');
    try {
      const result = await api.parseRecipients(fd);
      onChange(merge(data, result));
      setNotice(
        result.recipients.length
          ? `Added ${result.recipients.length} email${result.recipients.length === 1 ? '' : 's'} from ${label}.`
          : `No valid email addresses found in ${label}.`,
      );
      return true;
    } catch (e) {
      setError(e.message);
      return false;
    } finally {
      setBusy(false);
    }
  }

  async function addText() {
    const fd = new FormData();
    fd.append('text', text);
    if (await parse(fd, 'the pasted text')) setText('');
  }

  async function addFiles(files) {
    if (!files.length) return;
    const fd = new FormData();
    Array.from(files).forEach((f) => fd.append('files', f));
    await parse(fd, files.length === 1 ? files[0].name : `${files.length} files`);
    if (fileRef.current) fileRef.current.value = '';
  }

  const remove = (email) => onChange({ ...data, recipients: data.recipients.filter((r) => r.email !== email) });
  const clear = () => onChange({ recipients: [], invalid: [], duplicates: 0, columns: [] });
  const shown = data.recipients.slice(0, 100);

  return (
    <section className="card">
      <div className="card-head">
        <h2>1. Who gets this email?</h2>
        {data.recipients.length > 0 && (
          <button className="btn btn-ghost btn-sm" onClick={clear}>Clear list</button>
        )}
      </div>

      <div className="tabs" role="tablist">
        <button role="tab" aria-selected={tab === 'paste'} className={`tab ${tab === 'paste' ? 'active' : ''}`} onClick={() => setTab('paste')}>Paste emails</button>
        <button role="tab" aria-selected={tab === 'file'} className={`tab ${tab === 'file' ? 'active' : ''}`} onClick={() => setTab('file')}>Upload a file</button>
      </div>

      {tab === 'paste' ? (
        <div className="stack">
          <textarea
            rows={5}
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder={'One per line, or separated by commas:\naarav@example.com\nMeera Rao <meera@example.com>\nrahul@example.com, priya@example.com'}
          />
          <div className="row">
            <button className="btn btn-primary" onClick={addText} disabled={busy || !text.trim()}>
              {busy ? 'Reading…' : 'Add to list'}
            </button>
            <span className="muted small">Name columns work too: “Name, email” on each line.</span>
          </div>
        </div>
      ) : (
        <div
          className={`dropzone ${drag ? 'drag' : ''}`}
          onDragOver={(e) => {
            e.preventDefault();
            setDrag(true);
          }}
          onDragLeave={() => setDrag(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDrag(false);
            addFiles(e.dataTransfer.files);
          }}
        >
          <p><strong>Drop files here</strong> or</p>
          <button className="btn" onClick={() => fileRef.current?.click()} disabled={busy}>
            {busy ? 'Reading…' : 'Choose files'}
          </button>
          <input ref={fileRef} type="file" accept={ACCEPT} multiple hidden onChange={(e) => addFiles(e.target.files)} />
          <p className="muted small">
            Excel (.xlsx), CSV, PDF, TXT or JSON. With a header row (Name, Email, Company…) every column becomes a
            variable you can use in the email, like {'{{company}}'}.
          </p>
        </div>
      )}

      {error && <div className="alert alert-error" role="alert">{error}</div>}
      {notice && !error && <div className="alert alert-info">{notice}</div>}

      {(data.recipients.length > 0 || data.invalid.length > 0) && (
        <>
          <div className="chips">
            <span className="chip chip-ok">{data.recipients.length} valid</span>
            {data.duplicates > 0 && <span className="chip">{data.duplicates} duplicates removed</span>}
            {data.invalid.length > 0 && <span className="chip chip-bad">{data.invalid.length} invalid skipped</span>}
          </div>

          {data.columns.length > 0 && (
            <p className="muted small">
              Personalisation fields found:{' '}
              {data.columns.map((c) => (
                <code key={c} className="var">{`{{${c}}}`}</code>
              ))}
            </p>
          )}

          {data.invalid.length > 0 && (
            <details className="small">
              <summary>Show invalid entries</summary>
              <div className="invalid-list">{data.invalid.slice(0, 50).join(', ')}{data.invalid.length > 50 ? ' …' : ''}</div>
            </details>
          )}

          {data.recipients.length > 0 && (
            <div className="table-wrap">
              <table className="table">
                <thead>
                  <tr><th>Email</th><th>Name</th><th aria-label="Remove" /></tr>
                </thead>
                <tbody>
                  {shown.map((r) => (
                    <tr key={r.email}>
                      <td>{r.email}</td>
                      <td className="muted">{r.vars.name || ''}</td>
                      <td className="cell-end">
                        <button className="icon-btn" onClick={() => remove(r.email)} aria-label={`Remove ${r.email}`}>✕</button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {data.recipients.length > shown.length && (
                <div className="muted small pad">…and {data.recipients.length - shown.length} more</div>
              )}
            </div>
          )}
        </>
      )}
    </section>
  );
}

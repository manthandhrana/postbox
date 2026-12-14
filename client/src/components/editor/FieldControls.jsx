import { useRef, useState } from 'react';
import { FiImage, FiSmile, FiUpload, FiTrash2, FiPlus, FiArrowUp, FiArrowDown, FiX } from 'react-icons/fi';
import { api, assetUrl } from '../../lib/api.js';
import IconPicker from './IconPicker.jsx';

// Generic form controls driven by the specs in lib/blockSpecs.js.
// <Field spec={...} value={...} onChange={(v) => ...} vars={['name','email']} />

const toHex = (v) => {
  const s = String(v || '').trim();
  if (/^#[0-9a-f]{6}$/i.test(s)) return s;
  if (/^#[0-9a-f]{3}$/i.test(s)) return `#${s[1]}${s[1]}${s[2]}${s[2]}${s[3]}${s[3]}`;
  return '#000000';
};

function ColorControl({ spec, value, onChange }) {
  return (
    <div className="color-row">
      <input type="color" value={toHex(value)} onChange={(e) => onChange(e.target.value)} aria-label={spec.label} />
      <input
        type="text"
        value={value || ''}
        placeholder={spec.allowEmpty ? 'Automatic' : '#000000'}
        onChange={(e) => onChange(e.target.value)}
        spellCheck={false}
      />
      {spec.allowEmpty && value ? (
        <button type="button" className="btn btn-ghost btn-sm" onClick={() => onChange('')}>Auto</button>
      ) : null}
    </div>
  );
}

function AlignControl({ value, onChange }) {
  return (
    <div className="seg" role="group" aria-label="Alignment">
      {[['left', 'Left'], ['center', 'Center'], ['right', 'Right']].map(([v, label]) => (
        <button key={v} type="button" className={value === v ? 'on' : ''} aria-pressed={value === v} onClick={() => onChange(v)}>
          {label}
        </button>
      ))}
    </div>
  );
}

function ImageControl({ value, onChange, icons = false }) {
  const fileRef = useRef(null);
  const [busy, setBusy] = useState(false);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [error, setError] = useState('');

  async function upload(file) {
    if (!file) return;
    setBusy(true);
    setError('');
    try {
      const d = await api.uploadImage(file);
      onChange(assetUrl(d.url));
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
      if (fileRef.current) fileRef.current.value = '';
    }
  }

  return (
    <div className="stack-sm">
      <input type="text" value={value || ''} placeholder="Paste an image link (https://…)" onChange={(e) => onChange(e.target.value)} spellCheck={false} />
      <div className="row wrap">
        <button type="button" className="btn btn-sm" disabled={busy} onClick={() => fileRef.current?.click()}>
          <FiUpload aria-hidden="true" /> {busy ? 'Uploading…' : 'Upload'}
        </button>
        {icons && (
          <button type="button" className="btn btn-sm" onClick={() => setPickerOpen(true)}>
            <FiSmile aria-hidden="true" /> Icon library
          </button>
        )}
        {value ? <button type="button" className="btn btn-ghost btn-sm" onClick={() => onChange('')} aria-label="Remove image"><FiTrash2 aria-hidden="true" /></button> : null}
        <input ref={fileRef} type="file" accept="image/png,image/jpeg,image/gif,image/webp" hidden onChange={(e) => upload(e.target.files?.[0])} />
      </div>
      {value ? <img className="img-thumb" src={value} alt="" onError={(e) => (e.currentTarget.style.display = 'none')} onLoad={(e) => (e.currentTarget.style.display = '')} /> : null}
      {error ? <div className="alert alert-error">{error}</div> : null}
      {pickerOpen && (
        <IconPicker
          onClose={() => setPickerOpen(false)}
          onPick={(url) => {
            onChange(url);
            setPickerOpen(false);
          }}
        />
      )}
    </div>
  );
}

function VarChips({ vars, value, onChange }) {
  if (!vars?.length) return null;
  return (
    <div className="var-chips" aria-label="Insert a personalisation field">
      <span className="muted tiny">Insert:</span>
      {vars.map((v) => (
        <button key={v} type="button" className="var-chip" onClick={() => onChange(`${value || ''}{{${v}}}`)}>
          {`{{${v}}}`}
        </button>
      ))}
    </div>
  );
}

function ArrayControl({ spec, value, onChange, vars }) {
  const list = Array.isArray(value) ? value : [];
  const set = (next) => onChange(next);
  const patch = (i, key, v) => set(list.map((it, idx) => (idx === i ? { ...it, [key]: v } : it)));
  const move = (i, dir) => {
    const j = i + dir;
    if (j < 0 || j >= list.length) return;
    const next = [...list];
    [next[i], next[j]] = [next[j], next[i]];
    set(next);
  };
  return (
    <div className="stack-sm">
      {list.map((item, i) => (
        <div className="array-item" key={i}>
          <div className="array-item-head">
            <strong className="small">#{i + 1}</strong>
            <div className="row">
              <button type="button" className="icon-btn" onClick={() => move(i, -1)} disabled={i === 0} aria-label="Move up"><FiArrowUp /></button>
              <button type="button" className="icon-btn" onClick={() => move(i, 1)} disabled={i === list.length - 1} aria-label="Move down"><FiArrowDown /></button>
              <button type="button" className="icon-btn" onClick={() => set(list.filter((_, idx) => idx !== i))} aria-label="Remove item"><FiX /></button>
            </div>
          </div>
          {spec.itemFields.map((f) => (
            <Field key={f.key} spec={f} value={item[f.key]} vars={vars} onChange={(v) => patch(i, f.key, v)} />
          ))}
        </div>
      ))}
      {list.length < (spec.max || 20) && (
        <button type="button" className="btn btn-sm" onClick={() => set([...list, { ...spec.newItem }])}><FiPlus aria-hidden="true" /> Add</button>
      )}
    </div>
  );
}

export function Field({ spec, value, onChange, vars }) {
  const { kind, label, hint } = spec;

  if (kind === 'boolean') {
    return (
      <label className="check">
        <input type="checkbox" checked={Boolean(value)} onChange={(e) => onChange(e.target.checked)} />
        <span>{label}</span>
      </label>
    );
  }

  let control;
  switch (kind) {
    case 'textarea':
      control = (
        <>
          <textarea className={spec.mono ? 'mono' : ''} rows={spec.rows || 4} value={value ?? ''} onChange={(e) => onChange(e.target.value)} spellCheck={!spec.mono} />
          {!spec.mono && <VarChips vars={vars} value={value} onChange={onChange} />}
        </>
      );
      break;
    case 'number':
      control = (
        <input
          type="number"
          min={spec.min}
          max={spec.max}
          step={spec.step || 1}
          value={value ?? ''}
          onChange={(e) => onChange(e.target.value === '' ? '' : Number(e.target.value))}
        />
      );
      break;
    case 'color':
      control = <ColorControl spec={spec} value={value} onChange={onChange} />;
      break;
    case 'select':
      control = (
        <select value={value ?? ''} onChange={(e) => onChange(spec.number ? Number(e.target.value) : e.target.value)}>
          {spec.options.map(([v, l]) => (
            <option key={v} value={v}>{l}</option>
          ))}
        </select>
      );
      break;
    case 'align':
      control = <AlignControl value={value} onChange={onChange} />;
      break;
    case 'image':
      control = <ImageControl value={value} onChange={onChange} icons={spec.icons} />;
      break;
    case 'array':
      control = <ArrayControl spec={spec} value={value} onChange={onChange} vars={vars} />;
      break;
    default:
      control = <input type="text" value={value ?? ''} onChange={(e) => onChange(e.target.value)} spellCheck={false} />;
  }

  // Image and array controls contain several buttons, so a <label> would swallow their clicks.
  const Wrapper = kind === 'image' || kind === 'array' || kind === 'align' ? 'div' : 'label';
  return (
    <Wrapper className="field">
      <span>{label}</span>
      {control}
      {hint ? <small className="muted">{hint}</small> : null}
    </Wrapper>
  );
}

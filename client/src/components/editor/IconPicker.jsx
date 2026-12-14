import { createElement, useEffect, useMemo, useState } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { FiSearch } from 'react-icons/fi';
import Modal from '../Modal.jsx';
import { api, assetUrl } from '../../lib/api.js';

// Icon libraries from react-icons. Each one is loaded only when its tab is opened (they are large).
const SETS = [
  { id: 'fi', label: 'Feather', prefix: 'Fi', load: () => import('react-icons/fi') },
  { id: 'lu', label: 'Lucide', prefix: 'Lu', load: () => import('react-icons/lu') },
  { id: 'fa', label: 'Font Awesome', prefix: 'Fa', load: () => import('react-icons/fa') },
  { id: 'md', label: 'Material', prefix: 'Md', load: () => import('react-icons/md') },
  { id: 'bs', label: 'Bootstrap', prefix: 'Bs', load: () => import('react-icons/bs') },
  { id: 'ri', label: 'Remix', prefix: 'Ri', load: () => import('react-icons/ri') },
];
const SHOW = 160;
const SWATCHES = ['#2563eb', '#4f46e5', '#7c3aed', '#db2777', '#e11d48', '#ea580c', '#d97706', '#059669', '#0d9488', '#0f172a', '#6b7280', '#ffffff'];

// Email apps cannot show inline SVG, so the chosen icon is drawn to a PNG and uploaded like any other image.
export async function iconToPngFile(Icon, color, name) {
  let svg = renderToStaticMarkup(createElement(Icon, { size: 256 }));
  if (!svg.includes('xmlns=')) svg = svg.replace('<svg', '<svg xmlns="http://www.w3.org/2000/svg"');
  svg = svg.replace(/currentColor/g, color);
  const url = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml;charset=utf-8' }));
  try {
    const img = new Image();
    await new Promise((resolve, reject) => {
      img.onload = resolve;
      img.onerror = () => reject(new Error('This icon could not be drawn. Try another one.'));
      img.src = url;
    });
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 256;
    canvas.getContext('2d').drawImage(img, 0, 0, 256, 256);
    const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/png'));
    if (!blob) throw new Error('Could not create the icon image.');
    return new File([blob], `${name}.png`, { type: 'image/png' });
  } finally {
    URL.revokeObjectURL(url);
  }
}

export default function IconPicker({ onPick, onClose, initialColor = '#2563eb' }) {
  const [setId, setSetId] = useState('fi');
  const [mod, setMod] = useState(null);
  const [loadError, setLoadError] = useState('');
  const [query, setQuery] = useState('');
  const [color, setColor] = useState(initialColor);
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');

  const set = SETS.find((s) => s.id === setId);

  useEffect(() => {
    let alive = true;
    setMod(null);
    setLoadError('');
    set.load().then(
      (m) => alive && setMod(m),
      () => alive && setLoadError('Could not load this icon set.'),
    );
    return () => {
      alive = false;
    };
  }, [set]);

  const names = useMemo(() => {
    if (!mod) return [];
    const q = query.trim().toLowerCase().replace(/\s+/g, '');
    return Object.keys(mod)
      .filter((k) => k.startsWith(set.prefix) && typeof mod[k] === 'function')
      .filter((k) => !q || k.slice(set.prefix.length).toLowerCase().includes(q));
  }, [mod, query, set]);

  async function choose(name) {
    setBusy(name);
    setError('');
    try {
      const file = await iconToPngFile(mod[name], color, name.toLowerCase());
      const d = await api.uploadImage(file);
      onPick(assetUrl(d.url), name);
    } catch (e) {
      setError(e.message);
      setBusy('');
    }
  }

  return (
    <Modal title="Choose an icon" onClose={onClose} wide>
      <div className="icon-picker">
        <div className="tabs" role="tablist" aria-label="Icon libraries">
          {SETS.map((s) => (
            <button key={s.id} role="tab" aria-selected={s.id === setId} className={`tab ${s.id === setId ? 'active' : ''}`} onClick={() => setSetId(s.id)}>
              {s.label}
            </button>
          ))}
        </div>

        <div className="icon-tools">
          <label className="search-box">
            <FiSearch aria-hidden="true" />
            <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search icons: mail, phone, star, cart…" autoFocus />
          </label>
          <div className="swatches" role="group" aria-label="Icon color">
            {SWATCHES.map((c) => (
              <button key={c} type="button" className={`swatch ${color === c ? 'on' : ''}`} style={{ background: c }} onClick={() => setColor(c)} aria-label={`Color ${c}`} />
            ))}
            <input type="color" value={/^#[0-9a-f]{6}$/i.test(color) ? color : '#2563eb'} onChange={(e) => setColor(e.target.value)} aria-label="Custom color" />
          </div>
        </div>

        {error && <div className="alert alert-error">{error}</div>}
        {loadError && <div className="alert alert-error">{loadError}</div>}
        {!mod && !loadError && <p className="muted">Loading icons…</p>}

        {mod && (
          <>
            <p className="muted small">
              {names.length} icons{names.length > SHOW ? `, showing the first ${SHOW}. Type to narrow down.` : ''}. The icon is saved as a picture, so it
              shows in every email app.
            </p>
            <div className="icon-grid">
              {names.slice(0, SHOW).map((n) => (
                <button key={n} type="button" className="icon-cell" disabled={Boolean(busy)} onClick={() => choose(n)} title={n.slice(set.prefix.length)}>
                  {createElement(mod[n], { size: 26, color })}
                  <span>{busy === n ? 'Adding…' : n.slice(set.prefix.length)}</span>
                </button>
              ))}
            </div>
            {!names.length && <p className="muted">No icons match “{query}”.</p>}
          </>
        )}
      </div>
    </Modal>
  );
}

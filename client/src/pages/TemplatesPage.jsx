import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../lib/api.js';
import { useCampaign } from '../context/CampaignContext.jsx';
import { useTemplates, clearTemplateCache } from '../hooks/useTemplates.js';
import { useToast } from '../hooks/useToast.jsx';
import EmailPreview from '../components/EmailPreview.jsx';
import PreviewModal from '../components/PreviewModal.jsx';
import { SAMPLE_VARS } from '../lib/util.js';

export default function TemplatesPage() {
  const { data, loading, error, reload } = useTemplates();
  const c = useCampaign();
  const navigate = useNavigate();
  const [toastNode, toast] = useToast();
  const [category, setCategory] = useState('all');
  const [query, setQuery] = useState('');
  const [preview, setPreview] = useState(null);

  const list = useMemo(() => {
    if (!data) return [];
    const q = query.trim().toLowerCase();
    return data.templates.filter((t) => {
      if (category !== 'all' && t.category !== category) return false;
      if (!q) return true;
      return `${t.name} ${t.description || ''} ${(t.tags || []).join(' ')}`.toLowerCase().includes(q);
    });
  }, [data, category, query]);

  const total = data?.templates.length || 0;

  function use(t, where) {
    c.loadTemplate(t);
    navigate(where);
  }

  async function remove(t) {
    if (!window.confirm(`Delete "${t.name}"? This cannot be undone.`)) return;
    try {
      await api.deleteTemplate(t.id);
      if (c.templateId === t.id) c.setTemplateId(null);
      clearTemplateCache();
      reload();
      toast('Template deleted');
    } catch (e) {
      toast(e.message, 'error');
    }
  }

  return (
    <div className="page">
      <header className="page-head">
        <div>
          <h1>Templates</h1>
          <p className="muted">{total ? `${total} designs ready to use. Pick one, then change anything in the editor.` : 'Pick a design to start from.'}</p>
        </div>
        <button
          className="btn btn-primary"
          onClick={() => {
            c.newDesign();
            navigate('/app/editor');
          }}
        >
          + Design from scratch
        </button>
      </header>

      {error && (
        <div className="alert alert-error" role="alert">
          {error} <button className="link" onClick={reload}>Try again</button>
        </div>
      )}

      {data && (
        <div className="filters">
          <div className="chips chips-scroll" role="tablist" aria-label="Template categories">
            <button role="tab" aria-selected={category === 'all'} className={`chip chip-btn ${category === 'all' ? 'on' : ''}`} onClick={() => setCategory('all')}>
              All <span className="chip-count">{total}</span>
            </button>
            {data.categories.map((cat) => (
              <button
                key={cat.id}
                role="tab"
                aria-selected={category === cat.id}
                className={`chip chip-btn ${category === cat.id ? 'on' : ''}`}
                onClick={() => setCategory(cat.id)}
                title={cat.description}
              >
                <span aria-hidden="true">{cat.icon}</span> {cat.label} <span className="chip-count">{cat.count}</span>
              </button>
            ))}
          </div>
          <input className="search" type="search" placeholder="Search templates…" value={query} onChange={(e) => setQuery(e.target.value)} aria-label="Search templates" />
        </div>
      )}

      {loading && !data && <div className="muted">Loading templates…</div>}
      {data && list.length === 0 && <div className="empty">No templates match. Try another category or search.</div>}

      <div className="tpl-grid">
        {list.map((t) => (
          <article className="tpl-card" key={t.id} style={{ '--accent': t.accent || '#2563eb' }}>
            <button className="tpl-thumb" onClick={() => setPreview(t)} aria-label={`Preview ${t.name}`}>
              <EmailPreview doc={t.doc} scale={0.36} width={600} height={720} vars={SAMPLE_VARS} />
            </button>
            <div className="tpl-info">
              <h3>{t.name}</h3>
              <p className="muted small">{t.description || data.categories.find((x) => x.id === t.category)?.label}</p>
            </div>
            <div className="tpl-actions">
              <button className="btn btn-sm btn-primary" onClick={() => use(t, '/app/compose')}>Use</button>
              <button className="btn btn-sm" onClick={() => use(t, '/app/editor')}>Customize</button>
              {t.custom && <button className="btn btn-sm btn-ghost" onClick={() => remove(t)} aria-label={`Delete ${t.name}`}>🗑</button>}
            </div>
          </article>
        ))}
      </div>

      {preview && (
        <PreviewModal
          doc={preview.doc}
          title={preview.name}
          onClose={() => setPreview(null)}
          actions={
            <>
              <button className="btn" onClick={() => { use(preview, '/app/editor'); }}>Customize</button>
              <button className="btn btn-primary" onClick={() => { use(preview, '/app/compose'); }}>Use this template</button>
            </>
          }
        />
      )}
      {toastNode}
    </div>
  );
}

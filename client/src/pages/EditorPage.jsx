import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../lib/api.js';
import { useCampaign } from '../context/CampaignContext.jsx';
import { useToast } from '../hooks/useToast.jsx';
import { clearTemplateCache } from '../hooks/useTemplates.js';
import { makeId, newBlock } from '../lib/renderEmail.js';
import { SAMPLE_VARS } from '../lib/util.js';
import Canvas from '../components/editor/Canvas.jsx';
import { Palette, BlockProperties, SettingsProperties } from '../components/editor/Panels.jsx';
import PreviewModal from '../components/PreviewModal.jsx';

const HISTORY_LIMIT = 60;

export default function EditorPage() {
  const c = useCampaign();
  const { doc, setDoc } = c;
  const navigate = useNavigate();
  const [toastNode, toast] = useToast();

  const [selectedId, setSelectedId] = useState(null);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [saving, setSaving] = useState(false);

  // Undo / redo. Consecutive edits to the same field within 0.8 s count as one step.
  const docRef = useRef(doc);
  docRef.current = doc;
  const past = useRef([]);
  const future = useRef([]);
  const last = useRef({ key: null, t: 0 });
  const dragRef = useRef(null);

  const commit = useCallback(
    (next, key = null) => {
      const now = Date.now();
      const merge = key && last.current.key === key && now - last.current.t < 800;
      if (!merge) {
        past.current.push(docRef.current);
        if (past.current.length > HISTORY_LIMIT) past.current.shift();
      }
      last.current = { key, t: now };
      future.current = [];
      docRef.current = next;
      setDoc(next);
    },
    [setDoc],
  );

  const undo = useCallback(() => {
    const prev = past.current.pop();
    if (!prev) return;
    future.current.push(docRef.current);
    last.current = { key: null, t: 0 };
    docRef.current = prev;
    setDoc(prev);
  }, [setDoc]);

  const redo = useCallback(() => {
    const next = future.current.pop();
    if (!next) return;
    past.current.push(docRef.current);
    last.current = { key: null, t: 0 };
    docRef.current = next;
    setDoc(next);
  }, [setDoc]);

  const blocks = doc.blocks;
  const selected = blocks.find((b) => b.id === selectedId) || null;

  /* ---------------- block operations ---------------- */

  const insertAt = (block, index) => {
    const next = [...blocks];
    next.splice(Math.min(Math.max(index, 0), next.length), 0, block);
    commit({ ...doc, blocks: next });
    setSelectedId(block.id);
  };

  const addBlock = (type, index) => {
    const at = index ?? (selected ? blocks.findIndex((b) => b.id === selected.id) + 1 : blocks.length);
    insertAt(newBlock(type), at);
  };

  const moveBlock = (id, toIndex) => {
    const from = blocks.findIndex((b) => b.id === id);
    if (from < 0) return;
    const next = [...blocks];
    const [b] = next.splice(from, 1);
    next.splice(from < toIndex ? toIndex - 1 : toIndex, 0, b);
    commit({ ...doc, blocks: next });
  };

  const actions = {
    step(id, dir) {
      const i = blocks.findIndex((b) => b.id === id);
      const j = i + dir;
      if (i < 0 || j < 0 || j >= blocks.length) return;
      const next = [...blocks];
      [next[i], next[j]] = [next[j], next[i]];
      commit({ ...doc, blocks: next });
    },
    duplicate(id) {
      const i = blocks.findIndex((b) => b.id === id);
      if (i < 0) return;
      const copy = { ...blocks[i], id: makeId(), props: JSON.parse(JSON.stringify(blocks[i].props)) };
      insertAt(copy, i + 1);
    },
    remove(id) {
      commit({ ...doc, blocks: blocks.filter((b) => b.id !== id) });
      setSelectedId(null);
    },
  };

  const patchBlock = (id, patch) =>
    commit(
      { ...doc, blocks: blocks.map((b) => (b.id === id ? { ...b, props: { ...b.props, ...patch } } : b)) },
      `${id}:${Object.keys(patch).join(',')}`,
    );

  const patchSettings = (patch) => commit({ ...doc, settings: { ...doc.settings, ...patch } }, `settings:${Object.keys(patch).join(',')}`);

  const onDropAt = (drag, index) => {
    if (drag.kind === 'new') addBlock(drag.type, index);
    else moveBlock(drag.id, index);
    dragRef.current = null;
  };

  /* ---------------- keyboard shortcuts ---------------- */

  useEffect(() => {
    const onKey = (e) => {
      const tag = e.target.tagName;
      const typing = tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || e.target.isContentEditable;
      if ((e.ctrlKey || e.metaKey) && !typing) {
        if (e.key.toLowerCase() === 'z') {
          e.preventDefault();
          if (e.shiftKey) redo();
          else undo();
        } else if (e.key.toLowerCase() === 'y') {
          e.preventDefault();
          redo();
        }
      } else if (!typing && selectedId && (e.key === 'Delete' || e.key === 'Backspace')) {
        e.preventDefault();
        actions.remove(selectedId);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  /* ---------------- saving ---------------- */

  async function save(asNew = false) {
    setSaving(true);
    try {
      const body = { name: c.templateName.trim() || 'Untitled design', doc };
      const isMine = c.templateId?.startsWith('custom.');
      const d = !asNew && isMine ? await api.updateTemplate(c.templateId, body) : await api.saveTemplate(body);
      c.setTemplateId(d.template.id);
      c.setTemplateName(d.template.name);
      clearTemplateCache();
      toast(isMine && !asNew ? 'Template updated' : 'Saved to My templates');
    } catch (e) {
      toast(e.message, 'error');
    } finally {
      setSaving(false);
    }
  }

  function startOver() {
    if (blocks.length && !window.confirm('Start a new blank design? Unsaved changes in this design will be lost.')) return;
    c.newDesign();
    past.current = [];
    future.current = [];
    setSelectedId(null);
  }

  const fieldVars = useMemo(() => ['name', 'email', ...c.recipientData.columns.filter((k) => k !== 'name' && k !== 'email')], [c.recipientData.columns]);
  const previewVars = useMemo(() => ({ ...SAMPLE_VARS, ...(c.recipientData.recipients[0]?.vars || {}) }), [c.recipientData.recipients]);
  const isMine = c.templateId?.startsWith('custom.');

  return (
    <div className="editor">
      <div className="editor-bar">
        <input
          className="editor-name"
          value={c.templateName}
          onChange={(e) => c.setTemplateName(e.target.value)}
          aria-label="Design name"
          maxLength={80}
        />
        <div className="editor-bar-actions">
          <button className="btn btn-sm" onClick={undo} disabled={!past.current.length} title="Undo (Ctrl+Z)">↶ Undo</button>
          <button className="btn btn-sm" onClick={redo} disabled={!future.current.length} title="Redo (Ctrl+Y)">↷ Redo</button>
          <span className="bar-sep" />
          <button className="btn btn-sm" onClick={startOver}>New</button>
          <button className="btn btn-sm" onClick={() => navigate('/app/templates')}>Templates</button>
          <button className="btn btn-sm" onClick={() => setPreviewOpen(true)}>Preview</button>
          {isMine && (
            <button className="btn btn-sm" onClick={() => save(true)} disabled={saving}>Save as copy</button>
          )}
          <button className="btn btn-sm btn-primary" onClick={() => save(false)} disabled={saving}>
            {saving ? 'Saving…' : isMine ? 'Save changes' : 'Save template'}
          </button>
          <button className="btn btn-sm btn-accent" onClick={() => navigate('/app/compose')}>Use &amp; send →</button>
        </div>
      </div>

      <div className="editor-body">
        <aside className="editor-left">
          <Palette
            onAdd={(t) => addBlock(t)}
            onDragStart={(e, type) => {
              dragRef.current = { kind: 'new', type };
              e.dataTransfer.effectAllowed = 'copy';
              e.dataTransfer.setData('text/plain', type);
            }}
            onDragEnd={() => {
              dragRef.current = null;
            }}
          />
        </aside>

        <section className="editor-center" aria-label="Email canvas">
          <Canvas
            doc={doc}
            selectedId={selectedId}
            onSelect={setSelectedId}
            actions={actions}
            dragRef={dragRef}
            onDragEnd={() => {
              dragRef.current = null;
            }}
            onDropAt={onDropAt}
          />
        </section>

        <aside className="editor-right">
          {selected ? (
            <BlockProperties
              key={selected.id}
              block={selected}
              vars={fieldVars}
              onChange={(patch) => patchBlock(selected.id, patch)}
              onDuplicate={() => actions.duplicate(selected.id)}
              onDelete={() => actions.remove(selected.id)}
              onDeselect={() => setSelectedId(null)}
            />
          ) : (
            <SettingsProperties settings={doc.settings} onChange={patchSettings} />
          )}
        </aside>
      </div>

      {previewOpen && (
        <PreviewModal
          doc={doc}
          title={c.templateName}
          vars={previewVars}
          onClose={() => setPreviewOpen(false)}
          actions={<button className="btn btn-primary" onClick={() => setPreviewOpen(false)}>Close</button>}
        />
      )}
      {toastNode}
    </div>
  );
}

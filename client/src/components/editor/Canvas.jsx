import { memo, useMemo, useState } from 'react';
import { FiArrowUp, FiArrowDown, FiCopy, FiTrash2, FiMove } from 'react-icons/fi';
import { renderBlockHtml, normSettings } from '../../lib/renderEmail.js';

// One block, rendered with the SAME code that builds the real email. Memoised so typing in the
// side panel only re-renders the block being edited.
const BlockView = memo(function BlockView({ block, settings }) {
  const html = useMemo(() => renderBlockHtml(block, settings, { editor: true }), [block, settings]);
  // Links inside the canvas must never navigate; a click only selects the block.
  return <div className="cb-body" onClickCapture={(e) => e.preventDefault()} dangerouslySetInnerHTML={{ __html: html }} />;
});

export default function Canvas({ doc, selectedId, onSelect, actions, dragRef, onDragEnd, onDropAt }) {
  const [dropIndex, setDropIndex] = useState(null);
  const s = useMemo(() => normSettings(doc.settings), [doc.settings]);
  const blocks = doc.blocks;

  const over = (e, index) => {
    if (!dragRef.current) return;
    e.preventDefault();
    e.stopPropagation();
    e.dataTransfer.dropEffect = dragRef.current.kind === 'new' ? 'copy' : 'move';
    setDropIndex(index);
  };

  const finish = () => setDropIndex(null);

  return (
    <div className="canvas" style={{ background: s.bg }} onClick={() => onSelect(null)}>
      <div
        className="canvas-email"
        style={{ width: s.width, background: s.contentBg, borderRadius: s.radius, overflow: s.radius ? 'hidden' : undefined }}
        onClick={(e) => e.stopPropagation()}
        onDragOver={(e) => over(e, blocks.length)}
        onDragLeave={(e) => {
          if (!e.currentTarget.contains(e.relatedTarget)) finish();
        }}
        onDrop={(e) => {
          e.preventDefault();
          const d = dragRef.current;
          const at = dropIndex ?? blocks.length;
          finish();
          if (d) onDropAt(d, at);
        }}
      >
        {blocks.map((b, i) => (
          <div key={b.id}>
            {dropIndex === i && <div className="drop-line" />}
            <div
              className={`cb ${selectedId === b.id ? 'selected' : ''}`}
              onClick={() => onSelect(b.id)}
              onDragOver={(e) => {
                const r = e.currentTarget.getBoundingClientRect();
                over(e, e.clientY < r.top + r.height / 2 ? i : i + 1);
              }}
            >
              <BlockView block={b} settings={doc.settings} />
              {selectedId === b.id && (
                <div className="cb-tools" onClick={(e) => e.stopPropagation()}>
                  <span
                    className="cb-handle"
                    draggable
                    title="Drag to move"
                    onDragStart={(e) => {
                      dragRef.current = { kind: 'move', id: b.id };
                      e.dataTransfer.effectAllowed = 'move';
                      e.dataTransfer.setData('text/plain', b.id);
                      const el = e.currentTarget.closest('.cb');
                      if (el) e.dataTransfer.setDragImage(el, 24, 16);
                    }}
                    onDragEnd={() => {
                      finish();
                      onDragEnd();
                    }}
                  >
                    <FiMove />
                  </span>
                  <button type="button" onClick={() => actions.step(b.id, -1)} disabled={i === 0} aria-label="Move up" title="Move up"><FiArrowUp /></button>
                  <button type="button" onClick={() => actions.step(b.id, 1)} disabled={i === blocks.length - 1} aria-label="Move down" title="Move down"><FiArrowDown /></button>
                  <button type="button" onClick={() => actions.duplicate(b.id)} aria-label="Duplicate" title="Duplicate"><FiCopy /></button>
                  <button type="button" onClick={() => actions.remove(b.id)} aria-label="Delete" title="Delete"><FiTrash2 /></button>
                </div>
              )}
            </div>
          </div>
        ))}
        {dropIndex === blocks.length && blocks.length > 0 && <div className="drop-line" />}
        {blocks.length === 0 && (
          <div className={`canvas-empty ${dropIndex === 0 ? 'hot' : ''}`}>
            <strong>This email is empty</strong>
            <span>Drag a block here or click one on the left.</span>
          </div>
        )}
        <div className="canvas-tail" aria-hidden="true" />
      </div>
    </div>
  );
}

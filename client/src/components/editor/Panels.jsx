import { FiCopy, FiTrash2, FiSliders } from 'react-icons/fi';
import { Field } from './FieldControls.jsx';
import { BLOCK_ICONS } from '../../lib/blockIcons.js';
import { SPECS, PALETTE_GROUPS } from '../../lib/blockSpecs.js';
import { FONT_OPTIONS } from '../../lib/renderEmail.js';

const SETTINGS_FIELDS = [
  { key: 'bg', label: 'Page background', kind: 'color' },
  { key: 'contentBg', label: 'Email background', kind: 'color' },
  {
    key: 'width',
    label: 'Email width',
    kind: 'select',
    number: true,
    options: [[480, '480 px (narrow)'], [560, '560 px'], [600, '600 px (standard)'], [640, '640 px'], [700, '700 px (wide)']],
  },
  { key: 'fontFamily', label: 'Font', kind: 'select', options: FONT_OPTIONS },
  { key: 'textColor', label: 'Default text color', kind: 'color' },
  { key: 'linkColor', label: 'Link color', kind: 'color' },
  { key: 'radius', label: 'Rounded email corners', kind: 'number', min: 0, max: 32 },
  { key: 'preheader', label: 'Preview text', kind: 'text', hint: 'The grey line shown after the subject in the inbox list.' },
];

/** Left column: block types. Drag one onto the canvas, or click to add it. */
export function Palette({ onAdd, onDragStart, onDragEnd }) {
  return (
    <div className="palette">
      <h3>Add blocks</h3>
      <p className="muted tiny">Drag onto the email, or click to add.</p>
      {PALETTE_GROUPS.map((g) => (
        <div key={g.title} className="palette-group">
          <div className="palette-title">{g.title}</div>
          <div className="palette-grid">
            {g.types.map((t) => (
              <button
                key={t}
                type="button"
                className="palette-item"
                draggable
                onDragStart={(e) => onDragStart(e, t)}
                onDragEnd={onDragEnd}
                onClick={() => onAdd(t)}
                title={`Add ${SPECS[t].label}`}
              >
                <span className="palette-icon" aria-hidden="true">{(() => { const I = BLOCK_ICONS[t]; return I ? <I /> : null; })()}</span>
                <span>{SPECS[t].label}</span>
              </button>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}

/** Right column when a block is selected. */
export function BlockProperties({ block, onChange, vars, onDuplicate, onDelete, onDeselect }) {
  const spec = SPECS[block.type];
  return (
    <div className="props">
      <div className="props-head">
        <h3>{spec.label}</h3>
        <button type="button" className="btn btn-ghost btn-sm" onClick={onDeselect}><FiSliders aria-hidden="true" /> Email settings</button>
      </div>
      <div className="stack">
        {spec.fields.map((f) => (
          <Field key={f.key} spec={f} value={block.props[f.key]} vars={vars} onChange={(v) => onChange({ [f.key]: v })} />
        ))}
      </div>
      <div className="row props-foot">
        <button type="button" className="btn btn-sm" onClick={onDuplicate}><FiCopy aria-hidden="true" /> Duplicate</button>
        <button type="button" className="btn btn-sm btn-danger" onClick={onDelete}><FiTrash2 aria-hidden="true" /> Delete</button>
      </div>
    </div>
  );
}

/** Right column when nothing is selected: colours, width and font of the whole email. */
export function SettingsProperties({ settings, onChange }) {
  return (
    <div className="props">
      <div className="props-head">
        <h3>Email settings</h3>
      </div>
      <p className="muted small">Click any block in the email to edit it. These options apply to the whole email.</p>
      <div className="stack">
        {SETTINGS_FIELDS.map((f) => (
          <Field key={f.key} spec={f} value={settings[f.key]} onChange={(v) => onChange({ [f.key]: v })} />
        ))}
      </div>
    </div>
  );
}

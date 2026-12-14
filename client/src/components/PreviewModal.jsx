import { useMemo, useState } from 'react';
import Modal from './Modal.jsx';
import { fillVars, renderEmail } from '../lib/renderEmail.js';
import { SAMPLE_VARS } from '../lib/util.js';

// Full-size preview of a design with sample data, with a desktop / phone switch.
export default function PreviewModal({ doc, title, vars = SAMPLE_VARS, onClose, actions }) {
  const [mobile, setMobile] = useState(false);
  const html = useMemo(() => fillVars(renderEmail(doc, { title }), vars), [doc, title, vars]);

  return (
    <Modal title={title || 'Preview'} onClose={onClose} wide actions={actions}>
      <div className="preview-bar">
        <div className="seg" role="group" aria-label="Preview size">
          <button type="button" className={!mobile ? 'on' : ''} onClick={() => setMobile(false)}>Desktop</button>
          <button type="button" className={mobile ? 'on' : ''} onClick={() => setMobile(true)}>Phone</button>
        </div>
        <span className="muted small">Shown with sample data (name: {vars.name}).</span>
      </div>
      <div className="preview-stage">
        <iframe title="Email preview" sandbox="" srcDoc={html} style={{ width: mobile ? 375 : '100%' }} />
      </div>
    </Modal>
  );
}

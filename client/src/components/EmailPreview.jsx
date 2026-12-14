import { useEffect, useMemo, useRef, useState } from 'react';
import { fillVars, renderEmail } from '../lib/renderEmail.js';
import { EMPTY } from '../lib/util.js';

// A scaled-down, non-interactive picture of the email. Renders only once it scrolls into view.
export default function EmailPreview({ doc, scale = 0.4, width = 600, height = 780, vars = EMPTY, lazy = true }) {
  const ref = useRef(null);
  const [visible, setVisible] = useState(!lazy);

  useEffect(() => {
    if (visible || !ref.current) return undefined;
    const io = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setVisible(true);
          io.disconnect();
        }
      },
      { rootMargin: '300px' },
    );
    io.observe(ref.current);
    return () => io.disconnect();
  }, [visible]);

  const html = useMemo(() => (visible ? fillVars(renderEmail(doc), vars) : ''), [doc, vars, visible]);

  return (
    <div ref={ref} className="preview-box" style={{ width: width * scale, height: height * scale }}>
      {visible && (
        <iframe
          title="Email preview"
          sandbox=""
          srcDoc={html}
          tabIndex={-1}
          style={{ width, height, transform: `scale(${scale})`, transformOrigin: '0 0' }}
        />
      )}
    </div>
  );
}

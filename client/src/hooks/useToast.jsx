import { useCallback, useEffect, useRef, useState } from 'react';

// const [toastNode, toast] = useToast();  ...  toast('Saved'); toast('Failed', 'error');  render {toastNode}
export function useToast() {
  const [item, setItem] = useState(null);
  const timer = useRef(null);

  const show = useCallback((message, kind = 'ok') => {
    clearTimeout(timer.current);
    setItem({ message, kind, id: Date.now() });
    timer.current = setTimeout(() => setItem(null), kind === 'error' ? 6000 : 2800);
  }, []);

  useEffect(() => () => clearTimeout(timer.current), []);

  const node = item ? (
    <div className={`toast toast-${item.kind}`} role="status" key={item.id}>
      {item.message}
    </div>
  ) : null;

  return [node, show];
}

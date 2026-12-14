import { useCallback, useEffect, useState } from 'react';
import { api } from '../lib/api.js';

// One shared copy of the template list for the whole app (gallery, editor picker, compose).
let cache = null;
const listeners = new Set();

export function clearTemplateCache() {
  cache = null;
  listeners.forEach((fn) => fn(null));
}

export function useTemplates() {
  const [data, setData] = useState(cache);
  const [loading, setLoading] = useState(!cache);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      cache = await api.templates();
      listeners.forEach((fn) => fn(cache));
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    listeners.add(setData);
    if (!cache) load();
    return () => listeners.delete(setData);
  }, [load]);

  return { data, loading, error, reload: load };
}

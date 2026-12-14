import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { api, getToken, setToken, setUnauthorizedHandler } from '../lib/api.js';
import { clearTemplateCache } from '../hooks/useTemplates.js';
import { clearDraft } from './CampaignContext.jsx';

const Ctx = createContext(null);
export const useAuth = () => useContext(Ctx);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [usage, setUsage] = useState(null);
  const [loading, setLoading] = useState(Boolean(getToken()));

  const reset = useCallback(() => {
    setToken(null);
    setUser(null);
    setUsage(null);
    clearTemplateCache();
  }, []);

  useEffect(() => {
    setUnauthorizedHandler(reset);
  }, [reset]);

  useEffect(() => {
    if (!getToken()) return;
    api
      .me()
      .then((d) => {
        setUser(d.user);
        setUsage(d.usage);
      })
      .catch(() => reset())
      .finally(() => setLoading(false));
  }, [reset]);

  const login = useCallback(async (body) => {
    const d = await api.login(body);
    setToken(d.token);
    clearTemplateCache();
    setUser(d.user);
    setUsage(d.usage);
    return d;
  }, []);

  const logout = useCallback(async () => {
    try {
      await api.logout();
    } catch {
      /* already logged out */
    }
    clearDraft(); // do not leave a half-written campaign on a shared computer
    reset();
  }, [reset]);

  const refreshUsage = useCallback(async () => {
    try {
      setUsage((await api.usage()).usage);
    } catch {
      /* ignore */
    }
  }, []);

  const changeLimit = useCallback(async (n) => {
    const d = await api.setLimit(n);
    setUser(d.user);
    setUsage(d.usage);
  }, []);

  const value = useMemo(
    () => ({ user, usage, loading, login, logout, refreshUsage, changeLimit }),
    [user, usage, loading, login, logout, refreshUsage, changeLimit],
  );
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

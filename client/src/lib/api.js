const TOKEN_KEY = 'postbox_token';

// Where the Express API lives. Empty in local development (Vite proxies /api and /uploads to :5000).
// In production set VITE_API_URL to the backend's public URL, e.g. https://postbox-api.onrender.com
export const API_BASE = (import.meta.env.VITE_API_URL || '').trim().replace(/\/+$/, '');

// Uploaded images come back as /uploads/<file>. When the API runs on another domain, point them at that domain
// so the editor preview can load them. The server still recognises these URLs and attaches the image inline.
export const assetUrl = (url) => (API_BASE && typeof url === 'string' && url.startsWith('/uploads/') ? `${API_BASE}${url}` : url);

// sessionStorage (not localStorage): the login ends when the browser tab is closed.
const store = {
  get: () => {
    try {
      return sessionStorage.getItem(TOKEN_KEY);
    } catch {
      return null;
    }
  },
  set: (t) => {
    try {
      if (t) sessionStorage.setItem(TOKEN_KEY, t);
      else sessionStorage.removeItem(TOKEN_KEY);
    } catch {
      /* storage blocked */
    }
  },
};
export const getToken = store.get;
export const setToken = store.set;

let onUnauthorized = () => {};
export const setUnauthorizedHandler = (fn) => {
  onUnauthorized = fn;
};

async function request(path, { method = 'GET', body, formData, raw = false } = {}) {
  const headers = {};
  const token = getToken();
  if (token) headers.Authorization = `Bearer ${token}`;
  let payload;
  if (formData) payload = formData;
  else if (body !== undefined) {
    headers['Content-Type'] = 'application/json';
    payload = JSON.stringify(body);
  }

  let res;
  try {
    res = await fetch(`${API_BASE}/api${path}`, { method, headers, body: payload });
  } catch {
    throw new Error('Cannot reach the server. Is the backend running?');
  }

  if (raw && res.ok) return res;
  const data = await res.json().catch(() => null);
  if (!res.ok) {
    if (res.status === 401 && path !== '/auth/login') onUnauthorized();
    const err = new Error(data?.message || `Request failed (${res.status})`);
    err.status = res.status;
    err.data = data;
    throw err;
  }
  return data;
}

export const api = {
  providers: () => request('/auth/providers'),
  login: (body) => request('/auth/login', { method: 'POST', body }),
  me: () => request('/auth/me'),
  logout: () => request('/auth/logout', { method: 'POST' }),
  setLimit: (dailyLimit) => request('/auth/limit', { method: 'PUT', body: { dailyLimit } }),
  usage: () => request('/mail/usage'),
  dashboard: () => request('/dashboard'),
  verifyConnection: () => request('/auth/verify', { method: 'POST' }),
  testEmail: (to) => request('/auth/test-email', { method: 'POST', body: { to } }),

  templates: () => request('/templates'),
  saveTemplate: (body) => request('/templates', { method: 'POST', body }),
  updateTemplate: (id, body) => request(`/templates/${id}`, { method: 'PUT', body }),
  deleteTemplate: (id) => request(`/templates/${id}`, { method: 'DELETE' }),

  parseRecipients: (formData) => request('/recipients/parse', { method: 'POST', formData }),
  uploadImage: (file) => {
    const fd = new FormData();
    fd.append('image', file);
    return request('/uploads/image', { method: 'POST', formData: fd });
  },

  send: (body) => request('/mail/send', { method: 'POST', body }),
  sendTest: (body) => request('/mail/test', { method: 'POST', body }),
  job: (id) => request(`/mail/jobs/${id}`),
  cancelJob: (id) => request(`/mail/jobs/${id}/cancel`, { method: 'POST' }),
  report: async (id) => (await request(`/mail/jobs/${id}/report`, { raw: true })).blob(),
};

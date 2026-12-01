import axios from 'axios';

export const API_URL = (import.meta.env.VITE_API_URL || 'http://localhost:5000').replace(/\/$/, '');
const TOKEN_KEY = 'tb_admin_token';

export const tokenStore = {
  get: () => localStorage.getItem(TOKEN_KEY) || sessionStorage.getItem(TOKEN_KEY),
  set: (t, remember) => {
    tokenStore.clear();
    (remember ? localStorage : sessionStorage).setItem(TOKEN_KEY, t);
  },
  clear: () => {
    localStorage.removeItem(TOKEN_KEY);
    sessionStorage.removeItem(TOKEN_KEY);
  },
};

const api = axios.create({ baseURL: `${API_URL}/api` });

api.interceptors.request.use((config) => {
  const token = tokenStore.get();
  if (token && token !== 'demo_jwt_token') {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

api.interceptors.response.use(
  (res) => res,
  (err) => {
    const isAuthAttempt = err.config?.url?.includes('/auth/login') || err.config?.url?.includes('/auth/password');
    if (err.response?.status === 401 && !isAuthAttempt) {
      tokenStore.clear();
      window.dispatchEvent(new Event('tb:logout'));
    }
    err.message = err.response?.data?.message || (err.response ? err.message : 'Cannot reach the server. Is the API running?');
    return Promise.reject(err);
  }
);

/** Build multipart body: JSON goes into `payload`, files appended by field name */
export function toFormData(payload, files = {}) {
  const fd = new FormData();
  fd.append('payload', JSON.stringify(payload));
  Object.entries(files).forEach(([field, value]) => {
    const list = Array.isArray(value) ? value : [value];
    list.filter(Boolean).forEach((f) => fd.append(field, f));
  });
  return fd;
}

/** Resolve stored upload paths (/uploads/x.jpg) to absolute URLs */
export const assetUrl = (p) => (!p ? '' : /^(https?:|blob:|data:)/.test(p) ? p : `${API_URL}${p}`);

export default api;

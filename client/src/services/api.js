// Client-side browser apps can't read Vercel bindings, so the deployed client's
// PUBLIC_URL (set by Vercel from the client service's env) carries the API base.
const API_BASE = process.env.VITE_API_URL || 'http://localhost:4000';

export const api = {
  get: (path) => request(`${API_BASE}${path}`),
  post: (path, body) => request(`${API_BASE}${path}`, { method: 'POST', body }),
  put: (path, body) => request(`${API_BASE}${path}`, { method: 'PUT', body })
};

export const money = (v) =>
  Number(v || 0).toLocaleString('en-US', { style: 'currency', currency: 'USD' });

export const fmtDate = (d) =>
  d ? new Date(d).toLocaleString('en-US', { dateStyle: 'medium', timeStyle: 'short' }) : '—';

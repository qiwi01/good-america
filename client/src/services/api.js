// Both services share one domain in production: Vercel's top-level rewrites send
// /api/* to the server service, so the browser uses same-origin relative URLs.
// In local dev, client/vite.config.js proxies /api to http://localhost:4000.
// VITE_API_URL is only needed if the API is ever hosted on another origin.
// NOTE: Vite inlines import.meta.env.* at build time — never use process.env here,
// it does not exist in the browser.
const API_BASE = import.meta.env.VITE_API_URL || '';

export const api = {
  get: (path) => request(`${API_BASE}${path}`),
  post: (path, body) => request(`${API_BASE}${path}`, { method: 'POST', body }),
  put: (path, body) => request(`${API_BASE}${path}`, { method: 'PUT', body })
};

export const money = (v) =>
  Number(v || 0).toLocaleString('en-US', { style: 'currency', currency: 'USD' });

export const fmtDate = (d) =>
  d ? new Date(d).toLocaleString('en-US', { dateStyle: 'medium', timeStyle: 'short' }) : '—';

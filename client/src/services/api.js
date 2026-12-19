// Both services share one domain in production: Vercel's top-level rewrites send
// /api/* to the server service, so the browser uses same-origin relative URLs.
// In local dev, client/vite.config.js proxies /api to http://localhost:4000.
// VITE_API_URL is only needed if the API is ever hosted on another origin.
// NOTE: Vite inlines import.meta.env.* at build time — never use process.env here,
// it does not exist in the browser.
import {
  formatMoney,
  formatMoneyBoth,
  localizeMoneyText,
  getCurrentCurrency,
  getLocale
} from '../lib/currency.js';

const API_BASE = import.meta.env.VITE_API_URL || '';

/**
 * Shared fetch wrapper.
 * - `credentials: 'include'` sends the httpOnly session cookie (same-origin in prod,
 *   proxied in local dev).
 * - Errors are thrown as an `Error` whose message is the server's `error` field, so
 *   callers can simply read `err.message`. A 401 carrying `MFA_CODE_REQUIRED`
 *   surfaces with that exact message so the login page can prompt for a 2FA code.
 * - GET / POST / PUT return the parsed JSON body (or `null` for 204).
 */
async function request(url, { method = 'GET', body } = {}) {
  let res;
  try {
    res = await fetch(url, {
      method,
      credentials: 'include',
      headers: body !== undefined ? { 'Content-Type': 'application/json' } : undefined,
      body: body !== undefined ? JSON.stringify(body) : undefined
    });
  } catch {
    throw new Error('Network error — please check your connection and try again.');
  }

  // 204 No Content has no body to parse.
  if (res.status === 204) return null;

  let data = null;
  try {
    data = await res.json();
  } catch {
    data = null;
  }

  if (!res.ok) {
    // Server messages are written in USD; rewrite any "$1,234.56" into the
    // currency this visitor has selected before it reaches the screen.
    const message = (data && data.error) || `Request failed (${res.status})`;
    throw new Error(localizeMoneyText(message, getCurrentCurrency()));
  }
  return data;
}

export const api = {
  get: (path) => request(withPrefix(path)),
  post: (path, body) => request(withPrefix(path), { method: 'POST', body }),
  put: (path, body) => request(withPrefix(path), { method: 'PUT', body })
};

/**
 * Every backend route lives under /api (see server/src/app.js). The Vite dev
 * proxy and the Vercel rewrites only forward /api/* to the API service, so a
 * call like GET /auth/me would hit the client service instead: GETs get the
 * SPA shell (a confusing Request-failed-parse error) and POSTs get a 405
 * "Method Not Allowed" from static serving. Normalising here keeps all 39+
 * call sites correct no matter which convention they were written in.
 */
function withPrefix(path) {
  const p = String(path || '');
  if (p.startsWith('/api/')) return `${API_BASE}${p}`;
  if (p === '/api') return `${API_BASE}${p}`;
  return `${API_BASE}/api${p.startsWith('/') ? '' : '/'}${p}`;
}

export const money = (v) => formatMoney(v);

// Selected currency plus the USD ledger value: "KSh 65,160 (≈ $500.00)".
// Used on the admin console, where both figures matter.
export const moneyBoth = (v) => formatMoneyBoth(v);

// Rewrite USD amounts embedded in text the server produced (loan messages…).
export const localizeUsd = (text) => localizeMoneyText(text, getCurrentCurrency());

export const fmtDate = (d) =>
  d ? new Date(d).toLocaleString(getLocale(), { dateStyle: 'medium', timeStyle: 'short' }) : '—';

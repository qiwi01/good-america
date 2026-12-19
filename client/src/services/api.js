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

// Per-tab session token. sessionStorage is scoped to one tab, which is what
// lets a client be signed in in one tab while staff are signed in in another
// tab of the same browser. The httpOnly cookie is still sent as a fallback.
const TOKEN_KEY = 'gal_token';

export function getSessionToken() {
  try {
    return sessionStorage.getItem(TOKEN_KEY);
  } catch {
    return null;
  }
}

export function saveSessionToken(token) {
  try {
    if (token) sessionStorage.setItem(TOKEN_KEY, token);
    else sessionStorage.removeItem(TOKEN_KEY);
  } catch {
    /* storage unavailable — the cookie still works */
  }
}

export function clearSessionToken() {
  saveSessionToken(null);
}

// Requests can never hang the UI indefinitely (a stuck fetch used to leave
// screens on "Loading…" forever).
const TIMEOUT_MS = 20000;

// Identical GETs that are already in flight are shared. React StrictMode mounts
// components twice in development, and several screens ask for the same data
// (dashboard + navbar), which used to mean two or three round trips per view.
const inflightGets = new Map();

function request(url, options = {}) {
  const { method = 'GET' } = options;
  if (method !== 'GET') return performRequest(url, options);

  const pending = inflightGets.get(url);
  if (pending) return pending;

  const promise = performRequest(url, options);
  inflightGets.set(url, promise);
  const clear = () => { if (inflightGets.get(url) === promise) inflightGets.delete(url); };
  promise.then(clear, clear);
  return promise;
}

/**
 * Shared fetch wrapper.
 * - `credentials: 'include'` sends the httpOnly session cookie (same-origin in prod,
 *   proxied in local dev); a per-tab bearer token is sent when present and takes
 *   precedence server-side.
 * - Errors are thrown as an `Error` whose message is the server's `error` field, so
 *   callers can simply read `err.message`. A 401 carrying `MFA_CODE_REQUIRED`
 *   surfaces with that exact message so the login page can prompt for a 2FA code.
 * - GET / POST / PUT return the parsed JSON body (or `null` for 204).
 */
async function performRequest(url, { method = 'GET', body } = {}) {
  const token = getSessionToken();
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);

  try {
    let res;
    try {
      res = await fetch(url, {
        method,
        credentials: 'include',
        signal: controller.signal,
        headers: {
          ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
          ...(token ? { Authorization: `Bearer ${token}` } : {})
        },
        body: body !== undefined ? JSON.stringify(body) : undefined
      });
    } catch (err) {
      if (err && err.name === 'AbortError') {
        throw new Error('The server is taking too long to respond. Please try again.');
      }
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
      // A dead/expired per-tab token is dropped so the cookie (or a fresh login)
      // takes over instead of the app looping on 401s.
      if (res.status === 401) clearSessionToken();
      // Server messages are written in USD; rewrite any "$1,234.56" into the
      // currency this visitor has selected before it reaches the screen.
      const message = (data && data.error) || `Request failed (${res.status})`;
      throw new Error(localizeMoneyText(message, getCurrentCurrency()));
    }
    return data;
  } finally {
    // Covers reading the body too, not just the headers.
    clearTimeout(timer);
  }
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

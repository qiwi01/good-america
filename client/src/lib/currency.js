// Client-side currency selection.
//
// Every monetary value flows from the API as a USD decimal string (the ledger is
// stored in USD). This module converts those values for DISPLAY only. The
// `rate` on each entry is a static fallback; live rates are fetched on load
// (see fetchLiveRates) and cached for 24 hours.
//
// Nothing here ever stores a converted amount: conversions happen on the way to
// the screen and user input is converted back to USD before it is submitted.

export const CURRENCIES = [
  { code: 'USD', country: 'United States', flag: '🇺🇸', rate: 1, symbol: '$', locale: 'en-US' },
  { code: 'GBP', country: 'United Kingdom', flag: '🇬🇧', rate: 0.7825, symbol: '£', locale: 'en-GB' },
  { code: 'EUR', country: 'European Union', flag: '🇪🇺', rate: 0.9334, symbol: '€', locale: 'de-DE' },
  { code: 'CAD', country: 'Canada', flag: '🇨🇦', rate: 1.4437, symbol: 'CA$', locale: 'en-CA' },
  { code: 'AUD', country: 'Australia', flag: '🇦🇺', rate: 1.5535, symbol: 'A$', locale: 'en-AU' },
  { code: 'KES', country: 'Kenya', flag: '🇰🇪', rate: 130.32, symbol: 'KSh', locale: 'en-KE' },
  { code: 'GHS', country: 'Ghana', flag: '🇬🇭', rate: 12.02, symbol: '₵', locale: 'en-GH' },
  { code: 'ZAR', country: 'South Africa', flag: '🇿🇦', rate: 17.68, symbol: 'R', locale: 'en-ZA' },
  { code: 'AED', country: 'United Arab Emirates', flag: '🇦🇪', rate: 3.6725, symbol: 'AED', locale: 'en-AE' },
  { code: 'INR', country: 'India', flag: '🇮🇳', rate: 92.39, symbol: '₹', locale: 'en-IN' },
  { code: 'CHF', country: 'Switzerland', flag: '🇨🇭', rate: 0.8682, symbol: 'CHF', locale: 'de-CH' },
  { code: 'JPY', country: 'Japan', flag: '🇯🇵', rate: 161.56, symbol: '¥', locale: 'ja-JP' },
  { code: 'CNY', country: 'China', flag: '🇨🇳', rate: 6.713, symbol: 'CN¥', locale: 'zh-CN' },
  { code: 'SEK', country: 'Sweden', flag: '🇸🇪', rate: 10.559, symbol: 'kr', locale: 'sv-SE' },
  { code: 'NZD', country: 'New Zealand', flag: '🇳🇿', rate: 1.8721, symbol: 'NZ$', locale: 'en-NZ' },
  { code: 'SGD', country: 'Singapore', flag: '🇸🇬', rate: 1.3019, symbol: 'S$', locale: 'en-SG' },
  { code: 'HKD', country: 'Hong Kong', flag: '🇭🇰', rate: 7.8343, symbol: 'HK$', locale: 'zh-HK' },
  { code: 'KRW', country: 'South Korea', flag: '🇰🇷', rate: 1342.95, symbol: '₩', locale: 'ko-KR' },
  { code: 'BRL', country: 'Brazil', flag: '🇧🇷', rate: 5.7274, symbol: 'R$', locale: 'pt-BR' },
  { code: 'MXN', country: 'Mexico', flag: '🇲🇽', rate: 19.9093, symbol: 'MX$', locale: 'es-MX' }
];

const STORAGE_KEY = 'gal_currency';
const RATES_CACHE_KEY = 'gal_fx_rates_v2';
const RATES_TTL = 24 * 60 * 60 * 1000;
const RATES_URL = 'https://open.er-api.com/v6/latest/USD';
const DEFAULT_CODE = 'USD';

// Matches a USD amount inside free text: "$1,234.56", "$500", "$ 12.5".
const USD_IN_TEXT = /\$\s?([0-9][0-9,]*(?:\.[0-9]{1,2})?)/g;

let current = DEFAULT_CODE;
let rates = Object.fromEntries(CURRENCIES.map((c) => [c.code, c.rate]));

// Warm the table from the last live fetch at module load, so the very first
// render already uses cached live rates and the UI never has to re-render (let
// alone remount) just to show correct figures.
try {
  const cached = JSON.parse(localStorage.getItem(RATES_CACHE_KEY));
  if (cached && cached.rates && cached.ts && Date.now() - cached.ts < RATES_TTL) {
    for (const [code, value] of Object.entries(cached.rates)) {
      const n = Number(value);
      if (Number.isFinite(n) && n > 0) rates[String(code).toUpperCase()] = n;
    }
  }
} catch {
  /* no cache yet — the static table above is used */
}

export function isSupported(code) {
  const up = String(code || '').toUpperCase();
  return CURRENCIES.some((c) => c.code === up);
}

// Anything (stored value, server value, user input) -> a known currency code.
export function normalizeCode(code) {
  const up = String(code || '').toUpperCase();
  return isSupported(up) ? up : DEFAULT_CODE;
}

export function getCurrency(code) {
  return CURRENCIES.find((c) => c.code === normalizeCode(code)) || CURRENCIES[0];
}

// Locale of the selected currency — used for money AND dates.
export function getLocale(code = current) {
  return getCurrency(code).locale;
}

export function getCurrentCurrency() {
  return current;
}

export function getRate(code) {
  const target = normalizeCode(code);
  const live = rates[target];
  if (typeof live === 'number' && Number.isFinite(live) && live > 0) return live;
  return getCurrency(target).rate;
}

// Read the persisted choice (safe no-op if storage is unavailable).
// A stored code that is no longer offered (e.g. a currency we removed) falls
// back to USD and is rewritten, so the selector never renders a blank value.
export function initCurrency() {
  let stored = null;
  try {
    stored = localStorage.getItem(STORAGE_KEY);
  } catch {
    stored = null;
  }
  current = normalizeCode(stored);
  try {
    if (stored !== current) localStorage.setItem(STORAGE_KEY, current);
  } catch {
    /* ignore */
  }
  return current;
}

// Set the active currency AND persist it.
export function setCurrency(code) {
  current = normalizeCode(code);
  try {
    localStorage.setItem(STORAGE_KEY, current);
  } catch {
    /* ignore */
  }
  return current;
}

// Replace the fallback rates with live ones (e.g. from the FX feed).
export function setRates(map) {
  if (!map || typeof map !== 'object') return;
  const next = { ...rates };
  for (const [code, value] of Object.entries(map)) {
    const n = Number(value);
    if (Number.isFinite(n) && n > 0) next[String(code).toUpperCase()] = n;
  }
  rates = next;
}

// Fetch USD-based rates, using a 24-hour local cache. Never throws.
export async function fetchLiveRates() {
  try {
    const cached = JSON.parse(localStorage.getItem(RATES_CACHE_KEY));
    if (cached && cached.rates && cached.ts && Date.now() - cached.ts < RATES_TTL) {
      return cached.rates;
    }
  } catch {
    /* ignore */
  }
  try {
    const res = await fetch(RATES_URL);
    if (!res.ok) return null;
    const data = await res.json();
    if (!data || !data.rates) return null;
    try {
      localStorage.setItem(RATES_CACHE_KEY, JSON.stringify({ ts: Date.now(), rates: data.rates }));
    } catch {
      /* ignore */
    }
    return data.rates;
  } catch {
    return null;
  }
}

// Convert a USD value to the selected currency (numeric).
export function usdToSelected(usd, code = current) {
  return Number(usd || 0) * getRate(code);
}

// Convert a user-entered amount (selected currency) back to a USD string.
// Tolerates spaces and thousands separators ("13,000" / "13 000").
export function parseAmount(text, code = current) {
  const cleaned = String(text ?? '').replace(/[^0-9.]/g, '');
  const n = Number(cleaned);
  if (!Number.isFinite(n) || n <= 0) return '0.00';
  return (n / getRate(code)).toFixed(2);
}

// Kept as the historical name used by the money inputs.
export function selectedToUsd(amount, code = current) {
  return parseAmount(amount, code);
}

// Format a USD value as a short numeric string for a money input.
export function inputAmount(usd, code = current) {
  const v = usdToSelected(usd, code);
  return Number.isFinite(v) && v ? String(+(v.toFixed(2))) : '';
}

// Format a USD amount in the active (or a given) currency.
export function formatMoney(usd, code = current) {
  const c = getCurrency(code);
  const value = Number(usd || 0) * getRate(code);
  const safe = Number.isFinite(value) ? value : 0;
  try {
    return safe.toLocaleString(c.locale, { style: 'currency', currency: c.code });
  } catch {
    return `${c.code} ${safe.toFixed(2)}`;
  }
}

// Always formatted as US dollars, whatever currency is selected. Used where the
// ledger figure matters more than the display currency (admin consoles, hints).
export function formatUsd(usd) {
  return formatMoney(usd, 'USD');
}

// "KSh 65,160 (≈ $500.00)" — the selected currency plus the underlying ledger
// value. USD selections show a single figure.
export function formatMoneyBoth(usd, code = current) {
  const target = normalizeCode(code);
  const local = formatMoney(usd, target);
  if (target === 'USD') return local;
  return `${local} (≈ ${formatUsd(usd)})`;
}

// Rewrite USD amounts embedded in free text (server messages, notifications)
// into the selected currency: "Minimum is $100.00" -> "Minimum is KSh 13,032".
export function localizeMoneyText(text, code = current) {
  if (typeof text !== 'string' || !text) return text;
  const target = normalizeCode(code);
  if (target === 'USD') return text;
  return text.replace(USD_IN_TEXT, (_match, digits) =>
    formatMoney(Number(String(digits).replace(/,/g, '')), target)
  );
}

// Client-side currency selection.
//
// Every monetary value flows from the API as a USD decimal string (the ledger is
// stored in USD). This module converts those values for DISPLAY only. Rates are
// static (USD base) — replace with a live FX feed (or a server-supplied table)
// when real-time conversion is required.

export const CURRENCIES = [
  { code: 'USD', country: 'United States', flag: '🇺🇸', rate: 1, symbol: '$', locale: 'en-US' },
  { code: 'GBP', country: 'United Kingdom', flag: '🇬🇧', rate: 0.79, symbol: '£', locale: 'en-GB' },
  { code: 'EUR', country: 'European Union', flag: '🇪🇺', rate: 0.92, symbol: '€', locale: 'de-DE' },
  { code: 'CAD', country: 'Canada', flag: '🇨🇦', rate: 1.36, symbol: 'CA$', locale: 'en-CA' },
  { code: 'AUD', country: 'Australia', flag: '🇦🇺', rate: 1.52, symbol: 'A$', locale: 'en-AU' },
  { code: 'NGN', country: 'Nigeria', flag: '🇳🇬', rate: 1500, symbol: '₦', locale: 'en-NG' },
  { code: 'GHS', country: 'Ghana', flag: '🇬🇭', rate: 15.5, symbol: '₵', locale: 'en-GH' },
  { code: 'ZAR', country: 'South Africa', flag: '🇿🇦', rate: 18.5, symbol: 'R', locale: 'en-ZA' },
  { code: 'AED', country: 'United Arab Emirates', flag: '🇦🇪', rate: 3.67, symbol: 'AED', locale: 'en-AE' },
  { code: 'INR', country: 'India', flag: '🇮🇳', rate: 83, symbol: '₹', locale: 'en-IN' },
  { code: 'CHF', country: 'Switzerland', flag: '🇨🇭', rate: 0.88, symbol: 'CHF', locale: 'de-CH' },
  { code: 'JPY', country: 'Japan', flag: '🇯🇵', rate: 149, symbol: '¥', locale: 'ja-JP' },
  { code: 'CNY', country: 'China', flag: '🇨🇳', rate: 7.2, symbol: 'CN¥', locale: 'zh-CN' },
  { code: 'SEK', country: 'Sweden', flag: '🇸🇪', rate: 10.5, symbol: 'kr', locale: 'sv-SE' },
  { code: 'NZD', country: 'New Zealand', flag: '🇳🇿', rate: 1.63, symbol: 'NZ$', locale: 'en-NZ' },
  { code: 'SGD', country: 'Singapore', flag: '🇸🇬', rate: 1.34, symbol: 'S$', locale: 'en-SG' },
  { code: 'HKD', country: 'Hong Kong', flag: '🇭🇰', rate: 7.8, symbol: 'HK$', locale: 'zh-HK' },
  { code: 'KRW', country: 'South Korea', flag: '🇰🇷', rate: 1330, symbol: '₩', locale: 'ko-KR' },
  { code: 'BRL', country: 'Brazil', flag: '🇧🇷', rate: 5.4, symbol: 'R$', locale: 'pt-BR' },
  { code: 'MXN', country: 'Mexico', flag: '🇲🇽', rate: 17, symbol: 'MX$', locale: 'es-MX' }
];

const STORAGE_KEY = 'gal_currency';
const RATES_CACHE_KEY = 'gal_fx_rates_v2';
const RATES_TTL = 24 * 60 * 60 * 1000;
const RATES_URL = 'https://open.er-api.com/v6/latest/USD';
const DEFAULT_CODE = 'USD';

let current = DEFAULT_CODE;
let rates = Object.fromEntries(CURRENCIES.map((c) => [c.code, c.rate]));

export function getCurrency(code) {
  return CURRENCIES.find((c) => c.code === code) || CURRENCIES[0];
}

export function getCurrentCurrency() {
  return current;
}

export function getRate(code) {
  const live = rates[code];
  if (typeof live === 'number' && Number.isFinite(live) && live > 0) return live;
  return getCurrency(code).rate;
}

// Read the persisted choice (safe no-op if storage is unavailable).
export function initCurrency() {
  try {
    current = localStorage.getItem(STORAGE_KEY) || DEFAULT_CODE;
  } catch {
    current = DEFAULT_CODE;
  }
  return current;
}

// Set the active currency AND persist it.
export function setCurrency(code) {
  current = getCurrency(code).code;
  try {
    localStorage.setItem(STORAGE_KEY, current);
  } catch {
    /* ignore */
  }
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
export function selectedToUsd(amount, code = current) {
  const n = Number(amount);
  if (!Number.isFinite(n) || n <= 0) return '0.00';
  return (n / getRate(code)).toFixed(2);
}

// Format a USD value as a short numeric string for a money input.
export function inputAmount(usd, code = current) {
  const v = usdToSelected(usd, code);
  return v ? String(+(v.toFixed(2))) : '';
}

// Format a USD amount in the active (or a given) currency.
export function formatMoney(usd, code = current) {
  const c = getCurrency(code);
  const value = Number(usd || 0) * getRate(code);
  try {
    return value.toLocaleString(c.locale, { style: 'currency', currency: c.code });
  } catch {
    return `${c.code} ${value.toFixed(2)}`;
  }
}
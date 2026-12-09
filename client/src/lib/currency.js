// Client-side currency selection.
//
// Every monetary value flows from the API as a USD decimal string (the ledger is
// stored in USD). This module converts those values for DISPLAY only. Rates are
// static (USD base) — replace with a live FX feed (or a server-supplied table)
// when real-time conversion is required.

export const CURRENCIES = [
  { code: 'USD', country: 'United States', flag: '🇺🇸', rate: 1, locale: 'en-US' },
  { code: 'GBP', country: 'United Kingdom', flag: '🇬🇧', rate: 0.79, locale: 'en-GB' },
  { code: 'EUR', country: 'European Union', flag: '🇪🇺', rate: 0.92, locale: 'de-DE' },
  { code: 'CAD', country: 'Canada', flag: '🇨🇦', rate: 1.36, locale: 'en-CA' },
  { code: 'AUD', country: 'Australia', flag: '🇦🇺', rate: 1.52, locale: 'en-AU' },
  { code: 'NGN', country: 'Nigeria', flag: '🇳🇬', rate: 1500, locale: 'en-NG' },
  { code: 'GHS', country: 'Ghana', flag: '🇬🇭', rate: 15.5, locale: 'en-GH' },
  { code: 'ZAR', country: 'South Africa', flag: '🇿🇦', rate: 18.5, locale: 'en-ZA' },
  { code: 'AED', country: 'United Arab Emirates', flag: '🇦🇪', rate: 3.67, locale: 'en-AE' },
  { code: 'INR', country: 'India', flag: '🇮🇳', rate: 83, locale: 'en-IN' }
];

const STORAGE_KEY = 'gal_currency';
const DEFAULT_CODE = 'USD';

let current = DEFAULT_CODE;

export function getCurrency(code) {
  return CURRENCIES.find((c) => c.code === code) || CURRENCIES[0];
}

export function getCurrentCurrency() {
  return current;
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

// Format a USD amount in the active (or a given) currency.
export function formatMoney(usd, code = current) {
  const c = getCurrency(code);
  const value = Number(usd || 0) * c.rate;
  try {
    return value.toLocaleString(c.locale, { style: 'currency', currency: c.code });
  } catch {
    return `${c.code} ${value.toFixed(2)}`;
  }
}
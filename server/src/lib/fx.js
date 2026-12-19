// Display-only currency formatting for text the API generates.
//
// The ledger is always USD (NUMERIC(20,2)). This module converts USD amounts
// for MESSAGES ONLY — notifications, Telegram DMs and API replies — so a user
// who picked a currency on the website reads the same figure everywhere.
//
// Rates come from the same free feed the website uses and are cached in memory
// for 24 hours. On any failure the static table below is used, so text still
// renders. Nothing here ever changes a stored amount.

const CURRENCIES = {
  USD: 'en-US', GBP: 'en-GB', EUR: 'de-DE', CAD: 'en-CA', AUD: 'en-AU',
  KES: 'en-KE', GHS: 'en-GH', ZAR: 'en-ZA', AED: 'en-AE', INR: 'en-IN',
  CHF: 'de-CH', JPY: 'ja-JP', CNY: 'zh-CN', SEK: 'sv-SE', NZD: 'en-NZ',
  SGD: 'en-SG', HKD: 'zh-HK', KRW: 'ko-KR', BRL: 'pt-BR', MXN: 'es-MX'
};

// Static fallbacks (USD base) — refreshed from the live feed when available.
const STATIC_RATES = {
  USD: 1, GBP: 0.7825, EUR: 0.9334, CAD: 1.4437, AUD: 1.5535,
  KES: 130.32, GHS: 12.02, ZAR: 17.68, AED: 3.6725, INR: 92.39,
  CHF: 0.8682, JPY: 161.56, CNY: 6.713, SEK: 10.559, NZD: 1.8721,
  SGD: 1.3019, HKD: 7.8343, KRW: 1342.95, BRL: 5.7274, MXN: 19.9093
};

const RATES_URL = 'https://open.er-api.com/v6/latest/USD';
const CACHE_TTL = 24 * 60 * 60 * 1000;
const RETRY_AFTER_FAILURE = 10 * 60 * 1000;

// Matches a USD amount inside free text: "$1,234.56", "$500", "$ 12.5".
const USD_IN_TEXT = /\$\s?([0-9][0-9,]*(?:\.[0-9]{1,2})?)/g;

let rates = { ...STATIC_RATES };
let refreshedAt = 0;
let inFlight = null;

export function supportedCurrencies() {
  return Object.keys(CURRENCIES);
}

// Anything (database value, request body) -> a supported currency code.
export function normalizeCurrency(code) {
  const up = String(code || '').toUpperCase();
  return Object.prototype.hasOwnProperty.call(CURRENCIES, up) ? up : 'USD';
}

export function rateFor(code) {
  const target = normalizeCurrency(code);
  const live = rates[target];
  return Number.isFinite(live) && live > 0 ? live : STATIC_RATES[target] || 1;
}

// Refresh the in-memory table (no-op while the cache is fresh). Never throws.
export async function refreshRates({ force = false } = {}) {
  if (!force && Date.now() - refreshedAt < CACHE_TTL) return rates;
  if (inFlight) return inFlight;

  const options = typeof AbortSignal !== 'undefined' && AbortSignal.timeout
    ? { signal: AbortSignal.timeout(4000) }
    : {};

  inFlight = fetch(RATES_URL, options)
    .then((res) => (res.ok ? res.json() : null))
    .then((data) => {
      if (!data || !data.rates) {
        // Try again sooner than a full day if the feed was unhappy.
        refreshedAt = Date.now() - CACHE_TTL + RETRY_AFTER_FAILURE;
        return rates;
      }
      const next = { ...rates };
      for (const code of Object.keys(CURRENCIES)) {
        const value = Number(data.rates[code]);
        if (Number.isFinite(value) && value > 0) next[code] = value;
      }
      rates = next;
      refreshedAt = Date.now();
      return rates;
    })
    .catch(() => {
      refreshedAt = Date.now() - CACHE_TTL + RETRY_AFTER_FAILURE;
      return rates;
    })
    .finally(() => { inFlight = null; });

  return inFlight;
}

// Format a USD amount in the user's currency, e.g. "KSh 65,160.00".
export function formatMoney(usd, code = 'USD') {
  const target = normalizeCurrency(code);
  const value = Number(usd || 0) * rateFor(target);
  const safe = Number.isFinite(value) ? value : 0;
  try {
    return safe.toLocaleString(CURRENCIES[target], { style: 'currency', currency: target });
  } catch {
    return `${target} ${safe.toFixed(2)}`;
  }
}

export function formatUsd(usd) {
  return formatMoney(usd, 'USD');
}

// Rewrite USD amounts embedded in text into the user's currency. This is what
// lets notification bodies (and older rows already stored with "$") follow the
// currency the user selects, without a schema change or a backfill.
export function localizeMoneyText(text, code = 'USD') {
  if (typeof text !== 'string' || !text) return text;
  const target = normalizeCurrency(code);
  if (target === 'USD') return text;
  return text.replace(USD_IN_TEXT, (_match, digits) =>
    formatMoney(Number(String(digits).replace(/,/g, '')), target)
  );
}

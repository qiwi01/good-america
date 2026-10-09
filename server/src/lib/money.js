// Money helpers. All money crosses the API as decimal strings like "1250.00".
// We never use JS floats for arithmetic on user balances.

const MONEY_RE = /^(0|[1-9]\d*)(\.\d{1,2})?$/;

export function isValidAmount(str) {
  return typeof str === 'string' && MONEY_RE.test(str) && str.length <= 21;
}

// Add two positive decimal strings ("12.30" + "0.70" => "13.00").
// Implemented on integer cents to avoid float error.
export function toCents(str) {
  const [whole, frac = '0'] = String(str).split('.');
  return BigInt(whole) * 100n + BigInt(frac.padEnd(2, '0'));
}

export function fromCents(cents) {
  const neg = cents < 0n;
  const abs = neg ? -cents : cents;
  const whole = abs / 100n;
  const frac = String(abs % 100n).padStart(2, '0');
  return `${neg ? '-' : ''}${whole}.${frac}`;
}

export function addMoney(...amounts) {
  return fromCents(amounts.reduce((acc, a) => acc + toCents(a), 0n));
}

export function subMoney(a, b) {
  return fromCents(toCents(a) - toCents(b));
}

export function cmpMoney(a, b) {
  const ca = toCents(a);
  const cb = toCents(b);
  return ca < cb ? -1 : ca > cb ? 1 : 0;
}

// Normalize a numeric DB value (string) to a 2-decimal string.
export function normalizeMoney(v) {
  if (v === null || v === undefined) return '0.00';
  const s = String(v);
  return s.includes('.') ? s.padEnd(s.indexOf('.') + 3, '0').slice(0, s.indexOf('.') + 3) : `${s}.00`;
}

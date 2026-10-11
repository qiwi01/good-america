// Interest rate maths shared by the plan API, the funding flow and the hourly
// accrual job. Kept free of database access so it can be imported anywhere
// without side effects.
//
// Rates are MONTHLY. A plan's rate is its monthly rate in basis points
// (e.g. 1200 = 12% per month). Interest compounds hourly, so within a month
// the balance grows a little every hour and reproduces the monthly curve:
//
//     value = principal * (1 + monthlyRate)^(months)
//     per-hour factor = (1 + monthlyRate)^(1 / HOURS_PER_MONTH)

export const HOURS_PER_MONTH = 730.5; // 30.4375 days * 24

/** Effective monthly rate in basis points. A plan's stated rate applies as-is. */
export function effectiveRateBps(baseBps) {
  return Number(baseBps);
}

/**
 * Project an investment. Interest compounds hourly over the term:
 *   value = principal * (1 + r)^(hours / HOURS_PER_MONTH)
 * `hours` uses an average 30.4375-day month.
 */
export function projectValue(principalStr, monthlyBps, months) {
  const principal = Number(principalStr);
  const rate = Number(monthlyBps) / 10000;
  const hours = Math.round(Number(months) * HOURS_PER_MONTH);
  const value = principal * Math.pow(1 + rate, hours / HOURS_PER_MONTH);
  return {
    principal: principal.toFixed(2),
    total: value.toFixed(2),
    interest: (value - principal).toFixed(2),
    effectiveRate: `${(rate * 100).toFixed(2)}%`,
    hours
  };
}

/**
 * Hourly growth factor matching projectValue exactly:
 *   value_n = value_0 * factor^n
 * so successive accrual rows reproduce the projected curve.
 */
export function hourlyFactor(monthlyBps) {
  return Math.pow(1 + Number(monthlyBps) / 10000, 1 / HOURS_PER_MONTH);
}

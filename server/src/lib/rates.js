// Interest rate maths shared by the plan API, the funding flow and the hourly
// accrual job. Kept free of database access so it can be imported anywhere
// without side effects.

// +0.5% for each full year held, on top of the plan's base rate.
export const TERM_BONUS_BPS_PER_YEAR = 50;
export const HOURS_PER_YEAR = 8760;

/** Effective annual rate in basis points for a plan held for `months`. */
export function effectiveRateBps(baseBps, months) {
  const years = Math.floor(Number(months) / 12);
  return Number(baseBps) + TERM_BONUS_BPS_PER_YEAR * years;
}

/**
 * Project an investment. Interest compounds hourly:
 *   value = principal * (1 + r/10000)^(hours/8760)
 * hours uses an average 30.4375-day month.
 */
export function projectValue(principalStr, annualBps, months) {
  const principal = Number(principalStr);
  const rate = Number(annualBps) / 10000;
  const hours = Math.round(Number(months) * 30.4375 * 24);
  const value = principal * Math.pow(1 + rate, hours / HOURS_PER_YEAR);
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
export function hourlyFactor(annualBps) {
  return Math.pow(1 + Number(annualBps) / 10000, 1 / HOURS_PER_YEAR);
}

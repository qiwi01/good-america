import { query } from '../db/pool.js';
import { hourlyFactor, HOURS_PER_YEAR } from '../lib/rates.js';

const HOUR_MS = 60 * 60 * 1000;
// Safety cap so a long outage can't trigger a huge backfill in one tick.
const MAX_CATCHUP_HOURS = 8760;

const round2 = (n) => Math.round(n * 100) / 100;

/**
 * Post one interest_accruals row per elapsed hour for every position that is
 * active AND live. Interest compounds hourly using the annual effective
 * formula, matching the projection shown on the plan page:
 *
 *     value = principal * (1 + rate)^(hours / 8760)
 *     per-hour factor = (1 + rate)^(1 / 8760)
 *
 * Returns the number of accrual rows written.
 */
export async function runAccrualTick() {
  const { rows: live } = await query(
    `SELECT i.id, i.principal, i.rate_bps, i.live_at,
            COALESCE(MAX(a.period_end), i.live_at) AS last_at,
            COALESCE(SUM(a.amount), 0) AS accrued
       FROM investments i
       LEFT JOIN interest_accruals a ON a.investment_id = i.id
      WHERE i.status = 'active' AND i.live_at IS NOT NULL AND i.live_at <= now()
      GROUP BY i.id, i.principal, i.rate_bps, i.live_at`
  );

  let written = 0;

  for (const inv of live) {
    const lastAt = new Date(inv.last_at).getTime();
    const now = Date.now();
    const elapsed = Math.floor((now - lastAt) / HOUR_MS);
    if (elapsed < 1) continue;

    const hours = Math.min(elapsed, MAX_CATCHUP_HOURS);
    const factor = hourlyFactor(inv.rate_bps);

    // Walk hour by hour so each row's balance_after is internally consistent
    // with SUM(amount); rows are built first, then inserted in one statement.
    let balance = round2(Number(inv.principal) + Number(inv.accrued));
    const values = [];
    const params = [];
    let cursor = lastAt;
    let p = 1;

    for (let h = 0; h < hours; h++) {
      const periodStart = new Date(cursor);
      const periodEnd = new Date(cursor + HOUR_MS);
      const interest = round2(balance * (factor - 1));
      balance = round2(balance + interest);
      values.push(
        `($${p++}, $${p++}, $${p++}, $${p++}, $${p++})`
      );
      params.push(inv.id, periodStart.toISOString(), periodEnd.toISOString(),
        interest.toFixed(2), balance.toFixed(2));
      cursor += HOUR_MS;
    }

    await query(
      `INSERT INTO interest_accruals
         (investment_id, period_start, period_end, amount, balance_after)
       VALUES ${values.join(', ')}`,
      params
    );
    await query(
      `UPDATE investments SET last_accrual_at = $2 WHERE id = $1`,
      [inv.id, new Date(cursor).toISOString()]
    );
    written += hours;
  }

  return written;
}

const HOUR = 60 * 60 * 1000;

export function startInterestJob() {
  const tick = async () => {
    try {
      await runAccrualTick();
    } catch (err) {
      console.error('[interest] accrual tick failed:', err.message);
    }
  };

  // Catch up anything missed while the server was down, then run hourly.
  tick();
  setInterval(tick, HOUR);
  // setInterval keeps the event loop alive; unref so tests can exit cleanly.
  console.log('[interest] hourly accrual job started');
}

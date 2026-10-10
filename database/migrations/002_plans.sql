-- 002: investment plans with amount bands, terms, and hourly interest accrual

-- Plan definition: a plan is an offering with an amount band, a term band, and
-- an annual interest rate expressed in basis points (600 = 6.00%).
ALTER TABLE offerings
  ADD COLUMN IF NOT EXISTS max_amount      NUMERIC(20,2),
  ADD COLUMN IF NOT EXISTS annual_rate_bps INTEGER,
  ADD COLUMN IF NOT EXISTS min_term_months INTEGER,
  ADD COLUMN IF NOT EXISTS max_term_months INTEGER;

-- A deposit request carries the plan it funds, so the amount band, term and
-- rate are locked at request time rather than at confirmation time.
ALTER TABLE deposit_requests
  ADD COLUMN IF NOT EXISTS offering_id INTEGER REFERENCES offerings(id),
  ADD COLUMN IF NOT EXISTS term_months INTEGER,
  ADD COLUMN IF NOT EXISTS rate_bps    INTEGER,
  -- Set when this deposit is a top-up to an EXISTING position. Confirming it must
  -- increase that position's principal, not create a second position.
  ADD COLUMN IF NOT EXISTS top_up_for  INTEGER REFERENCES investments(id);

-- Position lifecycle:
--   pending -> deposit confirmed, awaiting admin go-live (no interest yet)
--   active  -> admin marked live, hourly interest accrues
--   closed  -> matured / closed out
ALTER TABLE investments DROP CONSTRAINT IF EXISTS investments_status_check;
ALTER TABLE investments
  ADD CONSTRAINT investments_status_check
  CHECK (status IN ('pending','active','closed'));

ALTER TABLE investments ALTER COLUMN status SET DEFAULT 'pending';

ALTER TABLE investments
  ADD COLUMN IF NOT EXISTS term_months     INTEGER,
  ADD COLUMN IF NOT EXISTS rate_bps        INTEGER,
  ADD COLUMN IF NOT EXISTS live_at         TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS last_accrual_at TIMESTAMPTZ;

-- Append-only hourly interest accrual. One row per position per hour.
-- Accrued interest is deliberately NOT written to ledger_entries: it is not
-- withdrawable cash. Cash only ever comes from confirmed deposits.
CREATE TABLE IF NOT EXISTS interest_accruals (
  id            BIGSERIAL PRIMARY KEY,
  investment_id INTEGER NOT NULL REFERENCES investments(id),
  period_start  TIMESTAMPTZ NOT NULL,
  period_end    TIMESTAMPTZ NOT NULL,
  amount        NUMERIC(20,2) NOT NULL CHECK (amount >= 0),
  balance_after NUMERIC(20,2) NOT NULL CHECK (balance_after >= 0),
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_accruals_inv ON interest_accruals(investment_id, period_end DESC);

CREATE OR REPLACE FUNCTION forbid_accrual_mutation() RETURNS trigger AS $$
BEGIN
  RAISE EXCEPTION 'append-only table: UPDATE and DELETE are forbidden';
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS accrual_no_update_delete ON interest_accruals;
CREATE TRIGGER accrual_no_update_delete
  BEFORE UPDATE OR DELETE ON interest_accruals
  FOR EACH ROW EXECUTE FUNCTION forbid_accrual_mutation();

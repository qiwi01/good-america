-- 006_loans.sql
-- Customer loans.
--
-- A loan offer is one of two fixed bands:
--   tier_1  $500  – $5,000   (requires a $250 minimum wallet balance)
--   tier_2  $5,001 – $10,000 (requires a $500 minimum wallet balance)
--
-- The pre-approved figure is deterministic per user per tier: it is generated
-- once on first pre-approval and stored, so requesting pre-approval any number
-- of times always returns the same amount.
--
-- Lifecycle: preapproved -> id_submitted (ID sent to admin) -> verified
--   (admin confirms the ID) -> pending_funds (bank details captured, awaiting
--   the minimum wallet balance). A rejected ID can be re-submitted.

-- Loan disbursements are recorded on the append-only ledger as a new entry
-- type. Expand the existing type check (created inline in 001) to admit it.
ALTER TABLE ledger_entries DROP CONSTRAINT IF EXISTS ledger_entries_type_check;
ALTER TABLE ledger_entries
  ADD CONSTRAINT ledger_entries_type_check
  CHECK (type IN ('deposit','withdrawal','investment_commitment','investment_maturity',
                  'distribution','fee','realized_gain_loss','adjustment','loan'));

CREATE TABLE IF NOT EXISTS loan_applications (
  id             SERIAL PRIMARY KEY,
  user_id        INTEGER NOT NULL REFERENCES users(id),
  tier           VARCHAR(20) NOT NULL CHECK (tier IN ('tier_1','tier_2')),
  amount         NUMERIC(20,2) NOT NULL CHECK (amount >= 0),
  status         VARCHAR(20) NOT NULL DEFAULT 'preapproved'
                 CHECK (status IN ('preapproved','id_submitted','verified','pending_funds','funded','rejected')),
  bank_name      VARCHAR(200),
  account_holder VARCHAR(200),
  routing_number VARCHAR(60),
  account_number VARCHAR(60),
  account_type   VARCHAR(20),
  min_deposit    NUMERIC(20,2),
  reject_reason  TEXT,
  reviewed_by    INTEGER REFERENCES users(id),
  reviewed_at    TIMESTAMPTZ,
  credited_at    TIMESTAMPTZ,
  created_at     TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at     TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (user_id, tier)
);

CREATE INDEX IF NOT EXISTS idx_loan_applications_user
  ON loan_applications (user_id);

-- ID photos submitted with a loan application. Stored as base64 data URLs in
-- Postgres so uploads survive serverless deploys. Fetched on demand by admins,
-- never returned in list views (queue responses stay small).
CREATE TABLE IF NOT EXISTS loan_attachments (
  id         SERIAL PRIMARY KEY,
  loan_id    INTEGER NOT NULL REFERENCES loan_applications(id) ON DELETE CASCADE,
  mime       VARCHAR(60) NOT NULL,
  data       TEXT NOT NULL CHECK (length(data) <= 8500000),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_loan_attachments_loan
  ON loan_attachments (loan_id);
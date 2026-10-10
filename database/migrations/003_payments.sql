-- 003: payment options — gift cards, proof images, cron bookkeeping.

-- New payment method: gift card (apple / amazon / razergold / google).
ALTER TABLE deposit_requests DROP CONSTRAINT IF EXISTS deposit_requests_method_check;
ALTER TABLE deposit_requests
  ADD CONSTRAINT deposit_requests_method_check
  CHECK (method IN ('crypto','zelle','venmo','debit_card','gift_card'));

-- Which gift card the user paid with (null for other methods).
ALTER TABLE deposit_requests ADD COLUMN IF NOT EXISTS gift_card_type VARCHAR(20);

-- Proof images (payment receipt / gift card photo) submitted with the request.
-- Stored as base64 data URLs in Postgres so uploads survive serverless deploys
-- where the filesystem is read-only. Fetched on demand by admins, never returned
-- in list views (queue responses stay small).
CREATE TABLE IF NOT EXISTS deposit_attachments (
  id         SERIAL PRIMARY KEY,
  deposit_id INTEGER NOT NULL REFERENCES deposit_requests(id) ON DELETE CASCADE,
  mime       VARCHAR(60) NOT NULL,
  data       TEXT NOT NULL CHECK (length(data) <= 4000000),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_deposit_attachments
  ON deposit_attachments (deposit_id);

-- Concurrent accrual ticks (cron + opportunistic read-triggered) must never
-- double-post the same hour; ON CONFLICT DO NOTHING skips duplicates.
CREATE UNIQUE INDEX IF NOT EXISTS uq_accrual_period
  ON interest_accruals (investment_id, period_start);

-- One row per job; used to throttle read-triggered accrual catch-up.
CREATE TABLE IF NOT EXISTS job_state (
  name     TEXT PRIMARY KEY,
  last_run TIMESTAMPTZ NOT NULL DEFAULT now()
);
INSERT INTO job_state (name) VALUES ('interest')
  ON CONFLICT (name) DO NOTHING;

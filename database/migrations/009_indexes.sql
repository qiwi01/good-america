-- Hot-path indexes.
--
-- Every one of these backs a query the consoles run on each page load (user
-- lists, queues, a single user's history, the ledger totals). They are IF NOT
-- EXISTS so re-running is harmless.

-- Admin: "all users, newest first", and the per-user cash sub-select.
CREATE INDEX IF NOT EXISTS idx_users_created            ON users (created_at DESC);
CREATE INDEX IF NOT EXISTS idx_ledger_user_status       ON ledger_entries (user_id, status);

-- Notifications list per user.
CREATE INDEX IF NOT EXISTS idx_notifications_user_time  ON notifications (user_id, created_at DESC);

-- Deposit / withdrawal queues (pending only) and a single user's history.
CREATE INDEX IF NOT EXISTS idx_deposits_status          ON deposit_requests (status);
CREATE INDEX IF NOT EXISTS idx_deposits_user_time       ON deposit_requests (user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_withdrawals_status       ON withdrawal_requests (status);
CREATE INDEX IF NOT EXISTS idx_withdrawals_user_time    ON withdrawal_requests (user_id, created_at DESC);

-- Positions: scoped console overview + the accrual job's "active" scan.
CREATE INDEX IF NOT EXISTS idx_investments_user         ON investments (user_id, committed_at DESC);
CREATE INDEX IF NOT EXISTS idx_investments_status      ON investments (status, live_at);

-- Loan applications: console list + one user's applications.
CREATE INDEX IF NOT EXISTS idx_loans_user               ON loan_applications (user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_loans_status             ON loan_applications (status);

-- Mini admin role.
--
-- Roles now split the operations console in two:
--   admin / compliance  -> full console (super admin): every queue, every user,
--                          every ledger, offerings, reconciliation, audit
--   mini_admin          -> search ONE user at a time and manage that user's
--                          deposits, withdrawals, investments and loans
--
-- A mini admin can never list users, edit offerings, change roles/status, or
-- touch the ledger/audit views, and there is no delete path for transaction or
-- deposit history anywhere in the app (the ledger is append-only by trigger).

DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM pg_constraint
     WHERE conname = 'users_role_check' AND conrelid = 'users'::regclass
  ) THEN
    ALTER TABLE users DROP CONSTRAINT users_role_check;
  END IF;

  ALTER TABLE users ADD CONSTRAINT users_role_check
    CHECK (role IN ('investor', 'admin', 'compliance', 'mini_admin'));
END $$;

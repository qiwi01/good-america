-- Good America Law Firm — production schema
-- Money is NUMERIC(20,2). Ledger entries are append-only (enforced by trigger).

CREATE TABLE users (
  id                SERIAL PRIMARY KEY,
  email             VARCHAR(320) NOT NULL UNIQUE,
  password_hash     VARCHAR(100) NOT NULL,
  first_name        VARCHAR(100) NOT NULL,
  last_name         VARCHAR(100) NOT NULL,
  role              VARCHAR(20) NOT NULL DEFAULT 'investor'
                    CHECK (role IN ('investor','admin','compliance')),
  email_verified_at TIMESTAMPTZ,
  email_token       VARCHAR(64),
  mfa_secret        VARCHAR(64),
  mfa_enabled       BOOLEAN NOT NULL DEFAULT FALSE,
  phone             VARCHAR(30),
  status            VARCHAR(20) NOT NULL DEFAULT 'active'
                    CHECK (status IN ('active','suspended','closed')),
  created_at        TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at        TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Immutable ledger: every user-visible money movement is one or more entries.
-- credit increases the user's available cash, debit decreases it.
CREATE TABLE ledger_entries (
  id          BIGSERIAL PRIMARY KEY,
  user_id     INTEGER NOT NULL REFERENCES users(id),
  type        VARCHAR(30) NOT NULL CHECK (type IN (
                'deposit','withdrawal','investment_commitment','investment_maturity',
                'distribution','fee','realized_gain_loss','adjustment')),
  direction   VARCHAR(6) NOT NULL CHECK (direction IN ('credit','debit')),
  amount      NUMERIC(20,2) NOT NULL CHECK (amount > 0),
  status      VARCHAR(12) NOT NULL DEFAULT 'posted'
              CHECK (status IN ('pending','posted','rejected','cancelled')),
  reference   VARCHAR(120),
  memo        TEXT,
  created_by  INTEGER REFERENCES users(id),
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX idx_ledger_user ON ledger_entries(user_id, created_at DESC);

CREATE OR REPLACE FUNCTION forbid_ledger_mutation() RETURNS trigger AS $$
BEGIN
  RAISE EXCEPTION 'append-only table: UPDATE and DELETE are forbidden';
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER ledger_no_update_delete
  BEFORE UPDATE OR DELETE ON ledger_entries
  FOR EACH ROW EXECUTE FUNCTION forbid_ledger_mutation();

-- Funding requests (crypto / zelle / venmo / debit_card) — confirmed by admins.
CREATE TABLE deposit_requests (
  id            SERIAL PRIMARY KEY,
  user_id       INTEGER NOT NULL REFERENCES users(id),
  method        VARCHAR(20) NOT NULL CHECK (method IN ('crypto','zelle','venmo','debit_card')),
  amount        NUMERIC(20,2) NOT NULL CHECK (amount > 0),
  reference     VARCHAR(200) NOT NULL,
  instructions  TEXT,
  status        VARCHAR(12) NOT NULL DEFAULT 'pending'
                CHECK (status IN ('pending','confirmed','rejected')),
  reject_reason TEXT,
  reviewed_by   INTEGER REFERENCES users(id),
  reviewed_at   TIMESTAMPTZ,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE withdrawal_requests (
  id            SERIAL PRIMARY KEY,
  user_id       INTEGER NOT NULL REFERENCES users(id),
  amount        NUMERIC(20,2) NOT NULL CHECK (amount > 0),
  destination   VARCHAR(300) NOT NULL,
  status        VARCHAR(12) NOT NULL DEFAULT 'pending'
                CHECK (status IN ('pending','approved','rejected','paid')),
  reject_reason TEXT,
  reviewed_by   INTEGER REFERENCES users(id),
  reviewed_at   TIMESTAMPTZ,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE offerings (
  id                SERIAL PRIMARY KEY,
  slug              VARCHAR(120) NOT NULL UNIQUE,
  category          VARCHAR(30) NOT NULL CHECK (category IN (
                      'real_estate','private_funds','retirement','legal_support')),
  title             VARCHAR(200) NOT NULL,
  tagline           VARCHAR(300),
  operator_name     VARCHAR(300),
  summary           TEXT,
  strategy          TEXT,
  minimum_amount    NUMERIC(20,2),
  fees              TEXT,
  returns_text      TEXT,
  risks             TEXT,
  term_text         TEXT,
  withdrawal_text   TEXT,
  eligibility_text  TEXT,
  documents         JSONB NOT NULL DEFAULT '[]'::jsonb,
  status            VARCHAR(12) NOT NULL DEFAULT 'draft'
                    CHECK (status IN ('draft','published','closed')),
  sort_order        INTEGER NOT NULL DEFAULT 0,
  created_at        TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at        TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE investments (
  id          SERIAL PRIMARY KEY,
  user_id     INTEGER NOT NULL REFERENCES users(id),
  offering_id INTEGER NOT NULL REFERENCES offerings(id),
  principal   NUMERIC(20,2) NOT NULL CHECK (principal > 0),
  status      VARCHAR(12) NOT NULL DEFAULT 'active'
              CHECK (status IN ('active','closed')),
  committed_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  closed_at   TIMESTAMPTZ
);
CREATE INDEX idx_investments_user ON investments(user_id);

-- Valuations are recorded by admins; they never move cash — they inform
-- unrealized P&L display only.
CREATE TABLE valuations (
  id            SERIAL PRIMARY KEY,
  investment_id INTEGER NOT NULL REFERENCES investments(id),
  value         NUMERIC(20,2) NOT NULL CHECK (value >= 0),
  valuation_date DATE NOT NULL DEFAULT CURRENT_DATE,
  note          TEXT,
  created_by    INTEGER REFERENCES users(id),
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE site_documents (
  id          SERIAL PRIMARY KEY,
  offering_id INTEGER REFERENCES offerings(id),
  user_id     INTEGER REFERENCES users(id),
  title       VARCHAR(300) NOT NULL,
  kind        VARCHAR(40) NOT NULL,
  content     TEXT,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE support_tickets (
  id          SERIAL PRIMARY KEY,
  user_id     INTEGER NOT NULL REFERENCES users(id),
  subject     VARCHAR(300) NOT NULL,
  message     TEXT NOT NULL,
  status      VARCHAR(12) NOT NULL DEFAULT 'open'
              CHECK (status IN ('open','answered','closed')),
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE ticket_replies (
  id        SERIAL PRIMARY KEY,
  ticket_id INTEGER NOT NULL REFERENCES support_tickets(id),
  user_id   INTEGER NOT NULL REFERENCES users(id),
  message   TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE notifications (
  id        SERIAL PRIMARY KEY,
  user_id   INTEGER NOT NULL REFERENCES users(id),
  title     VARCHAR(300) NOT NULL,
  body      TEXT,
  read_at   TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Immutable audit log for sensitive actions.
CREATE TABLE audit_logs (
  id        BIGSERIAL PRIMARY KEY,
  actor_id  INTEGER REFERENCES users(id),
  action    VARCHAR(60) NOT NULL,
  entity    VARCHAR(60),
  entity_id VARCHAR(60),
  detail    JSONB,
  ip        VARCHAR(60),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE TRIGGER audit_no_update_delete
  BEFORE UPDATE OR DELETE ON audit_logs
  FOR EACH ROW EXECUTE FUNCTION forbid_ledger_mutation();

CREATE TABLE password_resets (
  id         SERIAL PRIMARY KEY,
  user_id    INTEGER NOT NULL REFERENCES users(id),
  token      VARCHAR(64) NOT NULL,
  expires_at TIMESTAMPTZ NOT NULL,
  used_at    TIMESTAMPTZ
);

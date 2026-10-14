-- Telegram bot integration.
--
-- telegram_links maps a Telegram account (telegram_id) to a platform user so the
-- interactive bot can show that user's portfolio/activity, and so the API can DM
-- them event notifications. Linking is a one-time code: the bot issues the code
-- (/link), the user types it on the website Account page, which binds user_id.

CREATE TABLE IF NOT EXISTS telegram_links (
  id          SERIAL PRIMARY KEY,
  telegram_id BIGINT      NOT NULL,               -- Telegram user ids exceed INT4
  user_id     INTEGER     REFERENCES users(id) ON DELETE CASCADE,
  link_code   TEXT,                                -- one-time claim code, cleared once used
  linked_at   TIMESTAMPTZ,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- One row per Telegram account.
CREATE UNIQUE INDEX IF NOT EXISTS telegram_links_telegram_id_key
  ON telegram_links (telegram_id);

-- Codes are unique only while still outstanding (many rows can share a NULL
-- user_id), so index non-null codes with a partial index.
CREATE UNIQUE INDEX IF NOT EXISTS telegram_links_code_key
  ON telegram_links (link_code) WHERE link_code IS NOT NULL;

-- A platform user may be linked to at most one Telegram account.
CREATE UNIQUE INDEX IF NOT EXISTS telegram_links_user_id_key
  ON telegram_links (user_id) WHERE user_id IS NOT NULL;

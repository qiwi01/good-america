-- Currency preference.
--
-- Display only: the ledger, deposits, loans and investments stay in USD
-- (NUMERIC(20,2)). The website stores the visitor's chosen currency here so
-- notifications, Telegram DMs and API messages can be written in the currency
-- they are actually reading, on any device.
--
-- The value is validated against the supported list in server/src/lib/fx.js,
-- so adding a currency there needs no migration.

ALTER TABLE users ADD COLUMN IF NOT EXISTS currency VARCHAR(3) NOT NULL DEFAULT 'USD';

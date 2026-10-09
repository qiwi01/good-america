# Good America Law Firm — Website & Investment Portal

Production-oriented full stack: public law firm website with a detailed investment section,
secure client accounts, a real append-only ledger for investments and transaction history, and
an administration console.

**Stack:** React 18 + Vite · Node.js + Express · PostgreSQL (money as `NUMERIC(20,2)`, never floats)

## Project layout

```
goodamericalawfirm/
├── client/          # React + Vite public site, client portal, admin console
├── server/          # Express API (auth, ledger, funding, investments, admin)
├── database/
│   └── migrations/  # SQL migrations (append-only ledger + audit triggers)
└── package.json     # root scripts
```

## Quick start

Requirements: Node 18+, PostgreSQL 14+ running locally (or a managed Postgres URL).

```bash
# 1. Install dependencies
npm run install:all

# 2. Configure the server
cp server/.env.example server/.env
#    Edit server/.env: set DATABASE_URL, a strong JWT_SECRET,
#    SEED_ADMIN_EMAIL / SEED_ADMIN_PASSWORD.

# 3. Create the database and apply migrations
createdb goodamerica
npm run migrate

# 4. Seed site content (4 published offerings + admin account)
npm run seed

# 5. Run (two terminals)
npm run dev:server    # API on :4000
npm run dev:client    # site on :5173 (proxies /api to :4000)
```

- Public site: http://localhost:5173
- Admin login: use `SEED_ADMIN_EMAIL` / `SEED_ADMIN_PASSWORD` → lands on `/admin`
- Register a normal account → verify email (link is logged to the server console and
  returned in the API response outside production) → `/portal`

## Core design rules (enforced in code + database)

1. **No demo or fabricated financial records.** New accounts start at `$0.00` with empty
   history. Seed data is limited to site content (offerings) and the admin login.
2. **Append-only ledger.** Every balance is `SUM(ledger_entries)`. There is no editable
   balance column. A `BEFORE UPDATE OR DELETE` trigger rejects mutations — including from
   admins. The same trigger protects `audit_logs`.
3. **Cash moves only through reviewed events:**
   - deposit confirmed by admin → `deposit` credit entry
   - withdrawal approved by admin → `withdrawal` debit entry (balance re-checked inside the transaction)
   - investing → `investment_commitment` debit + position, atomically
   - closing a position → `investment_maturity` credit + final valuation
4. **Valuations ≠ cash.** Admin-recorded valuations feed unrealized P/L display only;
   the UI states this wherever values appear.
5. **Money arithmetic** uses integer cents helpers (`server/src/lib/money.js`), not floats.

## Funding methods

Crypto, Zelle, Venmo and debit card are supported as **reference + admin confirmation**
flows (no third-party API keys required). Configure real business payment instructions
through the funding endpoint settings / before launch:

- Never present personal accounts or wallets — only the operator's business accounts.
- **Gift cards are not accepted for investment funding** (stated in UI and docs).
- To switch debit cards to a provider (e.g. Stripe), add an adapter in
  `server/src/routes/funding.js`; the request/confirmation ledger path stays the same.

## Security

- bcrypt (cost 12) password hashing, JWT in HttpOnly SameSite=Lax cookies (Secure in production)
- Optional TOTP two-factor authentication (RFC 6238, dependency-free implementation)
- Rate limiting on auth (30/15min) and API-wide (300/min)
- Helmet, CORS restricted to `CLIENT_URL`, role-based authorization (`investor` / `admin` / `compliance`)
- Immutable audit log for sensitive actions (login, confirmations, rejections, valuations, role/status changes)

## Launch checklist (business/legal)

- [ ] Confirm firm legal name, address, attorney names and bar numbers — replace placeholder content in `Attorneys.jsx` and `Contact.jsx`
- [ ] Identify the investment operator entity; put its real name in each offering (`Admin → Offerings`)
- [ ] Securities counsel review: registration/exemption status per offering before publishing
- [ ] Upload real offering documents; publish offerings only after legal sign-off
- [ ] Configure business funding accounts (crypto addresses, Zelle/Venmo business handles) — never personal
- [ ] Set strong `JWT_SECRET`, real `SEED_ADMIN_PASSWORD`, HTTPS, `PG_SSL=true` for managed Postgres
- [ ] Configure email delivery (currently logs verification/reset links to the server console)
- [ ] Privacy review, accessibility pass, penetration test

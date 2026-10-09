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

## Vercel deployment — multi-service project

Deploys to Vercel as **one project with two services** sharing `goodamericalawfirm.com`.

### Services (`vercel.json`)

| Service | Framework | Public or internal | Path |
|---|---|---|---|
| `client` | Vite (React) | **Public** | `https://goodamericalawfirm.com/` (catch-all `/(.*)` rewrite) |
| `server` | Express (Node.js API) | **Internal** | `https://goodamericalawfirm.com/api/*` (via `/api/(.*)` rewrite) |

Rewrite order: most-specific first — `/api/(.*)` → server, then `/(.*)` → client.

### Bindings

- The `server` service is **internal** (reachable only via the `/api` rewrite).
- The **calling** client service declares a binding to the server service:

  ```json
  "bindings": [
    { "type": "service", "service": "server", "format": "url", "env": "VITE_API_URL" }
  ]
  ```

  Vercel injects the server's internal URL as `VITE_API_URL` at runtime into the client service. Browser apps cannot read Vercel bindings, so `client/src/services/api.js` reads `process.env.VITE_API_URL || 'http://localhost:4000'` as its fallback — the fallback is never used in production.

### Server service env (injected by Vercel from `vercel.json`)

- `DATABASE_URL` (`@good-america-db` — existing secret)
- `JWT_SECRET` (`@good-america-jwt-secret` — existing secret)
- `SEED_ADMIN_EMAIL` (`@good-america-admin-email` — existing secret)
- `SEED_ADMIN_PASSWORD` (`@good-america-admin-password` — existing secret)

### How to deploy

1. Create a project on Vercel from this repository.
2. Add the four `@`-named secrets (referenced in `vercel.json`): `good-america-db`, `good-america-jwt-secret`, `good-america-admin-email`, `good-america-admin-password`.
3. Push this branch and trigger the build. Vercel auto-detects `client` and `server` services and sets up the public routing for you.

## Run locally (`vercel dev`)

`vercel dev` runs both services together and injects bindings (`VITE_API_URL` → server URL) for local testing exactly as production does.

## Build verification (client service)

```bash
cd client && npm run build
```

## Project layout

```
goodamericalawfirm/
├── client/        # React + Vite public site & client portal
├── server/        # Node.js + Express API (auth, ledger, funding, admin)
├── database/
│   └── migrations/ # 001_init.sql (append-only ledger + audit triggers)
├── vercel.json    # services config + public rewrites
└── README.md
```

## Local development

```bash
npm run dev:client     # http://localhost:5173
npm run dev:server     # http://localhost:4000
npm run migrate && npm run seed
```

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

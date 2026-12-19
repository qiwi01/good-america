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

Top-level rewrite order: most-specific first — `/api/(.*)` → server, then `/(.*)` → client.
The client service also declares its own SPA fallback rewrite (`/(.*)` → `/index.html`)
so deep links like `/verify-email` or `/admin/queues` serve the app shell instead of 404.

### No bindings needed

Both services live on the same domain, so the browser calls the API with same-origin
relative URLs (`/api/...`). `client/src/services/api.js` uses
`import.meta.env.VITE_API_URL || ''` — an empty base in production. Neither service calls
the other from server-side code, so **no bindings are declared**. (Bindings resolve at
runtime in functions only and cannot be read by browser code.)

### Environment variables (project-level — NOT in vercel.json)

In services mode, `env` is not a valid key inside a service definition. Set these in the
Vercel project (Dashboard → Settings → Environment Variables, or `vercel env add`) —
project env vars apply to all services:

| Variable | Used by | Notes |
|---|---|---|
| `DATABASE_URL` | server | Hosted Postgres connection string (e.g. Neon) — **required** |
| `JWT_SECRET` | server | Long random string — `openssl rand -hex 32` — **required** |
| `PG_SSL` | server | Optional — SSL auto-enables for non-local hosts (Neon/Supabase/RDS); set `true`/`false` only to override |
| `NODE_ENV` | server | `production` (enables `Secure` cookies) |
| `PUBLIC_URL` | server | `https://goodamericalawfirm.com` (email verification/reset links) |
| `CLIENT_URL` | server | `https://goodamericalawfirm.com` (CORS origin) |
| `SEED_ADMIN_EMAIL` | server | Admin login email (used by `npm run seed`) |
| `SEED_ADMIN_PASSWORD` | server | Admin login password (used by `npm run seed`) |
| `VITE_API_URL` | client | Leave unset — same-origin `/api` is used in production |

### Migrations & seed (run once per new database)

```bash
vercel env pull .env.production     # pulls production env vars locally
set -a; . ./.env.production; set +a
npm run migrate && npm run seed
```

### How to deploy

1. Create a Postgres database (e.g. Neon free tier) and note the connection string.
2. Create the Vercel project from this repository; attach the `goodamericalawfirm.com` domain.
3. Set the environment variables above for the Production environment.
4. Run migrations + seed against the production database (above).
5. Deploy: `vercel --prod`, or push to `main` if Git integration is connected.

## Run locally (`vercel dev`)

`vercel dev` runs both services together locally. The browser talks to the API through
the same-origin rewrites, so no bindings or extra env vars are required.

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
## Currency (display vs ledger)

The ledger is **always USD** (`NUMERIC(20,2)`); currency is a display and
preference layer on top of it. Nothing converted is ever stored as money.

- **Website** — the country/currency selector sits in the navbar of the public
  site, the client portal and the admin console. It is backed by
  `client/src/lib/currency.js` (20 currencies, live rates from `open.er-api.com`
  cached 24 h, static fallbacks) and `CurrencyContext`. Every amount rendered
  through `money()` follows it, including marketing copy, plan ranges, the
  projection calculator, statements and the ledger.
- **Money inputs** are typed in the selected currency and converted back to USD
  once, on submit (`parseAmount`). Hints show the USD ledger figure next to the
  converted one where the distinction matters.
- **Per-account preference** — picking a currency stores it on `users.currency`
  (`PUT /api/account/currency`, migration `007_user_currency.sql`), so the
  choice follows the user to another device.
- **Server-written text** — `server/src/lib/fx.js` formats USD amounts into the
  account's currency for notifications (`GET /api/support/notifications`),
  Telegram DMs (`lib/telegram.js`) and the bot's `/plans`, `/portfolio`,
  `/activity` and `/calculate` replies. Notification bodies stay stored in USD,
  so changing currency later re-renders old notifications correctly.
- **Server messages and errors** may still contain `$` amounts; the client
  rewrites them at the boundary (`localizeMoneyText` in `services/api.js`).
- **Admin console** shows both figures — e.g. `Ksh 65,160.00 (≈ $500.00)` — so
  operations staff can act on the USD ledger value while reading the converted
  amount. Admin inputs remain USD and are labelled as such.

> Deploy note: migration `007_user_currency.sql` adds `users.currency`. Run
> `npm run migrate` **before** deploying this version, because the auth
> middleware selects that column.


## Staff roles & consoles

| Role | Console | Can do |
|---|---|---|
| `admin` — **super admin** | `/admin` | Everything: queues, all users, all investments, loans, offerings, ledger, reconciliation, audit, roles/status |
| `compliance` | `/admin` | Same full console (review/oversight) |
| `mini_admin` — **mini admin** | `/mini-admin` | Search **one** client by email / name / user ID, then approve or reject that client's deposits, withdrawals, investments and loans |

Every global listing (`/api/admin/users`, `/queues`, `/ledger`, `/audit`, `/reconciliation`,
`/investments`, `/loans`, `/offerings`) is guarded by `requireSuperAdmin`, so a mini admin
receives `403` even if they call the API directly. Their only entry point is
`GET /api/admin/users/search?q=` — rate limited to 30/min, at least 3 characters (or a full
numeric user ID), and capped at 10 results, so it cannot be used as a client directory.
Opening a result calls `GET /api/admin/users/:id/overview`, which returns that client's
profile, balances, deposits, withdrawals, positions and loans, plus the append-only ledger.

**Nothing can delete history.** There is no delete endpoint for ledger entries, deposits or
withdrawals, and a database trigger rejects `UPDATE`/`DELETE` on `ledger_entries` and
`audit_logs`. A mini admin acts by posting review decisions, never by editing records.

Creating a mini admin:

```bash
# Option A — promote an existing (verified) account in Admin → Users → role dropdown
# Option B — seed one at deploy time:
SEED_MINIADMIN_EMAIL=support@goodamericalawfirm.com \
SEED_MINIADMIN_PASSWORD='a-strong-password' \
npm run seed
```

Mini admins sign in at `/login?next=/mini-admin` (or are sent to `/mini-admin` automatically).

> Deploy note: migration `008_mini_admin.sql` widens the `users.role` constraint to include
> `mini_admin`. Run `npm run migrate` before deploying this version.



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

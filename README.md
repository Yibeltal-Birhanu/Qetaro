# TeraHub

TeraHub is a multi-tenant appointment and queue platform for clinics, salons,
barbershops and spas, starting in Hawassa, Ethiopia.

The product rulebook for contributors and AI agents is `Qetaro_AGENT_RULES.md`. Read it
before changing code. The full product specification lives in
`docs/product/qetaro-spec-extract.txt`.

## Stack

- Next.js 15 (App Router, React 19, TypeScript strict), Tailwind CSS 4
- PostgreSQL 17 via Prisma
- Vitest for unit tests, a scripted HTTP smoke test for end-to-end checks

Architecture decisions are recorded in `docs/architecture/architecture.md`.

## Business registration

### Temporary payment testing

Local development and the current TeraHub Vercel and Render projects use simulated payments while CHAPA_SECRET_KEY is empty. Set QETARO_PAYMENT_MODE=demo to opt in elsewhere. Use QETARO_PAYMENT_MODE=live on **both** hosts to end testing. Any nonempty gateway key disables simulation on that server. Remove the temporary deployment defaults in src/modules/billing/mode.ts before launch.

Approval immediately publishes active branches during testing. A test plan selection records an audit event only. Test deposits reserve real appointment slots without collecting money or creating refund obligations. Update the mobile app before testing. When testing ends, owners without existing access need a real subscription. Review test appointments before inviting customers.

Owners register at `/business`. See [business setup, Chapa plans and deployment](docs/business-onboarding.md).

## Getting started (Windows)

```powershell
npm install

# Start the local PostgreSQL (port 5433) and ensure the databases exist.
npm run db:start

# Apply migrations, then create demo data.
npm run db:deploy      # or: npm run db:migrate  (development, can reset)
npm run db:seed

npm run dev            # http://localhost:3000
```

`db:start` uses the PostgreSQL binaries shipped by the embedded-postgres package in
`node_modules` (or `.tools/postgres` if extracted there) and keeps its data in
`.data/postgres`. No Windows service or administrator rights are needed. Stop it with
`npm run db:stop`.

### Demo accounts

Seeded accounts share the password `QetaroDemo!2026`:

| Phone | Role |
| --- | --- |
| `0900000001` | Platform admin |
| `0911000001` | Clinic owner |
| `0911000005` | Clinic receptionist |
| `0911000002` | Salon owner |
| `0911000003` | Barbershop owner |

The platform administrator signs in at `/admin/login`.
| `0912000001`–`0912000003` | Customers |

## Checks

```powershell
npm run typecheck      # tsc --noEmit
npx eslint .           # lint
npm test               # unit tests
npm run build          # production build
npm run test:auth      # Chrome Back/Forward checks on a seeded local dev server
npm run smoke          # HTTP checks; needs `npm run dev` running and a seeded database
```

`npm run test:auth` uses installed Chrome at desktop and phone widths. It creates synthetic customer accounts in the local database and checks registration, customer and staff logins, admin access, logout, and history navigation. Pass a local URL for a different port, e.g. `npm run test:auth -- http://127.0.0.1:3083`.

`npm run smoke` exercises the real booking transaction, retry safety, concurrent
booking, tenant isolation and page access rules against a running server.

## Project layout

```
src/app/          pages and /api/v1 route handlers
src/modules/      domain modules (identity, directory, catalog, scheduling,
                  appointments, queue, notifications, audit, admin)
src/components/   UI components
src/lib/          shared helpers (session, db, errors, datetime, phone, password)
prisma/           schema, migrations, seed
scripts/          local database helper, smoke test
docs/             product, architecture, API and database documentation
```

Module boundaries and rules: `docs/architecture/architecture.md`.
API reference: `docs/api/api.md`. Database design: `docs/database/schema.md`.

## Configuration

Copy `.env.example` to `.env` and adjust. Never commit `.env`.

| Variable | Purpose |
| --- | --- |
| `DATABASE_URL` | PostgreSQL connection string |
| `TEST_DATABASE_URL` | Dedicated local qetaro_test database with migrations applied |
| `SESSION_SECRET` | Long random value; sessions are opaque tokens hashed at rest |
| `APP_URL` | Public base URL of the app |
| `NODE_ENV` | `development` or `production` |

## Workspaces and role checks

Use /admin/login for platform administration. In Accounts, choose Add listing for an active customer with permission to apply on their behalf. The account becomes the owner after submission. Verification and subscription rules still apply. Suspending a user ends their sessions. Suspend a business separately under Verification to take its listing offline.

The platform console excludes business-linked accounts, worker records, service management, booking histories and queues. Owners and managers control team profiles, services, settings and reports. Receptionists can handle the business calendar, bookings and walk-ins. Providers can view and update appointments assigned to an active employee profile linked to their sign-in account. Only pending applications allow audited owner ID and TIN review. Public listings show professional display profiles and bookable services. The directory separates on-site appointments from home visits and withholds independent providers’ phone numbers. The payments page records manual refund decisions after external processing. It never transfers funds.

For a repeatable local check, point a development server at a dedicated, migrated and seeded test database. Set a temporary BUSINESS_ID_KEY and enable demo payments. Run `node scripts/workspace-check.mjs http://127.0.0.1:3083` with the correct local port. The script adds synthetic accounts, applications, visits and audit rows. It must only be used on a disposable local instance.

## Customer and home visit mobile app

See [Flutter setup and local testing](mobile/README.md) for the Android and iOS booking app.

## Appointment deposits

Run `npm run db:deploy` and `npm run db:generate` before upgrading the API. Restart the server after upgrading. Online bookings with a positive ETB price use the configured Chapa merchant. Explicitly free services skip checkout. Services without a price require the customer to contact the branch. Staff can still record appointments directly.

Set `CHAPA_SECRET_KEY` and `APP_URL` on the server. Chapa must be able to reach the public callback URL at `/api/v1/customer/deposits/callback`. Use a Chapa test key with a development server and a reachable test URL. Production requires HTTPS and a live key. Keep credentials out of the app.

A single active checkout holds the customer's slot for up to 10 minutes. Half the service price is rounded up to the nearest santim and the remainder is due at the branch. The server verifies the charge before issuing a reference. Both clients can check pending payments through My appointments. Paid appointments keep their original price and deposit when moved. Admin billing flags late payments, payments for unavailable slots and cancelled paid appointments for manual refund review. Reconcile these against the Chapa reference. Refunds and transfers to businesses are manual.

## Hosting

Vercel serves the Next.js site and its same-origin routes. The Render Blueprint runs the same application for mobile clients. Both use the same PostgreSQL schema. The readiness check at `/api/v1/health` returns HTTP 503 when the database or deposit table is unavailable.

- Use the pooled Neon connection for `DATABASE_URL` on both hosts. For migrations, use the direct connection as `DATABASE_URL` and run `npm run db:deploy` once before rolling out schema changes. Do not run the demo seed in production.
- Set `APP_URL` to the public website origin on both hosts. Set a separate random `SESSION_SECRET` on each host and the same 32-byte base64 `BUSINESS_ID_KEY` on both. Back up that key securely before collecting IDs.
- Configure the same live Chapa merchant credentials on both hosts before accepting payments. A callback can reach the website even when checkout started from the mobile API.
- Use `npm run build:hosted` for a fresh Prisma client and production Next.js build. Render uses its assigned port. The Flutter build accepts the API origin through `--dart-define=QETARO_API_URL=https://your-api-host`.

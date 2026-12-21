# Qetaro Architecture Decision Record

Status: accepted for Version 1 (pilot build)
Date: 7 December 2026
Supersedes: nothing. Amends the stack table in the baseline specification.

## 1. Context

The baseline specification recommends ASP.NET Core for the API and React or Next.js for
the web clients. The project owner has directed that the implementation not use .NET and
that the frontend be React. The same product rules, data model and acceptance scenarios
still apply.

## 2. Decision

Qetaro Version 1 is a single TypeScript modular monolith built on Next.js (App Router,
React 19) with PostgreSQL.

| Layer | Choice | Rationale |
| --- | --- | --- |
| UI | Next.js App Router, React, TypeScript strict, Tailwind CSS | One deployable, server rendering for first paint, small client bundles, no separate frontend build. |
| Server | Next.js Route Handlers under `/api/v1`, server components for reads | Same modular monolith boundary; the API is a thin adapter over use cases. |
| Domain | Pure TypeScript modules in `src/modules` | Framework free. Unit testable without a database. |
| Persistence | PostgreSQL 17 via Prisma, raw SQL migrations for constraints | Relational integrity, `tstzrange` exclusion constraints, transactions. |
| Auth | Opaque session tokens, hashed at rest, HttpOnly cookie | Revocable, no client-side token storage, simpler than JWT refresh rotation. |
| Password hashing | Argon2id (`@node-rs/argon2`) | Modern adaptive hashing as required by the rules. |
| Realtime | Polling with revalidation for the pilot, SignalR-equivalent transport deferred | Queue UI is a later phase; polling is honest and cheap at pilot scale. |
| Jobs | Outbox table plus an idempotent drain endpoint and a scheduled worker command | Notifications never block a booking. Provider integration is not assumed. |
| Tests | Vitest for unit and integration tests, Playwright MCP for browser verification | Concurrency tests run against real PostgreSQL. |

A separate Node API process was considered and rejected: it doubles deployment and
CORS surface for no benefit at pilot scale. Module boundaries are enforced by directory
and import rules, not by process separation.

## 3. Module boundaries

```
src/modules/
  identity/        users, sessions, password hashing, current user
  directory/       businesses, branches, business settings, verification
  catalog/         services, employees/providers, provider-service eligibility
  scheduling/      recurring schedules, breaks, availability blocks, slot engine
  appointments/    booking, cancellation, reschedule, attendance, references
  queue/           queue sessions, tickets, counters, transitions (schema + rules only in this increment)
  notifications/   outbox, templates, delivery attempts
  audit/           append only audit log
  reporting/       operational aggregates
```

Rules:

- A module owns its tables. It never reads another module's tables directly; it calls
  that module's use case functions.
- `src/modules/*/domain` holds pure functions and types. No Prisma import.
- `src/modules/*/*.service.ts` orchestrates with Prisma inside `db.$transaction`.
- Route handlers authenticate, validate with zod, call a use case, map errors to HTTP.
- UI never talks to Prisma.

## 4. Authorization and tenant isolation

- Every request resolves a `Session` from the cookie, then loads `BusinessMember` rows.
- Business scoped operations take `businessId` from the membership check, never from
  the request body. Branch access is verified against the business.
- Customer scoped operations always constrain by `customerId = session.userId`.
- Unauthorized resources return 404 where existence itself is sensitive.
- Integration tests assert Business A cannot read or mutate Business B data.

## 5. Booking correctness

`createAppointment` runs in one PostgreSQL transaction:

1. Insert or look up the idempotency key. If present, return the stored result.
2. `SELECT id FROM employees WHERE id = $1 FOR UPDATE` to serialize bookings and
   blocks for the same provider.
3. Re-run the pure availability check for the requested instant against schedules,
   business hours, blocks, active appointments and policy.
4. Insert the appointment.
5. Insert the outbox row and audit row.
6. Commit.

Two independent protections exist:

- The row lock serializes concurrent requests inside Qetaro.
- A partial exclusion constraint rejects overlapping active appointments for the same
  provider even if application code regresses:

```sql
ALTER TABLE appointments
  ADD CONSTRAINT appointments_no_overlap
  EXCLUDE USING gist (
    employee_id WITH =,
    tstzrange(starts_at, ends_at, '[)') WITH &&
  )
  WHERE (status IN ('CONFIRMED', 'ARRIVED', 'IN_SERVICE'));
```

Availability blocks are compared in the same locked transaction. The database reports
`23P01` on violation; the service maps it to `slot_unavailable` (HTTP 409).

## 6. Time handling

- All instants are stored as `timestamptz` in UTC.
- Branch wall clock hours are stored as local `TIME` plus weekday.
- Conversion uses `date-fns-tz` with the branch timezone, default
  `Africa/Addis_Ababa`.
- Every date boundary test asserts the UTC instant, not the formatted string.

## 7. Localization

- Copy lives in `src/lib/i18n` dictionaries (English complete, Amharic scaffolded).
- Phone numbers are normalized to `+251...` before storage.
- Currency is ETB, formatted with `Intl.NumberFormat`.
- Layouts are tested with Ethiopic script text expansion.

## 8. Consequences

- Positive: one language, one deploy unit, shared types between UI and server, fast
  iteration for a small team.
- Negative: no compile-time module boundary enforcement (mitigated by conventions and
  review), and Next.js server runtime coupling.
- Deferred: Flutter customer app, SignalR-style push, SMS provider, subscription
  billing. None of these are claimed as implemented.

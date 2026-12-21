# Qetaro Database Design (Version 1)

PostgreSQL 17. UUID primary keys (`gen_random_uuid()`). Instants are `timestamptz`
(UTC). Money is `numeric(12,2)` with an explicit `currency` column (ETB). Nothing is
hard deleted; operational records carry status and history.

## Entity list

| Table | Purpose | Key constraints |
| --- | --- | --- |
| `users` | Accounts for customers, staff, admins | unique normalized `phone`; unique lower `email` when present |
| `sessions` | Opaque session tokens | token stored as SHA-256 hash; expiry index |
| `businesses` | Tenant boundary | `category in (CLINIC, SALON, BARBERSHOP, SPA)`, unique `slug` |
| `business_members` | Who may act for a business | unique `(business_id, user_id)` |
| `branches` | Physical locations | `timezone` default `Africa/Addis_Ababa` |
| `branch_hours` | Opening hours per weekday | unique `(branch_id, weekday)` |
| `business_settings` | Policies, one row per business | lead time, horizon, cutoff, slot interval, buffer, grace, booking paused, calendar reviewed at |
| `employees` | Providers (doctors, stylists, barbers) | active flag, optional user link, specialty |
| `services` | Bookable offerings | `duration_minutes > 0`, price nullable |
| `employee_services` | Provider eligibility | unique `(employee_id, service_id)` |
| `employee_schedules` | Recurring weekly availability | `start_time < end_time`, effective range |
| `availability_blocks` | Breaks, leave, external bookings | `ends_at > starts_at`, reason enum |
| `appointments` | Reserved future capacity | `ends_at > starts_at`, unique `reference`, partial exclusion on active statuses |
| `appointment_status_history` | Append only transitions | actor, from, to, reason, timestamp |
| `idempotency_keys` | Retry protection | unique `(user_id, scope, key)` |
| `queue_counters` | Per branch per day numbering | unique `(branch_id, queue_date)` |
| `queue_sessions` | Open/closed queue sessions | status, opened/closed by |
| `queue_tickets` | Walk-in positions | unique `(branch_id, queue_date, ticket_number)`, one active ticket per customer per branch (partial unique) |
| `queue_events` | Append only ticket transitions | from, to, actor, reason |
| `notifications_outbox` | Durable messages to send | status, attempts, scheduled_at |
| `notification_attempts` | Delivery diagnostics | provider, outcome, error code |
| `audit_logs` | Privileged and important changes | actor, business, action, entity, metadata |
| `feedback` | Post-service rating | rating 1..5, exactly one source record |

## Booking overlap constraint

```sql
CREATE EXTENSION IF NOT EXISTS btree_gist;

ALTER TABLE appointments
  ADD CONSTRAINT appointments_no_overlap
  EXCLUDE USING gist (
    employee_id WITH =,
    tstzrange(starts_at, ends_at, '[)') WITH &&
  )
  WHERE (status IN ('CONFIRMED', 'ARRIVED', 'IN_SERVICE'));
```

Blocks cannot participate in that constraint because they live in another table. The
booking transaction and the create-block transaction both take
`SELECT id FROM employees WHERE id = $1 FOR UPDATE` before checking conflicts, so the
two operations serialize per provider. The exclusion constraint is the second line of
defence for appointments.

## Indexes

- `appointments (employee_id, starts_at)`, `appointments (branch_id, starts_at)`,
  `appointments (customer_id, starts_at desc)`
- `availability_blocks (employee_id, starts_at)`
- `business_members (user_id)`, `business_members (business_id, role)`
- `services (branch_id, active)`, `employees (branch_id, active)`
- `queue_tickets (branch_id, status, created_at)`
- `audit_logs (business_id, created_at desc)`, `notifications_outbox (status, scheduled_at)`

## Tenant isolation

Application authorization is the primary control. Every business query takes the
business id from the verified membership, never from client input. PostgreSQL row level
security is left as a documented future defence in depth, not claimed as active.

## Seed data

`npm run db:seed` creates demo businesses in Hawassa with realistic names, services,
staff and schedules: one clinic (appointments only), one salon and one barbershop
(appointments plus queue modelled), one platform admin. Seed data is synthetic and
separate from any real customer data.

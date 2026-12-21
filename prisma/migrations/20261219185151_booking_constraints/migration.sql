-- Booking correctness constraints that Prisma's schema cannot express.
-- See docs/database/schema.md.

-- btree_gist lets a GiST index mix equality on a uuid with range overlap.
CREATE EXTENSION IF NOT EXISTS btree_gist;

-- Two customers must never hold overlapping active appointments for the same
-- provider. This is the backstop behind the row lock taken in the booking
-- transaction; application code alone is not trusted to prevent double booking.
ALTER TABLE appointments
  ADD CONSTRAINT appointments_no_overlap
  EXCLUDE USING gist (
    employee_id WITH =,
    tstzrange(starts_at, ends_at, '[)') WITH &&
  )
  WHERE (status IN ('CONFIRMED', 'ARRIVED', 'IN_SERVICE'));

-- References of the form QT-YY-NNNNNN are drawn from a single sequence so a
-- retry or a concurrent booking can never reuse a number.
CREATE SEQUENCE IF NOT EXISTS appointment_reference_seq
  AS BIGINT
  START WITH 1
  MINVALUE 1;

-- Email addresses are unique regardless of case; NULL stays distinct.
CREATE UNIQUE INDEX IF NOT EXISTS users_email_lower_unique
  ON users (lower(email))
  WHERE email IS NOT NULL;

-- A customer may hold only one active walk-in ticket per branch per day.
-- Waiting, called and serving are the active states (see modules/queue/rules).
CREATE UNIQUE INDEX IF NOT EXISTS queue_tickets_one_active_per_customer
  ON queue_tickets (branch_id, queue_date, customer_id)
  WHERE customer_id IS NOT NULL
    AND status IN ('WAITING', 'CALLED', 'SERVING');

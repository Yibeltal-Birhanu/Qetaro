BEGIN;
ALTER TABLE businesses
  ADD COLUMN legacy_access boolean NOT NULL DEFAULT true,
  ADD COLUMN paid_until timestamptz(6);
ALTER TABLE businesses ALTER COLUMN legacy_access SET DEFAULT false;

CREATE TYPE "CheckoutStatus" AS ENUM ('PENDING', 'PAID', 'FAILED');
CREATE TABLE business_payments (
  id uuid PRIMARY KEY,
  business_id uuid NOT NULL REFERENCES businesses(id) ON DELETE RESTRICT ON UPDATE CASCADE,
  owner_id uuid NOT NULL,
  amount numeric(12,2) NOT NULL CHECK (amount > 0),
  currency varchar(3) NOT NULL CHECK (currency = 'ETB'),
  months integer NOT NULL CHECK (months IN (1, 3, 8, 12)),
  status "CheckoutStatus" NOT NULL DEFAULT 'PENDING',
  checkout_url text,
  reference text UNIQUE,
  created_at timestamptz(6) NOT NULL DEFAULT now(),
  paid_at timestamptz(6),
  CHECK (status <> 'PAID' OR (paid_at IS NOT NULL AND reference IS NOT NULL))
);
CREATE INDEX business_payments_business_id_created_at_idx ON business_payments(business_id, created_at);
CREATE UNIQUE INDEX one_pending_checkout ON business_payments(business_id) WHERE status = 'PENDING';
COMMIT;

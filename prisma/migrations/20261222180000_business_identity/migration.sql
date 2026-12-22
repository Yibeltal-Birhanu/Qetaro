BEGIN;
CREATE TABLE business_identities (
  business_id uuid PRIMARY KEY REFERENCES businesses(id) ON DELETE CASCADE ON UPDATE CASCADE,
  revision uuid NOT NULL UNIQUE,
  owner_id uuid NOT NULL,
  payload bytea NOT NULL,
  uploaded_at timestamptz(6) NOT NULL DEFAULT now()
);
ALTER TABLE business_payments ADD COLUMN coverage_end timestamptz(6);
COMMIT;

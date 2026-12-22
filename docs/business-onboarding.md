# Business onboarding and subscriptions

Owners start at `/business`. They can use their existing personal account or create one.
Registration requires a ten-digit Ethiopian business TIN and one owner ID photo.
A JPEG or PNG must be at most 5 MB, at least 240 pixels per side and at most 25 megapixels.
The server normalizes the photo, removes metadata and encrypts the TIN and image together
before writing them to the private business_identities table. Never log or cache documents.
See the [Ethiopian registration guide](https://cmims.ethiocta.gov.et/documents/stakeholder-registration-guide.pdf?lang=en#page=3)
for the TIN format. A format check does not verify the number against a government registry.

An account with an active business membership uses its current workspace. Self-service
registration creates one business, one branch in Hawassa and the first provider, service,
assignment and recurring schedule in one transaction. Opening hours use East Africa Time.
More services, staff, breaks and policies can be configured after activation.

A platform administrator reviews the application at `/admin/verification`.
The reviewer opens **Review details**, checks the owner’s photo, TIN, contacts, locations,
services, prices and schedule, and confirms the check. Document views are audited. The
approving admin must have opened the current upload. Replacing a rejected submission
invalidates earlier reviews. Existing approved businesses keep their existing access.
Previously verified, suspended businesses without an upload may be reinstated.

The owner returns to `/business` to see the decision and pay after approval. A rejected or suspended
business needs administrator review. The admin payment page at `/admin/billing` records
the most recent 100 checkout attempts.

| Business | Initial workflow |
| --- | --- |
| Clinic | Doctor consultations, external time blocks and mandatory calendar review before online bookings. No walk-ins. |
| Barbershop | Barber assignments, cuts and shaves, five-minute start intervals and walk-in tickets. |
| Spa | Therapist assignments, treatments, 15-minute turnover buffer and walk-in tickets. |
| Salon | Stylist assignments, styling and colour services and walk-in tickets. |

Durations are editable examples. The owner chooses service prices separately from Qetaro fees.
Walk-ins are staff-issued, numbered tickets for the current branch day. They do not reserve
calendar time. Staff must check booked visits before serving walk-ins. Refresh to see changes
made by another workstation. There is no automatic customer reminder or queue display.

## Plans and enforcement

All categories use the same prepaid prices. Owners renew manually through Subscription.

| Calendar months | ETB |
| ---: | ---: |
| 1 | 2,000 |
| 3 | 5,000 |
| 8 | 8,000 |
| 12 | 10,000 |

A verified payment adds calendar months in Africa/Addis_Ababa from the later of the
current expiry and verification time. On expiry, business tools, public listings and new
bookings are unavailable. Existing appointments remain on record. Review upcoming appointments
and renew before expiry. Existing businesses at migration time retain their previous access.
Suspension overrides subscription access. The demo seed creates exempt accounts and must
never be run in production.

## Deployment and reconciliation

1. Set BUSINESS_ID_KEY in the server secret store to 32 random bytes encoded as base64.
   Use the same key across replicas. Back it up separately from PostgreSQL. Losing this key
   makes existing IDs unreadable. Changing it requires a controlled re-encryption migration.
   Limit access to the review role. Set a document retention and deletion policy before
   accepting real submissions. There is no automatic retention job. Configure the reverse
   proxy for 6 MB multipart requests. Back up PostgreSQL. Stop local Node processes using Prisma before regenerating the
   client on Windows. Run `npm run db:generate`, `npm run db:deploy` and `npm run build`.
   Deploy the updated application to all instances together. Old builds do not enforce payment.
2. Configure `APP_URL` as the externally reachable HTTPS origin and `CHAPA_SECRET_KEY`
   in the server secret store. Use separate databases for test and live environments.
   Test credentials are for development only. Without configuration the pay buttons stay disabled.
3. Verify a test checkout for each term with Chapa before enabling the live key.
   Confirm the redirect destination, amount, currency, reference, expiration, duplicate callback
   and failed or cancelled checkout. Test public access, staff permissions and clinic review.
4. The server initializes a hosted checkout. Chapa calls
   `GET /api/v1/billing/callback?payment=<uuid>`. The return URL adds `&return=1`.
   Both paths verify directly with Chapa. A client-supplied status cannot activate a plan.
   The owner can use Check payment if a callback was missed. Pending checkouts can be resumed
   or cancelled. After checkout the owner sees a printable receipt with the payment
   reference and the coverage date. Pending payments are checked up to three more times
   after return. The most recent 20 orders are visible to owners. Verify any disputed charge against the merchant dashboard before retrying.
5. Monitor failed callbacks and pending attempts. Handle refunds, reversals and disputes
   through Chapa and review access manually. There is no automatic reconciliation worker,
   auto-debit, refund automation or production monitoring bundled here.

## Testing

Set `TEST_DATABASE_URL` to a dedicated local `qetaro_test` database, apply migrations to
that database and run `npm run test:integration`. Tests create and remove their own fixtures
and simulate Chapa responses. They do not send payments.

[Chapa checkout](https://developer.chapa.co/integrations/accept-payments) ·
[Verification](https://developer.chapa.co/integrations/verify-payments) ·
[Cancellation](https://developer.chapa.co/integrations/transaction-cancel)

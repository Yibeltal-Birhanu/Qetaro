# Business onboarding and subscriptions

Owners start at `/business`. They can use their existing personal account or create one.
An account with an active business membership uses its current workspace. Self-service
registration creates one business, one branch in Hawassa and the first provider, service,
assignment and recurring schedule in one transaction. Opening hours use East Africa Time.
More services, staff, breaks and policies can be configured after activation.

A platform administrator reviews the application at `/admin/verification`. The owner
returns to `/business` to see the decision and pay after approval. A rejected or suspended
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

1. Back up PostgreSQL. Stop local Node processes using Prisma before regenerating the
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
   or cancelled. Verify any disputed charge against the merchant dashboard before retrying.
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

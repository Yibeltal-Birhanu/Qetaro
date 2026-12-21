# Qetaro API (v1)

Base path `/api/v1`. JSON UTF-8. Auth is an opaque session cookie (`qetaro_session`),
HttpOnly, SameSite=Lax, Secure outside local development. Every response carries
`x-correlation-id`.

Errors use one shape:

```json
{ "error": { "code": "slot_unavailable", "message": "The selected time is no longer available.", "correlationId": "..." } }
```

| Status | Code |
| --- | --- |
| 400 | `validation_error` |
| 401 | `unauthenticated` |
| 403 | `forbidden` |
| 404 | `not_found` (also used for resources the caller may not see) |
| 409 | `slot_unavailable`, `state_conflict` |
| 429 | `rate_limited` |
| 500 | `unexpected_error` |

## Public

| Method | Endpoint | Purpose |
| --- | --- | --- |
| GET | `/businesses?q=&category=` | Search verified, active businesses |
| GET | `/businesses/{slug}` | Public profile with branches, services, providers |
| GET | `/branches/{branchId}/services` | Services for a branch |
| GET | `/branches/{branchId}/providers?serviceId=` | Eligible providers |
| GET | `/providers/{providerId}/availability?serviceId=&date=YYYY-MM-DD` | Free slots, local display time plus UTC instant |

## Identity

| Method | Endpoint | Purpose |
| --- | --- | --- |
| POST | `/auth/register` | Create customer account (`fullName`, `phone`, `password`) |
| POST | `/auth/login` | Start session |
| POST | `/auth/logout` | End session |
| GET | `/me` | Current user with business memberships |

## Customer

| Method | Endpoint | Purpose |
| --- | --- | --- |
| POST | `/appointments` | Book (`branchId`, `providerId`, `serviceId`, `startsAt`, `idempotencyKey`) |
| GET | `/me/appointments` | Own appointments, upcoming and past |
| POST | `/appointments/{id}/cancel` | Cancel own booking when policy allows |
| POST | `/appointments/{id}/reschedule` | Reschedule own booking (creates linked appointment) |

## Business (membership required)

| Method | Endpoint | Purpose |
| --- | --- | --- |
| GET | `/business/context` | Businesses and role for the current user |
| GET | `/business/overview?date=` | Today figures, freshness state, quick lists |
| GET | `/business/calendar?date=&providerId=` | Appointments, blocks and breaks in local time |
| GET | `/business/appointments?date=&status=&q=` | Appointment table |
| POST | `/business/appointments` | Staff creates an appointment for a customer |
| POST | `/business/appointments/{id}/check-in` | Mark arrived |
| POST | `/business/appointments/{id}/complete` | Mark completed |
| POST | `/business/appointments/{id}/cancel` | Staff cancel with reason |
| POST | `/business/providers/{id}/blocks` | Block time (external appointment, leave, meeting, break) |
| DELETE | `/business/blocks/{id}` | Remove a block |
| POST | `/business/calendar/confirm-current` | Record a freshness review |
| GET | `/business/services` | Services with eligibility counts |
| POST | `/business/services` | Create service |
| PATCH | `/business/services/{id}` | Update service |
| GET | `/business/providers` | Providers and schedules |
| POST | `/business/providers/{id}/schedules` | Add recurring schedule |
| DELETE | `/business/schedules/{id}` | Remove recurring schedule |
| GET, PATCH | `/business/settings` | Policies and profile |

## Platform admin

| Method | Endpoint | Purpose |
| --- | --- | --- |
| GET | `/admin/applications` | Businesses awaiting verification |
| POST | `/admin/businesses/{id}/approve` | Approve |
| POST | `/admin/businesses/{id}/reject` | Reject with reason |
| POST | `/admin/businesses/{id}/suspend` | Suspend with reason |

## Booking example

```http
POST /api/v1/appointments
Content-Type: application/json

{
  "branchId": "3f0f...",
  "providerId": "8a12...",
  "serviceId": "c71d...",
  "startsAt": "2026-12-10T06:30:00.000Z",
  "idempotencyKey": "b1f0d0c4-...",
  "customerNote": null
}
```

`201 Created`

```json
{
  "appointmentId": "…",
  "reference": "QT-26-000123",
  "status": "CONFIRMED",
  "startsAt": "2026-12-10T06:30:00.000Z",
  "endsAt": "2026-12-10T07:00:00.000Z"
}
```

`409 Conflict` with `slot_unavailable` when the slot was taken or conflicts with a block.
Repeating the same `idempotencyKey` returns the original result with `200 OK`.

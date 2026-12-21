# Qetaro Version 1 Requirements (implementation register)

Derived from `Qetaro_Complete_Project_Documentation_v1.1.docx`. The full source text is in
`docs/product/qetaro-spec-extract.txt`. This file records what the code implements and
what it defers, so a reviewer can test claims instead of trusting them.

## Scope for this increment

Clinic appointment slice, end to end, on the shared foundation:

- identity and sessions, business membership and roles
- business directory, branch, verification
- service catalogue and provider eligibility
- recurring schedules, breaks, time blocks, calendar freshness
- availability engine and booking with double-booking prevention
- customer discovery, booking and self-service appointment management
- business dashboard: today, calendar with block time, appointments, services, staff,
  settings
- platform admin: business verification

Modelled but not exposed in the UI in this increment: walk-in queue (tables, enums,
transition rules and category guard), feedback, subscriptions, reporting exports.

## Functional requirements

| ID | Requirement | Status | Where |
| --- | --- | --- | --- |
| FR-001 | Account registration and login | Implemented | `modules/identity` |
| FR-002 | Business onboarding (profile, branches) | Implemented | `modules/directory` |
| FR-003 | Business verification by admin | Implemented | `modules/directory/admin` |
| FR-004 | Business profile management | Implemented | settings screen |
| FR-005 | Service catalogue | Implemented | `modules/catalog` |
| FR-006 | Employee and provider management | Implemented | `modules/catalog` |
| FR-007 | Schedules and breaks | Implemented | `modules/scheduling` |
| FR-008 | Doctor specialty | Implemented | employee.specialty |
| FR-009 | Availability calculation | Implemented, unit tested | `scheduling/availability.ts` |
| FR-010 | Direct clinic booking | Implemented | `POST /api/v1/appointments` |
| FR-011 | External time blocking | Implemented | calendar block dialog |
| FR-012 | Appointment management | Implemented | dashboard appointments |
| FR-013 | Customer booking history | Implemented | `/appointments` |
| FR-014 | Walk-in queue | Deferred (schema and rules only) | `modules/queue` |
| FR-015 | Queue actions | Deferred | `modules/queue` |
| FR-016 | Live updates | Partial: revalidation, no push channel | documented |
| FR-017 | Notifications | Outbox implemented, no external provider connected | `modules/notifications` |
| FR-018 | QR join | Deferred with queue | documented |
| FR-019 | Public queue display | Deferred with queue | documented |
| FR-020 | Basic reports | Partial: today overview figures | `/dashboard` |
| FR-023 | Audit log | Implemented for sensitive actions | `modules/audit` |
| FR-024 | Multiple branches | Data model yes; UI manages the primary branch | documented |
| FR-025 | Phone verification | Not implemented. No SMS provider is claimed | documented |
| FR-026 | Staff books for a customer | Implemented | dashboard appointment dialog |
| FR-027 | Calendar freshness controls | Implemented | freshness banner + confirm |
| FR-028 | Queue intake pause | Deferred with queue | documented |
| FR-029 | Business settings | Implemented | settings screen |
| FR-030 | Shareable business link | Implemented | `/b/[slug]` |
| FR-031 | Localization readiness | English complete, Amharic scaffold, ET phone validation | `lib/i18n`, `lib/phone` |
| FR-032 | Business suspension | Admin approve/reject implemented; suspend endpoint present, UI shows status | admin |
| FR-033 | Booking idempotency | Implemented, integration tested | `appointments/booking.ts` |
| FR-035 | Exportable reports | Deferred | documented |
| FR-036 | Time-bound support access | Not implemented | documented |

## Business rules

BR-001 lead time, BR-002 horizon, BR-003 cancellation cutoff, BR-004 slot interval,
BR-005 buffer, BR-006 late grace, BR-007 active booking limit, BR-008 reschedule links
old to new, BR-009 pause booking, BR-010 calendar freshness, BR-011 UTC storage with
Africa/Addis_Ababa display, BR-012 reference `QT-YY-NNNNNN`, BR-013 provider eligibility,
BR-014 branch scoping. All are enforced server side; none rely on the disabled state of a
button.

BQ-001 to BQ-010 are defined as transition rules and constraints but the queue is not
exposed in this increment. Clinics are rejected at the service layer if any queue
feature is requested (AT-012).

## Non-functional targets carried into the build

- NFR-002 reads under 500 ms at pilot load, booking confirm under 2 s excluding email
- NFR-003 concurrency proven by test, not asserted
- NFR-005 no clinical data fields exist in the schema
- NFR-006 mobile first, no installation required
- NFR-011 accessibility: keyboard reachable, visible focus, labelled controls, contrast
  measured by the design gates, not claimed
- NFR-013 structured logs with a correlation id on every API response

## Acceptance scenarios implemented as tests

AT-001 direct booking, AT-002 concurrent booking, AT-003 external block hides the slot,
AT-004 break is never offered, AT-005 provider eligibility, AT-006 tenant isolation,
AT-007 customer privacy, AT-009 invalid queue transition (rule level), AT-012 clinic has
no queue, AT-013 idempotency, AT-014 stale calendar hides booking, AT-015 cancellation
cutoff, AT-018 reschedule linkage, AT-019 timezone display, AT-020 audit coverage.

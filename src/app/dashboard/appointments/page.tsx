import Link from "next/link";
import type { Metadata } from "next";
import { ClipboardList, Search } from "lucide-react";
import { getSessionUser } from "@/lib/session";
import { listBusinessAccess } from "@/modules/identity/access";
import { getSettingsView, listAppointmentsForBusiness } from "@/modules/appointments/manage.service";
import { listBusinessProviders } from "@/modules/scheduling/scheduling.service";
import { APPOINTMENT_STATUSES, APPOINTMENT_STATUS_LABEL } from "@/modules/appointments/status";
import type { AppointmentStatus } from "@/modules/appointments/status";
import { formatLocalDate, formatLocalTime, formatMoney } from "@/lib/datetime";
import { PageHeader, Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { AppointmentStatusPill } from "@/components/ui/status";
import { Button, buttonClass } from "@/components/ui/button";
import { Input, Select } from "@/components/ui/field";
import { StatusActions } from "@/components/dashboard/status-actions";

export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "Appointments" };

function first(value: string | string[] | undefined): string {
  return typeof value === "string" ? value : "";
}

export default async function AppointmentsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const user = await getSessionUser();
  const businesses = user ? await listBusinessAccess(user.id) : [];
  const business = businesses[0];
  if (!business) return null;

  const personal = business.role === "PROVIDER";
  const resolved = await searchParams;
  const q = first(resolved.q).trim();
  const dateKey = first(resolved.date);
  const status = first(resolved.status);
  const providerId = personal ? "" : first(resolved.provider);

  const settings = await getSettingsView(business.businessId);
  const [result, providers] = await Promise.all([
    listAppointmentsForBusiness(business.businessId, {
      q: q || undefined,
      dateKey: /^\d{4}-\d{2}-\d{2}$/.test(dateKey) ? dateKey : undefined,
      status: APPOINTMENT_STATUSES.includes(status as AppointmentStatus) ? status : undefined,
      providerId: providerId || undefined,
      assignedUserId: personal ? user!.id : undefined,
      limit: 100,
    }),
    personal ? [] : listBusinessProviders(business.businessId),
  ]);

  const hasFilters = Boolean(q || dateKey || status || providerId);

  return (
    <div>
      <PageHeader
        eyebrow="Appointments"
        title={personal ? "My appointments" : "Every booking, one list"}
        description="Search by reference, name or phone."
        action={!personal &&
          <Link href="/dashboard/calendar" className={buttonClass({ size: "sm" })}>
            Open calendar
          </Link>
        }
      />

      <Card className="mt-5 p-4">
        <form method="get" className="grid gap-2 sm:grid-cols-12">
          <div className="relative sm:col-span-4">
            <Search
              aria-hidden="true"
              className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-ink-faint"
            />
            <label htmlFor="q" className="sr-only">
              Search appointments
            </label>
            <Input
              id="q"
              name="q"
              defaultValue={q}
              placeholder="Reference, name or phone"
              className="pl-9"
            />
          </div>

          <div className="sm:col-span-2">
            <label htmlFor="date" className="sr-only">
              Date
            </label>
            <Input id="date" name="date" type="date" defaultValue={dateKey} />
          </div>

          <div className="sm:col-span-2">
            <label htmlFor="status" className="sr-only">
              Status
            </label>
            {/* ds-allow-native-select: custom combobox (components/ui/field.tsx), not a native select */}
            {/* ds-allow-native-select: custom combobox (components/ui/field.tsx), not a native select */}
            <Select id="status" name="status" defaultValue={status}>
              <option value="">Any status</option>
              {APPOINTMENT_STATUSES.map((value) => (
                <option key={value} value={value}>
                  {APPOINTMENT_STATUS_LABEL[value]}
                </option>
              ))}
            </Select>
          </div>

          {!personal && <div className="sm:col-span-2">
            <label htmlFor="provider" className="sr-only">
              Provider
            </label>
            {/* ds-allow-native-select: custom combobox (components/ui/field.tsx), not a native select */}
            {/* ds-allow-native-select: custom combobox (components/ui/field.tsx), not a native select */}
            <Select id="provider" name="provider" defaultValue={providerId}>
              <option value="">Any provider</option>
              {providers.map((provider) => (
                <option key={provider.id} value={provider.id}>
                  {provider.displayName}
                </option>
              ))}
            </Select>
          </div>}

          <div className="flex gap-2 sm:col-span-2">
            <Button type="submit" className="flex-1">
              Filter
            </Button>
            {hasFilters ? (
              <Link
                href="/dashboard/appointments"
                className={buttonClass({ variant: "secondary", className: "px-3" })}
                aria-label="Clear filters"
              >
                Clear
              </Link>
            ) : null}
          </div>
        </form>
      </Card>

      <div className="mt-5 flex items-baseline justify-between border-b border-line pb-2.5">
        <h2 className="text-ui font-semibold uppercase tracking-[0.08em] text-ink-faint">
          Results
        </h2>
        <p className="tabular text-xs text-ink-faint">
          {result.appointments.length}{" "}
          {result.appointments.length === 1 ? "appointment" : "appointments"}
        </p>
      </div>

      {result.appointments.length === 0 ? (
        <EmptyState
          className="mt-5"
          icon={ClipboardList}
          title={hasFilters ? "No appointments match those filters" : "No appointments yet"}
          description={
            hasFilters
              ? "Try a different date or clear the filters. Searches cover the last 100 matching bookings."
              : "Once customers book, their appointments appear here with a reference and status."
          }
          action={
            hasFilters ? (
              <Link
                href="/dashboard/appointments"
                className={buttonClass({ variant: "secondary", size: "sm" })}
              >
                Clear filters
              </Link>
            ) : personal ? null : (
              <Link href="/dashboard/calendar" className={buttonClass({ size: "sm" })}>
                Add a booking
              </Link>
            )
          }
        />
      ) : (
        <ul className="mt-2 divide-y divide-line">
          {result.appointments.map((appointment) => (
            <li key={appointment.id} className="py-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="flex min-w-0 gap-4">
                  <div className="w-24 shrink-0">
                    <p className="tabular text-ui font-semibold text-ink">
                      {formatLocalDate(appointment.startsAt, settings.timezone, "EEE d MMM")}
                    </p>
                    <p className="tabular text-ui text-brand">
                      {formatLocalTime(appointment.startsAt, settings.timezone)}
                    </p>
                  </div>
                  <div className="min-w-0">
                    <p className="flex flex-wrap items-center gap-2 text-sm font-semibold text-ink">
                      {appointment.customerName}
                      <AppointmentStatusPill status={appointment.status as AppointmentStatus} />
                      {appointment.source === "STAFF" ? (
                        <span className="rounded-full border border-line bg-paper px-2 py-0.5 text-micro font-medium text-ink-faint">
                          Staff
                        </span>
                      ) : null}
                    </p>
                    <p className="mt-0.5 text-xs text-ink-soft">
                      {appointment.serviceName} · {appointment.providerName}
                    </p>
                    <p className="tabular mt-0.5 text-micro text-ink-faint">
                      {appointment.visitAddress && <span className="block break-words text-sm text-ink">Home visit · {appointment.visitAddress}</span>}
                      {appointment.reference} · {appointment.customerPhone}
                    </p>
                  </div>
                </div>

                <div className="flex flex-col items-start gap-2 sm:items-end">
                  <span className="tabular text-ui font-medium text-ink">
                    {formatMoney(appointment.servicePrice, appointment.currency)}
                    {appointment.deposit && <span className="block text-xs text-brand">
                      {appointment.deposit.review ? "Refund review" : "Paid ETB " + appointment.deposit.paid + " / Due ETB " + appointment.deposit.balance}
                    </span>}
                  </span>
                  <StatusActions appointmentId={appointment.id} status={appointment.status} />
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

import { redirect } from "next/navigation";
import { VisitWorkspace } from "@/components/dashboard/visit-workspace";
import Link from "next/link";
import type { Metadata } from "next";
import {
  ArrowRight,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Clock3,
  Users,
  Wrench,
} from "lucide-react";
import { getSessionUser } from "@/lib/session";
import { canManageBusiness, listBusinessAccess } from "@/modules/identity/access";
import { getOverview } from "@/modules/appointments/manage.service";
import { getSettingsView } from "@/modules/appointments/manage.service";
import {
  addDaysToDateKey,
  formatDuration,
  formatLocalTime,
  formatLongDate,
  localDateKey,
} from "@/lib/datetime";
import { PageHeader, Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { Alert } from "@/components/ui/alert";
import { AppointmentStatusPill } from "@/components/ui/status";
import type { AppointmentStatus } from "@/modules/appointments/status";
import { buttonClass } from "@/components/ui/button";
import { StatusActions } from "@/components/dashboard/status-actions";
import { ConfirmCalendarButton } from "@/components/dashboard/confirm-calendar";
import { businessTypes } from "@/lib/business-types";
import { categoryLabel } from "@/lib/brand";
import { requiresCalendarMaintenance } from "@/modules/queue/rules";
import { cn } from "@/lib/ui";

export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "Today" };

export default async function DashboardPage({
  searchParams,
}: {
  searchParams: Promise<{ date?: string }>;
}) {
  const user = await getSessionUser();
  const businesses = user ? await listBusinessAccess(user.id) : [];
  const business = businesses[0];
  if (!business) return null;
  if (business.role === "PROVIDER") redirect("/dashboard/appointments");

  if (business.homeVisits) return <VisitWorkspace business={business} date={(await searchParams).date} />;
  const manage = canManageBusiness(business.role);
  const type = businessTypes[business.category];
  const clinic = requiresCalendarMaintenance(business.category);
  const settings = await getSettingsView(business.businessId);
  const today = localDateKey(new Date(), settings.timezone);
  const resolved = await searchParams;
  const dateKey =
    typeof resolved.date === "string" && /^\d{4}-\d{2}-\d{2}$/.test(resolved.date)
      ? resolved.date
      : today;

  const overview = await getOverview(business.businessId, dateKey);
  const isToday = dateKey === today;

  const calendar = `/dashboard/calendar?date=${dateKey}`;
  const { counts } = overview;
  const quickLink = {
    CLINIC: { href: calendar, label: "Manage blocked time" },
    SPA: { href: "/dashboard/settings", label: "Set turnover time" },
    BARBERSHOP: business.homeVisits ? { href: "/dashboard/gallery", label: "Update portfolio" } : { href: "/dashboard/queue", label: "Manage walk-ins" },
    SALON: { href: "/dashboard/team", label: "Assign stylists" },
  }[business.category];

  return (
    <div>
      <PageHeader
        eyebrow={`${categoryLabel(business.category)} / ${overview.branch.name}`}
        title={isToday ? "Today’s schedule" : "Daily schedule"}
        description={formatLongDate(dateKey, overview.timezone)}
        action={
          <div className="flex flex-wrap items-center gap-1.5">
            <Link
              href={`/dashboard?date=${addDaysToDateKey(dateKey, -1)}`}
              className={buttonClass({ variant: "secondary" })}
              aria-label="Previous day"
            >
              <ChevronLeft aria-hidden="true" className="size-4" />
            </Link>
            {!isToday ? (
              <Link
                href="/dashboard"
                className={buttonClass({ variant: "secondary" })}
              >
                Today
              </Link>
            ) : null}
            <Link
              href={`/dashboard?date=${addDaysToDateKey(dateKey, 1)}`}
              className={buttonClass({ variant: "secondary" })}
              aria-label="Next day"
            >
              <ChevronRight aria-hidden="true" className="size-4" />
            </Link>
            <Link href={calendar} className={buttonClass()}>
              <CalendarDays aria-hidden="true" className="size-4" /> Calendar
            </Link>
          </div>
        }
      />

      {business.verificationStatus !== "APPROVED" ? (
        <Alert
          className="mt-5"
          tone="warning"
          title="Your business is not publicly listed yet"
        >
          A TeraHub administrator must approve the profile before customers can find and
          book it. You can still prepare services, providers and opening hours.
        </Alert>
      ) : null}

      {manage && <div className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-surface border border-line bg-surface p-4">
        <div className="min-w-0 flex-1 basis-64">
          <h2 className="font-semibold">{type.services}</h2>
          <p className="mt-1 text-sm text-ink-soft">{type.guidance}</p>
        </div>
        <Link href={quickLink.href} className={buttonClass({ variant: "secondary" })}>
          {quickLink.label}
        </Link>
      </div>}

      {(clinic && overview.freshness !== "FRESH") || overview.bookingPaused ? (
        <div className="mt-5 space-y-2">
          {overview.bookingPaused ? (
            <Alert tone="warning" title="Online booking is paused">
              Customers cannot book new appointments. Turn booking back on in Settings
              when you are ready.
            </Alert>
          ) : null}
          {clinic && overview.freshness === "REVIEW_DUE" ? (
            <Alert
              tone="warning"
              title="The calendar is due for a review"
              action={manage && <ConfirmCalendarButton />}
            >
              Bookings still work, but confirm the calendar to keep availability
              trustworthy.
            </Alert>
          ) : clinic && overview.freshness === "STALE" ? (
            <Alert
              tone="danger"
              title="Online booking is paused until the calendar is reviewed"
              action={manage && <ConfirmCalendarButton label="Review calendar" />}
            >
              The calendar has not been confirmed recently, so new online bookings are
              blocked to prevent clashes.
            </Alert>
          ) : null}
        </div>
      ) : clinic ? (
        <div className="mt-5 flex flex-wrap items-center justify-between gap-2 rounded-surface border border-line bg-surface px-4 py-2.5">
          <p className="flex items-center gap-2 text-xs text-ink-soft">
            <CalendarDays aria-hidden="true" className="size-4 text-ink-faint" />
            Calendar reviewed{" "}
            {overview.calendarReviewedAt
              ? formatLocalTime(overview.calendarReviewedAt, overview.timezone)
              : "recently"}
            .{business.verificationStatus === "APPROVED" && " Online booking is open."}
          </p>
          {manage && <ConfirmCalendarButton label="Review again" />}
        </div>
      ) : null}

      <dl className="my-6 grid grid-cols-2 gap-px overflow-hidden rounded-surface border border-line bg-line shadow-1 sm:grid-cols-3 xl:grid-cols-6">
        {[
          { label: "Appointments", value: counts.total, color: "bg-night text-ink-inverse" },
          { label: "Confirmed", value: counts.confirmed, color: "text-info" },
          { label: "Arrived", value: counts.arrived, color: "text-warning" },
          { label: "In service", value: counts.inService, color: "text-brand" },
          { label: "Completed", value: counts.completed, color: "text-success" },
          { label: "No shows", value: counts.noShow, color: "text-danger" },
        ].map(({ label, value, color }) => (
          <div key={label} className={cn("bg-surface px-4 py-5", color)}>
            <dt className="text-ui font-medium">{label}</dt>
            <dd className="tabular mt-2 text-3xl font-semibold">{value}</dd>
          </div>
        ))}
      </dl>

      <div className="grid items-start gap-5 lg:grid-cols-12">
        <section className="min-w-0 rounded-surface border border-line bg-surface lg:col-span-8" aria-labelledby="schedule-heading">
          <div className="flex items-baseline justify-between gap-2 border-b border-line px-5 py-4">
            <h2 id="schedule-heading" className="text-lg font-semibold text-ink">
              Appointments
            </h2>
            <Link
              href={`/dashboard/appointments?date=${dateKey}`}
              className="inline-flex items-center gap-1 text-xs font-medium text-brand hover:text-brand-strong"
            >
              View details
              <ArrowRight aria-hidden="true" className="size-3.5" />
            </Link>
          </div>

          {overview.appointments.length === 0 ? (
            <EmptyState
              className="border-0 py-16"
              icon={CalendarDays}
              title="Nothing booked for this day"
              description="Bookings made online or by reception appear here. You can also add one from the calendar."
              action={
                <Link href={calendar} className={buttonClass({ size: "sm" })}>
                  Add a booking
                </Link>
              }
            />
          ) : (
            <ul className="divide-y divide-line">
              {overview.appointments.map((appointment) => (
                <li key={appointment.id} className="break-words px-5 py-4">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="flex min-w-0 gap-3">
                      <div className="w-14 shrink-0 pt-0.5">
                        <p className="tabular text-ui font-semibold text-ink">
                          {formatLocalTime(appointment.startsAt, overview.timezone)}
                        </p>
                        <p className="tabular text-micro text-ink-faint">
                          {formatDuration(
                            (new Date(appointment.endsAt).getTime() -
                              new Date(appointment.startsAt).getTime()) /
                              60_000,
                          )}
                        </p>
                      </div>
                      <div className="min-w-0">
                        <p className="flex flex-wrap items-center gap-2 text-sm font-medium text-ink">
                          {appointment.customerName}
                          <AppointmentStatusPill
                            status={appointment.status as AppointmentStatus}
                          />
                        </p>
                        <p className="mt-0.5 text-xs text-ink-soft">
                          {appointment.serviceName} · {appointment.providerName}
                        </p>
                        <p className="tabular mt-0.5 text-micro text-ink-faint">
                          {appointment.reference}
                        </p>
                      </div>
                    </div>
                    <StatusActions
                      appointmentId={appointment.id}
                      status={appointment.status}
                    />
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>

        <aside className="min-w-0 space-y-3 lg:col-span-4">
          <Card className="border-brand/15 bg-brand-soft p-5">
            <p className="eyebrow">Confirmed and arrived</p>
            {overview.next.length === 0 ? (
              <p className="mt-2 text-ui text-ink-faint">
                No confirmed or arrived visits for this day.
              </p>
            ) : (
              <ol className="mt-3 space-y-3">
                {overview.next.map((appointment) => (
                  <li key={appointment.id} className="flex gap-3">
                    <span className="tabular w-10 shrink-0 text-xs font-semibold text-brand">
                      {formatLocalTime(appointment.startsAt, overview.timezone)}
                    </span>
                    <span className="min-w-0 text-ui">
                      <span className="block truncate font-medium text-ink">
                        {appointment.customerName}
                      </span>
                      <span className="block truncate text-xs text-ink-faint">
                        {appointment.serviceName}
                      </span>
                    </span>
                  </li>
                ))}
              </ol>
            )}
          </Card>
          {manage && <Card className="p-5">
            <p className="eyebrow">Branch settings</p>
            <ul className="mt-3 space-y-2.5">
              <li className="flex items-center justify-between gap-3">
                <span className="flex items-center gap-2 text-ui text-ink-soft">
                  <Users aria-hidden="true" className="size-4 text-ink-faint" />
                  {type.team}
                </span>
                <span className="tabular text-ui font-medium text-ink">
                  {overview.providerCount}
                </span>
              </li>
              <li className="flex items-center justify-between gap-3">
                <span className="flex items-center gap-2 text-ui text-ink-soft">
                  <Wrench aria-hidden="true" className="size-4 text-ink-faint" />
                  {type.services}
                </span>
                <span className="tabular text-ui font-medium text-ink">
                  {overview.serviceCount}
                </span>
              </li>
              <li className="flex items-center justify-between gap-3">
                <span className="flex items-center gap-2 text-ui text-ink-soft">
                  <Clock3 aria-hidden="true" className="size-4 text-ink-faint" />
                  Slot interval
                </span>
                <span className="tabular text-ui font-medium text-ink">
                  {settings.slotIntervalMinutes} min
                </span>
              </li>
            </ul>
            <div className="mt-4 space-y-1.5 border-t border-line pt-3">
              <Link
                href="/dashboard/services"
                className="flex items-center justify-between rounded-control px-1 py-1 text-ui text-ink-soft hover:text-ink"
              >
                Manage {type.services.toLowerCase()}
                <ChevronRight aria-hidden="true" className="size-3.5" />
              </Link>
              <Link
                href="/dashboard/team"
                className="flex items-center justify-between rounded-control px-1 py-1 text-ui text-ink-soft hover:text-ink"
              >
                {type.team} and schedules
                <ChevronRight aria-hidden="true" className="size-3.5" />
              </Link>
              <Link
                href="/dashboard/settings"
                className="flex items-center justify-between rounded-control px-1 py-1 text-ui text-ink-soft hover:text-ink"
              >
                Opening hours and policies
                <ChevronRight aria-hidden="true" className="size-3.5" />
              </Link>
            </div>
          </Card>}

        </aside>
      </div>
    </div>
  );
}

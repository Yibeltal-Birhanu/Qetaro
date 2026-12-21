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
import { listBusinessAccess } from "@/modules/identity/access";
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
import { cn } from "@/lib/ui";

export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "Today" };

function Stat({ label, value, tone }: { label: string; value: number; tone?: string }) {
  return (
    <div className="border-line px-4 py-3 first:pl-0 last:pr-0 sm:border-l sm:first:border-l-0">
      <p className="tabular text-2xl font-semibold leading-tight text-ink">{value}</p>
      <p className={cn("mt-0.5 text-[12px]", tone ?? "text-ink-faint")}>{label}</p>
    </div>
  );
}

export default async function DashboardPage({
  searchParams,
}: {
  searchParams: Promise<{ date?: string }>;
}) {
  const user = await getSessionUser();
  const businesses = user ? await listBusinessAccess(user.id) : [];
  const business = businesses[0];
  if (!business) return null;

  const settings = await getSettingsView(business.businessId);
  const today = localDateKey(new Date(), settings.timezone);
  const resolved = await searchParams;
  const dateKey =
    typeof resolved.date === "string" && /^\d{4}-\d{2}-\d{2}$/.test(resolved.date)
      ? resolved.date
      : today;

  const overview = await getOverview(business.businessId, dateKey);
  const isToday = dateKey === today;

  return (
    <div>
      <PageHeader
        eyebrow="Business dashboard"
        title={isToday ? "Today" : formatLongDate(dateKey, overview.timezone)}
        description={`${formatLongDate(dateKey, overview.timezone)} · ${overview.branch.name}`}
        action={
          <div className="flex items-center gap-1.5">
            <Link
              href={`/dashboard?date=${addDaysToDateKey(dateKey, -1)}`}
              className={buttonClass({ variant: "secondary", size: "sm" })}
              aria-label="Previous day"
            >
              <ChevronLeft aria-hidden="true" className="size-4" />
            </Link>
            {!isToday ? (
              <Link
                href="/dashboard"
                className={buttonClass({ variant: "secondary", size: "sm" })}
              >
                Today
              </Link>
            ) : null}
            <Link
              href={`/dashboard?date=${addDaysToDateKey(dateKey, 1)}`}
              className={buttonClass({ variant: "secondary", size: "sm" })}
              aria-label="Next day"
            >
              <ChevronRight aria-hidden="true" className="size-4" />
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
          A Qetaro administrator must approve the profile before customers can find and
          book it. You can still prepare services, providers and opening hours.
        </Alert>
      ) : null}

      {overview.freshness !== "FRESH" || overview.bookingPaused ? (
        <div className="mt-5 space-y-2">
          {overview.bookingPaused ? (
            <Alert tone="warning" title="Online booking is paused">
              Customers cannot book new appointments. Turn booking back on in Settings
              when you are ready.
            </Alert>
          ) : null}
          {overview.freshness === "REVIEW_DUE" ? (
            <Alert
              tone="warning"
              title="The calendar is due for a review"
              action={<ConfirmCalendarButton />}
            >
              Bookings still work, but confirm the calendar to keep availability
              trustworthy.
            </Alert>
          ) : overview.freshness === "STALE" ? (
            <Alert
              tone="danger"
              title="Online booking is paused until the calendar is reviewed"
              action={<ConfirmCalendarButton label="Review calendar" />}
            >
              The calendar has not been confirmed recently, so new online bookings are
              blocked to prevent clashes.
            </Alert>
          ) : null}
        </div>
      ) : (
        <div className="mt-5 flex flex-wrap items-center justify-between gap-2 rounded-[8px] border border-line bg-surface px-4 py-2.5">
          <p className="flex items-center gap-2 text-[12.5px] text-ink-soft">
            <CalendarDays aria-hidden="true" className="size-4 text-ink-faint" />
            Calendar reviewed{" "}
            {overview.calendarReviewedAt
              ? formatLocalTime(overview.calendarReviewedAt, overview.timezone)
              : "recently"}
            . Online booking is open.
          </p>
          <ConfirmCalendarButton label="Review again" />
        </div>
      )}

      <Card className="mt-6">
        <div className="grid grid-cols-2 divide-line px-5 py-1 sm:flex sm:divide-x">
          <Stat label="Appointments" value={overview.counts.total} />
          <Stat label="Confirmed" value={overview.counts.confirmed} />
          <Stat label="Arrived" value={overview.counts.arrived} />
          <Stat label="In service" value={overview.counts.inService} />
          <Stat label="Completed" value={overview.counts.completed} />
          <Stat label="No show" value={overview.counts.noShow} tone="text-danger" />
        </div>
      </Card>

      <div className="mt-8 grid gap-6 lg:grid-cols-12">
        <section className="lg:col-span-8" aria-labelledby="schedule-heading">
          <div className="flex items-baseline justify-between border-b border-line pb-3">
            <h2 id="schedule-heading" className="text-lg font-semibold text-ink">
              Schedule
            </h2>
            <Link
              href="/dashboard/calendar"
              className="inline-flex items-center gap-1 text-[12.5px] font-medium text-brand hover:text-brand-strong"
            >
              Open calendar
              <ArrowRight aria-hidden="true" className="size-3.5" />
            </Link>
          </div>

          {overview.appointments.length === 0 ? (
            <EmptyState
              className="mt-4"
              icon={CalendarDays}
              title="Nothing booked for this day"
              description="Bookings made online or by reception will appear here. You can also add a booking from the calendar."
              action={
                <Link href="/dashboard/calendar" className={buttonClass({ size: "sm" })}>
                  Add a booking
                </Link>
              }
            />
          ) : (
            <ul className="divide-y divide-line">
              {overview.appointments.map((appointment) => (
                <li key={appointment.id} className="py-3.5">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="flex min-w-0 gap-3">
                      <div className="w-14 shrink-0 pt-0.5">
                        <p className="tabular text-[13.5px] font-semibold text-ink">
                          {formatLocalTime(appointment.startsAt, overview.timezone)}
                        </p>
                        <p className="tabular text-[11px] text-ink-faint">
                          {formatDuration(
                            (new Date(appointment.endsAt).getTime() -
                              new Date(appointment.startsAt).getTime()) /
                              60_000,
                          )}
                        </p>
                      </div>
                      <div className="min-w-0">
                        <p className="flex flex-wrap items-center gap-2 text-[14px] font-medium text-ink">
                          {appointment.customerName}
                          <AppointmentStatusPill
                            status={appointment.status as AppointmentStatus}
                          />
                        </p>
                        <p className="mt-0.5 text-[12.5px] text-ink-soft">
                          {appointment.serviceName} · {appointment.providerName}
                        </p>
                        <p className="tabular mt-0.5 text-[11.5px] text-ink-faint">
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

        <aside className="space-y-3 lg:col-span-4">
          <Card className="p-5">
            <p className="eyebrow">Set up</p>
            <ul className="mt-3 space-y-2.5">
              <li className="flex items-center justify-between gap-3">
                <span className="flex items-center gap-2 text-[13.5px] text-ink-soft">
                  <Users aria-hidden="true" className="size-4 text-ink-faint" />
                  Providers
                </span>
                <span className="tabular text-[13px] font-medium text-ink">
                  {overview.providerCount}
                </span>
              </li>
              <li className="flex items-center justify-between gap-3">
                <span className="flex items-center gap-2 text-[13.5px] text-ink-soft">
                  <Wrench aria-hidden="true" className="size-4 text-ink-faint" />
                  Services
                </span>
                <span className="tabular text-[13px] font-medium text-ink">
                  {overview.serviceCount}
                </span>
              </li>
              <li className="flex items-center justify-between gap-3">
                <span className="flex items-center gap-2 text-[13.5px] text-ink-soft">
                  <Clock3 aria-hidden="true" className="size-4 text-ink-faint" />
                  Slot interval
                </span>
                <span className="tabular text-[13px] font-medium text-ink">
                  {settings.slotIntervalMinutes} min
                </span>
              </li>
            </ul>
            <div className="mt-4 space-y-1.5 border-t border-line pt-3">
              <Link
                href="/dashboard/services"
                className="flex items-center justify-between rounded-[6px] px-1 py-1 text-[13px] text-ink-soft hover:text-ink"
              >
                Manage services
                <ChevronRight aria-hidden="true" className="size-3.5" />
              </Link>
              <Link
                href="/dashboard/team"
                className="flex items-center justify-between rounded-[6px] px-1 py-1 text-[13px] text-ink-soft hover:text-ink"
              >
                Manage team and schedules
                <ChevronRight aria-hidden="true" className="size-3.5" />
              </Link>
              <Link
                href="/dashboard/settings"
                className="flex items-center justify-between rounded-[6px] px-1 py-1 text-[13px] text-ink-soft hover:text-ink"
              >
                Opening hours and policies
                <ChevronRight aria-hidden="true" className="size-3.5" />
              </Link>
            </div>
          </Card>

          <Card className="p-5">
            <p className="eyebrow">Next up</p>
            {overview.next.length === 0 ? (
              <p className="mt-2 text-[13px] text-ink-faint">
                No more confirmed visits today.
              </p>
            ) : (
              <ol className="mt-3 space-y-3">
                {overview.next.map((appointment) => (
                  <li key={appointment.id} className="flex gap-3">
                    <span className="tabular w-10 shrink-0 text-[12.5px] font-semibold text-brand">
                      {formatLocalTime(appointment.startsAt, overview.timezone)}
                    </span>
                    <span className="min-w-0 text-[13px]">
                      <span className="block truncate font-medium text-ink">
                        {appointment.customerName}
                      </span>
                      <span className="block truncate text-[12px] text-ink-faint">
                        {appointment.serviceName}
                      </span>
                    </span>
                  </li>
                ))}
              </ol>
            )}
          </Card>
        </aside>
      </div>
    </div>
  );
}

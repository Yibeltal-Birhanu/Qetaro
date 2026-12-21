import Link from "next/link";
import { redirect } from "next/navigation";
import type { Metadata } from "next";
import { CalendarPlus, CalendarX2, Clock, MapPin, Phone } from "lucide-react";
import { getSessionUser } from "@/lib/session";
import { formatMoney } from "@/lib/datetime";
import { listCustomerAppointments } from "@/modules/appointments/customer.service";
import type { AppointmentStatus } from "@/modules/appointments/status";
import { AppointmentStatusPill } from "@/components/ui/status";
import { Card, PageHeader } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { buttonClass } from "@/components/ui/button";
import {
  CancelAppointmentButton,
  RescheduleButton,
} from "@/components/appointments/appointment-actions";

export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "My appointments" };

function DateBlock({ startsAt, timezone }: { startsAt: string; timezone: string }) {
  const date = new Date(startsAt);
  const weekday = new Intl.DateTimeFormat("en-GB", {
    weekday: "short",
    timeZone: timezone,
  }).format(date);
  const day = new Intl.DateTimeFormat("en-GB", {
    day: "2-digit",
    timeZone: timezone,
  }).format(date);
  const month = new Intl.DateTimeFormat("en-GB", {
    month: "short",
    timeZone: timezone,
  }).format(date);
  const time = new Intl.DateTimeFormat("en-GB", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
    timeZone: timezone,
  }).format(date);

  return (
    <div className="flex w-20 shrink-0 flex-col items-center rounded-[8px] border border-line bg-paper py-2">
      <span className="text-[10.5px] font-semibold uppercase tracking-[0.1em] text-ink-faint">
        {weekday}
      </span>
      <span className="tabular text-[24px] font-semibold leading-tight text-ink">{day}</span>
      <span className="text-[10.5px] uppercase tracking-wide text-ink-faint">{month}</span>
      <span className="tabular mt-1 text-[11.5px] font-medium text-brand">{time}</span>
    </div>
  );
}

export default async function MyAppointmentsPage() {
  const user = await getSessionUser();
  if (!user) redirect("/login?next=%2Fappointments");

  const { upcoming, past } = await listCustomerAppointments(user.id);

  return (
    <div className="shell pb-10 pt-8">
      <PageHeader
        eyebrow="Your bookings"
        title="My appointments"
        description={`Signed in as ${user.fullName}. Times are shown in each branch's local time.`}
        action={
          <Link href="/" className={buttonClass({ variant: "secondary", size: "sm" })}>
            <CalendarPlus aria-hidden="true" className="size-4" />
            Book another
          </Link>
        }
      />

      <section aria-labelledby="upcoming-heading" className="mt-8">
        <div className="flex items-baseline justify-between border-b border-line pb-3">
          <h2 id="upcoming-heading" className="text-lg font-semibold text-ink">
            Upcoming
          </h2>
          <span className="tabular text-[12.5px] text-ink-faint">
            {upcoming.length} {upcoming.length === 1 ? "appointment" : "appointments"}
          </span>
        </div>

        {upcoming.length === 0 ? (
          <EmptyState
            className="mt-4"
            icon={CalendarX2}
            title="No upcoming appointments"
            description="When you book a clinic, salon or spa, the confirmation will appear here with its reference."
            action={
              <Link href="/" className={buttonClass({ size: "sm" })}>
                Find a business
              </Link>
            }
          />
        ) : (
          <ul className="mt-4 space-y-3">
            {upcoming.map((appointment) => (
              <li key={appointment.id}>
                <Card className="p-4 sm:p-5">
                  <div className="flex flex-col gap-4 sm:flex-row">
                    <DateBlock startsAt={appointment.startsAt} timezone={appointment.branch.timezone} />

                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="text-[15.5px] font-semibold text-ink">
                          {appointment.business.name}
                        </h3>
                        <AppointmentStatusPill status={appointment.status as AppointmentStatus} />
                      </div>
                      <p className="mt-0.5 text-[13.5px] text-ink-soft">
                        {appointment.service.name} with {appointment.provider.displayName}
                        {appointment.provider.specialty
                          ? `, ${appointment.provider.specialty}`
                          : ""}
                      </p>
                      <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-[12.5px] text-ink-faint">
                        <span className="inline-flex items-center gap-1">
                          <Clock aria-hidden="true" className="size-3" />
                          {appointment.service.durationMinutes} min
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <MapPin aria-hidden="true" className="size-3" />
                          {appointment.branch.name}, {appointment.branch.address}
                        </span>
                        <span className="tabular">Ref {appointment.reference}</span>
                      </div>
                    </div>

                    <div className="flex shrink-0 flex-col items-start gap-2 sm:items-end sm:justify-between">
                      <span className="tabular text-[14px] font-medium text-ink">
                        {formatMoney(appointment.service.price, appointment.service.currency)}
                      </span>
                      <div className="flex items-center gap-1">
                        {appointment.canReschedule ? (
                          <RescheduleButton
                            appointmentId={appointment.id}
                            providerId={appointment.provider.id}
                            serviceId={appointment.service.id}
                            timezone={appointment.branch.timezone}
                            initialDateKey={new Intl.DateTimeFormat("en-CA", {
                              timeZone: appointment.branch.timezone,
                              year: "numeric",
                              month: "2-digit",
                              day: "2-digit",
                            }).format(new Date())}
                            currentLabel={new Intl.DateTimeFormat("en-GB", {
                              weekday: "short",
                              day: "numeric",
                              month: "short",
                              hour: "2-digit",
                              minute: "2-digit",
                              hour12: false,
                              timeZone: appointment.branch.timezone,
                            }).format(new Date(appointment.startsAt))}
                          />
                        ) : null}
                        {appointment.canCancel ? (
                          <CancelAppointmentButton
                            appointmentId={appointment.id}
                            reference={appointment.reference}
                          />
                        ) : null}
                      </div>
                    </div>
                  </div>

                  {!appointment.canCancel && appointment.status === "CONFIRMED" ? (
                    <p className="mt-3 border-t border-line pt-2.5 text-[12px] text-ink-faint">
                      Online changes are closed for this appointment. Call{" "}
                      <a
                        href={`/b/${appointment.business.slug}`}
                        className="font-medium text-brand hover:text-brand-strong"
                      >
                        the branch
                      </a>{" "}
                      if you need to change it.
                    </p>
                  ) : null}
                </Card>
              </li>
            ))}
          </ul>
        )}
      </section>

      {past.length > 0 ? (
        <section aria-labelledby="past-heading" className="mt-10">
          <div className="flex items-baseline justify-between border-b border-line pb-3">
            <h2 id="past-heading" className="text-lg font-semibold text-ink">
              Past and cancelled
            </h2>
            <span className="tabular text-[12.5px] text-ink-faint">{past.length}</span>
          </div>
          <ul className="divide-y divide-line">
            {past.map((appointment) => (
              <li
                key={appointment.id}
                className="flex flex-wrap items-center justify-between gap-3 py-3.5"
              >
                <div className="min-w-0">
                  <p className="text-[13.5px] font-medium text-ink">
                    {appointment.business.name}
                    <span className="font-normal text-ink-faint"> · {appointment.service.name}</span>
                  </p>
                  <p className="tabular text-[12px] text-ink-faint">
                    {new Intl.DateTimeFormat("en-GB", {
                      weekday: "short",
                      day: "numeric",
                      month: "short",
                      year: "numeric",
                      timeZone: appointment.branch.timezone,
                    }).format(new Date(appointment.startsAt))}{" "}
                    · Ref {appointment.reference}
                  </p>
                </div>
                <AppointmentStatusPill status={appointment.status as AppointmentStatus} />
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <p className="mt-8 flex items-start gap-2 rounded-[8px] border border-line bg-surface px-4 py-3 text-[12.5px] text-ink-faint">
        <Phone aria-hidden="true" className="mt-0.5 size-3.5 shrink-0" />
        Need to change a booking after online changes close? Call the branch directly. The
        number is on the business page.
      </p>
    </div>
  );
}

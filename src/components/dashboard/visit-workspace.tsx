import Link from "next/link";
import { ChevronLeft, ChevronRight, MapPin, Phone, Navigation, Clock3 } from "lucide-react";
import { z } from "zod";
import { formatLongDate, formatLocalTime, addDaysToDateKey } from "@/lib/datetime";
import { visitDay } from "@/modules/appointments/visits";
import type { BusinessAccess } from "@/modules/identity/access";
import { isActiveAppointmentStatus } from "@/modules/appointments/status";
import { AppointmentStatusPill } from "@/components/ui/status";
import { buttonClass } from "@/components/ui/button";
import { StatusActions } from "./status-actions";
import { VisitSettings } from "./visit-settings";

export async function VisitWorkspace({ business, date }: { business: BusinessAccess; date?: string }) {
  const day = await visitDay(
    business.businessId,
    z.string().date().safeParse(date).success ? date : undefined,
  );
  const open = day.visits.filter((v) => isActiveAppointmentStatus(v.status));
  const completed = day.visits.filter((v) => v.status === "COMPLETED").length;
  const move = (days: number) => "/dashboard?date=" + addDaysToDateKey(day.date, days);
  const secondary = buttonClass({ variant: "secondary", size: "sm" });
  return (
    <>
      <section className="rounded-surface bg-[#082f2d] p-6 text-white sm:p-8">
        <p className="flex items-center gap-2 text-sm font-semibold text-[#a4ebd3]">
          <MapPin size={18} /> Home visits · {business.businessName}
        </p>
        <h1 className="my-4 text-3xl font-semibold">
          {day.paused
            ? "Bookings paused"
            : open.length
              ? open.length + (open.length === 1 ? " visit left" : " visits left")
              : "No remaining visits"}
        </h1>
        <p className="text-sm">
          {completed} completed · {day.buffer} min between visits · East Africa Time
        </p>
      </section>
      <div className="my-6 grid items-start gap-6 xl:grid-cols-[1fr_18rem]">
        <section>
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-lg font-semibold">{formatLongDate(day.date, day.zone)}</h2>
            <div className="flex gap-1">
              <Link className={secondary} href={move(-1)} aria-label="Previous day">
                <ChevronLeft size={18} />
              </Link>
              <Link className={secondary} href="/dashboard">
                Today
              </Link>
              <Link className={secondary} href={move(1)} aria-label="Next day">
                <ChevronRight size={18} />
              </Link>
            </div>
          </div>
          {!day.visits.length && (
            <div className="rounded-surface border border-line bg-surface p-8 text-center">
              <Clock3 className="mx-auto mb-3 text-brand" />
              <p className="font-semibold">No visits on this date</p>
              <p className="mt-1 text-sm text-ink-soft">Choose another date or check your working hours.</p>
            </div>
          )}
          <div className="space-y-3">
            {day.visits.map((v) => (
              <article key={v.id} className="rounded-surface border border-line bg-surface p-5 shadow-1">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <strong className="tabular text-brand">
                    {formatLocalTime(v.startsAt, day.zone)} – {formatLocalTime(v.endsAt, day.zone)}
                  </strong>
                  <AppointmentStatusPill status={v.status} />
                </div>
                <h3 className="mt-3 break-words text-lg font-semibold">{v.name}</h3>
                <p className="text-sm text-ink-soft">
                  {v.service} · {v.reference}
                </p>
                {v.address && <p className="mt-3 break-words">{v.address}</p>}
                {v.phone && (
                  <div className="mt-4 flex flex-wrap items-center gap-2">
                    <a className={secondary} href={"tel:" + v.phone}>
                      <Phone size={15} />
                      Call
                    </a>
                    {v.address && (
                      <a
                        className={secondary}
                        href={
                          "https://www.google.com/maps/dir/?api=1&destination=" +
                          encodeURIComponent(v.address)
                        }
                        target="_blank"
                        rel="noreferrer"
                      >
                        <Navigation size={15} />
                        Directions
                      </a>
                    )}
                    <StatusActions appointmentId={v.id} status={v.status} variant="full" />
                  </div>
                )}
              </article>
            ))}
          </div>
          {day.nextDate && (
            <Link className="mt-4 block font-medium text-brand" href={"/dashboard?date=" + day.nextDate}>
              Next scheduled day · {formatLongDate(day.nextDate, day.zone)}
            </Link>
          )}
        </section>
        <aside className="space-y-4">
          {business.role === "OWNER" && (
            <VisitSettings key={String(day.paused) + day.buffer} paused={day.paused} buffer={day.buffer} />
          )}
          <section className="rounded-surface border border-line bg-surface p-5">
            <h2 className="font-semibold">My storefront</h2>
            <p className="mt-1 text-sm text-ink-soft">{day.services.length} active services</p>
            {[
              ["gallery", "Edit portfolio"],
              ["services", "Services & prices"],
              ["team", "Set weekly hours"],
            ].map(([path, label]) => (
              <Link
                key={path}
                className="mt-3 flex items-center justify-between text-sm font-semibold text-brand"
                href={"/dashboard/" + path}
              >
                {label}
                <ChevronRight size={16} />
              </Link>
            ))}
          </section>
        </aside>
      </div>
    </>
  );
}

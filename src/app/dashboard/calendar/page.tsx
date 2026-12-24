import { redirect } from "next/navigation";
import Link from "next/link";
import type { Metadata } from "next";
import { CalendarDays, ChevronLeft, ChevronRight } from "lucide-react";
import { getSessionUser } from "@/lib/session";
import { canManageBusiness, listBusinessAccess } from "@/modules/identity/access";
import { getCalendar } from "@/modules/appointments/manage.service";
import { listBranchServices, listEligibleProviders } from "@/modules/catalog/catalog.service";
import { addDaysToDateKey, formatLocalTime, formatLongDate, localDateKey } from "@/lib/datetime";
import { PageHeader } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { AppointmentStatusPill } from "@/components/ui/status";
import type { AppointmentStatus } from "@/modules/appointments/status";
import { buttonClass } from "@/components/ui/button";
import {
  BlockTimeDialog,
  NewBookingDialog,
  RemoveBlockButton,
} from "@/components/dashboard/calendar-dialogs";
import { cn } from "@/lib/ui";

export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "Calendar" };

export default async function CalendarPage({
  searchParams,
}: {
  searchParams: Promise<{ date?: string }>;
}) {
  const user = await getSessionUser();
  const businesses = user ? await listBusinessAccess(user.id) : [];
  const business = businesses[0];
  if (!business) return null;
  if (business.role === "PROVIDER") redirect("/dashboard/appointments");

  const manage = canManageBusiness(business.role);
  const resolved = await searchParams;
  const requested =
    typeof resolved.date === "string" && /^\d{4}-\d{2}-\d{2}$/.test(resolved.date)
      ? resolved.date
      : null;

  const today = localDateKey(new Date());
  const calendar = await getCalendar(business.businessId, requested ?? today);
  const branch = calendar.branches[0];

  const [services, eligibleProviders] = branch
    ? await Promise.all([listBranchServices(branch.id), listEligibleProviders(branch.id)])
    : [[], []];

  const byProvider = new Map<string, typeof calendar.entries>();
  for (const entry of calendar.entries) {
    const list = byProvider.get(entry.providerId) ?? [];
    list.push(entry);
    byProvider.set(entry.providerId, list);
  }

  const hours = branch?.hours.find((hour) => hour.weekday === new Date(`${calendar.dateKey}T00:00:00Z`).getUTCDay());

  return (
    <div>
      <PageHeader
        eyebrow="Calendar"
        title={formatLongDate(calendar.dateKey, calendar.timezone)}
        description={
          hours && !hours.isClosed
            ? `Open ${String(Math.floor(hours.openMinute / 60)).padStart(2, "0")}:${String(hours.openMinute % 60).padStart(2, "0")} to ${String(Math.floor(hours.closeMinute / 60)).padStart(2, "0")}:${String(hours.closeMinute % 60).padStart(2, "0")}. Blocked time is hidden from customers.`
            : "The branch is closed on this day. Existing bookings are still shown."
        }
        action={
          <div className="flex flex-wrap items-center gap-1.5">
            <Link
              href={`/dashboard/calendar?date=${addDaysToDateKey(calendar.dateKey, -1)}`}
              className={buttonClass({ variant: "secondary", size: "sm" })}
              aria-label="Previous day"
            >
              <ChevronLeft aria-hidden="true" className="size-4" />
            </Link>
            <Link
              href="/dashboard/calendar"
              className={buttonClass({ variant: "secondary", size: "sm" })}
            >
              Today
            </Link>
            <Link
              href={`/dashboard/calendar?date=${addDaysToDateKey(calendar.dateKey, 1)}`}
              className={buttonClass({ variant: "secondary", size: "sm" })}
              aria-label="Next day"
            >
              <ChevronRight aria-hidden="true" className="size-4" />
            </Link>
          </div>
        }
      />

      <div className="mt-5 flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs text-ink-faint">
          {calendar.entries.length}{" "}
          {calendar.entries.length === 1 ? "entry" : "entries"} across{" "}
          {calendar.providers.length}{" "}
          {calendar.providers.length === 1 ? "provider" : "providers"}.
        </p>
        <div className="flex flex-wrap gap-2">
          {manage && <BlockTimeDialog
            dateKey={calendar.dateKey}
            timezone={calendar.timezone}
            providers={calendar.providers}
          />}
          <NewBookingDialog
            homeVisits={business.homeVisits}
            dateKey={calendar.dateKey}
            timezone={calendar.timezone}
            providers={eligibleProviders.map((provider) => ({
              id: provider.id,
              displayName: provider.displayName,
              serviceIds: provider.serviceIds,
            }))}
            services={services.map((service) => ({
              id: service.id,
              name: service.name,
              durationMinutes: service.durationMinutes,
              price: service.price,
              currency: service.currency,
            }))}
          />
        </div>
      </div>

      {calendar.providers.length === 0 ? (
        <EmptyState
          className="mt-6"
          icon={CalendarDays}
          title="No active providers"
          description="Add a provider and a weekly schedule before bookings can be made."
          action={manage &&
            <Link href="/dashboard/team" className={buttonClass({ size: "sm" })}>
              Add a provider
            </Link>
          }
        />
      ) : (
        <div className="mt-6 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {calendar.providers.map((provider) => {
            const entries = byProvider.get(provider.id) ?? [];
            return (
              <section
                key={provider.id}
                aria-label={`${provider.displayName}'s day`}
                className="rounded-surface border border-line bg-surface"
              >
                <header className="flex items-center justify-between gap-2 border-b border-line px-4 py-3">
                  <div className="min-w-0">
                    <h2 className="truncate text-sm font-semibold text-ink">
                      {provider.displayName}
                    </h2>
                    <p className="truncate text-micro text-ink-faint">
                      {provider.specialty ?? provider.title ?? "Provider"}
                    </p>
                  </div>
                  <span className="tabular shrink-0 rounded-full border border-line bg-paper px-2 py-0.5 text-micro text-ink-soft">
                    {entries.length}
                  </span>
                </header>

                {entries.length === 0 ? (
                  <p className="px-4 py-6 text-center text-xs text-ink-faint">
                    Free all day
                  </p>
                ) : (
                  <ul className="divide-y divide-line">
                    {entries.map((entry) => (
                      <li
                        key={`${entry.kind}-${entry.id}`}
                        className={cn(
                          "px-4 py-3",
                          entry.kind === "block" && "bg-paper",
                        )}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <p
                              className={cn(
                                "tabular text-xs font-semibold",
                                entry.kind === "block" ? "text-ink-faint" : "text-brand",
                              )}
                            >
                              {formatLocalTime(entry.startsAt, calendar.timezone)} to{" "}
                              {formatLocalTime(entry.endsAt, calendar.timezone)}
                            </p>
                            <p
                              className={cn(
                                "mt-0.5 truncate text-ui font-medium",
                                entry.kind === "block" ? "text-ink-soft" : "text-ink",
                              )}
                            >
                              {entry.kind === "block" && !manage ? "Unavailable" : entry.title}
                            </p>
                            {entry.subtitle && (manage || entry.kind !== "block") ? (
                              <p className="truncate text-xs text-ink-faint">
                                {entry.subtitle}
                              </p>
                            ) : null}
                            {entry.reference ? (
                              <p className="tabular mt-0.5 text-micro text-ink-faint">
                                {entry.reference}
                              </p>
                            ) : null}
                          </div>
                          {entry.kind === "appointment" && entry.status ? (
                            <AppointmentStatusPill
                              status={entry.status as AppointmentStatus}
                              className="shrink-0"
                            />
                          ) : (
                            manage && <RemoveBlockButton blockId={entry.id} />
                          )}
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </section>
            );
          })}
        </div>
      )}
    </div>
  );
}

import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import {
  ArrowLeft,
  CalendarDays,
  ChevronRight,
  Clock,
  MapPin,
  Phone,
  Scissors,
  Sparkles,
  Stethoscope,
} from "lucide-react";
import { AppError } from "@/lib/errors";
import { categoryLabel } from "@/lib/brand";
import { formatDuration, formatMoney, minutesToLabel } from "@/lib/datetime";
import { formatEthiopianPhone } from "@/lib/phone";
import { getBusinessProfile } from "@/modules/directory/directory.service";
import { buttonClass } from "@/components/ui/button";
import { Card, DefinitionList } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { VerifiedBadge } from "@/components/ui/status";
import { cn } from "@/lib/ui";

export const dynamic = "force-dynamic";

const WEEKDAY_ORDER = [1, 2, 3, 4, 5, 6, 0];
const WEEKDAY_NAMES = [
  "Sunday",
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
];

function CategoryIcon({ category, className }: { category: string; className?: string }) {
  if (category === "CLINIC") return <Stethoscope aria-hidden="true" className={className} />;
  if (category === "SPA") return <Sparkles aria-hidden="true" className={className} />;
  return <Scissors aria-hidden="true" className={className} />;
}

function initials(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");
}

async function loadProfile(slug: string) {
  try {
    return await getBusinessProfile(slug);
  } catch (error) {
    if (error instanceof AppError && error.status === 404) notFound();
    throw error;
  }
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  try {
    const profile = await getBusinessProfile(slug);
    return {
      title: profile.name,
      description:
        profile.description ??
        `Book an appointment at ${profile.name} in Hawassa.`,
    };
  } catch {
    return { title: "Business" };
  }
}

export default async function BusinessProfilePage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const profile = await loadProfile(slug);
  const branch = profile.branches[0];
  const bookedServiceId = branch?.services[0]?.id;

  const todayWeekday = new Date().getDay();

  return (
    <div className="shell pb-10 pt-6">
      <Link
        href="/"
        className="inline-flex items-center gap-1.5 rounded-[6px] py-1 text-[13px] font-medium text-ink-soft hover:text-ink"
      >
        <ArrowLeft aria-hidden="true" className="size-3.5" />
        All businesses
      </Link>

      <header className="mt-4 border-b border-line pb-7">
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-line bg-surface px-2.5 py-0.5 text-[11.5px] font-medium text-ink-soft">
            <CategoryIcon category={profile.category} className="size-3" />
            {categoryLabel(profile.category)}
          </span>
          <VerifiedBadge />
        </div>
        <h1 className="display mt-3 text-4xl text-ink sm:text-5xl">{profile.name}</h1>
        {profile.description ? (
          <p className="mt-3 max-w-2xl text-[15px] leading-relaxed text-ink-soft">
            {profile.description}
          </p>
        ) : null}
        <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-2 text-[13px] text-ink-soft">
          {branch ? (
            <span className="inline-flex items-center gap-1.5">
              <MapPin aria-hidden="true" className="size-3.5 text-ink-faint" />
              {branch.area ? `${branch.area}, ` : ""}
              {branch.address}
            </span>
          ) : null}
          <a
            href={`tel:${profile.phone}`}
            className="inline-flex items-center gap-1.5 font-medium text-brand hover:text-brand-strong"
          >
            <Phone aria-hidden="true" className="size-3.5" />
            {formatEthiopianPhone(profile.phone)}
          </a>
        </div>
      </header>

      {!branch ? (
        <EmptyState
          className="mt-8"
          icon={MapPin}
          title="No active branch"
          description="This business is not accepting bookings at the moment."
        />
      ) : (
        <div className="mt-8 grid gap-10 lg:grid-cols-12">
          <div className="space-y-10 lg:col-span-8">
            <section aria-labelledby="services-heading">
              <div className="flex items-baseline justify-between gap-3 border-b border-line pb-3">
                <h2 id="services-heading" className="text-lg font-semibold text-ink">
                  Services
                </h2>
                <p className="text-[12.5px] text-ink-faint">{branch.name}</p>
              </div>

              {branch.services.length === 0 ? (
                <EmptyState
                  className="mt-4"
                  icon={CalendarDays}
                  title="No services published"
                  description="This branch has not added bookable services yet."
                />
              ) : (
                <ul className="divide-y divide-line">
                  {branch.services.map((service) => (
                    <li
                      key={service.id}
                      className="flex flex-wrap items-center justify-between gap-3 py-4"
                    >
                      <div className="min-w-0">
                        <h3 className="text-[14.5px] font-semibold text-ink">
                          {service.name}
                        </h3>
                        {service.description ? (
                          <p className="mt-0.5 max-w-lg text-[13px] text-ink-soft">
                            {service.description}
                          </p>
                        ) : null}
                        <p className="tabular mt-1 flex items-center gap-3 text-[12.5px] text-ink-faint">
                          <span className="inline-flex items-center gap-1">
                            <Clock aria-hidden="true" className="size-3" />
                            {formatDuration(service.durationMinutes)}
                          </span>
                          <span>
                            {service.providerIds.length}{" "}
                            {service.providerIds.length === 1 ? "provider" : "providers"}
                          </span>
                        </p>
                      </div>
                      <div className="flex items-center gap-4">
                        <span className="tabular text-[14px] font-medium text-ink">
                          {formatMoney(service.price, service.currency)}
                        </span>
                        <Link
                          href={`/b/${profile.slug}/book?service=${service.id}`}
                          className={buttonClass({ variant: "secondary", size: "sm" })}
                        >
                          Book
                          <ChevronRight aria-hidden="true" className="size-3.5" />
                        </Link>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </section>

            <section aria-labelledby="team-heading">
              <div className="border-b border-line pb-3">
                <h2 id="team-heading" className="text-lg font-semibold text-ink">
                  Providers
                </h2>
              </div>
              {branch.providers.length === 0 ? (
                <EmptyState
                  className="mt-4"
                  icon={Stethoscope}
                  title="No providers listed"
                  description="This branch has not published its team yet."
                />
              ) : (
                <ul className="mt-2 grid gap-3 sm:grid-cols-2">
                  {branch.providers.map((provider) => (
                    <li
                      key={provider.id}
                      className="flex items-start gap-3 rounded-[8px] border border-line bg-surface p-3.5"
                    >
                      <span
                        aria-hidden="true"
                        className="flex size-10 shrink-0 items-center justify-center rounded-full border border-line bg-brand-soft text-[13px] font-semibold text-brand-strong"
                      >
                        {initials(provider.displayName)}
                      </span>
                      <div className="min-w-0">
                        <p className="text-[14px] font-semibold text-ink">
                          {provider.displayName}
                        </p>
                        <p className="text-[12.5px] text-ink-soft">
                          {provider.specialty ?? provider.title ?? "Provider"}
                        </p>
                        {provider.bio ? (
                          <p className="mt-1 line-clamp-2 text-[12.5px] text-ink-faint">
                            {provider.bio}
                          </p>
                        ) : null}
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </div>

          <aside className="lg:col-span-4">
            <div className="sticky top-6 space-y-4">
              <Card className="p-5">
                <p className="eyebrow">Book an appointment</p>
                <p className="mt-2 text-[13.5px] leading-relaxed text-ink-soft">
                  Choose a service, pick a provider, and see the times that are
                  genuinely free. Confirmation is instant.
                </p>
                <Link
                  href={
                    bookedServiceId
                      ? `/b/${profile.slug}/book?service=${bookedServiceId}`
                      : `/b/${profile.slug}/book`
                  }
                  className={buttonClass({ className: "mt-4 w-full" })}
                >
                  <CalendarDays aria-hidden="true" className="size-4" />
                  Start booking
                </Link>
                <DefinitionList
                  className="mt-4"
                  items={[
                    { term: "Branch", detail: branch.name },
                    { term: "Timezone", detail: branch.timezone },
                    { term: "Payment", detail: "At the branch" },
                  ]}
                />
              </Card>

              <Card className="p-5">
                <div className="flex items-center justify-between">
                  <p className="eyebrow">Opening hours</p>
                  <Clock aria-hidden="true" className="size-4 text-ink-faint" />
                </div>
                <ul className="mt-3 divide-y divide-line/70">
                  {WEEKDAY_ORDER.map((weekday) => {
                    const hour = branch.hours.find((entry) => entry.weekday === weekday);
                    const closed = !hour || hour.isClosed;
                    return (
                      <li
                        key={weekday}
                        className={cn(
                          "flex items-center justify-between py-1.5 text-[13px]",
                          weekday === todayWeekday ? "font-semibold text-ink" : "text-ink-soft",
                        )}
                      >
                        <span>
                          {WEEKDAY_NAMES[weekday]}
                          {weekday === todayWeekday ? (
                            <span className="ml-2 text-[11px] font-medium text-brand">Today</span>
                          ) : null}
                        </span>
                        <span className="tabular">
                          {closed
                            ? "Closed"
                            : `${minutesToLabel(hour.openMinute)} – ${minutesToLabel(hour.closeMinute)}`}
                        </span>
                      </li>
                    );
                  })}
                </ul>
              </Card>

              <Card className="p-5">
                <p className="eyebrow">Need to change a booking?</p>
                <p className="mt-2 text-[13px] leading-relaxed text-ink-soft">
                  Sign in to see your appointments, cancel, or move a booking before the
                  cancellation cutoff.
                </p>
                <Link
                  href="/appointments"
                  className="mt-3 inline-flex items-center gap-1 text-[13px] font-medium text-brand hover:text-brand-strong"
                >
                  My appointments
                  <ChevronRight aria-hidden="true" className="size-3.5" />
                </Link>
              </Card>
            </div>
          </aside>
        </div>
      )}
    </div>
  );
}

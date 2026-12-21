import Link from "next/link";
import {
  ArrowRight,
  BarChart3,
  CalendarCheck,
  ChevronRight,
  Clock3,
  EyeOff,
  ListOrdered,
  MapPin,
  Scissors,
  Search,
  ShieldCheck,
  Sparkles,
  Stethoscope,
  Users,
} from "lucide-react";
import type { Metadata } from "next";
import { searchBusinesses } from "@/modules/directory/directory.service";
import type { BusinessCategory } from "@/modules/queue/rules";
import { categoryLabel } from "@/lib/brand";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { buttonClass } from "@/components/ui/button";
import { Input, Select } from "@/components/ui/field";
import { cn } from "@/lib/ui";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Qetaro: appointments and queues in Hawassa",
};

const CATEGORIES: {
  value: BusinessCategory;
  label: string;
  plural: string;
  icon: typeof Stethoscope;
  description: string;
}[] = [
  {
    value: "CLINIC",
    label: "Clinics",
    plural: "clinic",
    icon: Stethoscope,
    description: "Appointment-only scheduling with verified doctors.",
  },
  {
    value: "SALON",
    label: "Salons",
    plural: "salon",
    icon: Sparkles,
    description: "Book ahead, or join the live walk-in queue.",
  },
  {
    value: "BARBERSHOP",
    label: "Barbershops",
    plural: "barbershop",
    icon: Scissors,
    description: "Walk-in queue and future bookings.",
  },
  {
    value: "SPA",
    label: "Spas",
    plural: "spa",
    icon: Sparkles,
    description: "Appointments and live walk-in queues.",
  },
];

function categoryIcon(category: BusinessCategory) {
  const entry = CATEGORIES.find((item) => item.value === category);
  return entry ? entry.icon : Scissors;
}

function buildHref(params: { q?: string; category?: string }): string {
  const search = new URLSearchParams();
  if (params.q) search.set("q", params.q);
  if (params.category) search.set("category", params.category);
  const query = search.toString();
  return query ? `/?${query}#directory` : "/#directory";
}

export default async function HomePage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; category?: string }>;
}) {
  const resolved = await searchParams;
  const q = typeof resolved.q === "string" ? resolved.q.trim() : "";
  const rawCategory = typeof resolved.category === "string" ? resolved.category : "";
  const category = CATEGORIES.some((item) => item.value === rawCategory)
    ? (rawCategory as BusinessCategory)
    : undefined;

  let businesses: Awaited<ReturnType<typeof searchBusinesses>> = [];
  let allBusinesses: Awaited<ReturnType<typeof searchBusinesses>> = [];
  let loadError = false;
  try {
    businesses = await searchBusinesses({ q: q || undefined, category });
    allBusinesses = await searchBusinesses({});
  } catch (error) {
    console.error("Discovery search failed", error);
    loadError = true;
  }

  const hasFilters = Boolean(q || category);
  const totalServices = allBusinesses.reduce((sum, b) => sum + b.serviceCount, 0);
  const totalProviders = allBusinesses.reduce((sum, b) => sum + b.providerCount, 0);
  const countFor = (value: BusinessCategory) =>
    allBusinesses.filter((b) => b.category === value).length;

  return (
    <div className="pb-4">
      {/* ---------------------------------------------------------------- Hero */}
      <section className="border-b border-line bg-paper">
        <div className="shell grid gap-10 pb-14 pt-12 sm:pt-16 lg:grid-cols-12 lg:gap-12">
          <div className="lg:col-span-7">
            <p className="eyebrow">Hawassa · Sidama · Ethiopia</p>
            <h1 className="display mt-3 max-w-[21ch] text-[2.35rem] text-ink sm:text-[3.25rem]">
              Your time matters. Your services, simplified.
            </h1>
            <p className="mt-4 max-w-xl text-base leading-relaxed text-ink-soft">
              Book appointments and join live queues at verified clinics,
              salons, barbershops and spas in Hawassa.
            </p>

            <form
              action="/#directory"
              method="get"
              role="search"
              className="mt-8 flex max-w-xl flex-col gap-2 sm:flex-row"
            >
              <div className="min-w-0 flex-1">
                <Input
                  type="search"
                  name="q"
                  defaultValue={q}
                  placeholder="Search an institution, service or area"
                  aria-label="Search institutions and services"
                  className="h-11"
                  leftIcon={<Search aria-hidden="true" />}
                />
              </div>
              <div className="sm:w-44">
                {/* ds-allow-native-select: custom combobox (components/ui/field.tsx), not a native select */}
                <Select
                  name="category"
                  defaultValue={category ?? ""}
                  aria-label="Filter by category"
                >
                  <option value="">Any category</option>
                  {CATEGORIES.map((item) => (
                    <option key={item.value} value={item.value}>
                      {item.label}
                    </option>
                  ))}
                </Select>
              </div>
              <button type="submit" className={buttonClass({ size: "lg", className: "h-11" })}>
                Find a service
              </button>
            </form>

            <div className="mt-4 flex flex-wrap items-center gap-2">
              <Link
                href={buildHref({ q })}
                className={cn(
                  "inline-flex h-8 items-center rounded-full border px-3 text-xs font-medium transition-colors",
                  !category
                    ? "border-brand/30 bg-brand-soft text-brand-ink"
                    : "border-line bg-surface text-ink-soft hover:border-ink-faint",
                )}
              >
                All
              </Link>
              {CATEGORIES.map((item) => {
                const Icon = item.icon;
                return (
                  <Link
                    key={item.value}
                    href={buildHref({ q, category: item.value })}
                    className={cn(
                      "inline-flex h-8 items-center gap-1.5 rounded-full border px-3 text-xs font-medium transition-colors",
                      category === item.value
                        ? "border-brand/30 bg-brand-soft text-brand-ink"
                        : "border-line bg-surface text-ink-soft hover:border-ink-faint",
                    )}
                  >
                    <Icon aria-hidden="true" className="size-3.5" />
                    {item.label}
                  </Link>
                );
              })}
            </div>

            {allBusinesses.length > 0 ? (
              <p className="tabular mt-6 text-xs text-ink-faint">
                {allBusinesses.length} verified institutions · {totalServices}{" "}
                {totalServices === 1 ? "service" : "services"} · {totalProviders}{" "}
                {totalProviders === 1 ? "provider" : "providers"}
              </p>
            ) : null}
          </div>

          <aside className="lg:col-span-5 lg:pt-4">
            <Card className="bg-surface p-5 sm:p-6">
              <p className="eyebrow">How Qetaro works</p>
              <ol className="mt-4 space-y-4">
                {[
                  {
                    title: "Find a verified institution",
                    text: "Real services and prices, reviewed by our team.",
                  },
                  {
                    title: "Pick a provider and a time",
                    text: "Live availability from the institution's calendar.",
                  },
                  {
                    title: "Confirm and arrive on time",
                    text: "Your place is held, with your queue number and wait.",
                  },
                ].map((step, index) => (
                  <li key={step.title} className="flex gap-3.5">
                    <span className="tabular mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-full bg-brand-soft text-xs font-semibold text-brand-ink">
                      {index + 1}
                    </span>
                    <div>
                      <p className="text-sm font-semibold text-ink">{step.title}</p>
                      <p className="mt-0.5 text-ui leading-snug text-ink-soft">
                        {step.text}
                      </p>
                    </div>
                  </li>
                ))}
              </ol>
            </Card>
          </aside>
        </div>
      </section>

      {/* -------------------------------------------------------- Categories */}
      <section aria-labelledby="categories-heading" className="shell pt-14">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <div>
            <p className="eyebrow">Browse by category</p>
            <h2
              id="categories-heading"
              className="display mt-2 text-[1.6rem] text-ink sm:text-[1.9rem]"
            >
              Every service in one place
            </h2>
          </div>
          <p className="text-ui text-ink-faint">
            Four categories, one standard: verified and current.
          </p>
        </div>

        <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {CATEGORIES.map((item) => {
            const Icon = item.icon;
            const count = countFor(item.value);
            const isClinic = item.value === "CLINIC";
            return (
              <Link
                key={item.value}
                href={buildHref({ category: item.value })}
                className={cn(
                  "group rounded-surface border p-5 transition-colors",
                  isClinic
                    ? "border-brand/30 bg-brand-soft/60 hover:border-brand/50"
                    : "border-line bg-surface hover:border-line-strong",
                )}
              >
                <span
                  className={cn(
                    "flex size-10 items-center justify-center rounded-control border",
                    isClinic
                      ? "border-brand/25 bg-surface text-brand"
                      : "border-line bg-sunken text-ink-soft",
                  )}
                >
                  <Icon aria-hidden="true" className="size-5" />
                </span>
                <h3 className="mt-4 text-base font-semibold tracking-[-0.01em] text-ink">
                  {item.label}
                </h3>
                <p className="mt-1 text-ui leading-snug text-ink-soft">{item.description}</p>
                <p className="tabular mt-3 text-xs text-ink-faint">
                  {count} {count === 1 ? item.plural : `${item.plural}s`}
                </p>
              </Link>
            );
          })}
        </div>
      </section>

      {/* --------------------------------------------------------- Directory */}
      <section id="directory" aria-labelledby="results-heading" className="shell mt-14 scroll-mt-20">
        <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-line pb-3">
          <h2 id="results-heading" className="text-base font-semibold text-ink">
            {q ? `Results for "${q}"` : category ? categoryLabel(category) : "Verified institutions"}
          </h2>
          <p className="tabular text-xs text-ink-faint">
            {businesses.length} {businesses.length === 1 ? "institution" : "institutions"}
          </p>
        </div>

        {loadError ? (
          <EmptyState
            className="mt-6"
            icon={Search}
            title="The directory could not load"
            description="The database is not reachable right now. If you are setting Qetaro up, start the local database and try again."
          />
        ) : businesses.length === 0 ? (
          <EmptyState
            className="mt-6"
            icon={Search}
            title="Nothing matches that search yet"
            description="Try a broader word, or browse every category."
            action={
              hasFilters ? (
                <Link href="/" className={buttonClass({ variant: "secondary", size: "sm" })}>
                  Clear filters
                </Link>
              ) : undefined
            }
          />
        ) : (
          <div className="grid gap-8 pt-2 lg:grid-cols-12">
            <ul className="divide-y divide-line border-b border-line lg:col-span-8">
              {businesses.map((business) => {
                const Icon = categoryIcon(business.category);
                return (
                  <li key={business.id}>
                    <Link
                      href={`/b/${business.slug}`}
                      className="group grid gap-2 rounded-control px-2 py-5 transition-colors hover:bg-surface sm:grid-cols-[1fr_auto] sm:px-4"
                    >
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                          <h3 className="text-title font-semibold tracking-[-0.01em] text-ink group-hover:text-brand">
                            {business.name}
                          </h3>
                          <span className="inline-flex items-center gap-1 rounded-full border border-line bg-surface px-2 py-0.5 text-micro font-medium text-ink-soft">
                            <Icon aria-hidden="true" className="size-3" />
                            {categoryLabel(business.category)}
                          </span>
                        </div>
                        <p className="mt-1 flex items-center gap-1.5 text-xs text-ink-faint">
                          <MapPin aria-hidden="true" className="size-3.5 shrink-0" />
                          <span className="truncate">
                            {business.area ? `${business.area}, ` : ""}
                            {business.address}
                          </span>
                        </p>
                        {business.description ? (
                          <p className="mt-2 max-w-xl text-ui leading-relaxed text-ink-soft">
                            {business.description}
                          </p>
                        ) : null}
                        <p className="tabular mt-2 text-xs text-ink-faint">
                          {business.serviceCount}{" "}
                          {business.serviceCount === 1 ? "service" : "services"} ·{" "}
                          {business.providerCount}{" "}
                          {business.providerCount === 1 ? "provider" : "providers"}
                        </p>
                      </div>
                      <div className="flex items-center justify-between gap-4 sm:flex-col sm:items-end sm:justify-center">
                        <span className="text-ui font-medium text-ink-soft">
                          {business.fromPrice ?? "Ask for price"}
                        </span>
                        <span className="inline-flex items-center gap-1 text-ui font-medium text-brand group-hover:text-brand-strong">
                          View and book
                          <ChevronRight
                            aria-hidden="true"
                            className="size-3.5 transition-transform group-hover:translate-x-0.5"
                          />
                        </span>
                      </div>
                    </Link>
                  </li>
                );
              })}
            </ul>

            <aside className="min-w-0 lg:col-span-4">
              <div className="space-y-4 lg:sticky lg:top-24">
                <Card className="p-5">
                  <p className="eyebrow">Good to know</p>
                  <p className="mt-2 text-ui leading-relaxed text-ink-soft">
                    Every institution is verified by our team. At clinics the
                    doctor is expecting you.
                  </p>
                  <p className="mt-3 border-t border-line pt-3 text-xs text-ink-faint">
                    East Africa Time. Prices in Ethiopian Birr.
                  </p>
                </Card>
                <Card className="p-5">
                  <p className="eyebrow">Walk-in queue</p>
                  <p className="mt-2 text-ui leading-relaxed text-ink-soft">
                    No free time? Salons, barbershops and spas also take
                    walk-ins. Call the branch to join the queue.
                  </p>
                </Card>
              </div>
            </aside>
          </div>
        )}
      </section>

      {/* --------------------------------------------------- For institutions */}
      <section
        aria-labelledby="institutions-heading"
        className="mt-20 border-t border-line-inverse bg-night text-ink-inverse"
      >
        <div className="shell grid gap-10 py-16 lg:grid-cols-12 lg:gap-12">
          <div className="lg:col-span-6">
            <p className="text-xs font-semibold uppercase tracking-[0.12em] text-ink-inverse/60">
              For institutions
            </p>
            <h2
              id="institutions-heading"
              className="display mt-3 max-w-[24ch] text-[1.9rem] sm:text-[2.4rem]"
            >
              Run appointments and queues without paperwork.
            </h2>
            <p className="mt-4 max-w-md text-lead leading-relaxed text-ink-inverse/75">
              Publish real availability, take bookings, and run a fair walk-in
              queue from one screen. Your staff stay in control.
            </p>
            <div className="mt-7 flex flex-wrap items-center gap-3">
              <Link
                href="/register"
                className={buttonClass({ variant: "inverse", size: "lg" })}
              >
                Register your organization
              </Link>
              <Link
                href="/login"
                className="inline-flex h-11 items-center gap-1 rounded-control px-2 text-sm font-medium text-ink-inverse/85 hover:text-ink-inverse"
              >
                Already registered? Sign in
                <ArrowRight aria-hidden="true" className="size-4" />
              </Link>
            </div>
          </div>

          <ul className="grid gap-6 sm:grid-cols-2 lg:col-span-6 lg:pt-2">
            {[
              {
                icon: CalendarCheck,
                title: "Calendar control",
                text: "Block time, set schedules, and add phone bookings in seconds.",
              },
              {
                icon: ListOrdered,
                title: "Live walk-in queue",
                text: "Call and serve tickets from one screen, with fair, logged transitions.",
              },
              {
                icon: Users,
                title: "Staff and roles",
                text: "Owners, managers and receptionists see only what they need.",
              },
              {
                icon: BarChart3,
                title: "Reports",
                text: "Bookings, no-shows and busy hours at a glance.",
              },
            ].map((feature) => {
              const Icon = feature.icon;
              return (
                <li key={feature.title} className="border-t border-line-inverse pt-4">
                  <Icon aria-hidden="true" className="size-5 text-ink-inverse/70" />
                  <h3 className="mt-3 text-lead font-semibold">{feature.title}</h3>
                  <p className="mt-1 text-ui leading-snug text-ink-inverse/70">
                    {feature.text}
                  </p>
                </li>
              );
            })}
          </ul>
        </div>
      </section>

      {/* ------------------------------------------------------------- Trust */}
      <section aria-labelledby="trust-heading" className="shell py-16">
        <div className="max-w-xl">
          <p className="eyebrow">Built on trust</p>
          <h2 id="trust-heading" className="display mt-2 text-[1.6rem] text-ink sm:text-[1.9rem]">
            Three commitments behind every booking
          </h2>
        </div>
        <ul className="mt-8 grid gap-8 border-t border-line pt-8 sm:grid-cols-3">
          {[
            {
              icon: ShieldCheck,
              title: "Verified institutions",
              text: "Every institution is reviewed by our team before it is listed.",
            },
            {
              icon: EyeOff,
              title: "Private by default",
              text: "Queue screens show ticket numbers only. Your details stay with the institution.",
            },
            {
              icon: Clock3,
              title: "Honest waits",
              text: "Wait times are estimates. We never promise a slot that cannot be kept.",
            },
          ].map((item) => {
            const Icon = item.icon;
            return (
              <li key={item.title}>
                <Icon aria-hidden="true" className="size-5 text-brand" />
                <h3 className="mt-3 text-lead font-semibold text-ink">{item.title}</h3>
                <p className="mt-1.5 text-ui leading-relaxed text-ink-soft">{item.text}</p>
              </li>
            );
          })}
        </ul>
      </section>
    </div>
  );
}

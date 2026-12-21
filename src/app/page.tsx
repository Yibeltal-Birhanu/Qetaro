import Link from "next/link";
import {
  ArrowRight,
  ChevronRight,
  MapPin,
  Scissors,
  Search,
  Sparkles,
  Stethoscope,
} from "lucide-react";
import type { Metadata } from "next";
import { searchBusinesses } from "@/modules/directory/directory.service";
import type { BusinessCategory } from "@/modules/queue/rules";
import { categoryLabel } from "@/lib/brand";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { buttonClass } from "@/components/ui/button";
import { cn } from "@/lib/ui";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Find a business in Hawassa",
};

const CATEGORIES: { value: BusinessCategory; label: string }[] = [
  { value: "CLINIC", label: "Clinics" },
  { value: "SALON", label: "Salons" },
  { value: "BARBERSHOP", label: "Barbershops" },
  { value: "SPA", label: "Spas" },
];

function CategoryIcon({ category, className }: { category: string; className?: string }) {
  if (category === "CLINIC") return <Stethoscope aria-hidden="true" className={className} />;
  if (category === "SPA") return <Sparkles aria-hidden="true" className={className} />;
  return <Scissors aria-hidden="true" className={className} />;
}

function buildHref(params: { q?: string; category?: string }): string {
  const search = new URLSearchParams();
  if (params.q) search.set("q", params.q);
  if (params.category) search.set("category", params.category);
  const query = search.toString();
  return query ? `/?${query}` : "/";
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
  let loadError = false;
  try {
    businesses = await searchBusinesses({ q: q || undefined, category });
  } catch (error) {
    console.error("Discovery search failed", error);
    loadError = true;
  }

  const hasFilters = Boolean(q || category);

  return (
    <div className="shell pb-8 pt-10 sm:pt-14">
      <section className="grid gap-10 lg:grid-cols-12 lg:items-end">
        <div className="lg:col-span-8">
          <p className="eyebrow">Hawassa · Sidama · Ethiopia</p>
          <h1 className="display mt-3 max-w-2xl text-[2.6rem] text-ink sm:text-6xl">
            Book care and services without the wait.
          </h1>
          <p className="mt-4 max-w-xl text-[16px] leading-relaxed text-ink-soft">
            Real availability from verified clinics, salons, barbershops and spas in
            Hawassa. Choose a time, confirm, and arrive when it is your turn.
          </p>

          <form action="/" method="get" className="mt-7 flex max-w-xl gap-2" role="search">
            {category ? <input type="hidden" name="category" value={category} /> : null}
            <div className="relative min-w-0 flex-1">
              <Search
                aria-hidden="true"
                className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-ink-faint"
              />
              <input
                type="search"
                name="q"
                defaultValue={q}
                placeholder="Search a clinic, service or area"
                aria-label="Search businesses"
                className="h-11 w-full rounded-[6px] border border-line-strong bg-surface pl-9 pr-3 text-sm text-ink placeholder:text-ink-faint hover:border-ink-faint focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/20"
              />
            </div>
            <button type="submit" className={buttonClass({ className: "h-11 shrink-0" })}>
              Search
            </button>
          </form>

          <div className="mt-4 flex flex-wrap items-center gap-2">
            <Link
              href={buildHref({ q })}
              className={cn(
                "inline-flex h-8 items-center rounded-full border px-3 text-[12.5px] font-medium transition-colors",
                !category
                  ? "border-brand bg-brand-soft text-brand-strong"
                  : "border-line bg-surface text-ink-soft hover:border-line-strong",
              )}
            >
              All
            </Link>
            {CATEGORIES.map((item) => (
              <Link
                key={item.value}
                href={buildHref({ q, category: item.value })}
                className={cn(
                  "inline-flex h-8 items-center gap-1.5 rounded-full border px-3 text-[12.5px] font-medium transition-colors",
                  category === item.value
                    ? "border-brand bg-brand-soft text-brand-strong"
                    : "border-line bg-surface text-ink-soft hover:border-line-strong",
                )}
              >
                <CategoryIcon category={item.value} className="size-3.5" />
                {item.label}
              </Link>
            ))}
          </div>
        </div>

        <aside className="lg:col-span-4">
          <Card className="bg-surface p-5">
            <p className="eyebrow">How booking works</p>
            <ol className="mt-3 space-y-3">
              {[
                "Pick a verified business and a service.",
                "Choose a provider and a free time.",
                "Confirm. Your slot is held immediately.",
              ].map((step, index) => (
                <li key={step} className="flex gap-3">
                  <span className="tabular mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full border border-line bg-paper text-[11px] font-semibold text-ink-soft">
                    {index + 1}
                  </span>
                  <span className="text-[13.5px] leading-snug text-ink-soft">{step}</span>
                </li>
              ))}
            </ol>
            <div className="mt-4 border-t border-line pt-3">
              <Link
                href="/dashboard"
                className="inline-flex items-center gap-1 text-[13px] font-medium text-brand hover:text-brand-strong"
              >
                Run a business? Open the dashboard
                <ArrowRight aria-hidden="true" className="size-3.5" />
              </Link>
            </div>
          </Card>
        </aside>
      </section>

      <section className="mt-12" aria-labelledby="results-heading">
        <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-line pb-3">
          <h2 id="results-heading" className="text-[15px] font-semibold text-ink">
            {q ? `Results for “${q}”` : category ? categoryLabel(category) : "Verified businesses"}
          </h2>
          <p className="tabular text-[12.5px] text-ink-faint">
            {businesses.length} {businesses.length === 1 ? "business" : "businesses"}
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
            description="Try a broader word, or browse every category. New businesses are added as they are verified."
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
            <ul className="divide-y divide-line lg:col-span-8">
              {businesses.map((business) => (
                <li key={business.id}>
                  <Link
                    href={`/b/${business.slug}`}
                    className="group grid gap-2 px-2 py-5 transition-colors hover:bg-surface sm:grid-cols-[1fr_auto] sm:px-4"
                  >
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                        <h3 className="text-[17px] font-semibold tracking-[-0.01em] text-ink group-hover:text-brand">
                          {business.name}
                        </h3>
                        <span className="inline-flex items-center gap-1 rounded-full border border-line bg-surface px-2 py-0.5 text-[11px] font-medium text-ink-soft">
                          <CategoryIcon category={business.category} className="size-3" />
                          {categoryLabel(business.category)}
                        </span>
                      </div>
                      <p className="mt-1 flex items-center gap-1.5 text-[12.5px] text-ink-faint">
                        <MapPin aria-hidden="true" className="size-3.5" />
                        {business.area ? `${business.area}, ` : ""}
                        {business.address}
                      </p>
                      {business.description ? (
                        <p className="mt-2 line-clamp-2 max-w-xl text-[13.5px] leading-relaxed text-ink-soft">
                          {business.description}
                        </p>
                      ) : null}
                      <p className="tabular mt-2 text-[12.5px] text-ink-faint">
                        {business.serviceCount}{" "}
                        {business.serviceCount === 1 ? "service" : "services"} ·{" "}
                        {business.providerCount}{" "}
                        {business.providerCount === 1 ? "provider" : "providers"}
                      </p>
                    </div>
                    <div className="flex items-center justify-between gap-4 sm:flex-col sm:items-end sm:justify-center">
                      <span className="text-[13px] font-medium text-ink-soft">
                        {business.fromPrice ?? "Ask for price"}
                      </span>
                      <span className="inline-flex items-center gap-1 text-[13px] font-medium text-brand">
                        View and book
                        <ChevronRight
                          aria-hidden="true"
                          className="size-3.5 transition-transform group-hover:translate-x-0.5"
                        />
                      </span>
                    </div>
                  </Link>
                </li>
              ))}
            </ul>

            <aside className="lg:col-span-4">
              <div className="sticky top-6 space-y-4">
                <Card className="p-5">
                  <p className="eyebrow">Good to know</p>
                  <p className="mt-2 text-[13.5px] leading-relaxed text-ink-soft">
                    Every business here is verified by the Qetaro team. Clinics are
                    appointment only, so the doctor is expecting you.
                  </p>
                  <p className="mt-3 border-t border-line pt-3 text-[12.5px] text-ink-faint">
                    Times are shown in East Africa Time. Prices are in Ethiopian Birr.
                  </p>
                </Card>
                <Card className="p-5">
                  <p className="eyebrow">Walk-in queue</p>
                  <p className="mt-2 text-[13.5px] leading-relaxed text-ink-soft">
                    Salons, barbershops and spas can also take walk-ins. If you do not
                    see a free time, call the branch and ask about the queue.
                  </p>
                </Card>
              </div>
            </aside>
          </div>
        )}
      </section>
    </div>
  );
}

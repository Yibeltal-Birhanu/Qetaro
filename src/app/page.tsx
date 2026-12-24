import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/session";
import { defaultHome } from "@/modules/identity/auth.service";
import Image from "next/image";
import Link from "next/link";
import type { Metadata } from "next";
import {
  ArrowRight, BadgeCheck, Flower2, Grid2X2, MapPin, Scissors, Search, Stethoscope, Brush,
} from "lucide-react";
import { searchBusinesses } from "@/modules/directory/directory.service";
import { categoryLabel } from "@/lib/brand";
import { EmptyState } from "@/components/ui/empty-state";
import { buttonClass } from "@/components/ui/button";
import { LakeScene } from "@/components/hero-scene";
import { cn } from "@/lib/ui";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Book an appointment in Hawassa" };

const categories = [
  { value: "", label: "All", icon: Grid2X2 },
  { value: "CLINIC", label: "Clinics", icon: Stethoscope },
  { value: "SALON", label: "Salons", icon: Brush },
  { value: "BARBERSHOP", label: "Barbershops", icon: Scissors },
  { value: "SPA", label: "Spas", icon: Flower2 },
] as const;

export default async function HomePage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; category?: string; home?: string }>;
}) {
  const user = await getSessionUser();
  if (user && !user.isPlatformAdmin && (await defaultHome(user.id, false)) === "/dashboard") {
    redirect("/dashboard");
  }
  const params = await searchParams;
  const q = typeof params.q === "string" ? params.q.trim() : "";
  const selected = categories.find((item) => item.value === params.category) ?? categories[0];
  const home = params.home === "1";
  const filtered = Boolean(q || selected.value || home);
  const businesses = await searchBusinesses({
    homeVisits: home || undefined,
    q: q || undefined,
    category: selected.value || undefined,
  }).catch((error) => {
    console.error("Discovery search failed", error);
    return null;
  });

  return (
    <form action="/" method="get" role="search" aria-label="Business directory">
      <section className="relative overflow-hidden bg-[#e7f8f1]">
        <LakeScene className="absolute right-0 bottom-0 hidden w-[55%] max-w-[52rem] [mask-image:linear-gradient(to_right,transparent,black_28%)] md:block" />
        <div className="shell relative py-8 md:py-14">
          <div className="flex items-center gap-1.5 text-sm font-medium text-brand-ink">
            <MapPin aria-hidden="true" className="size-4" /> Hawassa, Ethiopia
          </div>
          <h1 className="display mt-3 max-w-[13ch] text-[clamp(2rem,10.5vw,2.5rem)] text-brand-ink sm:text-5xl lg:text-6xl">
            Book an appointment
          </h1>
          <div className="mt-6 flex max-w-xl items-center gap-2 rounded-surface border border-ink/15 bg-surface p-1.5 shadow-2 md:w-[53%]">
            <Search aria-hidden="true" className="ml-2 hidden size-5 shrink-0 text-ink-faint sm:block" />
            <input
              type="search"
              enterKeyHint="search"
              name="q"
              aria-label="Search by business, service or area"
              defaultValue={q}
              placeholder="Business or service"
              className="h-11 min-w-0 flex-1 rounded-control px-1 text-base sm:px-2 placeholder:text-ink-faint"
            />
            <button name="category" value={selected.value} className={buttonClass({ size: "lg", className: "px-3 sm:px-6" })}>
              Search
            </button>
          </div>
        </div>
        <LakeScene className="pointer-events-none -mt-12 ml-auto w-full max-w-[28rem] sm:[mask-image:linear-gradient(to_right,transparent,black_28%)] md:hidden" />
      </section>

      <section id="directory" className="shell" aria-labelledby="results-heading">
        <div className="flex justify-between gap-1 border-b border-line py-2 sm:justify-start sm:gap-x-5">
          {categories.map(({ value, label, icon: Icon }) => (
            <button
              key={value}
              name="category"
              value={value}
              aria-pressed={value === selected.value}
              className="inline-flex min-h-11 min-w-10 cursor-pointer flex-col items-center justify-center gap-1 rounded-control px-1 py-2 text-xs font-medium sm:flex-row sm:gap-1.5 sm:text-sm text-ink-soft hover:bg-sunken aria-pressed:bg-brand-soft aria-pressed:text-brand-ink sm:px-3"
            >
              <Icon aria-hidden="true" className="size-4" /> {label}
            </button>
          ))}
        </div>
        {home && <input type="hidden" name="home" value="1" />}
        <Link href={{ pathname: "/", query: { q, category: selected.value, ...(home ? {} : { home: "1" }) }, hash: "directory" }}
          className="mt-4 inline-flex items-center gap-2 rounded-control bg-brand-soft px-4 py-2 text-sm font-medium text-brand">
          {home ? "Home visits only · Clear" : "Show home visits only"}
        </Link>
        <div className="flex flex-wrap items-center justify-between gap-2 pt-7 pb-3">
          <h2 id="results-heading" className="min-w-0 text-xl font-semibold tracking-tight break-words sm:text-2xl">
            {q ? `Results for “${q}”` : selected.value ? selected.label : "Businesses in Hawassa"}
          </h2>
          {filtered && <Link href="/" className="py-2 text-sm font-medium text-brand hover:underline">Clear filters</Link>}
        </div>
        {!businesses ? (
          <EmptyState
            icon={Search}
            title="We couldn’t load the businesses"
            description="Please try again in a moment."
            action={<button name="category" value={selected.value} className={buttonClass()}>Try again</button>}
          />
        ) : !businesses.length ? (
          <EmptyState
            icon={Search}
            title={filtered ? "No matching businesses" : "No businesses listed yet"}
            description={filtered ? "Try a different service, business name or area." : "Check back later for new listings."}
            action={filtered && <Link href="/" className={buttonClass()}>Show all businesses</Link>}
          />
        ) : (
          <ul className="divide-y divide-line border-b border-line">
            {businesses.map((business) => {
              const Icon = categories.find((item) => item.value === business.category)!.icon;
              return (
                <li key={business.id}>
                  <Link
                    href={`/b/${business.slug}`}
                    className="group grid grid-cols-[auto_minmax(0,1fr)] items-start gap-x-4 gap-y-3 py-5 sm:grid-cols-[auto_minmax(0,1fr)_auto] sm:items-center sm:gap-6 sm:py-6"
                  >
                    <span className={cn("grid size-11 place-items-center rounded-surface sm:size-16", {
                      CLINIC: "bg-info-soft text-info",
                      SALON: "bg-[#f7e7df] text-[#90492f]",
                      BARBERSHOP: "bg-brand-soft text-brand",
                      SPA: "bg-warning-soft text-warning",
                    }[business.category])}>
                      {business.coverId ? <Image unoptimized width={64} height={64} alt="" className="size-full rounded-surface object-cover" src={"/api/v1/photos/" + business.coverId} /> : <Icon aria-hidden="true" className="size-5 sm:size-7" />}
                    </span>
                    <div className="min-w-0 break-words">
                      <h3 className="text-title font-semibold tracking-tight group-hover:text-brand sm:text-xl">
                        {business.name} <BadgeCheck aria-label="Verified business" role="img" className="inline size-4 text-brand" />
                      </h3>
                      <p className="mt-1 text-sm text-ink-soft">
                        {business.homeVisits && <strong className="text-brand">Home visits · </strong>}{categoryLabel(business.category)} · {business.area || business.address} · {business.serviceCount} {business.serviceCount === 1 ? "service" : "services"}
                      </p>
                      {business.description && (
                        <p className="mt-1 hidden max-w-2xl text-sm text-ink-faint sm:block">{business.description}</p>
                      )}
                    </div>
                    <div className="col-start-2 flex flex-wrap items-center justify-between gap-2 text-sm sm:col-start-3 sm:flex-col sm:items-end">
                      <span className="first-letter:uppercase">{business.fromPrice ?? "Ask for price"}</span>
                      <span className="inline-flex items-center gap-2 font-semibold text-brand group-hover:underline">
                        View services <ArrowRight aria-hidden="true" className="size-4" />
                      </span>
                    </div>
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
        <div className="mt-10 flex flex-wrap items-center justify-between gap-4 rounded-surface bg-brand-soft p-6">
          <div>
            <h2 className="text-title font-semibold">Run a business in Hawassa?</h2>
            <p className="mt-1 text-sm text-ink-soft">Set up your services, staff and booking hours.</p>
          </div>
          <Link href="/business" className={buttonClass()}>Register a business or offer home visits</Link>
        </div>
      </section>
    </form>
  );
}

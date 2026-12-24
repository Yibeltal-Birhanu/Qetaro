import Image from "next/image";
import { defaultHome } from "@/modules/identity/auth.service";
import { getSessionUser } from "@/lib/session";
import { favorites } from "@/modules/directory/favorites";
import { FavoriteButton } from "@/components/favorite-button";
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
  const user = await getSessionUser();
  const home = user ? await defaultHome(user.id, user.isPlatformAdmin) : "/appointments";
  const preview = home !== "/appointments";
  const saved = user && !preview ? await favorites(user.id) : [];
  const heart = (kind: string, id: string, name: string) => !preview && <FavoriteButton kind={kind} id={id} name={name} initial={saved.some(f => f.kind === kind && f.id === id)} />;
  const branch = profile.branches[0];
  const cover = profile.gallery.find(photo => photo.kind === "SHOP") ?? profile.gallery[0];
  const portrait = branch?.providers.find(person => person.photoId)?.photoId;
  const coverId = profile.homeVisits ? portrait ?? cover?.id : cover?.id ?? portrait;
  const gallery = profile.gallery.filter(photo => photo.id !== coverId);
  const bookedServiceId = branch?.services[0]?.id;

  const todayWeekday = new Date().getDay();

  return (
    <div className="shell pb-10 pt-6">
      <Link
        href={preview ? home : profile.homeVisits ? "/?home=1" : "/"}
        className="inline-flex items-center gap-1.5 rounded-control py-1 text-ui font-medium text-ink-soft hover:text-ink"
      >
        <ArrowLeft aria-hidden="true" className="size-3.5" />
        {preview ? "Back to workspace" : profile.homeVisits ? "All home visits" : "All businesses"}
      </Link>

      <header className="mt-4 border-b border-line pb-7">
        {coverId && (
          <a href={"/api/v1/photos/" + coverId} target="_blank" rel="noopener"
            className="relative mb-5 block h-[clamp(13rem,32vw,24rem)] w-full overflow-hidden rounded-surface bg-sunken">
            {coverId === portrait && <Image unoptimized fill alt="" src={"/api/v1/photos/" + coverId}
              className="scale-110 object-cover opacity-20 blur-xl" />}
            <Image unoptimized fill priority alt={coverId === portrait ? profile.name : cover?.caption || profile.name}
              src={"/api/v1/photos/" + coverId}
              className={coverId === portrait ? "object-contain" : "object-cover"} />
          </a>
        )}
        <div className="flex flex-wrap items-center gap-2">
          {heart("business", profile.id, profile.name)}
          {profile.homeVisits && <strong className="text-brand">Home visits · Travel included</strong>}
          <span className="inline-flex items-center gap-1.5 rounded-full border border-line bg-surface px-2.5 py-0.5 text-micro font-medium text-ink-soft">
            <CategoryIcon category={profile.category} className="size-3" />
            {categoryLabel(profile.category)}
          </span>
          <VerifiedBadge />
        </div>
        <h1 className="display mt-3 text-4xl text-ink sm:text-5xl">{profile.name}</h1>
        {profile.description ? (
          <p className="mt-3 max-w-2xl text-lead leading-relaxed text-ink-soft">
            {profile.description}
          </p>
        ) : null}
        <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-2 text-ui text-ink-soft">
          {branch ? (
            <span className="inline-flex items-center gap-1.5">
              <MapPin aria-hidden="true" className="size-3.5 text-ink-faint" />
              {branch.area ? `${branch.area}, ` : ""}
              {branch.address}
            </span>
          ) : null}
          {profile.phone && <a
            href={`tel:${profile.phone}`}
            className="inline-flex items-center gap-1.5 font-medium text-brand hover:text-brand-strong"
          >
            <Phone aria-hidden="true" className="size-3.5" />
            {formatEthiopianPhone(profile.phone)}
          </a>}
        </div>
      </header>

      {!!gallery.length && <section className="my-6">
        <h2 className="text-lg font-semibold">Work & space</h2>
        <div className="mt-3 flex gap-3 overflow-x-auto pb-3">{gallery.map(photo => {
          const src = "/api/v1/photos/" + photo.id;
          const person = profile.branches.flatMap(b => b.providers).find(p => p.id === photo.employeeId);
          return <a key={photo.id} href={src} target="_blank" rel="noopener" className="w-56 shrink-0">
            <Image unoptimized width={360} height={260} alt={photo.caption || photo.kind} src={src} className="aspect-[4/3] w-full rounded-surface object-cover" />
            <p className="mt-2 text-sm">{person?.displayName ?? (photo.kind === "SHOP" ? "Our space" : "Our work")} {photo.caption}</p>
          </a>;
        })}</div>
      </section>}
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
                <p className="text-xs text-ink-faint">{branch.name}</p>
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
                        <h3 className="text-sm font-semibold text-ink">
                          {service.name}
                        </h3>
                        {heart("service", service.id, service.name)}
                        {service.description ? (
                          <p className="mt-0.5 max-w-lg text-ui text-ink-soft">
                            {service.description}
                          </p>
                        ) : null}
                        <p className="tabular mt-1 flex items-center gap-3 text-xs text-ink-faint">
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
                        <span className="tabular text-sm font-medium text-ink">
                          {formatMoney(service.price, service.currency)}
                        </span>
                        {!preview && <Link
                          href={`/b/${profile.slug}/book?service=${service.id}`}
                          className={buttonClass({ variant: "secondary", size: "sm" })}
                        >
                          Book
                          <ChevronRight aria-hidden="true" className="size-3.5" />
                        </Link>}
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
                      className={provider.photoId ? "space-y-3 rounded-surface border border-line bg-surface p-3.5" : "flex items-start gap-3 rounded-surface border border-line bg-surface p-3.5"}
                    >
                      <span
                        aria-hidden="true"
                        className={provider.photoId ? "relative block aspect-[16/9] w-full overflow-hidden rounded-control" : "flex size-10 shrink-0 items-center justify-center rounded-full border border-line bg-brand-soft text-ui font-semibold text-brand-ink"}
                      >
                        {provider.photoId ? <Image unoptimized src={"/api/v1/photos/" + provider.photoId} fill alt="" className="object-cover object-[center_30%]" /> : initials(provider.displayName)}
                      </span>
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-ink">
                          {provider.displayName}
                        </p>
                        <p className="text-xs text-ink-soft">
                          {provider.specialty ?? provider.title ?? "Provider"}
                        </p>
                        {heart("provider", provider.id, provider.displayName)}
                        {!preview && branch.services.some(s => s.providerIds.includes(provider.id)) && <Link className="ml-2 text-sm font-semibold text-brand" href={"/b/" + profile.slug + "/book?provider=" + provider.id}>Book</Link>}
                        {provider.bio ? (
                          <p className="mt-1 text-xs text-ink-faint">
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

          <aside className="min-w-0 lg:col-span-4">
            <div className="sticky top-24 space-y-4">
              <Card className="p-5">
                {preview ? <p className="eyebrow">Listing preview</p> : (
                  <>
                    <p className="eyebrow">Book an appointment</p>
                    <p className="mt-2 text-ui leading-relaxed text-ink-soft">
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
                  </>
                )}
                <DefinitionList
                  className="mt-4"
                  items={[
                    { term: "Branch", detail: branch.name },
                    { term: "Timezone", detail: branch.timezone },
                    { term: "Payment", detail: profile.demoPayments ? "Test payment (no charge)" : "50% online, balance at the branch" },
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
                          "flex items-center justify-between py-1.5 text-ui",
                          weekday === todayWeekday ? "font-semibold text-ink" : "text-ink-soft",
                        )}
                      >
                        <span>
                          {WEEKDAY_NAMES[weekday]}
                          {weekday === todayWeekday ? (
                            <span className="ml-2 text-micro font-medium text-brand">Today</span>
                          ) : null}
                        </span>
                        <span className="tabular">
                          {closed
                            ? "Closed"
                            : `${minutesToLabel(hour.openMinute)} - ${minutesToLabel(hour.closeMinute)}`}
                        </span>
                      </li>
                    );
                  })}
                </ul>
              </Card>

              {!preview && (
                <Card className="p-5">
                  <p className="eyebrow">Need to change a booking?</p>
                  <p className="mt-2 text-ui leading-relaxed text-ink-soft">
                    Sign in to see your appointments, cancel, or move a booking before the
                    cancellation cutoff.
                  </p>
                  <Link
                    href="/appointments"
                    className="mt-3 inline-flex items-center gap-1 text-ui font-medium text-brand hover:text-brand-strong"
                  >
                    My appointments
                    <ChevronRight aria-hidden="true" className="size-3.5" />
                  </Link>
                </Card>
              )}
            </div>
          </aside>
        </div>
      )}
    </div>
  );
}

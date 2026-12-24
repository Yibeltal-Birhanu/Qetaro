import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { ArrowLeft, CalendarDays, MapPin } from "lucide-react";
import { AppError } from "@/lib/errors";
import { localDateKey } from "@/lib/datetime";
import { customerPageUser } from "@/lib/customer-page";
import { getBusinessProfile } from "@/modules/directory/directory.service";
import { BookingFlow } from "@/components/booking/booking-flow";
import { EmptyState } from "@/components/ui/empty-state";
import { buttonClass } from "@/components/ui/button";

export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "Book an appointment" };

export default async function BookPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ service?: string; provider?: string; branch?: string }>;
}) {
  const { slug } = await params;
  const { service: requestedService, provider, branch: requestedBranch } = await searchParams;
  const user = await customerPageUser();

  let profile;
  try {
    profile = await getBusinessProfile(slug);
  } catch (error) {
    if (error instanceof AppError && error.status === 404) notFound();
    throw error;
  }

  const branch = profile.branches.find(b => b.id === requestedBranch) ?? profile.branches[0];
  if (!branch) {
    return (
      <div className="shell py-12">
        <EmptyState
          icon={MapPin}
          title="This business is not taking bookings"
          description="There is no active branch right now. Please check back later."
          action={
            <Link href={`/b/${profile.slug}`} className={buttonClass({ variant: "secondary" })}>
              Back to profile
            </Link>
          }
        />
      </div>
    );
  }

  if (branch.services.length === 0) {
    return (
      <div className="shell py-12">
        <EmptyState
          icon={CalendarDays}
          title="No services to book yet"
          description="This branch has not published any services. Call them to arrange a visit."
          action={
            <Link href={`/b/${profile.slug}`} className={buttonClass({ variant: "secondary" })}>
              Back to profile
            </Link>
          }
        />
      </div>
    );
  }

  const initialService =
    branch.services.find((item) => item.id === requestedService) ?? branch.services.find(item => provider && item.providerIds.includes(provider)) ?? branch.services[0];
  if (!initialService) notFound();

  return (
    <div className="shell pb-10 pt-6">
      <Link
        href={`/b/${profile.slug}`}
        className="inline-flex items-center gap-1.5 rounded-control py-1 text-ui font-medium text-ink-soft hover:text-ink"
      >
        <ArrowLeft aria-hidden="true" className="size-3.5" />
        {profile.name}
      </Link>

      <div className="mt-3 flex flex-wrap items-baseline justify-between gap-2 border-b border-line pb-5">
        <div>
          <p className="eyebrow">Book an appointment</p>
          <h1 className="display mt-1 text-3xl text-ink sm:text-4xl">{profile.name}</h1>
        </div>
        <p className="flex items-center gap-1.5 text-ui text-ink-faint">
          <MapPin aria-hidden="true" className="size-3.5" />
          {branch.name}, {branch.area ?? branch.address}
        </p>
      </div>

      <div className="mt-7">
        <BookingFlow
          homeVisits={profile.homeVisits}
          preferredProvider={provider}
          demoPayments={profile.demoPayments}
          business={{ name: profile.name, slug: profile.slug, category: profile.category }}
          branch={{
            id: branch.id,
            name: branch.name,
            address: branch.address,
            area: branch.area,
            timezone: branch.timezone,
          }}
          services={branch.services.map((service) => ({
            id: service.id,
            name: service.name,
            description: service.description,
            durationMinutes: service.durationMinutes,
            price: service.price,
            currency: service.currency,
            providerIds: service.providerIds,
          }))}
          providers={branch.providers.map((provider) => ({
            id: provider.id,
            photoId: provider.photoId,
            displayName: provider.displayName,
            title: provider.title,
            specialty: provider.specialty,
          }))}
          initialServiceId={initialService.id}
          initialDateKey={localDateKey(new Date(), branch.timezone)}
          user={user ? { fullName: user.fullName, phone: user.phone } : null}
        />
      </div>
    </div>
  );
}

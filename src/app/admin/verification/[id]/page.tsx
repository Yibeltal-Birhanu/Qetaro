import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { z } from "zod";
import { db } from "@/lib/db";
import { getSessionUser } from "@/lib/session";
import { requireUser } from "@/lib/auth";
import { categoryLabel } from "@/lib/brand";
import { formatLocalDate } from "@/lib/datetime";
import { viewIdentity } from "@/modules/onboarding/identity";
import { Review } from "./review";

const date = (value: Date) => formatLocalDate(value, "Africa/Addis_Ababa", "d MMM yyyy, HH:mm");

export default async function ApplicationPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await getSessionUser();
  if (!user) redirect("/admin/login");
  if (!user.isPlatformAdmin) redirect("/");
  const { id } = await params;
  if (!z.string().uuid().safeParse(id).success) notFound();
  const business = await db.business.findUnique({
    where: { id },
    select: {
      id: true, name: true, homeVisits: true, description: true, category: true,
      verificationStatus: true, verificationNote: true, verifiedAt: true, createdAt: true,
      identity: { select: { revision: true } },
      branches: { where: { isActive: true }, select: { id: true, area: true, address: true } },
    },
  });
  if (!business) notFound();
  async function openIdentity() {
    "use server";
    const actor = await requireUser();
    return viewIdentity(id, actor.id);
  }

  return (
    <div className="break-words">
      <Link href="/admin/verification" className="text-sm font-medium text-brand">← All applications</Link>
      <div className="my-6 flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="eyebrow">{business.homeVisits && "Independent · Home visits · "}{categoryLabel(business.category)} · Applied {date(business.createdAt)}</p>
          <h1 className="display mt-2 text-3xl">{business.name}</h1>
        </div>
      </div>
      <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <div className="min-w-0 divide-y divide-line rounded-surface border border-line bg-surface text-sm">
          <section className="space-y-2 p-5">
            <h2 className="text-title font-semibold">Business profile</h2>
            <p>{business.description || "No description provided"}</p>
            {business.verifiedAt && <p>Verified {date(business.verifiedAt)}</p>}
            {business.verificationNote && <p className="text-warning">Review note · {business.verificationNote}</p>}
          </section>
          {business.branches.map(branch => (
            <section className="p-5" key={branch.id}>
              <h2 className="font-semibold">{business.homeVisits ? "Service area" : "Public location"}</h2>
              <p>{[branch.area, !business.homeVisits && branch.address].filter(Boolean).join(" · ")}</p>
            </section>
          ))}
        </div>
        <Review key={`${business.identity?.revision ?? id}-${business.verificationStatus}`} businessId={id} status={business.verificationStatus}
          submitted={Boolean(business.identity)} canReinstate={Boolean(business.verifiedAt && business.verificationStatus === "SUSPENDED")}
          load={openIdentity} />
      </div>
    </div>
  );
}

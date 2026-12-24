import Link from "next/link";
import { redirect } from "next/navigation";
import type { Metadata } from "next";
import { ArrowRight, Building2, Clock, ShieldCheck, Ban, CircleX } from "lucide-react";
import { getSessionUser } from "@/lib/session";
import { applicationCounts, listApplications } from "@/modules/admin/admin.service";
import { db } from "@/lib/db";
import { startOfLocalDay, endOfLocalDay, localDateKey } from "@/lib/datetime";
import { categoryLabel } from "@/lib/brand";
import { formatLocalDate } from "@/lib/datetime";
import { PageHeader } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { VerificationPill } from "@/components/ui/status";
import { buttonClass } from "@/components/ui/button";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Admin Overview" };

export default async function AdminPage() {
  const user = await getSessionUser();
  if (!user) redirect("/admin/login");
  if (!user.isPlatformAdmin) redirect("/");

  const date = localDateKey(new Date());
  const [applications, counts, accounts, homes, scheduled, reviews, recent] = await Promise.all([
    listApplications("PENDING_REVIEW", 1, 5),
    applicationCounts(),
    db.user.count({ where: { status: "ACTIVE" } }),
    db.business.count({ where: { homeVisits: true, verificationStatus: "APPROVED" } }),
    db.appointment.count({
      where: {
        startsAt: { gte: startOfLocalDay(date), lt: endOfLocalDay(date) },
        status: { notIn: ["CANCELLED", "RESCHEDULED"] },
      },
    }),
    db.appointmentDeposit.count({ where: { status: "PAID", review: true } }),
    db.business.findMany({
      where: { verificationStatus: { notIn: ["PENDING_REVIEW", "DRAFT"] } },
      orderBy: { updatedAt: "desc" },
      take: 6,
      select: {
        id: true,
        name: true,
        phone: true,
        category: true,
        verificationStatus: true,
        verificationNote: true,
      },
    }),
  ]);
  const pending = applications.filter((item) => item.verificationStatus === "PENDING_REVIEW");
  const reviewed = recent;

  const metrics = [
    {
      label: "Awaiting review",
      value: counts.PENDING_REVIEW,
      icon: Clock,
      color: "bg-warning-soft text-warning",
    },
    { label: "Approved", value: counts.APPROVED, icon: Building2, color: "bg-brand-soft text-brand" },
    { label: "Rejected", value: counts.REJECTED, icon: CircleX, color: "bg-danger-soft text-danger" },
    { label: "Suspended", value: counts.SUSPENDED, icon: Ban, color: "bg-sunken text-ink-soft" },
  ];

  return (
    <div>
      <PageHeader
        eyebrow="Administration"
        title="Platform overview"
        action={
          <Link href="/admin/verification" className={buttonClass()}>
            Manage applications <ArrowRight aria-hidden="true" className="size-4" />
          </Link>
        }
      />
      <section className="mt-6 rounded-surface bg-[#082f2d] p-6 text-white sm:p-8">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-sm font-medium text-[#a4ebd3]">
            Hawassa · {formatLocalDate(new Date(), "Africa/Addis_Ababa", "EEEE, d MMMM")}
          </p>
          <Link className="text-sm font-semibold hover:underline" href="/admin/manage/activity">
            View audit log →
          </Link>
        </div>
        <div className="mt-6 grid grid-cols-2 gap-6 xl:grid-cols-4">
          {(
            [
              ["Today's appointments", scheduled, "/admin/manage/bookings?filter=TODAY"],
              ["Active accounts", accounts, "/admin/manage/accounts"],
              ["Home visit providers", homes, "/admin/manage/listings?filter=HOME"],
              ["Refunds to review", reviews, "/admin/billing"],
            ] as const
          ).map(([label, value, href]) => (
            <Link key={href} href={href} prefetch={false} className="group">
              <span className="block text-3xl font-semibold tabular sm:text-4xl">{value}</span>
              <span className="mt-2 block text-sm text-[#ceffdf] group-hover:underline">{label} ↗</span>
            </Link>
          ))}
        </div>
      </section>
      <div className="mt-4 flex flex-wrap gap-2">
        <Link
          prefetch={false}
          className={buttonClass({ variant: "secondary" })}
          href="/admin/manage/accounts"
        >
          Manage accounts
        </Link>
        <Link
          prefetch={false}
          className={buttonClass({ variant: "secondary" })}
          href="/admin/manage/listings"
        >
          Listings & providers
        </Link>
        <Link
          prefetch={false}
          className={buttonClass({ variant: "secondary" })}
          href="/admin/manage/services"
        >
          Service catalogue
        </Link>
      </div>
      <dl className="my-6 grid grid-cols-2 gap-3 xl:grid-cols-4">
        {metrics.map(({ label, value, icon: Icon, color }) => (
          <div key={label} className="rounded-surface border border-line bg-surface p-4 shadow-1">
            <dt className="flex flex-wrap items-center gap-2 text-ui font-medium text-ink-soft">
              <span className={`rounded-control p-2 ${color}`}>
                <Icon aria-hidden="true" className="size-4" />
              </span>
              {label}
            </dt>
            <dd className="tabular mt-3 text-3xl font-semibold">{value ?? 0}</dd>
          </div>
        ))}
      </dl>

      <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <section className="rounded-surface border border-line bg-surface">
          <h2 className="border-b border-line px-5 py-4 text-title font-semibold">Awaiting review</h2>
          {pending.length === 0 ? (
            <EmptyState
              className="border-0 py-16"
              icon={ShieldCheck}
              title="All applications reviewed"
              description="New applications will appear here when businesses register."
            />
          ) : (
            <ul className="divide-y divide-line">
              {pending.slice(0, 5).map((item) => (
                <li key={item.id} className="space-y-3 p-5">
                  <div className="flex flex-wrap justify-between gap-2">
                    <h3 className="break-words font-semibold">{item.name}</h3>
                    <span className="text-xs text-ink-faint">
                      Applied {formatLocalDate(item.createdAt, "Africa/Addis_Ababa", "d MMM yyyy")}
                    </span>
                  </div>
                  <p className="break-words text-ui text-ink-soft">
                    {categoryLabel(item.category)} · {item.phone}
                    {item.email && ` · ${item.email}`}
                  </p>
                  <Link
                    prefetch={false}
                    href={`/admin/verification/${item.id}`}
                    className={buttonClass({ variant: "secondary" })}
                  >
                    Review details
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>
        <section className="rounded-surface border border-line bg-surface">
          <h2 className="border-b border-line px-5 py-4 text-title font-semibold">Reviewed businesses</h2>
          {!reviewed.length && <p className="p-5 text-sm text-ink-soft">No decisions yet.</p>}
          <ul className="divide-y divide-line">
            {reviewed.map((item) => (
              <li key={item.id} className="flex flex-wrap items-center justify-between gap-3 px-5 py-4">
                <div className="min-w-0 break-words">
                  <h3 className="text-sm font-semibold">
                    <Link
                      prefetch={false}
                      href={`/admin/verification/${item.id}`}
                      className="hover:text-brand hover:underline"
                    >
                      {item.name}
                    </Link>
                  </h3>
                  <p className="mt-1 text-xs text-ink-soft">
                    {categoryLabel(item.category)} · {item.phone}
                  </p>
                  {item.verificationNote && <p className="mt-1 text-ui">{item.verificationNote}</p>}
                </div>
                <VerificationPill status={item.verificationStatus} />
              </li>
            ))}
          </ul>
        </section>
      </div>
    </div>
  );
}

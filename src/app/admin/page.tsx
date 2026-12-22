import Link from "next/link";
import { redirect } from "next/navigation";
import type { Metadata } from "next";
import { ArrowRight, Building2, Clock, ShieldCheck, Ban, CircleX } from "lucide-react";
import { getSessionUser } from "@/lib/session";
import { applicationCounts, listApplications } from "@/modules/admin/admin.service";
import { categoryLabel } from "@/lib/brand";
import { formatLocalDate } from "@/lib/datetime";
import { PageHeader } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { VerificationPill } from "@/components/ui/status";
import { buttonClass } from "@/components/ui/button";
import { ApplicationActions } from "@/components/admin/application-actions";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Admin Overview" };

export default async function AdminPage() {
  const user = await getSessionUser();
  if (!user) redirect("/login?next=%2Fadmin");
  if (!user.isPlatformAdmin) redirect("/");

  const [applications, counts] = await Promise.all([listApplications(), applicationCounts()]);
  const pending = applications.filter((item) => item.verificationStatus === "PENDING_REVIEW");
  const reviewed = applications
    .filter((item) => item.verificationStatus !== "PENDING_REVIEW")
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .slice(0, 6);

  const metrics = [
    { label: "Awaiting review", value: counts.PENDING_REVIEW, icon: Clock, color: "bg-warning-soft text-warning" },
    { label: "Approved", value: counts.APPROVED, icon: Building2, color: "bg-brand-soft text-brand" },
    { label: "Rejected", value: counts.REJECTED, icon: CircleX, color: "bg-danger-soft text-danger" },
    { label: "Suspended", value: counts.SUSPENDED, icon: Ban, color: "bg-sunken text-ink-soft" },
  ];

  return (
    <div>
      <PageHeader
        eyebrow="Administration"
        title="Business overview"
        action={
          <Link href="/admin/verification" className={buttonClass()}>
            Manage applications <ArrowRight aria-hidden="true" className="size-4" />
          </Link>
        }
      />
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
                    {categoryLabel(item.category)} · {item.phone}{item.email && ` · ${item.email}`}
                  </p>
                  <ApplicationActions businessId={item.id} status={item.verificationStatus} />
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
                    {item.listed ? (
                      <Link href={`/b/${item.slug}`} className="hover:text-brand hover:underline">
                        {item.name}
                      </Link>
                    ) : item.name}
                  </h3>
                  <p className="mt-1 text-xs text-ink-soft">{categoryLabel(item.category)} · {item.phone}</p>
                  {item.verificationNote && <p className="mt-1 text-ui">{item.verificationNote}</p>}
                </div>
                {item.verificationStatus === "APPROVED" && !item.listed ? (
                  <span className="text-sm font-medium text-warning">Payment required</span>
                ) : <VerificationPill status={item.verificationStatus} />}
              </li>
            ))}
          </ul>
        </section>
      </div>
    </div>
  );
}

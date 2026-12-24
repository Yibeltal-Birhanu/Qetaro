import { demoPayments } from "@/modules/billing/mode";
import Link from "next/link";
import { redirect } from "next/navigation";
import type { Metadata } from "next";
import { Building2, ShieldCheck } from "lucide-react";
import { getSessionUser } from "@/lib/session";
import { applicationCounts, listApplications } from "@/modules/admin/admin.service";
import { categoryLabel } from "@/lib/brand";
import { formatLocalDate } from "@/lib/datetime";
import { PageHeader, Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { StatusPill } from "@/components/ui/status";
import { buttonClass } from "@/components/ui/button";

export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "Business Verification" };

const STATUS_TONE: Record<string, "neutral" | "info" | "success" | "warning" | "danger"> = {
  PENDING_REVIEW: "warning",
  APPROVED: "success",
  REJECTED: "danger",
  SUSPENDED: "neutral",
};

const STATUS_LABEL: Record<string, string> = {
  PENDING_REVIEW: "Pending review",
  APPROVED: "Approved",
  REJECTED: "Rejected",
  SUSPENDED: "Suspended",
};

export default async function VerificationPage({ searchParams }: { searchParams: Promise<{ page?: string }> }) {
  const user = await getSessionUser();
  if (!user) redirect("/admin/login");
  if (!user.isPlatformAdmin) redirect("/");

  const requested = Number((await searchParams).page);
  const page = Number.isInteger(requested) && requested > 0 && requested <= 100000 ? requested : 1;
  const [applications, counts] = await Promise.all([listApplications(undefined, page, 25), applicationCounts()]);
  const total = Object.values(counts).reduce((sum, count) => sum + count, 0);
  const pending = applications.filter((item) => item.verificationStatus === "PENDING_REVIEW");
  const reviewed = applications.filter((item) => item.verificationStatus !== "PENDING_REVIEW");

  return (
    <div >
      <PageHeader
        eyebrow="Platform administration"
        title="Business verification"
        description="Approve, reject or suspend applications. Only approved businesses appear in the directory."
        action={
          <span className="inline-flex items-center gap-1.5 rounded-full border border-line bg-surface px-2.5 py-1 text-xs font-medium text-ink-soft">
            <ShieldCheck aria-hidden="true" className="size-3.5 text-info" />
            {counts.PENDING_REVIEW ?? 0} awaiting review
          </span>
        }
      />

      <section className="mt-8" aria-labelledby="pending-heading">
        <div className="flex items-baseline justify-between border-b border-line pb-3">
          <h2 id="pending-heading" className="text-lg font-semibold text-ink">
            Pending
          </h2>
          <span className="tabular text-xs text-ink-faint">{pending.length}</span>
        </div>

        {pending.length === 0 ? (
          <EmptyState
            className="mt-4"
            icon={ShieldCheck}
            title="No pending applications on this page"
            description={demoPayments() ? "New applications appear here. Approval publishes a business immediately during testing." : "New applications appear here. New businesses also need a paid plan to go live."}
          />
        ) : (
          <ul className="mt-4 space-y-3">
            {pending.map((application) => (
              <li key={application.id}>
                <Card className="p-5">
                  <div className="flex flex-wrap items-start justify-between gap-4">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="text-base font-semibold text-ink">
                          {application.name}
                        </h3>
                        <StatusPill tone="warning">
                          {STATUS_LABEL[application.verificationStatus] ?? application.verificationStatus}
                        </StatusPill>
                      </div>
                      <p className="mt-1 text-xs text-ink-faint">
                        {categoryLabel(application.category)} · {application.phone}
                        {application.email ? ` · ${application.email}` : ""}
                      </p>
                      <p className="mt-1 text-sm text-ink-soft">{application.address}</p>
                      {application.description ? (
                        <p className="mt-2 max-w-2xl text-ui leading-relaxed text-ink-soft">
                          {application.description}
                        </p>
                      ) : null}
                      <p className="tabular mt-2 text-xs text-ink-faint">
                        {application.branchCount}{" "}
                        {application.branchCount === 1 ? "branch" : "branches"} ·{" "}
                        {application.serviceCount} services · {application.providerCount} providers · applied{" "}
                        {formatLocalDate(application.createdAt, "Africa/Addis_Ababa", "d MMM yyyy")}
                      </p>
                    </div>
                    <Link prefetch={false} href={`/admin/verification/${application.id}`} className={buttonClass({ variant: "secondary" })}>Review details</Link>
                  </div>
                </Card>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="mt-10" aria-labelledby="reviewed-heading">
        <div className="flex items-baseline justify-between border-b border-line pb-3">
          <h2 id="reviewed-heading" className="text-lg font-semibold text-ink">
            Reviewed
          </h2>
          <span className="tabular text-xs text-ink-faint">{reviewed.length}</span>
        </div>

        {reviewed.length === 0 ? (
          <p className="mt-4 flex items-center gap-2 text-ui text-ink-faint">
            <Building2 aria-hidden="true" className="size-4" />
            No reviewed businesses on this page.
          </p>
        ) : (
          <ul className="mt-2 divide-y divide-line">
            {reviewed.map((application) => (
              <li key={application.id} className="flex flex-wrap items-center justify-between gap-3 py-4">
                <div className="min-w-0">
                  {application.listed ? <Link
                    href={`/b/${application.slug}`}
                    className="text-sm font-semibold text-ink hover:text-brand"
                  >
                    {application.name}
                  </Link> : <span className="text-sm font-semibold">{application.name}</span>}
                  {application.verificationStatus === "APPROVED" && !application.listed && (
                    <p className="text-sm text-warning">Payment required</p>
                  )}
                  <p className="text-xs text-ink-faint">
                    {categoryLabel(application.category)} · {application.phone}
                    {application.verificationNote ? ` · ${application.verificationNote}` : ""}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-3">
                  <StatusPill tone={STATUS_TONE[application.verificationStatus] ?? "neutral"}>
                    {STATUS_LABEL[application.verificationStatus] ?? application.verificationStatus}
                  </StatusPill>
                  <Link prefetch={false} href={`/admin/verification/${application.id}`} className={buttonClass({ variant: "secondary" })}>Review details</Link>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      <nav className="mt-6 flex items-center gap-4 text-sm" aria-label="Application pages">
        {page > 1 && <Link className="text-brand" href={`?page=${page - 1}`}>Previous</Link>}
        <span>Page {page} · {total} businesses</span>
        {page * 25 < total && <Link className="text-brand" href={`?page=${page + 1}`}>Next</Link>}
      </nav>
      <p className="mt-8 text-xs text-ink-faint">
        <Link href="/admin" className={buttonClass({ variant: "ghost", size: "sm" })}>
          Back to overview
        </Link>
      </p>
    </div>
  );
}

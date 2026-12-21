import Link from "next/link";
import { redirect } from "next/navigation";
import type { Metadata } from "next";
import { ArrowRight, Building2, Clock, ShieldCheck, Users } from "lucide-react";
import { getSessionUser } from "@/lib/session";
import { listApplications } from "@/modules/admin/admin.service";
import { categoryLabel } from "@/lib/brand";
import { formatLocalDate } from "@/lib/datetime";
import { PageHeader } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { StatusPill } from "@/components/ui/status";
import { buttonClass } from "@/components/ui/button";
import { ApplicationActions } from "@/components/admin/application-actions";
import { cn } from "@/lib/ui";

export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "Admin Overview" };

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

export default async function AdminPage() {
  const user = await getSessionUser();
  if (!user) redirect("/login?next=%2Fadmin");
  if (!user.isPlatformAdmin) redirect("/");

  const applications = await listApplications();
  const pending = applications.filter((item) => item.verificationStatus === "PENDING_REVIEW");
  const approved = applications.filter((item) => item.verificationStatus === "APPROVED");
  const rejected = applications.filter((item) => item.verificationStatus === "REJECTED");
  const suspended = applications.filter((item) => item.verificationStatus === "SUSPENDED");

  return (
    <div className="shell pb-10 pt-8">
      <PageHeader
        eyebrow="Platform administration"
        title="Overview"
        description="Manage business applications, verify new businesses, and monitor platform activity."
      />

      <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          label="Pending review"
          value={pending.length}
          tone="warning"
          icon={<Clock className="size-5" />}
          href="/admin/verification"
        />
        <StatCard
          label="Approved businesses"
          value={approved.length}
          tone="success"
          icon={<Building2 className="size-5" />}
          href="/admin/businesses"
        />
        <StatCard
          label="Rejected"
          value={rejected.length}
          tone="danger"
          icon={<ShieldCheck className="size-5" />}
          href="/admin/businesses?status=REJECTED"
        />
        <StatCard
          label="Suspended"
          value={suspended.length}
          tone="neutral"
          icon={<Users className="size-5" />}
          href="/admin/businesses?status=SUSPENDED"
        />
      </div>

      <section className="mt-10" aria-labelledby="pending-heading">
        <div className="flex items-baseline justify-between border-b border-line pb-3">
          <h2 id="pending-heading" className="text-lg font-semibold text-ink">
            Awaiting review
          </h2>
          <Link
            href="/admin/verification"
            className="inline-flex items-center gap-1 text-[12.5px] font-medium text-info hover:text-info-strong"
          >
            Manage all <ArrowRight aria-hidden="true" className="size-3.5" />
          </Link>
        </div>

        {pending.length === 0 ? (
          <EmptyState
            className="mt-4"
            icon={ShieldCheck}
            title="Nothing waiting for review"
            description="New business applications will appear here."
          />
        ) : (
          <ul className="mt-4 space-y-3">
            {pending.slice(0, 5).map((application) => (
              <li key={application.id} className="Card p-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="min-w-0 flex items-center gap-3">
                    <h3 className="text-[14px] font-semibold text-ink">
                      {application.name}
                    </h3>
                    <StatusPill tone="warning">
                      {STATUS_LABEL[application.verificationStatus]}
                    </StatusPill>
                  </div>
                  <div className="flex items-center gap-2">
                    <ApplicationActions
                      businessId={application.id}
                      status={application.verificationStatus}
                    />
                  </div>
                </div>
                <p className="mt-1 text-[12px] text-ink-faint">
                  {categoryLabel(application.category)} · {application.phone}
                  {application.email ? ` · ${application.email}` : ""} · applied{" "}
                  {formatLocalDate(application.createdAt, "Africa/Addis_Ababa", "d MMM yyyy")}
                </p>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="mt-10" aria-labelledby="recent-heading">
        <div className="flex items-baseline justify-between border-b border-line pb-3">
          <h2 id="recent-heading" className="text-lg font-semibold text-ink">
            Recently reviewed
          </h2>
          <Link
            href="/admin/businesses"
            className="inline-flex items-center gap-1 text-[12.5px] font-medium text-info hover:text-info-strong"
          >
            View all <ArrowRight aria-hidden="true" className="size-3.5" />
          </Link>
        </div>

        {approved.length === 0 && rejected.length === 0 && suspended.length === 0 ? (
          <p className="mt-4 flex items-center gap-2 text-[13px] text-ink-faint">
            <Building2 aria-hidden="true" className="size-4" />
            No businesses have been reviewed yet.
          </p>
        ) : (
          <ul className="mt-2 divide-y divide-line">
            {[...approved, ...rejected, ...suspended]
              .sort(
                (a, b) =>
                  new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
              )
              .slice(0, 5)
              .map((application) => (
                <li key={application.id} className="flex flex-wrap items-center justify-between gap-3 py-4">
                  <div className="min-w-0">
                    <Link
                      href={`/b/${application.slug}`}
                      className="text-[14px] font-semibold text-ink hover:text-brand"
                    >
                      {application.name}
                    </Link>
                    <p className="text-[12px] text-ink-faint">
                      {categoryLabel(application.category)} · {application.phone}
                      {application.verificationNote ? ` · ${application.verificationNote}` : ""}
                    </p>
                  </div>
                  <div className="flex items-center gap-3">
                    <StatusPill
                      tone={STATUS_TONE[application.verificationStatus] ?? "neutral"}
                    >
                      {STATUS_LABEL[application.verificationStatus]}
                    </StatusPill>
                  </div>
                </li>
              ))}
          </ul>
        )}
      </section>

      <p className="mt-10 text-[12px] text-ink-faint">
        <Link href="/" className={buttonClass({ variant: "ghost", size: "sm" })}>
          Back to the directory
        </Link>
      </p>
    </div>
  );
}

function StatCard({
  label,
  value,
  tone,
  icon,
  href,
}: {
  label: string;
  value: number;
  tone: "success" | "warning" | "danger" | "neutral" | "info";
  icon: React.ReactNode;
  href: string;
}) {
  const toneClass = {
    success: "text-success bg-success/10",
    warning: "text-warning bg-warning/10",
    danger: "text-danger bg-danger/10",
    neutral: "text-ink-soft bg-sunken",
    info: "text-info bg-info/10",
  }[tone];

  return (
    <Link
      href={href}
      className={cn(
        "rounded-[10px] border border-line bg-surface p-5 hover:border-brand/50 transition-colors group",
        toneClass,
      )}
    >
      <div className="flex items-center justify-between">
        <div>
          <p className="text-[12px] text-ink-faint">{label}</p>
          <p className="mt-1 tabular text-2xl font-semibold text-ink">{value}</p>
        </div>
        <div className="flex size-8 shrink-0 items-center justify-center rounded-[6px] border border-line/50 bg-surface/50 text-ink-faint group-hover:text-brand">
          {icon}
        </div>
      </div>
    </Link>
  );
}

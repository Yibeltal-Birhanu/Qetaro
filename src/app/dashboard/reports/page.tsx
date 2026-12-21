import Link from "next/link";
import { redirect } from "next/navigation";
import type { Metadata } from "next";
import { resolveBusinessForRequest } from "@/modules/identity/access";
import { getActor } from "@/lib/auth";
import { getBusinessReport } from "@/modules/appointments/report.service";
import { formatLocalDate } from "@/lib/datetime";
import { PageHeader } from "@/components/ui/card";
import { buttonClass } from "@/components/ui/button";
import { BusinessReportsChart } from "./business-reports-chart";

export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "Business Reports" };

export default async function BusinessReportsPage({
  searchParams,
}: {
  searchParams: Promise<{ date?: string }>;
}) {
  const actor = await getActor();
  if (!actor) redirect("/login?next=%2Fdashboard%2Freports");

  const { date } = await searchParams;
  const today = new Date().toISOString().slice(0, 10);
  const dateKey = date && /^\d{4}-\d{2}-\d{2}$/.test(date) ? date : today;

  const businessAccess = await resolveBusinessForRequest(actor.userId);
  const report = await getBusinessReport(businessAccess.businessId, dateKey);

  return (
    <div className="shell pb-10 pt-8">
      <PageHeader
        eyebrow="Business dashboard"
        title="Reports"
        description={`Appointment and revenue summary for ${formatLocalDate(dateKey, "Africa/Addis_Ababa", "EEEE d MMMM yyyy")}.`}
        action={
          <Link
            href={`/dashboard/reports?date=${dateKey}`}
            className={buttonClass({ variant: "secondary", size: "sm" })}
          >
            Refresh
          </Link>
        }
      />

      <BusinessReportsChart report={report} dateKey={dateKey} />

      <p className="mt-8 text-[12px] text-ink-faint">
        Wait times and revenue figures are estimates. All amounts are in ETB.
        <Link
          href="/dashboard"
          className="ml-2 font-medium text-brand hover:text-brand-strong"
        >
          Back to dashboard
        </Link>
      </p>
    </div>
  );
}

import Link from "next/link";
import { redirect } from "next/navigation";
import type { Metadata } from "next";
import { getSessionUser } from "@/lib/session";
import { PageHeader } from "@/components/ui/card";
import { buttonClass } from "@/components/ui/button";
import { AdminReportsChart } from "./admin-reports-chart";
import { getPlatformOverview, getAppointmentTrends } from "@/modules/admin/admin.service";

export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "Platform Reports" };

export default async function AdminReportsPage({
  searchParams,
}: {
  searchParams: Promise<{ days?: string }>;
}) {
  const user = await getSessionUser();
  if (!user) redirect("/login?next=%2Fadmin%2Freports");
  if (!user.isPlatformAdmin) redirect("/");

  const { days } = await searchParams;
  const daysNum = days && /^\d+$/.test(days) ? Math.min(Math.max(Number(days), 1), 90) : 30;

  const [overview, trends] = await Promise.all([
    getPlatformOverview(),
    getAppointmentTrends(daysNum),
  ]);

  return (
    <div className="shell pb-10 pt-8">
      <PageHeader
        eyebrow="Platform administration"
        title="Platform reports"
        description="Overview of business verification, appointments, and queue activity across the platform."
        action={
          <div className="flex items-center gap-2">
            <Link
              href="/admin/reports?days=7"
              className={buttonClass({ variant: "secondary", size: "sm" })}
            >
              7 days
            </Link>
            <Link
              href="/admin/reports?days=30"
              className={buttonClass({ variant: "secondary", size: "sm" })}
            >
              30 days
            </Link>
          </div>
        }
      />

      <AdminReportsChart overview={overview} trends={trends} daysNum={daysNum} />

      <p className="mt-8 text-[12px] text-ink-faint">
        <Link href="/admin" className={buttonClass({ variant: "ghost", size: "sm" })}>
          Back to overview
        </Link>
      </p>
    </div>
  );
}

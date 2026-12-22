import Link from "next/link";
import { redirect } from "next/navigation";
import { ExternalLink, Store } from "lucide-react";
import { getSessionUser } from "@/lib/session";
import { listBusinessAccess } from "@/modules/identity/access";
import { categoryLabel } from "@/lib/brand";
import { DashboardNav } from "@/components/dashboard/nav";
import { Workspace } from "@/components/workspace";
import { EmptyState } from "@/components/ui/empty-state";
import { VerificationPill } from "@/components/ui/status";
import { buttonClass } from "@/components/ui/button";

export const dynamic = "force-dynamic";

const ROLE_LABEL: Record<string, string> = {
  OWNER: "Owner",
  MANAGER: "Manager",
  RECEPTIONIST: "Receptionist",
  PROVIDER: "Provider",
};

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const user = await getSessionUser();
  if (!user) redirect("/login?next=%2Fdashboard");

  const businesses = await listBusinessAccess(user.id);
  const business = businesses[0];

  if (!business) {
    return (
      <div className="shell py-12">
        <EmptyState
          icon={Store}
          title="No business linked to this account"
          description="This account is not linked to a business yet. Ask a Qetaro administrator to link one."
          action={
            <Link href="/" className={buttonClass({ variant: "secondary" })}>
              Browse businesses
            </Link>
          }
        />
      </div>
    );
  }

  return (
    <Workspace
      home="/dashboard"
      navigation={<DashboardNav />}
      identity={
        <>
          <div className="min-w-0">
            <p className="break-words text-sm font-semibold">{business.businessName}</p>
            <p className="mt-1 text-xs text-ink-soft">
              {categoryLabel(business.category)} · {ROLE_LABEL[business.role] ?? business.role}
            </p>
          </div>
          <div className="lg:mt-3">
            <VerificationPill status={business.verificationStatus} />
          </div>
          {business.verificationStatus === "APPROVED" && (
            <Link
              href={`/b/${business.businessSlug}`}
              className="inline-flex items-center gap-1.5 py-1 text-xs font-medium text-brand hover:underline lg:mt-2"
            >
              View public page <ExternalLink aria-hidden="true" className="size-3" />
            </Link>
          )}
        </>
      }
    >
      {children}
    </Workspace>
  );
}

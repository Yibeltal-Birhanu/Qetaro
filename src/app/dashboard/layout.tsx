import Link from "next/link";
import { redirect } from "next/navigation";
import { ExternalLink, Store } from "lucide-react";
import { getSessionUser } from "@/lib/session";
import { canManageBusiness, listMemberships } from "@/modules/identity/access";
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

  if (user.isPlatformAdmin) redirect("/admin");
  const businesses = await listMemberships(user.id);
  const business = businesses[0];

  if (business && !business.enabled) redirect("/business");
  if (!business) {
    return (
      <div className="shell py-12">
        <EmptyState
          icon={Store}
          title="No business linked to this account"
          description="This account is not linked to a business yet. Register your business to get started."
          action={
            <Link href="/business" className={buttonClass({ variant: "secondary" })}>
              Register a business
            </Link>
          }
        />
      </div>
    );
  }

  return (
    <Workspace
      home="/dashboard"
      navigation={<DashboardNav personal={business.role === "PROVIDER"} manage={canManageBusiness(business.role)} homeVisits={business.homeVisits} category={business.category} billing={!business.legacyAccess && business.role === "OWNER"} />}
      identity={
        <>
          <div className="min-w-0">
            <p className="break-words text-sm font-semibold">{business.businessName}</p>
            <p className="mt-1 text-xs text-ink-soft">
              {business.homeVisits ? "Home visits" : categoryLabel(business.category)} · {ROLE_LABEL[business.role] ?? business.role}
            </p>
          </div>
          <div className="lg:mt-3">
            <VerificationPill status={business.verificationStatus} />
          </div>
          {business.role === "OWNER" && business.verificationStatus !== "APPROVED" && (
            <Link className="block py-2 text-sm font-medium text-brand" href="/business">Verify business</Link>
          )}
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

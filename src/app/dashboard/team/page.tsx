import { redirect } from "next/navigation";
import { businessTypes } from "@/lib/business-types";
import type { Metadata } from "next";
import { Store } from "lucide-react";
import { getSessionUser } from "@/lib/session";
import { canManageBusiness, listBusinessAccess } from "@/modules/identity/access";
import { listBusinessProviders } from "@/modules/scheduling/scheduling.service";
import { getServiceCatalogue } from "@/modules/catalog/catalog.service";
import { PageHeader } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { TeamManager } from "@/components/dashboard/team-manager";

export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "Team" };

export default async function TeamPage() {
  const user = await getSessionUser();
  const businesses = user ? await listBusinessAccess(user.id) : [];
  const business = businesses[0];
  if (!business) return null;
  if (!canManageBusiness(business.role)) redirect("/dashboard");
  const type = businessTypes[business.category];

  const [providers, catalogue] = await Promise.all([
    listBusinessProviders(business.businessId),
    getServiceCatalogue(business.businessId),
  ]);

  const branch = catalogue.branches[0];

  if (!branch) {
    return (
      <div>
        <PageHeader eyebrow="Team" title={type.team} />
        <EmptyState
          className="mt-6"
          icon={Store}
          title="No active branch"
          description="A branch is needed before providers can be added."
        />
      </div>
    );
  }

  return (
    <div>
      <PageHeader
        eyebrow="Team"
        title={business.homeVisits ? "Work schedule" : type.team}
        description={business.homeVisits ? "Edit your public profile, services and weekly hours." : type.guidance}
      />
      <div className="mt-6">
        <TeamManager
          category={business.category}
          branchId={branch.id}
          providers={providers}
          services={catalogue.services
            .filter((service) => service.active)
            .map((service) => ({ id: service.id, name: service.name }))}
        />
      </div>
    </div>
  );
}

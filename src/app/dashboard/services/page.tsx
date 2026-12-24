import { redirect } from "next/navigation";
import { businessTypes } from "@/lib/business-types";
import type { Metadata } from "next";
import { getSessionUser } from "@/lib/session";
import { canManageBusiness, listBusinessAccess } from "@/modules/identity/access";
import { getServiceCatalogue } from "@/modules/catalog/catalog.service";
import { listEligibleProviders } from "@/modules/catalog/catalog.service";
import { PageHeader } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { ServiceManager } from "@/components/dashboard/service-manager";
import { Store } from "lucide-react";

export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "Services" };

export default async function ServicesPage() {
  const user = await getSessionUser();
  const businesses = user ? await listBusinessAccess(user.id) : [];
  const business = businesses[0];
  if (!business) return null;
  if (!canManageBusiness(business.role)) redirect("/dashboard");
  const type = businessTypes[business.category];

  const catalogue = await getServiceCatalogue(business.businessId);
  const branch = catalogue.branches[0];

  if (!branch) {
    return (
      <div>
        <PageHeader eyebrow="Catalogue" title={type.services} />
        <EmptyState
          className="mt-6"
          icon={Store}
          title="No active branch"
          description="A branch is needed before services can be created. Contact a TeraHub administrator to set one up."
        />
      </div>
    );
  }

  const providers = await listEligibleProviders(branch.id);
  const services = catalogue.services.map((service) => ({
    id: service.id,
    name: service.name,
    description: service.description,
    durationMinutes: service.durationMinutes,
    price: service.price,
    currency: service.currency,
    active: service.active,
    providerCount: service.providerCount,
    appointmentCount: service.appointmentCount,
    providerIds: providers
      .filter((provider) => provider.serviceIds.includes(service.id))
      .map((provider) => provider.id),
  }));

  return (
    <div>
      <PageHeader
        eyebrow="Catalogue"
        title={type.services}
        description={type.guidance}
      />
      <div className="mt-6">
        <ServiceManager
          category={business.category}
          branchId={branch.id}
          services={services}
          providers={providers.map((provider) => ({
            id: provider.id,
            displayName: provider.displayName,
          }))}
        />
      </div>
    </div>
  );
}

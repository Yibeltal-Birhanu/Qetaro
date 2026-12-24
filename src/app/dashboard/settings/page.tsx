import { redirect } from "next/navigation";
import type { Metadata } from "next";
import { Store } from "lucide-react";
import { getSessionUser } from "@/lib/session";
import { canManageBusiness, listBusinessAccess } from "@/modules/identity/access";
import { getBusinessWorkspace } from "@/modules/directory/settings.service";
import { PageHeader, Card, CardHeader } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { VerifiedBadge } from "@/components/ui/status";
import {
  HoursForm,
  PoliciesForm,
  ProfileForm,
} from "@/components/dashboard/settings-forms";

export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "Settings" };

export default async function SettingsPage() {
  const user = await getSessionUser();
  const businesses = user ? await listBusinessAccess(user.id) : [];
  const business = businesses[0];
  if (!business) return null;
  if (!canManageBusiness(business.role)) redirect("/dashboard");

  const workspace = await getBusinessWorkspace(business.businessId);
  const branch = workspace.branches[0];

  return (
    <div>
      <PageHeader
        eyebrow="Settings"
        title={business.homeVisits ? "Profile & travel" : "Business settings"}
        description={business.homeVisits ? "Set your public details, availability and time between visits." : "Profile, opening hours, and booking rules."}
        action={
          workspace.verificationStatus === "APPROVED" ? (
            <VerifiedBadge />
          ) : (
            <span className="rounded-full border border-warning/30 bg-warning-soft px-2.5 py-0.5 text-micro font-medium text-warning">
              {workspace.verificationStatus === "PENDING_REVIEW"
                ? "Awaiting verification"
                : workspace.verificationStatus === "REJECTED"
                  ? "Verification rejected"
                  : "Suspended"}
            </span>
          )
        }
      />

      {workspace.verificationNote ? (
        <div className="mt-4 rounded-surface border border-warning/25 bg-warning-soft px-4 py-3 text-ui text-warning">
          <p className="font-semibold">Note from the TeraHub team</p>
          <p className="mt-0.5">{workspace.verificationNote}</p>
        </div>
      ) : null}

      <div className="mt-6 space-y-5">
        <Card>
          <CardHeader
            title="Public profile"
            description="Customers see your name and description. Contact visibility is marked below."
          />
          <div className="px-5 py-4">
            <ProfileForm
              profile={{
                homeVisits: business.homeVisits,
                name: workspace.name,
                description: workspace.description,
                phone: workspace.phone,
                email: workspace.email,
              }}
            />
          </div>
        </Card>

        {branch ? (
          <Card>
            <CardHeader
              title="Opening hours"
              description={`${branch.name}, ${branch.address}. Times are East Africa Time.`}
            />
            <div className="px-5 py-4">
              <HoursForm
                branchId={branch.id}
                hours={branch.hours.map((hour) => ({
                  weekday: hour.weekday,
                  openMinute: hour.openMinute,
                  closeMinute: hour.closeMinute,
                  isClosed: hour.isClosed,
                }))}
              />
            </div>
          </Card>
        ) : (
          <EmptyState
            icon={Store}
            title="No active branch"
            description="Opening hours need an active branch. Contact a TeraHub administrator."
          />
        )}

        <Card>
          <CardHeader
            title="Booking rules"
            description="Enforced on the server for every booking."
          />
          <div className="px-5 py-4">
            <PoliciesForm settings={workspace.settings} />
          </div>
        </Card>
      </div>
    </div>
  );
}

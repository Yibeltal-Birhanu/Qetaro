import Link from "next/link";
import { redirect } from "next/navigation";
import { ExternalLink, Store } from "lucide-react";
import { getSessionUser } from "@/lib/session";
import { listBusinessAccess } from "@/modules/identity/access";
import { categoryLabel } from "@/lib/brand";
import { DashboardNav } from "@/components/dashboard/nav";
import { BrandMark } from "@/components/site-header";
import { SignOutButton } from "@/components/auth/sign-out-button";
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
    <div className="shell py-8">
      {/* Compact navigation for screens without the sidebar. The nav renders in
          the layout, so it stays at the top of every dashboard page. */}
      <div className="lg:hidden">
        <DashboardNav compact />
        <div className="mt-2 flex justify-end">
          <SignOutButton />
        </div>
      </div>

      <div className="mt-6 grid gap-8 lg:mt-0 lg:grid-cols-12">
        <aside className="hidden lg:col-span-2 lg:block">
          <div className="sticky top-8">
            <Link
              href="/"
              className="inline-flex items-center gap-2 rounded-control py-1 text-ink"
              aria-label="Qetaro home"
            >
              <BrandMark className="size-7" />
              <span className="text-title font-semibold tracking-[-0.02em] text-ink">
                Qetaro
              </span>
            </Link>

            <div className="mt-5 border-t border-line pt-4">
              <p className="text-sm font-semibold text-ink">{business.businessName}</p>
              <p className="mt-0.5 text-micro text-ink-faint">
                {categoryLabel(business.category)} ·{" "}
                {ROLE_LABEL[business.role] ?? business.role}
              </p>
              <div className="mt-2">
                <VerificationPill status={business.verificationStatus} />
              </div>
              <Link
                href={`/b/${business.businessSlug}`}
                className="mt-3 inline-flex items-center gap-1.5 rounded-control py-1 text-xs font-medium text-brand hover:text-brand-strong"
              >
                View public page
                <ExternalLink aria-hidden="true" className="size-3" />
              </Link>
            </div>

            <div className="mt-5 border-t border-line pt-4">
              <DashboardNav />
              <div className="mt-3">
                <SignOutButton className="w-full justify-start px-2.5" />
              </div>
            </div>
          </div>
        </aside>

        <div className="min-w-0 lg:col-span-10">{children}</div>
      </div>
    </div>
  );
}

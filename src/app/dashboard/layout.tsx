import Link from "next/link";
import { redirect } from "next/navigation";
import { Store } from "lucide-react";
import { getSessionUser } from "@/lib/session";
import { listBusinessAccess } from "@/modules/identity/access";
import { DashboardNav } from "@/components/dashboard/nav";
import { BrandMark } from "@/components/site-header";
import { EmptyState } from "@/components/ui/empty-state";
import { buttonClass } from "@/components/ui/button";

export const dynamic = "force-dynamic";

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
          description="This account can book appointments, but it is not a member of a business yet. Ask a Qetaro administrator to link your business, or sign in with the owner account."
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
      <div className="grid gap-8 lg:grid-cols-12">
        <aside className="hidden lg:col-span-2 lg:block">
          <div className="sticky top-6">
            <div className="mb-8">
              <Link href="/" className="inline-flex items-center gap-2 text-ink">
                <BrandMark className="size-7" />
                <span className="text-[15px] font-semibold tracking-[-0.02em] text-ink">
                  Qetaro
                </span>
              </Link>
              <div className="mt-4 border-t border-line pt-3">
                <p className="text-[13px] font-semibold text-ink">
                  {business.businessName}
                </p>
                <p className="mt-0.5 text-[11px] text-ink-faint">
                  {business.category} · {business.role.charAt(0) + business.role.slice(1).toLowerCase()}
                </p>
              </div>
            </div>
            <DashboardNav />
          </div>
        </aside>
        <div className="min-w-0 lg:col-span-10">{children}</div>
      </div>
    </div>
  );
}

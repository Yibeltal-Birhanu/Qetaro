import type { Metadata } from "next";
import { ShieldCheck } from "lucide-react";
import { AdminNav } from "@/components/admin/admin-nav";
import { getSessionUser } from "@/lib/session";
import { Workspace } from "@/components/workspace";

export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "TeraHub Admin" };

export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  // The public admin login shares this layout with the protected pages.
  if (!(await getSessionUser())?.isPlatformAdmin) return children;
  return (
    <Workspace
      home="/admin"
      navigation={<AdminNav />}
      identity={
        <div className="flex items-center gap-2 text-sm font-semibold text-ink">
          <ShieldCheck aria-hidden="true" className="size-5 text-brand" />
          Platform admin
        </div>
      }
    >
      {children}
    </Workspace>
  );
}

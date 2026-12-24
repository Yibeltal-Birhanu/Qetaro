import type { Metadata } from "next";
import { ShieldCheck } from "lucide-react";
import { AdminNav } from "@/components/admin/admin-nav";
import { Workspace } from "@/components/workspace";

export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "TeraHub Admin" };

export default function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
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

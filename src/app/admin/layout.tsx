import Link from "next/link";
import type { Metadata } from "next";
import { AdminNav } from "@/components/admin/admin-nav";
import { BrandMark } from "@/components/site-header";

export const dynamic = "force-dynamic";

export default function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="shell py-8">
      <div className="grid gap-8 lg:grid-cols-12">
        <aside className="hidden lg:col-span-2 lg:block">
          <div className="sticky top-6">
            <div className="mb-8">
              <Link href="/" className="inline-flex items-center gap-2 text-ink">
                <BrandMark className="size-7" />
                <span className="text-[15px] font-semibold tracking-[-0.02em] text-ink">
                  Qetaro Admin
                </span>
              </Link>
            </div>
            <AdminNav />
          </div>
        </aside>
        <div className="min-w-0 lg:col-span-10">{children}</div>
      </div>
    </div>
  );
}

export const metadata: Metadata = { title: "Qetaro Admin" };

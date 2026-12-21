import Link from "next/link";
import type { Metadata } from "next";
import { ShieldCheck } from "lucide-react";
import { AdminNav } from "@/components/admin/admin-nav";
import { BrandMark } from "@/components/site-header";
import { SignOutButton } from "@/components/auth/sign-out-button";

export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "Qetaro Admin" };

export default function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="shell py-8">
      {/* Compact navigation for screens without the sidebar. */}
      <div className="lg:hidden">
        <AdminNav compact />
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
                Qetaro Admin
              </span>
            </Link>

            <div className="mt-5 flex items-center gap-2 border-t border-line pt-4">
              <ShieldCheck aria-hidden="true" className="size-3.5 text-brand" />
              <p className="text-micro font-medium uppercase tracking-[0.08em] text-ink-faint">
                Platform control
              </p>
            </div>

            <div className="mt-4">
              <AdminNav />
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

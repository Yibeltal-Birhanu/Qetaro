import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { ShieldCheck } from "lucide-react";
import { AuthForm } from "@/components/auth/auth-form";
import { AuthShell } from "@/components/auth/auth-shell";
import { defaultHome } from "@/modules/identity/auth.service";
import { getSessionUser } from "@/lib/session";

export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "Admin sign in" };

export default async function AdminLoginPage() {
  const user = await getSessionUser();
  if (user) redirect(await defaultHome(user.id, user.isPlatformAdmin));

  return (
    <AuthShell
      title="Admin sign in"
      description="Use a platform administrator account to open TeraHub administration."
    >
      <div className="mb-5 flex items-center gap-2 rounded-control border border-brand/15 bg-brand-soft px-4 py-3 text-sm font-semibold text-brand">
        <ShieldCheck aria-hidden="true" className="size-5" />
        Platform administration
      </div>
      <AuthForm mode="login" next="/admin" audience="admin" />
    </AuthShell>
  );
}

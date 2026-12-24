import { redirect } from "next/navigation";
import type { Metadata } from "next";
import { getSessionUser } from "@/lib/session";
import { loginDestination, safeNext } from "@/lib/safe-next";
import { defaultHome } from "@/modules/identity/auth.service";
import { AuthForm } from "@/components/auth/auth-form";
import { AuthShell } from "@/components/auth/auth-shell";

export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "Sign in" };

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string }>;
}) {
  const { next } = await searchParams;
  const explicitNext = typeof next === "string" ? safeNext(next, "") : "";
  const user = await getSessionUser();
  if (user) {
    redirect(loginDestination(await defaultHome(user.id, user.isPlatformAdmin), explicitNext));
  }

  return (
    <AuthShell
      title="Sign in"
      description="Use the phone number or email linked to your TeraHub account."
    >
      <AuthForm mode="login" next={explicitNext} />
    </AuthShell>
  );
}

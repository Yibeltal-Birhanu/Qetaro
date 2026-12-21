import { redirect } from "next/navigation";
import type { Metadata } from "next";
import { getSessionUser } from "@/lib/session";
import { safeNext } from "@/lib/safe-next";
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
  // An explicit next wins; without one, the role decides where sign-in lands.
  const explicitNext = typeof next === "string" ? safeNext(next, "") : "";
  const user = await getSessionUser();
  if (user) {
    redirect(explicitNext || (await defaultHome(user.id, user.isPlatformAdmin)));
  }

  return (
    <AuthShell
      eyebrow="Welcome back"
      title="Sign in to your appointments."
      description="Use the mobile number you booked with."
    >
      <div className="mb-5">
        <h2 className="text-lg font-semibold text-ink">Sign in</h2>
        <p className="mt-0.5 text-ui text-ink-faint">
          One account works for every business on Qetaro.
        </p>
      </div>
      <AuthForm mode="login" next={explicitNext} />
    </AuthShell>
  );
}

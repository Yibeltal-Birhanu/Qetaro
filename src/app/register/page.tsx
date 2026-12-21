import { redirect } from "next/navigation";
import type { Metadata } from "next";
import { getSessionUser } from "@/lib/session";
import { safeNext } from "@/lib/safe-next";
import { defaultHome } from "@/modules/identity/auth.service";
import { AuthForm } from "@/components/auth/auth-form";
import { AuthShell } from "@/components/auth/auth-shell";

export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "Create your account" };

export default async function RegisterPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string }>;
}) {
  const { next } = await searchParams;
  const explicitNext = typeof next === "string" ? safeNext(next, "") : "";
  const user = await getSessionUser();
  if (user) {
    redirect(explicitNext || (await defaultHome(user.id, user.isPlatformAdmin)));
  }

  return (
    <AuthShell
      eyebrow="Create an account"
      title="Book once, then book faster."
      description="See every appointment you make in Hawassa in one place."
    >
      <div className="mb-5">
        <h2 className="text-lg font-semibold text-ink">Your details</h2>
        <p className="mt-0.5 text-ui text-ink-faint">
          We only ask for what is needed to confirm a booking.
        </p>
      </div>
      <AuthForm mode="register" next={explicitNext} />
    </AuthShell>
  );
}

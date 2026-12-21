import { redirect } from "next/navigation";
import type { Metadata } from "next";
import { getSessionUser } from "@/lib/session";
import { safeNext } from "@/lib/safe-next";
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
  const target = safeNext(typeof next === "string" ? next : undefined, "/appointments");
  const user = await getSessionUser();
  if (user) redirect(target);

  return (
    <AuthShell
      eyebrow="Create an account"
      title="Book once, then book faster."
      description="An account keeps your slots safe and gives you one place to see every appointment in Hawassa."
    >
      <div className="mb-5">
        <h2 className="text-lg font-semibold text-ink">Your details</h2>
        <p className="mt-0.5 text-[13px] text-ink-faint">
          We only ask for what is needed to confirm a booking.
        </p>
      </div>
      <AuthForm mode="register" next={target} />
    </AuthShell>
  );
}

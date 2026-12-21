import { redirect } from "next/navigation";
import type { Metadata } from "next";
import { getSessionUser } from "@/lib/session";
import { safeNext } from "@/lib/safe-next";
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
  const target = safeNext(typeof next === "string" ? next : undefined, "/appointments");
  const user = await getSessionUser();
  if (user) redirect(target);

  return (
    <AuthShell
      eyebrow="Welcome back"
      title="Sign in to your appointments."
      description="Use the mobile number you booked with. Your upcoming visits, references and cancellation options are waiting."
    >
      <div className="mb-5">
        <h2 className="text-lg font-semibold text-ink">Sign in</h2>
        <p className="mt-0.5 text-[13px] text-ink-faint">
          One account works for every business on Qetaro.
        </p>
      </div>
      <AuthForm mode="login" next={target} />
    </AuthShell>
  );
}

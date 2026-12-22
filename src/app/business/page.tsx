import Link from "next/link";
import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/session";
import { db } from "@/lib/db";
import { formatLocalDate } from "@/lib/datetime";
import { categoryLabel } from "@/lib/brand";
import { plans } from "@/modules/billing/plans";
import { checkoutAvailable } from "@/modules/billing/chapa";
import { listMemberships } from "@/modules/identity/access";
import { BrandMark, BrandWordmark } from "@/components/site-header";
import { SignOutButton } from "@/components/auth/sign-out-button";
import { Alert } from "@/components/ui/alert";
import { buttonClass } from "@/components/ui/button";
import { ActionForm } from "@/components/action-form";
import { businessAction } from "./actions";
import { ApplicationForm } from "./forms";

export const metadata = { title: "Qetaro for businesses" };

function Plans({ payable = false }: { payable?: boolean }) {
  return (
    <div className="mt-5">
      <h2 className="text-title font-semibold">Prepaid plans</h2>
      <p className="mt-1 text-sm text-ink-soft">Pay through Chapa after approval. Renew manually to keep your business listed.</p>
      <div className="mt-4 grid grid-cols-2 gap-3 md:grid-cols-4">
        {plans.map((plan) => (
          <div key={plan.months} className="rounded-surface border border-line bg-surface p-3 sm:p-4">
            <p className="text-sm text-ink-soft">{plan.label}</p>
            <p className="mt-1 text-title font-semibold text-brand-ink">ETB {plan.amount.toLocaleString("en-US")}</p>
            {payable && (
              <ActionForm submit={businessAction} action="checkout" label={`Buy ${plan.label}`}>
                <input type="hidden" name="months" value={plan.months} />
                <div className="h-4" />
              </ActionForm>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}

export default async function BusinessPage() {
  const user = await getSessionUser();
  if (user?.isPlatformAdmin) redirect("/admin");
  const member = user ? (await listMemberships(user.id))[0] : undefined;
  if (member?.enabled && (member.legacyAccess || member.role !== "OWNER")) redirect("/dashboard");
  const owner = member?.role === "OWNER";
  const business = member && owner ? await db.business.findUniqueOrThrow({
    where: { id: member.businessId },
    include: { payments: { orderBy: { createdAt: "desc" }, take: 5 } },
  }) : null;
  const latest = business?.payments[0];
  const pending = business?.payments.find((payment) => payment.status === "PENDING");
  const ready = checkoutAvailable();

  return (
    <div className="mx-auto max-w-4xl px-4 pb-16 sm:px-8">
      <header className="flex items-center justify-between border-b border-line py-5">
        <Link href={member ? "/dashboard" : "/"} className="flex items-center gap-2">
          <BrandMark className="size-8" /><BrandWordmark />
        </Link>
        {user ? <SignOutButton /> : <Link href="/login?next=/business" className="text-sm font-medium text-brand">Sign in</Link>}
      </header>
      <p className="eyebrow mt-10">{member ? categoryLabel(member.category) : "Qetaro for businesses"}</p>
      <h1 className="display mt-2 mb-4 break-words text-3xl sm:text-4xl">
        {member?.businessName ?? "Register your business"}
      </h1>
      {!user ? (
        <>
          <p className="max-w-xl text-ink-soft">Create an owner account, add your first service and send your business for review. Choose a plan once approved to start taking bookings.</p>
          <div className="my-7 flex flex-wrap gap-3">
            <Link href="/register?next=/business" className={buttonClass()}>Create owner account</Link>
            <Link href="/login?next=/business" className={buttonClass({ variant: "secondary" })}>Use my existing account</Link>
          </div>
          <Plans />
        </>
      ) : !member ? (
        <>
          <p className="text-sm text-ink-soft">You’re applying as {user.fullName}. Plans start at ETB 2,000 for one month. Payment follows approval.</p>
          <ApplicationForm phone={user.phone} email={user.email} />
        </>
      ) : !business ? (
        <Alert tone="warning">Ask the business owner to check verification and payment.</Alert>
      ) : business.verificationStatus !== "APPROVED" ? (
        <>
          <Alert title={business.verificationStatus === "PENDING_REVIEW" ? "Application submitted" :
            business.verificationStatus === "SUSPENDED" ? "Business suspended" : "Application needs attention"}>
            {business.verificationNote || "An administrator will review your business. Return here after approval to choose your plan."}
          </Alert>
          <Plans />
        </>
      ) : (
        <>
          {member.enabled ? (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-surface bg-brand-soft p-5">
              <p className="font-semibold text-brand-ink">Active until {formatLocalDate(business.paidUntil!, "Africa/Addis_Ababa", "d MMM yyyy, HH:mm")} EAT</p>
              <Link href="/dashboard" className={buttonClass()}>Open dashboard</Link>
            </div>
          ) : (
            <Alert title={business.paidUntil ? "Plan expired" : "Business approved"}>
              Payment activates your dashboard and public booking page.
            </Alert>
          )}
          {!ready && <Alert className="mt-4" tone="warning">Chapa checkout is currently unavailable. Please contact Qetaro.</Alert>}
          {pending ? (
            <div className="mt-5 rounded-surface border border-line bg-surface p-5">
              <h2 className="font-semibold">Awaiting payment confirmation</h2>
              <p className="mt-1 text-sm">{pending.months} month(s) · ETB {pending.amount.toString()}</p>
              <p className="my-3 break-all text-xs text-ink-soft">Reference {pending.id}</p>
              <div className="flex flex-wrap gap-3">
                {ready && pending.checkoutUrl && <a href={pending.checkoutUrl} className={buttonClass({ variant: "secondary" })}>Resume Chapa checkout</a>}
                <ActionForm submit={businessAction} action="verify" label="Check payment"><input type="hidden" name="payment" value={pending.id} /></ActionForm>
              </div>
              <details className="mt-4 text-sm">
                <summary className="cursor-pointer text-brand">Change plan or cancel checkout</summary>
                <p className="my-3">This closes the unpaid Chapa link. If you already paid, check payment instead.</p>
                <ActionForm submit={businessAction} action="cancel" label="Confirm cancellation">
                  <input type="hidden" name="payment" value={pending.id} />
                </ActionForm>
              </details>
            </div>
          ) : (
            <>
              {latest?.status === "FAILED" && <Alert className="mt-4" tone="warning">Checkout was unsuccessful. Try another payment.</Alert>}
              <Plans payable={ready} />
              {member.enabled && <p className="mt-3 text-sm text-ink-soft">Renewals extend your current expiry date.</p>}
            </>
          )}
          {latest?.status === "PAID" && <p className="mt-5 break-all text-sm text-ink-soft">Last Chapa payment · ETB {latest.amount.toString()} · {latest.reference}</p>}
        </>
      )}
    </div>
  );
}

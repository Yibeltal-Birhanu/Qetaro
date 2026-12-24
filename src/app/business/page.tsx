import Link from "next/link";
import { redirect } from "next/navigation";
import { z } from "zod";
import { CircleCheck, Clock3, Store } from "lucide-react";
import { getSessionUser } from "@/lib/session";
import { db } from "@/lib/db";
import { formatLocalDate } from "@/lib/datetime";
import { categoryLabel } from "@/lib/brand";
import { demoPayments } from "@/modules/billing/mode";
import { checkoutAvailable } from "@/modules/billing/chapa";
import { listMemberships } from "@/modules/identity/access";
import { BrandMark, BrandWordmark } from "@/components/site-header";
import { SignOutButton } from "@/components/auth/sign-out-button";
import { Alert } from "@/components/ui/alert";
import { buttonClass } from "@/components/ui/button";
import { ActionForm } from "@/components/action-form";
import { businessAction } from "./actions";
import { ApplicationForm } from "./forms";
import { IdentityFields } from "./identity-fields";
import { PlanPicker, PrintReceipt, PendingConfirmation } from "./checkout";

export const metadata = { title: "Qetaro for businesses" };
const date = (value: Date) => formatLocalDate(value, "Africa/Addis_Ababa", "d MMM yyyy, HH:mm");
const term = (months: number) => months === 12 ? "1 year" : months === 1 ? "1 month" : `${months} months`;

function Introduction() {
  return (
    <div className="space-y-10">
      <section className="grid items-center gap-8 rounded-surface bg-night p-6 text-ink-inverse sm:p-10 lg:grid-cols-[1.3fr_1fr]">
        <div>
          <p className="flex items-center gap-2 text-sm font-medium text-success-inverse"><Store className="size-5" /> Qetaro for businesses</p>
          <h1 className="display mt-5 text-4xl sm:text-5xl">Register a business or offer home visits</h1>
          <p className="mt-4 max-w-xl text-lead text-ink-inverse/85">Let customers book your services in Hawassa. Run a shop or offer haircuts, beauty and wellness services at customers’ homes.</p>
          <div className="mt-7 flex flex-wrap gap-3">
            <Link href="/register?next=/business" className={buttonClass({ variant: "inverse", size: "lg" })}>Create owner account</Link>
            <Link href="/login?next=/business" className="inline-flex min-h-11 items-center rounded-control border border-line-inverse px-4 text-sm font-medium hover:bg-white/10">Use my existing account</Link>
          </div>
        </div>
        <ol className="space-y-5 lg:border-l lg:border-line-inverse lg:pl-9">
          {[
            ["Set up your profile", "Add a shop location or service area, your hours and your first service."],
            ["Verify ownership", "Submit a photo of your ID for private review. A TIN is optional for independent home visits."],
            demoPayments() ? ["Get listed", "Approval publishes your business immediately. Payments are simulated. Clinics still need to confirm their calendar."] : ["Pay and start accepting bookings", "Once approved, pay with Chapa. Clinics also need to confirm their calendar."],
          ].map(([title, copy], i) => (
            <li key={title} className="flex items-start gap-4">
              <span className="grid size-8 shrink-0 place-items-center rounded-full bg-white/10 text-sm font-semibold">{i + 1}</span>
              <div><h2 className="font-semibold">{title}</h2><p className="mt-1 text-sm text-ink-inverse/75">{copy}</p></div>
            </li>
          ))}
        </ol>
      </section>
      <PlanPicker demo={demoPayments()} now={new Date()} />
      <p className="text-sm text-ink-soft">Clinics use appointment calendars. Barbershops, spas and salons can also issue numbered walk-in tickets.</p>
    </div>
  );
}

export default async function BusinessPage({ searchParams }: {
  searchParams: Promise<{ payment?: string }>;
}) {
  const user = await getSessionUser();
  if (user?.isPlatformAdmin) redirect("/admin");
  const member = user ? (await listMemberships(user.id))[0] : undefined;
  if (member?.enabled && (member.role !== "OWNER" ||
      (member.legacyAccess && member.verificationStatus === "APPROVED"))) redirect("/dashboard");
  const businessId = member?.role === "OWNER" ? member.businessId : undefined;
  const paymentId = z.string().uuid().safeParse((await searchParams).payment);
  const business = businessId ? await db.business.findUniqueOrThrow({
    where: { id: businessId },
    select: {
      homeVisits: true, verificationStatus: true, verificationNote: true, paidUntil: true,
      identity: { select: { uploadedAt: true } },
      payments: { orderBy: { createdAt: "desc" }, take: 20 },
    },
  }) : null;
  const latest = business?.payments[0];
  const pending = business?.payments.find((payment) => payment.status === "PENDING");
  const receipt = paymentId.success && businessId ? await db.businessPayment.findFirst({
    where: { id: paymentId.data, businessId, status: "PAID" },
  }) : null;
  const ready = checkoutAvailable();

  return (
    <div className="min-h-dvh w-full">
      <header className="flex items-center justify-between border-b border-line bg-surface px-4 py-4 sm:px-8 xl:px-14 print:hidden">
        <Link href={member?.enabled ? "/dashboard" : "/"} className="flex items-center gap-2">
          <BrandMark className="size-8" /><BrandWordmark />
        </Link>
        {user ? <SignOutButton /> : <Link href="/login?next=/business" className="text-sm font-medium text-brand">Sign in</Link>}
      </header>
      <div className="space-y-7 px-4 py-7 sm:px-8 lg:py-10 xl:px-14">
        {user && (
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="min-w-0">
              <p className="eyebrow">{member ? categoryLabel(member.category) : "Business application"}</p>
              <h1 className="display my-2 break-words text-3xl sm:text-4xl">{member?.businessName ?? "Set up your business"}</h1>
              <p className="text-sm text-ink-soft">{user.fullName} · {user.phone}</p>
            </div>
            {member?.enabled && <Link href="/dashboard" className={buttonClass({ className: "print:hidden" })}>Open dashboard</Link>}
          </div>
        )}
        {!user ? <Introduction /> : !member ? <ApplicationForm demo={demoPayments()} phone={user.phone} email={user.email} /> :
          !business ? <Alert tone="warning">Ask the business owner to check verification and payment.</Alert> :
          business.verificationStatus !== "APPROVED" ? (
            <>
              <Alert title={business.verificationStatus === "PENDING_REVIEW" ? "Application submitted" :
                business.verificationStatus === "SUSPENDED" ? "Business suspended" : "Application needs attention"}>
                {business.verificationNote || (demoPayments() ? "An administrator will review your application. Approval publishes your listing and opens your dashboard automatically." : "An administrator will review your business. Return here after approval to choose your plan.")}
              </Alert>
              {(business.verificationStatus === "REJECTED" || (!business.identity && business.verificationStatus === "PENDING_REVIEW")) &&
                <div className="rounded-surface border border-line bg-surface p-6">
                  <ActionForm submit={businessAction} action="identity" label="Submit documents for review">
                    <div className="mb-6"><IdentityFields individual={business.homeVisits} /></div>
                  </ActionForm>
                </div>}
              <PlanPicker demo={demoPayments()} now={new Date()} />
            </>
          ) : receipt ? (
            <section className="rounded-surface border border-line bg-surface p-6 sm:p-9">
              <h2 className="flex items-center gap-2 text-2xl font-semibold text-brand"><CircleCheck /> Payment confirmed</h2>
              <p className="mt-2 text-ink-soft">Qetaro subscription receipt · Chapa</p>
              <dl className="my-6 grid gap-6 border-y border-line py-6 sm:grid-cols-2 lg:grid-cols-3">
                {[
                  ["Amount paid", `ETB ${receipt.amount.toFixed(2)}`], ["Plan", term(receipt.months)],
                  ["Confirmed (EAT)", date(receipt.paidAt!)], ["Chapa reference", receipt.reference],
                  ["Order number", receipt.id], ["Coverage through (EAT)", receipt.coverageEnd ? date(receipt.coverageEnd) : "See plan status"],
                ].map(([key, value]) => <div key={key}><dt className="text-sm text-ink-soft">{key}</dt><dd className="mt-1 break-all font-medium">{value}</dd></div>)}
              </dl>
              <div className="flex flex-wrap items-center gap-4 print:hidden">
                <PrintReceipt /><Link href="/business" className="font-medium text-brand">Back to subscription</Link>
              </div>
            </section>
          ) : (
            <>
              {demoPayments() ? <Alert tone="success" title="Business approved">Your listing and dashboard are active. Test payments do not collect money.</Alert> : <Alert tone={member.enabled ? "success" : "info"} title={member.enabled && business.paidUntil ?
                `Active until ${date(business.paidUntil)} EAT` : business.paidUntil ? "Plan expired" : "Business approved"}>
                {member.enabled ? "Renew before expiry to keep accepting bookings." : "A confirmed payment activates your dashboard and listing."}
              </Alert>}
              {pending ? (
                <section className="rounded-surface border border-line bg-surface p-6">
                  <h2 className="flex items-center gap-2 text-title font-semibold"><Clock3 className="size-5" /> Awaiting payment confirmation</h2>
                  <p className="mt-2">{term(pending.months)} · ETB {pending.amount.toFixed(2)}</p>
                  <p className="my-3 break-all text-sm text-ink-soft">Order {pending.id}</p>
                  {ready && paymentId.success && pending.id === paymentId.data && <PendingConfirmation payment={pending.id} />}
                  <p className="mb-4 text-sm">Already paid? Check the status before making another payment.</p>
                  <div className="flex flex-wrap gap-3">
                    <ActionForm submit={businessAction} action="verify" label="Check payment"><input type="hidden" name="payment" value={pending.id} /></ActionForm>
                    {ready && pending.checkoutUrl && <a href={pending.checkoutUrl} className={buttonClass({ variant: "secondary", size: "lg" })}>Resume Chapa checkout</a>}
                  </div>
                  <details className="mt-5 text-sm">
                    <summary className="cursor-pointer text-brand">Change plan or cancel checkout</summary>
                    <p className="my-3">Cancel only if you have not paid. This closes the payment link.</p>
                    <ActionForm submit={businessAction} action="cancel" label="Confirm cancellation"><input type="hidden" name="payment" value={pending.id} /></ActionForm>
                  </details>
                </section>
              ) : (
                <>
                  {latest?.status === "FAILED" && <Alert tone="warning">Checkout was unsuccessful or cancelled. You can select a plan again.</Alert>}
                  <PlanPicker demo={demoPayments()} approved ready={ready} now={new Date()} paidUntil={business.paidUntil} />
                </>
              )}
              {!!business.payments.length && (
                <section>
                  <h2 className="text-title font-semibold">Recent payments</h2>
                  <ul className="mt-3 divide-y divide-line border-y border-line">
                    {business.payments.map((payment) => (
                      <li key={payment.id} className="flex flex-wrap items-center justify-between gap-3 py-4 text-sm">
                        <span>{date(payment.createdAt)} · {term(payment.months)} · ETB {payment.amount.toFixed(2)}</span>
                        {payment.status === "PAID" ? <Link className="font-medium text-brand" href={`/business?payment=${payment.id}`}>View receipt</Link> : payment.status}
                      </li>
                    ))}
                  </ul>
                </section>
              )}
            </>
          )}
      </div>
    </div>
  );
}

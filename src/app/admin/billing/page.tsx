import { recordAudit } from "@/modules/audit/service";
import { ManageButton } from "@/components/admin/manage-button";
import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/session";
import { db } from "@/lib/db";
import { formatLocalDate } from "@/lib/datetime";
import { PageHeader } from "@/components/ui/card";
import { demoPayments } from "@/modules/billing/mode";
import { checkoutAvailable } from "@/modules/billing/chapa";
import { Alert } from "@/components/ui/alert";

export default async function BillingPage() {
  const user = await getSessionUser();
  if (!user) redirect("/admin/login");
  if (!user.isPlatformAdmin) redirect("/");
  await recordAudit(db, { actorId: user.id, action: "admin.view.billing", entityType: "billing" });
  const deposits = await db.appointmentDeposit.findMany({
    where: { status: "PAID" },
    orderBy: [{ review: "desc" }, { paidAt: "desc" }],
    take: 100,
    include: { appointment: { select: { reference: true, status: true } } },
  });
  const payments = await db.businessPayment.findMany({
    orderBy: { createdAt: "desc" },
    take: 100,
    include: { business: { select: { name: true, paidUntil: true } } },
  });
  const decisions = await db.auditLog.findMany({
    where: {
      entityType: "deposit",
      action: { startsWith: "admin.review." },
      entityId: { in: deposits.map((d) => d.id) },
    },
    select: { entityId: true, action: true },
    orderBy: { createdAt: "desc" },
  });
  return (
    <>
      <PageHeader title="Payments" description="Review customer deposits and business subscriptions." />
      {demoPayments() ? (
        <Alert className="mt-5" tone="info">
          Test mode is active. Approval publishes a business immediately. Test payments create no charges or
          refunds.
        </Alert>
      ) : (
        !checkoutAvailable() && (
          <Alert className="mt-5" tone="warning">
            Configure Chapa credentials and the application URL to enable payments.
          </Alert>
        )
      )}
      <h2 className="mt-6 text-lg font-semibold">Appointment deposits</h2>
      <ul className="divide-y divide-line">
        {deposits.map((deposit) => (
          <li key={deposit.id} className="flex flex-wrap justify-between gap-3 py-4">
            <div className="min-w-0 break-words">
              <p className="font-semibold">
                {deposit.appointment?.reference ?? "No booking issued"} / ETB {deposit.amount.toFixed(2)}
              </p>
              <p className="text-sm">Chapa reference {deposit.reference}</p>
              <p className="text-xs text-ink-soft">Payment ID {deposit.id}</p>
            </div>
            {deposit.review ? (
              <div className="max-w-sm space-y-2">
                <strong>Manual refund review</strong>
                <p className="text-xs text-ink-soft">
                  Record the outcome only after external review. This does not transfer funds.
                </p>
                <ManageButton
                  label="Record outcome"
                  subject={deposit.reference ?? deposit.id}
                  values={{ action: "review", id: deposit.id }}
                >
                  <label>
                    Decision
                    <select name="outcome" required defaultValue="">
                      <option value="">Select outcome</option>
                      <option value="refunded">Refund completed externally</option>
                      <option value="retained">Deposit retained</option>
                    </select>
                  </label>
                  <p>Include the external reference or policy reason in the log.</p>
                </ManageButton>
              </div>
            ) : (
              <strong>
                {decisions
                  .find((d) => d.entityId === deposit.id)
                  ?.action.split(".")
                  .pop() ??
                  deposit.appointment?.status ??
                  "Paid"}
              </strong>
            )}
          </li>
        ))}
      </ul>
      {!deposits.length && <p>No verified deposits yet.</p>}
      <h2 className="mt-6 text-lg font-semibold">Business subscriptions</h2>
      <ul className="mt-5 divide-y divide-line">
        {payments.map((item) => (
          <li key={item.id} className="flex flex-wrap justify-between gap-3 py-4">
            <div className="min-w-0 break-words">
              <h2 className="font-semibold">{item.business.name}</h2>
              <p className="text-sm">
                {item.months} {item.months === 1 ? "month" : "months"} · ETB {item.amount.toString()} ·{" "}
                {formatLocalDate(item.createdAt, "Africa/Addis_Ababa", "d MMM yyyy, HH:mm")}
              </p>
              <p className="text-xs text-ink-soft">{item.reference ?? item.id}</p>
            </div>
            <div className="text-sm">
              <p className="font-semibold">{item.status}</p>
              {item.business.paidUntil && (
                <p>
                  Paid until{" "}
                  {formatLocalDate(item.business.paidUntil, "Africa/Addis_Ababa", "d MMM yyyy, HH:mm")}
                </p>
              )}
            </div>
          </li>
        ))}
      </ul>
      {!payments.length && <p className="mt-6 text-ink-soft">No checkout attempts yet.</p>}
    </>
  );
}

import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/session";
import { db } from "@/lib/db";
import { formatLocalDate } from "@/lib/datetime";
import { PageHeader } from "@/components/ui/card";
import { checkoutAvailable } from "@/modules/billing/chapa";
import { Alert } from "@/components/ui/alert";

export default async function BillingPage() {
  const user = await getSessionUser();
  if (!user) redirect("/login?next=/admin/billing");
  if (!user.isPlatformAdmin) redirect("/");
  const payments = await db.businessPayment.findMany({
    orderBy: { createdAt: "desc" }, take: 100,
    include: { business: { select: { name: true, paidUntil: true } } },
  });
  return (
    <>
      <PageHeader title="Chapa payments" description="The latest 100 checkouts. Only verified payments extend a plan." />
      {!checkoutAvailable() && <Alert className="mt-5" tone="warning">Configure Chapa credentials and the application URL to enable payments.</Alert>}
      <ul className="mt-5 divide-y divide-line">
        {payments.map((item) => (
          <li key={item.id} className="flex flex-wrap justify-between gap-3 py-4">
            <div className="min-w-0 break-words">
              <h2 className="font-semibold">{item.business.name}</h2>
              <p className="text-sm">{item.months} {item.months === 1 ? "month" : "months"} · ETB {item.amount.toString()} · {formatLocalDate(item.createdAt, "Africa/Addis_Ababa", "d MMM yyyy, HH:mm")}</p>
              <p className="text-xs text-ink-soft">{item.reference ?? item.id}</p>
            </div>
            <div className="text-sm">
              <p className="font-semibold">{item.status}</p>
              {item.business.paidUntil && <p>Paid until {formatLocalDate(item.business.paidUntil, "Africa/Addis_Ababa", "d MMM yyyy, HH:mm")}</p>}
            </div>
          </li>
        ))}
      </ul>
      {!payments.length && <p className="mt-6 text-ink-soft">No checkout attempts yet.</p>}
    </>
  );
}

"use client";

import { useEffect, useState } from "react";
import { Check, LockKeyhole, Printer } from "lucide-react";
import { plans, extendAccess } from "@/modules/billing/plans";
import { formatLocalDate } from "@/lib/datetime";
import { ActionForm } from "@/components/action-form";
import { Button } from "@/components/ui/button";
import { businessAction } from "./actions";

// Bounded retries only after the hosted checkout returns to this owner.
export function PendingConfirmation({ payment }: { payment: string }) {
  const [finished, setFinished] = useState(false);
  useEffect(() => {
    const controller = new AbortController();
    const delays = [3000, 7000, 15000];
    let timer: number;
    async function check() {
      try {
        const response = await fetch(`/api/v1/billing/callback?payment=${payment}`, {
          signal: controller.signal, cache: "no-store",
        });
        if (response.status === 204) {
          window.location.reload();
          return;
        }
      } catch {
        if (controller.signal.aborted) return;
      }
      const delay = delays.shift();
      if (delay) timer = window.setTimeout(check, delay);
      else setFinished(true);
    }
    timer = window.setTimeout(check, delays.shift());
    return () => { controller.abort(); window.clearTimeout(timer); };
  }, [payment]);
  return <p role="status" className="my-3 text-sm text-brand">
    {finished ? "Confirmation is taking longer than usual. Check again in a few minutes." : "Checking with Chapa for payment confirmation..."}
  </p>;
}

export function PrintReceipt() {
  return <Button variant="secondary" onClick={() => window.print()}><Printer className="size-4" /> Print or save PDF</Button>;
}

export function PlanPicker({ demo = false, approved = false, ready = false, paidUntil, now }: {
  demo?: boolean; approved?: boolean; ready?: boolean; paidUntil?: Date | null; now: Date;
}) {
  const [index, setIndex] = useState(0);
  const chosen = plans[index]!;
  const expiry = extendAccess(paidUntil ?? null, chosen.months, now);
  return (
    <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,2fr)_minmax(19rem,1fr)]">
      <fieldset className="min-w-0">
        <legend className="text-xl font-semibold tracking-tight">{approved ? "Choose your plan" : "Compare prepaid plans"}</legend>
        <p className="mt-1 text-sm text-ink-soft">The same tools are included in every plan. Choose how long to pay for.</p>
        <div className="mt-5 grid gap-3 sm:grid-cols-2">
          {plans.map((plan, i) => {
            const saving = plans[0].amount * plan.months - plan.amount;
            return (
              <label key={plan.months} className="cursor-pointer rounded-surface border border-line bg-surface p-5 transition-colors hover:border-brand has-checked:border-brand has-checked:ring-1 has-checked:ring-brand">
                <span className="flex items-center justify-between text-sm font-semibold">
                  {plan.label}
                  <input className="size-5 accent-brand" type="radio" name="plan" checked={i === index}
                    value={plan.months} onChange={() => setIndex(i)} />
                </span>
                <span className="mt-4 block text-2xl font-semibold tracking-tight">ETB {plan.amount.toLocaleString("en-US")}</span>
                <span className="mt-1 block text-sm text-brand">
                  {saving ? `Save ETB ${saving.toLocaleString("en-US")} over monthly payments` : "Pay for one month at a time"}
                </span>
              </label>
            );
          })}
        </div>
      </fieldset>
      <section className="rounded-surface border border-line bg-surface p-6 shadow-1">
        <h2 className="text-title font-semibold">{approved ? "Order summary" : "Plan summary"}</h2>
        <dl className="my-5 space-y-3 text-sm">
          <div className="flex justify-between"><dt>Access</dt><dd>{chosen.label}</dd></div>
          <div className="flex justify-between"><dt>Renewal</dt><dd>Manual</dd></div>
          {approved && !demo && <div className="flex justify-between"><dt>Estimated expiry</dt><dd>{formatLocalDate(expiry, "Africa/Addis_Ababa", "d MMM yyyy")}</dd></div>}
          <div className="flex justify-between border-t border-line pt-4 text-title font-semibold">
            <dt>{demo ? "Test amount" : "Total"}</dt><dd>ETB {chosen.amount.toLocaleString("en-US")}</dd>
          </div>
        </dl>
        {approved ? (
          <>
            {demo ? (
              <ActionForm action="demoCheckout" label="Pay & continue (test)" submit={businessAction}>
                <input type="hidden" name="months" value={chosen.months} />
              </ActionForm>
            ) : ready ? (
              <ActionForm action="checkout" label="Continue to Chapa" submit={businessAction}>
                <input type="hidden" name="months" value={chosen.months} />
              </ActionForm>
            ) : <p role="status" className="rounded-control bg-warning-soft p-3 text-sm text-warning">Checkout is unavailable. Contact TeraHub before making a payment.</p>}
            <p className="mt-4 flex gap-2 text-sm text-ink-soft">
              <LockKeyhole className="mt-0.5 size-4 shrink-0" />
              {demo ? "Try a plan without a charge. Your listing stays active during testing." : "Enter payment details on Chapa. Access starts after confirmation. Early renewals extend your current plan."}
            </p>
          </>
        ) : (
          <p className="flex gap-2 text-sm text-brand"><Check className="size-5 shrink-0" />{demo ? "Approval publishes your business. No payment is required during testing." : "No payment is due until your business is approved."}</p>
        )}
      </section>
    </div>
  );
}

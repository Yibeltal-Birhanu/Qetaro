"use server";

import { z } from "zod";
import { requireUser } from "@/lib/auth";
import { AppError } from "@/lib/errors";
import { listMemberships } from "@/modules/identity/access";
import { replaceIdentity } from "@/modules/onboarding/identity";
import { applyForBusiness } from "@/modules/onboarding/service";
import { cancelCheckout, simulatePlan, startCheckout, verifyCheckout } from "@/modules/billing/chapa";
import { db } from "@/lib/db";

export async function businessAction(form: FormData) {
  const action = form.get("action");
  let destination = "/business";
  try {
    const user = await requireUser();
    if (user.isPlatformAdmin && action === "adminApply") {
      const owner = z.string().uuid().parse(form.get("owner"));
      await applyForBusiness(owner, form, user.id);
      return { destination: "/admin/verification" };
    }
    if (user.isPlatformAdmin) return "Use a separate owner account.";
    const [member] = await listMemberships(user.id);
    if (!member && action === "apply") {
      await applyForBusiness(user.id, form);
    } else if (member?.role === "OWNER" && action === "identity") {
      await replaceIdentity(member.businessId, user.id, form);
    } else if (member?.role === "OWNER" && action === "demoCheckout") {
      await simulatePlan(user.id, member.businessId, Number(form.get("months")));
      destination = "/dashboard";
    } else if (member?.role === "OWNER" && action === "checkout") {
      destination = await startCheckout(user.id, member.businessId, Number(form.get("months")));
    } else if (member?.role === "OWNER" && action === "cancel") {
      await cancelCheckout(user.id, member.businessId, z.string().uuid().parse(form.get("payment")));
    } else if (member?.role === "OWNER" && action === "verify") {
      const id = z.string().uuid().parse(form.get("payment"));
      const confirmed = await verifyCheckout(id, member.businessId);
      if (confirmed) destination = `/business?payment=${id}`;
      if (!confirmed) {
        const payment = await db.businessPayment.findFirst({ where: { id, businessId: member.businessId } });
        if (payment?.status !== "FAILED") return "Payment is still pending. Wait a moment and check again.";
      }
    } else {
      return "This action is unavailable for your account.";
    }
  } catch (error) {
    return error instanceof AppError ? error.message : "Could not complete the request. Refresh and try again.";
  }
  // Return success normally. A redirect thrown inside the form transition
  // can otherwise be mistaken for a failed submission.
  return { destination };
}

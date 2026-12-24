import "server-only";

import { z } from "zod";
import { conflict } from "@/lib/errors";
import { db } from "@/lib/db";
import { recordAudit } from "@/modules/audit/service";
import { demoPayments } from "./mode";
import { extendAccess, plans } from "./plans";

export function config() {
  const key = process.env.CHAPA_SECRET_KEY;
  const origin = process.env.APP_URL;
  if (!key || !origin || !/^CHASECK_(TEST|LIVE)-.+/.test(key)) return null;
  const live = key.startsWith("CHASECK_LIVE-");
  if (process.env.NODE_ENV === "production" && !live) return null;
  if (live && !origin.startsWith("https://")) return null;
  return { key, origin: new URL(origin).origin, live };
}

export function checkoutAvailable() {
  return Boolean(config());
}

export async function chapa(path: string, body?: object, method = body ? "POST" : "GET") {
  const settings = config();
  if (!settings) throw conflict("Checkout is unavailable. Contact TeraHub before paying.");
  const response = await fetch(`https://api.chapa.co/v1/transaction/${path}`, {
    method,
    headers: { Authorization: `Bearer ${settings.key}`, "Content-Type": "application/json" },
    body: body ? JSON.stringify(body) : undefined,
    redirect: "error",
    cache: "no-store",
    signal: AbortSignal.timeout(10000),
  });
  if (!response.ok) throw conflict("Chapa could not confirm this request. Please retry.");
  return z.object({ status: z.literal("success"), data: z.unknown() }).parse(await response.json()).data;
}

export async function simulatePlan(ownerId: string, businessId: string, months: number) {
  const plan = plans.find((item) => item.months === months);
  if (!demoPayments() || !plan) throw conflict("Test checkout is unavailable.");
  const member = await db.businessMember.findFirst({
    where: { businessId, userId: ownerId, status: "ACTIVE", role: "OWNER",
      business: { verificationStatus: "APPROVED", legacyAccess: false } },
    select: { businessId: true },
  });
  if (!member) throw conflict("Only an approved business owner can test checkout.");
  await recordAudit(db, {
    businessId, actorId: ownerId, action: "subscription.simulated", entityType: "business",
    entityId: businessId, metadata: { months, amount: plan.amount, currency: "ETB" },
  });
}

export async function startCheckout(ownerId: string, businessId: string, months: number) {
  const plan = plans.find((item) => item.months === months);
  const settings = config();
  if (!plan || !settings) throw conflict("This plan is unavailable.");
  const member = await db.businessMember.findFirst({
    where: { businessId, userId: ownerId, status: "ACTIVE", role: "OWNER",
      business: { verificationStatus: "APPROVED", legacyAccess: false } },
    include: { business: true },
  });
  if (!member) throw conflict("Only an approved business owner can pay.");
  const pending = await db.businessPayment.findFirst({ where: { businessId, status: "PENDING" } });
  if (pending) {
    if (pending.checkoutUrl && pending.months === months) return pending.checkoutUrl;
    throw conflict("Check the existing payment before starting a new one.");
  }

  const payment = await db.businessPayment.create({
    data: { businessId, ownerId, months, amount: plan.amount, currency: "ETB" },
  });
  try {
    const result = await chapa("initialize", {
      tx_ref: payment.id,
      currency: payment.currency,
      amount: payment.amount.toFixed(2),
      phone_number: member.business.phone.replace(/^\+251/, "0"),
      email: member.business.email ?? undefined,
      callback_url: `${settings.origin}/api/v1/billing/callback?payment=${payment.id}`,
      return_url: `${settings.origin}/api/v1/billing/callback?return=1&payment=${payment.id}`,
    });
    const url = new URL(z.object({ checkout_url: z.string() }).parse(result).checkout_url);
    if (url.protocol !== "https:" || !(url.hostname === "chapa.co" || url.hostname.endsWith(".chapa.co"))) {
      throw conflict("Invalid checkout address.");
    }
    await db.businessPayment.update({
      where: { id: payment.id }, data: { checkoutUrl: url.href },
    });
    return url.href;
  } catch (error) {
    await db.businessPayment.updateMany({
      where: { id: payment.id, status: "PENDING" }, data: { status: "FAILED" },
    });
    throw error;
  }
}

export async function cancelCheckout(ownerId: string, businessId: string, id: string) {
  const payment = await db.businessPayment.findFirst({
    where: { id, businessId, status: "PENDING",
      business: { members: { some: { userId: ownerId, role: "OWNER", status: "ACTIVE" } } } },
  });
  if (!payment) throw conflict("This checkout is no longer pending.");
  await chapa(`cancel/${id}`, undefined, "PUT");
  await db.businessPayment.updateMany({
    where: { id, businessId, status: "PENDING" },
    data: { status: "FAILED" },
  });
}

export const verification = z.object({
  tx_ref: z.string(),
  status: z.string(),
  amount: z.union([z.string().regex(/^\d+(\.\d{1,2})?$/), z.number()]),
  currency: z.string(),
  reference: z.string().min(1).nullish(),
  mode: z.string().optional(),
});

// A return URL or callback is only a prompt to look up the charge at Chapa.
export async function verifyCheckout(id: string, businessId?: string) {
  const payment = await db.businessPayment.findFirst({ where: { id, businessId } });
  if (!payment) return false;
  if (payment.status === "PAID") return true;
  const result = verification.parse(await chapa(`verify/${payment.id}`));
  if (result.tx_ref !== payment.id || result.currency !== payment.currency ||
      !payment.amount.equals(result.amount) ||
      (result.mode && result.mode !== (config()?.live ? "live" : "test"))) {
    throw conflict("Payment details do not match the selected plan.");
  }
  if (result.status !== "success" || !result.reference) {
    if (["failed", "cancelled", "canceled"].includes(result.status)) {
      await db.businessPayment.updateMany({
        where: { id, status: "PENDING" }, data: { status: "FAILED" },
      });
    }
    return false;
  }
  const reference = result.reference;
  await db.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT id FROM businesses WHERE id = ${payment.businessId}::uuid FOR UPDATE`;
    const now = new Date();
    const changed = await tx.businessPayment.updateMany({
      where: { id, status: { not: "PAID" } },
      data: { status: "PAID", reference, paidAt: now },
    });
    if (!changed.count) return;
    const business = await tx.business.findUniqueOrThrow({ where: { id: payment.businessId } });
    const paidUntil = extendAccess(business.paidUntil, payment.months, now);
    await tx.businessPayment.update({ where: { id }, data: { coverageEnd: paidUntil } });
    await tx.business.update({ where: { id: business.id }, data: { paidUntil } });
    await recordAudit(tx, {
      businessId: business.id, action: "subscription.paid", entityType: "business_payment",
      entityId: id, metadata: { months: payment.months, paidUntil: paidUntil.toISOString() },
    });
  });
  return true;
}

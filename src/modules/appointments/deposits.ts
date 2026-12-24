import "server-only";
import { Prisma, type AppointmentDeposit } from "@prisma/client";
import { z } from "zod";
import { db } from "@/lib/db";
import { AppError, conflict, notFound } from "@/lib/errors";
import { chapa, config, verification } from "@/modules/billing/chapa";
import { checkBooking, performBooking, type BookingCommand } from "./booking";

const holdMs = 10 * 60_000;

function summary(row: AppointmentDeposit & { appointment?: { reference: string } | null }) {
  const expired = row.expiresAt.getTime() <= Date.now();
  const status = row.review ? "REVIEW" :
    row.status === "PENDING" && expired ? "EXPIRED" : row.status;
  return {
    id: row.id, status, expiresAt: row.expiresAt.toISOString(),
    amount: row.amount.toFixed(2), balance: row.total.minus(row.amount).toFixed(2),
    startsAt: row.startsAt.toISOString(), reference: row.appointment?.reference,
    checkoutUrl: status === "PENDING" ? row.checkoutUrl : null,
  };
}

const include = { appointment: { select: { reference: true } } } as const;

export async function customerDeposits(customerId: string) {
  const rows = await db.appointmentDeposit.findMany({
    where: { customerId, OR: [
      { status: "PENDING", createdAt: { gt: new Date(Date.now() - 86400000) } },
      { review: true },
    ] },
    include, orderBy: { createdAt: "desc" }, take: 10,
  });
  return rows.map(summary);
}

export async function startDeposit(command: BookingCommand, phone: string, expectedTotal?: string, mobile = true) {
  const requestKey = command.idempotencyKey;
  if (!requestKey) throw conflict("Please update the app to book this service.");
  const { customerId, startsAt, providerId: employeeId, serviceId } = command;
  const settings = config();
  const { row, fresh } = await db.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT id FROM users WHERE id = ${customerId}::uuid FOR UPDATE`;
    const existing = await tx.appointmentDeposit.findUnique({
      where: { customerId_requestKey: { customerId, requestKey } }, include,
    });
    if (existing) {
      if (existing.startsAt.getTime() !== startsAt.getTime() ||
          existing.serviceId !== serviceId || existing.employeeId !== employeeId) {
        throw conflict("Please select your time again.");
      }
      return { row: existing, fresh: false };
    }
    const { service } = await checkBooking(tx, command);
    const total = service.price;
    if (!total || total.lt(0) || service.currency !== "ETB") {
      throw conflict("Contact the business to confirm the price before booking.");
    }
    if (expectedTotal === undefined || !total.equals(expectedTotal)) {
      throw conflict("Refresh the service price before paying.");
    }
    if (total.isZero()) throw conflict("Please refresh the price.");
    if (!settings) throw conflict("Chapa checkout is unavailable. No payment has been taken.");
    const active = await tx.appointmentDeposit.count({
      where: { customerId, status: "PENDING", expiresAt: { gt: new Date() } },
    });
    if (active) throw conflict("Finish the pending payment in Appointments or wait for the hold to expire.");
    const now = Date.now();
    const row = await tx.appointmentDeposit.create({ data: {
      requestKey, customerId, employeeId, serviceId, branchId: service.branchId,
      visitAddress: command.visitAddress, customerNote: command.customerNote, startsAt,
      endsAt: new Date(startsAt.getTime() + service.durationMinutes * 60000),
      expiresAt: new Date(Math.min(now + holdMs, startsAt.getTime())),
      total, amount: total.div(2).toDecimalPlaces(2, Prisma.Decimal.ROUND_HALF_UP),
    } });
    return { row, fresh: true };
  });
  if (!fresh || !settings) return { deposit: summary(row) };
  try {
    const callback = settings.origin + "/api/v1/customer/deposits/callback?payment=" + row.id;
    const result = await chapa("initialize", {
      tx_ref: row.id, currency: "ETB", amount: row.amount.toFixed(2),
      phone_number: phone.replace(/^\+251/, "0"),
      callback_url: callback, return_url: callback + (mobile ? "&return=app" : "&return=web"),
    });
    const url = new URL(z.object({ checkout_url: z.string() }).parse(result).checkout_url);
    if (url.protocol !== "https:" || !/(^|\.)chapa\.co$/.test(url.hostname)) {
      throw conflict("Invalid checkout address.");
    }
    const updated = await db.appointmentDeposit.update({
      where: { id: row.id }, data: { checkoutUrl: url.href }, include,
    });
    return { deposit: summary(updated) };
  } catch (error) {
    await db.appointmentDeposit.updateMany({
      where: { id: row.id, status: "PENDING" }, data: { status: "FAILED" },
    });
    throw error;
  }
}

export async function verifyDeposit(id: string, customerId?: string) {
  const row = await db.appointmentDeposit.findFirst({ where: { id, customerId }, include });
  if (!row) throw notFound();
  if (row.status === "PAID") return summary(row);
  const charge = verification.parse(await chapa("verify/" + row.id));
  if (charge.tx_ref !== id || charge.currency !== "ETB" || !row.amount.equals(charge.amount) ||
      (charge.mode && charge.mode !== (config()?.live ? "live" : "test"))) {
    throw conflict("Payment details do not match this appointment.");
  }
  if (charge.status !== "success" || !charge.reference) {
    if (["failed", "cancelled", "canceled"].includes(charge.status)) {
      await db.appointmentDeposit.updateMany({
        where: { id, status: "PENDING" }, data: { status: "FAILED" },
      });
    }
    return summary(await db.appointmentDeposit.findUniqueOrThrow({ where: { id }, include }));
  }

  // Changing the status inside this transaction removes only our own hold.
  // Concurrent callbacks wait on the same row and cannot book twice.
  const paid = { status: "PAID" as const, paidAt: new Date(), reference: charge.reference };
  return db.$transaction(async (tx) => {
    const locked = await tx.appointmentDeposit.updateMany({
      where: { id, status: { not: "PAID" } }, data: { ...paid, review: true },
    });
    if (locked.count && row.expiresAt > new Date() && row.status === "PENDING") {
      try {
        const result = await performBooking(tx, {
          customerId: row.customerId, actorUserId: row.customerId, source: "ONLINE",
          providerId: row.employeeId, branchId: row.branchId, serviceId: row.serviceId,
          startsAt: row.startsAt, visitAddress: row.visitAddress, customerNote: row.customerNote, now: row.createdAt,
        }, (row.endsAt.getTime() - row.startsAt.getTime()) / 60000);
        await tx.appointmentDeposit.update({
          where: { id }, data: { review: false, appointmentId: result.appointmentId },
        });
      } catch (error) {
        // Preserve the verified charge for staff if availability has changed.
        if (!(error instanceof AppError)) throw error;
      }
    }
    return summary(await tx.appointmentDeposit.findUniqueOrThrow({ where: { id }, include }));
  }, { timeout: 20000 });
}

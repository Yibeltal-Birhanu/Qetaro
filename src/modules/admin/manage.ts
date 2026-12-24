import "server-only";
import { z } from "zod";
import { db } from "@/lib/db";
import { conflict, forbidden, validationError } from "@/lib/errors";
import { normalizeEthiopianPhone } from "@/lib/phone";
import { hashPassword } from "@/lib/password";
import { assertPasswordPolicy } from "@/modules/identity/auth.service";
import { recordAudit } from "@/modules/audit/service";
import { isPrismaUniqueViolation } from "@/modules/identity/access";

const id = z.string().uuid();
const reason = z.string().trim().min(5).max(240);
const name = z.string().trim().min(2).max(120);
const phone = z.string().trim().max(24);
const email = z.string().trim().email().max(254).toLowerCase().or(z.literal(""));
export const changeSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("createUser"),
    name,
    phone,
    email,
    password: z.string().min(8).max(200),
    reason,
  }),
  z.object({ action: z.literal("editUser"), id, name, reason }),
  z.object({ action: z.literal("access"), id, status: z.enum(["ACTIVE", "SUSPENDED"]), reason }),
  z.object({ action: z.literal("logout"), id, reason }),
  z.object({ action: z.literal("review"), id, outcome: z.enum(["refunded", "retained"]), reason }),
]);

function validPhone(value: string) {
  const number = normalizeEthiopianPhone(value);
  if (!number) throw validationError("Enter a valid Ethiopian mobile number.");
  return number;
}

export async function manage(actorId: string, input: z.infer<typeof changeSchema>) {
  const admin = await db.user.findFirst({
    where: { id: actorId, isPlatformAdmin: true, status: "ACTIVE" },
    select: { id: true },
  });
  if (!admin) throw forbidden();
  if (input.action === "createUser") assertPasswordPolicy(input.password);
  const passwordHash = input.action === "createUser" ? await hashPassword(input.password) : "";
  try {
    return await db.$transaction(
      async (tx) => {
        let entityId = "id" in input ? input.id : "";
        let entityType = "user";
        let action: string = input.action;
        switch (input.action) {
          case "createUser": {
            const account = await tx.user.create({
              data: {
                fullName: input.name,
                phone: validPhone(input.phone),
                email: input.email || null,
                passwordHash,
              },
              select: { id: true },
            });
            entityId = account.id;
            break;
          }
          case "editUser":
          case "access":
          case "logout": {
            const target = await tx.user.findUnique({
              where: { id: input.id, memberships: { none: {} } },
              select: { isPlatformAdmin: true },
            });
            if (!target || target.isPlatformAdmin || actorId === input.id)
              throw forbidden("Only customer accounts can be managed here.");
            if (input.action === "editUser") {
              await tx.user.update({ where: { id: input.id }, data: { fullName: input.name } });
            } else {
              if (input.action === "access") {
                action = input.status === "ACTIVE" ? "restore" : "suspend";
                await tx.user.update({ where: { id: input.id }, data: { status: input.status } });
              }
              await tx.session.deleteMany({ where: { userId: input.id } });
            }
            break;
          }
          case "review": {
            entityType = "deposit";
            action = "review." + input.outcome;
            const result = await tx.appointmentDeposit.updateMany({
              where: { id: input.id, status: "PAID", review: true },
              data: { review: false },
            });
            if (!result.count) throw conflict("Review already closed. Refresh to see the latest decision.");
            break;
          }
        }
        await recordAudit(tx, {
          actorId,
          entityId,
          entityType,
          action: "admin." + action,
          metadata: { reason: input.reason },
        });
        return { ok: true, id: entityId };
      },
      { isolationLevel: "Serializable" },
    );
  } catch (error) {
    if (isPrismaUniqueViolation(error)) throw conflict("An account already uses that phone number or email.");
    throw error;
  }
}

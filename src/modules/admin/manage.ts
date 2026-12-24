import "server-only";
import { z } from "zod";
import { db } from "@/lib/db";
import { conflict, forbidden, notFound, validationError } from "@/lib/errors";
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
const professional = {
  id,
  name,
  reason,
  title: z.string().trim().max(120),
  bio: z.string().trim().max(1000),
};
const service = {
  name,
  price: z.string().regex(/^\d{1,7}(\.\d{1,2})?$/),
  duration: z.coerce.number().int().min(5).max(480),
  reason,
};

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
  z.object({
    action: z.literal("listing"),
    id,
    name,
    phone,
    email,
    description: z.string().trim().max(1000),
    reason,
  }),
  z.object({ action: z.literal("newService"), id, provider: id, ...service }),
  z.object({ action: z.literal("service"), id, ...service }),
  z.object({ action: z.literal("visibility"), id, state: z.enum(["publish", "archive"]), reason }),
  z.object({ action: z.literal("addProfessional"), ...professional }),
  z.object({ action: z.literal("professional"), ...professional }),
  z.object({ action: z.literal("availability"), id, state: z.enum(["activate", "deactivate"]), reason }),
  z.object({ action: z.literal("deleteService"), id, reason }),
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
        let businessId: string | undefined;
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
              where: { id: input.id },
              select: { isPlatformAdmin: true },
            });
            if (!target || target.isPlatformAdmin || actorId === input.id)
              throw forbidden("Administrator accounts are protected.");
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
          case "listing": {
            businessId = input.id;
            entityType = "business";
            await tx.business.update({
              where: { id: businessId },
              data: {
                name: input.name,
                phone: validPhone(input.phone),
                email: input.email || null,
                description: input.description || null,
              },
            });
            break;
          }
          case "addProfessional":
          case "professional":
          case "availability": {
            entityType = "employee";
            if (input.action === "addProfessional") {
              const branch = await tx.branch.findFirst({
                where: { id: input.id, isActive: true },
                select: { businessId: true },
              });
              if (!branch) throw notFound();
              businessId = branch.businessId;
              const created = await tx.employee.create({
                data: {
                  branchId: input.id,
                  displayName: input.name,
                  title: input.title || null,
                  bio: input.bio || null,
                  active: false,
                },
              });
              entityId = created.id;
              break;
            }
            const employee = await tx.employee.findUnique({
              where: { id: input.id },
              select: { branch: { select: { businessId: true } } },
            });
            if (!employee) throw notFound();
            businessId = employee.branch.businessId;
            if (input.action === "professional") {
              await tx.employee.update({
                where: { id: input.id },
                data: { displayName: input.name, title: input.title || null, bio: input.bio || null },
              });
            } else {
              if (
                input.state === "deactivate" &&
                (await tx.appointment.count({
                  where: { employeeId: input.id, status: { in: ["CONFIRMED", "ARRIVED", "IN_SERVICE"] } },
                }))
              ) {
                throw conflict(
                  "This professional still has open appointments. Resolve them before deactivating.",
                );
              }
              action = input.state;
              await tx.employee.update({
                where: { id: input.id },
                data: { active: input.state === "activate" },
              });
            }
            break;
          }
          case "deleteService": {
            entityType = "service";
            const target = await tx.service.findUnique({
              where: { id: input.id },
              select: {
                active: true,
                branch: { select: { businessId: true } },
                _count: { select: { appointments: true, favorites: true, queueTickets: true } },
              },
            });
            if (!target) throw notFound();
            businessId = target.branch.businessId;
            if (
              target.active ||
              Object.values(target._count).some(Boolean) ||
              (await tx.appointmentDeposit.count({ where: { serviceId: input.id } }))
            ) {
              throw conflict("Only unused, archived services can be permanently removed.");
            }
            await tx.service.delete({ where: { id: input.id } });
            break;
          }
          case "newService":
          case "service":
          case "visibility": {
            entityType = "service";
            const existing =
              input.action === "newService"
                ? null
                : await tx.service.findUnique({ where: { id: input.id }, select: { branchId: true } });
            const branchId = input.action === "newService" ? input.id : existing?.branchId;
            if (!branchId) throw notFound();
            const branch = await tx.branch.findUnique({
              where: { id: branchId },
              select: { businessId: true },
            });
            if (!branch) throw notFound();
            businessId = branch.businessId;
            if (input.action === "visibility") {
              action = input.state;
              await tx.service.update({
                where: { id: input.id },
                data: { active: input.state === "publish" },
              });
              break;
            }
            if (
              await tx.service.findFirst({
                where: {
                  branchId,
                  name: { equals: input.name, mode: "insensitive" },
                  ...(existing ? { id: { not: input.id } } : {}),
                },
                select: { id: true },
              })
            )
              throw conflict("This branch already has a service with this name.");
            const data = { name: input.name, price: input.price, durationMinutes: input.duration };
            if (input.action === "newService") {
              const provider = await tx.employee.findFirst({
                where: { branchId, id: input.provider, active: true },
                select: { id: true },
              });
              if (!provider) throw validationError("Choose an active professional from this branch.");
              const created = await tx.service.create({
                data: { ...data, branchId, employeeServices: { create: { employeeId: provider.id } } },
              });
              entityId = created.id;
            } else {
              await tx.service.update({ where: { id: input.id }, data });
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
          businessId,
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

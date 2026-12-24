import "server-only";
import { randomUUID } from "node:crypto";
import { z } from "zod";
import { db } from "@/lib/db";
import { slugify } from "@/lib/brand";
import { normalizeEthiopianPhone } from "@/lib/phone";
import { labelToMinutes } from "@/lib/datetime";
import { conflict, validationError } from "@/lib/errors";
import { prepareIdentity } from "./identity";
import { recordAudit } from "@/modules/audit/service";

const clock = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/).transform(labelToMinutes);
const name = z.string().trim().min(2).max(120);
const application = z.object({
  name, category: z.enum(["CLINIC", "SPA", "BARBERSHOP", "SALON"]),
  homeVisits: z.literal("on").optional(),
  address: z.string().trim().min(3).max(300).optional(),
  area: name,
  phone: z.string().trim().max(24).transform(normalizeEthiopianPhone),
  description: z.string().trim().min(5).max(1000),
  email: z.string().trim().email().max(254).or(z.literal("")),
  provider: name, service: name,
  duration: z.coerce.number().int().min(5).max(480),
  price: z.string().regex(/^\d{1,7}(\.\d{1,2})?$/).or(z.literal("")),
  weekdays: z.array(z.coerce.number().int().min(0).max(6)).min(1).max(7),
  open: clock, close: clock,
});

export async function applyForBusiness(userId: string, form: FormData, adminId?: string) {
  const parsed = application.safeParse({ ...Object.fromEntries(form), weekdays: form.getAll("weekday") });
  if (!parsed.success) throw validationError("Check the business details and select at least one working day.");
  const input = parsed.data;
  const phone = input.phone;
  if (!phone) throw validationError("Enter a valid Ethiopian business phone number.");
  const homeVisits = input.homeVisits === "on";
  if (homeVisits && input.category === "CLINIC") throw validationError("Clinics require a branch.");
  if (!homeVisits && !input.address) throw validationError("Enter a branch address.");
  if (homeVisits && !input.price) throw validationError("Enter your home visit price, including travel.");
  const bufferMinutes = homeVisits ? 30 : input.category === "SPA" ? 15 : 0;
  if (input.close - input.open < input.duration + bufferMinutes) {
    throw validationError("Opening hours must allow time for the first service.");
  }

  const identity = await prepareIdentity(form, userId, homeVisits);
  await db.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT id FROM users WHERE id = ${userId}::uuid FOR UPDATE`;
    if (adminId) {
      const admin = await tx.user.findFirst({ where: { id: adminId, isPlatformAdmin: true, status: "ACTIVE" } });
      const owner = await tx.user.findFirst({ where: { id: userId, isPlatformAdmin: false, memberships: { none: {} }, status: "ACTIVE" } });
      if (!admin || !owner) throw conflict("An active owner account is required.");
    }
    const existing = await tx.businessMember.findFirst({ where: { userId, status: "ACTIVE" } });
    if (existing) throw conflict("This account already belongs to a business.");
    const business = await tx.business.create({
      data: {
        homeVisits, name: input.name, category: input.category, phone, email: input.email || null,
        description: input.description,
        slug: `${slugify(input.name) || "business"}-${randomUUID().slice(0, 8)}`,
        identity: { create: identity },
        members: { create: { userId, role: "OWNER" } },
        settings: { create: { bufferMinutes, slotIntervalMinutes: input.category === "BARBERSHOP" ? 5 : 15 } },
      },
    });
    const branch = await tx.branch.create({
      data: {
        businessId: business.id, name: homeVisits ? "Home visits" : "Main branch", address: homeVisits ? "At your address" : input.address!, area: input.area,
        hours: { create: Array.from({ length: 7 }, (_, weekday) => ({
          weekday, isClosed: !input.weekdays.includes(weekday),
          openMinute: input.open, closeMinute: input.close,
        })) },
      },
    });
    const service = await tx.service.create({
      data: { branchId: branch.id, name: input.service, durationMinutes: input.duration,
        price: input.price || null },
    });
    await tx.employee.create({
      data: {
        branchId: branch.id, displayName: input.provider,
        services: { create: { serviceId: service.id } },
        schedules: { create: [...new Set(input.weekdays)].map((weekday) => ({
          weekday, startMinute: input.open, endMinute: input.close,
        })) },
      },
    });
    await recordAudit(tx, {
      actorId: adminId ?? userId, businessId: business.id, action: adminId ? "admin.applied" : "business.applied",
      entityType: "business", entityId: business.id,
    });
  });
}

import "server-only";

import { z } from "zod";
import { db } from "@/lib/db";
import { notFound } from "@/lib/errors";
import { labelToMinutes, minutesToLabel } from "@/lib/datetime";
import { recordAudit } from "@/modules/audit/service";
import { getSettingsView } from "@/modules/appointments/manage.service";

export async function getBusinessWorkspace(businessId: string) {
  const business = await db.business.findUnique({
    where: { id: businessId },
    include: {
      branches: { orderBy: { createdAt: "asc" }, include: { hours: { orderBy: { weekday: "asc" } } } },
    },
  });
  if (!business) throw notFound("Business not found.");
  const settings = await getSettingsView(businessId);

  return {
    id: business.id,
    name: business.name,
    slug: business.slug,
    category: business.category,
    description: business.description,
    phone: business.phone,
    email: business.email,
    verificationStatus: business.verificationStatus,
    verificationNote: business.verificationNote,
    branches: business.branches.map((branch) => ({
      id: branch.id,
      name: branch.name,
      address: branch.address,
      area: branch.area,
      timezone: branch.timezone,
      isActive: branch.isActive,
      hours: branch.hours.map((hour) => ({
        weekday: hour.weekday,
        openMinute: hour.openMinute,
        closeMinute: hour.closeMinute,
        openLabel: minutesToLabel(hour.openMinute),
        closeLabel: minutesToLabel(hour.closeMinute),
        isClosed: hour.isClosed,
      })),
    })),
    settings,
  };
}

export const profileInputSchema = z.object({
  name: z.string().trim().min(2).max(160),
  description: z.string().trim().max(2000).optional().or(z.literal("")),
  phone: z.string().trim().min(7).max(24),
  email: z.string().trim().email().max(254).optional().or(z.literal("")),
});

export type ProfileInput = z.infer<typeof profileInputSchema>;

export async function updateBusinessProfile(
  businessId: string,
  actorId: string,
  input: ProfileInput,
): Promise<void> {
  await db.$transaction(async (tx) => {
    await tx.business.update({
      where: { id: businessId },
      data: {
        name: input.name.trim(),
        description: input.description?.trim() || null,
        phone: input.phone.trim(),
        email: input.email?.trim() || null,
      },
    });
    await recordAudit(tx, {
      businessId,
      actorId,
      action: "business.profile_updated",
      entityType: "business",
      entityId: businessId,
    });
  });
}

export const policyInputSchema = z.object({
  minLeadTimeMinutes: z.coerce.number().int().min(0).max(10_080),
  bookingHorizonDays: z.coerce.number().int().min(1).max(365),
  cancellationCutoffMinutes: z.coerce.number().int().min(0).max(10_080),
  slotIntervalMinutes: z.coerce.number().int().min(5).max(120),
  bufferMinutes: z.coerce.number().int().min(0).max(240),
  lateGraceMinutes: z.coerce.number().int().min(0).max(240),
  maxActiveAppointments: z.coerce.number().int().min(0).max(20),
  freshnessThresholdHours: z.coerce.number().int().min(1).max(336),
  bookingPaused: z.boolean(),
  cancellationPolicyText: z.string().trim().max(1000).optional().or(z.literal("")),
});

export type PolicyInput = z.infer<typeof policyInputSchema>;

export async function updatePolicies(
  businessId: string,
  actorId: string,
  input: PolicyInput,
): Promise<void> {
  await db.$transaction(async (tx) => {
    await tx.businessSettings.upsert({
      where: { businessId },
      create: {
        businessId,
        ...input,
        cancellationPolicyText: input.cancellationPolicyText?.trim() || null,
      },
      update: {
        ...input,
        cancellationPolicyText: input.cancellationPolicyText?.trim() || null,
      },
    });
    await recordAudit(tx, {
      businessId,
      actorId,
      action: "business.policies_updated",
      entityType: "business_settings",
      metadata: {
        bookingPaused: input.bookingPaused,
        minLeadTimeMinutes: input.minLeadTimeMinutes,
        cancellationCutoffMinutes: input.cancellationCutoffMinutes,
      },
    });
  });
}

export const hoursInputSchema = z.object({
  branchId: z.string().uuid(),
  hours: z
    .array(
      z.object({
        weekday: z.number().int().min(0).max(6),
        open: z.string().regex(/^\d{2}:\d{2}$/),
        close: z.string().regex(/^\d{2}:\d{2}$/),
        isClosed: z.boolean(),
      }),
    )
    .length(7),
});

export type HoursInput = z.infer<typeof hoursInputSchema>;

export async function updateBranchHours(
  businessId: string,
  actorId: string,
  input: HoursInput,
): Promise<void> {
  const branch = await db.branch.findFirst({
    where: { id: input.branchId, businessId },
    select: { id: true },
  });
  if (!branch) throw notFound("Branch not found.");

  await db.$transaction(async (tx) => {
    for (const day of input.hours) {
      const openMinute = labelToMinutes(day.open);
      const closeMinute = labelToMinutes(day.close);
      if (!day.isClosed && openMinute >= closeMinute) {
        throw new Error(`Closing time must be after opening time on weekday ${day.weekday}.`);
      }
      await tx.branchHours.upsert({
        where: { branchId_weekday: { branchId: branch.id, weekday: day.weekday } },
        create: {
          branchId: branch.id,
          weekday: day.weekday,
          openMinute,
          closeMinute,
          isClosed: day.isClosed,
        },
        update: {
          openMinute,
          closeMinute,
          isClosed: day.isClosed,
        },
      });
    }
    await recordAudit(tx, {
      businessId,
      actorId,
      action: "business.hours_updated",
      entityType: "branch",
      entityId: branch.id,
    });
  });
}

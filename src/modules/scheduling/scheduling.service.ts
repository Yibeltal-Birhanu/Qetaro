import "server-only";
import { preparePublicPhoto } from "@/modules/directory/photos";

import { z } from "zod";
import { db } from "@/lib/db";
import { conflict, notFound, validationError } from "@/lib/errors";
import { addDaysToDateKey, labelToMinutes, localDateKey, minutesToLabel } from "@/lib/datetime";
import { calculateAvailability, type AvailabilityResult } from "./availability";
import {
  buildAvailabilityInput,
  freshnessState,
  loadProviderDay,
  loadService,
  type FreshnessState,
} from "./data";
import { recordAudit } from "@/modules/audit/service";

export interface AvailabilityResponse {
  dateKey: string;
  timezone: string;
  currency: string;
  service: { id: string; name: string; durationMinutes: number; price: string | null };
  provider: { id: string; displayName: string; title: string | null; specialty: string | null };
  branch: { id: string; name: string; address: string; area: string | null };
  business: { id: string; name: string; slug: string; category: string };
  freshness: FreshnessState;
  bookingPaused: boolean;
  slots: AvailabilityResult["slots"];
  reason: AvailabilityResult["reason"];
}

export async function getProviderAvailability(params: {
  providerId: string;
  serviceId: string;
  dateKey: string;
  now?: Date;
}): Promise<AvailabilityResponse> {
  const now = params.now ?? new Date();
  const data = await loadProviderDay(db, params);
  if (!data) throw notFound("Provider not found.");
  if (data.business.verificationStatus !== "APPROVED") {
    throw notFound("Provider not found.");
  }

  const service = await loadService(db, params.serviceId);
  if (!service || !service.active || service.branchId !== data.employee.branchId) {
    throw notFound("Service not found.");
  }
  if (!data.serviceEligible) throw notFound("Provider not found.");

  const freshness = freshnessState(
    data.settings.calendarReviewedAt,
    now,
    data.settings.freshnessThresholdHours,
  );

  const result = calculateAvailability(
    buildAvailabilityInput(data, service, params.dateKey, now),
  );

  return {
    dateKey: params.dateKey,
    timezone: data.branch.timezone,
    currency: data.settings.currency,
    service: {
      id: service.id,
      name: service.name,
      durationMinutes: service.durationMinutes,
      price: service.price === null ? null : service.price.toString(),
    },
    provider: {
      id: data.employee.id,
      displayName: data.employee.displayName,
      title: data.employee.title,
      specialty: data.employee.specialty,
    },
    branch: {
      id: data.branch.id,
      name: data.branch.name,
      address: data.branch.address,
      area: data.branch.area,
    },
    business: {
      id: data.business.id,
      name: data.business.name,
      slug: data.business.slug,
      category: data.business.category,
    },
    freshness,
    bookingPaused: data.settings.bookingPaused,
    slots: result.slots,
    reason: result.reason,
  };
}

export function nextAvailableDateKey(from = new Date()): string {
  return localDateKey(from);
}

export function dateKeysAround(dateKey: string, before: number, after: number): string[] {
  const keys: string[] = [];
  for (let i = -before; i <= after; i += 1) keys.push(addDaysToDateKey(dateKey, i));
  return keys;
}

export const scheduleInputSchema = z.object({
  weekday: z.coerce.number().int().min(0).max(6),
  start: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/),
  end: z.string().regex(/^(([01]\d|2[0-3]):[0-5]\d|24:00)$/),
});

export type ScheduleInput = z.infer<typeof scheduleInputSchema>;

export async function listBusinessProviders(businessId: string) {
  const employees = await db.employee.findMany({
    where: { branch: { businessId }, active: true },
    orderBy: [{ branchId: "asc" }, { displayName: "asc" }],
    include: {
      branch: { select: { id: true, name: true } },
      photos: { where: { kind: "PORTRAIT" }, select: { id: true }, take: 1 },
      schedules: { orderBy: [{ weekday: "asc" }, { startMinute: "asc" }] },
      services: { select: { serviceId: true } },
      _count: { select: { appointments: true } },
    },
  });

  return employees.map((employee) => ({
    id: employee.id,
    photoId: employee.photos[0]?.id ?? null,
    displayName: employee.displayName,
    title: employee.title,
    specialty: employee.specialty,
    branchId: employee.branchId,
    branchName: employee.branch.name,
    active: employee.active,
    serviceIds: employee.services.map((s) => s.serviceId),
    appointmentCount: employee._count.appointments,
    schedules: employee.schedules.map((schedule) => ({
      id: schedule.id,
      weekday: schedule.weekday,
      startMinute: schedule.startMinute,
      endMinute: schedule.endMinute,
      startLabel: minutesToLabel(schedule.startMinute),
      endLabel: minutesToLabel(schedule.endMinute),
    })),
  }));
}

async function assertEmployeeInBusiness(employeeId: string, businessId: string) {
  const employee = await db.employee.findFirst({
    where: { id: employeeId, branch: { businessId } },
    select: { id: true, branchId: true },
  });
  if (!employee) throw notFound("Provider not found.");
  return employee;
}

export async function addSchedule(
  businessId: string,
  employeeId: string,
  input: ScheduleInput,
): Promise<{ id: string }> {
  await assertEmployeeInBusiness(employeeId, businessId);

  const startMinute = labelToMinutes(input.start);
  const endMinute = labelToMinutes(input.end);
  if (startMinute >= endMinute) {
    throw validationError("The end time must be after the start time.");
  }
  if (startMinute < 0 || endMinute > 24 * 60) {
    throw validationError("Enter a time between 00:00 and 24:00.");
  }

  const overlap = await db.employeeSchedule.findFirst({
    where: {
      employeeId,
      weekday: input.weekday,
      startMinute: { lt: endMinute },
      endMinute: { gt: startMinute },
    },
    select: { id: true },
  });
  if (overlap) throw conflict("That window overlaps an existing schedule for this day.");

  const schedule = await db.employeeSchedule.create({
    data: { employeeId, weekday: input.weekday, startMinute, endMinute },
    select: { id: true },
  });

  await db.$transaction(async (tx) => {
    await recordAudit(tx, {
      businessId,
      action: "schedule.created",
      entityType: "employee_schedule",
      entityId: schedule.id,
      metadata: { employeeId, weekday: input.weekday, startMinute, endMinute },
    });
  });

  return schedule;
}

export async function removeSchedule(businessId: string, scheduleId: string): Promise<void> {
  const schedule = await db.employeeSchedule.findFirst({
    where: { id: scheduleId, employee: { branch: { businessId } } },
    select: { id: true, employeeId: true, weekday: true },
  });
  if (!schedule) throw notFound("Schedule not found.");

  await db.$transaction(async (tx) => {
    await tx.employeeSchedule.delete({ where: { id: schedule.id } });
    await recordAudit(tx, {
      businessId,
      action: "schedule.removed",
      entityType: "employee_schedule",
      entityId: schedule.id,
      metadata: { employeeId: schedule.employeeId, weekday: schedule.weekday },
    });
  });
}

export const blockInputSchema = z.object({
  startsAt: z.string().datetime({ offset: true }),
  endsAt: z.string().datetime({ offset: true }),
  reason: z.enum(["EXTERNAL_APPOINTMENT", "LEAVE", "MEETING", "BREAK", "OTHER"]),
  note: z.string().trim().max(400).optional().or(z.literal("")),
});

export type BlockInput = z.infer<typeof blockInputSchema>;

export async function createBlock(
  businessId: string,
  employeeId: string,
  actorId: string,
  input: BlockInput,
): Promise<{ id: string }> {
  const employee = await assertEmployeeInBusiness(employeeId, businessId);
  const startsAt = new Date(input.startsAt);
  const endsAt = new Date(input.endsAt);
  if (endsAt.getTime() <= startsAt.getTime()) {
    throw validationError("The block must end after it starts.");
  }
  if (endsAt.getTime() - startsAt.getTime() > 60 * 24 * 60 * 60 * 1000) {
    throw validationError("A single block cannot be longer than 60 days.");
  }

  return db.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT id FROM employees WHERE id = ${employeeId}::uuid FOR UPDATE`;

    const clash = await tx.appointment.findFirst({
      where: {
        employeeId,
        status: { in: ["CONFIRMED", "ARRIVED", "IN_SERVICE"] },
        startsAt: { lt: endsAt },
        endsAt: { gt: startsAt },
      },
      select: { id: true, reference: true },
    });
    if (clash) {
      throw conflict(
        `This overlaps appointment ${clash.reference}. Move or cancel that appointment before blocking the time.`,
      );
    }

    const block = await tx.availabilityBlock.create({
      data: {
        employeeId,
        startsAt,
        endsAt,
        reason: input.reason,
        note: input.note?.trim() || null,
        createdBy: actorId,
      },
      select: { id: true },
    });

    await recordAudit(tx, {
      businessId,
      actorId,
      action: "block.created",
      entityType: "availability_block",
      entityId: block.id,
      metadata: {
        employeeId,
        branchId: employee.branchId,
        reason: input.reason,
        startsAt: startsAt.toISOString(),
        endsAt: endsAt.toISOString(),
      },
    });

    return block;
  });
}

export async function removeBlock(businessId: string, blockId: string, actorId: string): Promise<void> {
  const block = await db.availabilityBlock.findFirst({
    where: { id: blockId, employee: { branch: { businessId } } },
    select: { id: true, employeeId: true },
  });
  if (!block) throw notFound("Block not found.");

  await db.$transaction(async (tx) => {
    await tx.availabilityBlock.delete({ where: { id: block.id } });
    await recordAudit(tx, {
      businessId,
      actorId,
      action: "block.removed",
      entityType: "availability_block",
      entityId: block.id,
      metadata: { employeeId: block.employeeId },
    });
  });
}

export const providerInputSchema = z.object({
  branchId: z.string().uuid(),
  displayName: z.string().trim().min(2, "Enter the provider's name.").max(120),
  title: z.string().trim().max(120).optional().or(z.literal("")),
  specialty: z.string().trim().max(120).optional().or(z.literal("")),
  bio: z.string().trim().max(1000).optional().or(z.literal("")),
  serviceIds: z.array(z.string().uuid()).max(50).optional(),
  schedule: z.array(scheduleInputSchema).max(70).optional(),
});

export type ProviderInput = z.infer<typeof providerInputSchema>;

export async function createProvider(
  businessId: string,
  input: ProviderInput,
  photo?: File,
): Promise<{ id: string }> {
  const branch = await db.branch.findFirst({
    where: { id: input.branchId, businessId },
    select: { id: true },
  });
  if (!branch) throw notFound("Branch not found.");

  const serviceIds = [...new Set(input.serviceIds ?? [])];
  if (serviceIds.length > 0) {
    const owned = await db.service.count({
      where: { id: { in: serviceIds }, branchId: branch.id },
    });
    if (owned !== serviceIds.length) {
      throw validationError("One of the selected services does not belong to this branch.");
    }
  }

  const windows = (input.schedule ?? []).map(({ weekday, start, end }) => ({
    weekday, startMinute: labelToMinutes(start), endMinute: labelToMinutes(end),
  })).sort((a, b) => a.weekday - b.weekday || a.startMinute - b.startMinute);
  for (const [i, window] of windows.entries()) {
    if (window.startMinute >= window.endMinute || window.endMinute > 1440) {
      throw validationError("Check the start and end times of each shift.");
    }
    const previous = windows[i - 1];
    if (previous?.weekday === window.weekday && previous.endMinute > window.startMinute) {
      throw conflict("Working hours overlap on the same day.");
    }
  }
  const image = photo ? await preparePublicPhoto(photo, "PORTRAIT") : null;
  return db.$transaction(async (tx) => {
    const provider = await tx.employee.create({
      data: {
        branchId: branch.id,
        displayName: input.displayName.trim(),
        title: input.title?.trim() || null,
        specialty: input.specialty?.trim() || null,
        bio: input.bio?.trim() || null,
      },
      select: { id: true },
    });

    if (image) {
      await tx.profilePhoto.create({ data: {
        businessId, employeeId: provider.id, kind: "PORTRAIT", caption: "", image,
      } });
    }
    for (const window of windows) {
      const schedule = await tx.employeeSchedule.create({
        data: { employeeId: provider.id, ...window }, select: { id: true },
      });
      await recordAudit(tx, {
        businessId, action: "schedule.created", entityType: "employee_schedule",
        entityId: schedule.id, metadata: { employeeId: provider.id, ...window },
      });
    }
    if (serviceIds.length > 0) {
      await tx.employeeService.createMany({
        data: serviceIds.map((serviceId) => ({ employeeId: provider.id, serviceId })),
      });
    }

    await recordAudit(tx, {
      businessId,
      action: "provider.created",
      entityType: "employee",
      entityId: provider.id,
      metadata: { branchId: branch.id, serviceIds },
    });

    return provider;
  });
}

export async function setProviderActive(
  businessId: string,
  providerId: string,
  active: boolean,
): Promise<{ id: string; active: boolean }> {
  await assertEmployeeInBusiness(providerId, businessId);
  const provider = await db.employee.update({
    where: { id: providerId },
    data: { active },
    select: { id: true, active: true },
  });
  return provider;
}

export async function setProviderServices(
  businessId: string,
  providerId: string,
  serviceIds: string[],
): Promise<{ id: string; serviceIds: string[] }> {
  const provider = await assertEmployeeInBusiness(providerId, businessId);
  const unique = [...new Set(serviceIds)];
  if (unique.length > 0) {
    const owned = await db.service.count({
      where: { id: { in: unique }, branchId: provider.branchId },
    });
    if (owned !== unique.length) {
      throw validationError("One of the selected services does not belong to this branch.");
    }
  }

  await db.$transaction([
    db.employeeService.deleteMany({ where: { employeeId: providerId } }),
    ...(unique.length > 0
      ? [
          db.employeeService.createMany({
            data: unique.map((serviceId) => ({ employeeId: providerId, serviceId })),
          }),
        ]
      : []),
  ]);

  return { id: providerId, serviceIds: unique };
}

export async function confirmCalendarCurrent(
  businessId: string,
  actorId: string,
): Promise<{ calendarReviewedAt: string }> {
  const settings = await db.businessSettings.findUnique({
    where: { businessId },
    select: { id: true },
  });
  if (!settings) throw notFound("Settings not found.");

  const reviewedAt = new Date();
  await db.$transaction(async (tx) => {
    await tx.businessSettings.update({
      where: { businessId },
      data: { calendarReviewedAt: reviewedAt },
    });
    await recordAudit(tx, {
      businessId,
      actorId,
      action: "calendar.reviewed",
      entityType: "business_settings",
      entityId: settings.id,
      metadata: { calendarReviewedAt: reviewedAt.toISOString() },
    });
  });

  return { calendarReviewedAt: reviewedAt.toISOString() };
}

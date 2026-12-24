import "server-only";

import { canOperate } from "@/modules/billing/plans";
import type { Prisma } from "@prisma/client";
import { endOfLocalDay, startOfLocalDay, weekdayOfDateKey } from "@/lib/datetime";
import { ACTIVE_APPOINTMENT_STATUSES } from "@/modules/appointments/status";
import type { AvailabilityInput } from "./availability";

type DbLike = Pick<
  Prisma.TransactionClient,
  "employee" | "availabilityBlock" | "appointment" | "appointmentDeposit"
>;

export interface ProviderDayData {
  employee: {
    id: string;
    displayName: string;
    title: string | null;
    specialty: string | null;
    branchId: string;
    active: boolean;
  };
  branch: {
    id: string;
    name: string;
    address: string;
    area: string | null;
    timezone: string;
    isActive: boolean;
    hours: { weekday: number; openMinute: number; closeMinute: number; isClosed: boolean }[];
  };
  business: {
    id: string;
    name: string;
    slug: string;
    category: "CLINIC" | "SALON" | "BARBERSHOP" | "SPA";
    homeVisits: boolean;
    verificationStatus: string;
  };
  settings: {
    minLeadTimeMinutes: number;
    bookingHorizonDays: number;
    cancellationCutoffMinutes: number;
    slotIntervalMinutes: number;
    bufferMinutes: number;
    lateGraceMinutes: number;
    maxActiveAppointments: number;
    freshnessThresholdHours: number;
    bookingPaused: boolean;
    calendarReviewedAt: Date | null;
    cancellationPolicyText: string | null;
    timezone: string;
    currency: string;
  };
  schedules: { weekday: number; startMinute: number; endMinute: number }[];
  blocks: { startsAt: Date; endsAt: Date }[];
  activeAppointments: { startsAt: Date; endsAt: Date }[];
  serviceEligible: boolean;
}

export const DEFAULT_SETTINGS = {
  minLeadTimeMinutes: 60,
  bookingHorizonDays: 30,
  cancellationCutoffMinutes: 120,
  slotIntervalMinutes: 15,
  bufferMinutes: 0,
  lateGraceMinutes: 15,
  maxActiveAppointments: 3,
  freshnessThresholdHours: 24,
  bookingPaused: false,
  calendarReviewedAt: null,
  cancellationPolicyText: null,
  timezone: "Africa/Addis_Ababa",
  currency: "ETB",
} as const;

export async function loadProviderDay(
  tx: DbLike,
  params: { providerId: string; serviceId: string; dateKey: string },
): Promise<ProviderDayData | null> {
  const { providerId, serviceId, dateKey } = params;

  const employee = await tx.employee.findUnique({
    where: { id: providerId },
    include: {
      services: { where: { serviceId }, select: { serviceId: true } },
      schedules: { where: { weekday: weekdayOfDateKey(dateKey) } },
      branch: {
        include: {
          hours: { where: { weekday: weekdayOfDateKey(dateKey) } },
          business: { include: { settings: true } },
        },
      },
    },
  });

  if (!employee || !employee.active || !employee.branch.isActive || !canOperate(employee.branch.business)) return null;

  const timezone = employee.branch.timezone;
  const dayStart = startOfLocalDay(dateKey, timezone);
  const dayEnd = endOfLocalDay(dateKey, timezone);

  const [blocks, holds, activeAppointments] = await Promise.all([
    tx.availabilityBlock.findMany({
      where: {
        employeeId: providerId,
        startsAt: { lt: dayEnd },
        endsAt: { gt: dayStart },
      },
      select: { startsAt: true, endsAt: true },
    }),
    tx.appointmentDeposit.findMany({
      where: {
        employeeId: providerId, status: "PENDING", expiresAt: { gt: new Date() },
        startsAt: { lt: dayEnd }, endsAt: { gt: dayStart },
      },
      select: { startsAt: true, endsAt: true },
    }),
    tx.appointment.findMany({
      where: {
        employeeId: providerId,
        status: { in: ACTIVE_APPOINTMENT_STATUSES },
        startsAt: { lt: dayEnd },
        endsAt: { gt: dayStart },
      },
      select: { startsAt: true, endsAt: true },
    }),
  ]);

  const settingsRow = employee.branch.business.settings;
  const settings = settingsRow
    ? {
        minLeadTimeMinutes: settingsRow.minLeadTimeMinutes,
        bookingHorizonDays: settingsRow.bookingHorizonDays,
        cancellationCutoffMinutes: settingsRow.cancellationCutoffMinutes,
        slotIntervalMinutes: settingsRow.slotIntervalMinutes,
        bufferMinutes: settingsRow.bufferMinutes,
        lateGraceMinutes: settingsRow.lateGraceMinutes,
        maxActiveAppointments: settingsRow.maxActiveAppointments,
        freshnessThresholdHours: settingsRow.freshnessThresholdHours,
        bookingPaused: settingsRow.bookingPaused,
        calendarReviewedAt: settingsRow.calendarReviewedAt,
        cancellationPolicyText: settingsRow.cancellationPolicyText,
        timezone: settingsRow.timezone,
        currency: settingsRow.currency,
      }
    : { ...DEFAULT_SETTINGS, calendarReviewedAt: null };

  return {
    employee: {
      id: employee.id,
      displayName: employee.displayName,
      title: employee.title,
      specialty: employee.specialty,
      branchId: employee.branchId,
      active: employee.active,
    },
    branch: {
      id: employee.branch.id,
      name: employee.branch.name,
      address: employee.branch.address,
      area: employee.branch.area,
      timezone,
      isActive: employee.branch.isActive,
      hours: employee.branch.hours.map((h) => ({
        weekday: h.weekday,
        openMinute: h.openMinute,
        closeMinute: h.closeMinute,
        isClosed: h.isClosed,
      })),
    },
    business: {
      id: employee.branch.business.id,
      name: employee.branch.business.name,
      slug: employee.branch.business.slug,
      category: employee.branch.business.category,
      homeVisits: employee.branch.business.homeVisits,
      verificationStatus: employee.branch.business.verificationStatus,
    },
    settings,
    schedules: employee.schedules.map((s) => ({
      weekday: s.weekday,
      startMinute: s.startMinute,
      endMinute: s.endMinute,
    })),
    blocks,
    activeAppointments: [...activeAppointments, ...holds],
    serviceEligible: employee.services.length > 0,
  };
}

export interface ServiceForBooking {
  id: string;
  branchId: string;
  name: string;
  durationMinutes: number;
  price: Prisma.Decimal | null;
  currency: string;
  active: boolean;
}

export async function loadService(
  tx: Pick<Prisma.TransactionClient, "service">,
  serviceId: string,
): Promise<ServiceForBooking | null> {
  const service = await tx.service.findUnique({ where: { id: serviceId } });
  if (!service) return null;
  return {
    id: service.id,
    branchId: service.branchId,
    name: service.name,
    durationMinutes: service.durationMinutes,
    price: service.price,
    currency: service.currency,
    active: service.active,
  };
}

export type FreshnessState = "FRESH" | "REVIEW_DUE" | "STALE";

export function freshnessState(
  reviewedAt: Date | null,
  now: Date,
  thresholdHours: number,
): FreshnessState {
  if (!reviewedAt) return "STALE";
  const ageHours = (now.getTime() - reviewedAt.getTime()) / 3_600_000;
  if (ageHours >= thresholdHours) return "STALE";
  if (ageHours >= thresholdHours * 0.5) return "REVIEW_DUE";
  return "FRESH";
}

export function buildAvailabilityInput(
  data: ProviderDayData,
  service: ServiceForBooking,
  dateKey: string,
  now: Date,
  options: { minLeadTimeMinutes?: number } = {},
): AvailabilityInput {
  const isClinic = data.business.category === "CLINIC";
  const freshness = freshnessState(
    data.settings.calendarReviewedAt,
    now,
    data.settings.freshnessThresholdHours,
  );
  const hours = data.branch.hours
    .filter((h) => !h.isClosed && h.closeMinute > h.openMinute)
    .map((h) => ({ startMinute: h.openMinute, endMinute: h.closeMinute }));

  return {
    dateKey,
    timezone: data.branch.timezone,
    businessHours: hours,
    scheduleWindows: data.schedules.map((s) => ({
      startMinute: s.startMinute,
      endMinute: s.endMinute,
    })),
    blocks: data.blocks,
    activeAppointments: data.activeAppointments,
    serviceDurationMinutes: service.durationMinutes,
    bufferMinutes: data.settings.bufferMinutes,
    slotIntervalMinutes: data.settings.slotIntervalMinutes,
    minLeadTimeMinutes: options.minLeadTimeMinutes ?? data.settings.minLeadTimeMinutes,
    bookingHorizonDays: data.settings.bookingHorizonDays,
    now,
    bookingPaused: data.settings.bookingPaused,
    calendarStale: isClinic && freshness === "STALE",
  };
}

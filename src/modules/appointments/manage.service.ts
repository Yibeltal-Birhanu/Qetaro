import "server-only";
import { cache } from "react";

import { db } from "@/lib/db";
import { endOfLocalDay, startOfLocalDay } from "@/lib/datetime";
import { notFound } from "@/lib/errors";
import { freshnessState, type FreshnessState } from "@/modules/scheduling/data";

export interface BusinessSettingsView {
  timezone: string;
  currency: string;
  minLeadTimeMinutes: number;
  bookingHorizonDays: number;
  cancellationCutoffMinutes: number;
  slotIntervalMinutes: number;
  bufferMinutes: number;
  lateGraceMinutes: number;
  maxActiveAppointments: number;
  freshnessThresholdHours: number;
  bookingPaused: boolean;
  calendarReviewedAt: string | null;
  cancellationPolicyText: string | null;
}

export const getSettingsView = cache(async function getSettingsView(businessId: string): Promise<BusinessSettingsView> {
  const settings = await db.businessSettings.findUnique({ where: { businessId } });
  if (!settings) {
    return {
      timezone: "Africa/Addis_Ababa",
      currency: "ETB",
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
    };
  }
  return {
    timezone: settings.timezone,
    currency: settings.currency,
    minLeadTimeMinutes: settings.minLeadTimeMinutes,
    bookingHorizonDays: settings.bookingHorizonDays,
    cancellationCutoffMinutes: settings.cancellationCutoffMinutes,
    slotIntervalMinutes: settings.slotIntervalMinutes,
    bufferMinutes: settings.bufferMinutes,
    lateGraceMinutes: settings.lateGraceMinutes,
    maxActiveAppointments: settings.maxActiveAppointments,
    freshnessThresholdHours: settings.freshnessThresholdHours,
    bookingPaused: settings.bookingPaused,
    calendarReviewedAt: settings.calendarReviewedAt?.toISOString() ?? null,
    cancellationPolicyText: settings.cancellationPolicyText,
  };
});

export async function getPrimaryBranch(businessId: string) {
  const branch = await db.branch.findFirst({
    where: { businessId, isActive: true },
    orderBy: { createdAt: "asc" },
    include: { hours: { orderBy: { weekday: "asc" } } },
  });
  if (!branch) throw notFound("This business has no active branch.");
  return branch;
}

export interface OverviewAppointment {
  id: string;
  reference: string;
  startsAt: string;
  endsAt: string;
  status: string;
  customerName: string;
  serviceName: string;
  providerName: string;
}

export async function getOverview(businessId: string, dateKey: string, now = new Date()) {
  const [settings, branch] = await Promise.all([getSettingsView(businessId), getPrimaryBranch(businessId)]);
  const timezone = branch.timezone;

  const dayStart = startOfLocalDay(dateKey, timezone);
  const dayEnd = endOfLocalDay(dateKey, timezone);

  const [appointments, providerCount, serviceCount, group] = await Promise.all([
    db.appointment.findMany({
      where: {
        branchId: branch.id,
        startsAt: { gte: dayStart, lt: dayEnd },
      },
      orderBy: { startsAt: "asc" },
      include: {
        customer: { select: { fullName: true } },
        service: { select: { name: true } },
        employee: { select: { displayName: true } },
      },
      take: 200,
    }),
    db.employee.count({ where: { branchId: branch.id, active: true } }),
    db.service.count({ where: { branchId: branch.id, active: true } }),
    db.appointment.groupBy({
      by: ["status"],
      where: { branchId: branch.id, startsAt: { gte: dayStart, lt: dayEnd } },
      _count: { _all: true },
    }),
  ]);

  const counts: Record<string, number> = {};
  for (const row of group) counts[row.status] = row._count._all;

  const freshness = freshnessState(
    settings.calendarReviewedAt ? new Date(settings.calendarReviewedAt) : null,
    now,
    settings.freshnessThresholdHours,
  );

  const mapped: OverviewAppointment[] = appointments.map((appointment) => ({
    id: appointment.id,
    reference: appointment.reference,
    startsAt: appointment.startsAt.toISOString(),
    endsAt: appointment.endsAt.toISOString(),
    status: appointment.status,
    customerName: appointment.customer.fullName,
    serviceName: appointment.service.name,
    providerName: appointment.employee.displayName,
  }));

  return {
    dateKey,
    timezone,
    currency: settings.currency,
    branch: { id: branch.id, name: branch.name, address: branch.address },
    counts: {
      total: appointments.length,
      confirmed: counts.CONFIRMED ?? 0,
      arrived: counts.ARRIVED ?? 0,
      inService: counts.IN_SERVICE ?? 0,
      completed: counts.COMPLETED ?? 0,
      cancelled: counts.CANCELLED ?? 0,
      noShow: counts.NO_SHOW ?? 0,
    },
    next: mapped.filter((a) => a.status === "CONFIRMED" || a.status === "ARRIVED").slice(0, 5),
    appointments: mapped,
    freshness: freshness as FreshnessState,
    bookingPaused: settings.bookingPaused,
    calendarReviewedAt: settings.calendarReviewedAt,
    providerCount,
    serviceCount,
  };
}

export interface CalendarEntry {
  kind: "appointment" | "block";
  id: string;
  providerId: string;
  providerName: string;
  startsAt: string;
  endsAt: string;
  title: string;
  subtitle: string | null;
  status: string | null;
  reason: string | null;
  reference: string | null;
}

export async function getCalendar(
  businessId: string,
  dateKey: string,
  providerId?: string,
) {
  const settings = await getSettingsView(businessId);
  const branches = await db.branch.findMany({
    where: { businessId, isActive: true },
    orderBy: { createdAt: "asc" },
    include: { hours: { orderBy: { weekday: "asc" } } },
  });
  const branchIds = branches.map((b) => b.id);
  const timezone = branches[0]?.timezone ?? settings.timezone;

  const dayStart = startOfLocalDay(dateKey, timezone);
  const dayEnd = endOfLocalDay(dateKey, timezone);

  const [providers, appointments, blocks] = await Promise.all([
    db.employee.findMany({
      where: {
        branchId: { in: branchIds },
        active: true,
        ...(providerId ? { id: providerId } : {}),
      },
      orderBy: { displayName: "asc" },
      select: { id: true, displayName: true, title: true, specialty: true },
    }),
    db.appointment.findMany({
      where: {
        branchId: { in: branchIds },
        startsAt: { lt: dayEnd },
        endsAt: { gt: dayStart },
        ...(providerId ? { employeeId: providerId } : {}),
      },
      orderBy: { startsAt: "asc" },
      include: {
        customer: { select: { fullName: true, phone: true } },
        service: { select: { name: true } },
        employee: { select: { id: true, displayName: true } },
      },
    }),
    db.availabilityBlock.findMany({
      where: {
        employee: { branchId: { in: branchIds } },
        startsAt: { lt: dayEnd },
        endsAt: { gt: dayStart },
        ...(providerId ? { employeeId: providerId } : {}),
      },
      orderBy: { startsAt: "asc" },
      include: { employee: { select: { id: true, displayName: true } } },
    }),
  ]);

  const entries: CalendarEntry[] = [
    ...appointments.map((appointment) => ({
      kind: "appointment" as const,
      id: appointment.id,
      providerId: appointment.employee.id,
      providerName: appointment.employee.displayName,
      startsAt: appointment.startsAt.toISOString(),
      endsAt: appointment.endsAt.toISOString(),
      title: appointment.customer.fullName,
      subtitle: appointment.service.name,
      status: appointment.status,
      reason: null,
      reference: appointment.reference,
    })),
    ...blocks.map((block) => ({
      kind: "block" as const,
      id: block.id,
      providerId: block.employee.id,
      providerName: block.employee.displayName,
      startsAt: block.startsAt.toISOString(),
      endsAt: block.endsAt.toISOString(),
      title:
        block.reason === "EXTERNAL_APPOINTMENT"
          ? "External appointment"
          : block.reason.charAt(0) + block.reason.slice(1).toLowerCase(),
      subtitle: block.note,
      status: null,
      reason: block.reason,
      reference: null,
    })),
  ].sort((a, b) => a.startsAt.localeCompare(b.startsAt));

  return {
    dateKey,
    timezone,
    currency: settings.currency,
    branches: branches.map((branch) => ({
      id: branch.id,
      name: branch.name,
      hours: branch.hours.map((h) => ({
        weekday: h.weekday,
        openMinute: h.openMinute,
        closeMinute: h.closeMinute,
        isClosed: h.isClosed,
      })),
    })),
    providers,
    entries,
  };
}

export async function listAppointmentsForBusiness(
  businessId: string,
  filters: { assignedUserId?: string; dateKey?: string; status?: string; q?: string; providerId?: string; limit?: number },
) {
  const settings = await getSettingsView(businessId);
  const branches = await db.branch.findMany({
    where: { businessId, isActive: true },
    select: { id: true, timezone: true },
  });
  const branchIds = branches.map((b) => b.id);
  const timezone = branches[0]?.timezone ?? settings.timezone;

  const where: Record<string, unknown> = { branchId: { in: branchIds } };
  if (filters.dateKey) {
    where.startsAt = {
      gte: startOfLocalDay(filters.dateKey, timezone),
      lt: endOfLocalDay(filters.dateKey, timezone),
    };
  }
  if (filters.status) where.status = filters.status;
  if (filters.assignedUserId) where.employee = { userId: filters.assignedUserId, active: true };
  if (filters.providerId) where.employeeId = filters.providerId;
  if (filters.q) {
    where.OR = [
      { reference: { contains: filters.q, mode: "insensitive" } },
      { customer: { fullName: { contains: filters.q, mode: "insensitive" } } },
      { customer: { phone: { contains: filters.q } } },
      { employee: { displayName: { contains: filters.q, mode: "insensitive" } } },
    ];
  }

  const appointments = await db.appointment.findMany({
    where,
    orderBy: { startsAt: filters.q ? "desc" : "asc" },
    take: filters.limit ?? 100,
    include: {
      customer: { select: { fullName: true, phone: true } },
      deposit: { select: { amount: true, total: true, review: true } },
      service: { select: { name: true, durationMinutes: true, price: true, currency: true } },
      employee: { select: { id: true, displayName: true } },
    },
  });

  return {
    timezone,
    appointments: appointments.map((appointment) => ({
      id: appointment.id,
      reference: appointment.reference,
      status: appointment.status,
      source: appointment.source,
      startsAt: appointment.startsAt.toISOString(),
      endsAt: appointment.endsAt.toISOString(),
      customerName: appointment.customer.fullName,
      visitAddress: appointment.visitAddress,
      customerPhone: appointment.customer.phone,
      serviceName: appointment.service.name,
      servicePrice: appointment.deposit?.total.toFixed(2) ?? appointment.service.price?.toString() ?? null,
      deposit: appointment.deposit ? {
        paid: appointment.deposit.amount.toFixed(2),
        balance: appointment.deposit.total.minus(appointment.deposit.amount).toFixed(2),
        review: appointment.deposit.review,
      } : null,
      currency: appointment.service.currency,
      providerId: appointment.employee.id,
      providerName: appointment.employee.displayName,
    })),
  };
}
